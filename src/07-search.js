// @section 07-search
// @needs searchStore
    /* ----------------------------------------------------------------- search */

    let searchToken = 0
    let searchTimer = 0
    let searchAbort = null

    function cancelSearchRequest() {
      window.clearTimeout(searchTimer)
      searchTimer = 0
      if (searchAbort) {
        searchAbort.abort()
        searchAbort = null
      }
    }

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
      cancelSearchRequest()
      if (query.trim().length < 2) {
        searchStore.set({ results: [], scanning: false, scanned: 0, timedOut: false })
        return
      }
      searchStore.set({ scanning: true })
      // One scan per pause instead of one per keystroke: the host walks the tree
      // per request, and typing a word used to queue that walk eight times.
      searchTimer = window.setTimeout(() => {
        const controller = typeof AbortController === 'function' ? new AbortController() : null
        searchAbort = controller
        void scanTree(query, token, controller)
      }, 220)
    }

    async function scanTree(query, token, controller) {
      const options = searchStore.get()
      try {
        const data = await get(
          'search',
          {
            q: query,
            limit: 80,
            mode: options.mode === 'name' ? 'name' : '',
            case: options.caseSensitive ? '1' : '',
            regex: options.regex ? '1' : '',
          },
          controller ? { signal: controller.signal } : undefined,
        )
        if (token !== searchToken) return
        searchStore.set({ results: data.results, scanning: false, scanned: data.scanned, timedOut: Boolean(data.timedOut) })
      } catch (error) {
        if (token !== searchToken || (error && error.name === 'AbortError')) return
        searchStore.set({ results: [], scanning: false, scanned: 0, timedOut: false })
        setMessage(t('msg.searchFailed', { error: error.message }))
      } finally {
        if (controller && searchAbort === controller) searchAbort = null
      }
    }
