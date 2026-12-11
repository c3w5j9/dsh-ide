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

    // Every directory between the workspace root and `path`, root first. The tree
    // has to load and expand each of them before the file's own row exists.
    function ancestorDirs(root, path) {
      if (!root || !path) return []
      const separator = root.includes('\\') ? '\\' : '/'
      const normalize = (value) => String(value).replace(/[\\/]+/g, separator)
      const base = normalize(root).replace(new RegExp(escapeRegExp(separator) + '+$'), '')
      const target = normalize(path)
      if (!target.toLowerCase().startsWith(base.toLowerCase())) return []
      const parts = target.slice(base.length).replace(/^[\\/]+/, '').split(/[\\/]/)
      parts.pop()
      const dirs = [base]
      let current = base
      for (const part of parts) {
        if (!part) continue
        current = current + separator + part
        dirs.push(current)
      }
      return dirs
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
