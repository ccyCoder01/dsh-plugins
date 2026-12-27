window.__ModuleLoader__.load({
  id: '@zhaofushuang/dsh-session-delete',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useId, useState, useSyncExternalStore } = React

    const NS = 'session-delete'
    const CHANNEL = '/session-delete'

    const zh = {
      deleteSession: '删除会话',
      dialogTitle: '删除会话',
      body: '会话“{title}”将被永久删除，此操作不可恢复。',
      descendants: '将同时删除 {n} 个后代会话。',
      cancel: '取消',
      confirm: '删除会话',
      pending: '正在删除…',
      failed: '删除失败，请重试。',
      deleted: '已删除',
      deletedTitle: '该会话已删除',
    }
    const en = {
      deleteSession: 'Delete session',
      dialogTitle: 'Delete session',
      body: 'The session “{title}” will be permanently deleted. This cannot be undone.',
      descendants: 'This will also delete {n} descendant session(s).',
      cancel: 'Cancel',
      confirm: 'Delete session',
      pending: 'Deleting…',
      failed: 'Delete failed. Please try again.',
      deleted: 'Deleted',
      deletedTitle: 'This session was deleted',
    }

    const CSS = `
.dsh-sd-overlay {
  position: fixed; inset: 0; z-index: 1200; box-sizing: border-box;
  display: flex; align-items: center; justify-content: center; padding: 24px;
  background: var(--dsw-alias-bg-mask-1);
}
.dsh-sd-dialog {
  box-sizing: border-box; position: relative; width: min(420px, 100%);
  max-height: 100%; overflow: auto; padding: 22px 24px 20px;
  border: 0; border-radius: var(--dsw-radius-panel); background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-elevation-prominent); color: var(--dsw-alias-label-primary);
  font-size: 14px; line-height: 22px; text-align: left;
  animation: dsh-sd-in 120ms ease-out;
}
@keyframes dsh-sd-in { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .dsh-sd-dialog { animation: none; } }
.dsh-sd-head { display: flex; align-items: flex-start; gap: 10px; }
.dsh-sd-warning { flex: none; margin-top: 2px; color: var(--dsw-alias-state-error-primary); }
.dsh-sd-title { margin: 0; font-size: 16px; line-height: 24px; font-weight: 500; }
.dsh-sd-body { margin: 12px 0 0; color: var(--dsw-alias-label-secondary); }
.dsh-sd-body strong { color: var(--dsw-alias-label-primary); font-weight: 500; overflow-wrap: anywhere; }
.dsh-sd-extra { margin: 6px 0 0; color: var(--dsw-alias-state-error-primary); }
.dsh-sd-status { margin: 12px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-sd-error { margin: 12px 0 0; color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 18px; }
.dsh-sd-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 22px; }
.dsh-sd-btn {
  box-sizing: border-box; height: 32px; padding: 0 12px; border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px); background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; cursor: pointer;
}
.dsh-sd-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.dsh-sd-btn:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }
.dsh-sd-btn:disabled { opacity: .55; cursor: default; }
.dsh-sd-danger:not(:disabled) { color: var(--dsw-alias-state-error-primary); }
.dsh-sd-ref {
  display: inline; max-width: 100%; margin: 0 2px; color: var(--dsw-alias-state-business-primary);
  font-weight: 500; white-space: inherit; overflow-wrap: anywhere; text-align: inherit;
  border: 0; background: transparent; padding: 0; font-family: inherit; font-size: inherit; line-height: inherit;
}
.dsh-sd-ref-icon { width: 1em; height: 1em; margin-right: 4px; vertical-align: -0.125em; }
.dsh-sd-ref-icon * { vector-effect: non-scaling-stroke; }
.dsh-sd-ref-deleted { color: var(--dsw-alias-label-tertiary); }
`

    function format(template, vars) {
      return String(template).replace(/\{(\w+)\}/g, (_, key) => String(vars[key] ?? ''))
    }

    function decodeSessionReference(raw) {
      const marker = 'dsh-session:'
      const at = raw.indexOf(marker)
      if (at < 0) return null
      const payload = raw.slice(at + marker.length).split(/[)\s]/u, 1)[0]
      if (!/^[A-Za-z0-9_-]+$/.test(payload)) return null
      try {
        const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
        const padded = base64 + '='.repeat((4 - base64.length % 4) % 4)
        const id = JSON.parse(atob(padded))
        return typeof id === 'string' ? id : null
      } catch {
        return null
      }
    }

    function SessionGlyph() {
      return h('svg', {
        className: 'dsh-sd-ref-icon', width: 16, height: 16, viewBox: '0 0 16 16',
        fill: 'none', 'aria-hidden': 'true', strokeWidth: 1,
      },
      h('path', { d: 'M5 6.75H11', stroke: 'currentColor' }),
      h('path', { d: 'M5 9H8', stroke: 'currentColor' }),
      h('path', {
        d: 'M2.37067 11.2497C1.5872 9.89252 1.32042 8.29798 1.61945 6.7597C1.91847 5.22141 2.76317 3.84293 3.99801 2.87809C5.23285 1.91325 6.7747 1.427 8.33964 1.50888C9.90458 1.59076 11.3873 2.23526 12.5147 3.32369C13.6422 4.41232 14.3384 5.8717 14.4751 7.43304C14.6118 8.99438 14.1797 10.5525 13.2585 11.8205C12.3372 13.0885 10.9889 13.9809 9.4617 14.3334C8.18666 14.6277 6.8587 14.529 5.64964 14.0601C5.17095 13.8745 4.76937 13.4929 4.26509 13.3963C3.67389 13.2832 2.95232 13.5595 2.0377 14.3334',
        stroke: 'currentColor',
      }))
    }

    function DialogIcon() {
      return h('svg', {
        className: 'dsh-sd-warning', width: 20, height: 20, viewBox: '0 0 20 20',
        fill: 'none', 'aria-hidden': 'true',
      },
      h('circle', { cx: 10, cy: 10, r: 8, stroke: 'currentColor', strokeWidth: 1.5 }),
      h('path', { d: 'M10 5.6v5.2', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }),
      h('circle', { cx: 10, cy: 14, r: 1, fill: 'currentColor' }))
    }

    function register(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en }),
        'session-delete: locale dictionaries')
      const t = ctx.locale.bind(NS)

      function call(endpoint, payload, signal) {
        return ctx.connection.rpc.call(CHANNEL, endpoint, payload, signal)
      }

      // ---- shared UI state ------------------------------------------------

      const confirmationListeners = new Set()
      let confirmation = null

      function subscribeConfirmation(listener) {
        confirmationListeners.add(listener)
        return () => { confirmationListeners.delete(listener) }
      }

      function getConfirmation() { return confirmation }

      function setConfirmation(next) {
        confirmation = next
        for (const listener of [...confirmationListeners]) {
          try { listener() } catch { /* keep the state usable */ }
        }
      }

      let nonce = 0
      function openConfirmation(request) {
        setConfirmation({ ...request, nonce: ++nonce })
      }

      const deletedListeners = new Set()
      let deletedIds = new Set()
      let deletedLabels = new Set()
      let deletedRevision = 0

      function setDeleted(ids, labels = []) {
        deletedIds = new Set(ids)
        deletedLabels = new Set(labels)
        deletedRevision += 1
        for (const listener of [...deletedListeners]) {
          try { listener() } catch { /* keep the state usable */ }
        }
      }

      function addDeleted(ids, labels = []) {
        const next = new Set(deletedIds)
        const nextLabels = new Set(deletedLabels)
        for (const id of ids) next.add(id)
        for (const label of labels) nextLabels.add(label)
        deletedIds = next
        deletedLabels = nextLabels
        deletedRevision += 1
        for (const listener of [...deletedListeners]) {
          try { listener() } catch { /* keep the state usable */ }
        }
      }

      function subscribeDeleted(listener) {
        deletedListeners.add(listener)
        return () => { deletedListeners.delete(listener) }
      }

      function getDeletedRevision() { return deletedRevision }

      // ---- post-delete navigation ----------------------------------------

      function currentSessionId() {
        try {
          const raw = window.localStorage.getItem('dsh.sessions.current')
          if (raw !== null) {
            const parsed = JSON.parse(raw)
            if (typeof parsed === 'string') return parsed
            if (parsed !== null && typeof parsed === 'object' && typeof parsed.sessionId === 'string') return parsed.sessionId
          }
        } catch { /* fallback: mainReference below */ }
        try {
          const id = ctx.get('uiWorkspace')?.mainReference?.sessionId
          if (typeof id === 'string') return id
        } catch { /* unknown */ }
        return null
      }

      // ---- confirmation overlay ------------------------------------------

      function ConfirmDialog({ t: translate }) {
        const request = useSyncExternalStore(subscribeConfirmation, getConfirmation, getConfirmation)
        if (request === null) return null
        return h(ConfirmForm, { key: request.nonce, request, t: translate })
      }

      function ConfirmForm({ request, t: translate }) {
        const [busy, setBusy] = useState(false)
        const [error, setError] = useState(null)
        const titleId = useId()
        const descriptionId = useId()

        useEffect(() => {
          function onKeyDown(event) {
            if (event.key === 'Escape' && !busy) {
              event.preventDefault()
              setConfirmation(null)
            }
          }
          document.addEventListener('keydown', onKeyDown)
          return () => document.removeEventListener('keydown', onKeyDown)
        }, [busy])

        const close = () => { if (!busy) setConfirmation(null) }

        async function confirm() {
          if (busy) return
          setBusy(true)
          setError(null)
          const beforeCurrent = currentSessionId()
          try {
            const result = await call('delete', { sessionId: request.sessionId, displayTitle: request.displayTitle })
            if (!result || result.ok !== true || !result.value || !Array.isArray(result.value.ids)) {
              setError(translate('failed'))
              setBusy(false)
              return
            }
            const ids = result.value.ids.map(String)
            const labels = Array.isArray(result.value.labels) ? result.value.labels.map(String) : []
            addDeleted(ids, labels)
            setConfirmation(null)
            try { await ctx.sessions.refresh() } catch { /* list still updates by event */ }
            if (beforeCurrent !== null && ids.includes(beforeCurrent)) {
              try { ctx.get('uiWorkspace')?.startSession?.() } catch { /* host event already cleared it */ }
            }
          } catch {
            setError(translate('failed'))
            setBusy(false)
          }
        }

        const title = request.displayTitle && String(request.displayTitle).trim() !== ''
          ? request.displayTitle : '（无标题会话）'

        return h(React.Fragment, null,
          h('style', null, CSS),
          h('div', {
            className: 'dsh-sd-overlay',
            onMouseDown: (event) => { if (event.target === event.currentTarget) close() },
          },
          h('div', {
            className: 'dsh-sd-dialog',
            role: 'alertdialog',
            'aria-modal': 'true',
            'aria-labelledby': titleId,
            'aria-describedby': descriptionId,
          },
          h('div', { className: 'dsh-sd-head' },
            h(DialogIcon),
            h('h2', { className: 'dsh-sd-title', id: titleId }, translate('dialogTitle'))),
          h('p', { className: 'dsh-sd-body', id: descriptionId },
            format(translate('body'), { title }).split(title).map((part, index, parts) => (
              h(React.Fragment, { key: index },
                part,
                index < parts.length - 1 ? h('strong', null, title) : null)))),
          request.descendantCount > 0
            ? h('p', { className: 'dsh-sd-extra' }, format(translate('descendants'), { n: request.descendantCount }))
            : null,
          busy ? h('p', { className: 'dsh-sd-status', role: 'status' }, translate('pending')) : null,
          error === null ? null : h('p', { className: 'dsh-sd-error', role: 'alert' }, error),
          h('div', { className: 'dsh-sd-actions' },
            h('button', {
              type: 'button', className: 'dsh-sd-btn', disabled: busy, autoFocus: true, onClick: close,
            }, translate('cancel')),
            h('button', {
              type: 'button', className: 'dsh-sd-btn dsh-sd-danger', disabled: busy, onClick: confirm,
            }, translate('confirm'))))))
      }

      // ---- deleted @session reference rendering --------------------------

      function SessionReferenceWithDeleted({ node, raw }) {
        useSyncExternalStore(subscribeDeleted, getDeletedRevision, getDeletedRevision)
        const id = decodeSessionReference(raw)
        const label = node?.data?.label ?? raw
        const isDeleted = (id !== null && deletedIds.has(id)) || deletedIds.has(label) || deletedLabels.has(label)
        if (isDeleted) {
          return h('span', {
            className: 'dsh-sd-ref dsh-sd-ref-deleted', title: t('deletedTitle'),
            [ 'data-session-deleted' ]: 'true',
          }, t('deleted'))
        }
        return h('span', { className: 'dsh-sd-ref', title: raw },
          h(SessionGlyph), label)
      }

      // ---- context menu entry --------------------------------------------

      ctx.effect(() => ctx.contextMenus.register({
        id: 'session.delete',
        target: 'session',
        order: 700,
        resolve: async (target, signal) => {
          let deletable = false
          let descendantCount = 0
          try {
            const result = await call('can-delete', { sessionId: target.sessionId }, signal)
            if (result?.ok === true && result.value?.deletable === true) {
              deletable = true
              descendantCount = Number.isInteger(result.value.descendantCount) ? result.value.descendantCount : 0
            }
          } catch { /* unavailable or cancelled: leave the action disabled */ }
          return [{
            id: 'delete',
            label: t('deleteSession'),
            icon: { key: 'workspace.delete' },
            danger: true,
            separatorBefore: true,
            afterContent: true,
            disabled: !deletable,
            run: () => {
              openConfirmation({
                sessionId: target.sessionId,
                displayTitle: target.displayTitle ?? '',
                descendantCount,
              })
            },
          }]
        },
      }), 'session-delete: context menu')

      // ---- overlays and reference component -------------------------------

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay', id: 'session-delete-confirm', locale: NS,
      }, ConfirmDialog))

      ctx.slots.inject('conversation.user.text.node', () => ctx.slots.register({
        name: 'conversation.user.text.node', key: 'session', priority: 1,
      }, SessionReferenceWithDeleted))

      // Load tombstones so "已删除" survives a page reload.
      void (async () => {
        try {
          const result = await call('list-deleted', {})
          if (result?.ok === true && Array.isArray(result.value?.sessionIds)) {
            setDeleted(
              result.value.sessionIds.map(String),
              Array.isArray(result.value.labels) ? result.value.labels.map(String) : [],
            )
          }
        } catch { /* a missing host channel just leaves references unchanged */ }
      })()
    }

    return {
      inject: ['slots', 'locale', 'connection', 'contextMenus', 'sessions', 'uiWorkspace'],
      apply(ctx) { register(ctx) },
    }
  },
})
