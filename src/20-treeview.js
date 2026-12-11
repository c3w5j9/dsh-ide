// @section 20-treeview
// @needs React, editorStore, h, searchStore, treeStore, uiStore
    const FILE_COLORS = {
      py: '#3572a5',
      js: '#e0c53c',
      mjs: '#e0c53c',
      cjs: '#e0c53c',
      ts: '#3178c6',
      tsx: '#3178c6',
      jsx: '#61dafb',
      json: '#cbcb41',
      md: '#519aba',
      markdown: '#519aba',
      html: '#e34c26',
      css: '#8a63d2',
      scss: '#c6538c',
      yml: '#cb171e',
      yaml: '#cb171e',
      toml: '#9c4221',
      sh: '#4eaa25',
      ps1: '#012456',
      png: '#a074c4',
      jpg: '#a074c4',
      jpeg: '#a074c4',
      gif: '#a074c4',
      svg: '#ffb13b',
      webp: '#a074c4',
      ico: '#a074c4',
      sql: '#dad8d8',
      go: '#00add8',
      rs: '#dea584',
      java: '#b07219',
      txt: '#8b949e',
      pdf: '#e5484d',
      docx: '#2b6cb0',
      doc: '#2b6cb0',
      xlsx: '#1d7a46',
      xlsm: '#1d7a46',
      xls: '#1d7a46',
      csv: '#2f9e6b',
      tsv: '#2f9e6b',
    }

    function fileColor(name) {
      const dot = name.lastIndexOf('.')
      const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
      return FILE_COLORS[ext] || 'var(--dide-label-3)'
    }

    // Rows take the tree snapshot and a precomputed `active` flag as props so they
    // can be memoised: editorStore changes on every keystroke, and each row used to
    // subscribe to it and re-render the whole tree per character.
    function TreeRowInner({ entry, depth, tree, active, activePath }) {
      const expanded = Boolean(tree.expanded[entry.path])
      const loading = Boolean(tree.loading[entry.path])
      const children = tree.entries[entry.path]
      return h(
        'div',
        { className: 'dide-node' },
        h(
          'div',
          {
            className: 'dide-row' + (active ? ' dide-row-active' : ''),
            style: { paddingLeft: 6 + depth * 12 + 'px', '--dide-depth': String(depth) },
            title: entry.path,
            'data-path': entry.path,
            onContextMenu: (event) => openRowMenu(event, entry),
            onClick: () => {
              if (entry.dir) toggleDir(entry.path)
              else void openFile(entry.path)
            },
            onDoubleClick: () => {
              if (entry.dir) toggleDir(entry.path)
            },
          },
          h(
            'span',
            { className: 'dide-caret' + (entry.dir ? '' : ' dide-caret-hidden') + (expanded ? ' dide-caret-open' : '') },
            h(Icon, { name: 'chevron' }),
          ),
          h(
            'span',
            { className: 'dide-row-icon' },
            entry.dir
              ? h(Icon, { name: 'folder' })
              : h('span', { className: 'dide-file-dot', style: { background: fileColor(entry.name) } }),
          ),
          h('span', { className: 'dide-row-name' }, entry.name),
          loading ? h('span', { className: 'dide-row-loading' }, '…') : null,
        ),
        entry.dir && expanded && children
          ? h(
              'div',
              { className: 'dide-children' },
              children.map((child) =>
                h(TreeRow, {
                  key: child.path,
                  entry: child,
                  depth: depth + 1,
                  tree: tree,
                  activePath: activePath,
                  active: child.path === activePath,
                }),
              ),
            )
          : null,
      )
    }

    const TreeRow = React.memo(TreeRowInner)

    function relativeTo(path, root) {
      if (!root) return path
      return path.toLowerCase().startsWith(root.toLowerCase()) ? path.slice(root.length + 1) : path
    }

    // Jump to one content hit: open the file, switch to edit, put the selection
    // on the match and centre it, so the hit is visible instead of just "opened".
    async function openSearchHit(hit, query) {
      await openFile(hit.path)
      const tab = editorStore.get().tabs.find((item) => item.path === hit.path)
      if (!tab || !isTextTab(tab) || tab.truncated) return
      if (tab.mode !== 'edit') patchTab(hit.path, () => ({ mode: 'edit' }))
      const text = tab.text || ''
      const lines = text.split('\n')
      const index = Math.max(0, Math.min(lines.length - 1, (hit.line || 1) - 1))
      let start = 0
      for (let i = 0; i < index; i += 1) start += lines[i].length + 1
      const lineText = lines[index] || ''
      let offset = 0
      let length = lineText.length
      const needle = String(query || '')
      if (needle && !searchStore.get().regex) {
        const at = lineText.toLowerCase().indexOf(needle.toLowerCase())
        if (at >= 0) {
          offset = at
          length = needle.length
        }
      }
      revealRange(hit.path, start + offset, start + offset + Math.max(1, length))
    }

    // The textarea only exists after React renders the tab (and possibly after a
    // mode switch), so the range is applied on the next frames.
    function revealRange(path, start, end) {
      let tries = 10
      const attempt = () => {
        const state = editorStore.get()
        if (state.active !== path) return
        const node = document.querySelector('.dide-textarea')
        if (!node) {
          tries -= 1
          if (tries > 0) window.requestAnimationFrame(attempt)
          return
        }
        node.focus()
        node.setSelectionRange(start, end)
        const text = node.value || ''
        const line = text.slice(0, start).split('\n').length
        node.scrollTop = Math.max(0, (line - 1) * 20 - Math.round(node.clientHeight / 2))
      }
      window.requestAnimationFrame(attempt)
    }

    // Expand every folder between the workspace root and the file, then bring its
    // row into view and flash it: the tree is lazy, so the row does not exist
    // until its parents have been loaded.
    async function revealInTree(path) {
      const root = uiStore.get().root
      const dirs = ancestorDirs(root, path)
      if (!dirs.length) {
        setMessage(t('msg.notInTree', { name: nameOf(path) }))
        return
      }
      const expanded = { ...treeStore.get().expanded }
      for (const dir of dirs) expanded[dir] = true
      treeStore.set({ expanded })
      for (const dir of dirs) await loadDir(dir, false)
      const selector = '.dide-row[data-path=' + JSON.stringify(path) + ']'
      const flash = (tries) => {
        const row = document.querySelector(selector)
        if (!row) {
          if (tries > 0) window.setTimeout(() => flash(tries - 1), 60)
          return
        }
        row.scrollIntoView({ block: 'center' })
        row.classList.add('is-flash')
        window.setTimeout(() => row.classList.remove('is-flash'), 900)
      }
      flash(6)
    }

    function dirOf(path, root) {
      const relative = relativeTo(path, root)
      const cut = Math.max(relative.lastIndexOf('\\'), relative.lastIndexOf('/'))
      return cut > 0 ? relative.slice(0, cut) : '.'
    }

    function SearchResults() {
      const search = useStore(searchStore)
      const root = useStore(uiStore).root
      const query = search.query.trim()
      // An empty box means "show me the tree again": no overlay at all.
      if (!query) return null
      if (search.mode === 'name') {
        // Filename hits are files, not lines: render a file list, no line numbers.
        // Dedupe by path so an older host that answers with content rows still
        // renders one row per file.
        const seen = new Set()
        const files = search.results.filter((hit) => {
          if (seen.has(hit.path)) return false
          seen.add(hit.path)
          return true
        })
        return h(
          'div',
          { className: 'dide-results-inner' },
          h(
            'div',
            { className: 'dide-search-meta' },
            (search.scanning
              ? t('search.placeholderName')
              : t('search.metaFiles', { files: files.length, scanned: search.scanned })) +
              (search.timedOut ? ' · ' + t('search.timedOut') : ''),
          ),
          h(
            'div',
            { className: 'dide-results-scroll' },
            files.map((hit) =>
              h(
                'div',
                { key: hit.path, className: 'dide-file-hit', title: hit.path, onClick: () => void openFile(hit.path) },
                h('span', { className: 'dide-file-dot', style: { background: fileColor(hit.path) } }),
                h('span', { className: 'dide-file-hit-name' }, nameOf(hit.path)),
                h('span', { className: 'dide-file-hit-dir' }, dirOf(hit.path, root)),
              ),
            ),
          ),
        )
      }
      // Content hits stay grouped by file with line numbers.
      const groups = new Map()
      for (const hit of search.results) {
        const list = groups.get(hit.path) || []
        list.push(hit)
        groups.set(hit.path, list)
      }
      const rows = []
      for (const [path, hits] of groups) {
        rows.push(
          h(
            'div',
            { key: 'g:' + path, className: 'dide-hit-group', title: path },
            h('span', { className: 'dide-hit-group-name' }, relativeTo(path, root)),
            h('span', { className: 'dide-hit-count' }, String(hits.length)),
          ),
        )
        for (const hit of hits) {
          rows.push(
            h(
              'div',
              {
                key: path + ':' + hit.line + ':' + (hit.text || '').length,
                className: 'dide-hit',
                title: path + ':' + hit.line,
                onClick: () => void openSearchHit(hit, search.query),
              },
              h('span', { className: 'dide-hit-line' }, ':' + hit.line),
              h('div', { className: 'dide-hit-text' }, (hit.text || '').trim().slice(0, 160)),
            ),
          )
        }
      }
      return h(
        'div',
        { className: 'dide-results-inner' },
        h(
          'div',
          { className: 'dide-search-meta' },
          search.scanning
            ? t('search.contentLabel')
            : t('search.metaHits', { hits: search.results.length, groups: groups.size, scanned: search.scanned }),
        ),
        h('div', { className: 'dide-results-scroll' }, rows),
      )
    }

    function FilePane() {
      const ui = useStore(uiStore)
      const tree = useStore(treeStore)
      const search = useStore(searchStore)
      const activePath = useStore(editorStore).active
      const treeRef = React.useRef(null)
      const bodyRef = React.useRef(null)
      const showing = Boolean(search.query.trim())
      const rootEntries = ui.root ? tree.entries[ui.root] : null
      return h(
        'div',
        { className: 'dide-files' },
        h(
          'div',
          { className: 'dide-files-head' },
          h('span', { className: 'dide-files-title', title: ui.root || '' }, ui.root ? nameOf(ui.root) || ui.root : t('common.untitledRoot')),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-icon-btn',
              title: t('tree.newEntryHint'),
              onClick: (event) => {
                const dir = ui.root
                if (!dir) return
                const box = event.currentTarget.getBoundingClientRect()
                openMenu(Math.round(box.left), Math.round(box.bottom + 4), [
                  { label: t('menu.newFile'), run: () => void createEntry(dir, 'file') },
                  { label: t('menu.newFolder'), run: () => void createEntry(dir, 'dir') },
                ])
              },
            },
            h(Icon, { name: 'plus' }),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-icon-btn' + (tree.hidden ? ' dide-icon-btn-on' : ''),
              title: tree.hidden ? t('tree.hideHidden') : t('tree.showHidden'),
              onClick: () => {
                treeStore.set((s) => ({ hidden: !s.hidden, entries: {} }))
                void refreshTree()
              },
            },
            h(Icon, { name: 'eye' }),
          ),
          h(
            'button',
            { type: 'button', className: 'dide-icon-btn', title: t('tree.refresh'), onClick: () => void refreshTree() },
            h(Icon, { name: 'refresh' }),
          ),
        ),
        h(
          'div',
          { className: 'dide-files-body', ref: bodyRef },
          h(
            'div',
            {
              className: 'dide-tree-wrap',
              style: showing ? { flex: search.treeRatio + ' 1 0' } : undefined,
            },
            h(
              'div',
              { className: 'dide-tree', ref: treeRef },
              rootEntries
                ? rootEntries.map((entry) =>
                    h(TreeRow, {
                      key: entry.path,
                      entry: entry,
                      depth: 0,
                      tree: tree,
                      activePath: activePath,
                      active: entry.path === activePath,
                    }),
                  )
                : h('div', { className: 'dide-empty' }, ui.root ? t('tree.loading') : t('tree.openSessionFirst')),
            ),
            // Same overlay scrollbar as the editor: one component, one palette.
            h(VScroll, { targetRef: treeRef, flag: ui.root || '' }),
          ),
          showing
            ? h('div', {
                className: 'dide-splitter',
                title: t('tree.splitHint'),
                onPointerDown: (event) => startTreeSplit(event, bodyRef.current),
              })
            : null,
          showing
            ? h(
                'div',
                { className: 'dide-results-pane', style: { flex: 1 - search.treeRatio + ' 1 0' } },
                h(SearchResults),
              )
            : null,
        ),
        // Search lives at the bottom edge of the column: the tree keeps the full
        // height, and clearing the box simply uncovers it again.
        h(
          'div',
          { className: 'dide-search-bottom' },
          h(
            'div',
            { className: 'dide-search-filters' },
            h(
              'button',
              {
                type: 'button',
                className: 'dide-chip-toggle' + (search.mode === 'name' ? ' is-on' : ''),
                title: t('search.nameOnly'),
                onClick: () => setSearchOption({ mode: search.mode === 'name' ? 'content' : 'name' }),
              },
              t('search.nameLabel'),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'dide-chip-toggle' + (search.caseSensitive ? ' is-on' : ''),
                title: t('search.case'),
                onClick: () => setSearchOption({ caseSensitive: !search.caseSensitive }),
              },
              'Aa',
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'dide-chip-toggle' + (search.regex ? ' is-on' : ''),
                title: t('search.regex'),
                onClick: () => setSearchOption({ regex: !search.regex }),
              },
              '.*',
            ),
          ),
          h(
            'div',
            { className: 'dide-search-box' },
            h(Icon, { name: 'search' }),
            h('input', {
              className: 'dide-search-input',
              placeholder: search.mode === 'name' ? t('search.placeholderName') : t('search.placeholderContent'),
              value: search.query,
              onChange: (event) => void runSearch(event.target.value),
            }),
          ),
        ),
      )
    }

    // Line index of an absolute offset, by binary search over the line starts.