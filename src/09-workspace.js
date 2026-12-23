// @section 09-workspace
// @needs pickerStore, uiStore
    /* ------------------------------------------------------------- workspace */

    // Only the newest picker navigation may publish entries. Closing the picker
    // or clicking another folder invalidates an older request still in flight.
    let pickerRequest = 0

    // Parent directory for the picker; keeps Windows drive roots ("C:\") intact.
    function parentPath(path) {
      if (!path) return ''
      const trimmed = path.replace(/[\\/]+$/, '')
      const cut = Math.max(trimmed.lastIndexOf('\\'), trimmed.lastIndexOf('/'))
      if (cut < 0) return path
      const up = trimmed.slice(0, cut)
      if (!up) return path
      return /^[a-zA-Z]:$/.test(up) ? up + '\\' : up
    }

    async function loadPickerDir(dir) {
      const seq = ++pickerRequest
      pickerStore.set({ path: dir, loading: true, error: '' })
      try {
        const data = await get('browse', { path: dir })
        if (seq !== pickerRequest) return
        pickerStore.set({ entries: (data.entries || []).filter((entry) => entry.dir), loading: false })
      } catch (error) {
        if (seq !== pickerRequest) return
        pickerStore.set({ entries: [], loading: false, error: error.message })
      }
    }

    async function openPicker() {
      const seq = ++pickerRequest
      pickerStore.set({ open: true, entries: [], error: '' })
      // The IDE may not have a root yet (no session bound); start the browser at
      // the Host's idea of the working directory instead of an empty path.
      let start = uiStore.get().root || ''
      if (!start) {
        try {
          const info = await get('session', {})
          if (seq !== pickerRequest) return
          start = info.cwd || ''
        } catch {
          if (seq !== pickerRequest) return
          start = ''
        }
      }
      if (start) await loadPickerDir(start)
      else pickerStore.set({ loading: false, error: t('common.untitledRoot') })
    }

    function closePicker() {
      pickerRequest += 1
      pickerStore.set({ open: false })
    }
