/**
 * Edit Sent Message — Host half.
 *
 * Edits an ordinary, text-only, completed user message by rewinding to the
 * completed prefix before its Turn, sending the edited text as the first new
 * message, and archiving the source Session. The original Session and its
 * later replies stay recoverable in the archive. A first-Turn message has no
 * earlier prefix, so it creates a new Session in the same Workspace instead.
 */
import { randomUUID } from 'node:crypto'

export const inject = [
  'connection',
  'webServer',
  'sessionQuery',
  'sessionController',
  'agents',
  'workspaceRegistry',
]

const CHANNEL = '/message-edit'

function fail(code, message, details = {}) {
  return { ok: false, error: { code: `message-edit/${code}`, message, details } }
}

function errorCode(error) {
  return error && typeof error === 'object' && typeof error.code === 'string'
    ? error.code
    : undefined
}

function eventErrorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

function logWarn(ctx, message) {
  try { ctx.logger?.warn?.(`message-edit: ${message}`) } catch { /* logging must not break editing */ }
}

/** Return the exact editable text, or null when a message has non-text content. */
function textOnly(content) {
  if (!Array.isArray(content) || content.length === 0) return null
  let text = ''
  for (const block of content) {
    if (block?.type !== 'text' || typeof block.text !== 'string') return null
    text += block.text
  }
  return text.trim() === '' ? null : text
}

function isDirectUserMessage(event) {
  return event?.type === 'user/message'
    && event.surfaceOp === 'append'
    && event.data?.source?.kind === 'user'
    && typeof event.data?.id === 'string'
}

/**
 * Find one message and decide whether its exact Turn can be re-opened.
 * Only a Turn-opening direct user message is eligible; a steering message is
 * not offered by Chat's user-actions slot, and the Host rejects it defensively.
 */
function inspectMessage(events, messageId) {
  const index = events.findIndex(event => isDirectUserMessage(event) && event.data.id === messageId)
  if (index < 0) return null
  const event = events[index]
  const text = textOnly(event.data.content)
  if (text === null) return { eligible: false, reason: 'not-text' }

  let turnStart = -1
  for (let i = index - 1; i >= 0; i -= 1) {
    if (events[i].type === 'turn/start') { turnStart = i; break }
    if (events[i].type === 'turn/end') return { eligible: false, reason: 'outside-turn' }
  }
  if (turnStart < 0) return { eligible: false, reason: 'outside-turn' }

  for (let i = turnStart + 1; i < index; i += 1) {
    if (isDirectUserMessage(events[i])) return { eligible: false, reason: 'steering' }
  }

  let firstTurn = true
  for (let i = 0; i < turnStart; i += 1) {
    if (events[i].type === 'turn/end') { firstTurn = false; break }
  }

  return { eligible: true, text, firstTurn }
}

function titleOf(snapshot) {
  const title = snapshot?.title
  return typeof title === 'string' && title.trim() !== '' ? title : undefined
}

async function inspectRequest(ctx, payload, signal) {
  const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : ''
  const messageId = typeof payload?.messageId === 'string' ? payload.messageId : ''
  if (sessionId === '' || messageId === '') return fail('bad-request', 'missing sessionId or messageId')
  const source = await ctx.sessionQuery.observeSession(sessionId, { signal })
  try {
    if (source.header.origin === 'subagent' || source.header.origin === 'side') {
      return { ok: true, value: { eligible: false, reason: 'unsupported-origin' } }
    }
    const info = inspectMessage(source.events, messageId)
    if (info === null) return { ok: true, value: { eligible: false, reason: 'not-found' } }
    return { ok: true, value: info }
  } finally {
    try { source[Symbol.dispose]?.() } catch { /* observation already closed */ }
  }
}

function workspaceOf(ctx, sessionId) {
  try {
    const workspaces = ctx.workspaceRegistry?.list?.() ?? []
    return workspaces.find(workspace => workspace.sessionIds?.includes(sessionId))
  } catch {
    return undefined
  }
}

async function createFirstTurnReplacement(ctx, source, signal) {
  const request = {}
  const workspace = workspaceOf(ctx, source.header.id)
  if (workspace?.id !== undefined) request.workspaceId = workspace.id
  else if (typeof source.header.cwd === 'string' && source.header.cwd !== '') request.cwd = source.header.cwd
  if (typeof source.header.agentPreset === 'string' && source.header.agentPreset !== '') {
    request.agentPreset = source.header.agentPreset
  }
  if (request.workspaceId === undefined && request.cwd === undefined) {
    throw new Error('no workspace or working directory for the replacement Session')
  }
  const created = await ctx.sessionController.create(request)
  return created.sessionId
}

async function forkBeforeTurn(ctx, source, messageId, signal) {
  return await ctx.sessionController.forkSession(source.header.id, () => ({
    cut: { kind: 'message-before', messageId },
    meta: { origin: 'rewind', parentSession: source.header.id },
    beforePresetMount: (_agentCtx, agent) => {
      // The message at the cut and any later pending input must never run in
      // the child. Agent-created injections from the fresh preset mount follow.
      agent.inbox.clear()
    },
  }))
}

async function editRequest(ctx, payload, signal) {
  const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : ''
  const messageId = typeof payload?.messageId === 'string' ? payload.messageId : ''
  const text = typeof payload?.text === 'string' ? payload.text : ''
  if (sessionId === '' || messageId === '') return fail('bad-request', 'missing sessionId or messageId')
  if (text.trim() === '') return fail('empty', 'the edited message is empty')

  const source = await ctx.sessionQuery.observeSession(sessionId, { signal })
  try {
    if (source.header.origin === 'subagent' || source.header.origin === 'side') {
      return fail('ineligible', 'subagent and side conversations cannot be edited')
    }
    const info = inspectMessage(source.events, messageId)
    if (info === null || info.eligible !== true) {
      return fail('ineligible', 'this message cannot be edited')
    }
    if (ctx.agents.get(sessionId)?.status === 'running') {
      return fail('running', 'the session is still generating a reply')
    }

    let title
    try { title = titleOf(await ctx.sessionQuery.readTitle(sessionId, signal)) } catch { /* title is best-effort */ }

    let childId
    let mode
    if (info.firstTurn === true) {
      // There is no completed prefix to fork. Start a fresh Session in the
      // source's Workspace instead, then send the edited text there.
      childId = await createFirstTurnReplacement(ctx, source, signal)
      mode = 'new-session'
    } else {
      try {
        const child = await forkBeforeTurn(ctx, source, messageId, signal)
        childId = child.sessionId
        mode = 'rewind'
      } catch (error) {
        if (errorCode(error) !== 'session/fork-unavailable') throw error
        // An eligible Turn-opening message that cannot be forked has no
        // earlier completed prefix (for example a detached first message).
        childId = await createFirstTurnReplacement(ctx, source, signal)
        mode = 'new-session'
      }
    }

    if (title !== undefined) {
      try { await ctx.sessionController.rename({ sessionId: childId, title }) } catch (error) {
        logWarn(ctx, `could not copy title to replacement session ${childId}: ${eventErrorMessage(error)}`)
      }
    }

    await ctx.sessionController.prompt({
      requestId: randomUUID(),
      sessionId: childId,
      mode: 'queue',
      content: [{ type: 'text', text }],
    }, AbortSignal.timeout(30_000))

    let sourceArchived = true
    try {
      await ctx.workspaceRegistry.archiveSession(sessionId, { stopActivity: true })
    } catch (error) {
      sourceArchived = false
      logWarn(ctx, `could not archive source session ${sessionId}: ${eventErrorMessage(error)}`)
    }

    return { ok: true, value: { newSessionId: childId, sourceArchived, mode } }
  } finally {
    try { source[Symbol.dispose]?.() } catch { /* observation already closed */ }
  }
}

export function apply(ctx) {
  const busy = new Set()

  ctx.connection.rpc.handle(CHANNEL, async (endpoint, payload, signal) => {
    try {
      if (endpoint === 'inspect') return await inspectRequest(ctx, payload, signal)
      if (endpoint === 'edit') {
        const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : ''
        if (busy.has(sessionId)) return fail('busy', 'an edit of this session is already in progress')
        busy.add(sessionId)
        try { return await editRequest(ctx, payload, signal) } finally { busy.delete(sessionId) }
      }
      return fail('not-found', `unknown endpoint ${String(endpoint)}`)
    } catch (error) {
      return fail('failed', eventErrorMessage(error))
    }
  })
}
