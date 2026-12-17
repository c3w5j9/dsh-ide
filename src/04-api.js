// @section 04-api
// @needs API, uiStore
    /* -------------------------------------------------------------------- api */

    // Every request names a scope, never a free directory: the Host resolves the
    // root from its own workspace registry and only accepts a literal path when
    // it canonicalises to a workspace the app already knows. `sid` rides along
    // as the fallback the caller cannot forge.
    function scopeFields() {
      const root = uiStore.get().root || ''
      const sid = uiStore.get().sessionId || resolveSessionId() || ''
      if (root) return sid ? { root, sid } : { root }
      return sid ? { sid } : {}
    }

    // `<img src>` for a workspace file: the browser streams it straight from the
    // Host, so a 20MB screenshot never becomes a base64 string in the renderer.
    function rawUrl(path, version) {
      const query = new URLSearchParams({ ...scopeFields(), path: String(path) })
      if (version) query.set('v', version)
      return `${API}/raw?${query.toString()}`
    }

    async function get(op, params, options) {
      const query = new URLSearchParams()
      for (const [key, value] of Object.entries({ ...scopeFields(), ...(params || {}) })) {
        if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
      }
      const signal = options && options.signal
      const response = await fetch(`${API}/${op}?${query.toString()}`, {
        credentials: 'same-origin',
        ...(signal ? { signal } : {}),
      })
      const data = await response.json().catch(() => ({ ok: false, error: `HTTP ${response.status}` }))
      if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`)
      return data
    }

    async function postTo(op, payload, options) {
      const signal = options && options.signal
      const response = await fetch(`${API}/${op}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...scopeFields(), ...(payload || {}) }),
        ...(signal ? { signal } : {}),
      })
      const data = await response.json().catch(() => ({ ok: false, error: `HTTP ${response.status}` }))
      if (!response.ok || data.ok === false) {
        const error = new Error(data.error || `HTTP ${response.status}`)
        error.status = response.status
        error.version = data.version
        throw error
      }
      return data
    }

    const post = (payload) => postTo('write', payload)
