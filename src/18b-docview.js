// @section 18b-docview
// @needs h
    /* ------------------------------------------------------------- documents */

    // PDF goes straight to the renderer's own viewer: /raw already answers with
    // application/pdf, so paging, zoom and search are Chromium's, not ours.
    function PdfView(props) {
      const tab = props.tab
      return h(
        'div',
        { className: 'dide-pdf' },
        h('iframe', {
          // Remount on a new version: an <iframe> keeps showing the old bytes if
          // only the query string changes.
          key: tab.url,
          className: 'dide-pdf-frame',
          src: tab.url + '#view=FitH&navpanes=0',
          title: tab.name,
        }),
      )
    }

    // Word: the Host has already turned word/document.xml into blocks, so what is
    // left is drawing them. Read-only by design - saving a .docx would mean
    // rebuilding the whole package.
    function docxLevel(style) {
      const key = String(style || '')
        .toLowerCase()
        .replace(/[\s_-]/g, '')
      if (!key) return 0
      if (key === 'title') return -1
      if (key === 'subtitle') return 7
      const heading = /^heading([1-9])$/.exec(key)
      return heading ? Number(heading[1]) : 0
    }

    // Word carries list membership in the style definition (List Bullet / List
    // Number) or inline in numPr; numbering.xml would be needed for real sequence
    // numbers, so ordered items are counted here instead.
    function docxListKind(block) {
      const key = String(block.style || '')
        .toLowerCase()
        .replace(/[\s_-]/g, '')
      if (key.startsWith('listnumber')) return 'number'
      if (key.startsWith('list')) return 'bullet'
      return block.list ? 'bullet' : ''
    }

    function docxRun(run, key) {
      const style = {}
      if (run.b) style.fontWeight = 700
      if (run.i) style.fontStyle = 'italic'
      const trim = []
      if (run.u) trim.push('underline')
      if (run.s) trim.push('line-through')
      if (trim.length) style.textDecoration = trim.join(' ')
      if (run.sup) style.verticalAlign = 'super'
      if (run.sub) style.verticalAlign = 'sub'
      return h('span', { key: key, style: Object.keys(style).length ? style : undefined }, run.text)
    }

    function DocxParagraph(props) {
      const block = props.block
      const level = docxLevel(block.style)
      const align =
        block.align === 'center'
          ? 'center'
          : block.align === 'right' || block.align === 'end'
            ? 'right'
            : block.align === 'both' || block.align === 'justify'
              ? 'justify'
              : undefined
      const runs = []
      const marker = props.marker || ''
      if (marker) runs.push(h('span', { key: 'bullet', className: 'dide-docx-bullet' }, marker))
      const list = block.runs || []
      for (let index = 0; index < list.length; index += 1) runs.push(docxRun(list[index], 'r' + index))
      let tag = 'p'
      let className = 'dide-docx-block'
      if (level === -1) {
        tag = 'h1'
        className += ' dide-docx-title'
      } else if (level === 7) {
        tag = 'p'
        className += ' dide-docx-subtitle'
      } else if (level > 0) {
        tag = 'h' + Math.min(level, 6)
        className += ' dide-docx-h' + Math.min(level, 6)
      }
      if (marker) className += ' dide-docx-li'
      return h(tag, { className: className, style: align ? { textAlign: align } : undefined }, runs)
    }

    function DocxTable(props) {
      const rows = props.block.rows || []
      return h(
        'table',
        { className: 'dide-docx-table' },
        h(
          'tbody',
          null,
          rows.map((row, rowIndex) =>
            h(
              'tr',
              { key: rowIndex },
              (row.cells || []).map((cell, cellIndex) =>
                h(
                  'td',
                  { key: cellIndex, colSpan: cell.colspan || 1 },
                  (() => {
                    const cellBlocks = cell.blocks || []
                    const markers = docxMarkers(cellBlocks)
                    return cellBlocks.map((block, blockIndex) =>
                      renderDocxBlock(block, rowIndex + '-' + cellIndex + '-' + blockIndex, markers[blockIndex]),
                    )
                  })(),
                ),
              ),
            ),
          ),
        ),
      )
    }

    // List markers for a run of blocks: ordered items count up, anything that is
    // neither a bullet nor a number resets the counter.
    function docxMarkers(blocks) {
      const markers = []
      let counter = 0
      for (const block of blocks) {
        const kind = block && block.type === 'p' ? docxListKind(block) : ''
        if (kind === 'number') {
          counter += 1
          markers.push(counter + '.')
          continue
        }
        if (kind !== 'bullet') counter = 0
        markers.push(kind === 'bullet' ? '•' : '')
      }
      return markers
    }

    function renderDocxBlock(block, key, marker) {
      if (!block) return null
      if (block.type === 'table') return h(DocxTable, { key: key, block: block })
      return h(DocxParagraph, { key: key, block: block, marker: marker })
    }

    function DocxView(props) {
      const tab = props.tab
      const blocks = tab.blocks || []
      if (!blocks.length) {
        return h(
          'div',
          { className: 'dide-binary' },
          h(Icon, { name: 'docx' }),
          h('div', { className: 'dide-binary-title' }, t('docx.empty')),
          h('div', { className: 'dide-binary-sub' }, `${tab.name} · ${((tab.size || 0) / 1024).toFixed(1)} KB`),
        )
      }
      const markers = docxMarkers(blocks)
      return h(
        'div',
        { className: 'dide-docx' },
        h(
          'div',
          { className: 'dide-docx-page' },
          blocks.map((block, index) => renderDocxBlock(block, index, markers[index])),
          tab.images
            ? h('div', { className: 'dide-docx-note' }, t('docx.images', { count: tab.images }))
            : null,
          tab.truncated ? h('div', { className: 'dide-docx-note' }, t('docx.truncated')) : null,
        ),
      )
    }
