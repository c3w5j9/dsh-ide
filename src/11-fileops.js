// @section 11-fileops
// @needs editorScroll, editorStore, menuStore, searchStore, treeStore, uiStore, undoStore
    /* --------------------------------------------------------------- file ops */

    function joinPath(dir, name) {
      const sep = dir.includes('\\') ? '\\' : '/'
      return dir.replace(/[\\/]+$/, '') + sep + name
    }

    function refreshAfterWrite(dir) {
      const target = dir || uiStore.get().root
      if (target) void loadDir(target, true)
    }

    async function createEntry(dir, kind) {
      const base = dir || uiStore.get().root
      if (!base) return
      const name = window.prompt(kind === 'dir' ? t('dialog.newFolderName') : t('dialog.newFileName'), kind === 'dir' ? t('dialog.newFolderDefault') : 'untitled.txt')
      if (!name || !name.trim()) return
      const path = joinPath(base, name.trim())
      try {
        await postTo(kind === 'dir' ? 'mkdir' : 'create', { path })
        refreshAfterWrite(base)
        setMessage(t('msg.created', { name: name.trim() }))
        if (kind === 'file') void openFile(path)
      } catch (error) {
        setMessage(t('msg.createFailed', { error: error.message }))
      }
    }

    async function renameEntry(entry) {
      const name = window.prompt(t('dialog.rename'), entry.name)
      if (!name || !name.trim() || name.trim() === entry.name) return
      const next = joinPath(parentPath(entry.path), name.trim())
      const sep = entry.path.includes('\\') ? '\\' : '/'
      // A directory rename moves everything below it, so tabs and cached
      // listings have to follow instead of pointing at stale paths.
      const remap = (path) =>
        path === entry.path ? next : path.startsWith(entry.path + sep) ? next + path.slice(entry.path.length) : path
      try {
        await postTo('rename', { path: entry.path, to: next })
        editorStore.set((state) => ({
          tabs: state.tabs.map((tab) => {
            const moved = remap(tab.path)
            return moved === tab.path ? tab : { ...tab, path: moved, name: nameOf(moved) }
          }),
          active: state.active ? remap(state.active) : null,
        }))
        treeStore.set((state) => {
          const entries = {}
          for (const [dir, list] of Object.entries(state.entries)) {
            entries[remap(dir)] = list.map((child) => {
              const moved = remap(child.path)
              return moved === child.path ? child : { ...child, path: moved, name: nameOf(moved) }
            })
          }
          const expanded = {}
          for (const [dir, value] of Object.entries(state.expanded)) expanded[remap(dir)] = value
          return { entries, expanded }
        })
        // Remembered scroll positions and the search results are keyed by path
        // too; without this they keep pointing at the pre-rename names.
        for (const key of [...editorScroll.keys()]) {
          const moved = remap(key)
          if (moved === key) continue
          editorScroll.set(moved, editorScroll.get(key))
          editorScroll.delete(key)
        }
        searchStore.set((state) => ({
          results: state.results.map((hit) => ({ ...hit, path: remap(hit.path) })),
        }))
        refreshAfterWrite(parentPath(entry.path))
        setMessage(t('msg.renamed', { name: name.trim() }))
      } catch (error) {
        setMessage(t('msg.renameFailed', { error: error.message }))
      }
    }

    async function deleteEntry(entry) {
      if (!window.confirm(t('dialog.remove', { name: entry.name }))) return
      let meta
      try {
        // Reversible by construction: the Host moves the entry into the
        // workspace trash, so nothing is unlinked until the bracket rotates.
        meta = await postTo('trash', { path: entry.path })
      } catch (error) {
        // A stale Host half (client hot-swapped, app not restarted yet) answers
        // "unknown op trash"; say so instead of leaking the transport error.
        const message = String(error && error.message ? error.message : error)
        setMessage(
          message.includes('unknown op')
            ? t('msg.hostOutdated')
            : t('msg.removeFailed', { error: message }),
        )
        return
      }
      // Drop everything that lived under the removed path: tabs, cached
      // listings and expansion flags.
      const within = (path) =>
        path === entry.path || path.startsWith(entry.path + '\\') || path.startsWith(entry.path + '/')
      editorStore.set((state) => {
        const tabs = state.tabs.filter((tab) => !within(tab.path))
        return { tabs, active: tabs.some((tab) => tab.path === state.active) ? state.active : null }
      })
      treeStore.set((state) => {
        const entries = {}
        for (const [dir, list] of Object.entries(state.entries)) if (!within(dir)) entries[dir] = list
        const expanded = {}
        for (const [dir, value] of Object.entries(state.expanded)) if (!within(dir)) expanded[dir] = value
        return { entries, expanded }
      })
      refreshAfterWrite(parentPath(entry.path))
      armUndo({ id: meta.id, name: entry.name, path: entry.path })
      setMessage(t('msg.trashed', { name: entry.name }))
    }

    let undoTimer = 0
    function armUndo(entry) {
      undoStore.set({ entry })
      window.clearTimeout(undoTimer)
      undoTimer = window.setTimeout(() => undoStore.set({ entry: null }), 30000)
    }

    function clearUndo() {
      window.clearTimeout(undoTimer)
      undoStore.set({ entry: null })
    }

    async function undoDelete() {
      const entry = undoStore.get().entry
      if (!entry) return
      clearUndo()
      try {
        await postTo('restore', { id: entry.id })
      } catch (error) {
        setMessage(t('msg.undoFailed', { error: error.message }))
        return
      }
      refreshAfterWrite(parentPath(entry.path))
      setMessage(t('msg.undone', { name: entry.name }))
    }

    function openMenu(x, y, items) {
      // Positioned from the cursor, so keep the popup inside the window.
      const width = 210
      const height = items.length * 30 + 12
      const left = Math.max(6, Math.min(Math.round(x), window.innerWidth - width - 6))
      const top = Math.max(6, Math.min(Math.round(y), window.innerHeight - height - 6))
      menuStore.set({ open: true, x: left, y: top, items })
    }

    function closeMenu() {
      menuStore.set({ open: false, items: [] })
    }

    function openRowMenu(event, entry) {
      event.preventDefault()
      event.stopPropagation()
      const dir = entry.dir ? entry.path : parentPath(entry.path)
      openMenu(event.clientX, event.clientY, [
        { label: t('menu.newFile'), run: () => void createEntry(dir, 'file') },
        { label: t('menu.newFolder'), run: () => void createEntry(dir, 'dir') },
        { label: t('menu.rename'), run: () => void renameEntry(entry) },
        { label: t('menu.remove'), run: () => void deleteEntry(entry) },
      ])
    }
