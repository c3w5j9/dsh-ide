// @section 07-search
// @needs searchStore
    /* ----------------------------------------------------------------- search */

    let searchToken = 0
    let searchTimer = 0

    function setSearchOption(patch) {
      searchStore.set(patch)
      const query = searchStore.get().query
      if (query.trim().length >= 2) void runSearch(query)
    }

    // Drag the divider between the tree and the results to rebalance them.
    function startTreeSplit(event, body) {
      if (!body) return
      event.preventDefault()
      const rect = body.getBoundingClientRect()
      const move = (moveEvent) => {
        const ratio = (moveEvent.clientY - rect.top) / Math.max(1, rect.height)
        searchStore.set({ treeRatio: Math.min(0.8, Math.max(0.2, ratio)) })
      }
      const up = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        window.removeEventListener('pointercancel', up)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', up)
    }

    async function runSearch(query) {
      searchStore.set({ query })
      const token = ++searchToken
      window.clearTimeout(searchTimer)
      if (query.trim().length < 2) {
        searchStore.set({ results: [], scanning: false, scanned: 0, timedOut: false })
        return
      }
      searchStore.set({ scanning: true })
      // One scan per pause instead of one per keystroke: the host walks the tree
      // per request, and typing a word used to queue that walk eight times.
      searchTimer = window.setTimeout(() => {
        void scanTree(query, token)
      }, 220)
    }

    async function scanTree(query, token) {
      const options = searchStore.get()
      try {
        const data = await get('search', {
          q: query,
          limit: 80,
          mode: options.mode === 'name' ? 'name' : '',
          case: options.caseSensitive ? '1' : '',
          regex: options.regex ? '1' : '',
        })
        if (token !== searchToken) return
        searchStore.set({ results: data.results, scanning: false, scanned: data.scanned, timedOut: Boolean(data.timedOut) })
      } catch (error) {
        if (token !== searchToken) return
        searchStore.set({ results: [], scanning: false, scanned: 0, timedOut: false })
        setMessage(t('msg.searchFailed', { error: error.message }))
      }
    }
