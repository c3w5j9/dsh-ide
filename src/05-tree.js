// @section 05-tree
// @needs treeStore, uiStore
    /* ------------------------------------------------------------------- tree */

    function setMessage(message) {
      uiStore.set({ message })
    }

    // A generation invalidates every in-flight tree response on refresh/root
    // switch; dirRequests dedupes concurrent loads of the same directory and
    // lets a forced reload cancel (and supersede) an older one.
    let treeGeneration = 0
    const dirRequests = new Map()
    const DIR_LOAD_CONCURRENCY = 4

    // Snapshot version 2 is the first one where every expanded folder in a
    // snapshot was opened by the user. Older snapshots (or the pre-version
    // format) also contained folders the IDE expanded by itself on startup, so
    // restoring them would defeat the collapsed-by-default tree.
    // >>> testable:tree-defaults
    const TREE_STATE_VERSION = 2

    function restoredExpandedState(saved) {
      if (!saved || saved.treeVersion !== TREE_STATE_VERSION) return {}
      const source = saved.expanded
      if (!source || typeof source !== 'object' || Array.isArray(source)) return {}
      const expanded = {}
      for (const [path, open] of Object.entries(source)) {
        if (open === true && typeof path === 'string' && path) expanded[path] = true
      }
      return expanded
    }
    // <<< testable:tree-defaults

    async function runLimited(items, limit, worker) {
      let next = 0
      const width = Math.min(Math.max(1, limit || 1), items.length)
      const runners = []
      for (let index = 0; index < width; index += 1) {
        runners.push((async () => {
          while (next < items.length) {
            const item = items[next]
            next += 1
            await worker(item)
          }
        })())
      }
      await Promise.all(runners)
    }

    function loadDir(dir, force) {
      const state = treeStore.get()
      if (!force && state.entries[dir]) return Promise.resolve()
      const root = uiStore.get().root || ''
      const hidden = Boolean(state.hidden)
      const key = root + '\0' + (hidden ? '1' : '0') + '\0' + dir
      const generation = treeGeneration
      const current = dirRequests.get(key)
      if (current && !force && current.generation === generation) return current.promise
      if (current && current.controller) current.controller.abort()
      const controller = typeof AbortController === 'function' ? new AbortController() : null
      const record = { generation, root, controller }
      const promise = (async () => {
        treeStore.set((s) => ({ loading: { ...s.loading, [dir]: true } }))
        try {
          const data = await get(
            'tree',
            { path: dir, hidden },
            controller ? { signal: controller.signal } : undefined,
          )
          if (generation !== treeGeneration || dirRequests.get(key) !== record || (uiStore.get().root || '') !== root) return
          treeStore.set((s) => ({
            entries: { ...s.entries, [dir]: data.entries },
            loading: { ...s.loading, [dir]: false },
          }))
        } catch (error) {
          if (generation !== treeGeneration || dirRequests.get(key) !== record || (uiStore.get().root || '') !== root) return
          treeStore.set((s) => ({ loading: { ...s.loading, [dir]: false } }))
          if (!error || error.name !== 'AbortError') setMessage(t('msg.dirFailed', { error: error.message }))
        } finally {
          if (dirRequests.get(key) === record) dirRequests.delete(key)
        }
      })()
      record.promise = promise
      dirRequests.set(key, record)
      return promise
    }

    async function loadDirs(dirs, force, limit) {
      await runLimited(dirs || [], limit || DIR_LOAD_CONCURRENCY, (dir) => loadDir(dir, Boolean(force)))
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
    async function refreshTree(keepExpanded, options) {
      const root = uiStore.get().root
      if (!root) return
      const silent = Boolean(options && options.silent)
      const base = keepExpanded && typeof keepExpanded === 'object' ? keepExpanded : treeStore.get().expanded
      const expanded = { ...base, [root]: true }
      treeGeneration += 1
      const generation = treeGeneration
      for (const request of dirRequests.values()) {
        if (request.controller) request.controller.abort()
      }
      dirRequests.clear()
      // A silent revalidation keeps the existing rows on screen until fresh
      // listings replace them; only an explicit/root-changing load clears first.
      treeStore.set(silent ? { expanded } : { entries: {}, loading: {}, expanded })
      await loadDir(root, true)
      if (generation !== treeGeneration) return
      const extra = Object.keys(expanded).filter((dir) => dir !== root)
      if (extra.length) await loadDirs(extra, true, DIR_LOAD_CONCURRENCY)
    }
