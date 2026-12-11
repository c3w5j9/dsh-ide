// @section 21-editorpane
// @needs KEYWORDS, MINIMAP_FONT, PAIRS, React, currentTheme, editorScroll, editorStore, findStore, h, tabDragPath
    function lineIndexAt(starts, at) {
      let low = 0
      let high = starts.length - 1
      while (low < high) {
        const mid = (low + high + 1) >> 1
        if (starts[mid] <= at) low = mid
        else high = mid - 1
      }
      return Math.max(0, low)
    }

    function highlightLine(line) {
      // Defensive: a render that hands over an undefined line used to throw inside
      // charAt and take the whole IDE overlay down with it.
      if (typeof line !== 'string') return []
      const parts = []
      const re = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\/\/[^\n]*|#[^\n]*)|(\b\d[\d._]*\b)|([A-Za-z_$][\w$]*)/g
      let last = 0
      let match = re.exec(line)
      while (match) {
        if (match.index > last) parts.push(line.slice(last, match.index))
        const nextChar = line.charAt(match.index + match[0].length)
        const cls = match[1]
          ? 'str'
          : match[2]
            ? 'com'
            : match[3]
              ? 'num'
              : KEYWORDS.has(match[4])
                ? 'kw'
                : nextChar === '('
                  ? 'fn'
                  : null
        parts.push(
          cls
            ? h('span', { key: 'k' + match.index, className: 'dide-tk-' + cls }, match[0])
            : match[0],
        )
        last = match.index + match[0].length
        match = re.exec(line)
      }
      if (last < line.length) parts.push(line.slice(last))
      return parts
    }

    // scrollHeight/clientHeight force a layout flush; the scroll path writes the
    // layers' scrollTop right before asking for them, so the box is cached briefly.
    const scrollBoxCache = new WeakMap()

    function scrollBox(node) {
      const at = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()
      const cached = scrollBoxCache.get(node)
      if (cached && at - cached.at < 300) return cached
      const next = { scrollHeight: node.scrollHeight, clientHeight: node.clientHeight, at: at }
      scrollBoxCache.set(node, next)
      return next
    }

    // Thin overlay scrollbar. Position comes from the textarea's own scroll
    // event and is written straight to the DOM inside one rAF, so the thumb
    // tracks the native scroll frame for frame instead of sampling it on a timer.
    function VScroll(props) {
      const target = props.targetRef
      const barRef = React.useRef(null)
      const thumbRef = React.useRef(null)
      const dragging = React.useRef(false)

      React.useEffect(() => {
        const node = target.current
        const bar = barRef.current
        const thumb = thumbRef.current
        if (!node || !bar || !thumb) return undefined
        let frame = 0
        let hide = 0
        let reveal = false
        const paint = () => {
          frame = 0
          const show = reveal
          reveal = false
          // Cached: reading these forces a layout flush, and the scroll path has just
          // written scrollTop on two layers.
          const box = scrollBox(node)
          const max = box.scrollHeight - box.clientHeight
          if (max < 8) {
            bar.classList.remove('is-live')
            thumb.style.opacity = '0'
            return
          }
          thumb.style.opacity = '1'
          const height = Math.max(28, (box.clientHeight / Math.max(1, box.scrollHeight)) * box.clientHeight)
          const top = (node.scrollTop / max) * Math.max(0, box.clientHeight - height)
          thumb.style.height = height + 'px'
          thumb.style.transform = 'translateY(' + top + 'px)'
          if (show) {
            bar.classList.add('is-live')
            window.clearTimeout(hide)
            hide = window.setTimeout(() => bar.classList.remove('is-live'), 2600)
          }
        }
        const schedule = (show) => {
          if (show) reveal = true
          if (!frame) frame = window.requestAnimationFrame(paint)
        }
        const onScroll = () => schedule(true)
        node.addEventListener('scroll', onScroll, { passive: true })
        // Nothing to keep in sync while the window is hidden.
        const tick = window.setInterval(() => {
          if (typeof document !== 'undefined' && document.hidden) return
          schedule(false)
        }, 600)
        // Measure once without revealing: the bar only shows up while scrolling.
        schedule(false)
        return () => {
          node.removeEventListener('scroll', onScroll)
          window.clearInterval(tick)
          if (frame) window.cancelAnimationFrame(frame)
          window.clearTimeout(hide)
        }
      }, [target, props.flag])

      const seek = (clientY) => {
        const node = target.current
        const bar = barRef.current
        const thumb = thumbRef.current
        if (!node || !bar || !thumb) return
        const box = bar.getBoundingClientRect()
        const span = Math.max(1, box.height - thumb.offsetHeight)
        const ratio = Math.min(1, Math.max(0, (clientY - box.top - thumb.offsetHeight / 2) / span))
        node.scrollTop = ratio * (node.scrollHeight - node.clientHeight)
      }

      return h(
        'div',
        {
          className: 'dide-vscroll',
          ref: barRef,
          onPointerDown: (event) => {
            event.preventDefault()
            seek(event.clientY)
            dragging.current = true
            try {
              event.currentTarget.setPointerCapture(event.pointerId)
            } catch {
              /* capture is a nicety */
            }
          },
          onPointerMove: (event) => {
            if (!dragging.current) return
            seek(event.clientY)
          },
          onPointerUp: () => {
            dragging.current = false
          },
          onPointerCancel: () => {
            dragging.current = false
          },
        },
        h('div', { className: 'dide-vscroll-thumb', ref: thumbRef }),
      )
    }

    function EditorPane() {
      const state = useStore(editorStore)
      // No uiStore subscription here on purpose: messages and the busy flag change
      // on every save/open, and re-rendering the whole editor for a status line was
      // pure waste.
      const find = useStore(findStore)
      const tab = state.tabs.find((item) => item.path === state.active) || null
      const textareaRef = React.useRef(null)
      const gutterRef = React.useRef(null)
      const highlightRef = React.useRef(null)
      const minimapRef = React.useRef(null)
      const minimapHoverRef = React.useRef(false)
      const minimapDragRef = React.useRef(false)
      const minimapLayerRef = React.useRef(null)
      const minimapMetricsRef = React.useRef(null)
      const minimapSizeRef = React.useRef(null)
      const minimapPaintedRef = React.useRef({ canvas: null, key: '' })
      const minimapBoxRef = React.useRef(false)
      const tabsRef = React.useRef(null)

      // Minimap: each line becomes one thin bar on a canvas (scaled text at 3px
      // turned into mush), plus a viewport box. Click or drag scrolls the file.
      //
      // Its geometry is measured here, not in the draw path: reading clientWidth /
      // clientHeight right after the scroll handler wrote scrollTop on two layers
      // forces a layout flush in the middle of every scroll frame.
      const measureMinimap = (attempt) => {
        const canvas = minimapRef.current
        const strip = canvas && canvas.parentElement
        if (!canvas || !strip) return null
        const wrap = canvas.closest ? canvas.closest('.dide-edit-wrap') : strip.parentElement
        const paneHeight = Math.round(wrap ? wrap.clientHeight : 0)
        if (paneHeight < 120) {
          // Measuring during a transient zero-height layout (right after a mode
          // switch) pinned the strip at its 24px minimum and left the minimap a
          // sliver. Wait for a real height instead.
          const tries = attempt || 0
          if (tries < 6) {
            window.setTimeout(() => {
              measureMinimap(tries + 1)
              if (textareaRef.current) drawMinimap(textareaRef.current)
            }, 120)
          }
          return null
        }
        const want = Math.max(24, Math.min(paneHeight, Math.max(1, lines.length) * 2))
        if (Math.abs(strip.clientHeight - want) > 1) strip.style.height = want + 'px'
        const size = {
          width: Math.max(1, Math.round(canvas.clientWidth)),
          height: Math.max(1, Math.round(canvas.clientHeight)),
        }
        minimapSizeRef.current = size
        return size
      }

      const drawMinimap = (node) => {
        const canvas = minimapRef.current
        if (!canvas || !tab || tab.mode !== 'edit') return
        const size = minimapSizeRef.current || measureMinimap()
        if (!size) return
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        const dpr = window.devicePixelRatio || 1
        // The component already holds the split lines; splitting the whole file
        // again on every scroll frame was the reason big files scrolled badly.
        const all = lines
        const ROW = 2
        const width = size.width
        const height = size.height
        if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
          canvas.width = Math.round(width * dpr)
          canvas.height = Math.round(height * dpr)
        }
        const dark = currentTheme !== 'light'
        const limit = Math.min(all.length, 8000)
        // Walking 8000 lines per scroll frame just to find the longest one showed up
        // in profiles; the answer only changes when the text does.
        const textKey = String(tab.path || '') + '|' + docId(doc)
        if (!minimapMetricsRef.current || minimapMetricsRef.current.key !== textKey) {
          let longest = 1
          for (let index = 0; index < limit; index += 1) {
            if (all[index].length > longest) longest = all[index].length
          }
          minimapMetricsRef.current = { key: textKey, longest: longest }
        }
        const longest = minimapMetricsRef.current.longest
        // Real size, not stretched: 2px per line means a 30-line file fills 60px
        // of the strip instead of being smeared over 900. Long lines are scaled
        // horizontally so a 2000-char line still fits inside the 56px width.
        const drawn = Math.min(height, Math.max(1, all.length) * ROW)
        const sx = Math.min(1, (width - 4) / Math.max(1, Math.min(longest, 400) * 1.2))
        // Re-typesetting thousands of 2px runs on every scroll frame is what made
        // dragging stutter. The glyph layer is built once per (size, file, theme)
        // and only blitted afterwards.
        const key = width + 'x' + height + '|' + String(tab.path || '') + '|' + docId(doc) + '|' + dark + '|' + sx.toFixed(2)
        let layer = minimapLayerRef.current
        if (!layer || layer.key !== key) {
          const off = document.createElement('canvas')
          off.width = Math.round(width * dpr)
          off.height = Math.round(height * dpr)
          const octx = off.getContext('2d')
          if (!octx) return
          octx.setTransform(dpr * sx, 0, 0, dpr, 0, 0)
          octx.textBaseline = 'top'
          octx.font = '2px ' + MINIMAP_FONT
          octx.globalAlpha = 0.62
          for (let index = 0; index < limit; index += 1) {
            const line = all[index]
            if (!line || !line.trim()) continue
            octx.fillStyle = miniInk(line, dark)
            octx.fillText(line.slice(0, 400), 2 / sx, index * ROW)
          }
          layer = { key: key, canvas: off }
          minimapLayerRef.current = layer
        }
        const showBox = minimapHoverRef.current || minimapDragRef.current
        // While scrolling with the pointer elsewhere the glyph layer does not change
        // at all - the only moving part is the viewport box, which is drawn on hover.
        // The skip only holds for the same canvas element: leaving and re-entering the
        // editor mounts a fresh, blank canvas with an unchanged key, and skipping then
        // left the strip empty until the pointer moved over it.
        const boxWasShown = minimapBoxRef.current
        const painted = minimapPaintedRef.current
        if (!showBox && !boxWasShown && painted.canvas === canvas && painted.key === key) return
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.globalAlpha = minimapHoverRef.current ? 1 : 0.78
        ctx.drawImage(layer.canvas, 0, 0)
        ctx.globalAlpha = 1
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        minimapPaintedRef.current = { canvas: canvas, key: key }
        minimapBoxRef.current = showBox

        // The viewport box is a hover affordance: hidden by default, shown only
        // while the pointer is on the strip or a drag is in progress.
        if (!showBox) return

        const box = scrollBox(node)
        const scrollable = Math.max(1, box.scrollHeight - box.clientHeight)
        const visibleRatio = Math.min(1, box.clientHeight / Math.max(1, box.scrollHeight))
        const boxHeight = Math.max(12, drawn * visibleRatio)
        const boxTop = (Math.min(scrollable, Math.max(0, node.scrollTop)) / scrollable) * Math.max(0, drawn - boxHeight)
        // Same two colours as the scrollbar thumb, read from the rail tokens, so
        // the viewport box and the thumb are visibly the same material.
        const ink = railInk(dark)
        ctx.fillStyle = ink.fill
        ctx.fillRect(0, boxTop, width, boxHeight)
        ctx.strokeStyle = ink.edge
        ctx.lineWidth = 1
        ctx.strokeRect(0.5, boxTop + 0.5, width - 1, Math.max(1, boxHeight - 1))
      }

      let minimapFrame = 0
      const syncMinimap = (node) => {
        if (!node) return
        if (minimapFrame) return
        minimapFrame = window.requestAnimationFrame(() => {
          minimapFrame = 0
          drawMinimap(node)
        })
      }

      const jumpMinimap = (event) => {
        const canvas = minimapRef.current
        const node = textareaRef.current
        if (!canvas || !node) return
        const box = canvas.getBoundingClientRect()
        const drawn = Math.min(canvas.clientHeight, Math.max(1, lines.length) * 2)
        const visible = Math.min(1, node.clientHeight / Math.max(1, node.scrollHeight))
        const boxHeight = Math.max(12, drawn * visible)
        const track = Math.max(1, canvas.clientHeight - boxHeight)
        const ratio = Math.min(1, Math.max(0, (event.clientY - box.top - boxHeight / 2) / track))
        const scrollable = Math.max(0, node.scrollHeight - node.clientHeight)
        node.scrollTop = Math.max(0, Math.min(scrollable, ratio * scrollable))
        // The layers follow the textarea's own scroll event; nothing to sync here.
        syncMinimap(node)
      }

      // Opening a tab or coming back from preview must show the strip at once: the
      // 280 ms debounce below exists for typing, not for mounting.
      React.useEffect(() => {
        if (!tab || tab.mode !== 'edit') return undefined
        minimapSizeRef.current = null
        const draw = () => {
          measureMinimap()
          if (textareaRef.current) drawMinimap(textareaRef.current)
        }
        // One pass on the next frame, one after the layout settles: the strip's height
        // is set from a measurement, and the very first pass can still see a
        // zero-height box.
        const frame = window.requestAnimationFrame(draw)
        const late = window.setTimeout(draw, 120)
        return () => {
          window.cancelAnimationFrame(frame)
          window.clearTimeout(late)
        }
      }, [tab ? tab.path : '', tab ? tab.mode : ''])

      // Redrawing on every keystroke meant re-typesetting up to 8000 glyph runs
      // per character. Wait for the typing to pause instead.
      React.useEffect(() => {
        if (!tab || tab.mode !== 'edit') return undefined
        const handle = window.setTimeout(() => {
          measureMinimap()
          if (textareaRef.current) drawMinimap(textareaRef.current)
        }, 280)
        return () => window.clearTimeout(handle)
      }, [tab ? tab.text : ''])

      // The canvas is sized from its CSS box; after a window resize it keeps the old
      // pixel size until the next scroll, so the map looks stretched.
      React.useEffect(() => {
        if (!tab || tab.mode !== 'edit') return undefined
        const onResize = () => {
          minimapSizeRef.current = null
          if (textareaRef.current) syncMinimap(textareaRef.current)
        }
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
      }, [tab ? tab.path : '', tab ? tab.mode : ''])

      // Wheel over a crowded tab strip scrolls it sideways instead of doing
      // nothing (the strip has no vertical overflow to consume the delta).
      React.useEffect(() => {
        const strip = tabsRef.current
        if (!strip) return undefined
        // Fade the right edge only while the strip actually overflows.
        const sync = () => strip.classList.toggle('is-overflow', strip.scrollWidth > strip.clientWidth + 2)
        sync()
        let observer = null
        if (typeof window.ResizeObserver === 'function') {
          observer = new window.ResizeObserver(sync)
          observer.observe(strip)
        }
        window.addEventListener('resize', sync)
        return () => {
          if (observer) observer.disconnect()
          window.removeEventListener('resize', sync)
        }
      }, [state.tabs.length])

      React.useEffect(() => {
        const strip = tabsRef.current
        if (!strip) return undefined
        const onWheel = (event) => {
          if (!event.deltaY && !event.deltaX) return
          const before = strip.scrollLeft
          strip.scrollLeft = before + (event.deltaY || event.deltaX)
          if (strip.scrollLeft !== before) event.preventDefault()
        }
        strip.addEventListener('wheel', onWheel, { passive: false })
        return () => strip.removeEventListener('wheel', onWheel)
      }, [state.tabs.length])

      // A tab opened from the tree can land outside the strip's viewport. Scroll it
      // in by hand: scrollIntoView would also move the panes' own scrollers.
      React.useEffect(() => {
        const strip = tabsRef.current
        if (!strip || !state.active) return
        const node = strip.querySelector('[data-path=' + JSON.stringify(state.active) + ']')
        if (!node) return
        const view = strip.getBoundingClientRect()
        const box = node.getBoundingClientRect()
        if (box.left < view.left) strip.scrollLeft -= view.left - box.left + 8
        else if (box.right > view.right) strip.scrollLeft += box.right - view.right + 8
      }, [state.active, state.tabs.length])

      React.useEffect(() => {
        const node = textareaRef.current
        if (!node) return
        // Each tab remembers where it was left; a first visit starts at the top.
        const remembered = editorScroll.get(tab && tab.path) || null
        // Focus first: focusing a textarea scrolls it to the caret, and the caret
        // sits at the end of a freshly assigned value - that is why every long file
        // opened at its last line. The restore below has to come after it.
        if (tab && tab.mode === 'edit') node.focus()
        if (!remembered) {
          try {
            node.selectionStart = 0
            node.selectionEnd = 0
          } catch {
            /* some inputs refuse a selection */
          }
        }
        // The paint layer follows through the scroll event this fires.
        node.scrollTop = remembered ? remembered.top : 0
        node.scrollLeft = remembered ? remembered.left : 0
      }, [tab && tab.path])

      // Everything derived from the file text is computed once per text change, and
      // cached per file: switching back to an unedited tab reuses its split. The
      // plain toggle is part of the key - without it the memo returned the old
      // document and the switch did nothing.
      const doc = React.useMemo(() => buildDocument(tab), [tab ? tab.text : '', tab ? tab.path : ''])
      const lines = doc.rows
      const plainMode = doc.plainMode
      const lineCount = doc.lineCount
      // A closed find bar leaves its query behind; without the `find.open` guard
      // every keystroke in the editor re-scanned the whole file for nothing.
      const matches = React.useMemo(
        () => (find.open && doc.text && find.query ? findMatches(doc.text, find.query, find.caseSensitive) : []),
        [doc.text, find.query, find.caseSensitive, find.open],
      )
      const current = matches.length ? Math.min(Math.max(find.index, 0), matches.length - 1) : 0

      const step = (delta) => {
        const total = matches.length
        if (!total) return
        findStore.set({ index: (current + delta + total) % total })
      }

      // Reveal the current hit inside the textarea (edit mode).
      React.useEffect(() => {
        if (!tab || tab.mode !== 'edit' || !matches.length) return
        const node = textareaRef.current
        if (!node) return
        const hit = matches[current]
        if (!hit) return
        node.focus()
        node.setSelectionRange(hit.start, hit.end)
        const lineIndex = tab.text.slice(0, hit.start).split('\n').length - 1
        const target = Math.max(0, lineIndex * 20 - Math.round(node.clientHeight / 2))
        node.scrollTop = target
        if (gutterRef.current) gutterRef.current.scrollTop = node.scrollTop
      }, [current, find.query, find.caseSensitive, tab && tab.path, tab && tab.mode, matches.length])

      // Hits are bucketed per line once, instead of being filtered for every
      // rendered line: 2000 hits across 20000 lines used to mean 40 million
      // comparisons on every keystroke.
      const matchRows = React.useMemo(() => {
        // Marks only exist while the find bar is open, matching the previous
        // behaviour; a leftover query must not paint the document.
        if (!find.open || !matches.length) return null
        const byLine = new Map()
        for (const hit of matches) {
          const index = lineIndexAt(doc.starts, hit.start)
          const bucket = byLine.get(index)
          if (bucket) bucket.push(hit)
          else byLine.set(index, [hit])
        }
        return byLine
      }, [matches, doc, find.open])

      // Preview needs its own rows. In plainMode buildDocument never splits the
      // text (that is exactly the point of plainMode), so reusing doc.rows left a
      // big file as a blank preview pane. Only the first screenful is ever
      // materialised, and the split is memoised so scrolling never repeats it.
      const PREVIEW_LINES = 4000
      const previewRows = React.useMemo(() => {
        const source = plainMode ? (doc.text ? doc.text.split('\n') : []) : lines
        return source.length > PREVIEW_LINES ? source.slice(0, PREVIEW_LINES) : source
      }, [plainMode, doc, lines])
      const previewClipped = (plainMode ? doc.lineCount : lines.length) > PREVIEW_LINES
      // Only the plain-code preview stops at PREVIEW_LINES: markdown renders the
      // whole text and the CSV grid virtualises itself, so the note would lie.
      const plainPreview =
        Boolean(tab) && isTextTab(tab) && tab.kind !== 'markdown' && !isTableText(tab) && tab.mode === 'preview'

      // Rendered lines are cached by their own text. Typing edits one line, so
      // every other line hands back the same element array as last render and
      // React can skip reconciling those subtrees.
      const highlightCache = React.useRef(null)
      if (!highlightCache.current) highlightCache.current = new Map()
      const highlighted = (text) => {
        const cache = highlightCache.current
        const cached = cache.get(text)
        if (cached) return cached
        const built = highlightLine(text)
        if (cache.size > 30000) cache.clear()
        cache.set(text, built)
        return built
      }

      const renderLine = (text, index) => {
        const hits = matchRows ? matchRows.get(index) : null
        if (!hits || !hits.length) return highlighted(text)
        const offset = doc.starts[index] || 0
        const nodes = []
        let cursor = 0
        let key = 0
        for (const hit of hits) {
          const start = Math.max(0, hit.start - offset)
          const end = Math.min(text.length, hit.end - offset)
          if (start > cursor) nodes.push(h('span', { key: 'p' + key++ }, highlighted(text.slice(cursor, start))))
          nodes.push(h('mark', { key: 'm' + key++, className: 'dide-mark' }, text.slice(start, end)))
          cursor = Math.max(cursor, end)
        }
        if (cursor < text.length) nodes.push(h('span', { key: 'p' + key++ }, highlighted(text.slice(cursor))))
        return nodes
      }

      const findBar =
        find.open && isTextTab(tab)
          ? h(
              'div',
              { className: 'dide-find' },
              h(Icon, { name: 'search' }),
              h('input', {
                className: 'dide-find-input',
                autoFocus: true,
                placeholder: t('find.placeholder'),
                value: find.query,
                onChange: (event) => findStore.set({ query: event.target.value, index: 0 }),
                onKeyDown: (event) => {
                  if (isComposingEvent(event)) return
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    step(event.shiftKey ? -1 : 1)
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    event.stopPropagation()
                    findStore.set({ open: false })
                  }
                },
              }),
              h('span', { className: 'dide-find-count' }, matches.length ? `${current + 1}/${matches.length}` : '0/0'),
              h(
                'button',
                { type: 'button', className: 'dide-icon-btn dide-find-prev', title: t('find.prev'), onClick: () => step(-1) },
                h(Icon, { name: 'chevron' }),
              ),
              h(
                'button',
                { type: 'button', className: 'dide-icon-btn dide-icon-btn-down dide-find-next', title: t('find.next'), onClick: () => step(1) },
                h(Icon, { name: 'chevron' }),
              ),
              h(
                'label',
                { className: 'dide-find-case', title: t('search.case') },
                h('input', {
                  type: 'checkbox',
                  checked: find.caseSensitive,
                  onChange: (event) => findStore.set({ caseSensitive: event.target.checked, index: 0 }),
                }),
                'Aa',
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dide-icon-btn',
                  title: t('find.close'),
                  onClick: () => findStore.set({ open: false }),
                },
                h(Icon, { name: 'close' }),
              ),
            )
          : null

      return h(
        'div',
        { className: 'dide-editor' },
        h(
          'div',
          { className: 'dide-tabs-row' },
          h(
            'div',
            { className: 'dide-tabs', ref: tabsRef },
            state.tabs.map((item) =>
            h(
              'div',
              {
                key: item.path,
                className: 'dide-tab' + (item.path === state.active ? ' dide-tab-active' : ''),
                title: item.path,
                'data-path': item.path,
                draggable: true,
                onClick: () => editorStore.set({ active: item.path }),
                onAuxClick: (event) => {
                  if (event.button !== 1) return
                  event.preventDefault()
                  closeTab(item.path)
                },
                onContextMenu: (event) => {
                  event.preventDefault()
                  const others = state.tabs.filter((tab) => tab.path !== item.path)
                  openMenu(event.clientX, event.clientY, [
                    { label: t('tab.reveal'), run: () => void revealInTree(item.path) },
                    { label: t('common.close'), run: () => closeTab(item.path) },
                    { label: t('tab.closeOthers', { count: others.length }), run: () => closeOtherTabs(item.path) },
                    { label: t('tab.closeAll'), run: () => closeAllTabs() },
                  ])
                },
                onDragStart: (event) => {
                  tabDragPath = item.path
                  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
                },
                onDragOver: (event) => {
                  event.preventDefault()
                  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
                },
                onDrop: (event) => {
                  event.preventDefault()
                  const from = tabDragPath
                  tabDragPath = null
                  reorderTabs(from, item.path)
                },
                onDragEnd: () => {
                  tabDragPath = null
                },
              },
              h(Icon, { name: tabIcon(item) }),
                h('span', { className: 'dide-tab-name' }, item.name),
                isDirty(item) ? h('span', { className: 'dide-dirty-dot' }) : null,
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-tab-close',
                    onClick: (event) => {
                      event.stopPropagation()
                      closeTab(item.path)
                    },
                  },
                  h(Icon, { name: 'close' }),
                ),
              ),
            ),
          ),
          h(
            'div',
            { className: 'dide-tabs-actions' },
            tab && isTextTab(tab)
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-icon-btn',
                    title: tab.mode === 'edit' ? t('tab.toPreview') : t('tab.toEdit'),
                    onClick: () => patchTab(tab.path, (item) => ({ mode: item.mode === 'edit' ? 'preview' : 'edit' })),
                  },
                  h(Icon, { name: tab.mode === 'edit' ? 'eye' : 'edit' }),
                )
              : null,
            tab && isTextTab(tab)
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-icon-btn' + (find.open ? ' dide-icon-btn-strong' : ''),
                    title: t('tab.find'),
                    onClick: () => findStore.set({ open: !find.open }),
                  },
                  h(Icon, { name: 'search' }),
                )
              : null,
            tab && isTextTab(tab) && isWritable(tab)
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-icon-btn' + (isDirty(tab) ? ' dide-icon-btn-strong' : ''),
                    title: t('tab.save'),
                    onClick: () => void saveTab(tab.path),
                  },
                  h(Icon, { name: 'save' }),
                )
              : null,
          ),
        ),
        findBar,
        tab && tab.kind === 'image' ? h(ImageView, { tab: tab }) : null,
        tab && tab.kind === 'pdf' ? h(PdfView, { tab: tab }) : null,
        tab && tab.kind === 'docx' ? h(DocxView, { tab: tab }) : null,
        tab && tab.kind === 'sheet' ? h(SheetView, { tab: tab }) : null,
        tab && tab.kind === 'binary'
          ? h(
              'div',
              { className: 'dide-binary' },
              h(Icon, { name: 'file' }),
              h('div', { className: 'dide-binary-title' }, t('image.binary')),
              h('div', { className: 'dide-binary-sub' }, `${tab.name} · ${(tab.bytes / 1024).toFixed(1)} KB`),
            )
          : null,
        tab && tab.kind !== 'image' && tab.kind === 'markdown' && tab.mode === 'preview'
          ? h('div', { className: 'dide-md' }, renderMarkdown(tab.text))
          : null,
        tab && isTextTab(tab) && !(tab.kind === 'markdown' && tab.mode === 'preview')
          ? tab.mode === 'preview'
            ? isTableText(tab)
              ? h(CsvView, { tab: tab })
              : h(
                'div',
                { className: 'dide-preview-wrap' },
                h(
                  'pre',
                  { className: 'dide-preview' },
                  previewRows.map((line, index) =>
                    h(
                      'div',
                      { key: index, className: 'dide-line' },
                      h('span', { className: 'dide-ln' }, String(index + 1)),
                      h('span', { className: 'dide-lc' }, renderLine(line, index)),
                    ),
                  ),
                ),
              )
            : h(
                'div',
                { className: 'dide-edit-wrap' },
                h(
                  'div',
                  { className: 'dide-gutter', ref: gutterRef },
                  plainMode
                    ? null
                    : Array.from({ length: Math.min(lineCount, 20000) }, (_, index) =>
                        h('div', { key: index, className: 'dide-gutter-line' }, String(index + 1)),
                      ),
                ),
                plainMode
                  ? null
                  : h(
                  'div',
                  { className: 'dide-minimap' },
                  h('canvas', {
                    className: 'dide-minimap-canvas',
                    ref: minimapRef,
                    onPointerDown: (event) => {
                      event.preventDefault()
                      minimapDragRef.current = true
                      try {
                        event.currentTarget.setPointerCapture(event.pointerId)
                      } catch {
                        /* capture is a nicety, not a requirement */
                      }
                      jumpMinimap(event)
                    },
                    onPointerEnter: (event) => {
                      minimapHoverRef.current = true
                      const box = event.currentTarget.parentElement
                      if (box) {
                        box.classList.remove('is-dim')
                        window.clearTimeout(Number(box.dataset.timer || 0))
                        box.dataset.timer = String(window.setTimeout(() => box.classList.add('is-dim'), 1500))
                      }
                      if (textareaRef.current) drawMinimap(textareaRef.current)
                    },
                    onPointerMove: (event) => {
                      // One handler for both jobs: React keeps a single listener
                      // per event name, and a second onPointerMove here silently
                      // replaced the drag below (which is why the box only
                      // jumped on press and never followed the pointer).
                      if (event.buttons === 1) jumpMinimap(event)
                      const box = event.currentTarget.parentElement
                      if (box && box.classList.contains('is-dim')) {
                        box.classList.remove('is-dim')
                        window.clearTimeout(Number(box.dataset.timer || 0))
                        box.dataset.timer = String(window.setTimeout(() => box.classList.add('is-dim'), 1200))
                      }
                    },
                    onPointerLeave: () => {
                      minimapHoverRef.current = false
                      minimapDragRef.current = false
                      if (textareaRef.current) drawMinimap(textareaRef.current)
                    },
                    onPointerUp: () => {
                      minimapDragRef.current = false
                    },
                  }),
                ),
                h(
                  'div',
                  { className: 'dide-code' },
                  h(
                    'pre',
                    { className: 'dide-hl' + (plainMode ? ' dide-hl-plain' : ''), ref: highlightRef, 'aria-hidden': 'true' },
                    plainMode
                      ? tab.text
                      : lines.slice(0, 20000).map((line, index) =>
                          h('div', { key: index, className: 'dide-hl-line' }, renderLine(line, index)),
                        ),
                  ),
                  h('textarea', {
                    ref: textareaRef,
                    className: 'dide-textarea',
                    spellCheck: false,
                    wrap: 'off',
                    readOnly: !isWritable(tab),
                    value: tab.text,
                    onChange: (event) => patchTab(tab.path, () => ({ text: event.target.value })),
                    onScroll: (event) => {
                      const node = event.target
                      if (tab) editorScroll.set(tab.path, { top: node.scrollTop, left: node.scrollLeft })
                      // The gutter and the paint layer do not scroll themselves; they
                      // are moved to the textarea's offset.
                      if (gutterRef.current) gutterRef.current.scrollTop = node.scrollTop
                      if (highlightRef.current) {
                        highlightRef.current.scrollTop = node.scrollTop
                        highlightRef.current.scrollLeft = node.scrollLeft
                      }
                      syncMinimap(node)
                    },
                    onSelect: (event) => updateCaret(event.target, tab),
                    onClick: (event) => updateCaret(event.target, tab),
                    onKeyUp: (event) => updateCaret(event.target, tab),
                    onMouseUp: (event) => {
                      updateCaret(event.target, tab)
                      syncMinimap(event.target)
                    },
                    onKeyDown: (event) => {
                      // A read-only tab (truncated, or decoded from GBK/UTF-16) must
                      // not be edited through these handlers: the textarea is
                      // readOnly, but Enter/Tab/pairs still rewrote the model and
                      // lit the "unsaved" dot on a tab that can never be saved.
                      if (!isWritable(tab)) return
                      // An IME owns this keydown: Enter commits a candidate word.
                      if (isComposingEvent(event)) return
                      const node = event.target
                      if (event.key === 'Tab') {
                        event.preventDefault()
                        const start = node.selectionStart
                        const end = node.selectionEnd
                        const next = tab.text.slice(0, start) + '  ' + tab.text.slice(end)
                        patchTab(tab.path, () => ({ text: next }))
                        window.requestAnimationFrame(() => {
                          node.selectionStart = start + 2
                          node.selectionEnd = start + 2
                          updateCaret(node, { ...tab, text: next })
                        })
                        return
                      }
                      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key === '/') {
                        event.preventDefault()
                        toggleComment(tab, node)
                        return
                      }
                      if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.altKey) {
                        const start = node.selectionStart
                        const end = node.selectionEnd
                        const before = tab.text.slice(0, start)
                        const line = before.slice(before.lastIndexOf('\n') + 1)
                        const indent = (/^\s*/.exec(line) || [''])[0]
                        const opener = /[{([]$/.test(before.replace(/\s+$/, ''))
                        const insert = '\n' + indent + (opener ? '  ' : '')
                        event.preventDefault()
                        const next = tab.text.slice(0, start) + insert + tab.text.slice(end)
                        patchTab(tab.path, () => ({ text: next }))
                        window.requestAnimationFrame(() => {
                          node.selectionStart = node.selectionEnd = start + insert.length
                          updateCaret(node, { ...tab, text: next })
                        })
                        return
                      }
                      const closer = PAIRS[event.key]
                      if (closer && !event.ctrlKey && !event.metaKey && !event.altKey) {
                        const start = node.selectionStart
                        const end = node.selectionEnd
                        event.preventDefault()
                        const selected = tab.text.slice(start, end)
                        const insert = event.key + selected + closer
                        const next = tab.text.slice(0, start) + insert + tab.text.slice(end)
                        patchTab(tab.path, () => ({ text: next }))
                        const caret = start + 1 + selected.length
                        window.requestAnimationFrame(() => {
                          node.selectionStart = node.selectionEnd = caret
                          updateCaret(node, { ...tab, text: next })
                        })
                      }
                    },
                  }),
                ),
                // Sits inside the wrap so the rail starts at the code area's top
                // edge and ends at its bottom, flush against the pane divider.
                h(VScroll, { targetRef: textareaRef, flag: tab ? tab.path : '' }),
              )
          : null,
        tab
          ? null
          : h(WelcomePane),
        tab && tab.stale
          ? h(
              'div',
              { className: 'dide-banner dide-banner-warn' },
              t('banner.stale'),
              h('button', { type: 'button', className: 'dide-banner-btn', onClick: () => void reloadTab(tab.path) }, t('banner.reload')),
              h(
                'button',
                { type: 'button', className: 'dide-banner-btn', onClick: () => patchTab(tab.path, () => ({ stale: false })) },
                t('banner.keep'),
              ),
            )
          : null,
        tab && plainMode
          ? h('div', { className: 'dide-banner dide-banner-quiet' }, t('banner.plainMode'))
          : null,
        tab && plainPreview && previewClipped
          ? h('div', { className: 'dide-banner dide-banner-quiet' }, t('banner.previewClipped', { lines: 4000 }))
          : null,
        tab && tab.truncated
          ? h(
              'div',
              { className: 'dide-banner' },
              t('banner.truncated', { total: (tab.bytes / 1048576).toFixed(1), loaded: (tab.loaded / 1048576).toFixed(1) }),
            )
          : null,
        tab && tab.encoding && tab.encoding !== 'utf-8' && isTextTab(tab)
          ? h('div', { className: 'dide-banner dide-banner-quiet' }, t('banner.encoding', { encoding: tab.encoding }))
          : null,
      )
    }

    function bgOf(selector) {
      const node = document.querySelector(selector)
      return node ? window.getComputedStyle(node).backgroundColor : null
    }

    // First screen of a workspace: where you are, what to do next, and the few
    // files worth opening. Shown whenever no tab is open, so a fresh folder is
    // never a blank pane.