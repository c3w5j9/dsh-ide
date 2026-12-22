// @section 22-welcome
// @needs h, treeStore, uiStore
    function WelcomePane() {
      const ui = useStore(uiStore)
      const tree = useStore(treeStore)
      const entries = ui.root ? tree.entries[ui.root] || [] : []
      const files = entries.filter((entry) => !entry.dir).slice(0, 10)
      const empty = Boolean(ui.root) && entries.length === 0 && !tree.loading[ui.root]
      const saved = readIdeState()
      const recent = (saved && Array.isArray(saved.tabs) ? saved.tabs : [])
        .map((tab) => tab && tab.path)
        .filter((path) => typeof path === 'string')
        .slice(0, 6)
      const shortcuts = [
        ['Ctrl+Shift+I', t('keys.toggle')],
        ['Ctrl+S', t('keys.save')],
        ['Ctrl+Alt+S', t('keys.saveAll')],
        ['Ctrl+F', t('keys.find')],
        ['Ctrl+H', t('keys.replace')],
        ['Ctrl+G', t('keys.goto')],
        ['F12', t('keys.gotoDef')],
        ['Ctrl+J', t('keys.terminal')],
        ['Ctrl+Alt+R', t('keys.reload')],
        ['Tab', t('keys.tab')],
      ]
      return h(
        'div',
        { className: 'dide-welcome' },
        h(
          'div',
          { className: 'dide-welcome-head' },
          h('div', { className: 'dide-welcome-title' }, ui.root ? nameOf(ui.root) || ui.root : t('common.untitledRoot')),
          h('div', { className: 'dide-welcome-path' }, ui.root || t('welcome.pickFolder')),
        ),
        h(
          'div',
          { className: 'dide-welcome-lead' },
          empty
            ? t('welcome.emptyFolder')
            : t('welcome.pickFile'),
        ),
        h(
          'div',
          { className: 'dide-welcome-actions' },
          h(
            'button',
            { type: 'button', className: 'dide-top-btn', onClick: () => void chooseFolder() },
            h(Icon, { name: 'folder' }),
            t('welcome.openFolder'),
          ),
          h('button', { type: 'button', className: 'dide-top-btn', onClick: openWorkspaceMenu }, t('welcome.openWorkspace')),
        ),
        recent.length
          ? h(
              'div',
              { className: 'dide-welcome-section' },
              h('div', { className: 'dide-welcome-label' }, t('welcome.recent')),
              h(
                'div',
                { className: 'dide-welcome-chips' },
                recent.map((path) =>
                  h(
                    'button',
                    { key: path, type: 'button', className: 'dide-chip', title: path, onClick: () => void openFile(path) },
                    nameOf(path),
                  ),
                ),
              ),
            )
          : null,
        files.length
          ? h(
              'div',
              { className: 'dide-welcome-section' },
              h('div', { className: 'dide-welcome-label' }, t('welcome.quickOpen')),
              h(
                'div',
                { className: 'dide-welcome-chips' },
                files.map((entry) =>
                  h(
                    'button',
                    {
                      key: entry.path,
                      type: 'button',
                      className: 'dide-chip',
                      title: entry.path,
                      onClick: () => void openFile(entry.path),
                    },
                    entry.name,
                  ),
                ),
              ),
            )
          : null,
        h(
          'div',
          { className: 'dide-welcome-section' },
          h('div', { className: 'dide-welcome-label' }, t('welcome.shortcuts')),
          h(
            'div',
            { className: 'dide-welcome-keys' },
            shortcuts.map(([key, label]) =>
              h('div', { key: key, className: 'dide-welcome-key' }, h('kbd', null, key), label),
            ),
          ),
        ),
        h(
          'div',
          { className: 'dide-welcome-tip' },
          t('welcome.tip'),
        ),
      )
    }
    // Canvas text never resolves var(), so the stack is inlined here too.
