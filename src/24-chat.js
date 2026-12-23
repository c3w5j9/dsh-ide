// @section 24-chat
// @needs DEFAULT_LEFT, DEFAULT_RIGHT, React, h, uiStore
    /* ---------------------------------------------------------------- chat pane */

    // A delivered file card is `<div data-presented-file>` wrapping a button whose
    // `title` is the path resolved against the session cwd. The app opens its own
    // preview from that click; in IDE mode the middle pane is the file viewer, so
    // the click is intercepted in the capture phase before the card's handler runs.
    const CHAT_CARD_SELECTOR = '[data-presented-file]'
    // The "N files changed" card is a different component: each row (and the header
    // of a single-file card) points at a hidden span through `aria-describedby`;
    // that span holds the resolved absolute path.
    const CHANGES_SELECTOR = '[data-changed-files]'
    const ABSOLUTE_PATH = /^(?:[A-Za-z]:[\\/]|\\\\|\/)/

    function chatCardPath(node) {
      if (!node) return ''
      const button = node.tagName === 'BUTTON' ? node : node.querySelector('button')
      const raw = String((button && button.getAttribute('title')) || node.getAttribute('title') || '').trim()
      if (!raw) return ''
      if (ABSOLUTE_PATH.test(raw)) return raw
      // Relative name: resolve against the workspace the IDE has open.
      const root = uiStore.get().root || ''
      if (!root) return raw
      const separator = root.includes('\\') ? '\\' : '/'
      const rest = raw.replace(/^(?:\.?[\\/])+/, '').replace(/[\\/]+/g, separator)
      return root.replace(/[\\/]+$/, '') + separator + rest
    }

    function changedFilePath(node) {
      if (!node || typeof document === 'undefined') return ''
      let element = node.nodeType === 1 ? node : null
      while (element && element !== document.body) {
        const id = element.getAttribute ? element.getAttribute('aria-describedby') : null
        if (id) {
          const holder = document.getElementById(id)
          const text = holder && holder.textContent ? holder.textContent.trim() : ''
          if (text) return text
        }
        if (element.hasAttribute && element.hasAttribute('data-changed-files')) break
        element = element.parentElement
      }
      // Fallback: the hidden path span lives next to the row inside its list item.
      const row = node.closest ? node.closest('li') : null
      const hidden = row ? row.querySelector('span[hidden]') : null
      return hidden && hidden.textContent ? hidden.textContent.trim() : ''
    }

    // The review panel (the app's own diff tab) lists files relative to the
    // session cwd, so a relative entry is resolved against the cwd the Host
    // reports for that session - not against whatever folder the IDE has open.
    // Cached per session, because the IDE can switch sessions without a reload.
    const reviewCwdCache = new Map()

    async function reviewCwdFor(sessionId) {
      const key = String(sessionId || '')
      if (reviewCwdCache.has(key)) return reviewCwdCache.get(key)
      let cwd = ''
      try {
        const info = await get('session', { sessionId: key })
        cwd = String((info && info.cwd) || '')
      } catch {
        cwd = ''
      }
      if (!cwd) cwd = uiStore.get().root || ''
      reviewCwdCache.set(key, cwd)
      return cwd
    }

    function resolveSessionRelativePath(raw, root) {
      if (!raw) return ''
      if (ABSOLUTE_PATH.test(raw)) return raw
      if (!root) return raw
      const separator = root.includes('\\') ? '\\' : '/'
      const rest = raw.replace(/^(?:\.?[\\/])+/, '').replace(/[\\/]+/g, separator)
      return root.replace(/[\\/]+$/, '') + separator + rest
    }

    async function reviewFilePath(node) {
      if (!node) return ''
      // The diff header keeps the current file on its selector button.
      const panel = node.closest ? node.closest('[data-changes-review]') : null
      const selector = (panel && panel.querySelector('[data-review-file]')) || (node.closest && node.closest('[data-review-file]'))
      const raw = selector ? selector.getAttribute('data-review-file') : ''
      if (!raw) return ''
      const cwd = await reviewCwdFor(uiStore.get().sessionId)
      return resolveSessionRelativePath(raw, cwd)
    }

    function ChatPane({ contentRef, composerRef }) {
      const paneRef = React.useRef(null)
      React.useEffect(() => {
        const node = paneRef.current
        if (!node) return undefined
        const onClick = (event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          const target = event.target
          if (!target || typeof target.closest !== 'function') return
          let path = ''
          const card = target.closest(CHAT_CARD_SELECTOR)
          if (card) path = chatCardPath(card)
          else if (target.closest(CHANGES_SELECTOR)) path = changedFilePath(target)
          if (!path) return
          event.preventDefault()
          event.stopPropagation()
          void openPathFromSession(path)
        }
        node.addEventListener('click', onClick, true)
        return () => node.removeEventListener('click', onClick, true)
      }, [])
      return h(
        'div',
        { className: 'dide-chat', ref: paneRef },
        h('div', { className: 'dide-chat-body', ref: contentRef }),
        h('div', { className: 'dide-chat-foot', ref: composerRef }),
      )
    }

    function Resizer({ side, onGrab }) {
      const cleanupRef = React.useRef(null)
      React.useEffect(
        () => () => {
          if (cleanupRef.current) cleanupRef.current()
        },
        [],
      )
      const readWidth = () => uiStore.get()[side]
      const write = (value) => {
        const next = clampWidth(side, value)
        if (uiStore.get()[side] === next) return
        uiStore.set({ [side]: next })
        persistLayout()
      }
      const onPointerDown = (event) => {
        if (event.button !== undefined && event.button !== 0) return
        event.preventDefault()
        if (onGrab) onGrab()
        const startX = event.clientX
        const start = readWidth()
        let value = start
        let lastX = startX
        let lastY = event.clientY
        let frame = 0
        let finished = false
        // Resize the pane directly while dragging. Writing the store here used
        // to re-render the whole shell (including the editor's line layers) for
        // every pointermove; the store only needs the committed width.
        const pane = typeof document !== 'undefined'
          ? document.querySelector(side === 'left' ? '.dide-pane-left' : '.dide-pane-right')
          : null
        // A number following the cursor says what the grip only hints at.
        const tip = document.createElement('div')
        tip.className = 'dide-drag-tip'
        tip.textContent = Math.round(start) + 'px'
        tip.style.transform = `translate(${event.clientX + 14}px, ${event.clientY + 16}px)`
        document.body.appendChild(tip)
        const paint = () => {
          frame = 0
          tip.style.transform = `translate(${lastX + 14}px, ${lastY + 16}px)`
          const delta = lastX - startX
          const next = clampWidth(side, side === 'left' ? start + delta : start - delta)
          if (next === value) return
          value = next
          if (pane) pane.style.width = value + 'px'
          tip.textContent = value + 'px'
        }
        const move = (moveEvent) => {
          lastX = moveEvent.clientX
          lastY = moveEvent.clientY
          if (!frame) frame = window.requestAnimationFrame(paint)
        }
        const up = () => {
          if (finished) return
          finished = true
          if (frame) {
            window.cancelAnimationFrame(frame)
            frame = 0
          }
          // Apply the last queued position before committing, so a quick click
          // or a pointerup between two animation frames cannot lose the drag.
          paint()
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          window.removeEventListener('pointercancel', up)
          window.removeEventListener('blur', up)
          if (cleanupRef.current === up) cleanupRef.current = null
          tip.remove()
          if (value !== start) {
            uiStore.set({ [side]: value })
            persistLayout()
          }
        }
        cleanupRef.current = up
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
        window.addEventListener('pointercancel', up)
        window.addEventListener('blur', up)
      }
      return h(
        'div',
        {
          className: 'dide-resizer dide-resizer-' + side,
          title: (side === 'left' ? t('resize.tree') : t('resize.chat')) + t('resize.suffix'),
          onPointerDown,
          onDoubleClick: () => write(side === 'left' ? DEFAULT_LEFT : DEFAULT_RIGHT),
        },
        h('span', { className: 'dide-resizer-grip' }),
      )
    }
