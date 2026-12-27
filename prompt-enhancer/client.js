window.__ModuleLoader__.load({
  id: '@zhaofushuang/dsh-prompt-enhancer',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useSyncExternalStore } = React

    const NS = 'prompt-enhancer'
    const CHANNEL = '/prompt-enhancer'
    const STATE_ATTRIBUTE = 'data-dsh-prompt-enhancer'

    const zh = {
      enhance: '增强提示词',
      restore: '恢复原文',
      loading: '正在增强提示词…',
      enhancedAnnounce: '提示词已增强，可恢复原文。',
      restoredAnnounce: '已恢复原文。',
    }
    const en = {
      enhance: 'Enhance prompt',
      restore: 'Restore original',
      loading: 'Enhancing prompt…',
      enhancedAnnounce: 'Prompt enhanced. Restore original is available.',
      restoredAnnounce: 'Original restored.',
    }

    const CSS = `
.dsh-pe-root {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex: none;
}
.dsh-pe-ghost {
  display: inline-block;
  flex: none;
  width: 28px;
  height: 28px;
  visibility: hidden;
  pointer-events: none;
}
.dsh-pe-button {
  box-sizing: border-box;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  margin: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  cursor: pointer;
  transition: background-color 100ms ease, color 100ms ease;
}
@media (hover: hover) {
  .dsh-pe-root:hover .dsh-pe-button:not([aria-disabled='true']) {
    background: var(--dsw-alias-interactive-bg-hover);
    color: var(--dsw-alias-label-primary);
  }
}
.dsh-pe-button:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
}
.dsh-pe-button[aria-disabled='true'] {
  cursor: progress;
}
.dsh-pe-icon {
  display: block;
  pointer-events: none;
}
.dsh-pe-spinner {
  display: block;
  pointer-events: none;
  animation: dsh-pe-spin 800ms linear infinite;
}
@keyframes dsh-pe-spin {
  to { transform: rotate(360deg); }
}
.dsh-pe-tip {
  box-sizing: border-box;
  position: absolute;
  left: 50%;
  bottom: calc(100% + 6px);
  z-index: 100;
  width: max-content;
  max-width: min(50vw, calc(100vw - 24px));
  padding: 3px 7px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-tooltip-bg);
  color: var(--dsw-alias-tooltip-label);
  font-size: 13px;
  line-height: 20px;
  white-space: pre-line;
  overflow-wrap: break-word;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transform: translateX(-50%);
  transition: opacity 120ms ease, visibility 0s linear 120ms;
}
.dsh-pe-sr {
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
@media (hover: hover) {
  .dsh-pe-root:hover .dsh-pe-tip {
    opacity: 1;
    visibility: visible;
    transition: opacity 120ms ease 240ms, visibility 0s linear 240ms;
  }
}
.dsh-pe-button:focus-visible + .dsh-pe-tip {
  opacity: 1;
  visibility: visible;
  transition: opacity 120ms ease, visibility 0s linear;
}
@media (prefers-reduced-motion: reduce) {
  .dsh-pe-button { transition: none; }
  .dsh-pe-spinner { animation-duration: 2400ms; }
  .dsh-pe-tip { transition: none; }
}
`

    function SparkleIcon() {
      return h('svg', {
        className: 'dsh-pe-icon', viewBox: '0 0 16 16', width: 16, height: 16,
        fill: 'currentColor', 'aria-hidden': true,
      },
      h('path', { d: 'M7.2 2.6C7.7 5.9 9.8 8 13.1 8.5 9.8 9 7.7 11.1 7.2 14.4 6.7 11.1 4.6 9 1.3 8.5 4.6 8 6.7 5.9 7.2 2.6Z' }),
      h('path', { d: 'M12.6 1.2c.2 1.3 1 2.1 2.3 2.3-1.3.2-2.1 1-2.3 2.3-.2-1.3-1-2.1-2.3-2.3 1.3-.2 2.1-1 2.3-2.3Z' }))
    }

    function RestoreIcon() {
      return h('svg', {
        className: 'dsh-pe-icon', viewBox: '0 0 16 16', width: 16, height: 16,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.5,
        strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
      h('path', { d: 'M4.8 4.2 2.5 6.5l2.3 2.3' }),
      h('path', { d: 'M2.8 6.5h6.5a3.7 3.7 0 0 1 0 7.4H6.2' }))
    }

    function Spinner() {
      return h('svg', {
        className: 'dsh-pe-spinner', viewBox: '0 0 16 16', width: 16, height: 16,
        fill: 'none', 'aria-hidden': true,
      },
      h('circle', { cx: 8, cy: 8, r: 5.25, stroke: 'currentColor', strokeOpacity: 0.25, strokeWidth: 1.5 }),
      h('path', { d: 'M8 2.75a5.25 5.25 0 0 1 5.25 5.25', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))
    }

    function clone(value) {
      return JSON.parse(JSON.stringify(value))
    }

    function sameDraft(a, b) {
      if (a === null || a === undefined || b === null || b === undefined) return false
      if (a.text !== b.text) return false
      const commandA = a.command === undefined ? null : a.command.token
      const commandB = b.command === undefined ? null : b.command.token
      if (commandA !== commandB) return false
      const referencesA = a.references ?? []
      const referencesB = b.references ?? []
      if (referencesA.length !== referencesB.length) return false
      for (let i = 0; i < referencesA.length; i += 1) {
        const left = referencesA[i]
        const right = referencesB[i]
        if (left.source !== right.source || left.ref !== right.ref || left.offset !== right.offset
          || left.length !== right.length || left.label !== right.label
          || left.clipboardText !== right.clipboardText
          || (left.appearance ?? null) !== (right.appearance ?? null)
          || Boolean(left.invalid) !== Boolean(right.invalid)) return false
      }
      const quotesA = a.quotes ?? []
      const quotesB = b.quotes ?? []
      if (quotesA.length !== quotesB.length) return false
      for (let i = 0; i < quotesA.length; i += 1) {
        if (JSON.stringify(quotesA[i]) !== JSON.stringify(quotesB[i])) return false
      }
      return true
    }

    /** `claimed` is an idle command-chip state, not a submission in flight. */
    function isEditablePhase(phase) {
      return phase === 'plain' || phase === 'claimed'
    }

    function withoutCommand(snapshot) {
      const copy = clone(snapshot)
      delete copy.command
      return copy
    }

    /**
     * A restored command chip appears asynchronously through the command
     * catalog. While that settles, accepting the command-less spelling lets
     * the enhanced draft stay "restorable" without treating a manual edit as
     * valid.
     */
    function matchesEnhanced(snapshot, state) {
      if (state.phase !== 'enhanced' || snapshot === null || state.enhanced === null) return false
      if (sameDraft(snapshot, state.enhanced)) return true
      return state.settling === true && sameDraft(withoutCommand(snapshot), withoutCommand(state.enhanced))
    }

    /**
     * Turn a DraftSnapshot into an ordered set of locked spans and check
     * whether any editable plain text remains between them.
     */
    function analyzeDraft(snapshot) {
      if (!snapshot || typeof snapshot.text !== 'string') return null
      const text = snapshot.text
      const spans = []
      if (snapshot.command !== undefined) {
        const token = snapshot.command?.token
        const spelling = typeof token === 'string' ? token.trimEnd() : ''
        if (spelling === '' || !text.startsWith(spelling)) return null
        // Include the chip's argument separator (normally the trailing space
        // in `token`) when it is present. DSH re-inserts that separator when
        // rebuilding a command chip; locking it keeps the snapshot stable.
        const end = typeof token === 'string' && token.length > spelling.length && text.startsWith(token)
          ? token.length
          : spelling.length
        spans.push({ kind: 'command', start: 0, end, text: text.slice(0, end), token })
      }
      for (const reference of snapshot.references ?? []) {
        if (!reference || !Number.isInteger(reference.offset) || !Number.isInteger(reference.length)) return null
        const end = reference.offset + reference.length
        if (reference.offset < 0 || end > text.length) return null
        spans.push({
          kind: 'reference', start: reference.offset, end,
          text: text.slice(reference.offset, end), reference,
        })
      }
      for (const quote of snapshot.quotes ?? []) {
        if (!quote || !Number.isInteger(quote.offset) || !Number.isInteger(quote.length)) return null
        const end = quote.offset + quote.length
        if (quote.offset < 0 || end > text.length) return null
        spans.push({
          kind: 'quote', start: quote.offset, end,
          text: text.slice(quote.offset, end), quote,
        })
      }
      spans.sort((left, right) => left.start - right.start || left.end - right.end)
      let cursor = 0
      let hasPlain = false
      for (const span of spans) {
        if (span.end < span.start || span.start < cursor) return null
        if (text.slice(cursor, span.start).trim() !== '') hasPlain = true
        cursor = span.end
      }
      if (text.slice(cursor).trim() !== '') hasPlain = true
      return { spans, hasPlain }
    }

    /** Lock the structured parts with placeholders before sending to the model. */
    function encodeDraft(snapshot) {
      const view = analyzeDraft(snapshot)
      if (view === null || !view.hasPlain) return null
      const nonce = (Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4)).toUpperCase()
      const placeholders = view.spans.map((span, index) => ({
        token: `[[DSH_PE_${nonce}_${index + 1}]]`,
        span,
      }))
      for (const placeholder of placeholders) {
        if (snapshot.text.includes(placeholder.token)) return null
      }
      let encoded = ''
      let cursor = 0
      for (const placeholder of placeholders) {
        encoded += snapshot.text.slice(cursor, placeholder.span.start)
        encoded += placeholder.token
        cursor = placeholder.span.end
      }
      encoded += snapshot.text.slice(cursor)
      return { encoded, placeholders, original: clone(snapshot) }
    }

    /**
     * Require every placeholder to survive exactly once, then rebuild the
     * complete DraftSnapshot (offsets and all) for the edited plain text.
     */
    function decodeDraftResponse(raw, prepared) {
      if (typeof raw !== 'string') return null
      const response = raw.trim()
      if (response === '') return null
      const hits = []
      for (const placeholder of prepared.placeholders) {
        const at = response.indexOf(placeholder.token)
        if (at === -1) return null
        if (response.indexOf(placeholder.token, at + placeholder.token.length) !== -1) return null
        hits.push({ placeholder, at })
      }
      hits.sort((left, right) => left.at - right.at)

      let text = ''
      let cursor = 0
      const references = []
      const quotes = []
      let command
      for (const hit of hits) {
        if (hit.at < cursor) return null
        text += response.slice(cursor, hit.at)
        const start = text.length
        const span = hit.placeholder.span
        if (span.kind === 'command') {
          if (start !== 0) return null
          command = { token: span.token }
        }
        text += span.text
        if (span.kind === 'reference') references.push({ ...span.reference, offset: start })
        else if (span.kind === 'quote') quotes.push({ ...span.quote, offset: start })
        cursor = hit.at + hit.placeholder.token.length
      }
      text += response.slice(cursor)

      const next = { text, references }
      if (command !== undefined) next.command = command
      if (quotes.length > 0) next.quotes = quotes
      const view = analyzeDraft(next)
      if (view === null || !view.hasPlain) return null
      return clone(next)
    }

    function createSessionState() {
      const listeners = new Set()
      const state = {
        phase: 'idle', controller: null, startRev: -1, original: null, enhanced: null,
        settling: false, announce: '',
        version: 0, listeners,
      }
      state.subscribe = (listener) => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      }
      state.getVersion = () => state.version
      state.bump = () => {
        state.version += 1
        for (const listener of [...listeners]) {
          try { listener() } catch { /* one bad subscriber must not break the state */ }
        }
      }
      return state
    }

    function resetState(state, abort) {
      if (abort) {
        try { state.controller?.abort() } catch { /* an already-aborted request is fine */ }
      }
      state.phase = 'idle'
      state.controller = null
      state.startRev = -1
      state.original = null
      state.enhanced = null
      state.settling = false
      state.announce = ''
      state.bump()
    }

    function finishAttempt(state, controller) {
      if (state.controller !== controller) return
      state.phase = 'idle'
      state.controller = null
      state.startRev = -1
      state.original = null
      state.enhanced = null
      state.settling = false
      state.announce = ''
      state.bump()
    }

    function register(ctx) {
      ctx.effect(() => ctx.locale.register(NS, {
        zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en,
      }), 'prompt-enhancer: locale dictionaries')

      const states = new Map()

      function stateFor(sessionId) {
        let state = states.get(sessionId)
        if (state === undefined) {
          state = createSessionState()
          states.set(sessionId, state)
        }
        return state
      }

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

      ctx.effect(() => () => {
        for (const state of states.values()) {
          try { state.controller?.abort() } catch { /* ignore */ }
          state.listeners.clear()
        }
        states.clear()
      }, 'prompt-enhancer: per-session state')

      function PromptEnhanceButton({ sessionId, useInput, t }) {
        const state = stateFor(sessionId)
        const version = useSyncExternalStore(state.subscribe, state.getVersion, state.getVersion)
        const draftRev = useInput(snapshot => snapshot.draftRev)
        const phase = useInput(snapshot => snapshot.phase)
        const facade = facadeFor(sessionId)

        let snapshot = null
        try { snapshot = facade === null ? null : facade.draftSnapshot } catch { snapshot = null }
        const view = snapshot === null ? null : analyzeDraft(snapshot)
        const editable = isEditablePhase(phase)

        useEffect(() => {
          if (state.phase === 'loading') {
            if (!editable || draftRev !== state.startRev) resetState(state, true)
          } else if (state.phase === 'enhanced') {
            if (!editable || snapshot === null) {
              resetState(state, false)
            } else if (sameDraft(snapshot, state.enhanced)) {
              state.settling = false
            } else if (!(state.settling === true
              && sameDraft(withoutCommand(snapshot), withoutCommand(state.enhanced)))) {
              resetState(state, false)
            }
          }
        }, [sessionId, draftRev, phase, version])

        const styleEl = h('style', null, CSS)
        if (facade === null || snapshot === null || view === null || !view.hasPlain || !editable) {
          // Keep the 28px + 12px slot so gaining text does not shift the model
          // selector and send button horizontally. The control stays hidden.
          return h(React.Fragment, null, styleEl,
            h('span', { className: 'dsh-pe-ghost', 'aria-hidden': true }))
        }

        let mode = 'enhance'
        if (matchesEnhanced(snapshot, state)) mode = 'restore'
        else if (state.phase === 'loading' && state.startRev === draftRev) mode = 'loading'

        const label = mode === 'restore' ? t('restore') : mode === 'loading' ? t('loading') : t('enhance')

        function runRestore() {
          const live = facadeFor(sessionId)
          if (live === null) return
          try {
            const current = live.draftSnapshot
            if (!matchesEnhanced(current, state) || state.original === null) {
              resetState(state, false)
              return
            }
            const original = state.original
            state.phase = 'idle'
            state.controller = null
            state.startRev = -1
            state.original = null
            state.enhanced = null
            state.settling = false
            state.announce = 'restored'
            live.setDraft(clone(original))
            state.bump()
          } catch {
            resetState(state, false)
          }
        }

        function runEnhance() {
          const live = facadeFor(sessionId)
          if (live === null) return
          let snapshotNow
          let inputNow
          try {
            snapshotNow = clone(live.draftSnapshot)
            inputNow = live.state.getSnapshot()
            const prepared = encodeDraft(snapshotNow)
            if (prepared === null || !isEditablePhase(inputNow.phase)) return

            if (state.controller !== null) {
              try { state.controller.abort() } catch { /* ignore */ }
            }
            const controller = new AbortController()
            state.phase = 'loading'
            state.controller = controller
            state.startRev = inputNow.draftRev
            state.original = null
            state.enhanced = null
            state.settling = false
            state.announce = ''
            state.bump()

            void (async () => {
              try {
                const result = await ctx.connection.rpc.call(CHANNEL, 'enhance', {
                  sessionId, draft: prepared.encoded,
                }, controller.signal)
                if (state.controller !== controller) return
                if (!result || result.ok !== true || !result.value || typeof result.value.text !== 'string') {
                  finishAttempt(state, controller)
                  return
                }
                const currentFacade = facadeFor(sessionId)
                if (currentFacade === null) {
                  finishAttempt(state, controller)
                  return
                }
                const now = currentFacade.state.getSnapshot()
                const nowSnapshot = currentFacade.draftSnapshot
                if (!isEditablePhase(now.phase) || now.draftRev !== inputNow.draftRev
                  || !sameDraft(nowSnapshot, snapshotNow)) {
                  finishAttempt(state, controller)
                  return
                }
                const next = decodeDraftResponse(result.value.text, prepared)
                if (next === null) {
                  finishAttempt(state, controller)
                  return
                }
                const unchanged = sameDraft(next, snapshotNow)
                state.phase = 'enhanced'
                state.startRev = -1
                state.original = snapshotNow
                state.enhanced = next
                state.settling = !unchanged && next.command !== undefined
                if (!unchanged) currentFacade.setDraft(clone(next))
                state.controller = null
                state.announce = 'enhanced'
                state.bump()
              } catch {
                finishAttempt(state, controller)
              }
            })()
          } catch {
            resetState(state, false)
          }
        }

        const onClick = mode === 'restore' ? runRestore : mode === 'enhance' ? runEnhance : undefined
        const announcement = state.announce === 'enhanced'
          ? t('enhancedAnnounce')
          : state.announce === 'restored' ? t('restoredAnnounce') : ''

        return h(React.Fragment, null,
          styleEl,
          h('span', { className: 'dsh-pe-root' },
            h('button', {
              type: 'button',
              className: 'dsh-pe-button',
              [STATE_ATTRIBUTE]: mode,
              'aria-label': label,
              'aria-busy': mode === 'loading' ? 'true' : undefined,
              'aria-disabled': mode === 'loading' ? 'true' : undefined,
              onClick,
            }, mode === 'loading' ? h(Spinner) : mode === 'restore' ? h(RestoreIcon) : h(SparkleIcon)),
            h('span', {
              className: 'dsh-pe-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true',
            }, announcement),
            h('span', { className: 'dsh-pe-tip', role: 'tooltip' }, label)))
      }

      ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
        name: 'conversation.input.right',
        id: 'prompt-enhancer',
        order: 100,
        locale: NS,
      }, PromptEnhanceButton))
    }

    return {
      inject: ['slots', 'locale', 'connection'],
      apply(ctx) { register(ctx) },
    }
  },
})
