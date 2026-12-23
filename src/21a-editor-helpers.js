// @section 21a-editor-helpers
// @needs React, h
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

    // Tokenisation now lives in 06b-language. These two helpers remain the
    // rendering boundary: `prepared` is the already-tokenised slice for this
    // line from the whole-document model, so block comments / template strings
    // keep their state across lines. Without it (find-hit slices, oversized
    // files) the language layer falls back to a line-local pass.
    function highlightParts(line, lang, prepared) {
      return highlightPartsFor(line, lang, prepared)
    }

    function highlightLine(line, lang, prepared) {
      // Defensive: a render that hands over an undefined line used to throw inside
      // charAt and take the whole IDE overlay down with it.
      if (typeof line !== 'string') return []
      return highlightParts(line, lang, prepared).map((part, index) =>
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

    // Thin scrollbar used by the file tree pane (the editor uses the scroller's
    // own native scrollbar - see the .dide-read / .dide-textarea scrollbar
    // rules - so nothing can drift out of phase with the scroll offset).
    // Geometry is measured once and refreshed on scroll / ResizeObserver ticks;
    // position comes from the target's own scroll event inside one rAF.
    function VScroll(props) {
      const target = props.targetRef
      const barRef = React.useRef(null)
      const thumbRef = React.useRef(null)
      const dragging = React.useRef(false)
      const dragBoxRef = React.useRef(null)
      const scheduleRef = React.useRef(null)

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
        scheduleRef.current = schedule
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
          if (scheduleRef.current === schedule) scheduleRef.current = null
        }
      }, [target, props.flag])

      // Editing or switching tabs changes scrollHeight; drop the cached box and
      // refresh the thumb geometry on the next frame (no idle poll, no forced
      // layout inside React's commit). Keeps the thumb length honest while typing.
      React.useEffect(() => {
        if (target.current) scrollBoxCache.delete(target.current)
        if (scheduleRef.current) scheduleRef.current(false)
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
    // The editing surface keeps a wider band than the old 32-row window and
    // only recentres once the visible rows approach its edge. A DOM change now
    // happens about once per 40 scrolled rows instead of on every wheel event,
    // which is what made the transform layer re-raster every frame.
    const EDITOR_WINDOW_OVERSCAN = 64
    const EDITOR_WINDOW_HYST = 24
    const EDITOR_WINDOW_INITIAL = 160
    // Rows built ahead in the direction of travel. The forward band is larger
    // than the trailing one because continuous wheel/trackpad scrolling only
    // consumes rows ahead; keeping the builder running in tiny slices during a
    // gesture prevents an unpredicted row burst every time the window advances.
    const EDITOR_PREFETCH_AHEAD = 320
    const EDITOR_PREFETCH_BACK = 96
    const EDITOR_CACHE_MARGIN = 384
    const EDITOR_SCROLL_QUIET_MS = 140

    // >>> testable:window-slide
    // A virtual viewport holds only [first,last) rows — no spacer nodes and no
    // scrollable huge layer. Scroll position is applied as a compositor-friendly
    // translate on the row container, like CodeMirror/Monaco viewport rendering.
    // Sliding replaces only rows entering/leaving; directional scrolling keeps
    // both endpoints monotonic. Discontiguous jumps return false for a rebuild.
    function slideLayerWindow(container, oldFirst, oldLast, newFirst, newLast, total, nodeAt, doc) {
      if (oldLast <= oldFirst || newLast <= newFirst) return false
      if (newFirst >= oldLast || newLast <= oldFirst) return false
      if (newFirst < 0 || newLast > total || oldFirst < 0 || oldLast > total) return false
      const down = newFirst >= oldFirst && newLast >= oldLast
      const up = newFirst <= oldFirst && newLast <= oldLast
      if (!down && !up) return false
      if (container.childNodes.length !== oldLast - oldFirst) return false
      if (down) {
        const drop = newFirst - oldFirst
        for (let n = 0; n < drop; n += 1) {
          container.removeChild(container.firstChild)
        }
        const added = newLast - oldLast
        if (added > 0) {
          const fragment = doc.createDocumentFragment()
          for (let index = oldLast; index < newLast; index += 1) fragment.appendChild(nodeAt(index))
          container.appendChild(fragment)
        }
        return true
      }
      const drop = oldLast - newLast
      if (drop > 0) {
        for (let n = 0; n < drop; n += 1) {
          container.removeChild(container.lastChild)
        }
      }
      const added = oldFirst - newFirst
      if (added > 0) {
        const fragment = doc.createDocumentFragment()
        for (let index = newFirst; index < oldFirst; index += 1) fragment.appendChild(nodeAt(index))
        container.insertBefore(fragment, container.firstChild)
      }
      return true
    }
    // <<< testable:window-slide

    // >>> testable:reader-window
    // Reading surface geometry. All rows above/below the mounted band are
    // expressed through the content's top/bottom padding, so the scroller is
    // one native scroll container (CodeMirror-style) instead of a transparent
    // textarea synced with a second transform layer from a scroll handler.
    // The band only recentres when the visible range gets within HYST rows of
    // an edge; ordinary wheel steps therefore do no DOM work at all.
    const READER_ROW_H = 20
    const READER_OVERSCAN = 64
    const READER_HYST = 24

    function readerWindowFor(scrollTop, viewportHeight, total, current) {
      const count = Math.max(1, Number(total) || 1)
      const top = Math.max(0, Number(scrollTop) || 0)
      const height = Math.max(0, Number(viewportHeight) || 0)
      const visibleFirst = Math.max(0, Math.min(count - 1, Math.floor((top - 8) / READER_ROW_H)))
      const visibleLast = Math.min(
        count,
        Math.max(visibleFirst + 1, Math.ceil((top + height - 8) / READER_ROW_H)),
      )
      // A document edge already provides infinite slack: with the band
      // anchored at row 0 there is nothing above to add, and likewise at the
      // last row. Without this, every wheel step near the top or bottom would
      // fail the margin test and rebuild the band on each frame.
      const stable =
        current &&
        current.last > current.first &&
        (current.first === 0 || visibleFirst >= current.first + READER_HYST) &&
        (current.last === count || visibleLast <= current.last - READER_HYST)
      if (stable) {
        return {
          first: current.first,
          last: current.last,
          visibleFirst,
          visibleLast,
          needsUpdate: false,
        }
      }
      const first = Math.max(0, visibleFirst - READER_OVERSCAN)
      const last = Math.min(count, visibleLast + READER_OVERSCAN)
      return {
        first,
        last,
        visibleFirst,
        visibleLast,
        needsUpdate: !current || current.first !== first || current.last !== last,
      }
    }
    // <<< testable:reader-window

    // >>> testable:reader-select
    // Select [start,end) character offsets inside one reader row using a DOM
    // Range. Row markup is token spans, so walk text nodes to translate column
    // offsets into (node, offset) pairs; the browser paints the highlight.
    function selectReaderText(rowEl, start, end) {
      try {
        if (!rowEl || !(end > start)) return false
        const walker = document.createTreeWalker(rowEl, NodeFilter.SHOW_TEXT)
        let pos = 0
        let startNode = null
        let startOffset = 0
        let endNode = null
        let endOffset = 0
        let node
        while ((node = walker.nextNode())) {
          const len = node.nodeValue ? node.nodeValue.length : 0
          if (!startNode && start <= pos + len) {
            startNode = node
            startOffset = Math.max(0, start - pos)
          }
          if (startNode && end <= pos + len) {
            endNode = node
            endOffset = Math.max(0, end - pos)
            break
          }
          pos += len
        }
        if (!startNode || !endNode) return false
        const range = document.createRange()
        range.setStart(startNode, Math.min(startOffset, startNode.nodeValue.length))
        range.setEnd(endNode, Math.min(endOffset, endNode.nodeValue.length))
        if (range.collapsed) return false
        const selection = window.getSelection()
        if (!selection) return false
        selection.removeAllRanges()
        selection.addRange(range)
        return true
      } catch {
        return false
      }
    }
    // <<< testable:reader-select
