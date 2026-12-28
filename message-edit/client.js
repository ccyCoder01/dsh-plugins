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
      dialogTitle: '编辑已发送消息',
      dialogBodyRewind: '将从这条消息之前的历史重新开始：编辑后的文本会作为新的用户消息自动发送。这条消息之后的消息和回答不会带入新会话；原会话会被归档，可在归档中恢复。',
      dialogBodyFirst: '这是第一轮消息，没有可继承的更早历史：将新建一个同工作区的会话并自动发送编辑后的文本；原会话会被归档，可在归档中恢复。',
      dialogNote: '只修改文本，不会回退文件、终端或其他操作。',
      textareaLabel: '编辑消息内容',
      cancel: '取消',
      submit: '保存并重新发送',
      submitting: '正在处理…',
      empty: '内容不能为空。',
      failed: '编辑失败，请重试。',
      runningError: '当前会话正在生成回复，请先等待或停止。',
      busyError: '正在处理这条消息，请稍候。',
      unavailableError: '这条消息已不能编辑。',
    }

    const en = {
      action: 'Edit message',
      actionUnavailable: 'This conversation is still generating a reply',
      dialogTitle: 'Edit sent message',
      dialogBodyRewind: 'The conversation will restart from before this message. The edited text will be sent automatically as a new user message. Messages and replies after it will not be carried into the new conversation. The original conversation will be archived and can be restored from the archive.',
      dialogBodyFirst: 'This is the first-turn message, so there is no earlier history to inherit. A new conversation in the same workspace will be created and the edited text will be sent automatically. The original conversation will be archived and can be restored from the archive.',
      dialogNote: 'Only the text changes. Files, terminals, and other side effects are not rolled back.',
      textareaLabel: 'Edit message content',
      cancel: 'Cancel',
      submit: 'Save and resend',
      submitting: 'Working…',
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
.dsh-me-overlay {
  position: fixed; inset: 0; z-index: 1200; box-sizing: border-box;
  display: flex; align-items: center; justify-content: center; padding: 24px;
  background: var(--dsw-alias-bg-mask-1);
}
.dsh-me-dialog {
  box-sizing: border-box; position: relative; width: min(560px, 100%);
  max-height: 100%; overflow: auto; padding: 22px 24px 20px;
  border: 0; border-radius: var(--dsw-radius-panel); background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-elevation-prominent); color: var(--dsw-alias-label-primary);
  font-size: 14px; line-height: 22px; text-align: left;
}
.dsh-me-title { margin: 0; font-size: 16px; line-height: 24px; font-weight: 500; }
.dsh-me-body { margin: 12px 0 0; color: var(--dsw-alias-label-secondary); }
.dsh-me-note { margin: 8px 0 0; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; }
.dsh-me-label { display: block; margin: 16px 0 6px; font-size: 12px; font-weight: 500; color: var(--dsw-alias-label-secondary); }
.dsh-me-textarea {
  box-sizing: border-box; width: 100%; min-height: 156px; resize: vertical;
  padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px;
  background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 14px; line-height: 22px;
}
.dsh-me-textarea:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 1px; }
.dsh-me-textarea:disabled { opacity: .65; }
.dsh-me-error { margin: 10px 0 0; color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 18px; }
.dsh-me-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; }
.dsh-me-btn {
  box-sizing: border-box; height: 32px; padding: 0 12px; border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px); background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; cursor: pointer;
}
.dsh-me-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.dsh-me-btn:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }
.dsh-me-btn:disabled { opacity: .55; cursor: default; }
.dsh-me-primary:not(:disabled) { border-color: transparent; background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-layer-2); }
@media (prefers-reduced-motion: reduce) { .dsh-me-dialog { animation: none; } }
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

      // ---- edit dialog state ------------------------------------------------

      let dialog = null
      let serial = 0
      const dialogListeners = new Set()

      function subscribeDialog(listener) {
        dialogListeners.add(listener)
        return () => { dialogListeners.delete(listener) }
      }
      function getDialog() { return dialog }
      function setDialog(next) {
        dialog = next
        for (const listener of [...dialogListeners]) {
          try { listener() } catch { /* keep the state usable */ }
        }
      }
      function openDialog(sessionId, messageId, text, firstTurn) {
        setDialog({ sessionId, messageId, text, firstTurn: firstTurn === true, busy: false, error: null, serial: ++serial })
      }
      function closeDialog() {
        if (dialog !== null && !dialog.busy) setDialog(null)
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
        const current = dialog
        if (current === null || current.busy) return
        if (text.trim() === '') {
          setDialog({ ...current, error: t('empty') })
          return
        }
        setDialog({ ...current, busy: true, error: null })
        let result
        try {
          result = await call('edit', { sessionId: current.sessionId, messageId: current.messageId, text })
        } catch {
          if (dialog?.serial === current.serial) setDialog({ ...current, busy: false, error: t('failed') })
          return
        }
        if (dialog?.serial !== current.serial) return
        if (!result || result.ok !== true || !result.value || typeof result.value.newSessionId !== 'string') {
          setDialog({ ...current, busy: false, error: errorText(result, t) })
          return
        }

        const childId = result.value.newSessionId
        setDialog(null)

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
          stroke: 'currentColor', strokeWidth: 1,
        },
        h('path', {
          vectorEffect: 'non-scaling-stroke',
          d: 'M8.85596 2.19971H4.19971C3.09514 2.19971 2.19971 3.09514 2.19971 4.19971V11.8003C2.19971 12.9049 3.09514 13.8003 4.19971 13.8003H11.8003C12.9049 13.8003 13.8003 12.9049 13.8003 11.8003V7.89893',
        }),
        h('path', {
          vectorEffect: 'non-scaling-stroke',
          d: 'M7.7849 8.23878L13.888 2.13574',
        }))
      }

      function EditAction({ sessionId, messageId, useSessions, t: translate }) {
        const origin = useSessions(snapshot => snapshot.byId[sessionId]?.origin)
        const running = useSessions(snapshot => snapshot.byId[sessionId]?.running === true)
        const [info, setInfo] = useState(null)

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
        const label = running ? translate('actionUnavailable') : translate('action')
        return h('button', {
          type: 'button', className: 'dsh-me-action', 'aria-label': translate('action'), title: label,
          disabled: running, 'data-message-edit-action': '',
          onClick: () => { if (!running) openDialog(sessionId, messageId, info.text, info.firstTurn) },
        }, h(EditIcon))
      }

      // ---- modal dialog ----------------------------------------------------

      function EditDialog({ entry, t: translate }) {
        const [text, setText] = useState(entry.text)
        const textareaRef = useRef(null)
        const titleId = useId()
        const descriptionId = useId()
        const errorId = useId()

        useEffect(() => {
          const textarea = textareaRef.current
          if (textarea === null) return
          textarea.focus()
          const end = textarea.value.length
          try { textarea.setSelectionRange(end, end) } catch { /* browser refused selection */ }
        }, [])

        useEffect(() => {
          function onKeyDown(event) {
            if (event.key === 'Escape' && !entry.busy) {
              event.preventDefault()
              closeDialog()
            }
          }
          document.addEventListener('keydown', onKeyDown)
          return () => document.removeEventListener('keydown', onKeyDown)
        }, [entry.busy, entry.serial])

        const body = entry.firstTurn ? translate('dialogBodyFirst') : translate('dialogBodyRewind')
        const dialog = h('div', {
          className: 'dsh-me-dialog', role: 'alertdialog', 'aria-modal': 'true',
          'aria-labelledby': titleId, 'aria-describedby': descriptionId,
        },
        h('h2', { className: 'dsh-me-title', id: titleId }, translate('dialogTitle')),
        h('p', { className: 'dsh-me-body', id: descriptionId }, body),
        h('p', { className: 'dsh-me-note' }, translate('dialogNote')),
        h('label', { className: 'dsh-me-label', htmlFor: `${titleId}-textarea` }, translate('textareaLabel')),
        h('textarea', {
          ref: textareaRef, id: `${titleId}-textarea`, className: 'dsh-me-textarea',
          value: text, disabled: entry.busy, rows: 7, spellCheck: false,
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
        h('div', { className: 'dsh-me-actions' },
          h('button', {
            type: 'button', className: 'dsh-me-btn', disabled: entry.busy,
            onClick: () => { closeDialog() },
          }, translate('cancel')),
          h('button', {
            type: 'button', className: 'dsh-me-btn dsh-me-primary', disabled: entry.busy || text.trim() === '',
            onClick: () => { void confirmEdit(text) },
          }, entry.busy ? translate('submitting') : translate('submit'))))

        return h('div', {
          className: 'dsh-me-overlay',
          onMouseDown: event => { if (event.target === event.currentTarget) closeDialog() },
        }, dialog)
      }

      function EditOverlay({ t: translate }) {
        const entry = useSyncExternalStore(subscribeDialog, getDialog, getDialog)
        return h(React.Fragment, null,
          h('style', null, CSS),
          entry === null ? null : h(EditDialog, { key: entry.serial, entry, t: translate }))
      }

      // ---- slots -----------------------------------------------------------

      ctx.slots.inject('conversation.chat.user-actions', () => ctx.slots.register({
        name: 'conversation.chat.user-actions', id: 'message-edit', order: 90, locale: NS,
      }, EditAction))

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay', id: 'message-edit-overlay', locale: NS,
      }, EditOverlay))
    }

    return {
      inject: ['slots', 'locale', 'connection', 'sessions', 'uiWorkspace'],
      apply(ctx) { register(ctx) },
    }
  },
})
