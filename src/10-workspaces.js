// @section 10-workspaces
// @needs clientCtx, editEpoch, editorStore, pickerStore, treeStore, uiStore, wsStore
    /* ------------------------------------------------------------ workspaces */

    // A newer workspace/session switch supersedes every earlier one, including
    // requests that are still awaiting browse/register.
    let workspaceSwitchToken = 0

    // Sessions of one workspace, newest real session first; the client list
    // snapshot supplies titles, the workspace row supplies membership.
    function sessionsOf(view) {
      const ids = view && Array.isArray(view.sessionIds) ? view.sessionIds : []
      const sessionService = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('sessions') : null
      const source = sessionService && sessionService.list
      const rows = source && typeof source.getSnapshot === 'function' ? source.getSnapshot() : null
      const byId = rows && rows.byId ? rows.byId : {}
      return ids
        .map((sid) => {
          const row = byId[sid]
          return {
            id: sid,
            title: row ? row.displayTitle || row.title || String(sid) : String(sid),
            blank: Boolean(row && row.blank),
            updatedAt: row && typeof row.updatedAt === 'number' ? row.updatedAt : 0,
          }
        })
        .sort((left, right) => {
          if (left.blank !== right.blank) return left.blank ? 1 : -1
          return right.updatedAt - left.updatedAt
        })
    }

    // `ctx.workspaces.list` is the Host-authoritative snapshot the sidebar reads.
    function readWorkspaceList() {
      const service = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('workspaces') : null
      const source = service && service.list
      if (!source || typeof source.getSnapshot !== 'function') return []
      const snapshot = source.getSnapshot()
      const items = snapshot && Array.isArray(snapshot.items) ? snapshot.items : []
      return items
        .filter((item) => item && item.workspaceId && item.path)
        .map((item) => ({
          id: item.workspaceId,
          title: item.title || item.path,
          path: item.path,
          sessions: sessionsOf(item),
        }))
    }

    // HH:mm for today, M-D otherwise; the host sends epoch milliseconds.
    function shortTime(value) {
      if (!value) return ''
      const stamp = value < 1e12 ? value * 1000 : value
      const date = new Date(stamp)
      if (Number.isNaN(date.getTime())) return ''
      const pad = (part) => String(part).padStart(2, '0')
      if (date.toDateString() === new Date().toDateString()) return pad(date.getHours()) + ':' + pad(date.getMinutes())
      return pad(date.getMonth() + 1) + '-' + pad(date.getDate())
    }

    function openWorkspaceMenu() {
      const items = readWorkspaceList()
      const current = items.find((item) => item.path === uiStore.get().root)
      wsStore.set({ open: true, items, expanded: current ? { [current.id]: true } : {} })
    }

    function closeWorkspaceMenu() {
      wsStore.set({ open: false })
    }

    function toggleWorkspace(id) {
      wsStore.set((s) => ({ expanded: { ...s.expanded, [id]: !s.expanded[id] } }))
    }

    async function openWorkspaceItem(item) {
      // Prefer the newest real session, so t('welcome.openWorkspace') shows a conversation when
      // one exists instead of the empty new-session screen.
      const latest = item.sessions.find((session) => !session.blank) || item.sessions[0]
      if (latest) {
        await openSessionItem(item, latest)
        return
      }
      wsStore.set({ open: false })
      try {
        await get('browse', { path: item.path })
      } catch (error) {
        setMessage(t('msg.workspaceUnavailable', { path: item.path, error: error.message }))
        return
      }
      // Ask after the async preflight: edits typed while it was in flight are
      // covered, and a cancelled dialog has not cleared anything yet.
      if (editorStore.get().tabs.some((tab) => isDirty(tab)) && !window.confirm(t('dialog.switchWorkspace'))) return
      const token = ++workspaceSwitchToken
      discardTabDrafts(editorStore.get().tabs, uiStore.get().root)
      uiStore.set({ root: item.path })
      treeStore.set({ entries: {}, loading: {}, expanded: {} })
      editorStore.set({ tabs: [], active: null })
      setMessage(t('msg.openingWorkspace', { title: item.title }))
      await refreshTree()
      if (token !== workspaceSwitchToken) return
      await expandFirstLevel(item.path)
      if (token !== workspaceSwitchToken) return
      await followWorkspace(item.id, item.title, item.path)
    }

    async function openSessionItem(item, session) {
      wsStore.set({ open: false })
      try {
        await get('browse', { path: item.path })
      } catch (error) {
        setMessage(t('msg.workspaceUnavailable', { path: item.path, error: error.message }))
        return
      }
      if (editorStore.get().tabs.some((tab) => isDirty(tab)) && !window.confirm(t('dialog.switchSession'))) return
      const token = ++workspaceSwitchToken
      discardTabDrafts(editorStore.get().tabs, uiStore.get().root)
      uiStore.set({ root: item.path })
      treeStore.set({ entries: {}, loading: {}, expanded: {} })
      editorStore.set({ tabs: [], active: null })
      setMessage(t('msg.openingSession', { title: session.blank ? t('msg.newSessionOf', { title: item.title }) : session.title }))
      await refreshTree()
      if (token !== workspaceSwitchToken) return
      await expandFirstLevel(item.path)
      if (token !== workspaceSwitchToken) return
      await followSession(session.id, session.title, item.path)
    }

    // Switching the IDE root. The app's own workspace service is the authority:
    // `create({ path })` resolves an existing workspace or registers a new one,
    // so a folder picked here also shows up in the sidebar.
    async function applyRoot(rawPath) {
      const path = String(rawPath || '').trim()
      if (!path) return
      const dirtyBefore = editorStore.get().tabs.some((tab) => isDirty(tab))
      const epochBefore = editEpoch
      if (dirtyBefore && !window.confirm(t('dialog.switchFolder'))) return
      pickerStore.set({ busy: true })
      let registered = null
      try {
        registered = await registerWorkspace(path)
      } catch (error) {
        // Invalid folder, or the workspace service refused: nothing switches.
        setMessage(t('msg.switchFailed', { error: error.message }))
        pickerStore.set({ busy: false })
        return
      }
      // If the user typed while registerWorkspace was in flight, the earlier
      // acceptance no longer covers the new dirty state.
      const dirtyNow = editorStore.get().tabs.some((tab) => isDirty(tab))
      if (dirtyNow && (!dirtyBefore || editEpoch !== epochBefore) && !window.confirm(t('dialog.switchFolder'))) {
        pickerStore.set({ busy: false })
        return
      }
      const token = ++workspaceSwitchToken
      closePicker()
      discardTabDrafts(editorStore.get().tabs, uiStore.get().root)
      uiStore.set({ root: path })
      treeStore.set({ entries: {}, loading: {}, expanded: {} })
      editorStore.set({ tabs: [], active: null })
      const title = registered && registered.workspace ? registered.workspace.title || path : path
      const prefixKey = !registered ? 'msg.switchedFolder' : registered.created ? 'msg.createdWorkspace' : 'msg.switchedWorkspace'
      setMessage(t(prefixKey, { title }))
      pickerStore.set({ busy: false })
      await refreshTree()
      if (token !== workspaceSwitchToken) return
      await expandFirstLevel(path)
      if (token !== workspaceSwitchToken) return
      // Bring the conversation along: the app switches to a session that belongs
      // to this workspace, exactly like clicking it in the sidebar. Without this
      // the tree moved but the right pane stayed in the old workspace.
      // WorkspaceView carries `workspaceId` (see the controller projection), not
      // `id`; reading the wrong field silently skipped the session switch.
      const view = registered && registered.workspace ? registered.workspace : null
      const workspaceId = view ? view.workspaceId || view.id : null
      if (!workspaceId) {
        if (view) setMessage(t('msg.noWorkspaceId', { title }))
        return
      }
      // A folder that is already a workspace with history opens its newest real
      // session: landing on a fresh blank draft is what made t('welcome.openFolder') look
      // like it dropped the conversation on the floor.
      const latest = sessionsOf(view).find((session) => !session.blank)
      if (token !== workspaceSwitchToken) return
      if (latest) await followSession(latest.id, latest.title, path)
      else await followWorkspace(workspaceId, title, path)
    }

    // Wait for the app to mount the session that belongs to the new workspace.
    async function waitForNewSession(previous) {
      for (let tries = 0; tries < 18; tries += 1) {
        const sid = resolveSessionId()
        if (sid && sid !== previous) return sid
        await new Promise((resolve) => window.setTimeout(resolve, 120))
      }
      return resolveSessionId()
    }

    // Switching workspace or session has to move the app, not just the tree.
    // Both actions hand the conversation DOM back first, navigate, then reopen
    // the IDE around whatever session is mounted afterwards.
    async function reopenAround(action, label, path) {
      const uiWorkspace = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('uiWorkspace') : null
      if (!uiWorkspace) {
        setMessage(t('msg.noUiWorkspace', { label }))
        return
      }
      const wasOpen = uiStore.get().open
      const previous = uiStore.get().sessionId
      try {
        // Hand the conversation DOM back first: a node moved out of the old
        // workspace would otherwise survive the switch inside our pane. The
        // caller already asked about unsaved tabs, so there is no second prompt
        // here - a "cancel" at this point used to be ignored while the app
        // navigated away and openIde dropped the tabs anyway.
        if (wasOpen && !closeIde(true)) return
        await action(uiWorkspace)
        const next = await waitForNewSession(previous)
        if (wasOpen) {
          await openIde(next || undefined)
          // A brand-new workspace has no session yet, so openIde fell back to
          // the old cwd: pin the tree back to the folder the user picked.
          if (uiStore.get().root !== path) {
            uiStore.set({ root: path })
            await refreshTree()
            await expandFirstLevel(path)
          }
        }
        setMessage(t('msg.switched', { label }))
      } catch (error) {
        if (wasOpen && !uiStore.get().open) void openIde()
        setMessage(t('msg.followFailed', { error: error.message }))
      }
    }

    async function followWorkspace(workspaceId, title, path) {
      await reopenAround(async (uiWorkspace) => {
        if (typeof uiWorkspace.openWorkspace !== 'function') throw new Error(t('err.noOpenWorkspace'))
        // The workspace list is fed by a stream, so a workspace created a moment
        // ago can still be "unknown" to openWorkspace for a few frames.
        let lastError = null
        for (let attempt = 0; attempt < 8; attempt += 1) {
          try {
            await uiWorkspace.openWorkspace(workspaceId)
            return
          } catch (error) {
            lastError = error
            if (!/unknown workspace/i.test(String(error && error.message))) throw error
            await new Promise((resolve) => window.setTimeout(resolve, 150))
          }
        }
        throw lastError || new Error('workspace did not open')
      }, title, path)
    }

    async function followSession(sessionId, title, path) {
      if (uiStore.get().open && uiStore.get().sessionId === sessionId) {
        setMessage(t('msg.alreadyThere', { title }))
        return
      }
      await reopenAround(async (uiWorkspace) => {
        if (typeof uiWorkspace.openSession !== 'function') throw new Error(t('err.noOpenSession'))
        uiWorkspace.openSession(sessionId)
        // openSession kicks navigation; give the frame a beat to swap the node.
        await new Promise((resolve) => window.setTimeout(resolve, 120))
      }, title, path)
    }

    // The workspace service is optional: without it the IDE still browses the
    // folder, it just cannot register it as a workspace.
    async function registerWorkspace(path) {
      const service = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('workspaces') : null
      if (!service || typeof service.create !== 'function') return null
      const result = await service.create({ path })
      if (!result) return null
      return result.workspace ? result : { workspace: result, created: false }
    }

    // Native folder dialog when the shell offers one; `supported: false` tells
    // the caller to fall back to the in-IDE browser.
    async function pickFolder() {
      const bridge = typeof globalThis !== 'undefined' ? globalThis.__DSH_DIRECTORY_PICKER__ : null
      try {
        if (bridge && typeof bridge.pick === 'function') return { supported: true, path: await bridge.pick() }
        const uiWorkspace = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('uiWorkspace') : null
        if (uiWorkspace && typeof uiWorkspace.pickDirectory === 'function') {
          return { supported: true, path: await uiWorkspace.pickDirectory() }
        }
      } catch (error) {
        setMessage(t('msg.pickFolderFailed', { error: error.message }))
        return { supported: false, path: null }
      }
      return { supported: false, path: null }
    }

    async function chooseFolder() {
      const picked = await pickFolder()
      if (!picked.supported) {
        openPicker()
        return
      }
      if (picked.path) await applyRoot(picked.path)
    }

    // Entering the IDE should show structure, not one column of closed folders:
    // the first level opens itself, capped so a wide repo cannot fan out.
    async function expandFirstLevel(root) {
      const entries = treeStore.get().entries[root] || []
      const dirs = entries.filter((entry) => entry.dir).slice(0, 12)
      if (!dirs.length) return
      const expanded = { ...treeStore.get().expanded }
      for (const dir of dirs) expanded[dir.path] = true
      treeStore.set({ expanded })
      await loadDirs(dirs.map((dir) => dir.path), false, 4)
    }
