// @section 18c-sheetview
// @needs React, h
    /* ------------------------------------------------------------ spreadsheets */

    const SHEET_ROW_PX = 24

    function columnName(index) {
      let name = ''
      let value = index + 1
      while (value > 0) {
        const rest = (value - 1) % 26
        name = String.fromCharCode(65 + rest) + name
        value = Math.floor((value - 1) / 26)
      }
      return name
    }

    // Text width in a proportional UI font: ~7px per ASCII glyph, ~12px per CJK
    // one. The cap keeps a long paragraph from pushing every column off screen.
    function sheetTextWidth(text) {
      let width = 0
      for (const char of String(text)) width += char.codePointAt(0) > 0x2e80 ? 12 : 7
      return width
    }

    function sheetWidths(rows, cols) {
      const widths = new Array(cols).fill(56)
      const limit = Math.min(rows.length, 400)
      for (let row = 0; row < limit; row += 1) {
        const line = rows[row]
        if (!line) continue
        for (let col = 0; col < cols; col += 1) {
          const cell = line[col]
          if (!cell || cell.h) continue
          const text = typeof cell === 'string' ? cell : cell.v == null ? '' : cell.v
          if (!text) continue
          const width = Math.min(380, Math.max(56, sheetTextWidth(text) + 18))
          if (width > widths[col]) widths[col] = width
        }
      }
      return widths
    }

    function sheetCell(cell) {
      if (typeof cell === 'string') return { v: cell }
      return cell || null
    }

    // A window step only adds/removes a few rows. Memoised rows let React reuse
    // the untouched ones instead of rebuilding thousands of <td> elements on
    // every scroll boundary.
    function SheetRowInner(props) {
      const line = props.line || []
      const cols = props.cols
      const cells = []
      for (let col = 0; col < cols; col += 1) {
        const cell = sheetCell(line[col])
        // A covered cell of a merged range is dropped, not drawn empty: the
        // span on the anchor already occupies this slot.
        if (cell && cell.h) continue
        const style = {}
        if (cell && cell.bg) style.background = '#' + cell.bg
        if (cell && cell.b) style.fontWeight = 600
        if (cell && cell.i) style.fontStyle = 'italic'
        const numeric = cell && cell.t === 'n'
        const align = cell && cell.al ? (cell.al === 'c' ? 'center' : 'right') : numeric ? 'right' : undefined
        if (align) style.textAlign = align
        const text = cell ? String(cell.v == null ? '' : cell.v) : ''
        cells.push(
          h(
            'td',
            {
              key: col,
              className: 'dide-sheet-cell' + (numeric ? ' dide-sheet-num' : '') + (cell && cell.t === 'e' ? ' dide-sheet-err' : ''),
              style: Object.keys(style).length ? style : undefined,
              colSpan: cell && cell.cs ? cell.cs : undefined,
              rowSpan: cell && cell.rs ? cell.rs : undefined,
              // Cells are clipped to their column width; the tooltip is how the
              // rest of a long value stays reachable.
              title: text.length > 12 ? text : undefined,
            },
            text,
          ),
        )
      }
      return h(
        'tr',
        { className: 'dide-sheet-row' },
        h('th', { className: 'dide-sheet-rowhead', scope: 'row' }, String(props.rowIndex + 1)),
        cells,
      )
    }
    const SheetRow = React.memo(SheetRowInner)
    const SheetHeader = React.memo(function SheetHeader(props) {
      return h(
        'tr',
        null,
        h('th', { className: 'dide-sheet-corner' }, ''),
        Array.from({ length: props.cols }, (_, index) =>
          h('th', { key: index, className: 'dide-sheet-colhead' }, columnName(index)),
        ),
      )
    })

    // One grid for both readers: .xlsx arrives as a cell model, CSV is parsed in
    // the renderer into the same shape. Rows are virtualised - a 2000-row sheet
    // is 48k pixels of table and only the visible window is mounted.
    function SpreadsheetGrid(props) {
      const sheet = props.sheet
      const rows = sheet.rows || []
      const cols = sheet.cols || 0
      // Column widths walk up to 400 rows; scrolling re-renders this component on
      // every animation frame, so the walk is done once per sheet instead.
      const widths = React.useMemo(
        () => (sheet.widths && sheet.widths.length === cols ? sheet.widths : sheetWidths(rows, cols)),
        [sheet, rows, cols],
      )
      const wrapRef = React.useRef(null)
      const [win, setWin] = React.useState({ start: 0, end: 62 })
      useRememberedScroll(wrapRef, props.memoryPath || '', props.memorySlot || 'sheet')

      const measure = () => {
        const node = wrapRef.current
        if (!node) return
        const viewport = node.clientHeight || 600
        const start = Math.max(0, Math.floor(node.scrollTop / SHEET_ROW_PX) - 6)
        const end = Math.min(rows.length, start + Math.ceil(viewport / SHEET_ROW_PX) + 12)
        setWin((current) => (current.start === start && current.end === end ? current : { start: start, end: end }))
      }

      React.useEffect(() => {
        measure()
      }, [sheet, rows.length, cols])

      React.useEffect(() => {
        const node = wrapRef.current
        if (!node) return undefined
        let frame = 0
        const onScroll = () => {
          if (frame) return
          frame = window.requestAnimationFrame(() => {
            frame = 0
            measure()
          })
        }
        node.addEventListener('scroll', onScroll, { passive: true })
        return () => {
          node.removeEventListener('scroll', onScroll)
          if (frame) window.cancelAnimationFrame(frame)
        }
      }, [rows.length])

      if (!cols || !rows.length) {
        return h(
          'div',
          { className: 'dide-binary' },
          h(Icon, { name: 'sheet' }),
          h('div', { className: 'dide-binary-title' }, t('sheet.empty')),
          h('div', { className: 'dide-binary-sub' }, props.subtitle || ''),
        )
      }

      const rowNodes = []
      if (win.start > 0) {
        rowNodes.push(
          h(
            'tr',
            { key: 'gap-top', className: 'dide-sheet-gap' },
            h('td', {
              colSpan: cols + 1,
              style: { height: win.start * SHEET_ROW_PX + 'px', padding: 0, border: 0 },
            }),
          ),
        )
      }
      for (let row = win.start; row < win.end; row += 1) {
        const line = rows[row] || []
        rowNodes.push(
          h(SheetRow, { key: row, rowIndex: row, line: line, cols: cols }),
        )
      }
      if (win.end < rows.length) {
        rowNodes.push(
          h(
            'tr',
            { key: 'gap-bottom', className: 'dide-sheet-gap' },
            h('td', {
              colSpan: cols + 1,
              style: { height: (rows.length - win.end) * SHEET_ROW_PX + 'px', padding: 0, border: 0 },
            }),
          ),
        )
      }

      return h(
        'div',
        { className: 'dide-sheet-wrap', ref: wrapRef },
        h(
          'table',
          { className: 'dide-sheet-table' },
          h(
            'colgroup',
            null,
            h('col', { style: { width: '48px' } }),
            widths.map((width, index) => h('col', { key: index, style: { width: width + 'px' } })),
          ),
          h(
            'thead',
            null,
            h(SheetHeader, { cols: cols }),
          ),
          h('tbody', null, rowNodes),
        ),
      )
    }

    function SheetView(props) {
      const tab = props.tab
      const sheets = tab.sheets || []
      const [active, setActive] = React.useState(() => {
        const saved = recallView(tab.path, 'sheetActive')
        const index = Number(saved && saved.index)
        return Number.isInteger(index) && index >= 0 ? index : 0
      })
      const index = Math.min(Math.max(active, 0), Math.max(0, sheets.length - 1))
      React.useEffect(() => {
        rememberView(tab.path, 'sheetActive', { index: index })
      }, [tab.path, index])
      const sheet = sheets[index]
      if (!sheet) {
        return h(
          'div',
          { className: 'dide-binary' },
          h(Icon, { name: 'sheet' }),
          h('div', { className: 'dide-binary-title' }, t('sheet.empty')),
          h('div', { className: 'dide-binary-sub' }, `${tab.name} · ${((tab.size || 0) / 1024).toFixed(1)} KB`),
        )
      }
      return h(
        'div',
        { className: 'dide-sheet' },
        sheets.length > 1
          ? h(
              'div',
              { className: 'dide-sheet-tabs' },
              sheets.map((item, sheetIndex) =>
                h(
                  'button',
                  {
                    key: item.name + sheetIndex,
                    type: 'button',
                    className: 'dide-sheet-tab' + (sheetIndex === index ? ' is-on' : ''),
                    onClick: () => setActive(sheetIndex),
                  },
                  item.name,
                ),
              ),
            )
          : null,
        h(SpreadsheetGrid, {
          sheet: sheet,
          subtitle: `${sheet.name} · ${(sheet.rows || []).length} × ${sheet.cols || 0}`,
          memoryPath: tab.path,
          memorySlot: 'sheet:' + index,
        }),
        tab.truncated ? h('div', { className: 'dide-sheet-note' }, t('sheet.truncated')) : null,
      )
    }

    // CSV/TSV: quoted fields, doubled quotes, CRLF. Caps match the xlsx reader so
    // the same grid can draw either.
    function parseDelimited(text, delimiter) {
      const rows = []
      let row = []
      let field = ''
      let quoted = false
      for (let index = 0; index < text.length; index += 1) {
        const char = text[index]
        if (quoted) {
          if (char === '"') {
            if (text[index + 1] === '"') {
              field += '"'
              index += 1
            } else {
              quoted = false
            }
          } else {
            field += char
          }
          continue
        }
        if (char === '"') quoted = true
        else if (char === delimiter) {
          row.push(field)
          field = ''
        } else if (char === '\n') {
          row.push(field)
          rows.push(row)
          row = []
          field = ''
          if (rows.length >= 5000) break
        } else if (char !== '\r') {
          field += char
        }
      }
      if (field || row.length) {
        row.push(field)
        rows.push(row)
      }
      let cols = 0
      for (const line of rows) if (line.length > cols) cols = line.length
      cols = Math.min(cols, 120)
      return { rows, cols }
    }

    function CsvView(props) {
      const tab = props.tab
      const delimiter = tab.ext === 'csv' ? ',' : '\t'
      const model = React.useMemo(() => parseDelimited(tab.text || '', delimiter), [tab.text, delimiter])
      const rows = React.useMemo(() => model.rows.map((line) => line.slice(0, model.cols)), [model])
      // A fresh object every render would defeat the width memo inside the grid.
      const sheet = React.useMemo(() => ({ rows: rows, cols: model.cols }), [rows, model.cols])
      return h(
        'div',
        { className: 'dide-sheet' },
        h(SpreadsheetGrid, {
          sheet: sheet,
          subtitle: `${rows.length} × ${model.cols}`,
          memoryPath: tab.path,
          memorySlot: 'csv',
        }),
      )
    }
