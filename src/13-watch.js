// @section 13-watch
// @needs editorStore, uiStore
    /* --------------------------------------------------------- external edits */

    async function reloadTab(path) {
      const tab = editorStore.get().tabs.find((item) => item.path === path)
      try {
        // A PDF or a .docx has no text body to refresh: the version token (and,
        // for a PDF, the URL the frame points at) is all that moves.
        if (tab && tab.kind === 'pdf') {
          const info = await get('stat', { path })
          patchTab(path, () => ({ version: info.version, url: rawUrl(path, info.version), size: info.size, stale: false }))
          setMessage(t('msg.reloaded', { name: nameOf(path) }))
          return
        }
        if (tab && tab.kind === 'docx') {
          const data = await get('docx', { path })
          patchTab(path, () => ({
            version: data.version,
            size: data.size,
            blocks: Array.isArray(data.blocks) ? data.blocks : [],
            images: data.images || 0,
            truncated: Boolean(data.truncated),
            stale: false,
          }))
          setMessage(t('msg.reloaded', { name: nameOf(path) }))
          return
        }
        if (tab && tab.kind === 'sheet') {
          const data = await get('sheet', { path })
          patchTab(path, () => ({
            version: data.version,
            size: data.size,
            sheets: Array.isArray(data.sheets) ? data.sheets : [],
            truncated: Boolean(data.truncated),
            stale: false,
          }))
          setMessage(t('msg.reloaded', { name: nameOf(path) }))
          return
        }
        const data = await get('file', { path })
        const text = data.binary ? '' : data.text
        patchTab(path, () => ({
          text,
          saved: text,
          version: data.version,
          encoding: data.encoding || 'utf-8',
          truncated: Boolean(data.truncated),
          loaded: data.loaded || text.length,
          bytes: data.bytes || 0,
          stale: false,
        }))
        setMessage(t('msg.reloaded', { name: nameOf(path) }))
      } catch (error) {
        setMessage(t('msg.reloadFailed', { error: error.message }))
      }
    }

    // Agent edits land on disk while the editor is open. One batched version
    // probe per tick (instead of one `stat` per tab) keeps the cost flat as tabs
    // accumulate, and a hidden page skips the tick entirely.
    let watchTimer = 0
    function startFileWatch() {
      window.clearInterval(watchTimer)
      watchTimer = window.setInterval(async () => {
        if (document.hidden || !uiStore.get().open) return
        const tabs = editorStore
          .get()
          .tabs.filter(
            (tab) =>
              tab.version &&
              (tab.kind === 'text' ||
                tab.kind === 'markdown' ||
                tab.kind === 'pdf' ||
                tab.kind === 'docx' ||
                tab.kind === 'sheet'),
          )
        if (!tabs.length) return
        let versions
        try {
          versions = (await postTo('stats', { paths: tabs.map((tab) => tab.path) })).versions
        } catch {
          /* scope moved or the host restarted: the next tick retries */
          return
        }
        for (const tab of tabs) {
          const next = versions ? versions[tab.path] : null
          if (!next || next === tab.version) continue
          if (isDirty(tab)) patchTab(tab.path, () => ({ stale: true }))
          else await reloadTab(tab.path)
        }
      }, 4000)
    }
