// @section 19-chip
// @needs React, h, headerStore, uiStore
    function IdeButton(props) {
      const open = useStore(uiStore, (s) => s.open)
      return h(
        'button',
        {
          type: 'button',
          className:
            'dide-toggle' +
            (open ? ' dide-toggle-on' : '') +
            (props && props.floating ? ' dide-toggle-float' : ''),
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
