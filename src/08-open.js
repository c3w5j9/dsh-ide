// @section 08-open
// @needs OPEN_FLAG, STATE_KEY, editorStore, treeStore, uiStore
    /* ------------------------------------------------------------------- open */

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
            expanded: tree.expanded,
            treeScroll: treeNode ? treeNode.scrollTop : 0,
            active: editor.active,
            tabs: editor.tabs.map((tab) => ({ path: tab.path, mode: tab.mode })),
          }),
        )
      } catch {
        /* private mode: state simply stops persisting */
      }
    }

    // Reopen the remembered tabs from disk (paths only), then restore their view
    // mode and the tab that was active.
    async function restoreTabs(saved) {
      const items = Array.isArray(saved && saved.tabs) ? saved.tabs.slice(0, 12) : []
      for (const item of items) {
        if (!item || typeof item.path !== 'string') continue
        await openFile(item.path)
        const tab = editorStore.get().tabs.find((entry) => entry.path === item.path)
        if (tab && (item.mode === 'preview' || item.mode === 'edit') && tab.mode !== item.mode) {
          patchTab(item.path, () => ({ mode: item.mode }))
        }
      }
      if (saved && saved.active && editorStore.get().tabs.some((tab) => tab.path === saved.active)) {
        editorStore.set({ active: saved.active })
      }
    }

    async function openIde(sessionId) {
      const sid = sessionId || resolveSessionId() || uiStore.get().sessionId
      const previous = { sessionId: uiStore.get().sessionId, root: uiStore.get().root }
      const saved = readIdeState()
      uiStore.set({ open: true, sessionId: sid })
      // The renderer reloads itself when the bundle changes; remembering the
      // switch means a reload lands back in IDE mode instead of dropping out.
      try {
        window.localStorage.setItem(OPEN_FLAG, '1')
      } catch {
        /* private mode */
      }
      treeStore.set({ entries: {}, loading: {}, expanded: {} })
      try {
        const info = await get('session', { sessionId: sid || '' })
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
        await refreshTree(restore ? restore.expanded : null)
        if (restore) {
          if (!editorStore.get().tabs.length) await restoreTabs(restore)
          if (typeof restore.treeScroll === 'number' && restore.treeScroll > 0) {
            window.setTimeout(() => {
              const node = document.querySelector('.dide-tree')
              if (node) node.scrollTop = restore.treeScroll
            }, 160)
          }
        } else {
          await expandFirstLevel(root)
        }
        // Keep the stored snapshot in step with what is on screen right now, so
        // a reload lands on the same workspace even after a switch.
        saveIdeState()
      } catch (error) {
        setMessage(t('msg.rootFailed', { error: error.message }))
      }
    }

    // `skipConfirm` is only for callers that already asked the same question
    // (switching workspace, session or folder): asking twice made the switch feel
    // broken, and answering the second prompt with "cancel" used to be ignored
    // while the app navigated away and dropped the tabs anyway.
    function closeIde(skipConfirm) {
      const dirty = editorStore.get().tabs.filter((tab) => isDirty(tab))
      if (!skipConfirm && dirty.length && !window.confirm(t('dialog.exitDirty', { count: dirty.length }))) return false
      saveIdeState()
      uiStore.set({ open: false })
      try {
        window.localStorage.setItem(OPEN_FLAG, '0')
      } catch {
        /* private mode */
      }
      return true
    }
