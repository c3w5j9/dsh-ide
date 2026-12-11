// @section 21b-codelayers
// @needs React, h
    /* --------------------------------------------------------- code layers */

    // The editor paints text in a layer under a transparent textarea, one element per
    // line. A 20k-line file therefore mounted ~20k nodes (twice, with the gutter)
    // before anything was visible. Only the lines inside the viewport are mounted
    // now, each positioned at its own offset, so the painted text still sits exactly
    // under the caret - the textarea keeps its full height and stays the scroller.
    const LINE_PX = 20
    const OVERSCAN = 14

    function lineWindowFor(scrollTop, viewport, lineCount) {
      if (!lineCount) return { start: 0, end: 0 }
      const start = Math.max(0, Math.floor((scrollTop || 0) / LINE_PX) - OVERSCAN)
      const span = Math.ceil((viewport || 0) / LINE_PX) + OVERSCAN * 2 + 2
      return { start: start, end: Math.min(lineCount, start + Math.max(span, 1)) }
    }

    // Follows the textarea's scroll box. Coalesced into one update per animation
    // frame, so a fast wheel costs one window change per frame, not one per event.
    function useLineWindow(targetRef, lineCount, resetKey) {
      // A default window for the first paint: the effect below refines it against
      // the real viewport, but starting empty would flash an unlit editor.
      const [win, setWin] = React.useState(() => lineWindowFor(0, 800, lineCount))
      React.useEffect(() => {
        const node = targetRef.current
        if (!node) return undefined
        let frame = 0
        const apply = () => {
          frame = 0
          const next = lineWindowFor(node.scrollTop, node.clientHeight, lineCount)
          setWin((current) => (current.start === next.start && current.end === next.end ? current : next))
        }
        const schedule = () => {
          if (frame) return
          frame = window.requestAnimationFrame(apply)
        }
        apply()
        node.addEventListener('scroll', schedule, { passive: true })
        let observer = null
        if (typeof window.ResizeObserver === 'function') {
          observer = new window.ResizeObserver(schedule)
          observer.observe(node)
        }
        return () => {
          node.removeEventListener('scroll', schedule)
          if (observer) observer.disconnect()
          if (frame) window.cancelAnimationFrame(frame)
        }
      }, [targetRef, lineCount, resetKey])
      return win
    }

    function LineGutter(props) {
      const lineCount = props.lineCount || 0
      const win = useLineWindow(props.targetRef, lineCount, props.resetKey)
      const digits = Math.max(3, String(Math.max(lineCount, 1)).length)
      const rows = []
      if (!props.plain && lineCount) {
        for (let index = win.start; index < win.end; index += 1) {
          rows.push(
            h('div', { key: index, className: 'dide-gutter-line', style: { top: index * LINE_PX + 'px' } }, String(index + 1)),
          )
        }
      }
      return h(
        'div',
        { className: 'dide-gutter', ref: props.gutterRef, style: { width: digits + 1 + 'ch' } },
        rows.length ? h('div', { className: 'dide-gutter-canvas', style: { height: lineCount * LINE_PX + 'px' } }, rows) : null,
      )
    }

    function CodeHighlight(props) {
      const doc = props.doc
      const lineCount = doc.rows.length
      const win = useLineWindow(props.targetRef, lineCount, props.resetKey)
      if (doc.plainMode) {
        return h('pre', { className: 'dide-hl dide-hl-plain', ref: props.layerRef, 'aria-hidden': 'true' }, doc.text)
      }
      const rows = []
      for (let index = win.start; index < win.end; index += 1) {
        rows.push(
          h(
            'div',
            { key: index, className: 'dide-hl-line', style: { top: index * LINE_PX + 'px' } },
            props.renderLine(doc.rows[index], index),
          ),
        )
      }
      return h(
        'pre',
        { className: 'dide-hl', ref: props.layerRef, 'aria-hidden': 'true' },
        h(
          'div',
          {
            className: 'dide-hl-canvas',
            style: { height: lineCount * LINE_PX + 'px', minWidth: Math.max(1, doc.longest || 1) + 'ch' },
          },
          rows,
        ),
      )
    }
