// @section 05-tree
// @needs treeStore, uiStore
    /* ------------------------------------------------------------------- tree */

    function setMessage(message) {
      uiStore.set({ message })
    }

    async function loadDir(dir, force) {
      const state = treeStore.get()
      if (!force && state.entries[dir]) return
      treeStore.set((s) => ({ loading: { ...s.loading, [dir]: true } }))
      try {
        const data = await get('tree', {
          path: dir,
          hidden: treeStore.get().hidden ? '1' : '',
        })
        treeStore.set((s) => ({
          entries: { ...s.entries, [dir]: data.entries },
          loading: { ...s.loading, [dir]: false },
        }))
      } catch (error) {
        treeStore.set((s) => ({ loading: { ...s.loading, [dir]: false } }))
        setMessage(t('msg.dirFailed', { error: error.message }))
      }
    }

    function toggleDir(path) {
      const state = treeStore.get()
      const expanded = { ...state.expanded }
      if (expanded[path]) {
        delete expanded[path]
        treeStore.set({ expanded })
        return
      }
      expanded[path] = true
      treeStore.set({ expanded })
      void loadDir(path, false)
    }

    // Reloads the tree while keeping the folders that were open. `keepExpanded`
    // overrides the remembered set (used when restoring a reloaded session).
    async function refreshTree(keepExpanded) {
      const root = uiStore.get().root
      if (!root) return
      const base = keepExpanded && typeof keepExpanded === 'object' ? keepExpanded : treeStore.get().expanded
      const expanded = { ...base, [root]: true }
      treeStore.set({ entries: {}, loading: {}, expanded })
      await loadDir(root, true)
      const extra = Object.keys(expanded).filter((dir) => dir !== root)
      if (extra.length) await Promise.all(extra.map((dir) => loadDir(dir, true)))
    }
