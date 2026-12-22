// @section 06-editor
// @needs editorStore, post, revealStore, uiStore
    /* ---------------------------------------------------------------- editor */

    function activeTab() {
      const state = editorStore.get()
      return state.tabs.find((tab) => tab.path === state.active) || null
    }

    function isDirty(tab) {
      return tab && tab.text !== tab.saved
    }

    function nameOf(path) {
      return path.split(/[\\/]/).pop() || path
    }

    function extOf(path) {
      const name = nameOf(path)
      const dot = name.lastIndexOf('.')
      return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
    }

    const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'svg'])
    const MD_EXTS = new Set(['md', 'markdown', 'mdx'])
    const PDF_EXTS = new Set(['pdf'])
    const DOCX_EXTS = new Set(['docx'])
    const SHEET_EXTS = new Set(['xlsx', 'xlsm'])
    // Delimited text stays a text tab: source in edit mode, grid in preview.
    const TABLE_TEXT_EXTS = new Set(['csv', 'tsv', 'tab'])
    // Old containers (.doc is OLE, .odt is another XML package): they keep the
    // "binary" notice instead of pretending to be previewable.
    const LEGACY_DOC_EXTS = new Set(['doc', 'rtf', 'odt', 'ppt', 'pptx'])
    const LEGACY_SHEET_EXTS = new Set(['xls'])

    // Only these two kinds have a text body: editing, saving, find and the
    // minimap all hang off this.
    function isTextTab(tab) {
      return Boolean(tab) && (tab.kind === 'text' || tab.kind === 'markdown')
    }

    // A text tab whose preview is a grid instead of highlighted source.
    function isTableText(tab) {
      return isTextTab(tab) && TABLE_TEXT_EXTS.has(tab.ext)
    }

    // A tab may hold text the editor is not allowed to write back: only the head
    // of a huge file, or a file decoded from GBK/UTF-16.
    function isWritable(tab) {
      if (!tab || tab.truncated) return false
      return !tab.encoding || tab.encoding === 'utf-8'
    }

    function tabIcon(tab) {
      if (!tab) return 'file'
      if (tab.kind === 'image') return 'image'
      if (tab.kind === 'markdown') return 'markdown'
      if (tab.kind === 'pdf') return 'pdf'
      if (tab.kind === 'docx') return 'docx'
      if (tab.kind === 'sheet') return 'sheet'
      return isTableText(tab) ? 'sheet' : 'file'
    }

    // The editor needs the document split into lines, plus each line's offset. That
    // costs one string per line, and it was being redone on every tab switch and
    // every keystroke. Entries are keyed by path and validated against the text
    // itself, so a cached document can never go stale.
    const documentCache = new Map()
    const DOCUMENT_CACHE_SIZE = 12

    // A stable small number per built document. The minimap keys its cached
    // glyph layer on this instead of on `text.length`: an edit that keeps the
    // length (a → b) left the old lines painted until the size changed.
    let documentSerial = 0
    const documentIds = new WeakMap()
    // The textarea tells us where the caret landed after an input event; using
    // that position avoids diffing the whole file character by character (which
    // was slower than splitting it). Consumed by the next buildDocument call and
    // only trusted when the suffix after the edited line still matches.
    const editHints = new Map()
    function setEditHint(path, text, caret) {
      editHints.set(path, { text, caret })
      if (editHints.size > 16) editHints.delete(editHints.keys().next().value)
    }

    function docId(doc) {
      if (!doc) return 0
      if (!documentIds.has(doc)) {
        documentSerial += 1
        documentIds.set(doc, documentSerial)
      }
      return documentIds.get(doc)
    }

    function buildDocument(tab) {
      const text = tab ? tab.text : ''
      const path = tab ? tab.path : ''
      const cached = documentCache.get(path)
      if (cached && cached.text === text) return cached.doc
      const hint = editHints.get(path)
      if (hint) editHints.delete(path)

      // Typing inside one logical line is by far the common edit. With the caret
      // from the input event we can rebuild just that line and shift the starts
      // after it, instead of splitting and re-scanning the whole file on every
      // keystroke.
      if (hint && hint.text === text && cached && cached.doc && cached.text && text) {
        const oldText = cached.text
        const oldDoc = cached.doc
        const caret = Math.max(0, Math.min(text.length, Number(hint.caret) || 0))
        const lineStart = text.lastIndexOf('\n', caret - 1) + 1
        let rowIndex = -1
        let low = 0
        let high = oldDoc.starts.length - 1
        while (low <= high) {
          const mid = (low + high) >> 1
          if (oldDoc.starts[mid] === lineStart) {
            rowIndex = mid
            break
          }
          if (oldDoc.starts[mid] < lineStart) low = mid + 1
          else high = mid - 1
        }
        if (rowIndex >= 0 && oldDoc.rows.length && oldDoc.starts.length === oldDoc.rows.length) {
          const lineEnd = text.indexOf('\n', caret)
          const newNextStart = lineEnd < 0 ? text.length : lineEnd + 1
          const oldNextStart = rowIndex + 1 < oldDoc.starts.length ? oldDoc.starts[rowIndex + 1] : oldText.length
          const sameSuffixLength = text.length - newNextStart === oldText.length - oldNextStart
          const suffix = text.slice(newNextStart)
          const prefix = text.slice(0, lineStart)
          const sameSuffix =
            sameSuffixLength &&
            (suffix.length === 0 ? oldNextStart === oldText.length : oldText.endsWith(suffix))
          // Both sides of the edited line must be unchanged. Checking only the
          // suffix would accept a multi-line replacement whose caret lands on
          // its last line, or a stale caret on an unchanged later line.
          const samePrefix = lineStart === 0 || oldText.startsWith(prefix)
          // Adding or removing the newline at the end of the last row leaves an
          // empty suffix on both sides, so compare the row-count shape too.
          const sameRowShape = (lineEnd >= 0) === (rowIndex + 1 < oldDoc.starts.length)
          const oldRow = oldDoc.rows[rowIndex]
          if (sameRowShape && sameSuffix && samePrefix && typeof oldRow === 'string') {
            const nextRow = lineEnd < 0 ? text.slice(lineStart) : text.slice(lineStart, lineEnd)
            // An identical line means the real change is elsewhere (or a stale
            // caret landed on a later row); let the full rebuild handle it.
            if (nextRow !== oldRow) {
              const rows = oldDoc.rows.slice()
              rows[rowIndex] = nextRow
              const starts = oldDoc.starts.slice()
              const shift = text.length - oldText.length
              for (let index = rowIndex + 1; index < starts.length; index += 1) starts[index] += shift
              let longest = oldDoc.longest
              if (nextRow.length > longest || oldRow.length === longest) {
                longest = 0
                for (let index = 0; index < rows.length; index += 1) {
                  if (rows[index].length > longest) longest = rows[index].length
                }
              }
              const lineCount = rows.length
              const plainMode = text.length > 2000000 || lineCount > 20000 || (longest > 8000 && text.length > 400000)
              if (!plainMode) {
                const doc = { text, rows, starts, plainMode: false, longest, lineCount }
                documentCache.set(path, { text, doc })
                return doc
              }
            }
          }
        }
      }

      // One pass with no allocations decides whether highlighting is affordable:
      // line count and the longest line. `longest` then sizes the paint layer wide
      // enough for horizontal scrolling, so it is measured over every line.
      let lineCount = text ? 1 : 0
      let longest = 0
      let lineStart = 0
      // Line starts are cheap (one number per line) and let the wrapped-text
      // reader slice a visible line on demand. plainMode previously kept no
      // line table at all, which forced any virtualised plain renderer to
      // split the whole document again.
      const starts = []
      if (text) starts.push(0)
      for (let index = 0; index < text.length; index += 1) {
        if (text.charCodeAt(index) !== 10) continue
        const length = index - lineStart
        if (length > longest) longest = length
        lineCount += 1
        lineStart = index + 1
        starts.push(lineStart)
      }
      if (text && text.length - lineStart > longest) longest = text.length - lineStart

      // Only genuinely huge dumps lose highlighting; a 24KB HTML file with one long
      // minified line must keep its colours. The line ceiling is separate: the
      // highlight layer stops at 20000 lines, so past that the transparent textarea
      // would draw over nothing.
      // Highlighting is the point of the editor, so even a 7000-line file keeps it:
      // the measured cost of scrolling it is the browser painting, not this layer.
      // Only absurd sizes drop to plain.
      const plainMode = Boolean(
        tab && (text.length > 2000000 || lineCount > 20000 || (longest > 8000 && text.length > 400000)),
      )

      let rows = []
      if (!plainMode && text) {
        rows = text.split('\n')
      }
      const doc = { text, rows, starts, plainMode, longest, lineCount: Math.max(rows.length || lineCount, 1) }

      documentCache.set(path, { text, doc })
      if (documentCache.size > DOCUMENT_CACHE_SIZE) {
        const oldest = documentCache.keys().next().value
        documentCache.delete(oldest)
      }
      return doc
    }

    // >>> testable:doc-line
    // One line's text for either document flavour. Highlighted documents keep
    // their split rows; plainMode keeps only line starts and slices the line on
    // demand, so a 40k-line log never becomes 40k strings just to draw a screen.
    function docLineText(doc, index) {
      if (!doc || index < 0) return ''
      if (doc.rows && index < doc.rows.length) return doc.rows[index]
      if (!doc.starts || doc.starts[index] === undefined) return ''
      const start = doc.starts[index]
      const end = index + 1 < doc.starts.length ? doc.starts[index + 1] - 1 : doc.text.length
      return doc.text.slice(start, Math.max(start, end))
    }
    // <<< testable:doc-line

    async function openFile(path) {
      const state = editorStore.get()
      if (state.tabs.some((tab) => tab.path === path)) {
        editorStore.set({ active: path })
        return
      }
      setMessage(t('msg.opening', { name: nameOf(path) }))
      const ext = extOf(path)
      if (IMAGE_EXTS.has(ext)) {
        try {
          // The browser loads the bytes itself: no base64 round trip through the
          // renderer, and the version token keeps the cache honest after an
          // external edit.
          const info = await get('stat', { path })
          if (info.size > 24 * 1024 * 1024) {
            setMessage(t('msg.imageTooLarge', { size: (info.size / 1048576).toFixed(1) }))
            return
          }
          const tab = {
            path,
            name: nameOf(path),
            ext: ext,
            kind: 'image',
            text: '',
            saved: '',
            mode: 'preview',
            version: info.version,
            url: rawUrl(path, info.version),
            size: info.size,
          }
          editorStore.set((s) => ({ tabs: [...s.tabs.filter((item) => item.path !== path), tab], active: path }))
          setMessage('')
        } catch (error) {
          setMessage(t('msg.imageFailed', { error: error.message }))
        }
        return
      }
      if (PDF_EXTS.has(ext)) {
        try {
          // Served by /raw as application/pdf, so Chromium's own viewer does the
          // page layout: nothing to parse here, and the version token keeps the
          // frame honest after an external edit.
          const info = await get('stat', { path })
          if (info.size > 24 * 1024 * 1024) {
            setMessage(t('msg.pdfTooLarge', { size: (info.size / 1048576).toFixed(1) }))
            return
          }
          const tab = {
            path,
            name: nameOf(path),
            ext: ext,
            kind: 'pdf',
            text: '',
            saved: '',
            mode: 'preview',
            version: info.version,
            url: rawUrl(path, info.version),
            size: info.size,
          }
          editorStore.set((s) => ({ tabs: [...s.tabs.filter((item) => item.path !== path), tab], active: path }))
          setMessage('')
        } catch (error) {
          setMessage(t('msg.openFailed', { error: error.message }))
        }
        return
      }
      if (DOCX_EXTS.has(ext)) {
        try {
          // The Host unzips word/document.xml and returns blocks; a .docx is a
          // package, so the renderer gets a document model instead of markup.
          const data = await get('docx', { path })
          const tab = {
            path,
            name: nameOf(path),
            ext: ext,
            kind: 'docx',
            text: '',
            saved: '',
            mode: 'preview',
            version: data.version,
            size: data.size,
            blocks: Array.isArray(data.blocks) ? data.blocks : [],
            images: data.images || 0,
            truncated: Boolean(data.truncated),
          }
          editorStore.set((s) => ({ tabs: [...s.tabs.filter((item) => item.path !== path), tab], active: path }))
          setMessage(data.truncated ? t('msg.docxTruncated') : '')
        } catch (error) {
          // The op itself is new: a Host that predates 0.7.0 answers 404
          // "unknown op docx", and "重启 DSH" is the whole fix - say so instead
          // of echoing the endpoint error.
          const detail = String((error && error.message) || '')
          setMessage(
            /unknown op|HTTP 404/i.test(detail)
              ? t('msg.docxNeedsRestart')
              : t('msg.docxFailed', { name: nameOf(path), error: detail }),
          )
        }
        return
      }
      if (SHEET_EXTS.has(ext)) {
        try {
          // Same split as .docx: the Host owns the package format, the renderer
          // gets a grid model with values already formatted (dates, percents,
          // thousands separators).
          const data = await get('sheet', { path })
          const tab = {
            path,
            name: nameOf(path),
            ext: ext,
            kind: 'sheet',
            text: '',
            saved: '',
            mode: 'preview',
            version: data.version,
            size: data.size,
            sheets: Array.isArray(data.sheets) ? data.sheets : [],
            truncated: Boolean(data.truncated),
          }
          editorStore.set((s) => ({ tabs: [...s.tabs.filter((item) => item.path !== path), tab], active: path }))
          setMessage(data.truncated ? t('msg.sheetTruncated') : '')
        } catch (error) {
          const detail = String((error && error.message) || '')
          setMessage(
            /unknown op|HTTP 404/i.test(detail)
              ? t('msg.sheetNeedsRestart')
              : t('msg.sheetFailed', { name: nameOf(path), error: detail }),
          )
        }
        return
      }
      try {
        const data = await get('file', { path })
        if (data.binary) {
          // A NUL byte in the head means "show a notice", not "draw a blank tab".
          const tab = {
            path,
            name: nameOf(path),
            ext: ext,
            kind: 'binary',
            text: '',
            saved: '',
            mode: 'preview',
            bytes: data.bytes || 0,
          }
          editorStore.set((s) => ({ tabs: [...s.tabs.filter((item) => item.path !== path), tab], active: path }))
          setMessage(
            LEGACY_SHEET_EXTS.has(ext)
              ? t('msg.legacySheet', { name: nameOf(path) })
              : LEGACY_DOC_EXTS.has(ext)
                ? t('msg.legacyDoc', { name: nameOf(path) })
                : t('msg.binaryHidden', { name: nameOf(path) }),
          )
          return
        }
        const tab = {
          path,
          name: nameOf(path),
          ext: ext,
          kind: MD_EXTS.has(ext) ? 'markdown' : 'text',
          text: data.text,
          saved: data.text,
          version: data.version,
          // The Host reports what it decoded with. Anything but UTF-8 stays
          // read-only: writing it back would silently re-encode the file.
          encoding: data.encoding || 'utf-8',
          truncated: Boolean(data.truncated),
          loaded: data.loaded || (data.text ? data.text.length : 0),
          bytes: data.bytes || 0,
          // Markdown opens rendered, exactly like the VSCode preview, with the
          // eye button switching to the source.
          mode: MD_EXTS.has(ext) ? 'preview' : 'edit',
        }
        // A dirty buffer backed up before a crash or reload wins over the disk
        // copy, but stays dirty (text !== saved). If the disk changed meanwhile,
        // reuse the existing stale banner so saving cannot silently clobber it.
        const root = uiStore.get().root || ''
        const draft = readDraft(root, path)
        let draftRestored = false
        if (draft && isWritable(tab) && draft.text !== data.text) {
          tab.text = draft.text
          draftRestored = true
          if (draft.version && draft.version !== data.version) tab.stale = true
        }
        if (draft && !draftRestored) removeDraft(root, path)
        editorStore.set((s) => ({ tabs: [...s.tabs.filter((item) => item.path !== path), tab], active: path }))
        // The encoding notice belongs to the banner and the status bar; a toast
        // here only repeated it in the error colour.
        if (draftRestored) {
          let when = ''
          try {
            when = new Date(draft.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          } catch {
            when = ''
          }
          setMessage(t('msg.draftRestored', { name: nameOf(path), time: when }))
        } else {
          setMessage(
            data.truncated
              ? t('msg.truncated', { loaded: (data.loaded / 1048576).toFixed(1), total: (data.bytes / 1048576).toFixed(1) })
              : '',
          )
        }
      } catch (error) {
        setMessage(t('msg.openFailed', { error: error.message }))
      }
    }

    function closeTab(path) {
      const tab = editorStore.get().tabs.find((item) => item.path === path)
      if (isDirty(tab) && !window.confirm(t('dialog.closeDirty', { name: tab.name }))) return
      if (tab) discardTabDrafts([tab])
      editorStore.set((s) => {
        const tabs = s.tabs.filter((item) => item.path !== path)
        const active = s.active === path ? (tabs.length ? tabs[tabs.length - 1].path : null) : s.active
        return { tabs, active }
      })
    }

    let tabDragPath = null

    function reorderTabs(from, to) {
      if (!from || !to || from === to) return
      editorStore.set((state) => {
        const tabs = [...state.tabs]
        const fromIndex = tabs.findIndex((tab) => tab.path === from)
        const toIndex = tabs.findIndex((tab) => tab.path === to)
        if (fromIndex < 0 || toIndex < 0) return {}
        const [moved] = tabs.splice(fromIndex, 1)
        tabs.splice(toIndex, 0, moved)
        return { tabs }
      })
    }

    function closeOtherTabs(keepPath) {
      const dirty = editorStore.get().tabs.filter((tab) => tab.path !== keepPath && isDirty(tab))
      if (dirty.length && !window.confirm(t('dialog.closeTabsDirty', { count: dirty.length }))) return
      discardTabDrafts(editorStore.get().tabs.filter((tab) => tab.path !== keepPath))
      editorStore.set((state) => ({ tabs: state.tabs.filter((tab) => tab.path === keepPath), active: keepPath }))
    }

    function closeAllTabs() {
      const dirty = editorStore.get().tabs.filter((tab) => isDirty(tab))
      if (dirty.length && !window.confirm(t('dialog.closeTabsDirty', { count: dirty.length }))) return
      discardTabDrafts(editorStore.get().tabs)
      editorStore.set({ tabs: [], active: null })
    }

    function patchTab(path, patch) {
      editorStore.set((s) => ({
        tabs: s.tabs.map((tab) => (tab.path === path ? { ...tab, ...patch(tab) } : tab)),
      }))
    }

    async function saveTab(path, quiet) {
      const tab = editorStore.get().tabs.find((item) => item.path === path)
      if (!tab) return false
      // An image or binary tab has no editable body; writing it back would
      // truncate the file to zero bytes. Say so instead of swallowing Ctrl+S.
      if (tab.kind !== 'text' && tab.kind !== 'markdown') {
        if (!quiet) setMessage(t('msg.saveNotText', { name: tab.name }))
        return false
      }
      // A truncated tab only holds the head of the file; saving it would delete
      // everything past MAX_READ_BYTES, so the write is refused outright.
      if (tab.truncated) {
        if (!quiet) setMessage(t('msg.truncatedLocked', { name: tab.name, loaded: (tab.loaded / 1048576).toFixed(1) }))
        return false
      }
      // A GBK/UTF-16 file was decoded for display; writing UTF-8 back would
      // change the file's encoding behind the user's back.
      if (tab.encoding && tab.encoding !== 'utf-8') {
        if (!quiet) setMessage(t('msg.encodingReadOnly', { encoding: tab.encoding }))
        return false
      }
      // The Host caps the request body at 9MB. JSON escaping can push an 8MB
      // file past that, and the user would only see an opaque "body too large"
      // after the save silently did nothing.
      if (JSON.stringify(tab.text).length > 9 * 1024 * 1024 - 4096) {
        if (!quiet) setMessage(t('msg.saveTooLarge', { name: tab.name }))
        return false
      }
      const savingText = tab.text
      uiStore.set({ busy: true })
      try {
        const data = await post({ path, text: savingText, version: tab.version })
        // Only the exact text that was sent counts as saved. Typing during the
        // request must leave the tab dirty instead of marking newer edits clean.
        patchTab(path, (item) =>
          item.text === savingText ? { saved: savingText, version: data.version, stale: false } : { version: data.version },
        )
        const now = editorStore.get().tabs.find((item) => item.path === path)
        if (!isDirty(now)) removeDraft(uiStore.get().root || '', path)
        if (!quiet) setMessage(t('msg.saved', { name: tab.name }))
        return true
      } catch (error) {
        if (error.status === 409) {
          patchTab(path, () => ({ version: null }))
          if (!quiet) setMessage(t('msg.staleWarn', { name: tab.name }))
        } else {
          if (!quiet) setMessage(t('msg.saveFailed', { error: error.message }))
        }
        return false
      } finally {
        uiStore.set({ busy: false })
      }
    }

    async function saveAllTabs() {
      const dirty = editorStore.get().tabs.filter((tab) => isDirty(tab))
      if (!dirty.length) {
        setMessage(t('msg.noDirty'))
        return { saved: 0, failed: 0 }
      }
      uiStore.set({ busy: true })
      let saved = 0
      let failed = 0
      for (const tab of dirty) {
        if (!isTextTab(tab) || !isWritable(tab)) {
          failed += 1
          continue
        }
        if (await saveTab(tab.path, true)) saved += 1
        else failed += 1
      }
      uiStore.set({ busy: false })
      setMessage(failed ? t('msg.saveAllPartial', { saved, failed }) : t('msg.saveAllDone', { saved }))
      return { saved, failed }
    }

    // Discard only this tab's in-memory edits. If the disk moved underneath a
    // dirty tab, prefer the real disk copy over the stale pre-edit baseline.
    async function revertTab(path) {
      const tab = editorStore.get().tabs.find((item) => item.path === path)
      if (!tab || !isDirty(tab)) return false
      if (!window.confirm(t('dialog.revertDirty', { name: tab.name }))) return false
      const root = uiStore.get().root || ''
      if (tab.stale) {
        await reloadTab(path)
        const now = editorStore.get().tabs.find((item) => item.path === path)
        if (!isDirty(now)) removeDraft(root, path)
        return true
      }
      patchTab(path, () => ({ text: tab.saved, stale: false }))
      removeDraft(root, path)
      setMessage(t('msg.reverted', { name: tab.name }))
      return true
    }

    function requestLineReveal(path, line, col) {
      const tab = editorStore.get().tabs.find((item) => item.path === path)
      if (!tab || !isTextTab(tab)) return false
      if (editorStore.get().active !== path) editorStore.set({ active: path })
      if (tab.mode !== 'edit') patchTab(path, () => ({ mode: 'edit' }))
      revealStore.set({
        path,
        line: Math.max(1, Math.floor(Number(line) || 1)),
        col: Math.max(1, Math.floor(Number(col) || 1)),
        nonce: (revealStore.get().nonce || 0) + 1,
      })
      return true
    }
