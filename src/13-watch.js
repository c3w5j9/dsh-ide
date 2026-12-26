// @section 13-watch
// @needs editorStore, uiStore
    /* --------------------------------------------------------- external edits */

    async function reloadTab(path, expectedVersion) {
      const tab = editorStore.get().tabs.find((item) => item.path === path)
      if (!tab) return false
      // A background reload must not overwrite edits typed while its request was
      // in flight. Explicit reloads (no expectedVersion) still discard the buffer
      // after their own confirmation.
      const stillValid = () => {
        const live = editorStore.get().tabs.find((item) => item.path === path)
        if (!live) return null
        if (!expectedVersion) return live
        if (live.version !== expectedVersion || isDirty(live)) {
          if (!live.stale) patchTab(path, () => ({ stale: true }))
          return null
        }
        return live
      }
      try {
        // A PDF or a .docx has no text body to refresh: the version token (and,
        // for a PDF, the URL the frame points at) is all that moves.
        if (tab.kind === 'pdf') {
          const info = await get('stat', { path })
          if (!stillValid()) return false
          patchTab(path, () => ({ version: info.version, url: rawUrl(path, info.version), size: info.size, stale: false }))
          setMessage(t('msg.reloaded', { name: nameOf(path) }))
          return true
        }
        if (tab.kind === 'docx') {
          const data = await get('docx', { path })
          if (!stillValid()) return false
          patchTab(path, () => ({
            version: data.version,
            size: data.size,
            blocks: Array.isArray(data.blocks) ? data.blocks : [],
            images: data.images || 0,
            truncated: Boolean(data.truncated),
            stale: false,
          }))
          setMessage(t('msg.reloaded', { name: nameOf(path) }))
          return true
        }
        if (tab.kind === 'sheet') {
          const data = await get('sheet', { path })
          if (!stillValid()) return false
          patchTab(path, () => ({
            version: data.version,
            size: data.size,
            sheets: Array.isArray(data.sheets) ? data.sheets : [],
            truncated: Boolean(data.truncated),
            stale: false,
          }))
          setMessage(t('msg.reloaded', { name: nameOf(path) }))
          return true
        }
        const data = await get('file', { path })
        if (!stillValid()) return false
        const rawText = data.binary ? '' : data.text
        const eol = detectEol(rawText)
        const text = normalizeEol(rawText)
        let previewBase = ''
        if (tab && tab.kind === 'html') {
          try {
            const info = await get('preview', { path })
            if (info && typeof info.base === 'string' && info.base.startsWith('/dsh-ide/preview/')) previewBase = info.base
          } catch {
            /* keep the existing base; a stale token is refreshed on the next reload */
          }
        }
        patchTab(path, () => ({
          text,
          saved: text,
          eol: eol,
          version: data.version,
          encoding: data.encoding || 'utf-8',
          truncated: Boolean(data.truncated),
          loaded: data.loaded || text.length,
          bytes: data.bytes || 0,
          stale: false,
          ...(previewBase ? { previewBase: previewBase } : {}),
        }))
        // Reloading explicitly discards the buffer (and any draft of it).
        removeDraft(uiStore.get().root || '', path)
        setMessage(t('msg.reloaded', { name: nameOf(path) }))
        return true
      } catch (error) {
        setMessage(t('msg.reloadFailed', { error: error.message }))
        return false
      }
    }

    // Agent edits land on disk while the editor is open. One batched version
    // probe per tick (instead of one `stat` per tab) keeps the cost flat as tabs
    // accumulate, and a hidden page skips the tick entirely.
    let watchTimer = 0
    let watchBusy = false
    let watchAbort = null
    let watchRun = 0
    function stopFileWatch() {
      window.clearInterval(watchTimer)
      watchTimer = 0
      if (watchAbort) {
        watchAbort.abort()
        watchAbort = null
      }
      watchRun += 1
      watchBusy = false
    }
    function startFileWatch() {
      stopFileWatch()
      const run = watchRun
      watchTimer = window.setInterval(async () => {
        if (watchBusy || run !== watchRun || document.hidden || !uiStore.get().open) return
        const tabs = editorStore
          .get()
          .tabs.filter(
            (tab) =>
              tab.version &&
              (tab.kind === 'text' ||
                tab.kind === 'markdown' ||
                tab.kind === 'html' ||
                tab.kind === 'pdf' ||
                tab.kind === 'docx' ||
                tab.kind === 'sheet'),
          )
        if (!tabs.length) return
        watchBusy = true
        const controller = typeof AbortController === 'function' ? new AbortController() : null
        watchAbort = controller
        try {
          let versions
          try {
            // The Host caps one stats call at 64 paths; a page with more tabs used
            // to leave everything past the cap unwatched for good. Batches of 60
            // keep a little room around that ceiling.
            versions = {}
            for (let index = 0; index < tabs.length; index += 60) {
              const batch = tabs.slice(index, index + 60)
              const data = await postTo(
                'stats',
                { paths: batch.map((tab) => tab.path) },
                controller ? { signal: controller.signal } : undefined,
              )
              Object.assign(versions, data.versions || {})
            }
          } catch (error) {
            /* scope moved, aborted or the host restarted: the next tick retries */
            return
          }
          if (run !== watchRun) return
          const current = editorStore.get()
          const activePath = current.active
          const changed = []
          for (const tab of tabs) {
            const live = current.tabs.find((item) => item.path === tab.path)
            if (!live) continue
            const next = versions[live.path]
            // null means the file is gone (or no longer reachable): that is an
            // external change too, so the tab must stop pretending it is fine.
            if (!next) {
              if (!live.stale) patchTab(live.path, () => ({ stale: true }))
              continue
            }
            if (next === live.version) continue
            if (isDirty(live)) {
              patchTab(live.path, () => ({ stale: true }))
              continue
            }
            changed.push({ path: live.path, version: live.version })
          }
          if (!changed.length) return
          // The active document is refreshed first, then at most two at a time
          // so a batch of changed previews cannot pile long parses together.
          changed.sort((left, right) => Number(right.path === activePath) - Number(left.path === activePath))
          let next = 0
          if (activePath && changed[0].path === activePath) {
            await reloadTab(activePath, changed[0].version)
            next = 1
          }
          for (let index = next; index < changed.length; index += 2) {
            if (run !== watchRun) return
            await Promise.all(changed.slice(index, index + 2).map((item) => reloadTab(item.path, item.version)))
          }
        } finally {
          if (watchAbort === controller) watchAbort = null
          if (run === watchRun) watchBusy = false
        }
      }, 4000)
    }
