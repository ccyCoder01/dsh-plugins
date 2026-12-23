window.__ModuleLoader__.load({
  id: '@local/dsh-composer-predictions',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useLayoutEffect, useId, useRef, useSyncExternalStore } = React

    const NS = 'composer-predictions'
    const CHANNEL = '/composer-predictions'
    const SETTING_KEY = 'dsh.composer-predictions.enabled'

    const zh = {
      settingTitle: '显示输入预测',
      settingDescription: 'Assistant 完成回复后，在空输入框中预测你接下来可能发送的消息。按 Tab 接受为可编辑草稿，不会自动发送。',
      settingAria: '显示输入预测',
      predictionLabel: '输入预测',
      predictionHint: '按 Tab 接受建议，不会自动发送。',
    }
    const en = {
      settingTitle: 'Show predictions',
      settingDescription: 'After an Assistant reply finishes, predict the next message you may send in the empty composer. Press Tab to turn it into editable draft text; it is never sent automatically.',
      settingAria: 'Show predictions',
      predictionLabel: 'Composer prediction',
      predictionHint: 'Press Tab to accept the suggestion. It is not sent automatically.',
    }

    const CSS = `
.dsh-cp-ghost {
  position: absolute;
  top: 12px;
  left: 14px;
  right: 12px;
  z-index: 0;
  color: var(--dsw-alias-label-caption);
  font-family: inherit;
  font-size: inherit;
  line-height: inherit;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
  pointer-events: none;
  user-select: none;
  max-height: calc(var(--dsh-composer-text-max-height, 336px) - 12px);
  overflow: hidden;
}
[data-composer-card]:has(.dsh-cp-ghost) [data-composer-placeholder] {
  visibility: hidden;
}
.dsh-cp-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.dsh-cp-setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 16px 0;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
}
.dsh-cp-setting-title {
  font-size: 14px;
  line-height: 20px;
}
.dsh-cp-setting-description {
  margin-top: 4px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-cp-switch {
  box-sizing: border-box;
  position: relative;
  flex: 0 0 auto;
  width: 36px;
  height: 20px;
  padding: 2px;
  border: 0;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-alias-border-l3);
  cursor: pointer;
}
.dsh-cp-switch[aria-checked='true'] {
  background: var(--dsw-alias-brand-primary);
}
.dsh-cp-switch:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.dsh-cp-thumb {
  display: block;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsw-alias-switch-thumb);
  transition: transform 120ms ease;
}
.dsh-cp-switch[aria-checked='true'] .dsh-cp-thumb {
  transform: translateX(16px);
  background: var(--dsw-alias-label-primary-foreground);
}
@media (prefers-reduced-motion: reduce) {
  .dsh-cp-thumb { transition: none; }
}
`

    function readSetting() {
      try {
        const value = window.localStorage.getItem(SETTING_KEY)
        if (value === '0' || value === 'false') return false
      } catch { /* localStorage can be unavailable; the default stays on */ }
      return true
    }

    function register(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en }),
        'composer-predictions: locale dictionaries')

      // ---- settings ------------------------------------------------------

      let settingEnabled = readSetting()
      const settingListeners = new Set()
      const settings = {
        getSnapshot: () => settingEnabled,
        subscribe(listener) {
          settingListeners.add(listener)
          return () => { settingListeners.delete(listener) }
        },
      }

      function notifySetting() {
        for (const listener of [...settingListeners]) {
          try { listener() } catch { /* one bad subscriber must not break the toggle */ }
        }
      }

      function setSettingEnabled(next) {
        if (next === settingEnabled) return
        settingEnabled = next
        try { window.localStorage.setItem(SETTING_KEY, next ? '1' : '0') } catch { /* memory-only preference */ }
        notifySetting()
        if (!next) {
          for (const id of [...states.keys()]) clearPrediction(id)
        }
      }

      // ---- per-session prediction state ----------------------------------

      const states = new Map()

      function createState() {
        const listeners = new Set()
        const state = { text: null, controller: null, version: 0 }
        state.subscribe = (listener) => {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        }
        state.getVersion = () => state.version
        state.bump = () => {
          state.version += 1
          for (const listener of [...listeners]) {
            try { listener() } catch { /* keep state usable */ }
          }
        }
        return state
      }

      function stateFor(sessionId) {
        let state = states.get(sessionId)
        if (state === undefined) {
          state = createState()
          states.set(sessionId, state)
        }
        return state
      }

      function clearPrediction(sessionId) {
        const state = states.get(sessionId)
        if (state === undefined) return
        if (state.text === null && state.controller === null) return
        const controller = state.controller
        state.controller = null
        state.text = null
        if (controller !== null) {
          try { controller.abort() } catch { /* already aborted */ }
        }
        state.bump()
      }

      // ---- helpers for the composer --------------------------------------

      function facadeFor(sessionId) {
        try {
          const sessions = ctx.get('sessions')
          const conversation = ctx.get('conversation')
          if (sessions === undefined || conversation === undefined) return null
          const scope = sessions.scope(sessionId)
          if (scope === undefined) return null
          return conversation.input.for(scope)
        } catch {
          return null
        }
      }

      function currentSelection() {
        try {
          const raw = window.localStorage.getItem('dsh.sessions.current')
          if (raw !== null) {
            const parsed = JSON.parse(raw)
            if (typeof parsed === 'string') return parsed
            if (parsed !== null && typeof parsed === 'object' && typeof parsed.sessionId === 'string') return parsed.sessionId
          }
        } catch { /* fall through */ }
        try {
          const id = ctx.get('uiWorkspace')?.mainReference?.sessionId
          if (typeof id === 'string') return id
        } catch { /* no main view */ }
        return null
      }

      const activeSessions = new Set()

      // ---- prediction request -------------------------------------------

      function requestPrediction(sessionId) {
        if (!settingEnabled) return
        const state = stateFor(sessionId)
        if (state.controller !== null) {
          try { state.controller.abort() } catch { /* already aborted */ }
        }
        const controller = new AbortController()
        state.controller = controller
        state.text = null
        state.bump()

        void (async () => {
          try {
            const result = await ctx.connection.rpc.call(CHANNEL, 'predict', { sessionId }, controller.signal)
            if (state.controller !== controller) return
            state.controller = null
            if (!result || result.ok !== true) {
              state.bump()
              return
            }
            const text = result.value && typeof result.value.text === 'string' ? result.value.text : ''
            if (text === '') {
              state.bump()
              return
            }
            const summary = ctx.get('sessions')?.list?.getSnapshot()?.byId?.[sessionId]
            if (summary?.running === true) {
              state.bump()
              return
            }
            const facade = facadeFor(sessionId)
            if (facade !== null) {
              const input = facade.state.getSnapshot()
              if (input.draft !== '' || input.attachmentIds.length > 0 || input.phase !== 'plain') {
                state.bump()
                return
              }
            }
            state.text = text
            state.bump()
          } catch {
            if (state.controller === controller) {
              state.controller = null
              state.bump()
            }
          }
        })()
      }

      // ---- turn-completion watcher --------------------------------------

      const previousRunning = new Map()

      function observeList() {
        const snapshot = ctx.sessions.list.getSnapshot()
        const byId = snapshot?.byId ?? {}
        const present = new Set(Object.keys(byId))
        for (const id of [...previousRunning.keys()]) {
          if (!present.has(id)) {
            previousRunning.delete(id)
            clearPrediction(id)
          }
        }
        for (const id of Object.keys(byId)) {
          const summary = byId[id]
          if (summary === undefined) continue
          const running = summary.running === true
          const previous = previousRunning.get(id)
          previousRunning.set(id, running)
          if (previous === undefined) continue
          if (!previous && running) {
            clearPrediction(id)
            continue
          }
          if (previous && !running) {
            if (!settingEnabled) continue
            if (!activeSessions.has(id) && currentSelection() !== id) continue
            requestPrediction(id)
          }
        }
      }

      ctx.effect(() => {
        observeList()
        const unsubscribe = ctx.sessions.list.subscribe(observeList)
        return unsubscribe
      }, 'composer-predictions: observe completed turns')

      ctx.effect(() => () => {
        for (const id of [...states.keys()]) clearPrediction(id)
        states.clear()
      }, 'composer-predictions: state cleanup')

      // ---- composer ghost overlay ---------------------------------------

      function ComposerPredictionGhost({ sessionId, useInput, t }) {
        const state = stateFor(sessionId)
        useSyncExternalStore(state.subscribe, state.getVersion, state.getVersion)
        const draft = useInput(snapshot => snapshot.draft)
        const attachmentCount = useInput(snapshot => snapshot.attachmentIds.length)
        const phase = useInput(snapshot => snapshot.phase)
        const ghostRef = useRef(null)

        const shown = state.text !== null && draft === '' && attachmentCount === 0 && phase === 'plain'

        useEffect(() => {
          activeSessions.add(sessionId)
          return () => { activeSessions.delete(sessionId) }
        }, [sessionId])

        useEffect(() => {
          if (draft !== '' || attachmentCount > 0 || phase !== 'plain') clearPrediction(sessionId)
        }, [draft, attachmentCount, phase, sessionId])

        useLayoutEffect(() => {
          const ghost = ghostRef.current
          if (!shown || ghost === null) return
          const card = ghost.closest('[data-composer-card]')
          const scroll = card?.querySelector('[data-input-scroll]')
          if (!scroll) return
          const previous = scroll.style.minHeight
          const update = () => {
            // The editor starts 4px inside the scrollport and keeps 8px below
            // a one-line draft; grow the scrollport's minimum for wrapped text.
            const height = Math.ceil(ghost.getBoundingClientRect().height)
            scroll.style.minHeight = `${Math.max(36, 4 + height + 8)}px`
          }
          update()
          let observer
          if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(update)
            observer.observe(ghost)
          }
          return () => {
            if (observer !== undefined) observer.disconnect()
            scroll.style.minHeight = previous
          }
        }, [shown, state.text, sessionId])

        useEffect(() => {
          if (!shown) return
          function onKeyDown(event) {
            if (event.defaultPrevented || event.key !== 'Tab' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return
            const ghost = ghostRef.current
            if (ghost === null) return
            const card = ghost.closest('[data-composer-card]')
            if (card === null || card === undefined) return
            const active = document.activeElement
            if (!(active instanceof Element) || !active.matches('[data-composer-input]') || !card.contains(active)) return
            // Let a command / @ menu keep its own Tab handling.
            const hasOpenChooser = [...document.querySelectorAll('[role="listbox"], [role="menu"]')]
              .some(element => element.getClientRects().length > 0)
            if (hasOpenChooser) return
            const facade = facadeFor(sessionId)
            if (facade === null) return
            const input = facade.state.getSnapshot()
            if (input.draft !== '' || input.attachmentIds.length > 0 || input.phase !== 'plain') return
            const text = state.text
            if (text === null) return
            event.preventDefault()
            event.stopPropagation()
            event.stopImmediatePropagation()
            state.text = null
            state.controller = null
            state.bump()
            try {
              facade.setDraft(text)
              facade.focus()
            } catch { /* the editor refused the draft; nothing was sent */ }
          }
          window.addEventListener('keydown', onKeyDown, true)
          return () => window.removeEventListener('keydown', onKeyDown, true)
        }, [shown, sessionId, state.text])

        if (!shown) return null

        return h(React.Fragment, null,
          h('style', null, CSS),
          h('div', { className: 'dsh-cp-ghost', ref: ghostRef, 'aria-hidden': 'true' }, state.text),
          h('span', { className: 'dsh-cp-sr', role: 'status', 'aria-live': 'polite' },
            `${t('predictionLabel')}: ${state.text} ${t('predictionHint')}`))
      }

      ctx.slots.inject('conversation.input.overlay', () => ctx.slots.register({
        name: 'conversation.input.overlay', id: 'composer-predictions', order: 0, locale: NS,
      }, ComposerPredictionGhost))

      // ---- Settings → General → Chat experience → Show predictions -----

      function PredictionSetting({ t }) {
        const enabled = useSyncExternalStore(settings.subscribe, settings.getSnapshot, settings.getSnapshot)
        return h(React.Fragment, null,
          h('style', null, CSS),
          h('div', { className: 'dsh-cp-setting' },
            h('div', null,
              h('div', { className: 'dsh-cp-setting-title' }, t('settingTitle')),
              h('div', { className: 'dsh-cp-setting-description' }, t('settingDescription'))),
            h('button', {
              type: 'button', role: 'switch', 'aria-checked': enabled, 'aria-label': t('settingAria'),
              className: 'dsh-cp-switch', onClick: () => setSettingEnabled(!enabled),
            }, h('span', { className: 'dsh-cp-thumb' }))))
      }

      ctx.slots.inject('settings.general.group.interaction.item', () => ctx.slots.register({
        name: 'settings.general.group.interaction.item', id: 'composer-predictions', order: 30, locale: NS,
      }, PredictionSetting))
    }

    return {
      inject: ['slots', 'locale', 'connection', 'sessions'],
      apply(ctx) { register(ctx) },
    }
  },
})
