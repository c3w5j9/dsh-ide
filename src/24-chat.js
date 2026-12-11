// @section 24-chat
// @needs DEFAULT_LEFT, DEFAULT_RIGHT, h, uiStore
    function ChatPane({ contentRef, composerRef }) {
      return h(
        'div',
        { className: 'dide-chat' },
        h('div', { className: 'dide-chat-body', ref: contentRef }),
        h('div', { className: 'dide-chat-foot', ref: composerRef }),
      )
    }

    function Resizer({ side, onGrab }) {
      const readWidth = () => uiStore.get()[side]
      const write = (value) => {
        uiStore.set({ [side]: clampWidth(side, value) })
        persistLayout()
      }
      const onPointerDown = (event) => {
        if (event.button !== undefined && event.button !== 0) return
        event.preventDefault()
        if (onGrab) onGrab()
        const startX = event.clientX
        const start = readWidth()
        // A number following the cursor says what the grip only hints at.
        const tip = document.createElement('div')
        tip.className = 'dide-drag-tip'
        tip.textContent = Math.round(start) + 'px'
        tip.style.transform = `translate(${event.clientX + 14}px, ${event.clientY + 16}px)`
        document.body.appendChild(tip)
        const move = (moveEvent) => {
          const delta = moveEvent.clientX - startX
          const value = clampWidth(side, side === 'left' ? start + delta : start - delta)
          uiStore.set({ [side]: value })
          tip.textContent = value + 'px'
          tip.style.transform = `translate(${moveEvent.clientX + 14}px, ${moveEvent.clientY + 16}px)`
        }
        const up = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          window.removeEventListener('pointercancel', up)
          tip.remove()
          persistLayout()
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
        window.addEventListener('pointercancel', up)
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
