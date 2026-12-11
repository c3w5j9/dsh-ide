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
          const max = node.scrollHeight - node.clientHeight
          if (max < 8) {
            bar.classList.remove('is-live')
            thumb.style.opacity = '0'
            return
          }
          thumb.style.opacity = '1'
          const height = Math.max(28, (node.clientHeight / Math.max(1, node.scrollHeight)) * node.clientHeight)
          const top = (node.scrollTop / max) * Math.max(0, node.clientHeight - height)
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
        const tick = window.setInterval(() => schedule(false), 600)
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
      const tabsRef = React.useRef(null)

      // Minimap: each line becomes one thin bar on a canvas (scaled text at 3px
      // turned into mush), plus a viewport box. Click or drag scrolls the file.
      const drawMinimap = (node) => {
        const canvas = minimapRef.current
        if (!canvas || !tab || tab.mode !== 'edit') return
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        const dpr = window.devicePixelRatio || 1
        // The component already holds the split lines; splitting the whole file
        // again on every scroll frame was the reason big files scrolled badly.
        const all = lines
        const ROW = 2
        // The strip is only as tall as what it draws: 30 lines -> 60px, never a
        // full-height plate with 90% emptiness below the glyphs.
        const strip = canvas.parentElement
        const paneHeight = Math.max(1, Math.round(strip && strip.parentElement ? strip.parentElement.clientHeight : 0))
        const want = Math.max(24, Math.min(paneHeight, Math.max(1, all.length) * ROW))
        if (strip && Math.abs(strip.clientHeight - want) > 1) strip.style.height = want + 'px'
        const width = Math.max(1, Math.round(canvas.clientWidth))
        const height = Math.max(1, Math.round(canvas.clientHeight))
        if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
          canvas.width = Math.round(width * dpr)
          canvas.height = Math.round(height * dpr)
        }
        const dark = currentTheme !== 'light'
        const limit = Math.min(all.length, 8000)
        let longest = 1
        for (let index = 0; index < limit; index += 1) {
          if (all[index].length > longest) longest = all[index].length
        }
        // Real size, not stretched: 2px per line means a 30-line file fills 60px
        // of the strip instead of being smeared over 900. Long lines are scaled
        // horizontally so a 2000-char line still fits inside the 56px width.
        const drawn = Math.min(height, Math.max(1, all.length) * ROW)
        const sx = Math.min(1, (width - 4) / Math.max(1, Math.min(longest, 400) * 1.2))
        // Re-typesetting thousands of 2px runs on every scroll frame is what made
        // dragging stutter. The glyph layer is built once per (size, file, theme)
        // and only blitted afterwards.
        const key = width + 'x' + height + '|' + String(tab.path || '') + '|' + tab.text.length + '|' + dark + '|' + sx.toFixed(2)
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
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.globalAlpha = minimapHoverRef.current ? 1 : 0.78
        ctx.drawImage(layer.canvas, 0, 0)
        ctx.globalAlpha = 1
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

        // The viewport box is a hover affordance: hidden by default, shown only
        // while the pointer is on the strip or a drag is in progress.
        if (!minimapHoverRef.current && !minimapDragRef.current) return

        const scrollable = Math.max(1, node.scrollHeight - node.clientHeight)
        const visibleRatio = Math.min(1, node.clientHeight / Math.max(1, node.scrollHeight))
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
        if (gutterRef.current) gutterRef.current.scrollTop = node.scrollTop
        if (highlightRef.current) highlightRef.current.scrollTop = node.scrollTop
        syncMinimap(node)
      }

      // Redrawing on every keystroke meant re-typesetting up to 8000 glyph runs
      // per character. Wait for the typing to pause instead.
      React.useEffect(() => {
        if (!tab || tab.mode !== 'edit') return undefined
        const handle = window.setTimeout(() => {
          if (textareaRef.current) drawMinimap(textareaRef.current)
        }, 280)
        return () => window.clearTimeout(handle)
      }, [tab ? tab.path : '', tab ? tab.mode : '', tab ? tab.text : ''])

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
        if (node) {
          // Each tab remembers where it was left; only a first visit starts at
          // the top.
          const remembered = editorScroll.get(tab && tab.path) || { top: 0, left: 0 }
          node.scrollTop = remembered.top
          node.scrollLeft = remembered.left
          if (highlightRef.current) {
            highlightRef.current.scrollTop = remembered.top
            highlightRef.current.scrollLeft = remembered.left
          }
          if (gutterRef.current) gutterRef.current.scrollTop = remembered.top
        }
        if (tab && tab.mode === 'edit' && node) node.focus()
      }, [tab && tab.path])

      // Everything derived from the file text is computed once per text change.
      // Before this, every keystroke re-split the document, walked 4000 lines for
      // the longest one, and rescanned the whole file for hits - all of it while
      // the user was still typing.
      const doc = React.useMemo(() => {
        const text = tab ? tab.text : ''
        const rows = text ? text.split('\n') : []
        const starts = []
        let at = 0
        let longest = 0
        for (let index = 0; index < rows.length; index += 1) {
          starts.push(at)
          at += rows[index].length + 1
          // Only the head is measured: one 6MB line already forces plain mode,
          // and scanning a 20k-line file for its longest row helps nobody.
          if (index < 4000 && rows[index].length > longest) longest = rows[index].length
        }
        // Only genuinely huge data dumps lose highlighting. A 24KB HTML file
        // with one long minified line must keep its colours. The line ceiling is
        // separate: the highlight layer stops at 20000 lines, so past that the
        // transparent textarea would be drawing over nothing and the file would
        // look empty - long line counts go plain instead.
        const plainMode = Boolean(
          tab && (text.length > 2000000 || rows.length > 20000 || (longest > 8000 && text.length > 400000)),
        )
        return { text, rows, starts, plainMode, lineCount: Math.max(rows.length, 1) }
      }, [tab ? tab.text : '', tab ? tab.path : ''])
      const lines = doc.rows
      const lineStarts = doc.starts
      const plainMode = doc.plainMode
      const lineCount = doc.lineCount
      const matches = React.useMemo(
        () => (doc.text && find.query ? findMatches(doc.text, find.query, find.caseSensitive) : []),
        [doc.text, find.query, find.caseSensitive],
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
                  lines.slice(0, 4000).map((line, index) =>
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
                          h(
                            'div',
                            { key: index, className: 'dide-hl-line' },
                            renderLine(line, index),
                          ),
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
                      if (gutterRef.current) gutterRef.current.scrollTop = node.scrollTop
                      if (highlightRef.current) {
                        highlightRef.current.scrollTop = node.scrollTop
                        highlightRef.current.scrollLeft = node.scrollLeft
                      }
                      syncMinimap(node)
                    },
                    onSelect: (event) => updateCaret(event.target, tab.text),
                    onClick: (event) => updateCaret(event.target, tab.text),
                    onKeyUp: (event) => updateCaret(event.target, tab.text),
                    onMouseUp: (event) => {
                      updateCaret(event.target, tab.text)
                      syncMinimap(event.target)
                    },
                    onKeyDown: (event) => {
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
                          updateCaret(node, next)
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
                          updateCaret(node, next)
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
                          updateCaret(node, next)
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