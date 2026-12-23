// @section 27-popups
// @needs DEBUG, DEFAULT_LEFT, DEFAULT_RIGHT, React, caretStore, currentTheme, dirtyUnloadAllowed, findStore, gotoStore, h, menuStore, paletteStore, uiStore
    /* ------------------------------------------------------ popups & palette */

    function ContextMenu() {
      const menu = useStore(menuStore)
      if (!menu.open) return null
      return h(
        'div',
        {
          className: 'dide-menu-mask',
          onPointerDown: closeMenu,
          onContextMenu: (event) => {
            event.preventDefault()
            closeMenu()
          },
        },
        h(
          'div',
          { className: 'dide-menu', style: { left: menu.x + 'px', top: menu.y + 'px' }, onPointerDown: (event) => event.stopPropagation() },
          menu.items.map((item, index) =>
            h(
              'button',
              { key: item.label + index, type: 'button', className: 'dide-menu-item', onClick: () => { closeMenu(); item.run() } },
              item.label,
            ),
          ),
        ),
      )
    }

    // Arrow keys move the highlight; the list has to follow it. Kept as its own
    // component so the ref/effect live below QuickOpen's early return.
    function PaletteList(props) {
      const listRef = React.useRef(null)
      const active = props.active
      const ranked = props.ranked
      React.useEffect(() => {
        const list = listRef.current
        if (!list) return
        const row = list.querySelector('[data-index="' + active + '"]')
        if (!row) return
        const view = list.getBoundingClientRect()
        const box = row.getBoundingClientRect()
        if (box.top < view.top) list.scrollTop -= view.top - box.top + 4
        else if (box.bottom > view.bottom) list.scrollTop += box.bottom - view.bottom + 4
      }, [active, ranked.length])
      return h(
        'div',
        { className: 'dide-palette-list', ref: listRef },
        props.loading
          ? h('div', { className: 'dide-picker-note' }, t('picker.indexing'))
          : ranked.length
            ? ranked.map((item, index) =>
                h(
                  'div',
                  {
                    key: item.file,
                    'data-index': index,
                    className: 'dide-palette-row' + (props.active === index ? ' is-active' : ''),
                    title: item.file,
                    onMouseEnter: () => paletteStore.set({ active: index }),
                    onClick: () => chooseQuickFile(item.file),
                  },
                  item.file,
                ),
              )
            : h('div', { className: 'dide-picker-note' }, props.query ? t('picker.noMatch') : t('picker.openFirst')),
      )
    }

    function QuickOpen() {
      const palette = useStore(paletteStore)
      const open = palette.open
      // Keyboard navigation and hover only change `active`; ranking the whole
      // file index again on each of those made a large repository janky. Keep
      // the ranking tied to the query and file list only.
      const ranked = React.useMemo(() => {
        if (!open) return []
        const query = palette.query.trim()
        if (!query) return palette.files.slice(0, 40).map((file) => ({ file, score: 0 }))
        return palette.files
          .map((file) => ({ file, score: fuzzyRank(file, query) }))
          .filter((item) => item.score >= 0)
          .sort((left, right) => left.score - right.score)
          .slice(0, 40)
      }, [open, palette.query, palette.files])
      if (!open) return null
      const query = palette.query.trim()
      const active = Math.min(Math.max(palette.active, 0), Math.max(0, ranked.length - 1))
      return h(
        'div',
        { className: 'dide-picker-mask', onPointerDown: closePalette },
        h(
          'div',
          { className: 'dide-palette', onPointerDown: (event) => event.stopPropagation() },
          h('input', {
            className: 'dide-palette-input',
            autoFocus: true,
            spellCheck: false,
            placeholder: t('picker.pathPlaceholder'),
            value: palette.query,
            onChange: (event) => paletteStore.set({ query: event.target.value, active: 0 }),
            onKeyDown: (event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                paletteStore.set({ active: Math.min(active + 1, ranked.length - 1) })
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                paletteStore.set({ active: Math.max(active - 1, 0) })
              } else if (event.key === 'Enter') {
                event.preventDefault()
                const pick = ranked[active]
                if (pick) chooseQuickFile(pick.file)
              } else if (event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                closePalette()
              }
            },
          }),
          h(PaletteList, {
            ranked: ranked,
            active: active,
            loading: palette.loading,
            query: query,
          }),
          h(
            'div',
            { className: 'dide-picker-foot' },
            h(
              'span',
              { className: 'dide-picker-current' },
              t('picker.fileCount', { count: palette.files.length }) + (palette.truncated ? ' · ' + t('picker.truncated') : ''),
            ),
            h('button', { type: 'button', className: 'dide-top-btn', onClick: closePalette }, t('common.close')),
          ),
        ),
      )
    }

    // Slot row for a delivered file card (`contextMenu.content` keyed by 'file').
    function IdeFileContextAction(props) {
      const target = props && props.target
      const dismiss = props && props.dismiss
      const path = target && target.kind === 'file' && target.value ? target.value.path : null
      if (typeof path !== 'string' || !path) return null
      return h(
        'button',
        {
          type: 'button',
          className: 'dide-menu-item dide-menu-item-slot',
          onClick: () => {
            if (typeof dismiss === 'function') dismiss()
            void openPathFromSession(path)
          },
        },
        t('menu.openInIde'),
      )
    }

    async function openPathFromSession(path) {
      if (!uiStore.get().open) await openIde()
      const root = uiStore.get().root
      if (root && path.toLowerCase().startsWith(root.toLowerCase())) {
        await openFile(path)
        return
      }
      const workspace = readWorkspaceList().find((item) => path.toLowerCase().startsWith(item.path.toLowerCase()))
      if (workspace) {
        await openWorkspaceItem(workspace)
        await openFile(path)
        return
      }
      setMessage(t('msg.locateFailed', { path }))
    }

    function reloadClient() {
      const count = dirtyTabCount()
      if (count && !window.confirm(t('dialog.reloadDirty', { count }))) return false
      const backup = flushDraftBackups()
      if (backup.failed > 0 && !window.confirm(t('dialog.reloadDraftFailed', { count: backup.failed }))) return false
      saveIdeState()
      dirtyUnloadAllowed = true
      window.location.reload()
      return true
    }

    const MemoRootPath = React.memo(RootPath)
    const MemoChatPane = React.memo(ChatPane)
    const MemoFilePane = React.memo(FilePane)
    const MemoEditorPane = React.memo(EditorPane)
    const MemoTerminalDrawer = React.memo(TerminalDrawer)
    const MemoStatusBar = React.memo(StatusBar)
    const MemoTerminalToggleButton = React.memo(TerminalToggleButton)

    function IdeShell() {
      // Only the fields that actually shape the shell. A message/busy update or
      // a search-store write must not re-render every pane; each pane subscribes
      // to its own primitive slice.
      const open = useStore(uiStore, (s) => s.open)
      const sessionId = useStore(uiStore, (s) => s.sessionId)
      const storeLeft = useStore(uiStore, (s) => s.left)
      const storeRight = useStore(uiStore, (s) => s.right)
      const contentRef = React.useRef(null)
      const composerRef = React.useRef(null)
      const refsRef = React.useRef({})
      const mainRef = React.useRef(null)
      const [mainWidth, setMainWidth] = React.useState(0)
      // Enter the IDE in painted stages instead of mounting every heavy pane in
      // the click's first commit. 0 = shell, 1 = files, 2 = editor, 3 = chat,
      // 4 = terminal. Each step waits for two frames: the first lets the browser
      // paint what is already mounted, the second commits the next panel.
      const [stage, setStage] = React.useState(0)
      // Dragging a divider means the user picked widths on purpose; the automatic
      // rule steps back until the window itself is resized again.
      const [manual, setManual] = React.useState(false)
      const measuredRef = React.useRef(0)
      refsRef.current.content = contentRef
      refsRef.current.composer = composerRef
      useChatRelocation(open && stage >= 3, sessionId, refsRef)
      const [theme, setTheme] = React.useState(readTheme)

      currentTheme = theme

      React.useEffect(() => {
        if (!open) {
          if (stage !== 0) setStage(0)
          return undefined
        }
        if (stage >= 4) return undefined
        let cancelled = false
        let first = 0
        let second = 0
        const raf =
          typeof window.requestAnimationFrame === 'function'
            ? window.requestAnimationFrame.bind(window)
            : (fn) => window.setTimeout(fn, 16)
        const cancel =
          typeof window.cancelAnimationFrame === 'function'
            ? window.cancelAnimationFrame.bind(window)
            : window.clearTimeout.bind(window)
        first = raf(() => {
          if (cancelled) return
          second = raf(() => {
            if (!cancelled) setStage((value) => Math.min(4, value + 1))
          })
        })
        return () => {
          cancelled = true
          if (first) cancel(first)
          if (second) cancel(second)
        }
      }, [open, stage])

      React.useEffect(() => {
        if (!open) return undefined
        const node = mainRef.current
        if (!node) return undefined
        const apply = () => {
          const next = Math.round(node.clientWidth || node.getBoundingClientRect().width || 0)
          if (measuredRef.current && Math.abs(next - measuredRef.current) > 24) setManual(false)
          measuredRef.current = next
          setMainWidth((prev) => (prev === next ? prev : next))
        }
        apply()
        let observer = null
        if (typeof window.ResizeObserver === 'function') {
          observer = new window.ResizeObserver(apply)
          observer.observe(node)
        }
        window.addEventListener('resize', apply)
        return () => {
          if (observer) observer.disconnect()
          window.removeEventListener('resize', apply)
        }
      }, [open])

      const left = Number(storeLeft) || DEFAULT_LEFT
      const right = Number(storeRight) || DEFAULT_RIGHT
      const compact = !manual && wantsCompact(mainWidth, left, right)
      const sizes = compact ? compactWidths(mainWidth) : null
      const paneLeft = sizes ? sizes.left : left
      const paneRight = sizes ? sizes.right : right
      // Taking hold of a divider in compact mode starts the drag from what is on
      // screen, not from a pixel width the user cannot see any more.
      const grab = () => {
        if (sizes) {
          uiStore.set({ left: sizes.left, right: sizes.right })
          persistLayout()
        }
        setManual(true)
      }

      React.useEffect(() => {
        // readTheme() forces a computed-style read, so do it when the theme
        // actually changes (attributes on the document) and keep only a slow
        // fallback for CSS-variable-only theme switches.
        let last = theme
        const sync = () => {
          if (typeof document !== 'undefined' && document.hidden) return
          const next = readTheme()
          if (next === last) return
          last = next
          setTheme(next)
        }
        const timer = window.setInterval(sync, 15000)
        const onVisible = () => {
          if (typeof document !== 'undefined' && !document.hidden) sync()
        }
        document.addEventListener('visibilitychange', onVisible)
        let observer = null
        if (typeof MutationObserver === 'function' && document.documentElement) {
          observer = new MutationObserver(sync)
          const filter = ['class', 'style', 'data-theme', 'data-color-scheme', 'data-mode']
          observer.observe(document.documentElement, { attributes: true, attributeFilter: filter })
          if (document.body) observer.observe(document.body, { attributes: true, attributeFilter: filter })
        }
        return () => {
          window.clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
          if (observer) observer.disconnect()
        }
      }, [])

      // The diff tab lives outside our panes, so this one listens on the document.
      // Its file-name button must keep opening the switch menu; what is taken over
      // is the header's "open file" tool, plus Ctrl/Cmd+click on the name itself.
      React.useEffect(() => {
        if (!open) return undefined
        const onClick = (event) => {
          if (event.button !== 0) return
          const target = event.target
          if (!target || typeof target.closest !== 'function') return
          const tool = target.closest('[data-review-tool="open-file"]')
          const selector = target.closest('[data-review-file]')
          const modified = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey
          if (!tool && !(selector && modified)) return
          event.preventDefault()
          event.stopPropagation()
          void reviewFilePath(tool || selector).then((path) => {
            if (path) void openPathFromSession(path)
          })
        }
        document.addEventListener('click', onClick, true)
        return () => document.removeEventListener('click', onClick, true)
      }, [open])

      React.useEffect(() => {
        if (!open || !DEBUG) return undefined
        const timer = window.setTimeout(measureLayout, 1500)
        const probeTimer = window.setTimeout(probeStyles, 2200)
        return () => {
          window.clearTimeout(timer)
          window.clearTimeout(probeTimer)
        }
      }, [open])

      React.useEffect(() => {
        if (!open) return undefined
        const onKey = (event) => {
          // Ctrl+J opens a system terminal window in the workspace directory. Alt
          // is accepted as well because a browser tab spends Ctrl+J on its download
          // page (the desktop window does not).
          const combo = event.ctrlKey || event.metaKey
          if (combo && !event.shiftKey && event.key.toLowerCase() === 'j') {
            event.preventDefault()
            toggleTerminal()
            return
          }
          // Esc used to close the whole mode, which made an accidental keypress
          // look like the IDE "disappeared". Closing is now explicit only.
          if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
            if (event.altKey) {
              event.preventDefault()
              void saveAllTabs()
              return
            }
            const active = activeTab()
            if (active) {
              event.preventDefault()
              void saveTab(active.path)
            }
          }
          if ((event.ctrlKey || event.metaKey) && event.altKey && event.key.toLowerCase() === 'r') {
            event.preventDefault()
            reloadClient()
            return
          }
          if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
            // A PDF or a Word tab has no editable text to search.
            if (isTextTab(activeTab())) {
              event.preventDefault()
              findStore.set({ open: true })
            }
          }
          if (combo && !event.altKey && event.key.toLowerCase() === 'h') {
            const active = activeTab()
            if (active && isTextTab(active)) {
              event.preventDefault()
              findStore.set({ open: true, replaceOpen: true })
              window.requestAnimationFrame(() => {
                const selector = findStore.get().query ? '.dide-replace .dide-find-input' : '.dide-find-wrap .dide-find-input'
                const input = document.querySelector(selector)
                if (input && typeof input.focus === 'function') input.focus()
              })
            }
          }
          if (combo && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'g') {
            const active = activeTab()
            if (active && isTextTab(active)) {
              event.preventDefault()
              if (active.mode !== 'edit') patchTab(active.path, () => ({ mode: 'edit' }))
              const at = caretStore.get()
              gotoStore.set({ open: true, value: String(at.line || 1) + ':' + String(at.col || 1) })
            }
          }
          if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'e') {
            const active = activeTab()
            if (active) {
              event.preventDefault()
              void revealInTree(active.path)
            }
          }
          if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'p') {
            event.preventDefault()
            void openPalette()
          }
        }
        window.addEventListener('keydown', onKey, true)
        // Save both the view snapshot and unsaved drafts. A real browser
        // refresh/close with dirty tabs asks first; our explicit reload helper
        // has already asked and set dirtyUnloadAllowed.
        const onBeforeUnload = (event) => {
          saveIdeState()
          flushDraftBackups()
          if (dirtyTabCount() > 0 && !dirtyUnloadAllowed) {
            event.preventDefault()
            event.returnValue = ''
            return ''
          }
          return undefined
        }
        window.addEventListener('beforeunload', onBeforeUnload)
        return () => {
          window.removeEventListener('keydown', onKey, true)
          window.removeEventListener('beforeunload', onBeforeUnload)
        }
      }, [open])

      if (!open) return null
      const showFiles = stage >= 1
      const showEditor = stage >= 2
      const showChat = stage >= 3
      const showTerminal = stage >= 4

      return h(
        'div',
        { className: 'dide-root', 'data-dide-theme': theme },
        h(
          'div',
          { className: 'dide-topbar' },
          h('span', { className: 'dide-brand' }, 'IDE'),
          h(MemoRootPath),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-top-btn dide-top-btn-quiet',
              title: t('topbar.openFolderHint'),
              onClick: () => void chooseFolder(),
            },
            h(Icon, { name: 'folder' }),
            t('welcome.openFolder'),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-top-btn',
              title: t('topbar.openWorkspaceHint'),
              onClick: openWorkspaceMenu,
            },
            t('welcome.openWorkspace'),
          ),
          h(MemoTerminalToggleButton),
          h('span', { className: 'dide-topbar-spacer' }),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-top-btn',
              title: t('topbar.reloadHint'),
              onClick: () => reloadClient(),
            },
            t('topbar.reload'),
          ),
          h(
            'button',
            { type: 'button', className: 'dide-top-btn dide-top-btn-close', onClick: () => closeIde() },
            t('toggle.exit'),
            h('kbd', { className: 'dide-kbd' }, 'Esc'),
          ),
        ),
        h(
          'div',
          { className: 'dide-main' + (compact ? ' dide-main-compact' : ''), ref: mainRef },
          h('div', { className: 'dide-pane dide-pane-left', style: { width: paneLeft + 'px' } }, showFiles ? h(MemoFilePane) : null),
          h(Resizer, { side: 'left', onGrab: grab }),
          h(
            'div',
            { className: 'dide-pane dide-pane-mid' },
            showEditor ? h(MemoEditorPane) : null,
            showTerminal ? h(MemoTerminalDrawer) : null,
            showEditor ? h(MemoStatusBar) : null,
          ),
          h(Resizer, { side: 'right', onGrab: grab }),
          h('div', { className: 'dide-pane dide-pane-right', style: { width: paneRight + 'px' } }, showChat ? h(MemoChatPane, { contentRef, composerRef }) : null),
        ),
        h(FolderPicker),
        h(WorkspaceMenu),
        h(ContextMenu),
        h(QuickOpen),
      )
    }
