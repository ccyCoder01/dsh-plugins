/**
 * Session delete — Host half.
 *
 * One local Connection RPC endpoint evaluates and performs permanent,
 * recursive session deletion. The Client owns the menu item, confirmation
 * dialog and "deleted" reference rendering.
 */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { promises as fsp, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, sep, basename } from 'node:path'
import { homedir } from 'node:os'

const execFileAsync = promisify(execFile)

export const inject = [
  'connection',
  'webServer',
  'sessions',
  'agents',
  'sessionQuery',
  'sessionProjections',
  'sessionPersistence',
  'workspaceRegistry',
  'workingDirectory',
]

const CHANNEL = '/session-delete'
const TOMBSTONES_FILE = join(homedir(), '.dsh', 'storages', 'session-delete', 'deleted-sessions.json')
const GIT_TIMEOUT_MS = 8_000

function fail(code, message, details = {}) {
  return { ok: false, error: { code: `session-delete/${code}`, message, details } }
}

function logWarn(ctx, message) {
  try { ctx.logger?.warn?.(`session-delete: ${message}`) } catch { /* never let logging break the operation */ }
}

// ---- deleted-id tombstones (for @session references) ----------------------

function readTombstones() {
  try {
    const parsed = JSON.parse(readFileSync(TOMBSTONES_FILE, 'utf8'))
    const ids = Array.isArray(parsed?.sessionIds) ? parsed.sessionIds : []
    const labels = Array.isArray(parsed?.labels) ? parsed.labels : []
    return {
      ids: new Set(ids.filter(id => typeof id === 'string')),
      labels: new Set(labels.filter(label => typeof label === 'string')),
    }
  } catch {
    return { ids: new Set(), labels: new Set() }
  }
}

function writeTombstones(state) {
  mkdirSync(dirname(TOMBSTONES_FILE), { recursive: true })
  writeFileSync(TOMBSTONES_FILE, JSON.stringify({
    version: 1, sessionIds: [...state.ids], labels: [...state.labels],
  }, null, 2), { mode: 0o600 })
}

// ---- session graph --------------------------------------------------------

/**
 * Session headers carrying `parentSession` (subagent, side and rewind
 * children) form the DSH lineage tree. Ordinary forks do not record a parent
 * relationship, so they are independent sessions.
 */
async function readRecords(ctx, signal) {
  return await ctx.sessionQuery.listSessions(signal)
}

function collectDeleteSet(rootId, records) {
  const children = new Map()
  for (const record of records) {
    const parent = record.header?.parentSession
    if (parent === undefined) continue
    let list = children.get(parent)
    if (list === undefined) { list = []; children.set(parent, list) }
    list.push(record.header.id)
  }
  const ids = []
  const seen = new Set([rootId])
  const queue = [rootId]
  while (queue.length > 0) {
    const id = queue.shift()
    ids.push(id)
    for (const child of children.get(id) ?? []) {
      if (seen.has(child)) continue
      seen.add(child)
      queue.push(child)
    }
  }
  return ids
}

function isSessionRunning(ctx, id) {
  try { return ctx.agents.get(id)?.status === 'running' } catch { return false }
}

// ---- worktree checks ------------------------------------------------------

function isWithin(root, target) {
  if (typeof root !== 'string' || typeof target !== 'string' || root === '' || target === '') return false
  return target === root || target.startsWith(root.endsWith(sep) ? root : root + sep)
}

async function runGit(ctx, cwd, args, signal) {
  const result = await execFileAsync('git', ['-C', cwd, ...args], {
    cwd, timeout: GIT_TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024, windowsHide: true, signal,
  })
  return String(result.stdout)
}

async function projectValues(ctx, record, keys, signal) {
  const id = record.header.id
  const live = ctx.sessions.get(id)
  try {
    if (live !== undefined) {
      const snapshot = ctx.sessionProjections.getProjections(live, keys)
      if (snapshot?.values !== undefined) return snapshot.values
    }
    const cached = ctx.sessionProjections.getProjectionsFromCache?.(record.header, keys)
    if (cached?.values !== undefined && keys.every(key => cached.values[key] !== undefined)) return cached.values
  } catch { /* fall back to an observation */ }
  try {
    const observation = await ctx.sessionQuery.observeSession(id, { signal })
    try {
      return observation.projections?.values ?? {}
    } finally {
      try { observation[Symbol.dispose]?.() } catch { /* ignore */ }
    }
  } catch {
    return {}
  }
}

function projectCwd(ctx, record, values) {
  const live = ctx.sessions.get(record.header.id)
  if (live !== undefined) {
    try {
      const value = ctx.workingDirectory?.get?.(live)
      if (typeof value === 'string') return value
    } catch { /* use the projection */ }
  }
  const value = values?.workingDirectory
  return typeof value === 'string' ? value : null
}

/**
 * Plan managed-worktree removal. A shared worktree is kept (session deletion
 * still proceeds). A checkout being removed must have no uncommitted or
 * untracked changes and no commits unreachable from remote-tracking refs.
 */
async function planWorktrees(ctx, records, deleteIds, signal) {
  const worktrees = ctx.get('worktrees')
  if (worktrees === undefined) return { blocked: false, removals: [] }

  const deleteSet = new Set(deleteIds)
  const valuesById = new Map()
  const valuesFor = async (record) => {
    let cached = valuesById.get(record.header.id)
    if (cached !== undefined) return cached
    cached = await projectValues(ctx, record, ['worktree', 'workingDirectory'], signal)
    valuesById.set(record.header.id, cached)
    return cached
  }

  const ownedByPath = new Map()
  for (const id of deleteIds) {
    const record = records.find(item => item.header.id === id)
    if (record === undefined) continue
    const values = await valuesFor(record)
    for (const creation of values.worktree ?? []) {
      if (creation?.owned !== true) continue
      const wt = creation.worktree
      if (typeof wt?.path !== 'string' || wt.path === '') continue
      let entry = ownedByPath.get(wt.path)
      if (entry === undefined) { entry = { worktree: wt, owners: new Set() }; ownedByPath.set(wt.path, entry) }
      entry.owners.add(id)
    }
  }
  if (ownedByPath.size === 0) return { blocked: false, removals: [] }

  const shared = new Set()
  for (const record of records) {
    const id = record.header.id
    if (deleteSet.has(id)) continue
    const values = await valuesFor(record)
    const cwd = projectCwd(ctx, record, values)
    const creations = values.worktree ?? []
    for (const [path, entry] of ownedByPath) {
      const uses = (cwd !== null && isWithin(path, cwd))
        || creations.some(creation => creation?.worktree?.path === path)
      if (!uses) continue
      shared.add(path)
      if (isSessionRunning(ctx, id)) return { blocked: true, removals: [] }
    }
  }

  const removals = []
  for (const [path, entry] of ownedByPath) {
    if (shared.has(path)) continue
    try {
      const changed = await runGit(ctx, path, [
        'status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=none',
      ], signal)
      if (changed.length > 0) return { blocked: true, removals: [] }
      const unpushed = await runGit(ctx, path, ['rev-list', '--count', 'HEAD', '--not', '--remotes'], signal)
      if (Number.parseInt(unpushed.trim(), 10) > 0) return { blocked: true, removals: [] }
    } catch (error) {
      logWarn(ctx, `worktree inspection failed for ${path}: ${String(error)}`)
      return { blocked: true, removals: [] }
    }
    removals.push(entry.worktree)
  }
  return { blocked: false, removals }
}

async function removeWorktree(ctx, worktree, signal) {
  await runGit(ctx, worktree.repositoryRoot, ['worktree', 'remove', '--', worktree.path], signal)
}

// ---- eligibility ----------------------------------------------------------

async function assess(ctx, sessionId, signal) {
  const records = await readRecords(ctx, signal)
  const byId = new Map(records.map(record => [record.header.id, record]))
  if (!byId.has(sessionId)) return { ok: false, code: 'not-found', message: '会话不存在' }

  const ids = collectDeleteSet(sessionId, records)
  for (const id of ids) {
    if (isSessionRunning(ctx, id)) return { ok: false, code: 'blocked', message: '会话正在运行' }
  }
  const wt = await planWorktrees(ctx, records, ids, signal)
  if (wt.blocked) return { ok: false, code: 'blocked', message: 'worktree 不能安全删除' }

  return { ok: true, ids, descendantCount: ids.length - 1, worktreeRemovals: wt.removals }
}

// ---- live agent teardown --------------------------------------------------

function lifecycleDisposers(ctx, sessionId) {
  const label = `agentLoop.lifecycle(${sessionId})`
  const found = []
  for (const runtime of ctx.registry?._internal?.values?.() ?? []) {
    for (const fiber of runtime.fibers ?? []) {
      for (const dispose of fiber._disposables ?? []) {
        const meta = dispose?.[Symbol.for('cordis.effect')]
        if (meta?.label === label) found.push(dispose)
      }
    }
  }
  return found
}

async function disposeLiveSession(ctx, sessionId) {
  if (ctx.sessions.get(sessionId) === undefined && ctx.agents.get(sessionId) === undefined) return
  const disposers = lifecycleDisposers(ctx, sessionId)
  if (disposers.length === 0) throw new Error(`no lifecycle disposer for ${sessionId}`)
  for (const dispose of disposers) await dispose()
  if (ctx.sessions.get(sessionId) !== undefined || ctx.agents.get(sessionId) !== undefined) {
    throw new Error(`session ${sessionId} still live after disposal`)
  }
}

// ---- removal --------------------------------------------------------------

async function removePersistedSession(ctx, sessionId) {
  const persistence = ctx.get('sessionPersistence')
  if (persistence === undefined) return
  const snapshot = await persistence.stat(sessionId)
  if (snapshot === undefined) return
  const location = snapshot.location
  if (location?.kind !== 'jsonl' || typeof location.path !== 'string') {
    throw new Error(`unsupported session location for ${sessionId}`)
  }
  const dir = dirname(location.path)
  if (basename(dir) !== sessionId) throw new Error(`unexpected session directory for ${sessionId}`)
  await fsp.rm(dir, { recursive: true, force: true })
}

async function purgeDerivedData(ctx, sessionId) {
  try {
    const cache = ctx.get('sessionProjectionCache')
    const table = cache?.table
    if (table?.delete !== undefined) await table.delete(sessionId)
  } catch (error) {
    logWarn(ctx, `projection cache cleanup failed for ${sessionId}: ${String(error)}`)
  }
}

async function purgeWorkspaceState(ctx, ids) {
  const registry = ctx.get('workspaceRegistry')
  if (registry === undefined) return
  const idSet = new Set(ids)
  try {
    const archived = new Set(registry.archivedSessionIds ?? [])
    for (const id of ids) if (archived.has(id)) await registry.unarchiveSession(id)
  } catch (error) { logWarn(ctx, `unarchive cleanup failed: ${String(error)}`) }
  try {
    const pinned = new Set(registry.pinnedSessionIds ?? [])
    for (const id of ids) if (pinned.has(id)) await registry.unpinSession(id)
  } catch (error) { logWarn(ctx, `unpin cleanup failed: ${String(error)}`) }
  try {
    for (const workspace of registry.list()) {
      for (const id of ids) {
        if (workspace.sessionIds?.includes(id)) await workspace.detachSession(id)
      }
    }
  } catch (error) { logWarn(ctx, `workspace detach cleanup failed: ${String(error)}`) }
}

async function reconcileSearch(ctx, signal) {
  try {
    await ctx.sessionQuery.searchSessions({ query: '__dsh_session_delete_reconcile__', limit: 1 }, { signal })
  } catch (error) {
    // Search may be disabled; that also means there is no index to clean.
    logWarn(ctx, `search index reconciliation failed: ${String(error)}`)
  }
}

async function deleteSessions(ctx, sessionId, signal, displayTitle) {
  const plan = await assess(ctx, sessionId, signal)
  if (!plan.ok) return plan
  const labels = new Set()
  if (typeof displayTitle === 'string' && displayTitle.trim() !== '') labels.add(displayTitle)
  for (const id of plan.ids) {
    try {
      const snapshot = await ctx.sessionQuery.readTitle(id, signal)
      if (typeof snapshot?.title === 'string' && snapshot.title !== '') labels.add(snapshot.title)
    } catch { /* the title is only an alias for deleted reference labels */ }
  }

  // Removing a worktree is not recoverable. Do it only after every check has
  // passed and before the session records are gone.
  for (const worktree of plan.worktreeRemovals) {
    try { await removeWorktree(ctx, worktree, signal) } catch (error) {
      return { ok: false, code: 'blocked', message: `无法删除 worktree：${String(error)}` }
    }
  }

  for (const id of [...plan.ids].reverse()) {
    await disposeLiveSession(ctx, id)
    await removePersistedSession(ctx, id)
    await purgeDerivedData(ctx, id)
  }

  await purgeWorkspaceState(ctx, plan.ids)
  await reconcileSearch(ctx, signal)

  const tombstones = readTombstones()
  for (const id of plan.ids) tombstones.ids.add(id)
  for (const label of labels) tombstones.labels.add(label)
  for (const id of plan.ids) tombstones.labels.add(id)
  try { writeTombstones(tombstones) } catch (error) { logWarn(ctx, `tombstone write failed: ${String(error)}`) }

  return { ok: true, ids: plan.ids, labels: [...labels], descendantCount: plan.descendantCount }
}

// ---- connection RPC -------------------------------------------------------

export function apply(ctx) {
  let busy = false

  ctx.connection.rpc.handle(CHANNEL, async (endpoint, payload, signal) => {
    if (endpoint === 'list-deleted') {
      const state = readTombstones()
      return { ok: true, value: { sessionIds: [...state.ids], labels: [...state.labels] } }
    }
    if (endpoint === 'can-delete') {
      const sessionId = String(payload?.sessionId ?? '')
      if (sessionId === '') return fail('bad-request', 'missing sessionId')
      try {
        const result = await assess(ctx, sessionId, signal)
        if (!result.ok) return { ok: true, value: { deletable: false } }
        return { ok: true, value: { deletable: true, descendantCount: result.descendantCount } }
      } catch (error) {
        logWarn(ctx, `can-delete failed: ${String(error)}`)
        return { ok: true, value: { deletable: false } }
      }
    }
    if (endpoint === 'delete') {
      const sessionId = String(payload?.sessionId ?? '')
      if (sessionId === '') return fail('bad-request', 'missing sessionId')
      if (busy) return fail('busy', 'a deletion is already running')
      busy = true
      try {
        const result = await deleteSessions(ctx, sessionId, signal, payload?.displayTitle)
        if (!result.ok) return fail(result.code, result.message)
        return { ok: true, value: { ids: result.ids, labels: result.labels, descendantCount: result.descendantCount } }
      } catch (error) {
        logWarn(ctx, `delete failed for ${sessionId}: ${String(error)}`)
        return fail('failed', error instanceof Error ? error.message : String(error))
      } finally {
        busy = false
      }
    }
    return fail('not-found', `unknown endpoint ${String(endpoint)}`)
  })

  // Forget a temporary tombstone if an id is ever reused for a new session.
  ctx.on('session/created', (session) => {
    try {
      const tombstones = readTombstones()
      if (tombstones.ids.delete(session.id)) writeTombstones(tombstones)
    } catch { /* best-effort cleanup of derived UI state */ }
  })
}
