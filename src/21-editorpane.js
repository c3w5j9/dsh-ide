// @section 21-editorpane
// @needs KEYWORDS, MINIMAP_FONT, PAIRS, React, currentTheme, editorScroll, editorStore, findStore, gotoStore, h, revealStore, tabDragPath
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

    // Pure tokenizer shared by the React preview and the imperative editor
    // highlight rows. Returns plain strings and `{ cls, text }` spans.
    function highlightParts(line) {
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
        parts.push(cls ? { cls: cls, text: match[0] } : match[0])
        last = match.index + match[0].length
        match = re.exec(line)
      }
      if (last < line.length) parts.push(line.slice(last))
      return parts
    }

    function highlightLine(line) {
      // Defensive: a render that hands over an undefined line used to throw inside
      // charAt and take the whole IDE overlay down with it.
      if (typeof line !== 'string') return []
      return highlightParts(line).map((part, index) =>
        typeof part === 'string'
          ? part
          : h('span', { key: 'k' + index, className: 'dide-tk-' + part.cls }, part.text),
      )
    }

    // scrollHeight/clientHeight force a layout flush. The box only changes when the
    // document, the pane size or the viewport changes, so those events invalidate
    // the entry explicitly; frame loops then read the cached numbers instead of
    // flushing layout on a timer.
    const scrollBoxCache = new WeakMap()

    function scrollBox(node) {
      const cached = scrollBoxCache.get(node)
      if (cached) return cached
      const next = { scrollHeight: node.scrollHeight, clientHeight: node.clientHeight }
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
      const dragBoxRef = React.useRef(null)

      React.useEffect(() => {
        const node = target.current
        const bar = barRef.current
        const thumb = thumbRef.current
        if (!node || !bar || !thumb) return undefined
        let frame = 0
        let hide = 0
        let reveal = false
        let live = false
        let shownOpacity = ''
        let lastHeight = -1
        let lastTop = -1
        scrollBoxCache.delete(node)
        const paint = () => {
          frame = 0
          const show = reveal
          reveal = false
          // Cached: reading these forces a layout flush, and the scroll path has just
          // written scrollTop on two layers.
          const box = scrollBox(node)
          const max = box.scrollHeight - box.clientHeight
          if (max < 8) {
            window.clearTimeout(hide)
            hide = 0
            if (live) {
              bar.classList.remove('is-live')
              live = false
            }
            if (shownOpacity !== '0') {
              thumb.style.opacity = '0'
              shownOpacity = '0'
            }
            return
          }
          if (shownOpacity !== '1') {
            thumb.style.opacity = '1'
            shownOpacity = '1'
          }
          const height = Math.max(28, (box.clientHeight / Math.max(1, box.scrollHeight)) * box.clientHeight)
          const top = (node.scrollTop / max) * Math.max(0, box.clientHeight - height)
          if (height !== lastHeight) {
            thumb.style.height = height + 'px'
            lastHeight = height
          }
          if (top !== lastTop) {
            thumb.style.transform = 'translateY(' + top + 'px)'
            lastTop = top
          }
          if (show) {
            if (!live) {
              bar.classList.add('is-live')
              live = true
            }
            window.clearTimeout(hide)
            hide = window.setTimeout(() => {
              live = false
              bar.classList.remove('is-live')
            }, 2600)
          }
        }
        const schedule = (show) => {
          if (show) reveal = true
          if (!frame) frame = window.requestAnimationFrame(paint)
        }
        const onScroll = () => schedule(true)
        node.addEventListener('scroll', onScroll, { passive: true })
        // The old 600ms idle tick forced a layout read twice a second even when
        // nothing moved. Only real size changes invalidate the cached box now.
        let observer = null
        if (typeof window.ResizeObserver === 'function') {
          observer = new window.ResizeObserver(() => {
            scrollBoxCache.delete(node)
            schedule(false)
          })
          observer.observe(node)
        }
        // Measure once without revealing: the bar only shows up while scrolling.
        schedule(false)
        return () => {
          node.removeEventListener('scroll', onScroll)
          if (observer) observer.disconnect()
          if (frame) window.cancelAnimationFrame(frame)
          window.clearTimeout(hide)
          scrollBoxCache.delete(node)
        }
      }, [target, props.flag])

      // Editing or switching tabs changes scrollHeight; drop the cached box so the
      // next paint measures the new document (no idle poll, no forced layout here).
      React.useEffect(() => {
        if (target.current) scrollBoxCache.delete(target.current)
      }, [target, props.version])

      // Geometry is measured once on pointerdown; pointermove only needs the cached
      // numbers, not a layout read per event.
      const measureBar = () => {
        const node = target.current
        const bar = barRef.current
        const thumb = thumbRef.current
        if (!node || !bar || !thumb) return null
        const rect = bar.getBoundingClientRect()
        const thumbHeight = thumb.offsetHeight
        return {
          top: rect.top,
          thumbHeight: thumbHeight,
          span: Math.max(1, rect.height - thumbHeight),
          scrollable: node.scrollHeight - node.clientHeight,
        }
      }

      const seek = (clientY, geometry) => {
        const node = target.current
        const box = geometry || measureBar()
        if (!node || !box) return
        const ratio = Math.min(1, Math.max(0, (clientY - box.top - box.thumbHeight / 2) / box.span))
        node.scrollTop = ratio * box.scrollable
      }

      return h(
        'div',
        {
          className: 'dide-vscroll',
          ref: barRef,
          onPointerDown: (event) => {
            event.preventDefault()
            dragging.current = true
            const box = measureBar()
            dragBoxRef.current = box
            seek(event.clientY, box)
            try {
              event.currentTarget.setPointerCapture(event.pointerId)
            } catch {
              /* capture is a nicety */
            }
          },
          onPointerMove: (event) => {
            if (!dragging.current) return
            seek(event.clientY, dragBoxRef.current || undefined)
          },
          onPointerUp: () => {
            dragging.current = false
            dragBoxRef.current = null
          },
          onPointerCancel: () => {
            dragging.current = false
            dragBoxRef.current = null
          },
        },
        h('div', { className: 'dide-vscroll-thumb', ref: thumbRef }),
      )
    }

    // Editor rows are rendered through a moving window (visible rows plus an
    // overscan) with equal-height spacers keeping the scroll range identical to
    // the textarea. This is what makes a 7k+ line highlighted file cheap to
    // scroll: the DOM holds ~hundreds of rows instead of tens of thousands.
    const EDITOR_LINE_H = 20
    const EDITOR_WINDOW_OVERSCAN = 96
    const EDITOR_WINDOW_INITIAL = 160

    function EditorPane() {
      const state = useStore(editorStore)
      // No uiStore subscription here on purpose: messages and the busy flag change
      // on every save/open, and re-rendering the whole editor for a status line was
      // pure waste.
      const find = useStore(findStore)
      const goto = useStore(gotoStore)
      const reveal = useStore(revealStore)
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
      const layerScrollRef = React.useRef({ node: null, path: '', doc: null, top: -1, left: -1 })
      const hlMoveRef = React.useRef(null)
      const paintLayersRef = React.useRef(null)
      // Imperative window state for the two paint layers. Keeping this out of
      // React state lets a scroll/jump event replace the visible rows in the same
      // frame, with no blank band waiting for a commit.
      const layerWindowRef = React.useRef({
        key: '', first: 0, last: 0, top: -1, left: -1, count: -1, doc: null, matchRows: undefined,
      })
      const lineNodeCache = React.useRef(null)
      if (!lineNodeCache.current) lineNodeCache.current = { key: '', nodes: [] }
      const gutterNodeCache = React.useRef(null)
      if (!gutterNodeCache.current) gutterNodeCache.current = { key: '', nodes: [] }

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
        // Rows below the strip's own height are clipped by the canvas, so only paint
        // the ones that can be seen. `longest` above still scans the full 8000-line
        // window, keeping the horizontal scale identical.
        const paintLimit = minimapPaintRows(all.length, height, ROW)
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
          for (let index = 0; index < paintLimit; index += 1) {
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
          const node = textareaRef.current
          if (node) {
            // The viewport box may be drawn before ResizeObserver fires; drop the
            // stale box here too so the hover box uses the new pane height.
            scrollBoxCache.delete(node)
            syncMinimap(node)
          }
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
        // Setting the same offset as last time does not emit a scroll event, so sync
        // the layers explicitly as well (the event, if any, becomes a cheap no-op).
        syncScrollLayers(node)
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

      const replaceCurrentMatch = () => {
        if (!tab || !isTextTab(tab) || !isWritable(tab) || !matches.length) return
        const hit = matches[current]
        if (!hit) return
        const result = replaceLiteralAt(tab.text, hit, find.replacement || '')
        if (!result.count) return
        patchTab(tab.path, () => ({ text: result.text, mode: 'edit' }))
        const remaining = findMatches(result.text, find.query, find.caseSensitive)
        let next = 0
        if (remaining.length) {
          const after = remaining.findIndex((item) => item.start >= result.caret)
          next = after >= 0 ? after : 0
        }
        findStore.set({ index: next, tick: (find.tick || 0) + 1 })
        setMessage(t('msg.replacedOne'))
      }

      const replaceEveryMatch = () => {
        if (!tab || !isTextTab(tab) || !isWritable(tab) || !find.query) return
        const result = replaceAllLiteral(tab.text, find.query, find.caseSensitive, find.replacement || '')
        if (!result.count) {
          setMessage(t('msg.replaceNone'))
          return
        }
        patchTab(tab.path, () => ({ text: result.text, mode: 'edit' }))
        findStore.set({ index: 0, tick: (find.tick || 0) + 1 })
        setMessage(t('msg.replacedAll', { count: result.count }))
      }

      const submitGoto = () => {
        if (!tab || !isTextTab(tab)) {
          gotoStore.set({ open: false, value: '' })
          return
        }
        const docNow = buildDocument(tab)
        const target = parseGotoSpec(goto.value, Math.max(1, docNow.lineCount))
        if (!target) {
          setMessage(t('msg.gotoInvalid'))
          return
        }
        gotoStore.set({ open: false, value: '' })
        requestLineReveal(tab.path, target.line, target.col)
      }

      const closeFind = () => {
        findStore.set({ open: false })
        // Returning focus to the editor is done explicitly on close. The match
        // reveal effect deliberately never focuses the textarea: doing that when
        // the query changed stole focus from the find box after the first letter.
        if (textareaRef.current) textareaRef.current.focus()
      }

      // Reveal the current hit inside the textarea (edit mode).
      React.useEffect(() => {
        if (!tab || tab.mode !== 'edit' || !matches.length) return
        const node = textareaRef.current
        if (!node) return
        const hit = matches[current]
        if (!hit) return
        node.setSelectionRange(hit.start, hit.end)
        // Non-plain documents already carry their line starts: binary search instead
        // of allocating and splitting the whole prefix on every hit navigation.
        let lineIndex
        if (doc.starts && doc.starts.length) {
          lineIndex = lineIndexAt(doc.starts, hit.start)
        } else {
          // plainMode keeps no line-start table; count newlines without allocations.
          lineIndex = 0
          const limit = Math.min(hit.start, tab.text.length)
          for (let index = 0; index < limit; index += 1) {
            if (tab.text.charCodeAt(index) === 10) lineIndex += 1
          }
        }
        const target = Math.max(0, lineIndex * 20 - Math.round(node.clientHeight / 2))
        node.scrollTop = target
        syncScrollLayers(node)
      }, [current, find.query, find.caseSensitive, tab && tab.path, tab && tab.mode, matches.length, find.tick])

      // Shared by Ctrl+G and clickable terminal paths: select the requested
      // position once the target tab (and its textarea) is mounted.
      React.useEffect(() => {
        if (!reveal || !reveal.path || !tab || tab.path !== reveal.path || tab.mode !== 'edit') return
        const node = textareaRef.current
        if (!node) return
        const docNow = buildDocument(tab)
        const line = Math.min(Math.max(1, Math.floor(Number(reveal.line) || 1)), Math.max(1, docNow.lineCount))
        const offset = lineColumnToOffset(tab.text, line, reveal.col)
        node.focus()
        try {
          node.setSelectionRange(offset, offset)
        } catch {
          /* some inputs refuse a selection */
        }
        const target = Math.max(0, (line - 1) * EDITOR_LINE_H - Math.round(node.clientHeight / 2 - EDITOR_LINE_H / 2))
        node.scrollTop = target
        syncScrollLayers(node)
        updateCaret(node, tab)
        revealStore.set({ path: null })
      }, [reveal.nonce, reveal.path, tab && tab.path, tab && tab.mode, tab && tab.text])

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

      // Visible-row window for the two paint layers. The rows are mounted
      // imperatively so a scroll event can replace the window synchronously,
      // before the next paint, with no blank band waiting on a React commit.
      // Equal-height spacers keep scrollHeight identical to the textarea.
      const editing = Boolean(tab && isTextTab(tab) && tab.mode === 'edit')
      const totalWindowLines = editing && !plainMode ? Math.min(lineCount, 20000) : 0
      const winKey = (tab ? tab.path : '') + '|' + (tab ? tab.mode : '')
      const gutterDigits = String(Math.max(1, totalWindowLines)).length
      const lastLineCountRef = React.useRef(-1)

      const appendHighlight = (parent, value) => {
        for (const part of highlightParts(value)) {
          if (typeof part === 'string') {
            if (part) parent.appendChild(document.createTextNode(part))
          } else {
            const span = document.createElement('span')
            span.className = 'dide-tk-' + part.cls
            span.textContent = part.text
            parent.appendChild(span)
          }
        }
      }

      const buildHighlightRow = (index, text, hits) => {
        const row = document.createElement('div')
        row.className = 'dide-hl-line'
        if (!hits || !hits.length) {
          appendHighlight(row, text)
          return row
        }
        const offset = doc.starts[index] || 0
        let cursor = 0
        for (const hit of hits) {
          const start = Math.max(0, hit.start - offset)
          const end = Math.min(text.length, hit.end - offset)
          if (start > cursor) appendHighlight(row, text.slice(cursor, start))
          const mark = document.createElement('mark')
          mark.className = 'dide-mark'
          mark.textContent = text.slice(start, end)
          row.appendChild(mark)
          cursor = Math.max(cursor, end)
        }
        if (cursor < text.length) appendHighlight(row, text.slice(cursor))
        return row
      }

      const makeGap = (height) => {
        const gap = document.createElement('div')
        gap.style.height = height + 'px'
        return gap
      }

      // Paint the visible window and sync both layers' offsets. `measure` drops
      // the cached box only when the document's line count or the viewport size
      // actually changed; a normal keystroke reuses the cached height and never
      // forces a synchronous layout of the whole textarea.
      const paintLayers = (node, options) => {
        if (!editing || plainMode || !node || totalWindowLines <= 0) return
        const opts = options || {}
        const highlight = highlightRef.current
        const gutter = gutterRef.current
        const move = hlMoveRef.current
        if (!highlight || !gutter || !move) return
        if (opts.measure) scrollBoxCache.delete(node)
        const box = scrollBox(node)
        const height = box.clientHeight
        const top = Math.max(0, Number.isFinite(opts.top) ? opts.top : node.scrollTop)
        const left = Math.max(0, Number.isFinite(opts.left) ? opts.left : node.scrollLeft)
        const w = layerWindowRef.current
        let first = 0
        let last = 0
        if (height > 0) {
          const firstVisible = Math.max(0, Math.min(totalWindowLines - 1, Math.floor((top - 8) / EDITOR_LINE_H)))
          const lastVisible = Math.min(
            totalWindowLines,
            Math.max(firstVisible + 1, Math.ceil((top + height - 8) / EDITOR_LINE_H)),
          )
          const sameKey = w.key === winKey && w.count === totalWindowLines
          const covered = sameKey && w.first <= firstVisible && w.last >= lastVisible
          const nearEdge = sameKey && (firstVisible < w.first + 4 || lastVisible > w.last - 4)
          if (!opts.rebuild && covered && !nearEdge) {
            first = w.first
            last = w.last
          } else {
            first = Math.max(0, firstVisible - EDITOR_WINDOW_OVERSCAN)
            last = Math.min(totalWindowLines, lastVisible + EDITOR_WINDOW_OVERSCAN)
          }
        } else {
          // No layout yet (mid-mount or a headless DOM): still render a bounded
          // initial window instead of an empty layer.
          first = 0
          last = Math.min(totalWindowLines, EDITOR_WINDOW_INITIAL)
        }
        const keyChanged = w.key !== winKey || w.count !== totalWindowLines
        const rangeChanged = first !== w.first || last !== w.last
        const documentChanged = w.doc !== doc || w.matchRows !== matchRows
        const rebuild = Boolean(opts.rebuild) || keyChanged || rangeChanged || documentChanged
        if (rebuild) {
          const lineCache = lineNodeCache.current
          if (lineCache.key !== winKey) {
            lineCache.key = winKey
            lineCache.nodes = []
          }
          const gutterCache = gutterNodeCache.current
          if (gutterCache.key !== winKey) {
            gutterCache.key = winKey
            gutterCache.nodes = []
          }
          const rowNodes = lineCache.nodes
          const gutterNodes = gutterCache.nodes
          const canPatch =
            !keyChanged &&
            !rangeChanged &&
            !opts.measure &&
            documentChanged &&
            move.childNodes.length > 0 &&
            gutter.childNodes.length > 0
          let patched = false
          if (canPatch) {
            // A normal keystroke or a find-hit update changes only a few rows.
            // Replace just those row nodes and leave the rest of the DOM (and
            // both scroll containers) untouched.
            const offset = first > 0 ? 1 : 0
            let patchOk = true
            for (let index = first; index < last; index += 1) {
              const text = lines[index]
              const hits = matchRows ? matchRows.get(index) || null : null
              const prev = rowNodes[index]
              if (prev && prev.text === text && prev.hits === hits) continue
              const oldNode = prev && prev.node
              const slot = offset + (index - first)
              const gutterNode = gutterNodes[index]
              if (!oldNode || move.childNodes[slot] !== oldNode || !gutterNode || gutterNode.parentNode !== gutter) {
                patchOk = false
                break
              }
              const nextNode = buildHighlightRow(index, text, hits)
              rowNodes[index] = { text: text, hits: hits, node: nextNode }
              move.replaceChild(nextNode, oldNode)
            }
            patched = patchOk
          }
          if (!patched) {
            const children = []
            if (first > 0) children.push(makeGap(first * EDITOR_LINE_H))
            for (let index = first; index < last; index += 1) {
              const text = lines[index]
              const hits = matchRows ? matchRows.get(index) || null : null
              const prev = rowNodes[index]
              let rowNode
              if (prev && prev.text === text && prev.hits === hits) {
                rowNode = prev.node
              } else {
                rowNode = buildHighlightRow(index, text, hits)
                rowNodes[index] = { text: text, hits: hits, node: rowNode }
              }
              children.push(rowNode)
            }
            if (last < totalWindowLines) children.push(makeGap((totalWindowLines - last) * EDITOR_LINE_H))
            move.replaceChildren(...children)

            const gutterChildren = []
            if (first > 0) gutterChildren.push(makeGap(first * EDITOR_LINE_H))
            for (let index = first; index < last; index += 1) {
              let nodeLine = gutterNodes[index]
              if (!nodeLine) {
                nodeLine = document.createElement('div')
                nodeLine.className = 'dide-gutter-line'
                nodeLine.textContent = String(index + 1)
                gutterNodes[index] = nodeLine
              }
              gutterChildren.push(nodeLine)
            }
            if (last < totalWindowLines) gutterChildren.push(makeGap((totalWindowLines - last) * EDITOR_LINE_H))
            gutter.replaceChildren(...gutterChildren)
          }

          // Keep the detached row cache bounded to a couple of windows around
          // the viewport, so scrolling through a huge file does not retain every
          // old row node in memory.
          if (!patched) {
            const low = first - 256
            const high = last + 256
            for (let index = 0; index < rowNodes.length; index += 1) {
              if (rowNodes[index] && (index < low || index > high)) rowNodes[index] = null
            }
            for (let index = 0; index < gutterNodes.length; index += 1) {
              if (gutterNodes[index] && (index < low || index > high)) gutterNodes[index] = null
            }
          }
          w.key = winKey
          w.first = first
          w.last = last
          w.count = totalWindowLines
          w.doc = doc
          w.matchRows = matchRows
          if (!patched) {
            w.top = -1
            w.left = -1
          }
        }
        w.key = winKey
        w.count = totalWindowLines
        if (w.top !== top) {
          highlight.scrollTop = top
          gutter.scrollTop = top
          w.top = top
        }
        if (w.left !== left) {
          const next = left ? 'translate3d(' + -left + 'px,0,0)' : ''
          if (move.style.transform !== next) move.style.transform = next
          w.left = left
        }
      }
      paintLayersRef.current = paintLayers

      // Follow the textarea's scroll offset on the two paint layers. Each target is
      // written only when its value actually changed, and the highlight layer's
      // horizontal offset is a transform so it never needs its own scroll range.
      const syncScrollLayers = (node) => {
        if (!node) return
        const top = node.scrollTop
        const left = node.scrollLeft
        const path = tab ? tab.path : ''
        const last = layerScrollRef.current
        if (last.node !== node || last.path !== path || last.doc !== doc) {
          last.node = node
          last.path = path
          last.doc = doc
          last.top = -1
          last.left = -1
        }
        if (editing && !plainMode) {
          paintLayers(node, { top: top, left: left })
          last.top = top
          last.left = left
        } else {
          if (last.top !== top) {
            if (gutterRef.current) gutterRef.current.scrollTop = top
            if (highlightRef.current) highlightRef.current.scrollTop = top
            last.top = top
          }
          if (last.left !== left) {
            if (highlightRef.current) highlightRef.current.scrollLeft = left
            last.left = left
          }
        }
        if (tab) {
          const saved = editorScroll.get(path)
          if (!saved || saved.top !== top || saved.left !== left) editorScroll.set(path, { top, left })
        }
      }

      // Rebuild the visible window before paint when the document, find hits or
      // active tab changed. Reads only the cached textarea height, never layout.
      React.useLayoutEffect(() => {
        if (!editing) return
        const path = tab ? tab.path : ''
        const last = layerScrollRef.current
        const samePath = last.path === path
        const top = samePath && last.top > 0 ? last.top : 0
        const left = samePath && last.left > 0 ? last.left : 0
        if (plainMode) {
          if (gutterRef.current) gutterRef.current.replaceChildren()
          const windowState = layerWindowRef.current
          windowState.key = ''
          windowState.count = -1
          windowState.top = -1
          windowState.left = -1
          if (highlightRef.current) {
            highlightRef.current.scrollTop = top
            highlightRef.current.scrollLeft = left
          }
        } else {
          const node = textareaRef.current
          if (!node) return
          const changedCount = lastLineCountRef.current !== lineCount
          paintLayers(node, { rebuild: true, measure: changedCount, top: top, left: left })
        }
        lastLineCountRef.current = lineCount
      }, [editing, plainMode, doc, matchRows, winKey, lineCount])

      // Initial measurement and viewport resizes (window resize, terminal drawer,
      // splitter) recompute the visible row window.
      React.useEffect(() => {
        if (!editing || plainMode || totalWindowLines <= 0) return undefined
        const node = textareaRef.current
        if (!node) return undefined
        const measure = () => {
          if (!paintLayersRef.current) return
          paintLayersRef.current(node, {
            rebuild: true,
            measure: true,
            top: node.scrollTop,
            left: node.scrollLeft,
          })
        }
        measure()
        let observer = null
        if (typeof window.ResizeObserver === 'function') {
          observer = new window.ResizeObserver(measure)
          observer.observe(node)
        }
        window.addEventListener('resize', measure)
        return () => {
          if (observer) observer.disconnect()
          window.removeEventListener('resize', measure)
        }
      }, [editing, plainMode, winKey, totalWindowLines])

      const canReplace = Boolean(tab && isTextTab(tab) && isWritable(tab) && find.query)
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
                    closeFind()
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
                  className: 'dide-find-toggle' + (find.replaceOpen ? ' is-on' : ''),
                  title: t('find.toggleReplace'),
                  'aria-pressed': find.replaceOpen ? 'true' : 'false',
                  onClick: () => {
                    const next = !find.replaceOpen
                    findStore.set({ replaceOpen: next })
                    if (next) {
                      window.requestAnimationFrame(() => {
                        const input = document.querySelector('.dide-replace .dide-find-input')
                        if (input && typeof input.focus === 'function') input.focus()
                      })
                    }
                  },
                },
                t('find.replace'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dide-icon-btn',
                  title: t('find.close'),
                  onClick: closeFind,
                },
                h(Icon, { name: 'close' }),
              ),
            )
          : null

      const replaceRow =
        find.open && find.replaceOpen && isTextTab(tab)
          ? h(
              'div',
              { className: 'dide-find dide-replace' },
              h('input', {
                className: 'dide-find-input',
                placeholder: t('find.replacePlaceholder'),
                value: find.replacement || '',
                disabled: !canReplace,
                onChange: (event) => findStore.set({ replacement: event.target.value }),
                onKeyDown: (event) => {
                  if (isComposingEvent(event)) return
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    replaceCurrentMatch()
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    event.stopPropagation()
                    closeFind()
                  }
                },
              }),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dide-find-btn',
                  disabled: !canReplace || !matches.length,
                  onClick: replaceCurrentMatch,
                },
                t('find.replace'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dide-find-btn',
                  disabled: !canReplace || !matches.length,
                  onClick: replaceEveryMatch,
                },
                t('find.replaceAll'),
              ),
            )
          : null

      const gotoBar =
        goto.open && isTextTab(tab)
          ? h(
              'div',
              { className: 'dide-find dide-goto' },
              h(Icon, { name: 'goto' }),
              h('input', {
                className: 'dide-find-input dide-goto-input',
                autoFocus: true,
                spellCheck: false,
                placeholder: t('goto.placeholder'),
                value: goto.value,
                onChange: (event) => gotoStore.set({ value: event.target.value }),
                onKeyDown: (event) => {
                  if (isComposingEvent(event)) return
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    submitGoto()
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    event.stopPropagation()
                    gotoStore.set({ open: false, value: '' })
                    if (textareaRef.current) textareaRef.current.focus()
                  }
                },
              }),
              h('button', { type: 'button', className: 'dide-find-btn', onClick: submitGoto }, t('goto.go')),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dide-icon-btn',
                  title: t('common.cancel'),
                  onClick: () => {
                    gotoStore.set({ open: false, value: '' })
                    if (textareaRef.current) textareaRef.current.focus()
                  },
                },
                h(Icon, { name: 'close' }),
              ),
            )
          : null

      const toolBars = findBar || replaceRow || gotoBar ? h('div', { className: 'dide-find-wrap' }, gotoBar, findBar, replaceRow) : null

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
            tab && isTextTab(tab) && isWritable(tab) && isDirty(tab)
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-icon-btn',
                    title: t('tab.revert'),
                    onClick: () => void revertTab(tab.path),
                  },
                  h(Icon, { name: 'revert' }),
                )
              : null,
            state.tabs.some((item) => isDirty(item) && isTextTab(item) && isWritable(item))
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-icon-btn',
                    title: t('tab.saveAll'),
                    onClick: () => void saveAllTabs(),
                  },
                  h(Icon, { name: 'saveAll' }),
                )
              : null,
          ),
        ),
        toolBars,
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
                h('div', {
                  className: 'dide-gutter',
                  ref: gutterRef,
                  style: plainMode
                    ? undefined
                    : { width: 'calc(' + gutterDigits + 'ch + 20px)', boxSizing: 'border-box' },
                }),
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
                  plainMode
                    ? h(
                        'pre',
                        { className: 'dide-hl dide-hl-plain', ref: highlightRef, 'aria-hidden': 'true' },
                        tab.text,
                      )
                    : h(
                        'pre',
                        { className: 'dide-hl', ref: highlightRef, 'aria-hidden': 'true' },
                        h('div', { className: 'dide-hl-move', ref: hlMoveRef }),
                      ),
                  h('textarea', {
                    ref: textareaRef,
                    className: 'dide-textarea',
                    spellCheck: false,
                    wrap: 'off',
                    readOnly: !isWritable(tab),
                    value: tab.text,
                    onChange: (event) => {
                      const text = event.target.value
                      setEditHint(tab.path, text, event.target.selectionStart)
                      patchTab(tab.path, () => ({ text }))
                    },
                    onScroll: (event) => {
                      // The gutter and the paint layer do not scroll themselves; they
                      // are moved to the textarea's offset (only the values that changed).
                      syncScrollLayers(event.target)
                      const node = event.target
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
                h(VScroll, { targetRef: textareaRef, flag: tab ? tab.path : '', version: doc }),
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
