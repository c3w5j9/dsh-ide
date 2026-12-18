// @section 06a-edit-tools
// @needs 
    /* --------------------------------------------------- navigation & links */

    // >>> testable:edit-tools
    function parseGotoSpec(raw, maxLine) {
      const value = String(raw === undefined || raw === null ? '' : raw).trim()
      if (!value) return null
      const match = /^:?(\d+)(?:\s*[:：,]\s*(\d+))?$/.exec(value)
      if (!match) return null
      const line = Number(match[1])
      const col = match[2] === undefined ? 1 : Number(match[2])
      if (!Number.isSafeInteger(line) || !Number.isSafeInteger(col) || line < 1 || col < 1) return null
      const cap = Number.isFinite(maxLine) && maxLine > 0 ? Math.floor(maxLine) : line
      return { line: Math.min(line, cap), col }
    }

    // Converts a 1-based line/column to a textarea selection offset. The column
    // is clamped to the end of that line; an out-of-range line lands at EOF.
    function lineColumnToOffset(text, line, col) {
      const source = String(text || '')
      const targetLine = Math.max(1, Math.floor(Number(line) || 1))
      let index = 0
      let current = 1
      while (current < targetLine) {
        const nl = source.indexOf('\n', index)
        if (nl < 0) return source.length
        index = nl + 1
        current += 1
      }
      let end = source.indexOf('\n', index)
      if (end < 0) end = source.length
      if (end > index && source.charCodeAt(end - 1) === 13) end -= 1
      const column = Math.max(1, Math.floor(Number(col) || 1))
      return index + Math.min(column - 1, end - index)
    }

    function looksLikeTerminalPath(path) {
      if (/^file:\/\//i.test(path)) return true
      if (/^[A-Za-z]:[\\/]/.test(path)) return true
      if (/[\\/]/.test(path)) return true
      return /\.[A-Za-z][A-Za-z0-9_+-]*$/.test(path)
    }

    // `path:line`, `path:line:col`, Windows drive letters and file:// URLs.
    // Times like 12:34 and URL ports like example.com:8080 are rejected unless
    // the part before the suffix really looks like a path.
    function parseTerminalLocation(raw) {
      let value = String(raw === undefined || raw === null ? '' : raw).trim()
      if (value.length >= 2) {
        const first = value[0]
        if ((first === '"' || first === "'") && value[value.length - 1] === first) value = value.slice(1, -1)
      }
      if (!value) return null
      let match = /^(.+):(\d+):(\d+)$/.exec(value)
      let path
      let line
      let col
      if (match) {
        path = match[1]
        line = Number(match[2])
        col = Number(match[3])
      } else {
        match = /^(.+):(\d+)$/.exec(value)
        if (!match) return null
        path = match[1]
        line = Number(match[2])
        col = 1
      }
      if (!path || !Number.isSafeInteger(line) || !Number.isSafeInteger(col) || line < 1 || col < 1) return null
      if (/^[A-Za-z][A-Za-z0-9+.-]*:\/\//.test(path) && !/^file:\/\//i.test(path)) return null
      if (!looksLikeTerminalPath(path)) return null
      return { path, line, col }
    }

    // Scan one terminal row. Double/single quoted paths may contain spaces; raw
    // tokens cover the common compiler and stack-trace shapes. Trailing
    // punctuation from `(path:line:col),` is trimmed before parsing.
    function findTerminalLinks(text) {
      const source = String(text || '')
      const links = []
      const occupied = []
      const quotes = /(['"])([^'"\r\n]+)\1/g
      let quoted
      while ((quoted = quotes.exec(source))) {
        const content = quoted[2]
        const start = quoted.index + 1
        const end = start + content.length
        const loc = parseTerminalLocation(content)
        if (!loc) continue
        links.push({ ...loc, start, end })
        occupied.push([start, end])
      }
      const tokens = /[^\s"'`<>]+/g
      let token
      while ((token = tokens.exec(source))) {
        const raw = token[0]
        let lead = 0
        while (lead < raw.length && '([{'.includes(raw[lead])) lead += 1
        let trail = raw.length
        while (trail > lead && ')]}>,.;:'.includes(raw[trail - 1])) trail -= 1
        if (trail <= lead) continue
        const start = token.index + lead
        const end = token.index + trail
        if (occupied.some(([from, to]) => start < to && end > from)) continue
        if (links.some((link) => start < link.end && end > link.start)) continue
        const loc = parseTerminalLocation(raw.slice(lead, trail))
        if (!loc) continue
        links.push({ ...loc, start, end })
      }
      links.sort((left, right) => left.start - right.start)
      return links
    }

    function normalizeTerminalPath(path, sep) {
      const raw = String(path || '')
      const clean = (input, absolute) => {
        const parts = []
        for (const part of String(input).split(/[\\/]+/)) {
          if (!part || part === '.') continue
          if (part === '..') {
            if (parts.length && parts[parts.length - 1] !== '..') parts.pop()
            else if (!absolute) parts.push('..')
          } else {
            parts.push(part)
          }
        }
        return parts
      }
      if (sep === '\\') {
        const drive = /^[A-Za-z]:/.exec(raw)
        if (drive) {
          const rest = raw.slice(2)
          const absolute = /^[\\/]/.test(rest)
          return drive[0] + (absolute ? '\\' : '') + clean(rest, absolute).join('\\')
        }
        if (raw.startsWith('\\\\')) return '\\\\' + clean(raw.slice(2), true).join('\\')
        const absolute = raw.startsWith('\\')
        return (absolute ? '\\' : '') + clean(raw, absolute).join('\\')
      }
      const absolute = raw.startsWith('/')
      return (absolute ? '/' : '') + clean(raw, absolute).join('/')
    }

    // Relative terminal paths are resolved against the workspace root (not the
    // shell's current directory, which xterm does not expose portably).
    function resolveTerminalTarget(rawPath, root) {
      let path = String(rawPath || '').trim()
      if (!path) return ''
      if (/^file:\/\//i.test(path)) {
        try {
          const url = new URL(path)
          let pathname = decodeURIComponent(url.pathname)
          if (url.hostname && url.hostname !== 'localhost') pathname = '//' + url.hostname + pathname
          if (/^\/[A-Za-z]:\//.test(pathname)) pathname = pathname.slice(1)
          path = pathname
        } catch {
          return path
        }
      }
      const base = String(root || '')
      const windows = /^[A-Za-z]:[\\/]/.test(base) || base.includes('\\')
      if (windows && path.startsWith('//')) path = '\\\\' + path.slice(2)
      if (/^[A-Za-z]:[\\/]/.test(path) || path.startsWith('\\\\')) return normalizeTerminalPath(path, '\\')
      if (path.startsWith('/')) return normalizeTerminalPath(path, '/')
      if (!base) return windows ? normalizeTerminalPath(path, '\\') : normalizeTerminalPath(path, '/')
      if (windows) return normalizeTerminalPath(base.replace(/[\\/]+$/, '') + '\\' + path.replace(/\//g, '\\'), '\\')
      return normalizeTerminalPath(base.replace(/[\\/]+$/, '') + '/' + path.replace(/\\/g, '/'), '/')
    }

    // Map a terminal buffer line to text plus the 1-based cell column of every
    // character, so wide (CJK) characters keep xterm link ranges aligned.
    function terminalLineText(line) {
      if (!line) return { text: '', columns: [] }
      const width = typeof line.length === 'number' ? line.length : 0
      if (width > 0 && typeof line.getCell === 'function') {
        let text = ''
        const columns = []
        for (let col = 0; col < width; col += 1) {
          let cell = null
          try {
            cell = line.getCell(col)
          } catch {
            cell = null
          }
          if (!cell) continue
          let chars = ''
          try {
            chars = typeof cell.getChars === 'function' ? cell.getChars() : ''
          } catch {
            chars = ''
          }
          if (!chars) continue
          for (let index = 0; index < chars.length; index += 1) {
            text += chars[index]
            columns.push(col + 1)
          }
        }
        return { text, columns }
      }
      let plain = ''
      try {
        plain = typeof line.translateToString === 'function' ? line.translateToString(true) : ''
      } catch {
        plain = ''
      }
      const columns = []
      for (let index = 0; index < plain.length; index += 1) columns.push(index + 1)
      return { text: plain, columns }
    }

    function createTerminalLinkProvider(term, onActivate) {
      return {
        provideLinks(rowNumber, callback) {
          let line = null
          try {
            line = term.buffer.active.getLine(rowNumber - 1)
          } catch {
            line = null
          }
          if (!line) {
            callback(undefined)
            return
          }
          const row = terminalLineText(line)
          const links = []
          for (const hit of findTerminalLinks(row.text)) {
            const startX = row.columns[hit.start]
            const endX = row.columns[hit.end - 1]
            if (!startX || !endX) continue
            links.push({
              text: row.text.slice(hit.start, hit.end),
              range: { start: { x: startX, y: rowNumber }, end: { x: endX, y: rowNumber } },
              activate: () => onActivate(hit),
            })
          }
          callback(links.length ? links : undefined)
        },
      }
    }
    // <<< testable:edit-tools
