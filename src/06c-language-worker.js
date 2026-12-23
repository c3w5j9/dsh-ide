// @section 06c-language-worker
// @needs 
    /* ------------------------------------------------------- language worker */

    // Whole-document tokenisation runs in a dedicated worker so a large file
    // never blocks typing, scrolling or chat streaming. The worker is served by
    // the Host from the bundle generated out of 06b-language.js; if it cannot be
    // created (old Host / CSP), callers fall back to the synchronous builder.
    const LANGUAGE_WORKER_URL = '/dsh-ide/assets/language-worker.js'
    let languageWorker = null
    let languageWorkerBroken = false
    let languageWorkerSerial = 0
    let languageModelInflight = null
    const languageWorkerPending = new Map()

    // >>> testable:language-worker
    function hydrateLanguageModel(raw, text) {
      if (
        !raw ||
        !Array.isArray(raw.lineHtml) ||
        !raw.tokenStarts ||
        typeof raw.tokenStarts.length !== 'number' ||
        !raw.tokenEnds ||
        !raw.starts
      ) {
        throw new Error('language worker returned a malformed model')
      }
      const tokenNames = new Map()
      const nameIndexes = raw.nameIndexes || []
      const nameValues = raw.nameValues || []
      for (let index = 0; index < nameIndexes.length; index += 1) {
        tokenNames.set(nameIndexes[index], nameValues[index])
      }
      const defIndexes = raw.defIndexes || []
      const defScopeStarts = raw.defScopeStarts || []
      const defScopeEnds = raw.defScopeEnds || []
      const scopeByIndex = new Map()
      for (let index = 0; index < defIndexes.length; index += 1) {
        const start = defScopeStarts[index]
        const end = defScopeEnds[index]
        if (start >= 0 && end > start) scopeByIndex.set(defIndexes[index], { start: start, end: end })
      }
      return {
        compact: true,
        lang: raw.lang,
        textLength: raw.textLength,
        source: String(text || ''),
        lineHtml: raw.lineHtml,
        starts: raw.starts,
        tokenStarts: raw.tokenStarts,
        tokenEnds: raw.tokenEnds,
        tokenCls: raw.tokenCls,
        tokenRole: raw.tokenRole,
        tokenKind: raw.tokenKind,
        tokenFlags: raw.tokenFlags,
        clsDict: raw.clsDict || [''],
        roleDict: raw.roleDict || [''],
        kindDict: raw.kindDict || [''],
        tokenNames: tokenNames,
        scopeByIndex: scopeByIndex,
        defIndexes: defIndexes,
        defScopeStarts: defScopeStarts,
        defScopeEnds: defScopeEnds,
        definitions: null,
        idents: null,
        lines: null,
      }
    }
    // <<< testable:language-worker

    function failLanguageWorker(reason) {
      const pending = Array.from(languageWorkerPending.values())
      languageWorkerPending.clear()
      if (languageWorker) {
        try {
          languageWorker.terminate()
        } catch {
          /* already gone */
        }
        languageWorker = null
      }
      languageWorkerBroken = true
      for (const item of pending) {
        window.clearTimeout(item.timer)
        item.reject(reason instanceof Error ? reason : new Error(String(reason || 'language worker failed')))
      }
    }

    function languageWorkerClient() {
      if (languageWorkerBroken || typeof Worker !== 'function') return null
      if (languageWorker) return languageWorker
      try {
        const worker = new Worker(LANGUAGE_WORKER_URL)
        worker.onmessage = (event) => {
          const message = event.data || {}
          const item = languageWorkerPending.get(message.id)
          if (!item) return
          languageWorkerPending.delete(message.id)
          window.clearTimeout(item.timer)
          if (!message.ok || !message.model) {
            item.reject(new Error(message.error || 'language worker returned no model'))
            return
          }
          try {
            item.resolve(hydrateLanguageModel(message.model, item.text))
          } catch (error) {
            item.reject(error)
          }
        }
        worker.onerror = (event) => {
          failLanguageWorker(new Error((event && event.message) || 'language worker failed to load'))
        }
        worker.onmessageerror = () => failLanguageWorker(new Error('language worker message could not be decoded'))
        languageWorker = worker
      } catch {
        languageWorkerBroken = true
        return null
      }
      return languageWorker
    }

    function requestHighlightModel(text, lang) {
      // A jump triggered while the idle build is still in flight asks for the
      // same document/model: share that promise instead of queueing a duplicate
      // whole-file job and serialising the same token table twice.
      if (languageModelInflight && languageModelInflight.text === text && languageModelInflight.lang === lang) {
        return languageModelInflight.promise
      }
      const worker = languageWorkerClient()
      if (!worker) return Promise.resolve(highlightModelFor(text, lang))
      const id = ++languageWorkerSerial
      const promise = new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => {
          if (!languageWorkerPending.has(id)) return
          languageWorkerPending.delete(id)
          reject(new Error('language worker timed out'))
        }, 10000)
        languageWorkerPending.set(id, { resolve, reject, timer, text: text })
        try {
          worker.postMessage({ id, text, lang })
        } catch (error) {
          languageWorkerPending.delete(id)
          window.clearTimeout(timer)
          reject(error)
        }
      }).finally(() => {
        if (languageModelInflight && languageModelInflight.promise === promise) languageModelInflight = null
      })
      languageModelInflight = { text: text, lang: lang, promise: promise }
      return promise
    }
