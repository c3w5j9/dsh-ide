// @section 21b-codelayers
// @needs API, React, chatMutationCount, h
    /* --------------------------------------------------------- code layers */

    // The editor paints text in a layer under a transparent textarea, one element per
    // line. A 20k-line file therefore mounted ~20k nodes (twice, with the gutter)
    // before anything was visible. Only the lines inside the viewport are mounted
    // now, each positioned at its own offset, so the painted text still sits exactly
    // under the caret - the textarea keeps its full height and stays the scroller.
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
    // scrollTop on two layers immediately before asking for them. The box only
    // changes when the document or the viewport does, so it is cached briefly.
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
    const scrollBurst = { frames: 0, started: 0, last: 0, worst: 0, work: 0, render: 0, lines: 0, timer: 0, chat: 0 }

    // Long tasks are main-thread JS blocks (ours, the app's, or GC). If a stall in
    // the frame gaps has no long task behind it, it is rendering/paint, not script.
    // The start time is kept so a task can be matched against our own DOM updates.
    const longTaskLog = []
    if (typeof PerformanceObserver === 'function') {
      try {
        const watcher = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const startAt = (entry.startTime || nowMs() - entry.duration) 
            longTaskLog.push({ ms: Math.round(entry.duration), startAt: startAt, at: Math.round(nowMs()) })
            if (longTaskLog.length > 30) longTaskLog.shift()
          }
        })
        watcher.observe({ entryTypes: ['longtask'] })
      } catch {
        /* entry type unsupported: the field stays empty */
      }
    }

    // When a window step lands, remember when: a long task starting right after one
    // is ours to fix, a task starting at an unrelated moment is not. Cleared at the
    // start of every burst so old steps cannot be paired with new tasks.
    const windowUpdates = []

    // Long animation frames split a stall into script / style+layout / render and
    // name the scripts involved, which a plain longtask entry cannot do.
    const loafLog = []
    if (typeof PerformanceObserver === 'function') {
      try {
        const loaf = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const end = entry.startTime + entry.duration
            const render = entry.renderStart ? Math.round(end - entry.renderStart) : 0
            const styleLayout = entry.styleAndLayoutStart ? Math.round(end - entry.styleAndLayoutStart) : 0
            let scriptMs = 0
            const names = []
            for (const script of entry.scripts || []) {
              scriptMs += script.duration || 0
              const label = script.sourceFunctionName || script.invoker || '?'
              if (names.length < 3) names.push(label + ':' + Math.round(script.duration || 0))
            }
            loafLog.push({
              d: Math.round(entry.duration),
              render: render,
              styleLayout: styleLayout,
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
      // How far each long task started from our nearest window step: values under a
      // few ms mean the step caused it, larger values mean it came from elsewhere.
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
              longTaskAtMs: tasks.slice(0, 10).map((task) => Math.max(0, Math.round(task.at - burstStart))).join(','),
              // -1 means the burst recorded no window step at all.
              taskToWindowMs: offsets.join(','),
              windowSteps: windowUpdates.length,
              chatMutations: chatMutationCount - scrollBurst.chat,
              plain: Boolean(scrollBurst.plain),
              // duration:render/styleLayout/script[names] for the worst frames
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

    function noteScrollFrame(workMs, lineCount, plain) {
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

    // Follows the textarea's scroll box. Coalesced into one update per animation
    // frame, so a fast wheel costs one window change per frame, not one per event.
    function useLineWindow(targetRef, lineCount, resetKey, probe, plain) {
      // A default window for the first paint: the effect below refines it against
      // the real viewport, but starting empty would flash an unlit editor.
      const [win, setWin] = React.useState(() => lineWindowFor(0, 800, lineCount))
      const lastRef = React.useRef({ start: -1, end: -1 })
      React.useEffect(() => {
        const node = targetRef.current
        if (!node) return undefined
        let frame = 0
        const apply = () => {
          frame = 0
          const started = probe ? nowMs() : 0
          const box = scrollBox(node)
          const next = lineWindowFor(node.scrollTop, box.clientHeight, lineCount)
          if (probe) noteScrollFrame(nowMs() - started, lineCount, plain)
          if (next.start === lastRef.current.start && next.end === lastRef.current.end) return
          lastRef.current = next
          if (probe) noteWindowUpdate()
          setWin(next)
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
            h(
              'div',
              { key: index, className: 'dide-gutter-line', style: { transform: 'translateY(' + index * LINE_PX + 'px)' } },
              String(index + 1),
            ),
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
      const win = useLineWindow(props.targetRef, lineCount, props.resetKey, true, doc.plainMode)
      if (doc.plainMode) {
        return h('pre', { className: 'dide-hl dide-hl-plain', ref: props.layerRef, 'aria-hidden': 'true' }, doc.text)
      }
      const rows = []
      for (let index = win.start; index < win.end; index += 1) {
        rows.push(
          h(
            'div',
            { key: index, className: 'dide-hl-line', style: { transform: 'translateY(' + index * LINE_PX + 'px)' } },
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
          // A Profiler adds no DOM; it is how the layer's real render cost gets into
          // the jank summary (windowWorstMs only covers the window calculation).
          React.Profiler
            ? h(
                React.Profiler,
                { id: 'dide-code-layer', onRender: (id, phase, actual) => noteScrollRender(actual) },
                rows,
              )
            : rows,
        ),
      )
    }
