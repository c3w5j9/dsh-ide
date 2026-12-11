// @section 15-relayout
// @needs API, DEBUG, React, clientCtx
    /* --------------------------------------------------------------- relayout */

    // IDE mode hosts the shipped conversation inside the right pane. One region
    // node already contains the message flow AND the composer seat, so it moves
    // whole and returns into a comment placeholder when the IDE closes; moving
    // the pieces separately broke the sticky composer layout.
    const CHAT_SELECTOR = '[data-conversation-content][data-conversation-session]'
    const COMPOSER_SELECTOR = '[data-composer-seat]'

    // Counted for the scroll jank probe: mutations inside the session pane mean the
    // app is re-rendering the conversation, which competes with scrolling for the
    // main thread.
    let chatMutationCount = 0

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
        // The conversation is meant to sit at the newest message on both sides of
        // the switch. Reparenting resets the scroller, so the bottom is re-applied
        // a few times to survive the layout passes that follow a mount.
        const scrollToBottom = (node) => {
          const apply = () => {
            if (!node || !node.isConnected) return
            const all = [node, ...node.querySelectorAll('*')]
            for (const el of all) {
              // Never touch the composer's own draft scroller.
              if (el.closest && el.closest('[data-composer-seat]')) continue
              if (el.scrollHeight > el.clientHeight + 2) el.scrollTop = el.scrollHeight
            }
          }
          apply()
          window.requestAnimationFrame(apply)
          window.setTimeout(apply, 120)
          window.setTimeout(apply, 420)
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
          scrollToBottom(node)
          report('chat-attached', target.key + ' ' + describeEl(node))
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

        // layoutBlank reads rects, and a read right after the editor wrote scrollTop
        // forces a full layout. The timer path therefore only re-measures every few
        // seconds; anything that actually re-attached the conversation measures now.
        let lastBlank = 0
        const sweep = (force) => {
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
          const now = Date.now()
          if (force || changed || now - lastBlank > 4000) {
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
          const chatHeight = chat.getBoundingClientRect().height
          if (!chatHeight) return
          const content = document.querySelector('[data-dsh-ide-moved="content"]')
          const contentHeight = content ? content.getBoundingClientRect().height : 0
          const sid = resolveSessionId()
          let blank
          if (!sid) {
            blank = contentHeight < chatHeight * 0.55
          } else {
            const service = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('sessions') : null
            const source = service && service.list
            const rows = source && typeof source.getSnapshot === 'function' ? source.getSnapshot() : null
            const row = rows && rows.byId ? rows.byId[sid] : null
            // The summary is authoritative: an empty session gets the full-pane
            // hero even if its (empty) transcript box happens to fill the body.
            blank = row ? Boolean(row.blank) : contentHeight < chatHeight * 0.55
          }
          chat.classList.toggle('dide-chat-blank', blank)
          if (DEBUG && !diagSent && typeof performance !== 'undefined') {
            diagSent = true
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
        // own schedule, so polling every 400 ms left a visible gap. Child-list
        // mutations now schedule a sweep (debounced, so a burst of streaming
        // nodes costs one sweep) while a slow timer stays as the fallback for
        // anything the observer cannot see.
        let pending = 0
        let lastSweep = Date.now()
        const runSweep = (force) => {
          if (stopped) return
          lastSweep = Date.now()
          sweep(force)
        }
        const schedule = () => {
          if (stopped || pending) return
          const wait = Math.max(0, 120 - (Date.now() - lastSweep))
          pending = window.setTimeout(() => {
            pending = 0
            runSweep(true)
          }, wait)
        }

        let observer = null
        if (typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.body) {
          // Our own panes churn constantly while the editor scrolls, the tree loads
          // or the status bar updates. None of that can move the conversation, and
          // every scheduled sweep costs a forced layout - so those records are
          // dropped before they schedule anything.
          const ours = ['.dide-pane-mid', '.dide-pane-left', '.dide-topbar', '.dide-status', '.dide-palette', '.dide-menu']
          const relevant = (records) => {
            for (const record of records) {
              const node = record.target && record.target.nodeType === 1 ? record.target : record.target && record.target.parentElement
              if (!node || typeof node.closest !== 'function') return true
              let inside = false
              for (const selector of ours) {
                if (node.closest(selector)) {
                  inside = true
                  break
                }
              }
              if (!inside) return true
            }
            return false
          }
          observer = new MutationObserver((records) => {
            // Counted before filtering: a busy session pane is the other candidate
            // for the long tasks that show up during scrolling.
            for (const record of records) {
              const node = record.target && record.target.nodeType === 1 ? record.target : record.target && record.target.parentElement
              if (node && typeof node.closest === 'function' && node.closest('.dide-pane-right')) chatMutationCount += 1
            }
            if (relevant(records)) schedule()
          })
          // Child lists only: attribute and text churn inside a streaming reply
          // happens constantly and never changes what we need to move.
          observer.observe(document.body, { childList: true, subtree: true })
        }
        const timer = window.setInterval(() => {
          if (stopped) return
          runSweep(false)
        }, 1000)

        return () => {
          stopped = true
          if (pending) window.clearTimeout(pending)
          if (observer) observer.disconnect()
          window.clearInterval(timer)
          for (const target of RELOCATIONS) detach(target)
        }
      }, [open, sessionId])
    }
