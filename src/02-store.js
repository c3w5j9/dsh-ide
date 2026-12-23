// @section 02-store
// @needs React
    /* ------------------------------------------------------------------ store */

    // >>> testable:store-hook
    function createStore(initial) {
      let state = initial
      const listeners = new Set()
      return {
        get: () => state,
        set(patch) {
          state = typeof patch === 'function' ? { ...state, ...patch(state) } : { ...state, ...patch }
          for (const fn of [...listeners]) fn()
        },
        subscribe(fn) {
          listeners.add(fn)
          return () => listeners.delete(fn)
        },
      }
    }

    // `select` is optional. Components that only care about one primitive slice
    // (the tree root, the status message, the search overlay flag) pass a
    // selector so unrelated writes - especially a divider drag updating left /
    // right on every frame - do not re-render their whole subtree.
    // Snapshot tracking must never be refreshed silently: the store can change
    // after this render returned but before React runs the effect that
    // subscribes. Updating the snapshot there without a forced render left a
    // pane showing the previous value forever (the first-open empty tree was
    // exactly this: root was null when FilePane rendered, arrived before the
    // effect, and the pane never heard about it).
    function useStore(store, select) {
      const [, force] = React.useReducer((x) => x + 1, 0)
      const selectRef = React.useRef(select)
      selectRef.current = select
      const read = () => {
        const pick = selectRef.current
        return pick ? pick(store.get()) : store.get()
      }
      const value = read()
      // What this render actually painted. A store write that lands between
      // render and subscription is caught by the effect's first sync().
      const renderedRef = React.useRef(value)
      renderedRef.current = value
      React.useEffect(() => {
        const sync = () => {
          const next = read()
          if (Object.is(next, renderedRef.current)) return
          renderedRef.current = next
          force()
        }
        const unsubscribe = store.subscribe(sync)
        sync()
        return unsubscribe
      }, [store])
      return value
    }
    // <<< testable:store-hook

    // The bundle revision this page actually loaded. Shown in the status bar so
    // "did my edit land?" is answerable without a restart or a screenshot.
    const revStore = createStore({ rev: '' })

    const uiStore = createStore({
      open: false,
      sessionId: null,
      root: null,
      left: 268,
      right: 468,
      message: '',
      busy: false,
    })

    const treeStore = createStore({ entries: {}, loading: {}, expanded: {}, hidden: false })

    const editorStore = createStore({ tabs: [], active: null })

    const searchStore = createStore({      query: '',
      results: [],
      scanning: false,
      scanned: 0,
      timedOut: false,
      truncated: false,
      reason: '',
      mode: 'content',
      caseSensitive: false,
      regex: false,
      // Share of the left column given to the tree while results are open.
      treeRatio: 0.45,
    })

    // Shared popup menu (tree rows, tabs) and the Ctrl+P palette.
    const menuStore = createStore({ open: false, x: 0, y: 0, items: [] })
    const paletteStore = createStore({ open: false, query: '', active: 0, files: [], loading: false, truncated: false })

    // Folder picker: browse the disk, then bind the IDE to the chosen directory.
    const pickerStore = createStore({ open: false, path: '', entries: [], loading: false, error: '', busy: false })

    // Workspace menu: workspaces plus their sessions, so opening one is a single
    // click instead of landing on an empty draft.
    const wsStore = createStore({ open: false, items: [], expanded: {} })

    // In-file search & replace (Ctrl+F / Ctrl+H inside the IDE).
    const findStore = createStore({
      open: false,
      query: '',
      index: 0,
      caseSensitive: false,
      replacement: '',
      replaceOpen: false,
      tick: 0,
    })
    // A content-search hit asks the editor to enter edit mode and select an
    // exact range. The editor surface owns when that is applied; the tree only
    // records the request so no DOM polling is needed.
    const editRequestStore = createStore({ path: null, start: 0, end: 0, nonce: 0 })
    // Ctrl+G inline prompt and the cross-component "reveal this line" request
    // used by go-to-line and clickable terminal paths.
    const gotoStore = createStore({ open: false, value: '' })
    const revealStore = createStore({ path: null, line: 1, col: 1, endCol: null, surface: 'edit', nonce: 0 })
    // Last draft-backup outcome, summarised for the status bar.
    const draftStore = createStore({ savedAt: 0, error: '' })
    const caretStore = createStore({ line: 1, col: 1, sel: 0 })
    // Last reversible deletion. The payload lives in the workspace trash on the
    // Host side; this only remembers which entry the user can still put back.
    const undoStore = createStore({ entry: null })
    const headerStore = createStore({ mounted: false })
