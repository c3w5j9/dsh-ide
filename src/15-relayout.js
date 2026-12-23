// @section 15-relayout
// @needs API, DEBUG, React, clientCtx
    /* --------------------------------------------------------------- relayout */

    // IDE mode hosts the shipped conversation inside the right pane. One region
    // node already contains the message flow AND the composer seat, so it moves
    // whole and returns into a comment placeholder when the IDE closes; moving
    // the pieces separately broke the sticky composer layout.
    const CHAT_SELECTOR = '[data-conversation-content][data-conversation-session]'
    const COMPOSER_SELECTOR = '[data-composer-seat]'

    // Two app nodes are streamed into the right pane: the transcript region and,
    // separately, the composer seat. They must not overlap: pinning the composer
    // over the scroller covered streaming answers and blocked the wheel.
    const RELOCATIONS = [
      { key: 'content', selector: CHAT_SELECTOR, slot: 'content' },
      { key: 'composer', selector: COMPOSER_SELECTOR, slot: 'composer' },
    ]

    function describeEl(el) {
      if (!el || el.nodeType !== 1) return '?'
      const cls = (el.className && typeof el.className === 'string' ? el.className : '')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 3)
        .join('.')
      const rect = el.getBoundingClientRect()
      return el.tagName.toLowerCase() + (cls ? '.' + cls : '') + ' {' + Math.round(rect.width) + 'x' + Math.round(rect.height) + '}'
    }

    function useChatRelocation(open, sessionId, refsRef) {
      React.useEffect(() => {
        if (!open) return undefined
        let stopped = false
        const moved = new Map()
        // Every deferred bottom pass is owned by this effect so closing or
        // switching sessions cannot leave stale timers scanning a node that now
        // belongs to the app again.
        const timers = new Set()
        const frames = new Set()
        let observer = null
        const discardOwnRecords = () => {
          if (observer && typeof observer.takeRecords === 'function') observer.takeRecords()
        }
        // The conversation is meant to sit at the newest message on both sides of
        // the switch. Reparenting resets the scroller, so the bottom is re-applied
        // a few times to survive the layout passes that follow a mount.
        const scrollToBottom = (node, deferFirst) => {
          const apply = () => {
            if (!node || !node.isConnected) return
            // Never touch the composer's own draft scroller.
            if (node.closest && node.closest('[data-composer-seat]')) return
            const scrollOne = (el) => {
              if (!el || !el.isConnected) return
              if (el.closest && el.closest('[data-composer-seat]')) return
              if (el.scrollHeight > el.clientHeight + 2) el.scrollTop = el.scrollHeight
            }
            let marked = false
            try {
              if (node.matches && node.matches('[data-conversation-scroll]')) marked = true
              const scrollers = node.querySelectorAll ? node.querySelectorAll('[data-conversation-scroll]') : []
              if (scrollers.length) {
                marked = true
                for (const el of scrollers) if (el !== node) scrollOne(el)
              }
            } catch {
              marked = false
            }
            scrollOne(node)
            if (marked) return
            // Older host without the conversation scroll marker: keep the
            // original fallback so bottom landing behaviour does not regress.
            if (!node.querySelectorAll) return
            for (const el of node.querySelectorAll('*')) scrollOne(el)
          }
          // Attaching in the entry effect used to force a full layout read here
          // before the first IDE frame could paint. The first pass is deferred to
          // rAF; detaching on exit keeps its immediate pass.
          if (!deferFirst) apply()
          if (stopped) return
          const frame = window.requestAnimationFrame(() => {
            frames.delete(frame)
            if (!stopped) apply()
          })
          frames.add(frame)
          for (const delay of [120, 420]) {
            const id = window.setTimeout(() => {
              timers.delete(id)
              if (!stopped) apply()
            }, delay)
            timers.add(id)
          }
        }

        const slotOf = (target) => {
          const refs = refsRef.current || {}
          const ref = refs[target.slot]
          return (ref && ref.current) || null
        }

        const detach = (target) => {
          const entry = moved.get(target.key)
          if (!entry) return
          moved.delete(target.key)
          try {
            entry.node.removeAttribute('data-dsh-ide-moved')
            if (entry.placeholder && entry.placeholder.parentNode) {
              entry.placeholder.parentNode.insertBefore(entry.node, entry.placeholder)
            }
            if (entry.placeholder) entry.placeholder.remove()
          } catch {
            /* the app already replaced the node */
          }
          // Back in the app's own layout: land on the newest message again.
          scrollToBottom(entry.node)
        }

        const attach = (target) => {
          const slot = slotOf(target)
          if (!slot) return false
          const node = document.querySelector(target.selector)
          if (!node || slot.contains(node)) return false
          const parent = node.parentNode
          if (!parent) return false
          const placeholder = document.createComment('dsh-ide-' + target.key)
          parent.insertBefore(placeholder, node)
          node.setAttribute('data-dsh-ide-moved', target.key)
          slot.appendChild(node)
          moved.set(target.key, { node, placeholder })
          scrollToBottom(node, true)
          if (DEBUG) report('chat-attached', target.key + ' ' + describeEl(node))
          return true
        }

        // The app re-mounted the conversation: our copy is now a stale transcript.
        // Moving it back would resurrect it beside the new one, so it is dropped
        // and the fresh node is adopted on the next attach.
        const forget = (target) => {
          const entry = moved.get(target.key)
          if (!entry) return
          moved.delete(target.key)
          try {
            if (entry.placeholder && entry.placeholder.parentNode) entry.placeholder.remove()
            entry.node.removeAttribute('data-dsh-ide-moved')
            if (entry.node.parentNode) entry.node.parentNode.removeChild(entry.node)
          } catch {
            /* already detached by the app */
          }
          report('chat-forgot', target.key)
        }

        let lastBlank = 0
        const sweep = (forceBlank) => {
          let changed = false
          for (const target of RELOCATIONS) {
            const entry = moved.get(target.key)
            const slot = slotOf(target)
            if (entry) {
              const current = document.querySelector(target.selector)
              if (current && current !== entry.node) {
                forget(target)
                changed = true
              } else if (!slot || !slot.contains(entry.node)) {
                detach(target)
                changed = true
              }
            }
            if (!moved.has(target.key) && attach(target)) changed = true
          }
          // Our own move/placeholder edits are childList mutations too. Drop
          // those records so attaching does not schedule a second sweep.
          if (changed) discardOwnRecords()
          const now = Date.now()
          if (changed || forceBlank || now - lastBlank > 4000) {
            lastBlank = now
            layoutBlank()
          }
        }

        // A session with no transcript still renders its hero inside the composer
        // seat; our split layout then keeps a full-height empty body above it and
        // the hero sinks to the bottom. Emptiness comes from the session summary
        // (`blank`), with geometry as the fallback when the row is not listed yet.
        let diagSent = false
        const layoutBlank = () => {
          const chat = document.querySelector('.dide-chat')
          if (!chat) return
          const sid = resolveSessionId()
          let row = null
          if (sid) {
            const service = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('sessions') : null
            const source = service && service.list
            const rows = source && typeof source.getSnapshot === 'function' ? source.getSnapshot() : null
            row = rows && rows.byId ? rows.byId[sid] : null
          }
          let blank
          if (row) {
            // The summary is authoritative: an empty session gets the full-pane
            // hero even if its (empty) transcript box happens to fill the body.
            // Reading it before geometry avoids both forced layout reads.
            blank = Boolean(row.blank)
          } else {
            const chatHeight = chat.getBoundingClientRect().height
            if (!chatHeight) return
            const content = document.querySelector('[data-dsh-ide-moved="content"]')
            const contentHeight = content ? content.getBoundingClientRect().height : 0
            blank = contentHeight < chatHeight * 0.55
          }
          chat.classList.toggle('dide-chat-blank', blank)
          if (DEBUG && !diagSent && typeof performance !== 'undefined') {
            diagSent = true
            const content = document.querySelector('[data-dsh-ide-moved="content"]')
            const box = (selector) => {
              const el = document.querySelector(selector)
              if (!el) return null
              const r = el.getBoundingClientRect()
              return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]
            }
            void fetch(API + '/log', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                stage: 'chat-layout',
                detail: JSON.stringify({
                  viewport: [window.innerWidth, window.innerHeight],
                  chat: box('.dide-chat'),
                  body: box('.dide-chat-body'),
                  foot: box('.dide-chat-foot'),
                  content: box('[data-dsh-ide-moved="content"]'),
                  seat: box('[data-composer-seat]'),
                  card: box('[data-dsh-ide-moved="composer"] > *'),
                  session: sid,
                  blank,
                  contentChildren: content ? content.childElementCount : -1,
                }),
              }),
            }).catch(() => {})
          }
        }

        sweep(true)

        // A transcript streams while it is open and the app remounts it on its
        // own schedule. Only mutations that can introduce or remove the
        // conversation/composer node itself (the app's mount point is outside
        // .dide-root) schedule a sweep; ordinary streaming childList churn inside
        // our pane is ignored. The slow timer stays as the fallback.
        let pendingFrame = 0
        let pendingForce = false
        const schedule = (forceBlank) => {
          if (stopped) return
          if (forceBlank) pendingForce = true
          if (pendingFrame) return
          pendingFrame = window.requestAnimationFrame(() => {
            pendingFrame = 0
            const force = pendingForce
            pendingForce = false
            if (stopped) return
            sweep(force)
          })
        }
        const matchesRelocation = (node) => {
          if (!node || node.nodeType !== 1) return false
          if (node.matches && (node.matches(CHAT_SELECTOR) || node.matches(COMPOSER_SELECTOR))) return true
          return Boolean(node.querySelector && node.querySelector(CHAT_SELECTOR + ',' + COMPOSER_SELECTOR))
        }
        if (typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.body) {
          const relevant = (records) => {
            for (const record of records) {
              if (record.type !== 'childList') continue
              const target = record.target && record.target.nodeType === 1
                ? record.target
                : record.target && record.target.parentElement
              if (target && typeof target.closest === 'function' && target.closest('.dide-root')) continue
              const added = record.addedNodes
              if (added) {
                for (let index = 0; index < added.length; index += 1) {
                  if (matchesRelocation(added[index])) return true
                }
              }
              const removed = record.removedNodes
              if (removed) {
                for (let index = 0; index < removed.length; index += 1) {
                  if (matchesRelocation(removed[index])) return true
                }
              }
            }
            return false
          }
          observer = new MutationObserver((records) => {
            if (!stopped && (typeof document === 'undefined' || !document.hidden) && relevant(records)) schedule(true)
          })
          // Child lists only: attribute and text churn inside a streaming reply
          // happens constantly and never changes what we need to move.
          observer.observe(document.body, { childList: true, subtree: true })
        }
        const onVisible = () => {
          if (!stopped && typeof document !== 'undefined' && !document.hidden) schedule(true)
        }
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          document.addEventListener('visibilitychange', onVisible)
        }
        const timer = window.setInterval(() => {
          if (stopped) return
          if (typeof document !== 'undefined' && document.hidden) return
          sweep(false)
        }, 1000)

        return () => {
          stopped = true
          if (pendingFrame) {
            window.cancelAnimationFrame(pendingFrame)
            pendingFrame = 0
          }
          for (const id of timers) window.clearTimeout(id)
          timers.clear()
          for (const id of frames) window.cancelAnimationFrame(id)
          frames.clear()
          if (observer) observer.disconnect()
          if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
            document.removeEventListener('visibilitychange', onVisible)
          }
          window.clearInterval(timer)
          for (const target of RELOCATIONS) detach(target)
          discardOwnRecords()
        }
      }, [open, sessionId])
    }
