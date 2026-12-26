// @section 21-editorpane
// @needs EDITOR_CACHE_MARGIN, EDITOR_LINE_H, EDITOR_PREFETCH_AHEAD, EDITOR_PREFETCH_BACK, EDITOR_SCROLL_QUIET_MS, EDITOR_WINDOW_HYST, EDITOR_WINDOW_INITIAL, EDITOR_WINDOW_OVERSCAN, MINIMAP_FONT, PAIRS, READER_ROW_H, React, currentTheme, editRequestStore, editorScroll, editorStore, findStore, gotoStore, h, revealStore, scrollBoxCache, tabDragPath, uiStore
    function EditorPane() {
      const state = useStore(editorStore)
      // No uiStore subscription here on purpose: messages and the busy flag change
      // on every save/open, and re-rendering the whole editor for a status line was
      // pure waste.
      const find = useStore(findStore)
      const goto = useStore(gotoStore)
      const reveal = useStore(revealStore)
      const editRequest = useStore(editRequestStore)
      const tab = state.tabs.find((item) => item.path === state.active) || null
      // Reading is the default surface: it is one native scroller with only
      // the visible rows mounted, so the compositor keeps scrolling while the
      // main thread is busy (chat streaming, minimap, typing elsewhere).
      // Clicking the text switches this tab to the textarea editing surface.
      const [editPath, setEditPath] = React.useState(null)
      // Short-lived line band shown where a go-to-definition / reveal landed.
      const [flash, setFlash] = React.useState(null)
      const [, bumpLanguageModel] = React.useReducer((x) => x + 1, 0)
      const pendingCaretRef = React.useRef(null)
      const pendingInputRef = React.useRef(null)
      const suppressFocusRef = React.useRef(false)
      const readerClickSeqRef = React.useRef(0)
      const readerPressRef = React.useRef(null)
      const textareaRef = React.useRef(null)
      const readerRef = React.useRef(null)
      const readerContentRef = React.useRef(null)
      const previewRef = React.useRef(null)
      const markdownRef = React.useRef(null)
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
      const prefetchRef = React.useRef({ epoch: 0, idle: 0, timeout: 0, active: false })
      const scrollPulseRef = React.useRef(0)
      const scrollTopRef = React.useRef(-1)
      const scrollDirRef = React.useRef(1)
      // Imperative window state for the two paint layers. Keeping this out of
      // React state lets a scroll/jump event replace the visible rows in the same
      // frame, with no blank band waiting for a commit.
      const layerWindowRef = React.useRef({
        key: '', first: 0, last: 0, top: -1, left: -1, count: -1, doc: null, matchRows: undefined, model: null,
      })
      const lineNodeCache = React.useRef(null)
      if (!lineNodeCache.current) lineNodeCache.current = { key: '', nodes: [] }
      const gutterNodeCache = React.useRef(null)
      if (!gutterNodeCache.current) gutterNodeCache.current = { key: '', nodes: [] }
      // Native reading surface state. Kept out of React state so scrolling only
      // touches the scroller's own padding/rows and the gutter transform.
      const readerStateRef = React.useRef({
        node: null, path: '', doc: null, model: null, plain: null,
        first: 0, last: 0, top: -1, left: -1,
        gutterTop: NaN, gutterFirst: -1, pending: false, raf: 0,
      })
      const readerGutterCacheRef = React.useRef(new Map())
      const readerPaintRef = React.useRef(null)
      const appliedEditRequestRef = React.useRef(0)
      // Whole-document tokenisation is deferred until after the first paint and
      // only runs when the main thread is idle (and not during a scroll
      // gesture). Row rendering falls back to the line-local tokenizer meanwhile.
      const modelCacheRef = React.useRef(new WeakMap())
      // Exactly one scroll surface is mounted at a time: the reader in reading
      // mode, the visible textarea in editing mode. The gutter-only helpers and
      // the minimap need whichever one is live.
      const activeScrollNode = () => readerRef.current || textareaRef.current
      const leaveEditing = () => {
        const path = tab ? tab.path : ''
        if (!editPath || editPath !== path) return
        setEditPath((current) => (current === path ? null : current))
      }

      // Opening or switching to another tab always lands on the reading
      // surface; the per-tab edit session does not leak across tabs.
      React.useEffect(() => {
        if (editPath !== null && editPath !== state.active) setEditPath(null)
        setFlash(null)
      }, [state.active, editPath])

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
              const node = activeScrollNode()
              if (node) drawMinimap(node)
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
        // DPR belongs in the key: moving the window to a monitor with a different
        // scale resets the visible canvas backing store; without it the old
        // painted-key check returns early and leaves the strip blank.
        const key =
          width + 'x' + height + '@' + dpr + '|' + String(tab.path || '') + '|' + docId(doc) + '|' + dark + '|' + sx.toFixed(2)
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
      const syncMinimap = (node, force) => {
        if (!node) return
        // The glyph layer is static while scrolling; only the hover/drag
        // viewport box moves. Without those gestures there is nothing to draw,
        // so scrolling avoids scheduling a canvas callback every frame.
        if (!force && !minimapHoverRef.current && !minimapDragRef.current) return
        if (minimapFrame) return
        minimapFrame = window.requestAnimationFrame(() => {
          minimapFrame = 0
          drawMinimap(node)
        })
      }

      const jumpMinimap = (event) => {
        const canvas = minimapRef.current
        const node = activeScrollNode()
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
          const node = activeScrollNode()
          if (node) drawMinimap(node)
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
          const node = activeScrollNode()
          if (node) drawMinimap(node)
        }, 280)
        return () => window.clearTimeout(handle)
      }, [tab ? tab.text : ''])

      // The canvas is sized from its CSS box; after a window resize it keeps the old
      // pixel size until the next scroll, so the map looks stretched.
      React.useEffect(() => {
        if (!tab || tab.mode !== 'edit') return undefined
        const onResize = () => {
          minimapSizeRef.current = null
          const node = activeScrollNode()
          if (node) {
            // The viewport box may be drawn before ResizeObserver fires; drop the
            // stale box here too so the hover box uses the new pane height.
            scrollBoxCache.delete(node)
            syncMinimap(node, true)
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

      // Everything derived from the file text is computed once per text change, and
      // cached per file: switching back to an unedited tab reuses its split. The
      // plain toggle is part of the key - without it the memo returned the old
      // document and the switch did nothing.
      const doc = React.useMemo(() => buildDocument(tab), [tab ? tab.text : '', tab ? tab.path : ''])
      const lines = doc.rows
      const plainMode = doc.plainMode
      const lineCount = doc.lineCount
      const language = languageOfPath(tab ? tab.path : '')
      // Whole-document lexical state gives correct block-comment / multi-line
      // string colours, but it costs tens of milliseconds on a medium JS file.
      // Building it during render froze opening AND every keystroke. Visible
      // rows are highlighted immediately with the line-local tokenizer; the
      // whole-document model is then built once the main thread is idle and no
      // scroll gesture is active, and the visible rows are patched in place.
      // F12 still builds the semantic model synchronously on demand.
      // Markdown and delimited-table previews do not use the language model at
      // all; do not spend an idle task tokenising them.
      const previewNeedsNoModel = Boolean(tab && tab.mode === 'preview' && (tab.kind === 'markdown' || isTableText(tab)))
      const inputActive = Boolean(tab && editPath === tab.path)
      const modelEligible = Boolean(!previewNeedsNoModel && doc.text && !plainMode && doc.text.length <= 300000)
      // Per-document WeakMap instead of a single slot: switching back to a tab
      // whose model was already built reuses it immediately (no colour flash and
      // no second idle task), while old documents stay collectable.
      const cachedModel = modelCacheRef.current.get(doc)
      const languageModel = cachedModel && cachedModel.language === language ? cachedModel.model : null
      React.useEffect(() => {
        if (!modelEligible || languageModel) return undefined
        let cancelled = false
        let idle = 0
        let timer = 0
        let delay = 0
        const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now())
        const run = () => {
          idle = 0
          timer = 0
          if (cancelled) return
          const quietFor = nowMs() - scrollPulseRef.current
          if (quietFor < EDITOR_SCROLL_QUIET_MS) {
            timer = window.setTimeout(run, Math.max(16, EDITOR_SCROLL_QUIET_MS - quietFor))
            return
          }
          // Tokenisation happens off the main thread; a synchronous fallback
          // only runs when the worker asset is unavailable.
          requestHighlightModel(doc.text, language)
            .catch(() => {
              if (cancelled) return null
              return highlightModelFor(doc.text, language)
            })
            .then((model) => {
              if (cancelled || !model) return
              modelCacheRef.current.set(doc, { language: language, model: model })
              bumpLanguageModel()
            })
            .catch(() => {
              /* keep line-local highlighting if even the fallback failed */
            })
        }
        const schedule = () => {
          if (cancelled) return
          if (typeof window.requestIdleCallback === 'function') {
            idle = window.requestIdleCallback(run, { timeout: 1400 })
          } else {
            timer = window.setTimeout(run, 60)
          }
        }
        // Wait for a typing pause first. requestIdleCallback alone fires in
        // the first short gap between keystrokes, which would rebuild the whole
        // model (tens of ms) mid-typing and bring the original hitch back.
        // Wait longer while the textarea owns focus: typing pauses of a few
        // hundred ms otherwise queue whole-file worker builds for text that is
        // already stale by the time the worker picks the job up.
        delay = window.setTimeout(schedule, inputActive ? 700 : 260)
        return () => {
          cancelled = true
          if (delay) window.clearTimeout(delay)
          if (idle && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle)
          if (timer) window.clearTimeout(timer)
        }
      }, [modelEligible, languageModel, doc, language, inputActive])
      // Surface selection. Reading is the default (native scrolling, one
      // mounted band); clicking into the text or asking for find / reveal /
      // an exact selection enters the textarea editing surface for this tab.
      const textMode = Boolean(tab && isTextTab(tab) && tab.mode === 'edit')
      const editing = textMode && editPath === (tab ? tab.path : '')
      const reading = textMode && !editing
      const winKey = (tab ? tab.path : '') + '|' + (tab ? tab.mode : '')
      // Read from event handlers that may have been created by an earlier
      // render. Hiding the textarea (display:none) resets its scrollTop and can
      // emit a late scroll event; that must never overwrite the remembered
      // reading position with 0.
      const editingRef = React.useRef(false)
      editingRef.current = editing
      const refocusEditor = () => {
        const node = editing ? textareaRef.current : readerRef.current
        if (!node || typeof node.focus !== 'function') return
        try {
          node.focus({ preventScroll: true })
        } catch {
          node.focus()
        }
      }
      // Ctrl/Cmd+Click or F12. The caret is already at the clicked offset when
      // this runs, so the same lookup serves mouse and keyboard paths. A jump
      // reuses the existing line:col reveal machinery, which also scrolls the
      // target row to the middle of the viewport and updates the caret/status.
      // Resolve a local ES/TS/Python import to a declaration in another file of
      // the workspace. It runs only after a jump was requested and the local
      // file had no declaration (or only the import binding itself). Bare
      // package names are never read; only relative/workspace modules apply.
      const resolveImportedDefinition = async (current, token, isCancelled) => {
        const langId = languageOfPath(current.path)
        if (langId !== 'js' && langId !== 'ts' && langId !== 'python') return null
        const localName = token.name || token.text
        const bindings = hlImportBindings(current.text, langId)
        let binding = bindings.get(localName)
        let namespaceProperty = false
        // `ns.member`: the clicked token is the property, while the import
        // binding belongs to the namespace identifier before the dot.
        if (!binding && token.kind === 'property') {
          const before = current.text.slice(Math.max(0, token.start - 96), token.start)
          const ns = /([A-Za-z_$][\w$]*)\s*\.\s*$/.exec(before)
          const candidate = ns ? bindings.get(ns[1]) : null
          if (candidate && candidate.imported === '*') {
            binding = candidate
            namespaceProperty = true
          }
        }
        if (!binding) return null
        const defaultImport = binding.imported === 'default'
        const wanted = binding.imported === '*' ? localName : binding.imported
        const candidates = hlImportCandidateFiles(current.path, binding.source, langId, uiStore.get().root || '', binding.imported)
        const prefer = token.cls === 'type' ? 'type' : token.kind === 'function' || token.cls === 'fn' ? 'function' : null
        for (const candidate of candidates) {
          if (isCancelled && isCancelled()) return null
          if (candidate === current.path) continue
          let data
          try {
            data = await get('file', { path: candidate })
          } catch {
            continue
          }
          if (isCancelled && isCancelled()) return null
          if (!data || data.binary || typeof data.text !== 'string') continue
          const targetLang = languageOfPath(candidate)
          let targetModel
          try {
            targetModel = await requestHighlightModel(data.text, targetLang)
          } catch {
            targetModel = highlightModelFor(data.text, targetLang)
          }
          if (isCancelled && isCancelled()) return null
          const found =
            defaultImport && (langId === 'js' || langId === 'ts')
              ? hlDefaultExportDefinition(data.text, targetModel, prefer) || hlDefaultExportDefinition(data.text, targetModel, null)
              : hlDefinitionNamed(targetModel, wanted, prefer) || hlDefinitionNamed(targetModel, wanted, null)
          if (found) return { ...found, path: candidate }
          // Clicking a namespace/import binding itself can land on the module's
          // first declaration even when its name differs from the local alias.
          if (!namespaceProperty && binding.imported === '*' && langId === 'js') {
            return { name: localName, kind: 'module', line: 1, col: 1, offset: 0, path: candidate }
          }
          // `from . import helpers` may name a module rather than a symbol.
          if (langId === 'python' && binding.imported !== '*') {
            const base = nameOf(candidate).replace(/\.[^.]+$/, '')
            if (base === wanted || base === '__init__' && binding.source.endsWith('.' + wanted)) {
              return { name: wanted, kind: 'module', line: 1, col: 1, offset: 0, path: candidate }
            }
          }
        }
        return null
      }

      // Go to definition. Called by Ctrl/Cmd+Click and F12 (edit surface by
      // default) and by a plain click on a function/variable in the reading
      // surface (`surface: 'read'`, `quiet`, `allowSelf: false`).
      //   - `surface: 'read'` keeps the native reading surface, scrolls the
      //     target line to the middle and selects the identifier there.
      //   - `quiet` suppresses the "no definition" status message so a plain
      //     click on a non-symbol falls through to normal caret editing.
      //   - `allowSelf: false` treats a click on the declaration itself as
      //     "edit here", not as a jump to the same spot.
      // Every successful jump selects the definition identifier (col..endCol)
      // and flashes its line, so the landing site is visibly highlighted.
      const jumpToDefinitionAt = async (offset, options) => {
        const opts = options || {}
        const surface = opts.surface === 'read' ? 'read' : 'edit'
        const quiet = Boolean(opts.quiet)
        const allowSelf = opts.allowSelf !== false
        const cancelled = () => Boolean(opts.isCancelled && opts.isCancelled())
        if (!tab || !isTextTab(tab)) return false
        if (cancelled()) return false
        const current = tab
        let model = languageModel
        if (!model) {
          try {
            model = await requestHighlightModel(current.text, language)
          } catch {
            model = highlightModelFor(current.text, language)
          }
          if (cancelled()) return false
          const liveNow = editorStore.get().tabs.find((item) => item.path === current.path)
          if (!liveNow || liveNow.text !== current.text || editorStore.get().active !== current.path) return false
          // The click/keystroke that built the model on demand can reuse it on
          // the following render without another idle build or a colour flash.
          modelCacheRef.current.set(doc, { language: language, model: model })
        }
        const at = Math.max(0, Math.min(Number(offset) || 0, current.text.length))
        const token = hlTokenAt(model, at)
        let target = findDefinitionAt(model, at)
        // A plain click on the declaration itself is an edit gesture, not a
        // jump to the same character.
        const sameToken =
          target &&
          target.token &&
          token &&
          (target.token === token || (target.token.start === token.start && target.token.end === token.end))
        if (!allowSelf && token && sameToken) return false
        // Imported Python names are marked as import bindings. JS/TS imported
        // names have no local definition at all. Both prefer the real module
        // declaration when one exists, then fall back to the import line.
        if (token && token.cls && token.cls !== 'kw' && (!target || target.kind === 'import')) {
          try {
            const external = await resolveImportedDefinition(current, token, cancelled)
            if (cancelled()) return false
            if (external) {
              await openFile(external.path)
              if (opts.isCancelledAfterOpen && opts.isCancelledAfterOpen()) return false
              const nameLength = Math.max(1, String(external.name || token.name || token.text || '').length)
              if (requestLineReveal(external.path, external.line, external.col, external.col + nameLength, surface)) {
                setMessage(t('msg.foundDefinition', { name: external.name, line: external.line }))
                return true
              }
            }
          } catch {
            /* an unavailable optional module target must not break local navigation */
          }
        }
        if (!target) {
          if (!quiet) {
            const name = token && token.cls && token.cls !== 'kw' ? token.name || token.text : ''
            setMessage(name ? t('msg.noDefinition', { name: name }) : t('msg.noDefinitionHere'))
          }
          return false
        }
        // An unresolved import binding (bare package, missing module): a plain
        // click should edit the import line rather than jump onto itself.
        if (!allowSelf && target.kind === 'import') return false
        const nameLength =
          target.token && Number.isFinite(target.token.end)
            ? Math.max(1, target.token.end - target.token.start)
            : Math.max(1, String(target.name || '').length)
        requestLineReveal(current.path, target.line, target.col, target.col + nameLength, surface)
        setMessage(t('msg.foundDefinition', { name: target.name, line: target.line }))
        return true
      }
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
        if (!editing) {
          // Find is used from the reading surface too. Entering the editing
          // surface for the hit must not steal focus from the find box.
          suppressFocusRef.current = true
          if (editPath !== tab.path) setEditPath(tab.path)
          return
        }
        const node = textareaRef.current
        if (!node) return
        const hit = matches[current]
        if (!hit) return
        node.setSelectionRange(hit.start, hit.end)
        // Every document now carries its line starts, including plainMode.
        const lineIndex = lineIndexAt(doc.starts, hit.start)
        const target = Math.max(0, lineIndex * 20 - Math.round(node.clientHeight / 2))
        node.scrollTop = target
        syncScrollLayers(node)
      }, [current, find.query, find.caseSensitive, tab && tab.path, tab && tab.mode, matches.length, find.tick, editing])

      // Reveal on the editing surface: select the requested range (symbol when
      // endCol is set, caret otherwise) once the target tab's textarea mounts.
      // Ctrl+G, terminal links, search hits and F12/Ctrl+Click land here.
      React.useEffect(() => {
        if (!reveal || !reveal.path || reveal.surface === 'read') return
        if (!tab || tab.path !== reveal.path || tab.mode !== 'edit') return
        if (!editing) {
          suppressFocusRef.current = false
          if (editPath !== tab.path) setEditPath(tab.path)
          return
        }
        const node = textareaRef.current
        if (!node) return
        const docNow = buildDocument(tab)
        const line = Math.min(Math.max(1, Math.floor(Number(reveal.line) || 1)), Math.max(1, docNow.lineCount))
        const offset = lineColumnToOffset(tab.text, line, reveal.col)
        const endOffset = reveal.endCol
          ? Math.max(offset, lineColumnToOffset(tab.text, line, reveal.endCol))
          : offset
        node.focus()
        try {
          node.setSelectionRange(offset, endOffset)
        } catch {
          /* some inputs refuse a selection */
        }
        const target = Math.max(0, (line - 1) * EDITOR_LINE_H - Math.round(node.clientHeight / 2 - EDITOR_LINE_H / 2))
        node.scrollTop = target
        syncScrollLayers(node)
        updateCaret(node, tab)
        setFlash({
          key: reveal.nonce,
          path: tab.path,
          top: 8 + (line - 1) * EDITOR_LINE_H - node.scrollTop,
        })
        revealStore.set({ path: null })
      }, [reveal.nonce, reveal.path, reveal.surface, tab && tab.path, tab && tab.mode, tab && tab.text, editing])

      // A content-search hit asks for an exact selection. Enter the editing
      // surface, then select and centre the range once the textarea is visible
      // (a display:none textarea cannot own a selection or scroll position).
      React.useEffect(() => {
        if (!editRequest || !editRequest.path) return
        if (!tab || tab.path !== editRequest.path || tab.mode !== 'edit') return
        if (!editing) {
          pendingCaretRef.current = {
            path: tab.path,
            start: Number(editRequest.start) || 0,
            end: Number.isFinite(Number(editRequest.end)) ? Number(editRequest.end) : Number(editRequest.start) || 0,
          }
          suppressFocusRef.current = false
          if (editPath !== tab.path) setEditPath(tab.path)
          return
        }
        if (appliedEditRequestRef.current === editRequest.nonce) return
        const node = textareaRef.current
        if (!node) return
        appliedEditRequestRef.current = editRequest.nonce
        const max = tab.text.length
        const start = Math.max(0, Math.min(max, Number(editRequest.start) || 0))
        const end = Math.max(start, Math.min(max, Number(editRequest.end) || start))
        try {
          node.focus({ preventScroll: true })
        } catch {
          node.focus()
        }
        try {
          node.setSelectionRange(start, end)
        } catch {
          /* some inputs refuse a selection */
        }
        const line = lineIndexAt(doc.starts, start)
        const target = Math.max(0, line * EDITOR_LINE_H - Math.round(node.clientHeight / 2 - EDITOR_LINE_H / 2))
        node.scrollTop = target
        node.scrollLeft = 0
        syncScrollLayers(node)
        updateCaret(node, tab)
        editRequestStore.set({ path: null })
      }, [editRequest.nonce, editRequest.path, editRequest.start, editRequest.end, tab && tab.path, tab && tab.mode, editing])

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
      // materialised, on demand from the line-start table when preview is shown.
      const PREVIEW_LINES = 4000
      // Only the plain-code preview stops at PREVIEW_LINES: markdown renders the
      // whole text and the CSV grid virtualises itself, so the note would lie.
      const plainPreview =
        Boolean(tab) &&
        isTextTab(tab) &&
        tab.kind !== 'markdown' &&
        tab.kind !== 'html' &&
        !isTableText(tab) &&
        tab.mode === 'preview'
      const previewRows = React.useMemo(() => {
        if (!plainPreview) return []
        return previewRowsFor(doc, plainMode, lines, PREVIEW_LINES)
      }, [plainPreview, plainMode, doc, lines])
      const previewClipped = doc.lineCount > PREVIEW_LINES
      useRememberedScroll(previewRef, plainPreview ? tab.path : '', 'preview')
      useRememberedScroll(
        markdownRef,
        tab && tab.kind === 'markdown' && tab.mode === 'preview' ? tab.path : '',
        'markdown',
      )

      // Rendered lines are cached by their own text. Typing edits one line, so
      // every other line hands back the same element array as last render and
      // React can skip reconciling those subtrees.
      const highlightCache = React.useRef(null)
      if (!highlightCache.current) highlightCache.current = new Map()
      const modelLineHtml = (index) =>
        languageModel && languageModel.lineHtml ? languageModel.lineHtml[index] : undefined
      const modelLineParts = (index) =>
        languageModel && languageModel.lines ? languageModel.lines[index] : undefined
      const highlighted = (text, index) => {
        const cache = highlightCache.current
        if (cache.model !== languageModel) {
          cache.clear()
          cache.model = languageModel
        }
        // Whole-document tokens depend on the line, not only its text: the same
        // `}` is code in one place and part of a template literal in another.
        const key = index === undefined ? 'slice\u0000' + text : index + '\u0000' + text
        const cached = cache.get(key)
        if (cached) return cached
        const directHtml = index === undefined ? undefined : modelLineHtml(index)
        const built =
          typeof directHtml === 'string'
            ? h('span', { dangerouslySetInnerHTML: { __html: directHtml } })
            : highlightLine(text, language, index === undefined ? undefined : modelLineParts(index))
        if (cache.size > 30000) cache.clear()
        cache.set(key, built)
        return built
      }

      const renderLine = (text, index) => {
        const hits = matchRows ? matchRows.get(index) : null
        if (!hits || !hits.length) return highlighted(text, index)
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

      // Visible-row window for the textarea editing surface.
      const totalWindowLines = editing && !plainMode ? Math.min(lineCount, 20000) : 0
      const gutterDigits = String(Math.max(1, lineCount)).length
      const lastLineCountRef = React.useRef(-1)

      const appendHighlight = (parent, value, prepared) => {
        for (const part of highlightParts(value, language, prepared)) {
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
          // One innerHTML parse per row (cached on the tokenised parts) replaces
          // dozens of createElement/appendChild calls on this hot path.
          const directHtml = modelLineHtml(index)
          if (typeof directHtml === 'string') {
            row.innerHTML = directHtml
          } else {
            const prepared = modelLineParts(index)
            row.innerHTML = hlRowHtml(prepared !== undefined ? prepared : highlightParts(text, language))
          }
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

      // Row/gutter cache accessors shared by the paint path and idle prefetch.
      // One entry describes exactly what was built, so reuse is a three-field
      // comparison instead of duplicated checks in every loop.
      const ensureHighlightRow = (rowNodes, index) => {
        const text = lines[index]
        const hits = matchRows ? matchRows.get(index) || null : null
        const parts = modelLineParts(index)
        const html = modelLineHtml(index)
        const prev = rowNodes[index]
        if (prev && prev.text === text && prev.hits === hits && prev.parts === parts && prev.html === html) return prev
        const entry = { text: text, hits: hits, parts: parts, html: html, node: buildHighlightRow(index, text, hits) }
        rowNodes[index] = entry
        return entry
      }

      const ensureGutterNode = (gutterNodes, index) => {
        let node = gutterNodes[index]
        if (!node) {
          node = document.createElement('div')
          node.className = 'dide-gutter-line'
          node.textContent = String(index + 1)
          gutterNodes[index] = node
        }
        return node
      }

      const pruneRowCache = (rowNodes, gutterNodes, first, last) => {
        const low = first - EDITOR_CACHE_MARGIN
        const high = last + EDITOR_CACHE_MARGIN
        for (let index = 0; index < rowNodes.length; index += 1) {
          if (rowNodes[index] && (index < low || index > high)) rowNodes[index] = null
        }
        for (let index = 0; index < gutterNodes.length; index += 1) {
          if (gutterNodes[index] && (index < low || index > high)) gutterNodes[index] = null
        }
      }

      const cancelRowPrefetch = () => {
        const state = prefetchRef.current
        state.epoch += 1
        if (state.idle && typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(state.idle)
        }
        if (state.timeout) window.clearTimeout(state.timeout)
        state.idle = 0
        state.timeout = 0
        state.active = false
      }

      // Build row DOM outside the viewport in small idle slices. Scrolling into
      // the prefetched band then only moves existing nodes into the window, so a
      // wheel event never has to create hundreds of coloured spans on the spot.
      const scheduleRowPrefetch = (rowNodes, gutterNodes, first, last, total) => {
        cancelRowPrefetch()
        const state0 = prefetchRef.current
        const epoch = state0.epoch
        state0.active = true
        const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now())
        const direction = scrollDirRef.current < 0 ? -1 : 1
        // Work in the direction of travel first: that is the band the next
        // wheel events will expose. The trailing band is smaller and is mostly
        // useful when the user reverses direction.
        const after = { dir: 1, cursor: last, end: Math.min(total, last + (direction > 0 ? EDITOR_PREFETCH_AHEAD : EDITOR_PREFETCH_BACK)) }
        const before = { dir: -1, cursor: first - 1, end: Math.max(0, first - (direction < 0 ? EDITOR_PREFETCH_AHEAD : EDITOR_PREFETCH_BACK)) }
        state0.dir = direction
        state0.afterEnd = after.end
        state0.beforeStart = before.end
        const phases = direction < 0 ? [before, after] : [after, before]
        let phaseIndex = 0
        const phaseHasWork = (phase) => (phase.dir > 0 ? phase.cursor < phase.end : phase.cursor >= phase.end)
        const nextIndex = () => {
          while (phaseIndex < phases.length) {
            const phase = phases[phaseIndex]
            if (phase.dir > 0) {
              if (phase.cursor < phase.end) return phase.cursor++
            } else if (phase.cursor >= phase.end) {
              return phase.cursor--
            }
            phaseIndex += 1
          }
          return -1
        }
        const ensure = (index) => {
          if (index < 0 || index >= total || index >= lines.length) return
          ensureHighlightRow(rowNodes, index)
          ensureGutterNode(gutterNodes, index)
        }
        const queue = () => {
          const state = prefetchRef.current
          if (state.epoch !== epoch) return
          const sinceScroll = now() - scrollPulseRef.current
          if (sinceScroll < EDITOR_SCROLL_QUIET_MS) {
            // During a gesture rows are recycled per frame in tiny deltas, so
            // background DOM building would only steal frame budget. Wait for
            // the scroll to go quiet; already built nodes stay in the cache.
            state.timeout = window.setTimeout(() => {
              if (state.epoch !== epoch) return
              state.timeout = 0
              queue()
            }, Math.max(16, EDITOR_SCROLL_QUIET_MS - sinceScroll))
            return
          }
          if (typeof window.requestIdleCallback === 'function') {
            state.idle = window.requestIdleCallback(step, { timeout: 180 })
          } else {
            state.timeout = window.setTimeout(() => step(null), 16)
          }
        }
        const step = (deadline) => {
          const state = prefetchRef.current
          if (state.epoch !== epoch) return
          state.idle = 0
          state.timeout = 0
          if (now() - scrollPulseRef.current < EDITOR_SCROLL_QUIET_MS) {
            queue()
            return
          }
          const started = now()
          const budget = 6
          let built = 0
          while (true) {
            const remaining = deadline && typeof deadline.timeRemaining === 'function' ? deadline.timeRemaining() : budget
            // Always make progress, even if an idle callback has no allowance.
            if (built > 0 && (remaining <= 0.8 || now() - started >= budget)) break
            if (built === 0 && now() - started >= budget * 4) break
            const index = nextIndex()
            if (index < 0) break
            ensure(index)
            built += 1
          }
          if (phaseIndex < phases.length && phaseHasWork(phases[phaseIndex])) queue()
          else state.active = false
        }
        queue()
      }

      React.useEffect(() => () => cancelRowPrefetch(), [])

      // Paint the visible window and sync both layers' offsets. `measure` drops
      // the cached box only when the document's line count or the viewport size
      // actually changed; a normal keystroke reuses the cached height and never
      // forces a synchronous layout of the whole textarea.
      const paintLayers = (node, options) => {
        if (!editing || plainMode || !node || totalWindowLines <= 0) return
        const opts = options || {}
        if (!opts.rebuild && !opts.measure) {
          scrollPulseRef.current = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()
        }
        const highlight = highlightRef.current
        const gutter = gutterRef.current
        const move = hlMoveRef.current
        if (!highlight || !gutter || !move) return
        if (opts.measure) scrollBoxCache.delete(node)
        const box = scrollBox(node)
        const height = box.clientHeight
        const top = Math.max(0, Number.isFinite(opts.top) ? opts.top : node.scrollTop)
        const left = Math.max(0, Number.isFinite(opts.left) ? opts.left : node.scrollLeft)
        const prevTop = scrollTopRef.current
        if (prevTop >= 0 && !opts.rebuild && !opts.measure && top !== prevTop) {
          scrollDirRef.current = top > prevTop ? 1 : -1
        }
        scrollTopRef.current = top
        const w = layerWindowRef.current
        const keyChanged = w.key !== winKey || w.count !== totalWindowLines
        const documentChanged = w.doc !== doc || w.matchRows !== matchRows || w.model !== languageModel
        let first = 0
        let last = 0
        if (height > 0) {
          const firstVisible = Math.max(0, Math.min(totalWindowLines - 1, Math.floor((top - 8) / EDITOR_LINE_H)))
          const lastVisible = Math.min(
            totalWindowLines,
            Math.max(firstVisible + 1, Math.ceil((top + height - 8) / EDITOR_LINE_H)),
          )
          // Keep the mounted band still while the visible rows stay inside its
          // hysteresis margin. Only when the reader approaches an edge does the
          // band recentre (by OVERSCAN rows on both sides). Ordinary wheel
          // steps therefore move two transforms and nothing else - no DOM
          // mutation, no innerHTML, no compositor re-raster of the layer.
          const stable =
            !opts.rebuild &&
            !opts.measure &&
            !keyChanged &&
            !documentChanged &&
            w.last > w.first &&
            (w.first === 0 || firstVisible >= w.first + EDITOR_WINDOW_HYST) &&
            (w.last === totalWindowLines || lastVisible <= w.last - EDITOR_WINDOW_HYST)
          if (stable) {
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
        const rangeChanged = first !== w.first || last !== w.last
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
          let slid = false
          let patched = false
          // A pure directional scroll keeps the same document/model. Move only
          // the rows that enter or leave the window; replacing all ~200 rows on
          // every edge crossing was the remaining source of periodic hitches.
          if (rangeChanged && !keyChanged && !documentChanged && !opts.rebuild && !opts.measure && w.last > w.first) {
            const moveOk = slideLayerWindow(
              move, w.first, w.last, first, last, totalWindowLines,
              (index) => ensureHighlightRow(rowNodes, index).node,
              document,
            )
            if (moveOk) {
              slid = slideLayerWindow(
                gutter, w.first, w.last, first, last, totalWindowLines,
                (index) => ensureGutterNode(gutterNodes, index),
                document,
              )
            }
          }
          if (slid) {
            pruneRowCache(rowNodes, gutterNodes, first, last)
            w.first = first
            w.last = last
            w.matchRows = matchRows
            // Force both offsets through the regular sync below: scrollTop on the
            // moved layers must reflect the new viewport even if the row cache
            // was warm.
            w.top = -1
          } else {
            // Any old prefetch closure belongs to a previous document/model or
            // window: stop it before the row tables it writes into can go stale.
            cancelRowPrefetch()
          const canPatch =
            !keyChanged &&
            !rangeChanged &&
            !opts.measure &&
            documentChanged &&
            move.childNodes.length > 0 &&
            gutter.childNodes.length > 0
          if (canPatch) {
            // A normal keystroke or a find-hit update changes only a few rows.
            // Replace just those row nodes and leave the rest of the DOM (and
            // both scroll containers) untouched.
            let patchOk = true
            for (let index = first; index < last; index += 1) {
              const prev = rowNodes[index]
              const oldNode = prev && prev.node
              // The windowed layer no longer carries leading/trailing gap nodes:
              // its children are exactly [first, last), so the slot is index-first.
              const slot = index - first
              const gutterNode = gutterNodes[index]
              if (!oldNode || move.childNodes[slot] !== oldNode || !gutterNode || gutterNode.parentNode !== gutter) {
                patchOk = false
                break
              }
              // ensure returns the same entry when nothing changed; only a
              // replaced entry needs a DOM swap.
              const entry = ensureHighlightRow(rowNodes, index)
              if (entry !== prev) move.replaceChild(entry.node, oldNode)
            }
            patched = patchOk
          }
          if (!patched) {
            const children = []
            for (let index = first; index < last; index += 1) {
              children.push(ensureHighlightRow(rowNodes, index).node)
            }
            move.replaceChildren(...children)

            const gutterChildren = []
            for (let index = first; index < last; index += 1) {
              gutterChildren.push(ensureGutterNode(gutterNodes, index))
            }
            gutter.replaceChildren(...gutterChildren)
            pruneRowCache(rowNodes, gutterNodes, first, last)
            w.top = -1
            w.left = -1
          }
          }
          w.key = winKey
          w.first = first
          w.last = last
          w.count = totalWindowLines
          w.doc = doc
          w.matchRows = matchRows
          w.model = languageModel
          // Sliding every few lines must not restart the prefetch cursor each
          // time. Keep an active builder until its target band is stale (user
          // reversed direction or the window outran the scheduled band); full
          // rebuilds always schedule a fresh one.
          if (slid) {
            const prefetch = prefetchRef.current
            const direction = scrollDirRef.current < 0 ? -1 : 1
            const stale = direction > 0 ? prefetch.afterEnd < last + 32 : prefetch.beforeStart > first - 32
            if (!prefetch.active || prefetch.dir !== direction || stale) {
              scheduleRowPrefetch(rowNodes, gutterNodes, first, last, totalWindowLines)
            }
          } else if (!patched) {
            scheduleRowPrefetch(rowNodes, gutterNodes, first, last, totalWindowLines)
          }
        }
        w.key = winKey
        w.count = totalWindowLines
        if (w.top !== top || w.left !== left) {
          // The DOM only contains [first,last). Position that strip inside the
          // clipped viewport with one compositor transform: no oversized
          // scrollable layer, no spacer nodes, no second scrollTop to keep in
          // sync. `first*H` is the absolute line origin baked into the strip.
          const localTop = top - first * EDITOR_LINE_H
          const moveNext = 'translate3d(' + -left + 'px,' + -localTop + 'px,0)'
          if (move.style.transform !== moveNext) move.style.transform = moveNext
          const gutterNext = 'translate3d(0px,' + -localTop + 'px,0)'
          if (gutter.style.transform !== gutterNext) gutter.style.transform = gutterNext
          w.top = top
          w.left = left
        }
      }
      paintLayersRef.current = paintLayers

      // Follow the textarea's scroll offset on the two paint layers. Each target is
      // written only when its value actually changed, and the highlight layer's
      // horizontal offset is a transform so it never needs its own scroll range.
      const syncScrollLayers = (node) => {
        if (!node || !editingRef.current) return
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
            if (highlightRef.current) highlightRef.current.scrollTop = top
            last.top = top
          }
          if (last.left !== left) {
            if (highlightRef.current) highlightRef.current.scrollLeft = left
            last.left = left
          }
        }
        if (tab && editing) rememberEditorScroll(path, top, left)
      }

      // ---- native reading surface -------------------------------------
      // Only [first,last) rows are in the DOM. Padding on the content stands in
      // for every row outside the band, so scrollHeight is always the whole
      // document and the browser owns the scroll offset. Nothing is positioned
      // by a scroll handler; a handler only notices when the band must recentre.
      const buildReaderRow = (index) => {
        const row = document.createElement('div')
        row.className = 'dide-hl-line dide-read-row'
        row.setAttribute('data-line', String(index))
        if (plainMode) {
          row.textContent = docLineText(doc, index)
        } else {
          const text = lines[index] !== undefined ? lines[index] : docLineText(doc, index)
          const directHtml = modelLineHtml(index)
          if (typeof directHtml === 'string') {
            row.innerHTML = directHtml
          } else {
            const prepared = modelLineParts(index)
            row.innerHTML = hlRowHtml(prepared !== undefined ? prepared : highlightParts(text, language))
          }
        }
        return row
      }

      const buildReaderGutter = (index) => {
        const cache = readerGutterCacheRef.current
        let node = cache.get(index)
        if (!node) {
          node = document.createElement('div')
          node.className = 'dide-gutter-line'
          node.textContent = String(index + 1)
          cache.set(index, node)
        }
        return node
      }

      const paintReader = (node, options) => {
        const scroller = node || readerRef.current
        const content = readerContentRef.current
        const gutter = gutterRef.current
        if (!reading || !scroller || !content || !gutter) return
        const st = readerStateRef.current
        const path = tab ? tab.path : ''
        const opts = options || {}
        const top = Math.max(0, Number.isFinite(opts.top) ? opts.top : scroller.scrollTop)
        const left = Math.max(0, Number.isFinite(opts.left) ? opts.left : scroller.scrollLeft)
        const total = Math.max(1, doc.lineCount)
        const fresh =
          Boolean(opts.rebuild) ||
          st.node !== scroller ||
          st.path !== path ||
          st.doc !== doc ||
          st.model !== languageModel ||
          st.plain !== plainMode ||
          st.last <= st.first
        const box = scrollBox(scroller)
        const win = readerWindowFor(top, box.clientHeight, total, fresh ? null : st)
        const first = win.first
        const last = win.last
        if (fresh || win.needsUpdate) {
          const oldFirst = st.first
          const oldLast = st.last
          const disjoint = fresh || oldLast <= oldFirst || first >= oldLast || last <= oldFirst
          if (disjoint) {
            const rowsFrag = document.createDocumentFragment()
            const gutterFrag = document.createDocumentFragment()
            for (let index = first; index < last; index += 1) {
              rowsFrag.appendChild(buildReaderRow(index))
              gutterFrag.appendChild(buildReaderGutter(index))
            }
            content.replaceChildren(rowsFrag)
            gutter.replaceChildren(gutterFrag)
          } else {
            if (first < oldFirst) {
              const rowsFrag = document.createDocumentFragment()
              const gutterFrag = document.createDocumentFragment()
              for (let index = first; index < oldFirst; index += 1) {
                rowsFrag.appendChild(buildReaderRow(index))
                gutterFrag.appendChild(buildReaderGutter(index))
              }
              content.insertBefore(rowsFrag, content.firstChild)
              gutter.insertBefore(gutterFrag, gutter.firstChild)
            }
            if (last > oldLast) {
              const rowsFrag = document.createDocumentFragment()
              const gutterFrag = document.createDocumentFragment()
              for (let index = oldLast; index < last; index += 1) {
                rowsFrag.appendChild(buildReaderRow(index))
                gutterFrag.appendChild(buildReaderGutter(index))
              }
              content.appendChild(rowsFrag)
              gutter.appendChild(gutterFrag)
            }
            let dropTop = first - oldFirst
            while (dropTop-- > 0) {
              content.removeChild(content.firstChild)
              gutter.removeChild(gutter.firstChild)
            }
            let dropBottom = oldLast - last
            while (dropBottom-- > 0) {
              content.removeChild(content.lastChild)
              gutter.removeChild(gutter.lastChild)
            }
          }
          content.style.paddingTop = 8 + first * READER_ROW_H + 'px'
          content.style.paddingBottom = 8 + Math.max(0, total - last) * READER_ROW_H + 'px'
          content.style.minWidth =
            'max(100%, calc(' + Math.max(1, Math.min(20000, Number(doc.longest) || 1)) + 'ch + 24px))'
          st.first = first
          st.last = last
          st.gutterFirst = first
          const cache = readerGutterCacheRef.current
          if (cache.size > 1200) {
            for (const key of Array.from(cache.keys())) {
              if (key < first - 256 || key > last + 256) cache.delete(key)
            }
          }
        }
        if (st.gutterTop !== top || st.gutterFirst !== st.first) {
          gutter.style.transform = 'translate3d(0px,' + (st.first * READER_ROW_H - top) + 'px,0)'
          st.gutterTop = top
          st.gutterFirst = st.first
        }
        st.node = scroller
        st.path = path
        st.doc = doc
        st.model = languageModel
        st.plain = plainMode
        st.top = top
        st.left = left
        if (path) rememberEditorScroll(path, top, left)
      }
      readerPaintRef.current = paintReader

      // Map a pointer position inside the scroller to a line/column. The DOM
      // caret hit-test keeps columns exact with tokens, tabs and long lines;
      // the geometry fallback only handles clicks in empty padding.
      const readerAt = (scroller, clientX, clientY) => {
        const total = Math.max(1, doc.lineCount)
        const rect = scroller.getBoundingClientRect()
        const y = clientY - rect.top + scroller.scrollTop - 8
        const guessed = Math.max(0, Math.min(total - 1, Math.floor(y / READER_ROW_H)))
        let range = null
        try {
          if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(clientX, clientY)
          else if (document.caretPositionFromPoint) {
            const pos = document.caretPositionFromPoint(clientX, clientY)
            if (pos) {
              range = document.createRange()
              range.setStart(pos.offsetNode, pos.offset)
              range.collapse(true)
            }
          }
        } catch {
          range = null
        }
        let line = guessed
        let col = 0
        let matchedRow = false
        const startNode = range && range.startContainer
        if (startNode) {
          const el = startNode.nodeType === 1 ? startNode : startNode.parentElement
          const rowEl = el && el.closest ? el.closest('.dide-read-row') : null
          if (rowEl && scroller.contains(rowEl)) {
            const parsed = Number(rowEl.getAttribute('data-line'))
            if (Number.isFinite(parsed) && parsed >= 0 && parsed < total) {
              line = parsed
              matchedRow = true
              try {
                const before = document.createRange()
                before.selectNodeContents(rowEl)
                before.setEnd(range.startContainer, range.startOffset)
                col = before.toString().length
              } catch {
                col = 0
              }
            }
          }
        }
        if (!matchedRow) {
          // Click landed beside the glyphs (short line / trailing empty area):
          // keep the geometry line and estimate the column from the monospace
          // cell width so the caret still lands where the pointer is.
          const rowEl = scroller.querySelector('.dide-read-row[data-line="' + line + '"]')
          if (rowEl) {
            const rect = rowEl.getBoundingClientRect()
            const probe = document.createElement('span')
            probe.textContent = 'MMMMMMMMMM'
            probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:inherit;pointer-events:none'
            scroller.appendChild(probe)
            const cell = probe.getBoundingClientRect().width / 10
            probe.remove()
            if (cell > 0) col = Math.max(0, Math.round((clientX - rect.left) / cell))
          }
        }
        const lineText = docLineText(doc, line)
        const clampedCol = Math.max(0, Math.min(lineText.length, col))
        const lineStart = doc.starts && doc.starts[line] !== undefined ? doc.starts[line] : 0
        return { line, col: clampedCol, offset: Math.max(0, Math.min(doc.text.length, lineStart + clampedCol)) }
      }

      const beginEditAt = (hit, insert) => {
        if (!tab || !isTextTab(tab) || tab.mode !== 'edit') return
        const max = tab.text.length
        const start = Math.max(0, Math.min(max, hit ? hit.offset : 0))
        pendingCaretRef.current = {
          path: tab.path,
          start,
          end: start,
          insert: typeof insert === 'string' && insert ? insert : '',
        }
        suppressFocusRef.current = false
        if (editPath !== tab.path) setEditPath(tab.path)
      }

      // Land a 'read' reveal on the native reading surface: scroll the target
      // line into the middle, reconcile the mounted band synchronously so the
      // row exists now, select the definition identifier (col..endCol) with a
      // DOM Range and flash the line band. Focus stays on the reader, so the
      // next click on another symbol keeps jumping without entering edit mode.
      const revealReaderAt = (node, request) => {
        if (!node || !tab) return
        const docNow = buildDocument(tab)
        const line = Math.min(Math.max(1, Math.floor(Number(request.line) || 1)), Math.max(1, docNow.lineCount))
        const target = Math.max(0, (line - 1) * READER_ROW_H - Math.round(node.clientHeight / 2 - READER_ROW_H / 2))
        node.scrollTop = target
        node.scrollLeft = 0
        paintReader(node, {})
        try {
          node.focus({ preventScroll: true })
        } catch {
          node.focus()
        }
        const rowIndex = line - 1
        const rowEl = node.querySelector('.dide-read-row[data-line="' + rowIndex + '"]')
        if (rowEl && request.endCol) {
          const startCol = Math.max(0, Math.floor(Number(request.col) || 1) - 1)
          const endCol = Math.max(startCol, Math.floor(Number(request.endCol) || 0) - 1)
          selectReaderText(rowEl, startCol, endCol)
        }
        setFlash({ key: request.nonce, path: tab.path, top: 8 + rowIndex * READER_ROW_H - node.scrollTop })
      }

      const onReaderScroll = (event) => {
        const node = event.currentTarget
        const st = readerStateRef.current
        if (st.node !== node) return
        const top = Math.max(0, node.scrollTop)
        const left = Math.max(0, node.scrollLeft)
        const total = Math.max(1, doc.lineCount)
        // One transform keeps the separate line-number column glued to the
        // native scroller. It is written only when the offset actually moved.
        if (st.gutterTop !== top && gutterRef.current) {
          gutterRef.current.style.transform = 'translate3d(0px,' + (st.first * READER_ROW_H - top) + 'px,0)'
          st.gutterTop = top
        }
        if (tab && st.path === tab.path) rememberEditorScroll(tab.path, top, left)
        st.top = top
        st.left = left
        scrollPulseRef.current = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()
        const box = scrollBox(node)
        const win = readerWindowFor(top, box.clientHeight, total, st)
        if (win.needsUpdate && !st.pending) {
          st.pending = true
          st.raf = window.requestAnimationFrame(() => {
            st.pending = false
            st.raf = 0
            if (readerPaintRef.current) readerPaintRef.current(null, {})
          })
        }
        syncMinimap(node)
      }

      const onReaderMouseDown = (event) => {
        if (event.button !== 0) return
        // Defer the action to mouseup so dragging can create a native text
        // selection (and copy it) instead of being swallowed on mousedown.
        readerPressRef.current = {
          x: event.clientX,
          y: event.clientY,
          jump: event.ctrlKey || event.metaKey,
        }
        if (event.ctrlKey || event.metaKey) event.preventDefault()
      }

      const onReaderMouseUp = (event) => {
        const press = readerPressRef.current
        readerPressRef.current = null
        if (!press || event.button !== 0) return
        const moved = Math.abs(event.clientX - press.x) + Math.abs(event.clientY - press.y) > 4
        const selection = typeof window.getSelection === 'function' ? window.getSelection() : null
        const hasSelection = Boolean(selection && selection.rangeCount && !selection.isCollapsed)
        // A drag or a non-empty selection is a selection gesture, not navigation.
        if (moved || (hasSelection && !press.jump)) return
        const node = event.currentTarget
        const hit = readerAt(node, event.clientX, event.clientY)
        if (press.jump) {
          event.preventDefault()
          void jumpToDefinitionAt(hit.offset)
          return
        }
        void onReaderClick(hit)
      }

      // Plain click on the reading surface:
      //   - on an identifier (function / variable / parameter / type / property)
      //     with a resolvable definition -> jump there, stay in reading mode,
      //     select the definition identifier and flash its line (VSCode-like
      //     single-click go-to-definition);
      //   - on the declaration itself, on a keyword, or on a symbol with no
      //     known definition -> fall through to editing at the clicked caret;
      //   - on whitespace / punctuation -> edit at the clicked caret.
      // Imported modules resolve asynchronously; a newer click invalidates an
      // older pending one, and the fallback never fires after the reader was
      // replaced (edit mode, tab switch, new document).
      const onReaderClick = async (hit) => {
        if (!tab || !isTextTab(tab) || tab.mode !== 'edit') return
        const seq = ++readerClickSeqRef.current
        const path = tab.path
        const expectedText = tab.text
        const isCancelled = () =>
          seq !== readerClickSeqRef.current ||
          editorStore.get().active !== path ||
          (() => {
            const live = editorStore.get().tabs.find((item) => item.path === path)
            return !live || live.text !== expectedText
          })()
        const lineText = docLineText(doc, hit.line)
        const isWordChar = (ch) => Boolean(ch) && /[A-Za-z0-9_$]/.test(ch)
        const onWord =
          isWordChar(lineText.charAt(hit.col)) || (hit.col > 0 && isWordChar(lineText.charAt(hit.col - 1)))
        if (onWord && !plainMode) {
          const jumped = await jumpToDefinitionAt(hit.offset, {
            surface: 'read',
            quiet: true,
            allowSelf: false,
            isCancelled,
            isCancelledAfterOpen: () => seq !== readerClickSeqRef.current,
          })
          if (jumped || seq !== readerClickSeqRef.current) return
        }
        const state = editorStore.get()
        const live = state.tabs.find((item) => item.path === path)
        if (!live || live.text !== expectedText || state.active !== path) return
        if (!readerRef.current || readerStateRef.current.path !== path) return
        if (seq !== readerClickSeqRef.current) return
        beginEditAt(hit)
      }

      const onReaderKeyDown = (event) => {
        if (event.key === 'F12' && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault()
          const saved = tab ? editorScroll.get(tab.path) : null
          const topLine = Math.max(
            0,
            Math.min(Math.max(0, doc.starts.length - 1), Math.floor(((saved && saved.top) || 0) / READER_ROW_H)),
          )
          void jumpToDefinitionAt(doc.starts[topLine] || 0)
          return
        }
        // Keyboard text insertion is an editing action: truncated/non-UTF-8
        // buffers are read-only everywhere, including this reading surface.
        if (!isWritable(tab)) return
        if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
        let insert = ''
        if (event.key === 'Enter') insert = '\n'
        else if (event.key === 'Tab') insert = '  '
        else if (event.key.length === 1) insert = event.key
        else return
        readerClickSeqRef.current += 1
        event.preventDefault()
        const saved = tab ? editorScroll.get(tab.path) : null
        const topLine = Math.max(
          0,
          Math.min(Math.max(0, doc.starts.length - 1), Math.floor(((saved && saved.top) || 0) / READER_ROW_H)),
        )
        const offset = doc.starts[topLine] !== undefined ? doc.starts[topLine] : 0
        beginEditAt({ offset }, insert)
      }

      // Restore scroll, caret and focus when the editing surface mounts.
      // Runs before the paint layout effect below so that effect paints the
      // restored window, never row 0 for one frame.
      React.useLayoutEffect(() => {
        if (!editing) return
        const node = textareaRef.current
        if (!node) return
        const path = tab ? tab.path : ''
        const last = layerScrollRef.current
        if (last.node !== node || last.path !== path || last.doc !== doc) {
          last.node = node
          last.path = path
          last.doc = doc
          last.top = -1
          last.left = -1
        }
        const saved = editorScroll.get(path) || null
        const top = saved ? Math.max(0, saved.top) : 0
        const left = saved ? Math.max(0, saved.left) : 0
        const pending = pendingCaretRef.current
        const hit = pending && pending.path === path ? pending : null
        pendingCaretRef.current = null
        const max = tab ? tab.text.length : 0
        let caretStart
        let caretEnd
        if (hit) {
          caretStart = Math.max(0, Math.min(max, Number(hit.start) || 0))
          caretEnd = Math.max(caretStart, Math.min(max, Number.isFinite(Number(hit.end)) ? Number(hit.end) : caretStart))
        } else {
          const line = Math.max(0, Math.min(Math.max(0, doc.starts.length - 1), Math.floor(top / EDITOR_LINE_H)))
          caretStart = doc.starts && doc.starts.length ? doc.starts[line] : 0
          caretEnd = caretStart
        }
        const focusNow = !suppressFocusRef.current
        suppressFocusRef.current = false
        if (focusNow) {
          try {
            node.focus({ preventScroll: true })
          } catch {
            node.focus()
          }
        }
        try {
          node.setSelectionRange(caretStart, caretEnd)
        } catch {
          /* some inputs refuse a selection */
        }
        let caretText = tab ? tab.text : ''
        if (hit && hit.insert && tab) {
          const insert = String(hit.insert)
          const replaceStart = caretStart
          const replaceEnd = caretEnd
          const next = tab.text.slice(0, caretStart) + insert + tab.text.slice(caretEnd)
          node.value = next
          caretStart += insert.length
          caretEnd = caretStart
          try {
            node.setSelectionRange(caretStart, caretEnd)
          } catch {
            /* ignore */
          }
          caretText = next
          setEditHint(path, next, caretStart, { start: replaceStart, end: replaceEnd })
          patchTab(path, () => ({ text: next }))
        }
        node.scrollTop = top
        node.scrollLeft = left
        last.top = node.scrollTop
        last.left = node.scrollLeft
        syncScrollLayers(node)
        updateCaret(node, { ...(tab || {}), text: caretText })
      }, [editing, tab && tab.path])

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
      }, [editing, plainMode, doc, matchRows, winKey, lineCount, languageModel])

      // The reading surface restores its scroll offset and builds the visible
      // band before paint. Leaving editing invalidates the edit painter's
      // window/caches so the next editing session always rebuilds against the
      // freshly attached layers.
      React.useLayoutEffect(() => {
        if (!reading) return
        const w = layerWindowRef.current
        if (w.key !== '') {
          w.key = ''
          w.first = 0
          w.last = 0
          w.top = -1
          w.left = -1
          w.count = -1
          w.doc = null
          w.model = null
          w.matchRows = undefined
        }
        scrollTopRef.current = -1
        cancelRowPrefetch()
        const node = readerRef.current
        if (!node) return
        const st = readerStateRef.current
        const path = tab ? tab.path : ''
        const switched = st.path !== path
        const restoring = st.node !== node || switched
        const saved = restoring ? editorScroll.get(path) || null : null
        const restoreTop = saved ? Math.max(0, saved.top) : 0
        const restoreLeft = saved ? Math.max(0, saved.left) : 0
        // Build the rows and the padding first, with the saved offset as the
        // painting origin. A freshly mounted scroller has no scroll range yet,
        // so writing scrollTop before the content exists would clamp it to 0.
        paintReader(node, restoring ? { rebuild: true, top: restoreTop, left: restoreLeft } : { rebuild: true })
        if (restoring) {
          node.scrollTop = restoreTop
          node.scrollLeft = restoreLeft
          // Sync to the actually clamped offset (document may have shrunk).
          paintReader(node, {})
        }
        if (switched) {
          try {
            node.focus({ preventScroll: true })
          } catch {
            node.focus()
          }
        }
      }, [reading, tab && tab.path, doc, languageModel, plainMode])

      // 'read' surface reveal: used by single-click go-to-definition. Keeps
      // the native reading surface (never mounts the textarea) and lands with
      // the same identifier highlight + line flash as the editing surface.
      // If the request arrives while editing, drop back to reading first.
      React.useEffect(() => {
        if (!reveal || !reveal.path || reveal.surface !== 'read') return
        if (!tab || tab.path !== reveal.path || tab.mode !== 'edit') return
        if (editing) {
          suppressFocusRef.current = false
          if (editPath === tab.path) setEditPath(null)
          return
        }
        if (!reading) return
        const node = readerRef.current
        if (!node) return
        revealReaderAt(node, reveal)
        revealStore.set({ path: null })
      }, [reveal.nonce, reveal.path, reveal.surface, tab && tab.path, tab && tab.mode, tab && tab.text, editing, reading, languageModel, doc])

      React.useEffect(
        () => () => {
          const st = readerStateRef.current
          if (st.raf) window.cancelAnimationFrame(st.raf)
          st.pending = false
          st.raf = 0
        },
        [],
      )

      // Initial measurement and viewport resizes (window resize, terminal drawer,
      // splitter) recompute the mounted band for whichever surface is live.
      React.useEffect(() => {
        if (!textMode) return undefined
        const node = editing ? textareaRef.current : readerRef.current
        if (!node) return undefined
        const measure = () => {
          scrollBoxCache.delete(node)
          if (editing) {
            if (!plainMode && paintLayersRef.current) {
              paintLayersRef.current(node, {
                rebuild: true,
                measure: true,
                top: node.scrollTop,
                left: node.scrollLeft,
              })
            }
          } else if (readerPaintRef.current) {
            readerPaintRef.current(node, { rebuild: false })
          }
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
      }, [textMode, editing, plainMode, winKey, totalWindowLines, doc])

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
                    refocusEditor()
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
                    refocusEditor()
                  },
                },
                h(Icon, { name: 'close' }),
              ),
            )
          : null

      const toolBars = findBar || replaceRow || gotoBar ? h('div', { className: 'dide-find-wrap' }, gotoBar, findBar, replaceRow) : null
      // The browser's built-in PDF viewer owns its internal scroll offset and
      // resets it when the iframe is hidden or remounted. Keep every open PDF
      // layer mounted and full-size; the active non-PDF view is an opaque layer
      // above it, so switching to another file and back preserves the viewer's
      // internal page position without touching the plugin-less PDF document.
      const pdfTabs = state.tabs.filter((item) => item.kind === 'pdf')
      const pdfActive = Boolean(tab && tab.kind === 'pdf')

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
        h(
          'div',
          { className: 'dide-editor-body' },
          !pdfActive
            ? h(
                'div',
                { className: 'dide-view-layer' },
        tab && tab.kind === 'image' ? h(ImageView, { key: tab.path, tab: tab }) : null,
        tab && tab.kind === 'docx' ? h(DocxView, { key: tab.path, tab: tab }) : null,
        tab && tab.kind === 'sheet' ? h(SheetView, { key: tab.path, tab: tab }) : null,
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
          ? h('div', { className: 'dide-md', ref: markdownRef }, renderMarkdown(tab.text))
          : null,
        tab && tab.kind === 'html' && tab.mode === 'preview' ? h(HtmlView, { tab: tab }) : null,
        tab &&
        isTextTab(tab) &&
        !((tab.kind === 'markdown' || tab.kind === 'html') && tab.mode === 'preview')
          ? tab.mode === 'preview'
            ? isTableText(tab)
              ? h(CsvView, { tab: tab })
              : h(
                'div',
                { className: 'dide-preview-wrap', ref: previewRef },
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
                { className: 'dide-edit-wrap' + (editing ? ' is-editing' : ' is-reading') },
                h('div', {
                  className: 'dide-gutter',
                  style:
                    plainMode && editing
                      ? undefined
                      : { width: 'calc(' + gutterDigits + 'ch + 20px)', boxSizing: 'border-box' },
                }, h('div', { className: 'dide-gutter-inner', ref: gutterRef })),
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
                      const active = activeScrollNode()
                      if (active) drawMinimap(active)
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
                      const active = activeScrollNode()
                      if (active) drawMinimap(active)
                    },
                    onPointerUp: () => {
                      minimapDragRef.current = false
                    },
                  }),
                ),
                h(
                  'div',
                  { className: 'dide-code' },
                  editing && !plainMode
                    ? h(
                        'pre',
                        { className: 'dide-hl', ref: highlightRef, 'aria-hidden': 'true' },
                        h('div', { className: 'dide-hl-move', ref: hlMoveRef }),
                      )
                    : null,
                  reading
                    ? h(
                        'div',
                        {
                          className: 'dide-read',
                          ref: readerRef,
                          tabIndex: 0,
                          role: 'textbox',
                          'aria-readonly': 'true',
                          'aria-multiline': 'true',
                          'aria-label': tab.name,
                          title: t('editor.readHint'),
                          onScroll: onReaderScroll,
                          onMouseDown: onReaderMouseDown,
                          onMouseUp: onReaderMouseUp,
                          onKeyDown: onReaderKeyDown,
                        },
                        h('div', { className: 'dide-read-content', ref: readerContentRef }),
                      )
                    : null,
                  flash && tab && flash.path === tab.path
                    ? h('div', {
                        key: flash.key,
                        className: 'dide-reveal-flash',
                        style: { top: flash.top + 'px' },
                        'aria-hidden': 'true',
                        onAnimationEnd: () =>
                          setFlash((cur) => (cur && cur.key === flash.key ? null : cur)),
                      })
                    : null,
                  h('textarea', {
                    ref: textareaRef,
                    className:
                      'dide-textarea' +
                      (editing ? '' : ' dide-textarea-hidden') +
                      (plainMode && editing ? ' dide-textarea-visible' : ''),
                    tabIndex: editing ? undefined : -1,
                    'aria-hidden': editing ? undefined : 'true',
                    spellCheck: false,
                    wrap: 'off',
                    readOnly: !isWritable(tab),
                    title: t('editor.gotoDefHint'),
                    value: tab.text,
                    onBeforeInput: (event) => {
                      if (event.nativeEvent && event.nativeEvent.isComposing) {
                        pendingInputRef.current = null
                        return
                      }
                      const node = event.target
                      pendingInputRef.current = {
                        path: tab.path,
                        start: node.selectionStart,
                        end: node.selectionEnd,
                      }
                    },
                    onChange: (event) => {
                      const text = event.target.value
                      const pending = pendingInputRef.current
                      pendingInputRef.current = null
                      const range = pending && pending.path === tab.path ? pending : null
                      setEditHint(tab.path, text, event.target.selectionStart, range)
                      patchTab(tab.path, () => ({ text }))
                    },
                    onBlur: () => {
                      // Clicking away (chat, tree, tabs) returns to the native
                      // reading surface. Find/goto keep editing alive because
                      // those bars own focus while they are open.
                      pendingInputRef.current = null
                      if (findStore.get().open || gotoStore.get().open) return
                      leaveEditing()
                    },
                    onScroll: (event) => {
                      // A hidden textarea (reading surface active) can still
                      // emit a scroll event when its display toggles; it must
                      // not touch the remembered reading position or layers.
                      if (!editingRef.current) return
                      // The gutter and the paint layer do not scroll themselves; they
                      // are moved to the textarea's offset (only the values that changed).
                      syncScrollLayers(event.target)
                      const node = event.target
                      syncMinimap(node)
                    },
                    onSelect: (event) => updateCaret(event.target, tab),
                    onClick: (event) => {
                      updateCaret(event.target, tab)
                      // Ctrl/Cmd+Click on an identifier jumps to its declaration.
                      // The browser has already placed the caret at the click
                      // position by the time click fires.
                      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
                        event.preventDefault()
                        void jumpToDefinitionAt(event.target.selectionStart)
                      }
                    },
                    onKeyUp: (event) => updateCaret(event.target, tab),
                    onMouseUp: (event) => {
                      updateCaret(event.target, tab)
                      syncMinimap(event.target)
                    },
                    onKeyDown: (event) => {
                      // Go to definition works on read-only tabs too, so it sits
                      // before the writability guard below.
                      if (event.key === 'F12' && !event.ctrlKey && !event.metaKey && !event.altKey) {
                        event.preventDefault()
                        void jumpToDefinitionAt(event.target.selectionStart)
                        return
                      }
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
              )
          : null,
        tab
          ? null
          : h(WelcomePane),
              )
            : null,
          pdfTabs.map((item) =>
            h(
              'div',
              {
                key: 'pdf-layer:' + item.path,
                className: 'dide-pdf-layer' + (pdfActive && tab && tab.path === item.path ? ' is-on' : ''),
                'aria-hidden': pdfActive && tab && tab.path === item.path ? undefined : 'true',
              },
              h(PdfView, { tab: item }),
            ),
          ),
        ),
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
