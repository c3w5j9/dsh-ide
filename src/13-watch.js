// @section 13-watch
// @needs editorStore, uiStore
    /* --------------------------------------------------------- external edits */

    async function reloadTab(path) {
      try {
        const data = await get('file', { path })
        const text = data.binary ? '' : data.text
        patchTab(path, () => ({
          text,
          saved: text,
          version: data.version,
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
        const tabs = editorStore.get().tabs.filter((tab) => (tab.kind === 'text' || tab.kind === 'markdown') && tab.version)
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
