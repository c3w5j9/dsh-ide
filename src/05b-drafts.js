// @section 05b-drafts
// @needs draftStore, editorStore, uiStore
    /* ---------------------------------------------------------- unsaved drafts */

    // >>> testable:drafts
    // Unsaved text is mirrored to localStorage while a tab is dirty. The file on
    // disk is never touched here: this is only the crash / accidental reload net.
    const DRAFT_PREFIX = 'dsh-ide:draft:v1:'
    const DRAFT_MAX_CHARS = 2 * 1024 * 1024
    const DRAFT_TOTAL_CHARS = 4 * 1024 * 1024
    const DRAFT_MAX_ITEMS = 30
    const DRAFT_DEBOUNCE_MS = 450
    let draftTimer = 0
    // Set only after an explicit reload confirmation so beforeunload does not
    // ask the same question a second time.
    let dirtyUnloadAllowed = false

    function draftStorage() {
      try {
        return window.localStorage
      } catch {
        return null
      }
    }

    function draftKey(root, path) {
      return DRAFT_PREFIX + encodeURIComponent(String(root || '') + '\n' + String(path || ''))
    }

    function readDraft(root, path) {
      const storage = draftStorage()
      if (!storage || !root || !path) return null
      try {
        const raw = storage.getItem(draftKey(root, path))
        if (!raw) return null
        const draft = JSON.parse(raw)
        if (!draft || typeof draft !== 'object' || typeof draft.text !== 'string') return null
        if (draft.root !== root || draft.path !== path) return null
        return draft
      } catch {
        return null
      }
    }

    function removeDraft(root, path) {
      const storage = draftStorage()
      if (!storage || !root || !path) return
      try {
        storage.removeItem(draftKey(root, path))
      } catch {
        /* storage can be unavailable in private mode */
      }
    }

    function listDrafts(storage) {
      const rows = []
      if (!storage) return rows
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index)
        if (!key || !key.startsWith(DRAFT_PREFIX)) continue
        try {
          const raw = storage.getItem(key) || ''
          const value = JSON.parse(raw)
          if (value && typeof value === 'object') rows.push({ key, raw, value })
        } catch {
          /* ignore a malformed entry, it will not match any workspace */
        }
      }
      return rows
    }

    // `rows` is already parsed (once per flush). Only metadata and the raw JSON
    // string are needed here, so pruning never re-parses every draft payload.
    function pruneDraftRows(storage, rows, keepKey, incomingChars) {
      const candidates = rows.filter((row) => row.key !== keepKey)
      let total = incomingChars
      let count = candidates.length + 1
      for (const row of candidates) total += row.raw.length
      candidates.sort((left, right) => (Number(left.value.at) || 0) - (Number(right.value.at) || 0))
      const survivors = []
      for (const row of candidates) {
        if (total <= DRAFT_TOTAL_CHARS && count <= DRAFT_MAX_ITEMS) {
          survivors.push(row)
          continue
        }
        storage.removeItem(row.key)
        total -= row.raw.length
        count -= 1
      }
      return survivors
    }

    function draftPayload(tab, root) {
      if (tab.text.length > DRAFT_MAX_CHARS) return null
      const value = {
        root,
        path: tab.path,
        text: tab.text,
        version: tab.version || '',
        at: Date.now(),
        eol: tab.eol || '\n',
      }
      const raw = JSON.stringify(value)
      return raw.length > DRAFT_MAX_CHARS ? null : { payload: raw, value: value }
    }

    function writeDraft(tab, root) {
      if (!root || !tab || typeof tab.path !== 'string' || !tab.path) return false
      if (typeof tab.text !== 'string' || !isDirty(tab) || !isTextTab(tab) || !isWritable(tab)) {
        removeDraft(root, tab.path)
        return true
      }
      const built = draftPayload(tab, root)
      if (!built) {
        // An older, shorter draft is stale now: never resurrect it as if it were
        // the latest edit, just decline this backup.
        removeDraft(root, tab.path)
        return false
      }
      const storage = draftStorage()
      if (!storage) return false
      const key = draftKey(root, tab.path)
      try {
        const rows = listDrafts(storage)
        pruneDraftRows(storage, rows, key, built.payload.length)
        storage.setItem(key, built.payload)
        return true
      } catch {
        try {
          storage.removeItem(key)
        } catch {
          /* nothing else to do */
        }
        return false
      }
    }

    function flushDraftBackups() {
      if (draftTimer) {
        window.clearTimeout(draftTimer)
        draftTimer = 0
      }
      const root = uiStore.get().root || ''
      const tabs = editorStore.get().tabs || []
      if (!root) {
        draftStore.set({ savedAt: 0, error: '' })
        return { saved: 0, failed: 0 }
      }
      const storage = draftStorage()
      // Enumerate and JSON.parse every stored draft once for the whole flush.
      // Previously each dirty tab re-parsed every draft in localStorage.
      let rows = storage ? listDrafts(storage) : []
      const keep = new Set()
      let saved = 0
      let failed = 0
      for (const tab of tabs) {
        if (!tab || !isDirty(tab) || !isTextTab(tab) || !isWritable(tab) || typeof tab.text !== 'string') continue
        const key = draftKey(root, tab.path)
        keep.add(key)
        const built = draftPayload(tab, root)
        if (!built || !storage) {
          removeDraft(root, tab.path)
          rows = rows.filter((row) => row.key !== key)
          failed += 1
          continue
        }
        try {
          rows = pruneDraftRows(storage, rows, key, built.payload.length)
          storage.setItem(key, built.payload)
          rows.push({ key, raw: built.payload, value: built.value })
          saved += 1
        } catch {
          try {
            storage.removeItem(key)
          } catch {
            /* nothing else to do */
          }
          rows = rows.filter((row) => row.key !== key)
          failed += 1
        }
      }
      if (storage) {
        for (const row of rows) {
          if (!row.value || row.value.root !== root || keep.has(row.key)) continue
          try {
            storage.removeItem(row.key)
          } catch {
            /* ignore */
          }
        }
      }
      draftStore.set({ savedAt: saved ? Date.now() : 0, error: failed ? 'failed' : '' })
      return { saved, failed }
    }

    function scheduleDraftBackup() {
      if (draftTimer) window.clearTimeout(draftTimer)
      draftTimer = window.setTimeout(() => {
        draftTimer = 0
        flushDraftBackups()
      }, DRAFT_DEBOUNCE_MS)
    }

    function cancelDraftBackup() {
      if (draftTimer) window.clearTimeout(draftTimer)
      draftTimer = 0
    }

    function discardTabDrafts(tabs, root) {
      const workspace = root || uiStore.get().root || ''
      if (!workspace || !Array.isArray(tabs)) return
      for (const tab of tabs) {
        if (tab && typeof tab.path === 'string') removeDraft(workspace, tab.path)
      }
    }

    function dirtyTabCount() {
      const tabs = editorStore.get().tabs || []
      let count = 0
      for (const tab of tabs) if (isDirty(tab)) count += 1
      return count
    }
    // <<< testable:drafts
