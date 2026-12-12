// @section 27b-terminal
// @needs API, React, h, uiStore
    /* --------------------------------------------------------------- terminal */

    // A terminal **inside** the editor column: the drawer renders its own xterm and
    // talks to a pty this plugin's Host half owns (`pty-open` / `pty-input` /
    // `pty-resize` / `pty-close`, plus one event stream).
    //
    // This replaces borrowing the app's terminal tab body, which never became
    // reliable: that body lives inside a dockkit cell whose visibility latch and
    // whose controller-owned view both broke the moment the node was re-parented.
    // Here the pty belongs to this plugin and the emulator is vendored in
    // `vendor/xterm` (MIT), so there is no third state machine in between.

    const TERM_KEY = 'dsh-ide:terminal'
    const TERM_MIN = 96
    const TERM_DEFAULT = 220

    const TERM_SAVED = (() => {
      try {
        const raw = JSON.parse(window.localStorage.getItem(TERM_KEY) || 'null')
        if (!raw || typeof raw !== 'object') return { open: false, height: TERM_DEFAULT }
        return { open: raw.open === true, height: Number(raw.height) > 0 ? Number(raw.height) : TERM_DEFAULT }
      } catch {
        return { open: false, height: TERM_DEFAULT }
      }
    })()

    const termStore = createStore({
      open: TERM_SAVED.open,
      height: TERM_SAVED.height,
      // One entry per live terminal: { id, title, phase, detail }.
      sessions: [],
      activeId: null,
      // True when the drawer's body never got a box to render into. Not a terminal
      // failure and not something the pty can fix, so it is reported in words.
      noBox: false,
    })

    function persistTermState() {
      try {
        const state = termStore.get()
        window.localStorage.setItem(TERM_KEY, JSON.stringify({ open: state.open, height: state.height }))
      } catch {
        /* private mode: the drawer forgets its size */
      }
    }

    let terminalSeq = 0

    function patchSession(id, patch) {
      const sessions = termStore.get().sessions.map((row) => (row.id === id ? { ...row, ...patch } : row))
      termStore.set({ sessions })
    }

    // The vendored emulator loads once, on the first drawer open.
    let xtermLoading = null

    function assetUrl(file) {
      return API.replace(/\/fs$/, '/assets/' + file)
    }

    function loadXterm() {
      if (xtermLoading) return xtermLoading
      const withTimeout = (promise, label) =>
        Promise.race([
          promise,
          new Promise((_, reject) => window.setTimeout(() => reject(new Error('timeout: ' + label)), 15000)),
        ])
      const css = () => {
        if (document.getElementById('dsh-ide-xterm-css')) return Promise.resolve()
        return new Promise((resolve, reject) => {
          const link = document.createElement('link')
          link.id = 'dsh-ide-xterm-css'
          link.rel = 'stylesheet'
          link.href = assetUrl('xterm.css')
          link.onload = () => resolve()
          link.onerror = () => reject(new Error('xterm.css failed to load'))
          document.head.appendChild(link)
        })
      }
      const script = (id, file) => {
        if (document.getElementById(id)) return Promise.resolve()
        return new Promise((resolve, reject) => {
          const tag = document.createElement('script')
          tag.id = id
          tag.src = assetUrl(file)
          tag.onload = () => resolve()
          tag.onerror = () => reject(new Error(file + ' failed to load'))
          document.head.appendChild(tag)
        })
      }
      xtermLoading = withTimeout(
        css()
          .then(() => script('dsh-ide-xterm-js', 'xterm.js'))
          .then(() => script('dsh-ide-xterm-fit', 'addon-fit.js'))
          .then(() => {
            if (typeof window.Terminal !== 'function') throw new Error('xterm.js did not expose Terminal')
            return true
          }),
        'xterm assets',
      ).catch((error) => {
        xtermLoading = null
        throw error
      })
      return xtermLoading
    }

    // Colours come from the app, not from a palette of our own: the background and
    // text are the ones already painted under the drawer, and only the ANSI ramp is
    // left to xterm's defaults (the app's own terminal does the same - see
    // terminal-theme.ts, which takes background/foreground from the rendered
    // surface and nothing else).
    // Colours are resolved by the browser, not by string surgery: a token can be
    // declared as var(...) or color-mix(...), and xterm only parses real colours.
    // A throwaway element with the app token as its background/color gives us the
    // computed rgb() the renderer painted with.
    function resolveColor(node, template, property, fallback) {
      try {
        const probe = document.createElement('span')
        probe.style.cssText = 'position:absolute;left:-9999px;top:0;width:0;height:0;' + template
        node.appendChild(probe)
        const computed = window.getComputedStyle(probe)[property]
        node.removeChild(probe)
        if (computed && computed !== 'rgba(0, 0, 0, 0)' && computed !== 'transparent') return computed
      } catch {
        /* detached node, or the token is missing */
      }
      return fallback
    }

    function readTerminalPalette(node) {
      const host = node || document.body
      const background = resolveColor(host, 'background:var(--dsw-alias-bg-base, #101216)', 'backgroundColor', '#101216')
      const foreground = resolveColor(host, 'color:var(--dsw-alias-label-primary, #e8eaed)', 'color', '#e8eaed')
      const muted = resolveColor(host, 'color:var(--dsw-alias-label-secondary, #8b90a0)', 'color', '#8b90a0')
      const accent = resolveColor(host, 'background:var(--dsw-alias-brand-primary, #4c8dff)', 'backgroundColor', 'rgb(76, 141, 255)')
      // The ANSI ramp is ours on purpose. Windows PowerShell colours directory
      // listings with ANSI yellow, and that amber on a dark background is the
      // muddy tone this drawer kept showing. `yellow` is therefore a neutral light
      // grey - anything that asks for yellow reads as ordinary text - while the
      // rest of the ramp stays bright and saturated.
      return {
        background,
        foreground,
        // The caret takes the accent, so it is visible on its own instead of
        // blending into whatever colour the line happens to use.
        cursor: accent,
        cursorAccent: background,
        selectionBackground: accent.startsWith('rgb(') ? accent.replace('rgb(', 'rgba(').replace(')', ', 0.35)') : accent,
        black: '#22262e',
        red: '#ff7b72',
        green: '#7ee787',
        yellow: '#d9dde6',
        blue: '#82aaff',
        magenta: '#d2a8ff',
        cyan: '#79e0ea',
        white: '#e9ecf2',
        brightBlack: muted,
        brightRed: '#ffa198',
        brightGreen: '#a5f3b0',
        brightYellow: '#eef1f6',
        brightBlue: '#a9c4ff',
        brightMagenta: '#e2c4ff',
        brightCyan: '#a2edf4',
        brightWhite: '#ffffff',
      }
    }

    // One live session: its own pty, its own xterm, its own host element. Hidden
    // sessions keep their process - only an explicit close ends one.
    function createTerminalSession(node, id, onState) {
      const term = new window.Terminal({
        fontFamily: "'Cascadia Mono', Consolas, 'Microsoft YaHei', monospace",
        fontSize: 13,
        lineHeight: 1.25,
        cursorBlink: true,
        // xterm will lift any colour that falls below this contrast against the
        // background: readability first, exact tokens second (this is why the text
        // is legible on both app themes without a second palette).
        minimumContrastRatio: 4.5,
        scrollback: 4000,
        theme: readTerminalPalette(node),
      })
      const fit = new window.FitAddon.FitAddon()
      term.loadAddon(fit)
      term.open(node)
      const session = { id, term, fit, source: null, disposed: false, ptyId: null }

      const measure = () => {
        if (session.disposed || !node.isConnected) return
        // Never fit a terminal nobody is displaying: xterm measures its character
        // cell from the container, a hidden container measures 0, and a resize at
        // that moment leaves the viewport in an invalid state that survives being
        // shown again (xterm.js#494). Every visible layout pass still fits.
        if (!node.offsetWidth || !node.offsetHeight) return
        try {
          fit.fit()
        } catch {
          /* a transitional layout can still fail; the next pass fits */
        }
      }
      measure()

      const send = (op, payload) =>
        postTo(op, payload).catch((error) => {
          if (!session.disposed) onState('failed', error.message)
          return null
        })

      session.start = async (cwd) => {
        onState('starting', '')
        measure()
        const started = await send('pty-open', { cwd, cols: term.cols, rows: term.rows })
        if (!started || !started.id || session.disposed) return
        session.ptyId = started.id
        session.shell = started.shell || 'shell'
        onState('live', session.shell)
        // Poll instead of stream: an ordinary request per tick, drained in order.
        // No streaming semantics on the wire, so nothing between here and the Host
        // can hold the bytes back.
        let offset = 0
        let received = 0
        let polling = 0
        const poll = async () => {
          if (session.disposed || !session.ptyId) return
          const id = session.ptyId
          try {
            const data = await get('pty-read', { id, offset })
            if (session.disposed || session.ptyId !== id || !data) return
            if (data.lost) offset = 0
            if (data.data) {
              const raw = atob(data.data)
              const bytes = new Uint8Array(raw.length)
              for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
              term.write(bytes)
              received += bytes.length
              session.received = received
              if (session.diag) session.diag(received, term.cols, term.rows)
              onState('live', session.shell || 'shell')
            }
            if (typeof data.offset === 'number') offset = data.offset
            if (data.closed) {
              onState('exited', '')
              return
            }
          } catch (error) {
            onState('failed', error && error.message ? error.message : String(error))
            return
          }
          if (!session.disposed) polling = window.setTimeout(poll, 60)
        }
        session.stopPolling = () => {
          if (polling) window.clearTimeout(polling)
          polling = 0
        }
        void poll()
        // Input is coalesced per frame: a held key should not cost one request per
        // character.
        let pending = ''
        let scheduled = 0
        const flush = () => {
          scheduled = 0
          if (!pending || !session.ptyId) return
          const data = pending
          pending = ''
          void send('pty-input', { id: session.ptyId, data })
        }
        term.onData((data) => {
          pending += data
          if (!scheduled) scheduled = window.setTimeout(flush, 16)
        })
        term.onResize(({ cols, rows }) => {
          if (session.diag) session.diag(session.received || 0, cols, rows)
          if (session.ptyId) void send('pty-resize', { id: session.ptyId, cols, rows })
        })
      }

      session.resize = measure
      // Showing a terminal again: fit, then repaint every row. The refresh is what
      // upstream recommends after a size change, and it is also the cheap way to
      // recover a viewport that was laid out while hidden.
      session.refit = () =>
        window.requestAnimationFrame(() => {
          measure()
          try {
            term.refresh(0, Math.max(0, term.rows - 1))
          } catch {
            /* disposed between the frame and the paint */
          }
        })
      session.focus = () => term.focus()
      session.setPalette = (palette) => {
        term.options.theme = palette
      }
      session.dispose = () => {
        if (session.disposed) return
        session.disposed = true
        if (session.stopPolling) session.stopPolling()
        if (session.ptyId) void postTo('pty-close', { id: session.ptyId }).catch(() => {})
        try {
          term.dispose()
        } catch {
          /* already gone */
        }
      }
      return session
    }

    function TerminalDrawer() {
      const term = useStore(termStore)
      const bodyRef = React.useRef(null)
      // id -> { session, host } - DOM nodes are created imperatively because xterm
      // owns its host element once mounted.
      const liveRef = React.useRef(new Map())
      // Plain DOM text, updated from the poll loop: a byte counter in React state
      // would re-render the drawer sixteen times a second.
      const diagRef = React.useRef(null)

      const activate = React.useCallback((id) => {
        termStore.set({ activeId: id })
        for (const [key, entry] of liveRef.current) {
          if (key === id) {
            entry.host.style.display = ''
            entry.session.refit()
            entry.session.focus()
          } else {
            entry.host.style.display = 'none'
          }
        }
      }, [])

      const spawn = React.useCallback(() => {
        // xterm measures its cell from the container when it opens; a box that has
        // no size yet would poison that measurement for good (xterm.js#494). Wait
        // for a laid-out drawer instead - but never forever: a box that stays empty
        // means something upstream ate the drawer's layout (a broken stylesheet did
        // exactly that once), and an eternal "正在启动终端…" would hide it. After a
        // second the drawer says what it is waiting for, and any later size change
        // retries on its own.
        const DEADLINE = 60
        const attempt = (frames) => {
          const body = bodyRef.current
          if (!body) return
          if (!body.offsetWidth || !body.offsetHeight) {
            if (frames >= DEADLINE) {
              termStore.set({ noBox: true })
              return
            }
            window.requestAnimationFrame(() => attempt(frames + 1))
            return
          }
          if (termStore.get().noBox) termStore.set({ noBox: false })
          const id = 't' + (++terminalSeq).toString(36)
          const host = document.createElement('div')
          host.className = 'dide-term-host'
          host.setAttribute('data-terminal', id)
          body.appendChild(host)
          const session = createTerminalSession(host, id, (phase, detail) => {
            patchSession(id, { phase, detail })
            // A user terminal's title is its shell's name, which is also what the
            // tab chip shows for the other sessions.
            if (phase === 'live' && detail) patchSession(id, { title: detail })
          })
          session.diag = (bytes, cols, rows) => {
            const node = diagRef.current
            if (node) node.textContent = Math.round((bytes / 1024) * 10) / 10 + 'K ' + cols + 'x' + rows
          }
          liveRef.current.set(id, { session, host })
          termStore.set({ sessions: [...termStore.get().sessions, { id, title: '', phase: 'starting', detail: '' }] })
          activate(id)
          void session.start(uiStore.get().root || '')
        }
        attempt(0)
      }, [activate])

      const closeOne = React.useCallback((id) => {
        const entry = liveRef.current.get(id)
        if (!entry) return
        entry.session.dispose()
        if (entry.host.parentNode) entry.host.parentNode.removeChild(entry.host)
        liveRef.current.delete(id)
        const sessions = termStore.get().sessions.filter((row) => row.id !== id)
        const activeId = termStore.get().activeId === id ? (sessions.length ? sessions[sessions.length - 1].id : null) : termStore.get().activeId
        termStore.set({ sessions, activeId })
        if (activeId) activate(activeId)
      }, [activate])

      // Loaded once, disposed only when IDE mode closes. The first shell is spawned
      // on the first open rather than on mount: xterm must be opened into a box that
      // has a size, and a hidden drawer has none.
      const [ready, setReady] = React.useState(false)
      React.useEffect(() => {
        let cancelled = false
        loadXterm()
          .then(() => {
            if (!cancelled) setReady(true)
          })
          .catch((error) => termStore.set({ loadError: String(error && error.message ? error.message : error) }))
        return () => {
          cancelled = true
          for (const entry of liveRef.current.values()) entry.session.dispose()
          liveRef.current.clear()
          if (bodyRef.current) bodyRef.current.textContent = ''
          termStore.set({ sessions: [], activeId: null })
        }
      }, [])

      React.useEffect(() => {
        if (!ready || !term.open) return undefined
        if (!liveRef.current.size) spawn()
        return undefined
      }, [ready, term.open, spawn])

      // Follow the app theme: the palette is read off the rendered surface, so a
      // light theme or a themed accent shows up here without a reload.
      React.useEffect(() => {
        if (!term.open) return undefined
        const apply = () => {
          const palette = readTerminalPalette(bodyRef.current)
          for (const entry of liveRef.current.values()) entry.session.setPalette(palette)
        }
        const timer = window.setInterval(apply, 2500)
        return () => window.clearInterval(timer)
      }, [term.open])

      // Hiding the drawer must not resize anything; showing it must.
      React.useEffect(() => {
        const id = term.activeId
        if (!term.open || !id) return undefined
        const entry = liveRef.current.get(id)
        if (entry) entry.session.refit()
        return undefined
      }, [term.open, term.activeId])

      React.useEffect(() => {
        const body = bodyRef.current
        if (!term.open || !body || typeof window.ResizeObserver !== 'function') return undefined
        const observer = new window.ResizeObserver(() => {
          const entry = liveRef.current.get(termStore.get().activeId)
          if (entry) {
            entry.session.resize()
            return
          }
          // No session yet and the box just gained a size: the reason for waiting is
          // gone, so start the shell without another click.
          if (termStore.get().noBox && body.offsetWidth && body.offsetHeight) {
            termStore.set({ noBox: false })
            spawn()
          }
        })
        observer.observe(body)
        return () => observer.disconnect()
      }, [term.open, spawn])

      const active = term.sessions.find((row) => row.id === term.activeId)

      const startDrag = (event) => {
        if (event.button !== undefined && event.button !== 0) return
        event.preventDefault()
        const startY = event.clientY
        const startHeight = termStore.get().height
        const room = Math.max(TERM_MIN, window.innerHeight - 220)
        const move = (moveEvent) => {
          const next = Math.round(Math.min(Math.max(startHeight - (moveEvent.clientY - startY), TERM_MIN), room))
          termStore.set({ height: next })
        }
        const up = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          persistTermState()
          const entry = liveRef.current.get(termStore.get().activeId)
          if (entry) entry.session.resize()
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
      }

      const note = () => {
        if (term.loadError) return t('term.failed', { error: String(term.loadError) })
        if (term.noBox) return t('term.noBox')
        if (!active) return t('term.starting')
        if (active.phase === 'failed') return t('term.failed', { error: String(active.detail || '') })
        if (active.phase === 'exited') return t('term.exited')
        if (active.phase === 'live') return String(active.detail || active.title || '')
        return t('term.starting')
      }

      return h(
        'div',
        {
          className: 'dide-term',
          'data-dide-term': '1',
          // Hidden rather than unmounted: the shells and their emulators stay alive
          // while the drawer is closed.
          style: { height: (Number(term.height) || TERM_DEFAULT) + 'px', display: term.open ? '' : 'none' },
        },
        h('div', { className: 'dide-term-grip', onPointerDown: startDrag, title: t('term.resizeHint') }),
        h(
          'div',
          { className: 'dide-term-head' },
          h('span', { className: 'dide-term-title' }, t('term.title')),
          h(
            'div',
            { className: 'dide-term-tabs' },
            term.sessions.map((row) =>
              h(
                'span',
                {
                  key: row.id,
                  className: 'dide-term-tab' + (row.id === term.activeId ? ' is-active' : ''),
                  title: row.title || t('term.untitled'),
                  onClick: () => activate(row.id),
                },
                h('span', { className: 'dide-term-tab-label' }, row.title || t('term.untitled')),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-term-tab-close',
                    title: t('term.closeOne'),
                    onClick: (event) => {
                      if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                      closeOne(row.id)
                    },
                  },
                  '×',
                ),
              ),
            ),
          ),
          h('span', { className: 'dide-term-note' }, note()),
          h('span', { className: 'dide-term-diag', ref: diagRef }),
          h('span', { className: 'dide-term-spacer' }),
          h(
            'button',
            { type: 'button', className: 'dide-term-btn', title: t('term.newHint'), onClick: () => spawn() },
            t('term.new'),
          ),
          h(
            'button',
            { type: 'button', className: 'dide-term-btn', title: t('term.closeHint'), onClick: () => toggleTerminal(false) },
            t('term.close'),
          ),
        ),
        h('div', { className: 'dide-term-body', ref: bodyRef }),
      )
    }

    function toggleTerminal(next) {
      const open = next === undefined ? !termStore.get().open : Boolean(next)
      termStore.set({ open })
      persistTermState()
      return open
    }

    function TerminalToggleButton() {
      const term = useStore(termStore)
      return h(
        'button',
        {
          type: 'button',
          className: 'dide-top-btn' + (term.open ? ' dide-top-btn-primary' : ''),
          title: t('term.hint'),
          onClick: () => void toggleTerminal(),
        },
        t('term.title'),
      )
    }
