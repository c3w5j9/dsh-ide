// @section 02-store
// @needs React
    /* ------------------------------------------------------------------ store */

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

    function useStore(store) {
      const [, force] = React.useReducer((x) => x + 1, 0)
      React.useEffect(() => store.subscribe(force), [store])
      return store.get()
    }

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
      mode: 'content',
      caseSensitive: false,
      regex: false,
      // Share of the left column given to the tree while results are open.
      treeRatio: 0.45,
    })

    // Shared popup menu (tree rows, tabs) and the Ctrl+P palette.
    const menuStore = createStore({ open: false, x: 0, y: 0, items: [] })
    const paletteStore = createStore({ open: false, query: '', active: 0, files: [], loading: false })

    // Folder picker: browse the disk, then bind the IDE to the chosen directory.
    const pickerStore = createStore({ open: false, path: '', entries: [], loading: false, error: '', busy: false })

    // Workspace menu: workspaces plus their sessions, so opening one is a single
    // click instead of landing on an empty draft.
    const wsStore = createStore({ open: false, items: [], expanded: {} })

    // In-file search (Ctrl+F inside the IDE).
    const findStore = createStore({ open: false, query: '', index: 0, caseSensitive: false })
    const caretStore = createStore({ line: 1, col: 1, sel: 0 })
    // Last reversible deletion. The payload lives in the workspace trash on the
    // Host side; this only remembers which entry the user can still put back.
    const undoStore = createStore({ entry: null })
    const headerStore = createStore({ mounted: false })
