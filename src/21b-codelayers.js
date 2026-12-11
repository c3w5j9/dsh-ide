// @section 21b-codelayers
// @needs API, React, chatMutationCount, h
    /* --------------------------------------------------------- code layers */

    // The editor paints text in a layer under a transparent textarea, one element per
    // line. Mounting every line made a 20k-line file cost 40k nodes before anything
    // showed; now only the lines inside the viewport are mounted, inside a box whose
    // height is the whole document so the layer scrolls in step with the textarea.
    const LINE_PX = 20
    const OVERSCAN = 8

    function lineWindowFor(scrollTop, viewport, lineCount) {
      if (!lineCount) return { start: 0, end: 0 }
      const start = Math.max(0, Math.floor((scrollTop || 0) / LINE_PX) - OVERSCAN)
      const span = Math.ceil((viewport || 0) / LINE_PX) + OVERSCAN * 2 + 2
      return { start: start, end: Math.min(lineCount, start + Math.max(span, 1)) }
    }

    function nowMs() {
      return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()
    }

    // scrollHeight/clientHeight force a layout flush; the box only changes when the
    // document or the viewport does, so it is cached briefly.
    const scrollBoxCache = new WeakMap()

    function scrollBox(node) {
      const at = nowMs()
      const cached = scrollBoxCache.get(node)
      if (cached && at - cached.at < 300) return cached
      const next = { scrollHeight: node.scrollHeight, clientHeight: node.clientHeight, at: at }
      scrollBoxCache.set(node, next)
      return next
    }

    // The scroll meter writes to the Host log, which is noise unless someone is
    // investigating. Enable it with localStorage['dsh-ide:perf'] = '1'.
    const PERF_PROBE = (() => {
      try {
        return typeof window !== 'undefined' && window.localStorage && window.localStorage.getItem('dsh-ide:perf') === '1'
      } catch {
        return false
      }
    })()

    const scrollBurst = { frames: 0, started: 0, last: 0, worst: 0, work: 0, render: 0, plain: false, lines: 0, timer: 0, chat: 0 }

    const longTaskLog = []
    if (PERF_PROBE && typeof PerformanceObserver === 'function') {
      try {
        const watcher = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            longTaskLog.push({ ms: Math.round(entry.duration), startAt: entry.startTime || nowMs() })
            if (longTaskLog.length > 30) longTaskLog.shift()
          }
        })
        watcher.observe({ entryTypes: ['longtask'] })
      } catch {
        /* entry type unsupported */
      }
    }

    const windowUpdates = []

    function noteWindowUpdate() {
      if (!PERF_PROBE) return
      windowUpdates.push(nowMs())
      if (windowUpdates.length > 2000) windowUpdates.shift()
    }

    function noteScrollRender(ms) {
      if (!PERF_PROBE) return
      if (ms > scrollBurst.render) scrollBurst.render = ms
    }

    function flushScrollBurst() {
      if (!PERF_PROBE) return
      const frames = scrollBurst.frames
      const span = scrollBurst.last - scrollBurst.started
      const worst = scrollBurst.worst
      const work = scrollBurst.work
      const render = scrollBurst.render
      const lines = scrollBurst.lines
      const tasks = longTaskLog.splice(0, longTaskLog.length)
      scrollBurst.frames = 0
      scrollBurst.worst = 0
      scrollBurst.work = 0
      scrollBurst.render = 0
      if (frames < 12 || span < 250 || worst < 24) return
      try {
        void fetch(API + '/log', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            stage: 'scroll-slow',
            detail: JSON.stringify({
              frames: frames,
              spanMs: Math.round(span),
              worstGapMs: Math.round(worst),
              avgGapMs: Math.round(span / frames),
              windowWorstMs: Number(work.toFixed(2)),
              layerRenderWorstMs: Number(render.toFixed(2)),
              longTasks: tasks.map((task) => task.ms).join(',') || '',
              windowSteps: windowUpdates.length,
              chatMutations: chatMutationCount - scrollBurst.chat,
              plain: Boolean(scrollBurst.plain),
              lines: lines,
            }),
            at: new Date().toISOString(),
          }),
        }).catch(() => {})
      } catch {
        /* diagnostics must never break the editor */
      }
    }

    function noteScrollFrame(workMs, lineCount, plain) {
      if (!PERF_PROBE) return
      const at = nowMs()
      if (!scrollBurst.frames) {
        scrollBurst.started = at
        scrollBurst.worst = 0
        scrollBurst.work = 0
        scrollBurst.chat = chatMutationCount
        windowUpdates.length = 0
      } else if (at - scrollBurst.last > scrollBurst.worst) {
        scrollBurst.worst = at - scrollBurst.last
      }
      scrollBurst.last = at
      scrollBurst.frames += 1
      scrollBurst.lines = lineCount
      scrollBurst.plain = Boolean(plain)
      if (workMs > scrollBurst.work) scrollBurst.work = workMs
      window.clearTimeout(scrollBurst.timer)
      scrollBurst.timer = window.setTimeout(flushScrollBurst, 500)
    }

    let idleProbeScheduled = false

    function scheduleIdleProbe() {
      if (!PERF_PROBE || idleProbeScheduled || typeof window === 'undefined') return
      idleProbeScheduled = true
      window.setTimeout(() => {
        const marks = []
        const tasksBefore = longTaskLog.length
        const start = nowMs()
        let last = start
        const tick = () => {
          const at = nowMs()
          marks.push(at - last)
          last = at
          if (at - start < 2500) {
            window.requestAnimationFrame(tick)
            return
          }
          const worst = marks.reduce((max, value) => (value > max ? value : max), 0)
          const tasks = longTaskLog.slice(tasksBefore).map((task) => task.ms)
          if (worst < 24 && !tasks.length) return
          try {
            void fetch(API + '/log', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                stage: 'idle-frames',
                detail: JSON.stringify({
                  frames: marks.length,
                  worstGapMs: Math.round(worst),
                  avgGapMs: Math.round((marks.reduce((sum, value) => sum + value, 0) || 0) / Math.max(1, marks.length)),
                  longTasks: tasks.join(','),
                }),
                at: new Date().toISOString(),
              }),
            }).catch(() => {})
          } catch {
            /* diagnostics must never break the editor */
          }
        }
        window.requestAnimationFrame(tick)
      }, 5000)
    }

    // Both layers follow the textarea's own scroll box: the textarea is the only
    // scroller, the paint layer and the gutter are scrolled to the same offset.
    function useCodeWindow(targetRef, lineCount, resetKey, probe, plain, layerRef, gutterRef) {
      const [win, setWin] = React.useState(() => lineWindowFor(0, 800, lineCount))
      const winRef = React.useRef(win)
      winRef.current = win
      React.useLayoutEffect(() => {
        const node = targetRef.current
        if (!node) return undefined
        let frame = 0
        const place = () => {
          const layer = layerRef && layerRef.current
          if (layer) {
            layer.scrollTop = node.scrollTop
            layer.scrollLeft = node.scrollLeft
          }
          const gutter = gutterRef && gutterRef.current
          if (gutter) gutter.scrollTop = node.scrollTop
        }
        const apply = () => {
          frame = 0
          const started = probe ? nowMs() : 0
          const box = scrollBox(node)
          const next = lineWindowFor(node.scrollTop, box.clientHeight, lineCount)
          if (probe) noteScrollFrame(nowMs() - started, lineCount, plain)
          if (next.start !== winRef.current.start || next.end !== winRef.current.end) {
            winRef.current = next
            if (probe) noteWindowUpdate()
            setWin(next)
          }
          place()
        }
        const schedule = () => {
          if (frame) return
          frame = window.requestAnimationFrame(apply)
        }
        const onScroll = () => {
          place()
          schedule()
        }
        apply()
        node.addEventListener('scroll', onScroll, { passive: true })
        let observer = null
        if (typeof window.ResizeObserver === 'function') {
          observer = new window.ResizeObserver(schedule)
          observer.observe(node)
        }
        return () => {
          node.removeEventListener('scroll', onScroll)
          if (observer) observer.disconnect()
          if (frame) window.cancelAnimationFrame(frame)
        }
      }, [targetRef, lineCount, resetKey, layerRef, gutterRef, plain])
      return win
    }

    function LineGutter(props) {
      const lineCount = props.lineCount || 0
      const win = useCodeWindow(props.targetRef, lineCount, props.resetKey, false, Boolean(props.plain), null, props.gutterRef)
      const digits = Math.max(3, String(Math.max(lineCount, 1)).length)
      const rows = []
      // The window is state: right after switching to a shorter file it still holds
      // the previous file's range, so it is clamped before indexing.
      const start = Math.min(win.start, Math.max(0, lineCount))
      const end = Math.min(win.end, lineCount)
      if (!props.plain && lineCount) {
        for (let index = start; index < end; index += 1) {
          rows.push(
            h('div', { key: index, className: 'dide-gutter-line', style: { top: index * LINE_PX + 'px' } }, String(index + 1)),
          )
        }
      }
      return h(
        'div',
        { className: 'dide-gutter', ref: props.gutterRef, style: { width: digits + 1 + 'ch' } },
        rows.length
          ? h('div', { className: 'dide-gutter-canvas', style: { height: lineCount * LINE_PX + 'px' } }, rows)
          : null,
      )
    }

    function CodeHighlight(props) {
      const doc = props.doc
      const lineCount = doc.rows.length
      const win = useCodeWindow(props.targetRef, lineCount, props.resetKey, true, doc.plainMode, props.layerRef, null)
      React.useEffect(() => {
        scheduleIdleProbe()
      }, [])
      if (doc.plainMode) {
        return h('pre', { className: 'dide-hl dide-hl-plain', ref: props.layerRef, 'aria-hidden': 'true' }, doc.text)
      }
      const rows = []
      const start = Math.min(win.start, Math.max(0, lineCount))
      const end = Math.min(win.end, lineCount)
      for (let index = start; index < end; index += 1) {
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
            style: { height: lineCount * LINE_PX + 'px', width: Math.max(1, doc.longest || 1) + 'ch' },
          },
          React.Profiler
            ? h(React.Profiler, { id: 'dide-code-layer', onRender: (id, phase, actual) => noteScrollRender(actual) }, rows)
            : rows,
        ),
      )
    }
