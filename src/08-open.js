// @section 08-open
// @needs OPEN_FLAG, STATE_KEY, TREE_STATE_VERSION, editorStore, treeStore, uiStore
    /* ------------------------------------------------------------------- open */

    // Incremented by every open/close request. Async continuations compare their
    // captured token so a slow earlier `session` response cannot overwrite the
    // root, tabs or tree of a newer open, or of an IDE the user already closed.
    let openRequest = 0

    function resolveSessionId() {
      const node = document.querySelector('[data-conversation-content][data-conversation-session]')
      return node ? node.getAttribute('data-conversation-session') : null
    }

    function readIdeState() {
      try {
        return JSON.parse(window.sessionStorage.getItem(STATE_KEY) || 'null')
      } catch {
        return null
      }
    }

    // Snapshot taken while the overlay is still mounted, so the DOM can still be
    // measured. Cheap enough to run on every close.
    function saveIdeState() {
      const editor = editorStore.get()
      const tree = treeStore.get()
      const treeNode = document.querySelector('.dide-tree')
      try {
        window.sessionStorage.setItem(
          STATE_KEY,
          JSON.stringify({
            sessionId: uiStore.get().sessionId,
            root: uiStore.get().root,
            treeVersion: TREE_STATE_VERSION,
            expanded: tree.expanded,
            treeScroll: treeNode ? treeNode.scrollTop : 0,
            active: editor.active,
            tabs: editor.tabs.map((tab) => ({ path: tab.path, mode: tab.mode })),
            scroll: snapshotScrollMemory(),
          }),
        )
      } catch {
        /* private mode: state simply stops persisting */
      }
    }

    // Reopen the remembered tabs from disk (paths only), then restore their view
    // mode and the tab that was active.
    async function restoreTabs(saved, stillCurrent) {
      const seen = new Set()
      const items = (Array.isArray(saved && saved.tabs) ? saved.tabs.slice(0, 12) : []).filter((item) => {
        if (!item || typeof item.path !== 'string' || seen.has(item.path)) return false
        seen.add(item.path)
        return true
      })
      if (!items.length) return
      const activePath =
        saved && typeof saved.active === 'string' && items.some((item) => item.path === saved.active)
          ? saved.active
          : null
      const first = items.find((item) => item.path === activePath) || items[0]
      const openOne = async (item) => {
        if (stillCurrent && !stillCurrent()) return false
        await openFile(item.path)
        if (stillCurrent && !stillCurrent()) return false
        const tab = editorStore.get().tabs.find((entry) => entry.path === item.path)
        if (tab && (item.mode === 'preview' || item.mode === 'edit') && tab.mode !== item.mode) {
          patchTab(item.path, () => ({ mode: item.mode }))
        }
        return true
      }
      // The active document opens alone first so the first paint is useful even
      // when there are a dozen remembered tabs. The rest follow in small batches
      // and never steal focus from the tab the user deliberately activated.
      if (!(await openOne(first))) return
      if (activePath && editorStore.get().active === first.path) editorStore.set({ active: activePath })
      const rest = items.filter((item) => item !== first)
      for (let index = 0; index < rest.length; index += 3) {
        if (stillCurrent && !stillCurrent()) return
        await Promise.all(
          rest.slice(index, index + 3).map(async (item) => {
            if (!(await openOne(item))) return
            if (stillCurrent && !stillCurrent()) return
            if (!activePath) return
            const state = editorStore.get()
            if (state.active === item.path && state.tabs.some((tab) => tab.path === activePath)) {
              editorStore.set({ active: activePath })
            }
          }),
        )
        if (stillCurrent && !stillCurrent()) return
      }
      // Preserve the old sequential-restore outcome when there was no saved
      // active tab: the last successfully reopened one becomes active.
      if (!activePath) {
        const opened = new Set(editorStore.get().tabs.map((tab) => tab.path))
        const fallback = [...items].reverse().find((item) => opened.has(item.path))
        if (fallback && editorStore.get().active !== fallback.path) editorStore.set({ active: fallback.path })
      }
    }

    async function openIde(sessionId) {
      const sid = sessionId || resolveSessionId() || uiStore.get().sessionId
      const token = ++openRequest
      const stillCurrent = () => token === openRequest && uiStore.get().open
      const previous = { sessionId: uiStore.get().sessionId, root: uiStore.get().root }
      const saved = readIdeState()
      // Positions live in module maps while the page is open; rehydrating from
      // the session snapshot makes them survive a full reload as well.
      if (saved) restoreScrollMemory(saved.scroll)
      // When the target session differs, do not paint the previous session's
      // workspace while the new one is being resolved. Re-entering the same
      // session keeps its root so the cached tree can appear immediately.
      if (previous.sessionId !== sid && previous.root) uiStore.set({ open: true, sessionId: sid, root: null })
      else uiStore.set({ open: true, sessionId: sid })
      // The renderer reloads itself when the bundle changes; remembering the
      // switch means a reload lands back in IDE mode instead of dropping out.
      try {
        window.localStorage.setItem(OPEN_FLAG, '1')
      } catch {
        /* private mode */
      }
      try {
        const info = await get('session', { sessionId: sid || '' })
        if (!stillCurrent()) return
        // `resolved: false` means the Host fell back to its own process.cwd():
        // that directory is not a workspace, so every later request would answer
        // 403 outside workspace and the IDE would open empty. Prefer what we had,
        // and stay unbound (with a hint) when there is nothing to fall back to.
        const cwd = info && info.resolved && typeof info.cwd === 'string' && info.cwd ? info.cwd : null
        // Same session and the user picked a folder themselves: keep their
        // choice instead of snapping back to the session cwd. After a reload the
        // remembered workspace wins over the session cwd.
        const remembered = saved && saved.sessionId === sid && saved.root ? saved.root : null
        const root = previous.root && previous.sessionId === sid ? previous.root : remembered || cwd || null
        if (!root) {
          uiStore.set({ root: null })
          setMessage(t('msg.noSessionRoot'))
          return
        }
        // Only a different workspace invalidates the tabs: reopening the same
        // one used to clear every unsaved edit on the floor for no reason.
        if (root !== previous.root) editorStore.set({ tabs: [], active: null })
        uiStore.set({ root })
        setMessage('')
        const restore = saved && saved.root === root ? saved : null
        const tree = treeStore.get()
        const cachedTree = previous.root === root && Boolean(tree.entries && Object.prototype.hasOwnProperty.call(tree.entries, root))
        if (cachedTree) {
          // Re-entering the same workspace shows the already-loaded tree at once;
          // a silent revalidation runs after the entry frames have painted.
          scheduleIdleTask(() => {
            if (!uiStore.get().open || uiStore.get().root !== root) return
            void refreshTree(treeStore.get().expanded, { silent: true })
          }, 600)
        } else {
          // Never inherit expanded directory paths from a previous root: they
          // would be requested under the new scope and fail as outside workspace.
          await refreshTree(restore ? restoredExpandedState(restore) : {})
          if (!stillCurrent()) return
        }
        if (restore) {
          if (!editorStore.get().tabs.length) {
            await restoreTabs(restore, () => stillCurrent() && uiStore.get().root === root)
            if (!stillCurrent()) return
          }
          if (typeof restore.treeScroll === 'number' && restore.treeScroll > 0) {
            window.setTimeout(() => {
              if (!stillCurrent()) return
              const node = document.querySelector('.dide-tree')
              if (node) node.scrollTop = restore.treeScroll
            }, 160)
          }
        }
        // Keep the stored snapshot in step with what is on screen right now, so
        // a reload lands on the same workspace even after a switch.
        saveIdeState()
      } catch (error) {
        if (stillCurrent()) setMessage(t('msg.rootFailed', { error: error.message }))
      }
    }

    // `skipConfirm` is only for callers that already asked the same question
    // (switching workspace, session or folder): asking twice made the switch feel
    // broken, and answering the second prompt with "cancel" used to be ignored
    // while the app navigated away and dropped the tabs anyway.
    function closeIde(skipConfirm) {
      const dirty = editorStore.get().tabs.filter((tab) => isDirty(tab))
      if (!skipConfirm && dirty.length && !window.confirm(t('dialog.exitDirty', { count: dirty.length }))) return false
      openRequest += 1
      saveIdeState()
      uiStore.set({ open: false })
      try {
        window.localStorage.setItem(OPEN_FLAG, '0')
      } catch {
        /* private mode */
      }
      return true
    }
