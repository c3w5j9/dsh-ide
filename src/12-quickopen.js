// @section 12-quickopen
// @needs paletteStore, uiStore
    /* ------------------------------------------------------------- quick open */

    const fileIndexCache = { root: null, at: 0, files: [], truncated: false }

    async function loadFileIndex(force) {
      const root = uiStore.get().root
      if (!root) return []
      if (!force && fileIndexCache.root === root && Date.now() - fileIndexCache.at < 30000) return fileIndexCache.files
      const data = await get('files', {})
      fileIndexCache.root = root
      fileIndexCache.at = Date.now()
      fileIndexCache.files = Array.isArray(data.files) ? data.files : []
      fileIndexCache.truncated = Boolean(data.truncated)
      return fileIndexCache.files
    }

    async function openPalette() {
      paletteStore.set({ open: true, query: '', active: 0, loading: true, files: [], truncated: false })
      try {
        const files = await loadFileIndex(false)
        paletteStore.set({ files, loading: false, truncated: fileIndexCache.truncated })
      } catch (error) {
        paletteStore.set({ loading: false })
        setMessage(t('msg.indexFailed', { error: error.message }))
      }
    }

    function closePalette() {
      paletteStore.set({ open: false })
    }

    // Subsequence score: every query character must appear in order; an exact
    // substring always outranks a scattered match, and among exact matches the
    // earliest offset wins. Scattered matches are pushed past every exact one so
    // they can never jump ahead of a real hit.
    const SCATTER_BASE = 100000
    function fuzzyRank(path, query) {
      const lower = path.toLowerCase()
      const needle = query.toLowerCase()
      let at = 0
      for (const char of needle) {
        at = lower.indexOf(char, at)
        if (at < 0) return -1
        at += 1
      }
      const exact = lower.lastIndexOf(needle)
      return exact >= 0 ? exact : SCATTER_BASE + lower.length
    }

    function chooseQuickFile(relative) {
      const root = uiStore.get().root
      if (!root) return
      const sep = root.includes('\\') ? '\\' : '/'
      const path = root.replace(/[\\/]+$/, '') + sep + relative.split(/[\\/]/).join(sep)
      closePalette()
      void openFile(path)
    }
