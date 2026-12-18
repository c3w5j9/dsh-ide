// @section 25-status
// @needs caretStore, draftStore, editorStore, h, revStore, uiStore, undoStore
    const LANG_NAMES = {
      js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', jsx: 'JavaScript',
      ts: 'TypeScript', tsx: 'TypeScript', json: 'JSON', md: 'Markdown',
      html: 'HTML', htm: 'HTML', css: 'CSS', scss: 'SCSS', less: 'Less',
      py: 'Python', sh: 'Shell', bash: 'Shell', ps1: 'PowerShell',
      yml: 'YAML', yaml: 'YAML', toml: 'TOML', rs: 'Rust', go: 'Go',
      java: 'Java', c: 'C', h: 'C', cpp: 'C++', cc: 'C++', hpp: 'C++',
      sql: 'SQL', xml: 'XML', svg: 'SVG', vue: 'Vue', txt: t('status.plain'),
    }

    function langName(filePath) {
      const ext = extOf(filePath || '')
      return LANG_NAMES[ext] || (ext ? ext.toUpperCase() : t('status.plain'))
    }

    // Caret position feeds the status bar and is refreshed on keyup/click/select.
    // Slicing and splitting the whole document for each of those three events was
    // the cost; the line index now comes out of the document's own line starts
    // (binary search, O(log n)). Only plainMode - where no offsets are built -
    // falls back to a character scan that resumes from the previous offset.
    let caretScan = { text: '', at: 0, line: 1, lastBreak: -1 }
    function updateCaret(node, tab) {
      if (!node) return
      const text = tab && typeof tab.text === 'string' ? tab.text : ''
      const at = typeof node.selectionStart === 'number' ? node.selectionStart : 0
      const doc = tab ? buildDocument(tab) : null
      let line
      let lastBreak
      if (doc && doc.starts && doc.starts.length) {
        const index = Math.max(0, Math.min(doc.starts.length - 1, lineIndexAt(doc.starts, at)))
        line = index + 1
        lastBreak = doc.starts[index] - 1
      } else {
        const cached = caretScan
        if (cached.text === text && cached.at <= at) {
          line = cached.line
          lastBreak = cached.lastBreak
          for (let index = cached.at; index < at; index += 1) {
            if (text.charCodeAt(index) === 10) {
              line += 1
              lastBreak = index
            }
          }
        } else {
          line = 1
          lastBreak = -1
          for (let index = 0; index < at; index += 1) {
            if (text.charCodeAt(index) === 10) {
              line += 1
              lastBreak = index
            }
          }
        }
        caretScan = { text, at, line, lastBreak }
      }
      const col = at - lastBreak
      const end = typeof node.selectionEnd === 'number' ? node.selectionEnd : at
      const sel = Math.abs(end - at)
      const prev = caretStore.get()
      if (prev.line !== line || prev.col !== col || prev.sel !== sel) caretStore.set({ line, col, sel })
    }

    /* A deliberately small markdown renderer: headings, fenced code, lists,
       quotes, rules, tables and the inline spans a note actually uses. */
    function renderInline(text, keyPrefix, blocks) {
      const nodes = []
      const pattern = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\)/g
      let cursor = 0
      let hit = pattern.exec(text)
      let index = 0
      const push = (node) => nodes.push(node)
      while (hit) {
        if (hit.index > cursor) push(text.slice(cursor, hit.index))
        const key = keyPrefix + '-' + index++
        if (hit[1] !== undefined) push(h('code', { key: key }, hit[1]))
        else if (hit[2] !== undefined) push(h('strong', { key: key }, hit[2]))
        else if (hit[3] !== undefined) push(h('em', { key: key }, hit[3]))
        else if (hit[4] !== undefined) push(h('a', { key: key, href: hit[5], target: '_blank', rel: 'noreferrer' }, hit[4]))
        cursor = hit.index + hit[0].length
        hit = pattern.exec(text)
      }
      if (cursor < text.length) push(text.slice(cursor))
      return nodes.length ? nodes : [text]
    }

    function renderMarkdown(text) {
      const lines = String(text || '').split('\n')
      const blocks = []
      let index = 0
      let key = 0
      const nextKey = () => 'md' + key++

      while (index < lines.length) {
        const line = lines[index]

        if (/^```/.test(line)) {
          const body = []
          index += 1
          while (index < lines.length && !/^```/.test(lines[index])) {
            body.push(lines[index])
            index += 1
          }
          index += 1
          blocks.push(h('pre', { key: nextKey() }, h('code', null, body.join('\n'))))
          continue
        }

        const heading = /^(#{1,6})\s+(.*)$/.exec(line)
        if (heading) {
          const level = Math.min(6, heading[1].length)
          blocks.push(h('h' + level, { key: nextKey() }, renderInline(heading[2], 'h' + key, blocks)))
          index += 1
          continue
        }

        if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
          blocks.push(h('hr', { key: nextKey() }))
          index += 1
          continue
        }

        if (/^\s*\|/.test(line) && index + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[index + 1])) {
          const header = line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim())
          index += 2
          const rows = []
          while (index < lines.length && /^\s*\|/.test(lines[index])) {
            rows.push(lines[index].trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim()))
            index += 1
          }
          blocks.push(
            h(
              'table',
              { key: nextKey() },
              h('thead', null, h('tr', null, header.map((cell, cellIndex) => h('th', { key: 'th' + cellIndex }, renderInline(cell, 'th' + key, blocks))))),
              h('tbody', null, rows.map((row, rowIndex) =>
                h('tr', { key: 'tr' + rowIndex }, row.map((cell, cellIndex) => h('td', { key: 'td' + cellIndex }, renderInline(cell, 'td' + key, blocks)))),
              )),
            ),
          )
          continue
        }

        if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
          const ordered = /^\s*\d+[.)]\s+/.test(line)
          const items = []
          while (index < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[index])) {
            const body = lines[index].replace(/^\s*([-*+]|\d+[.)])\s+/, '')
            items.push(h('li', { key: nextKey() }, renderInline(body, 'li' + key, blocks)))
            index += 1
          }
          blocks.push(h(ordered ? 'ol' : 'ul', { key: nextKey() }, items))
          continue
        }

        if (/^\s*>/.test(line)) {
          const body = []
          while (index < lines.length && /^\s*>/.test(lines[index])) {
            body.push(lines[index].replace(/^\s*>\s?/, ''))
            index += 1
          }
          blocks.push(h('blockquote', { key: nextKey() }, renderInline(body.join(' '), 'bq' + key, blocks)))
          continue
        }

        if (!line.trim()) {
          index += 1
          continue
        }

        const paragraph = []
        while (index < lines.length && lines[index].trim() && !/^(#{1,6}\s|```|\s*\||\s*>|\s*([-*+]|\d+[.)])\s+)/.test(lines[index])) {
          paragraph.push(lines[index])
          index += 1
        }
        if (!paragraph.length) paragraph.push(lines[index++])
        blocks.push(h('p', { key: nextKey() }, renderInline(paragraph.join(' '), 'p' + key, blocks)))
      }

      return blocks
    }

    // Line count without a second split per render: the active tab's document is
    // already built (and cached) by the editor, and its count is exact - including
    // plainMode, where the scan still counts the newlines.
    function lineTotalOf(tab) {
      if (!tab || !isTextTab(tab) || !tab.text) return 0
      return buildDocument(tab).lineCount
    }

    function StatusBar() {
      const message = useStore(uiStore, (s) => s.message)
      const busy = useStore(uiStore, (s) => s.busy)
      const editor = useStore(editorStore)
      const caret = useStore(caretStore)
      const build = useStore(revStore)
      const undo = useStore(undoStore)
      const draft = useStore(draftStore, (s) => (s.error ? 'error' : s.savedAt ? 'saved' : ''))
      const tab = editor.tabs.find((item) => item.path === editor.active) || null
      const text = tab ? tab.text || '' : ''
      const anyDirty = editor.tabs.some((item) => isDirty(item))
      // Only a text tab has a caret and a character count; a document tab
      // reports what it is and how big it is instead of "共 0 行".
      const info = !tab
        ? { left: [t('tab.noFile')], right: build.rev ? ['rev ' + build.rev] : [] }
        : isTextTab(tab)
          ? {
              left: [
                t('status.caret', { line: caret.line, col: caret.col }),
                t('status.lines', { count: lineTotalOf(tab) }),
                t('status.chars', { count: text.length }),
                caret.sel ? t('status.selected', { value: caret.sel }) : '',
              ].filter(Boolean),
              right: [
                langName(tab.path),
                String(tab.encoding || 'utf-8').toUpperCase(),
                t('status.indent'),
                draft === 'saved' && anyDirty ? t('status.draftSaved') : '',
                build.rev ? 'rev ' + build.rev : '',
              ].filter(Boolean),
            }
          : {
              left: [tab.name],
              right: [
                tab.kind === 'image'
                  ? t('status.image')
                  : tab.kind === 'pdf'
                    ? 'PDF'
                    : tab.kind === 'docx'
                      ? 'DOCX'
                      : tab.kind === 'sheet'
                        ? String(tab.ext || 'xlsx').toUpperCase()
                        : t('status.binary'),
                Math.round((tab.size || tab.bytes || 0) / 1024) + ' KB',
                build.rev ? 'rev ' + build.rev : '',
              ].filter(Boolean),
            }
      // State that matters at a glance, as coloured chips instead of faint text.
      const badges = tab
        ? [
            isDirty(tab) ? { text: t('tab.dirty'), kind: 'warn' } : null,
            tab.stale ? { text: t('tab.stale'), kind: 'warn' } : null,
            tab.truncated ? { text: t('tab.readOnly'), kind: 'error' } : null,
            tab.mode === 'preview' ? { text: t('tab.preview'), kind: 'muted' } : null,
            draft === 'error' ? { text: t('tab.draftFailed'), kind: 'error' } : null,
          ].filter(Boolean)
        : []
      const left = info.left
      const right = info.right
      const group = (items, keyPrefix, className) =>
        h(
          'div',
          { className: className || 'dide-status-group' },
          items.map((item, index) =>
            h(
              'span',
              { key: keyPrefix + index, className: 'dide-status-item' },
              index ? h('span', { className: 'dide-status-sep' }, '·') : null,
              h('span', null, item),
            ),
          ),
        )
      return h(
        'div',
        { className: 'dide-status' },
        group(left, 'l'),
        h('span', { className: 'dide-status-spacer' }),
        badges.length
          ? h(
              'div',
              { className: 'dide-status-badges' },
              badges.map((badge) =>
                h('span', { key: badge.text, className: 'dide-badge dide-badge-' + badge.kind }, badge.text),
              ),
            )
          : null,
        message ? h('span', { className: 'dide-status-msg' }, busy ? t('status.busy') : message) : null,
        undo.entry
          ? h(
              'button',
              {
                type: 'button',
                className: 'dide-undo',
                title: t('msg.undoHint'),
                onClick: () => void undoDelete(),
              },
              t('msg.undo'),
            )
          : null,
        group(right, 'r', 'dide-status-group dide-status-group-right'),
      )
    }
