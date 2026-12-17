// @section 03-layout
// @needs uiStore
    /* --------------------------------------------------------------- layout */

    const LAYOUT_KEY = 'dsh-ide:layout'
    const OPEN_FLAG = 'dsh-ide:open'
    // IDE state that must survive closing the mode (and a page reload): which
    // workspace, which tabs, which folders were open, where each scroller sat.
    const STATE_KEY = 'dsh-ide:state'
    const editorScroll = new Map()
    const DEFAULT_LEFT = 268
    const DEFAULT_RIGHT = 468
    const MIN_LEFT = 180
    const MIN_RIGHT = 320
    const MIN_MID = 320

    function viewportWidth() {
      if (typeof window === 'undefined') return 1600
      return window.innerWidth || 1600
    }

    function clampWidth(side, value) {
      const ui = uiStore.get()
      const sibling = side === 'left' ? ui.right : ui.left
      const room = viewportWidth() - sibling - MIN_MID - 16
      const min = side === 'left' ? MIN_LEFT : MIN_RIGHT
      const max = Math.max(min, room)
      return Math.round(Math.max(min, Math.min(value, max)))
    }

    // Compressed mode: the middle column must never fall under a third of the
    // width, which is what a narrow window inherits from a layout dragged wide on
    // a big screen. When it would, the split is computed from the available width
    // instead of a constant ratio: the tree needs enough room for a file name, the
    // session column must not swallow the editor.
    const COMPACT_TREE_MIN = 200
    const COMPACT_TREE_MAX = 260
    const COMPACT_CHAT_MIN = 300
    const COMPACT_CHAT_RATIO = 0.42
    const GUTTERS = 14

    function wantsCompact(width, left, right) {
      return width > 0 && (Number(left) || 0) + (Number(right) || 0) > (width * 2) / 3
    }

    function compactWidths(width) {
      const room = Math.max(0, width - GUTTERS)
      const left = Math.min(COMPACT_TREE_MAX, Math.max(COMPACT_TREE_MIN, Math.round(room * 0.16)))
      const chat = Math.round((room - left) * COMPACT_CHAT_RATIO)
      const right = Math.min(Math.round(room * 0.45), Math.max(COMPACT_CHAT_MIN, chat))
      return { left: left, right: right }
    }

    function persistLayout() {
      try {
        const ui = uiStore.get()
        window.localStorage.setItem(LAYOUT_KEY, JSON.stringify({ left: ui.left, right: ui.right }))
      } catch {
        /* storage can be unavailable; layout simply stops persisting */
      }
    }

    function restoreLayout() {
      try {
        const raw = window.localStorage.getItem(LAYOUT_KEY)
        if (!raw) return
        const saved = JSON.parse(raw)
        if (!saved || typeof saved.left !== 'number' || typeof saved.right !== 'number') return
        uiStore.set({ left: saved.left, right: saved.right })
      } catch {
        /* ignore a malformed stored layout */
      }
    }

    // The lowercase copy is only needed until the document text changes. A
    // query edit used to copy the entire file again (5-7 ms on a 1.7 MB tab)
    // even though the haystack was identical.
    let findLowerCache = { text: null, lower: '' }
    function lowerForFind(text) {
      if (findLowerCache.text === text) return findLowerCache.lower
      const lower = text.toLowerCase()
      findLowerCache = { text, lower }
      return lower
    }

    function findMatches(text, query, caseSensitive) {
      if (!query) return []
      const haystack = caseSensitive ? text : lowerForFind(text)
      const needle = caseSensitive ? query : query.toLowerCase()
      const hits = []
      let from = 0
      while (hits.length < 2000) {
        const at = haystack.indexOf(needle, from)
        if (at < 0) break
        hits.push({ start: at, end: at + needle.length })
        from = at + Math.max(needle.length, 1)
      }
      return hits
    }

    if (typeof window !== 'undefined') {
      restoreLayout()
      // A bundle reload (the app recreates client modules on its own schedule)
      // must not throw the user out of IDE mode: keep trying to resolve the
      // session for a few seconds, then reopen where they left off.
      try {
        report('reopen-flag', String(window.localStorage.getItem(OPEN_FLAG)) + '/' + String(window.sessionStorage.getItem(OPEN_FLAG)))
        if (window.localStorage.getItem(OPEN_FLAG) === '1' || window.sessionStorage.getItem(OPEN_FLAG) === '1') {
          let tries = 0
          const attempt = () => {
            if (uiStore.get().open) return
            const sid = resolveSessionId()
            if (sid) {
              openIde(sid)
              return
            }
            tries += 1
            if (tries < 14) window.setTimeout(attempt, 700)
            else report('reopen-miss', String(tries))
          }
          window.setTimeout(attempt, 700)
        }
      } catch {
        /* private mode */
      }
    }
