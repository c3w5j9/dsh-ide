// @section 19-chip
// @needs React, h, headerStore, uiStore
    function readChipStyle() {
      const candidates = ['[class*="headerActions"] > *', '[class*="headerMenuButton"]']
      for (const selector of candidates) {
        const node = document.querySelector(selector)
        if (!node) continue
        try {
          const cs = window.getComputedStyle(node)
          const bg = cs.backgroundColor || ''
          const match = /rgba?\(([^)]+)\)/.exec(bg)
          const parts = match ? match[1].split(',').map((item) => parseFloat(item)) : []
          const alpha = parts.length >= 4 ? parts[3] : 1
          if (!bg || bg === 'transparent' || !(alpha >= 0.04)) continue
          return {
            backgroundColor: bg,
            borderRadius: cs.borderRadius,
            color: cs.color,
            fontSize: cs.fontSize,
            height: cs.height,
            paddingLeft: cs.paddingLeft,
            paddingRight: cs.paddingRight,
            gap: cs.columnGap === 'normal' ? '6px' : cs.columnGap,
          }
        } catch {
          /* reference not measurable yet, try the next one */
        }
      }
      return null
    }

    function useChipStyle() {
      const [chip, setChip] = React.useState(null)
      React.useEffect(() => {
        let timer = 0
        const read = () => {
          // A hidden tab has nothing to mirror; polling it was pure waste.
          if (typeof document !== 'undefined' && document.hidden) return
          const next = readChipStyle()
          setChip((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
        }
        read()
        timer = window.setInterval(read, 2500)
        return () => window.clearInterval(timer)
      }, [])
      return chip
    }

    function IdeButton(props) {
      const open = useStore(uiStore).open
      const chip = useChipStyle()
      return h(
        'button',
        {
          type: 'button',
          className:
            'dide-toggle' +
            (open ? ' dide-toggle-on' : '') +
            (chip ? ' dide-toggle-mirror' : '') +
            (props && props.floating ? ' dide-toggle-float' : ''),
          style: chip || undefined,
          'aria-label': t('toggle.label'),
          'aria-pressed': open ? 'true' : 'false',
          // A stable hook for layout probes: the old selector matched the
          // localized label text, so switching language broke measurement.
          'data-dide-toggle': '1',
          onClick: (event) => {
            event.preventDefault()
            event.stopPropagation()
            if (uiStore.get().open) closeIde()
            else void openIde((props && props.sessionId) || null)
          },
        },
        h(IdeGlyph, { active: open }),
        h('span', { className: 'dide-toggle-label' }, 'IDE'),
        open ? h('span', { className: 'dide-live-dot' }) : null,
      )
    }

    function IdeToggle(props) {
      const sessionId = (props && props.sessionId) || null
      React.useEffect(() => {
        headerStore.set({ mounted: true })
        return () => headerStore.set({ mounted: false })
      }, [])
      return h(IdeButton, { sessionId, floating: false })
    }

    // Last-resort entry point: shows a small pill top-right whenever the header
    // seat has not rendered (for example after a host header refactor).
    function IdeLauncher() {
      const ui = useStore(uiStore)
      const header = useStore(headerStore)
      if (ui.open || header.mounted) return null
      return h(IdeButton, { floating: true })
    }

    // Coloured dot per file family: the tree gains information without a second
    // icon set.