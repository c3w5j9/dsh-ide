// @section 20-treeview
// @needs React, editRequestStore, editorStore, h, searchStore, treeStore, uiStore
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

    // Stable numeric ids let primitive selectors compare object slices by identity
    // without allocating in the selector.
    const sliceIds = new WeakMap()
    let sliceSerial = 0
    function sliceId(value) {
      if (!value || typeof value !== 'object') return 0
      let id = sliceIds.get(value)
      if (!id) {
        sliceSerial += 1
        id = sliceSerial
        sliceIds.set(value, id)
      }
      return id
    }

    // >>> testable:tree-window
    const TREE_ROW_H = 23
    const TREE_OVERSCAN = 10

    // Flatten the expanded portion of the tree into fixed-height rows so the
    // renderer only mounts the visible window. Nested recursion previously
    // mounted every expanded descendant and re-rendered all of them on any
    // loading/entries update.
    function flattenTreeEntries(root, entries, expanded) {
      const out = []
      const seen = new Set()
      if (root) seen.add(root)
      const walk = (list, depth) => {
        if (!Array.isArray(list)) return
        for (const entry of list) {
          if (!entry || !entry.path) continue
          const open = Boolean(entry.dir && expanded && expanded[entry.path])
          out.push({ entry: entry, depth: depth, expanded: open })
          if (!open) continue
          const children = entries ? entries[entry.path] : null
          if (!children || seen.has(entry.path)) continue
          seen.add(entry.path)
          walk(children, depth + 1)
        }
      }
      walk(entries ? entries[root] : null, 0)
      return out
    }

    function treeWindowFor(scrollTop, viewportHeight, total) {
      const count = Math.max(0, Number(total) || 0)
      if (!count) return { start: 0, end: 0 }
      const top = Math.max(0, Number(scrollTop) || 0)
      const height = Math.max(0, Number(viewportHeight) || 0)
      const firstVisible = Math.max(0, Math.min(count - 1, Math.floor((top - 2) / TREE_ROW_H)))
      const lastVisible = Math.min(
        count,
        Math.max(firstVisible + 1, Math.ceil((top + height - 2) / TREE_ROW_H)),
      )
      const start = Math.max(0, firstVisible - TREE_OVERSCAN)
      const end = Math.min(count, lastVisible + TREE_OVERSCAN)
      return { start: start, end: end }
    }
    // <<< testable:tree-window

    // Rows only subscribe to whether they are the active file; expansion and
    // loading are passed by the virtualised list.
    function TreeRowInner({ entry, depth, expanded, loading }) {
      const active = useStore(editorStore, (s) => s.active === entry.path)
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
            role: 'treeitem',
            tabIndex: 0,
            'aria-expanded': entry.dir ? expanded : undefined,
            'aria-level': depth + 1,
            onContextMenu: (event) => openRowMenu(event, entry),
            onClick: (event) => {
              // A double click emits two click events. Let the first one toggle
              // (or open) and ignore the second so a quick double click cannot
              // expand and immediately collapse the folder again.
              if (event.detail > 1) return
              if (entry.dir) toggleDir(entry.path)
              else void openFile(entry.path)
            },
            onKeyDown: (event) => {
              if (event.target !== event.currentTarget) return
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              if (entry.dir) toggleDir(entry.path)
              else void openFile(entry.path)
            },
          },
          h(
            'span',
            {
              className: 'dide-caret' + (entry.dir ? '' : ' dide-caret-hidden') + (expanded ? ' dide-caret-open' : ''),
              'aria-hidden': 'true',
            },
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
      const docNow = buildDocument(tab)
      const lineNumber = Math.max(1, Math.min(docNow.lineCount, (hit.line || 1)))
      const index = lineNumber - 1
      const start = docNow.starts && docNow.starts[index] !== undefined ? docNow.starts[index] : 0
      const lineText = docLineText(docNow, index)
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

    // The editor opens in its native-scrolling reading surface. Asking for an
    // exact selection switches that tab into the textarea editing surface and
    // the editor applies the range once it is mounted.
    function revealRange(path, start, end) {
      const safeStart = Math.max(0, Number(start) || 0)
      const safeEnd = Math.max(safeStart, Number(end) || 0)
      editRequestStore.set({
        path,
        start: safeStart,
        end: safeEnd,
        nonce: (editRequestStore.get().nonce || 0) + 1,
      })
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
      // A deeply located row may be outside the mounted window: move the tree
      // scroller to its flattened index first, then wait for the row to mount.
      const currentTree = treeStore.get()
      const flat = flattenTreeEntries(root, currentTree.entries, currentTree.expanded)
      const index = flat.findIndex((item) => item.entry.path === path)
      const treeNode = document.querySelector('.dide-tree')
      if (treeNode && index >= 0) {
        treeNode.scrollTop = Math.max(
          0,
          2 + index * TREE_ROW_H - Math.max(0, treeNode.clientHeight / 2 - TREE_ROW_H / 2),
        )
      }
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
      const query = useStore(searchStore, (s) => s.query)
      const mode = useStore(searchStore, (s) => s.mode)
      const scanning = useStore(searchStore, (s) => s.scanning)
      const scanned = useStore(searchStore, (s) => s.scanned)
      const timedOut = useStore(searchStore, (s) => s.timedOut)
      const truncated = useStore(searchStore, (s) => s.truncated)
      // Results are replaced (never mutated) on each scan; sliceId keeps
      // treeRatio drags from re-rendering the hit list.
      useStore(searchStore, (s) => sliceId(s.results))
      const results = searchStore.get().results
      const root = useStore(uiStore, (s) => s.root)
      const trimmed = query.trim()
      // An empty box means "show me the tree again": no overlay at all.
      if (!trimmed) return null
      if (mode === 'name') {
        // Filename hits are files, not lines: render a file list, no line numbers.
        // Dedupe by path so an older host that answers with content rows still
        // renders one row per file.
        const seen = new Set()
        const files = results.filter((hit) => {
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
            (scanning
              ? t('search.placeholderName')
              : t('search.metaFiles', { files: files.length, scanned })) +
              (timedOut ? ' · ' + t('search.timedOut') : '') +
              (truncated ? ' · ' + t('search.truncated') : ''),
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
      for (const hit of results) {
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
                onClick: () => void openSearchHit(hit, query),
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
          scanning
            ? t('search.contentLabel')
            : t('search.metaHits', { hits: results.length, groups: groups.size, scanned }) +
              (timedOut ? ' · ' + t('search.timedOut') : '') +
              (truncated ? ' · ' + t('search.truncated') : ''),
        ),
        h('div', { className: 'dide-results-scroll' }, rows),
      )
    }

    // Kept outside FilePane so typing a query or toggling a filter re-renders
    // only this small control strip, not the tree header/layout around it.
    function SearchControls() {
      const query = useStore(searchStore, (s) => s.query)
      const mode = useStore(searchStore, (s) => s.mode)
      const caseSensitive = useStore(searchStore, (s) => s.caseSensitive)
      const regex = useStore(searchStore, (s) => s.regex)
      return h(
        'div',
        { className: 'dide-search-bottom' },
        h(
          'div',
          { className: 'dide-search-filters' },
          h(
            'button',
            {
              type: 'button',
              className: 'dide-chip-toggle' + (mode === 'name' ? ' is-on' : ''),
              title: t('search.nameOnly'),
              onClick: () => setSearchOption({ mode: mode === 'name' ? 'content' : 'name' }),
            },
            t('search.nameLabel'),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-chip-toggle' + (caseSensitive ? ' is-on' : ''),
              title: t('search.case'),
              onClick: () => setSearchOption({ caseSensitive: !caseSensitive }),
            },
            'Aa',
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-chip-toggle' + (regex ? ' is-on' : ''),
              title: t('search.regex'),
              onClick: () => setSearchOption({ regex: !regex }),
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
            placeholder: mode === 'name' ? t('search.placeholderName') : t('search.placeholderContent'),
            value: query,
            onChange: (event) => void runSearch(event.target.value),
          }),
        ),
      )
    }
    const MemoSearchControls = React.memo(SearchControls)
    const MemoSearchResults = React.memo(SearchResults)

    // The expanded tree is flattened into fixed-height rows and only the visible
    // window is mounted. Row identity is the path, so expanding/loading a folder
    // leaves existing rows untouched while unseen descendants cost no React nodes.
    function TreeRows({ root, scrollRef }) {
      const tree = useStore(treeStore)
      const rootEntries = root ? tree.entries[root] : null
      const flat = React.useMemo(
        () => flattenTreeEntries(root, tree.entries, tree.expanded),
        [root, tree.entries, tree.expanded],
      )
      const [win, setWin] = React.useState({ start: 0, end: 64 })
      React.useEffect(() => {
        const node = scrollRef && scrollRef.current
        const next = treeWindowFor(node ? node.scrollTop : 0, node ? node.clientHeight : 600, flat.length)
        setWin((current) => (current.start === next.start && current.end === next.end ? current : next))
      }, [flat.length, root, scrollRef])
      React.useEffect(() => {
        const node = scrollRef && scrollRef.current
        if (!node) return undefined
        let frame = 0
        const measure = () => {
          frame = 0
          const next = treeWindowFor(node.scrollTop, node.clientHeight || 600, flat.length)
          setWin((current) => (current.start === next.start && current.end === next.end ? current : next))
        }
        const onScroll = () => {
          if (!frame) frame = window.requestAnimationFrame(measure)
        }
        node.addEventListener('scroll', onScroll, { passive: true })
        let observer = null
        if (typeof window.ResizeObserver === 'function') {
          observer = new window.ResizeObserver(onScroll)
          observer.observe(node)
        }
        return () => {
          node.removeEventListener('scroll', onScroll)
          if (observer) observer.disconnect()
          if (frame) window.cancelAnimationFrame(frame)
        }
      }, [flat.length, root, scrollRef])
      if (!rootEntries) {
        return h('div', { className: 'dide-empty' }, root ? t('tree.loading') : t('tree.openSessionFirst'))
      }
      const start = Math.min(win.start, flat.length)
      const end = Math.min(flat.length, Math.max(start, win.end))
      const rows = []
      for (let index = start; index < end; index += 1) {
        const item = flat[index]
        rows.push(
          h(TreeRow, {
            key: item.entry.path,
            entry: item.entry,
            depth: item.depth,
            expanded: item.expanded,
            loading: Boolean(tree.loading[item.entry.path]),
          }),
        )
      }
      return h(
        'div',
        {
          className: 'dide-tree-list',
          style: {
            paddingTop: start * TREE_ROW_H + 'px',
            paddingBottom: Math.max(0, flat.length - end) * TREE_ROW_H + 'px',
          },
        },
        rows,
      )
    }
    const MemoTreeRows = React.memo(TreeRows)

    function FilePane() {
      const root = useStore(uiStore, (s) => s.root)
      const treeHidden = useStore(treeStore, (s) => s.hidden)
      const treeEntries = useStore(treeStore, (s) => s.entries)
      const treeExpanded = useStore(treeStore, (s) => s.expanded)
      const treeVersion =
        (treeEntries ? sliceId(treeEntries) : 0) + ':' + (treeExpanded ? sliceId(treeExpanded) : 0)
      const showing = useStore(searchStore, (s) => Boolean(s.query.trim()))
      const treeRatio = useStore(searchStore, (s) => s.treeRatio)
      const treeRef = React.useRef(null)
      const bodyRef = React.useRef(null)
      return h(
        'div',
        { className: 'dide-files' },
        h(
          'div',
          { className: 'dide-files-head' },
          h('span', { className: 'dide-files-title', title: root || '' }, root ? nameOf(root) || root : t('common.untitledRoot')),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-icon-btn',
              title: t('tree.newEntryHint'),
              onClick: (event) => {
                const dir = root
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
              className: 'dide-icon-btn' + (treeHidden ? ' dide-icon-btn-on' : ''),
              title: treeHidden ? t('tree.hideHidden') : t('tree.showHidden'),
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
              style: showing ? { flex: treeRatio + ' 1 0' } : undefined,
            },
            h(
              'div',
              { className: 'dide-tree', ref: treeRef, role: 'tree', 'aria-label': root ? nameOf(root) || root : undefined },
              h(MemoTreeRows, { root, scrollRef: treeRef }),
            ),
            // Same overlay scrollbar as the editor: one component, one palette.
            h(VScroll, { targetRef: treeRef, flag: root || '', version: treeVersion }),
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
                { className: 'dide-results-pane', style: { flex: 1 - treeRatio + ' 1 0' } },
                h(MemoSearchResults),
              )
            : null,
        ),
        // Search lives at the bottom edge of the column: the tree keeps the full
        // height, and clearing the box simply uncovers it again.
        h(MemoSearchControls),
      )
    }

    // Line index of an absolute offset, by binary search over the line starts.
