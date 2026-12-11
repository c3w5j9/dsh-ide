// @section 21b-codelayers
// @needs API, React, chatMutationCount, h
    /* --------------------------------------------------------- code layers */

    // The editor paints text in a layer under a transparent textarea. Mounting one
    // element per line made a 20k-line file cost 40k nodes before anything showed;
    // now only the lines inside the viewport are mounted.
    //
    // The layer does not scroll either: it is a viewport-sized box whose content is
    // translated by -scrollTop. A transform is a compositor operation, while writing
    // scrollTop on a tall box repainted it - and the tall box itself was a huge
    // surface to rasterise.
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

    // scrollHeight/clientHeight force a layout flush, and the scroll path writes
    // transforms right before asking for them. The box only changes when the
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

    // Jank meter: one summary per scroll burst, posted only when the burst really
    // stuttered. Smooth scrolling stays silent, so the log stays readable.
    const scrollBurst = { frames: 0, started: 0, last: 0, worst: 0, work: 0, render: 0, plain: false, lines: 0, timer: 0, chat: 0 }

    // Long tasks are main-thread blocks; the start time lets a task be matched
    // against our own window steps.
    const longTaskLog = []
    if (typeof PerformanceObserver === 'function') {
      try {
        const watcher = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            longTaskLog.push({ ms: Math.round(entry.duration), startAt: entry.startTime || nowMs() })
            if (longTaskLog.length > 30) longTaskLog.shift()
          }
        })
        watcher.observe({ entryTypes: ['longtask'] })
      } catch {
        /* entry type unsupported: the field stays empty */
      }
    }

    // Long animation frames split a stall into script / style+layout / render.
    const loafLog = []
    if (typeof PerformanceObserver === 'function') {
      try {
        const loaf = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const end = entry.startTime + entry.duration
            let scriptMs = 0
            const names = []
            for (const script of entry.scripts || []) {
              scriptMs += script.duration || 0
              if (names.length < 3) names.push((script.sourceFunctionName || script.invoker || '?') + ':' + Math.round(script.duration || 0))
            }
            loafLog.push({
              d: Math.round(entry.duration),
              render: entry.renderStart ? Math.round(end - entry.renderStart) : 0,
              styleLayout: entry.styleAndLayoutStart ? Math.round(end - entry.styleAndLayoutStart) : 0,
              scriptMs: Math.round(scriptMs),
              names: names.join('|'),
            })
            if (loafLog.length > 30) loafLog.shift()
          }
        })
        loaf.observe({ entryTypes: ['long-animation-frame'] })
      } catch {
        /* older Chrome: the field stays empty */
      }
    }

    const windowUpdates = []

    function noteWindowUpdate() {
      windowUpdates.push(nowMs())
      if (windowUpdates.length > 2000) windowUpdates.shift()
    }

    function noteScrollRender(ms) {
      if (ms > scrollBurst.render) scrollBurst.render = ms
    }

    function flushScrollBurst() {
      const frames = scrollBurst.frames
      const span = scrollBurst.last - scrollBurst.started
      const worst = scrollBurst.worst
      const work = scrollBurst.work
      const render = scrollBurst.render
      const lines = scrollBurst.lines
      const tasks = longTaskLog.splice(0, longTaskLog.length)
      const loaves = loafLog.splice(0, loafLog.length)
      const burstStart = scrollBurst.started
      scrollBurst.frames = 0
      scrollBurst.worst = 0
      scrollBurst.work = 0
      scrollBurst.render = 0
      if (frames < 12 || span < 250 || worst < 24) return
      const offsets = tasks.slice(0, 10).map((task) => {
        let nearest = Infinity
        for (const at of windowUpdates) {
          const delta = Math.abs(task.startAt - at)
          if (delta < nearest) nearest = delta
        }
        return Number.isFinite(nearest) ? Math.round(nearest) : -1
      })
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
              profiler: Boolean(React.Profiler),
              longTasks: tasks.map((task) => task.ms).join(',') || '',
              longTaskAtMs: tasks.slice(0, 10).map((task) => Math.max(0, Math.round(task.startAt - burstStart))).join(','),
              taskToWindowMs: offsets.join(','),
              windowSteps: windowUpdates.length,
              chatMutations: chatMutationCount - scrollBurst.chat,
              plain: Boolean(scrollBurst.plain),
              loaf: loaves
                .slice(0, 6)
                .map((entry) => entry.d + ':r' + entry.render + '/l' + entry.styleLayout + '/s' + entry.scriptMs + '[' + entry.names + ']')
                .join(';'),
              lines: lines,
            }),
            at: new Date().toISOString(),
          }),
        }).catch(() => {})
      } catch {
        /* diagnostics must never break the editor */
      }
    }

    // A burst summary only tells us the stall happened while scrolling. This one
    // samples two and a half seconds of idle frames once per session: the same
    // ~93ms tasks appearing with nothing on screen moving would mean they belong to
    // the app, not to the editor.
    let idleProbeScheduled = false

    function scheduleIdleProbe() {
      if (idleProbeScheduled || typeof window === 'undefined') return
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

    function noteScrollFrame(workMs, lineCount, plain) {      const at = nowMs()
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

    // One rAF per frame for both layers: translate the mounted window by the scroll
    // offset and, when the offset moved past a line, swap the window itself.
    //
    // The translate is written straight from the scroll event (one style write on a
    // composited layer): waiting for the animation frame would let the painted text
    // lag a frame behind the caret. Plain mode has no window - the pre itself scrolls.
    function useCodeWindow(targetRef, lineCount, resetKey, probe, plain, layerRef, gutterRef, degrade) {
      const [win, setWin] = React.useState(() => lineWindowFor(0, 800, lineCount))
      const winRef = React.useRef(win)
      winRef.current = win
      // Layout effect: a window swap has to be placed before the browser paints,
      // otherwise the plain view flashes the top of the file for one frame.
      React.useLayoutEffect(() => {
        const node = targetRef.current
        if (!node) return undefined
        // While the wheel moves on a big file the coloured layer steps aside and the
        // textarea's own text is shown: same font, same offsets, nothing to lay out.
        const code = node.parentElement
        let idle = 0
        const markScrolling = () => {
          if (!degrade || !code) return
          if (!code.classList.contains('is-scrolling')) code.classList.add('is-scrolling')
          window.clearTimeout(idle)
          idle = window.setTimeout(() => code.classList.remove('is-scrolling'), 220)
        }
        let frame = 0
        const place = () => {
          const top = winRef.current.start * LINE_PX - node.scrollTop
          const left = -node.scrollLeft
          const layer = layerRef && layerRef.current
          if (layer) {
            if (plain) {
              layer.scrollTop = node.scrollTop
              layer.scrollLeft = node.scrollLeft
            } else {
              // Leaving the plain view leaves a scroll offset behind; a transformed
              // canvas on top of it would be pushed twice.
              if (layer.scrollTop) layer.scrollTop = 0
              if (layer.scrollLeft) layer.scrollLeft = 0
              layer.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0)'
            }
          }
          const gutter = gutterRef && gutterRef.current
          if (gutter) gutter.style.transform = 'translate3d(0,' + top + 'px,0)'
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
          markScrolling()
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
          window.clearTimeout(idle)
          if (code) code.classList.remove('is-scrolling')
        }
      }, [targetRef, lineCount, resetKey, layerRef, gutterRef, plain, degrade])
      return win
    }

    function LineGutter(props) {
      const lineCount = props.lineCount || 0
      const canvasRef = React.useRef(null)
      const win = useCodeWindow(props.targetRef, lineCount, props.resetKey, false, Boolean(props.plain), null, canvasRef)
      const digits = Math.max(3, String(Math.max(lineCount, 1)).length)
      const rows = []
      if (!props.plain && lineCount) {
        for (let index = win.start; index < win.end; index += 1) {
          rows.push(
            h('div', { key: index, className: 'dide-gutter-line', style: { top: (index - win.start) * LINE_PX + 'px' } }, String(index + 1)),
          )
        }
      }
      return h(
        'div',
        { className: 'dide-gutter', ref: props.gutterRef, style: { width: digits + 1 + 'ch' } },
        rows.length
          ? h(
              'div',
              { className: 'dide-gutter-canvas', ref: canvasRef, style: { height: (win.end - win.start) * LINE_PX + 'px' } },
              rows,
            )
          : null,
      )
    }

    // Below this many lines the coloured view scrolls fine, and hiding it would only
    // make the colours flicker.
    const DEGRADE_ABOVE_LINES = 600

    function CodeHighlight(props) {
      const doc = props.doc
      const lineCount = doc.rows.length
      const canvasRef = React.useRef(null)
      const plain = doc.plainMode
      const win = useCodeWindow(
        props.targetRef,
        lineCount,
        props.resetKey,
        true,
        plain,
        plain ? props.layerRef : canvasRef,
        null,
        !plain && lineCount >= DEGRADE_ABOVE_LINES,
      )
      React.useEffect(() => {
        scheduleIdleProbe()
      }, [])
      // A coloured 7000-line file scrolls slower than a plain one. Rather than
      // swapping the DOM (which flashed), the paint layer is simply hidden while the
      // wheel is moving and the textarea's own text - already sitting under it, in
      // the same font at the same offsets - is revealed. Nothing moves, nothing
      // re-renders: one class on, one class off.
      if (plain) {
        return h('pre', { className: 'dide-hl dide-hl-plain', ref: props.layerRef, 'aria-hidden': 'true' }, doc.text)
      }
      const rows = []
      for (let index = win.start; index < win.end; index += 1) {
        rows.push(
          h(
            'div',
            {
              key: index,
              className: 'dide-hl-line',
              style: { top: (index - win.start) * LINE_PX + 'px' },
            },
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
            ref: canvasRef,
            style: {
              height: (win.end - win.start) * LINE_PX + 'px',
              width: Math.max(1, doc.longest || 1) + 'ch',
            },
          },
          React.Profiler
            ? h(React.Profiler, { id: 'dide-code-layer', onRender: (id, phase, actual) => noteScrollRender(actual) }, rows)
            : rows,
        ),
      )
    }
