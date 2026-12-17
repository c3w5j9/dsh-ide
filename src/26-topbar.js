// @section 26-topbar
// @needs React, clientCtx, h, pickerStore, uiStore, wsStore
    /* ------------------------------------------------------------ topbar path */

    // The path in the bar is the workspace root, not the open file: click to
    // type a folder, or use the folder button to browse. Enter switches, Esc
    // cancels. A folder that is not a workspace yet becomes one on the host.
    function RootPath() {
      const root = useStore(uiStore, (s) => s.root)
      const [editing, setEditing] = React.useState(false)
      const [draft, setDraft] = React.useState('')
      if (editing) {
        return h('input', {
          className: 'dide-root-input',
          autoFocus: true,
          spellCheck: false,
          value: draft,
          onChange: (event) => setDraft(event.target.value),
          onKeyDown: (event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              setEditing(false)
              void applyRoot(draft)
            } else if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              setEditing(false)
            }
          },
          onBlur: () => setEditing(false),
        })
      }
      return h(
        'button',
        {
          type: 'button',
          className: 'dide-root-path',
          title: t('topbar.pathHint', { path: root || t('common.untitledRoot') }),
          onClick: () => {
            setDraft(root || '')
            setEditing(true)
          },
        },
        root || t('common.untitledRoot'),
      )
    }

    function FolderPicker() {
      const picker = useStore(pickerStore)
      if (!picker.open) return null
      const up = picker.path ? parentPath(picker.path) : ''
      return h(
        'div',
        { className: 'dide-picker-mask', onPointerDown: closePicker },
        h(
          'div',
          { className: 'dide-picker', onPointerDown: (event) => event.stopPropagation() },
          h('div', { className: 'dide-picker-head' }, t('picker.title')),
          h('input', {
            className: 'dide-picker-input',
            spellCheck: false,
            value: picker.path,
            onChange: (event) => pickerStore.set({ path: event.target.value }),
            onKeyDown: (event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void loadPickerDir(pickerStore.get().path)
              }
            },
          }),
          h(
            'div',
            { className: 'dide-picker-list' },
            up && up !== picker.path
              ? h('div', { key: 'up', className: 'dide-picker-row', onClick: () => void loadPickerDir(up) }, '..')
              : null,
            picker.loading
              ? h('div', { className: 'dide-picker-note' }, t('picker.loading'))
              : picker.error
                ? h('div', { className: 'dide-picker-note' }, picker.error)
                : picker.entries.length
                  ? picker.entries.map((entry) =>
                      h(
                        'div',
                        {
                          key: entry.path,
                          className: 'dide-picker-row',
                          title: entry.path,
                          onClick: () => void loadPickerDir(entry.path),
                        },
                        entry.name,
                      ),
                    )
                  : h('div', { className: 'dide-picker-note' }, t('picker.empty')),
          ),
          h(
            'div',
            { className: 'dide-picker-foot' },
            h('span', { className: 'dide-picker-current', title: picker.path }, picker.path),
            h('button', { type: 'button', className: 'dide-top-btn', onClick: closePicker }, t('common.cancel')),
            h(
              'button',
              {
                type: 'button',
                className: 'dide-top-btn dide-top-btn-primary',
                disabled: picker.busy,
                onClick: () => {
                  closePicker()
                  void applyRoot(picker.path)
                },
              },
              picker.busy ? t('picker.busy') : t('picker.use'),
            ),
          ),
        ),
      )
    }

    function WorkspaceMenu() {
      const menu = useStore(wsStore)
      const uiRoot = useStore(uiStore, (s) => s.root)
      const uiSessionId = useStore(uiStore, (s) => s.sessionId)
      // The snapshot is fed by a Host stream: follow it while the menu is open
      // so a workspace created in another window shows up without reopening.
      React.useEffect(() => {
        if (!menu.open) return undefined
        const service = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('workspaces') : null
        const source = service && service.list
        if (!source || typeof source.subscribe !== 'function') return undefined
        const sync = () => wsStore.set({ items: readWorkspaceList() })
        sync()
        return source.subscribe(sync)
      }, [menu.open])
      if (!menu.open) return null
      return h(
        'div',
        { className: 'dide-picker-mask', onPointerDown: closeWorkspaceMenu },
        h(
          'div',
          { className: 'dide-picker', onPointerDown: (event) => event.stopPropagation() },
          h('div', { className: 'dide-picker-head' }, t('welcome.openWorkspace')),
          h(
            'div',
            { className: 'dide-picker-list' },
            menu.items.length
              ? menu.items.map((item) => {
                  const expanded = Boolean(menu.expanded[item.id])
                  return h(
                    'div',
                    { key: item.id, className: 'dide-ws' },
                    h(
                      'div',
                      { className: 'dide-ws-row' + (item.path === uiRoot ? ' dide-ws-row-current' : '') },
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'dide-ws-toggle' + (expanded ? ' is-open' : ''),
                          title: expanded ? t('picker.collapse') : t('picker.expand'),
                          onClick: () => toggleWorkspace(item.id),
                        },
                        h(Icon, { name: 'chevron' }),
                      ),
                      h(
                        'div',
                        {
                          className: 'dide-ws-main',
                          title: t('picker.workspaceRow', { path: item.path }),
                          onClick: () => void openWorkspaceItem(item),
                        },
                        h('span', { className: 'dide-ws-title' }, item.title),
                        h('span', { className: 'dide-ws-path' }, item.path),
                      ),
                      h('span', { className: 'dide-ws-count' }, String(item.sessions.length)),
                    ),
                    expanded
                      ? h(
                          'div',
                          { className: 'dide-ws-sessions' },
                          item.sessions.length
                            ? item.sessions.map((session) =>
                                h(
                                  'div',
                                  {
                                    key: session.id,
                                    className:
                                      'dide-ws-session' + (session.id === uiSessionId ? ' is-current' : ''),
                                    title: session.id,
                                    onClick: () => void openSessionItem(item, session),
                                  },
                                  h(
                                    'span',
                                    { className: 'dide-ws-session-title' },
                                    session.blank ? t('picker.newSession') : session.title,
                                  ),
                                  h('span', { className: 'dide-ws-session-time' }, shortTime(session.updatedAt)),
                                ),
                              )
                            : h('div', { className: 'dide-picker-note' }, t('picker.noSessions')),
                        )
                      : null,
                  )
                })
              : h('div', { className: 'dide-picker-note' }, t('picker.noWorkspaces')),
          ),
          h(
            'div',
            { className: 'dide-picker-foot' },
            h('span', { className: 'dide-picker-current' }, t('picker.workspaceCount', { count: menu.items.length })),
            h('button', { type: 'button', className: 'dide-top-btn', onClick: closeWorkspaceMenu }, t('common.close')),
          ),
        ),
      )
    }
