// @section 14-keys
// @needs 
    /* ------------------------------------------------------------ editor keys */

    const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' }

    function commentToken(ext) {
      if (['py', 'sh', 'bash', 'zsh', 'yml', 'yaml', 'toml', 'ps1', 'rb', 'conf', 'ini'].includes(ext)) return '#'
      if (ext === 'sql') return '--'
      return '//'
    }

    function escapeRegExp(value) {
      return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }

    function toggleComment(tab, node) {
      if (!tab) return
      const token = commentToken(tab.ext)
      const start = node.selectionStart
      const end = node.selectionEnd
      const from = tab.text.lastIndexOf('\n', start - 1) + 1
      let to = tab.text.indexOf('\n', end)
      if (to < 0) to = tab.text.length
      const block = tab.text.slice(from, to)
      const lines = block.split('\n')
      const meaningful = lines.filter((line) => line.trim())
      const commented = meaningful.length > 0 && meaningful.every((line) => line.trim().startsWith(token))
      const next = lines
        .map((line) => {
          if (!line.trim()) return line
          if (commented) return line.replace(new RegExp('^(\\s*)' + escapeRegExp(token) + ' ?'), '$1')
          return line.replace(/^(\s*)/, `$1${token} `)
        })
        .join('\n')
      const updated = tab.text.slice(0, from) + next + tab.text.slice(to)
      patchTab(tab.path, () => ({ text: updated }))
      window.requestAnimationFrame(() => {
        node.selectionStart = from
        node.selectionEnd = from + next.length
        updateCaret(node, updated)
      })
    }


