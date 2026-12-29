window.__ModuleLoader__.load({
  id: '@zhaofushuang/dsh-message-edit',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useId, useRef, useState, useSyncExternalStore } = React

    const NS = 'message-edit'
    const CHANNEL = '/message-edit'

    const zh = {
      action: '编辑消息',
      actionUnavailable: '当前会话正在生成回复，暂不能编辑',
      editorLabel: '编辑消息',
      textareaLabel: '编辑消息内容',
      cancel: '取消',
      submit: '发送',
      submitting: '正在发送…',
      empty: '内容不能为空。',
      failed: '编辑失败，请重试。',
      runningError: '当前会话正在生成回复，请先等待或停止。',
      busyError: '正在处理这条消息，请稍候。',
      unavailableError: '这条消息已不能编辑。',
    }

    const en = {
      action: 'Edit message',
      actionUnavailable: 'This conversation is still generating a reply',
      editorLabel: 'Edit message',
      textareaLabel: 'Edit message content',
      cancel: 'Cancel',
      submit: 'Send',
      submitting: 'Sending…',
      empty: 'The message cannot be empty.',
      failed: 'Could not edit this message. Try again.',
      runningError: 'This conversation is still generating a reply. Wait for it or stop it first.',
      busyError: 'This message is already being edited.',
      unavailableError: 'This message can no longer be edited.',
    }

    const CSS = `
.dsh-me-action {
  box-sizing: border-box;
  display: inline-flex; align-items: center; justify-content: center;
  width: calc(28px + var(--dsh-content-font-delta, 0px));
  height: calc(28px + var(--dsh-content-font-delta, 0px));
  padding: 6px; border: none; border-radius: var(--dsw-radius-sm);
  background: transparent; color: var(--dsw-alias-label-tertiary);
  cursor: pointer; flex: none;
  margin-left: -4px;
}
.dsh-me-action svg {
  width: calc(15px + var(--dsh-content-font-delta, 0px));
  height: calc(15px + var(--dsh-content-font-delta, 0px));
  flex: none;
}
@media (hover: hover) {
  .dsh-me-action:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); }
}
.dsh-me-action:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 1px; }
.dsh-me-action:disabled { opacity: .4; cursor: default; }
.dsh-me-inline {
  box-sizing: border-box; display: flex; flex-direction: column; gap: 8px;
  width: 100%; max-width: min(var(--dsh-chat-bubble-max-width, calc(748px * 0.702)), 82%);
  min-width: 0; padding: 10px 12px 8px;
  border-radius: var(--dsw-radius-xl); background: var(--dsw-specific-bubble);
  color: var(--dsw-alias-label-primary);
  text-align: left; -webkit-user-select: text; user-select: text;
}
.dsh-me-inline:focus-within {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
.dsh-me-inline-input {
  box-sizing: border-box; display: block; width: 100%;
  min-height: 66px; max-height: 240px; margin: 0; padding: 0;
  border: 0; outline: none; resize: none; overflow-y: auto;
  background: transparent; color: inherit; font: inherit;
  font-size: var(--dsh-content-font-size, 14px);
  line-height: calc(22px + var(--dsh-content-font-delta, 0px));
  white-space: pre-wrap; word-break: break-word;
  -webkit-user-select: text; user-select: text;
}
.dsh-me-inline-input:disabled { opacity: .65; }
.dsh-me-inline-buttons { display: flex; justify-content: flex-end; gap: 8px; }
.dsh-me-error { margin: 0; color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 18px; }
.dsh-me-btn {
  box-sizing: border-box; height: 32px; padding: 0 12px; border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px); background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; white-space: nowrap; cursor: pointer;
}
.dsh-me-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.dsh-me-btn:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }
.dsh-me-btn:disabled { opacity: .55; cursor: default; }
.dsh-me-primary:not(:disabled) { border-color: transparent; background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-layer-2); }

/* Replace only the user message that owns an inline editor. The editor lives in
   the existing user-actions slot, so the row stays in normal chat flow. */
[data-chat-flow-kind="user"]:has([data-dsh-me-inline]) :has(> [data-message-bubble]),
[data-chat-flow-kind="user"]:has([data-dsh-me-inline]) [data-message-bubble] {
  display: none !important;
}
[data-chat-flow-kind="user"]:has([data-dsh-me-inline]) [data-clock="start"] {
  display: flex; align-items: stretch; justify-content: flex-end;
  width: 100%; height: auto !important; gap: 0; opacity: 1 !important;
}
[data-chat-flow-kind="user"]:has([data-dsh-me-inline]) [data-clock="start"] > :not([data-slot="conversation.chat.user-actions"]),
[data-chat-flow-kind="user"]:has([data-dsh-me-inline]) [data-slot="conversation.chat.user-actions"] > :not(:has([data-dsh-me-inline])) {
  display: none !important;
}
`

    function errorText(result, t) {
      const code = result?.error?.code
      if (code === 'message-edit/running') return t('runningError')
      if (code === 'message-edit/busy') return t('busyError')
      if (code === 'message-edit/ineligible') return t('unavailableError')
      return t('failed')
    }

    function register(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en }),
        'message-edit: locale dictionaries')
      const t = ctx.locale.bind(NS)

      function call(endpoint, payload, signal) {
        return ctx.connection.rpc.call(CHANNEL, endpoint, payload, signal)
      }

      // ---- inline edit state ------------------------------------------------

      let editor = null
      let serial = 0
      const editorListeners = new Set()

      function subscribeEditor(listener) {
        editorListeners.add(listener)
        return () => { editorListeners.delete(listener) }
      }
      function getEditor() { return editor }
      function setEditor(next) {
        editor = next
        for (const listener of [...editorListeners]) {
          try { listener() } catch { /* keep the state usable */ }
        }
      }
      function openEditor(sessionId, messageId, text) {
        if (editor?.busy) return
        setEditor({ sessionId, messageId, text, busy: false, error: null, serial: ++serial })
      }
      function closeEditor() {
        if (editor !== null && !editor.busy) setEditor(null)
      }

      function viewedSessionId() {
        try {
          const byId = ctx.sessions.list.getSnapshot()?.byId ?? {}
          for (const [id, row] of Object.entries(byId)) {
            if ((row?.retainedBy?.mainView ?? 0) > 0) return id
          }
        } catch { /* view lookup is best-effort */ }
        return undefined
      }

      function waitListed(sessionId, timeoutMs = 6000) {
        const list = ctx.sessions.list
        if (list.getSnapshot()?.byId?.[sessionId] !== undefined) return Promise.resolve(true)
        return new Promise((resolve) => {
          let settled = false
          let unsubscribe = () => {}
          let timer = null
          const finish = (listed) => {
            if (settled) return
            settled = true
            if (timer !== null) clearTimeout(timer)
            unsubscribe()
            resolve(listed)
          }
          unsubscribe = list.subscribe(() => {
            if (list.getSnapshot()?.byId?.[sessionId] !== undefined) finish(true)
          })
          timer = setTimeout(() => finish(false), timeoutMs)
        })
      }

      async function confirmEdit(text) {
        const current = editor
        if (current === null || current.busy) return
        if (text.trim() === '') {
          setEditor({ ...current, error: t('empty') })
          return
        }
        setEditor({ ...current, busy: true, error: null })
        let result
        try {
          result = await call('edit', { sessionId: current.sessionId, messageId: current.messageId, text })
        } catch {
          if (editor?.serial === current.serial) setEditor({ ...current, busy: false, error: t('failed') })
          return
        }
        if (editor?.serial !== current.serial) return
        if (!result || result.ok !== true || !result.value || typeof result.value.newSessionId !== 'string') {
          setEditor({ ...current, busy: false, error: errorText(result, t) })
          return
        }

        const childId = result.value.newSessionId
        setEditor(null)

        if (result.value.sourceArchived === false) {
          try { await ctx.uiWorkspace.archiveSession?.(current.sessionId, { stopActivity: true }) }
          catch { /* host already logged the archive failure; do not hide the new conversation */ }
        }
        try { await ctx.sessions.refresh?.() } catch { /* the Host event still updates the list */ }
        const listed = await waitListed(childId)
        if (!listed) {
          try { ctx.logger?.warn?.(`message-edit: replacement session ${childId} was not listed within 6s`) } catch { /* logging is best-effort */ }
        }
        const viewed = viewedSessionId()
        if (viewed === undefined || viewed === current.sessionId || viewed === childId) {
          try { ctx.uiWorkspace.openSession(childId) } catch { /* the child is still listed */ }
        }
      }

      // ---- "Edit message" action on durable user messages -------------------

      function EditIcon() {
        return h('svg', {
          width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true',
          stroke: 'currentColor', strokeWidth: 1, strokeLinecap: 'round', strokeLinejoin: 'round',
        },
        h('path', {
          vectorEffect: 'non-scaling-stroke',
          d: 'M2.2 13.8L3.3 10.55L11.9 1.95C12.66 1.19 13.89 1.19 14.65 1.95C15.41 2.71 15.41 3.94 14.65 4.7L6.05 13.3L2.2 13.8Z',
        }),
        h('path', {
          vectorEffect: 'non-scaling-stroke',
          d: 'M10.95 2.95L13.65 5.65',
        }))
      }

      function EditAction({ sessionId, messageId, useSessions, t: translate }) {
        const origin = useSessions(snapshot => snapshot.byId[sessionId]?.origin)
        const running = useSessions(snapshot => snapshot.byId[sessionId]?.running === true)
        const [info, setInfo] = useState(null)
        const current = useSyncExternalStore(subscribeEditor, getEditor, getEditor)

        useEffect(() => {
          let live = true
          setInfo(null)
          void (async () => {
            try {
              const result = await call('inspect', { sessionId, messageId })
              if (live && result?.ok === true && result.value?.eligible === true) setInfo(result.value)
            } catch { /* hide the action when the Host cannot inspect it */ }
          })()
          return () => { live = false }
        }, [sessionId, messageId])

        if (origin === 'subagent' || origin === 'side' || info === null) return null
        if (current !== null && current.sessionId === sessionId && current.messageId === messageId) {
          return h(EditInline, { key: current.serial, entry: current, t: translate })
        }
        const label = running ? translate('actionUnavailable') : translate('action')
        return h('button', {
          type: 'button', className: 'dsh-me-action', 'aria-label': translate('action'), title: label,
          disabled: running, 'data-message-edit-action': '',
          onClick: () => { if (!running) openEditor(sessionId, messageId, info.text) },
        }, h(EditIcon))
      }

      // ---- inline editor ---------------------------------------------------

      function EditInline({ entry, t: translate }) {
        const [text, setText] = useState(entry.text)
        const textareaRef = useRef(null)
        const errorId = useId()

        useEffect(() => {
          const textarea = textareaRef.current
          if (textarea === null) return
          textarea.focus()
          const end = textarea.value.length
          try { textarea.setSelectionRange(end, end) } catch { /* browser refused selection */ }
        }, [])

        useEffect(() => {
          const textarea = textareaRef.current
          if (textarea === null) return
          textarea.style.height = 'auto'
          textarea.style.height = `${Math.min(240, Math.max(66, textarea.scrollHeight))}px`
        }, [text])

        useEffect(() => {
          function onKeyDown(event) {
            if (event.key === 'Escape' && !entry.busy && !event.isComposing) {
              event.preventDefault()
              closeEditor()
            }
          }
          document.addEventListener('keydown', onKeyDown)
          return () => document.removeEventListener('keydown', onKeyDown)
        }, [entry.busy, entry.serial])

        return h('div', {
          className: 'dsh-me-inline', 'data-dsh-me-inline': '',
          role: 'group', 'aria-label': translate('editorLabel'),
          'aria-busy': entry.busy ? true : undefined,
        },
        h('textarea', {
          ref: textareaRef, className: 'dsh-me-inline-input',
          value: text, disabled: entry.busy, rows: 1, spellCheck: false,
          'aria-label': translate('textareaLabel'),
          'aria-invalid': entry.error === null ? undefined : true,
          'aria-describedby': entry.error === null ? undefined : errorId,
          onChange: event => { setText(event.target.value) },
          onKeyDown: event => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !entry.busy) {
              event.preventDefault()
              void confirmEdit(text)
            }
          },
        }),
        entry.error === null ? null : h('p', { className: 'dsh-me-error', role: 'alert', id: errorId }, entry.error),
        h('div', { className: 'dsh-me-inline-buttons' },
          h('button', {
            type: 'button', className: 'dsh-me-btn', disabled: entry.busy,
            onClick: () => { closeEditor() },
          }, translate('cancel')),
          h('button', {
            type: 'button', className: 'dsh-me-btn dsh-me-primary',
            disabled: entry.busy || text.trim() === '',
            onClick: () => { void confirmEdit(text) },
          }, entry.busy ? translate('submitting') : translate('submit'))))
      }

      function EditStyles() {
        return h('style', null, CSS)
      }

      // ---- slots -----------------------------------------------------------

      ctx.slots.inject('conversation.chat.user-actions', () => ctx.slots.register({
        name: 'conversation.chat.user-actions', id: 'message-edit', order: 90, locale: NS,
      }, EditAction))

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay', id: 'message-edit-style', locale: NS,
      }, EditStyles))
    }

    return {
      inject: ['slots', 'locale', 'connection', 'sessions', 'uiWorkspace'],
      apply(ctx) { register(ctx) },
    }
  },
})
