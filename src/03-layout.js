// @section 03-layout
// @needs uiStore
    /* --------------------------------------------------------------- layout */

    const LAYOUT_KEY = 'dsh-ide:layout'
    const OPEN_FLAG = 'dsh-ide:open'
    // IDE state that must survive closing the mode (and a page reload): which
    // workspace, which tabs, which folders were open, where each scroller sat.
    const STATE_KEY = 'dsh-ide:state'
    const editorScroll = new Map()
    // Reuse the stored entry: scroll handlers run every frame and allocating a
    // fresh {top,left} object for each event was pure GC churn.
    function rememberEditorScroll(path, top, left) {
      if (!path) return
      const saved = editorScroll.get(path)
      if (saved) {
        if (saved.top !== top || saved.left !== left) {
          saved.top = top
          saved.left = left
        }
        return
      }
      editorScroll.set(path, { top: top, left: left })
    }
    // Per-file view positions for everything that is not the source textarea:
    // plain/Markdown/HTML previews, CSV/XLSX sheets, DOCX and image zoom/pan.
    // Path -> { [slot]: { top, left, ... } }; the path key lets rename re-map it.
    const viewMemory = new Map()
    const SCROLL_MEMORY_LIMIT = 200
    const DEFAULT_LEFT = 268
    const DEFAULT_RIGHT = 468
    const MIN_LEFT = 180
    const MIN_RIGHT = 320
    const MIN_MID = 320

    // >>> testable:scroll-store
    function cloneMemoryValue(value) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return null
      const clean = {}
      for (const key of ['top', 'left', 'zoom', 'x', 'y', 'index']) {
        const number = value[key]
        if (typeof number !== 'number' || !Number.isFinite(number)) continue
        clean[key] = Math.max(-1e8, Math.min(1e8, number))
      }
      return Object.keys(clean).length ? clean : null
    }

    function rememberView(path, slot, value) {
      if (typeof path !== 'string' || !path || path.length > 4096) return
      if (typeof slot !== 'string' || !slot || slot.length > 80) return
      const clean = cloneMemoryValue(value)
      if (!clean) return
      const entry = viewMemory.get(path) || {}
      entry[slot] = clean
      // Re-insert so the oldest untouched path is evicted first.
      viewMemory.delete(path)
      viewMemory.set(path, entry)
      while (viewMemory.size > SCROLL_MEMORY_LIMIT) viewMemory.delete(viewMemory.keys().next().value)
    }

    function recallView(path, slot) {
      if (typeof path !== 'string' || !path || typeof slot !== 'string' || !slot) return null
      const entry = viewMemory.get(path)
      return entry ? cloneMemoryValue(entry[slot]) : null
    }

    function snapshotScrollMemory() {
      const editor = []
      for (const [path, value] of [...editorScroll.entries()].slice(-SCROLL_MEMORY_LIMIT)) {
        const clean = cloneMemoryValue(value)
        if (clean) editor.push([path, clean])
      }
      const views = []
      for (const [path, slots] of [...viewMemory.entries()].slice(-SCROLL_MEMORY_LIMIT)) {
        if (!slots || typeof slots !== 'object' || Array.isArray(slots)) continue
        const cleanSlots = {}
        for (const [slot, value] of Object.entries(slots)) {
          if (slot.length > 80) continue
          const clean = cloneMemoryValue(value)
          if (clean) cleanSlots[slot] = clean
        }
        if (Object.keys(cleanSlots).length) views.push([path, cleanSlots])
      }
      return { editor, views }
    }

    function restoreScrollMemory(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return
      if (Array.isArray(snapshot.editor)) {
        for (const pair of snapshot.editor.slice(-SCROLL_MEMORY_LIMIT)) {
          if (!Array.isArray(pair) || typeof pair[0] !== 'string' || !pair[0] || pair[0].length > 4096) continue
          const clean = cloneMemoryValue(pair[1])
          if (!clean) continue
          editorScroll.delete(pair[0])
          editorScroll.set(pair[0], clean)
        }
      }
      if (Array.isArray(snapshot.views)) {
        for (const pair of snapshot.views.slice(-SCROLL_MEMORY_LIMIT)) {
          if (!Array.isArray(pair) || typeof pair[0] !== 'string' || !pair[0] || pair[0].length > 4096) continue
          const slots = pair[1]
          if (!slots || typeof slots !== 'object' || Array.isArray(slots)) continue
          const entry = {}
          for (const [slot, value] of Object.entries(slots)) {
            if (slot.length > 80) continue
            const clean = cloneMemoryValue(value)
            if (clean) entry[slot] = clean
          }
          if (!Object.keys(entry).length) continue
          viewMemory.delete(pair[0])
          viewMemory.set(pair[0], entry)
        }
      }
      while (editorScroll.size > SCROLL_MEMORY_LIMIT) editorScroll.delete(editorScroll.keys().next().value)
      while (viewMemory.size > SCROLL_MEMORY_LIMIT) viewMemory.delete(viewMemory.keys().next().value)
    }

    function remapScrollMemory(remap) {
      for (const key of [...editorScroll.keys()]) {
        const moved = remap(key)
        if (moved === key) continue
        editorScroll.set(moved, editorScroll.get(key))
        editorScroll.delete(key)
      }
      for (const key of [...viewMemory.keys()]) {
        const moved = remap(key)
        if (moved === key) continue
        viewMemory.set(moved, viewMemory.get(key))
        viewMemory.delete(key)
      }
    }
    // <<< testable:scroll-store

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

    // Run non-critical startup work only after the browser has painted and has
    // idle time. The timeout keeps it bounded when the page stays busy.
    function scheduleIdleTask(task, timeout) {
      if (typeof window === 'undefined') return 0
      if (typeof window.requestIdleCallback === 'function') {
        return window.requestIdleCallback(() => task(), { timeout: timeout || 300 })
      }
      return window.setTimeout(task, 32)
    }

    // Install one plugin stylesheet through the optional styles service, or own
    // a single <style> tag and return its disposer. Shared by the editor and
    // terminal sheets so their lifecycle rules cannot drift apart.
    function installStyle(ctx, css, id) {
      let styles = null
      try {
        styles = ctx && typeof ctx.get === 'function' ? ctx.get('styles') : null
      } catch {
        styles = null
      }
      if (styles && typeof styles.insert === 'function') {
        try {
          const handle = styles.insert(css)
          if (handle && typeof handle.remove === 'function') {
            return () => {
              try {
                handle.remove()
              } catch {
                /* already gone */
              }
            }
          }
          if (typeof handle === 'function') return handle
          return null
        } catch {
          /* fall through to a plain style tag */
        }
      }
      if (document.getElementById(id)) return null
      const tag = document.createElement('style')
      tag.id = id
      tag.textContent = css
      document.head.appendChild(tag)
      return () => {
        try {
          if (tag.parentNode) tag.parentNode.removeChild(tag)
          else if (typeof tag.remove === 'function') tag.remove()
        } catch {
          /* already gone */
        }
      }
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
    // >>> testable:find-replace
    let findLowerCache = { text: null, lower: '' }
    function lowerForFind(text) {
      if (findLowerCache.text === text) return findLowerCache.lower
      const lower = text.toLowerCase()
      findLowerCache = { text, lower }
      return lower
    }

    function findMatches(text, query, caseSensitive, limit) {
      if (!query) return []
      const haystack = caseSensitive ? text : lowerForFind(text)
      const needle = caseSensitive ? query : query.toLowerCase()
      const hits = []
      let from = 0
      const cap = limit === undefined ? 2000 : limit
      while (hits.length < cap) {
        const at = haystack.indexOf(needle, from)
        if (at < 0) break
        hits.push({ start: at, end: at + needle.length })
        from = at + Math.max(needle.length, 1)
      }
      return hits
    }

    function replaceLiteralAt(text, hit, replacement) {
      const insert = String(replacement === undefined || replacement === null ? '' : replacement)
      if (!hit || !Number.isInteger(hit.start) || !Number.isInteger(hit.end)) return { text, count: 0, caret: 0 }
      if (hit.start < 0 || hit.end < hit.start || hit.end > text.length) return { text, count: 0, caret: 0 }
      return {
        text: text.slice(0, hit.start) + insert + text.slice(hit.end),
        count: 1,
        caret: hit.start + insert.length,
      }
    }

    function replaceAllLiteral(text, query, caseSensitive, replacement) {
      if (!query) return { text, count: 0, caret: 0 }
      // Stream through the haystack instead of materialising every hit: a 2 MB
      // file where every character matches must not allocate millions of objects.
      const haystack = caseSensitive ? text : lowerForFind(text)
      const needle = caseSensitive ? query : query.toLowerCase()
      const insert = String(replacement === undefined || replacement === null ? '' : replacement)
      const parts = []
      let cursor = 0
      let from = 0
      let count = 0
      while (true) {
        const at = haystack.indexOf(needle, from)
        if (at < 0) break
        parts.push(text.slice(cursor, at), insert)
        cursor = at + needle.length
        from = at + Math.max(needle.length, 1)
        count += 1
      }
      if (!count) return { text, count: 0, caret: 0 }
      parts.push(text.slice(cursor))
      return { text: parts.join(''), count, caret: 0 }
    }
    // <<< testable:find-replace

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
