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
        let lastKey = ''
        const read = () => {
          // A hidden tab has nothing to mirror; polling it was pure waste.
          if (typeof document !== 'undefined' && document.hidden) return
          const next = readChipStyle()
          const key = next ? JSON.stringify(next) : ''
          if (key === lastKey) return
          lastKey = key
          setChip(next)
        }
        read()
        // Theme/style changes arrive through attributes on the document, so a
        // slow fallback poll is enough; querying the whole DOM + reading computed
        // style every 2.5s used to land in the middle of scrolling frames.
        timer = window.setInterval(read, 10000)
        const onVisible = () => {
          if (typeof document !== 'undefined' && !document.hidden) read()
        }
        document.addEventListener('visibilitychange', onVisible)
        let observer = null
        if (typeof MutationObserver === 'function' && document.documentElement) {
          observer = new MutationObserver(read)
          const filter = ['class', 'style', 'lang', 'data-theme', 'data-color-scheme', 'data-mode']
          observer.observe(document.documentElement, { attributes: true, attributeFilter: filter })
          if (document.body) observer.observe(document.body, { attributes: true, attributeFilter: filter })
        }
        return () => {
          window.clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
          if (observer) observer.disconnect()
        }
      }, [])
      return chip
    }

    function IdeButton(props) {
      const open = useStore(uiStore, (s) => s.open)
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
      const open = useStore(uiStore, (s) => s.open)
      const mounted = useStore(headerStore, (s) => s.mounted)
      if (open || mounted) return null
      return h(IdeButton, { floating: true })
    }

    // Coloured dot per file family: the tree gains information without a second
    // icon set.
