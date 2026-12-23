// Host-side Office preview worker. Unzipping and XML -> model parsing for .docx
// and .xlsx is synchronous CPU work (inflate + token scan), so it runs on a
// worker thread and the main thread only stats/reads the file and relays the
// parsed result. Every budget and truncation rule lives here, next to the
// parser it protects.
import { inflateRawSync } from 'node:zlib'
import { parentPort, workerData } from 'node:worker_threads'

class OfficeError extends Error {
  constructor(status, message, extra) {
    super(message)
    this.status = status
    this.extra = extra || null
  }
}

/* -------------------------------------------------------------------- zip */

// A .docx/.xlsx is a ZIP of XML parts. Both the archive on disk (checked by the
// Host before reading) and each inflated part are capped, so a zip bomb cannot
// turn a preview click into gigabytes of heap.
const MAX_PARTS_XML_BYTES = 24 * 1024 * 1024

// One tokenizer for every XML part: comments, processing instructions, CDATA,
// closing tags, opening/self-closing tags (with attributes) and text runs.
const XML_TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<\/\s*[A-Za-z_][\w.:-]*\s*>|<[A-Za-z_][\w.:-]*(?:\s+[^<>]*?)?\/?>|[^<]+/g
const XML_TAG_NAME = /^<\/?\s*([A-Za-z_][\w.:-]*)/
const XML_ATTR = /([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
const XML_OFF = new Set(['0', 'false', 'off', 'none', 'null'])

function xmlTagName(token) {
  const match = XML_TAG_NAME.exec(token)
  return match ? match[1].toLowerCase() : ''
}

function xmlAttrs(tag) {
  const out = {}
  XML_ATTR.lastIndex = 0
  let match = XML_ATTR.exec(tag)
  while (match) {
    out[match[1]] = match[2] !== undefined ? match[2] : match[3]
    match = XML_ATTR.exec(tag)
  }
  return out
}

// A property element without w:val is "on"; w:val="0" is how Word writes "off".
function xmlOn(attrs) {
  const raw = attrs['w:val'] !== undefined ? attrs['w:val'] : attrs.val
  return raw === undefined ? true : !XML_OFF.has(String(raw).toLowerCase())
}

function xmlVal(attrs) {
  const raw = attrs['w:val'] !== undefined ? attrs['w:val'] : attrs.val
  return raw === undefined ? '' : String(raw)
}

function xmlUnescape(raw) {
  if (!raw || raw.indexOf('&') < 0) return raw
  return raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (all, hex) => {
      const code = parseInt(hex, 16)
      return Number.isFinite(code) ? String.fromCodePoint(code) : all
    })
    .replace(/&#(\d+);/g, (all, dec) => {
      const code = Number(dec)
      return Number.isFinite(code) ? String.fromCodePoint(code) : all
    })
    .replace(/&amp;/g, '&')
}

// Minimal ZIP reader: walk the central directory and return one entry's bytes.
// Only the two methods Word/Excel use are accepted, and the inflated size is
// bounded.
function zipEntry(bytes, wanted) {
  if (bytes.length < 22) throw new OfficeError(400, 'docx 文件不完整')
  const floor = Math.max(0, bytes.length - 0x10000)
  let eocd = -1
  for (let at = bytes.length - 22; at >= floor; at -= 1) {
    if (bytes[at] === 0x50 && bytes[at + 1] === 0x4b && bytes[at + 2] === 0x05 && bytes[at + 3] === 0x06) {
      eocd = at
      break
    }
  }
  if (eocd < 0) throw new OfficeError(400, '不是有效的 Word 文档（找不到 ZIP 目录）')
  const count = bytes.readUInt16LE(eocd + 10)
  let at = bytes.readUInt32LE(eocd + 16)
  for (let index = 0; index < count; index += 1) {
    if (at + 46 > bytes.length || bytes.readUInt32LE(at) !== 0x02014b50) break
    const method = bytes.readUInt16LE(at + 10)
    const compressed = bytes.readUInt32LE(at + 20)
    const raw = bytes.readUInt32LE(at + 24)
    const nameLength = bytes.readUInt16LE(at + 28)
    const extraLength = bytes.readUInt16LE(at + 30)
    const commentLength = bytes.readUInt16LE(at + 32)
    const localAt = bytes.readUInt32LE(at + 42)
    const name = bytes.toString('utf8', at + 46, at + 46 + nameLength)
    const next = at + 46 + nameLength + extraLength + commentLength
    if (name.toLowerCase() === wanted) {
      if (raw > MAX_PARTS_XML_BYTES) throw new OfficeError(400, '文档正文过大（上限 24MB）')
      if (localAt + 30 > bytes.length || bytes.readUInt32LE(localAt) !== 0x04034b50) {
        throw new OfficeError(400, 'docx 目录损坏')
      }
      const start = localAt + 30 + bytes.readUInt16LE(localAt + 26) + bytes.readUInt16LE(localAt + 28)
      const slice = bytes.subarray(start, Math.min(bytes.length, start + compressed))
      if (method === 0) return slice
      if (method === 8) return inflateRawSync(slice, { maxOutputLength: MAX_PARTS_XML_BYTES })
      throw new OfficeError(400, `docx 使用了不支持的压缩方式 ${method}`)
    }
    at = next
  }
  return null
}

/* -------------------------------------------------------------------- docx */

const MAX_DOCX_BLOCKS = 4000
const MAX_DOCX_TEXT = 2 * 1024 * 1024
const MAX_DOCX_RUNS = 40000
const MAX_DOCX_DEPTH = 32

// document.xml -> a flat block list the renderer can draw without a parser:
// paragraphs (with heading level, alignment, bullet flag and formatted runs) and
// tables of cells, which themselves hold blocks.
function docxBlocks(xml) {
  const body = { blocks: [] }
  const containers = [body]
  const tables = []
  const rows = []
  let para = null
  let run = null
  let inText = false
  let images = 0
  let textSize = 0
  let truncated = false
  let stopped = false
  let blockCount = 0
  let runCount = 0

  const top = () => containers[containers.length - 1]
  const emit = (block) => {
    const target = top()
    if (blockCount >= MAX_DOCX_BLOCKS) {
      truncated = true
      stopped = true
      return
    }
    target.blocks.push(block)
    blockCount += 1
    // One budget is shared by the body and every nested table cell. Without
    // this, thousands of cells each got their own 4000-block quota.
    if (blockCount >= MAX_DOCX_BLOCKS) {
      truncated = true
      stopped = true
    }
  }
  const closePara = () => {
    if (!para) return
    const current = para
    para = null
    run = null
    // Empty paragraphs are Word's spacing device; CSS margins replace them.
    if (!current.runs.length) return
    emit({ type: 'p', style: current.style, align: current.align, list: current.list, runs: current.runs })
  }
  const closeRun = () => {
    if (!run) return
    const current = run
    run = null
    if (!current.text || !para) return
    if (runCount >= MAX_DOCX_RUNS) {
      truncated = true
      stopped = true
      return
    }
    para.runs.push(current)
    runCount += 1
    if (runCount >= MAX_DOCX_RUNS) {
      truncated = true
      stopped = true
    }
  }
  const typeText = (chunk) => {
    if (!chunk) return
    if (textSize + chunk.length > MAX_DOCX_TEXT) {
      truncated = true
      stopped = true
      return
    }
    textSize += chunk.length
    if (run) run.text += chunk
    else if (para) {
      if (runCount >= MAX_DOCX_RUNS) {
        truncated = true
        stopped = true
        return
      }
      para.runs.push({ text: chunk })
      runCount += 1
      if (runCount >= MAX_DOCX_RUNS) {
        truncated = true
        stopped = true
      }
    }
  }

  XML_TOKEN.lastIndex = 0
  let match
  while (!stopped && (match = XML_TOKEN.exec(xml))) {
    const token = match[0]
    if (token.charCodeAt(0) !== 60) {
      if (inText) typeText(token)
      continue
    }
    if (token.startsWith('<!--') || token.startsWith('<?') || token.startsWith('<!')) continue
    const name = xmlTagName(token)
    if (!name) continue
    const closing = token[1] === '/'
    const selfClosing = token.endsWith('/>')
    const attrs = closing ? {} : xmlAttrs(token)

    switch (name) {
      case 'w:p':
        if (closing) {
          closePara()
        } else if (!selfClosing) {
          closePara()
          para = { style: null, align: null, list: false, runs: [] }
        }
        break
      case 'w:pstyle':
        if (para && !closing) para.style = xmlVal(attrs)
        break
      case 'w:jc':
        if (para && !closing) para.align = xmlVal(attrs)
        break
      case 'w:numpr':
        if (para && !closing) para.list = true
        break
      case 'w:r':
        if (closing) closeRun()
        else if (!selfClosing) run = { text: '', b: false, i: false, u: false, s: false, sup: false, sub: false }
        break
      case 'w:b':
        if (run && !closing) run.b = xmlOn(attrs)
        break
      case 'w:i':
        if (run && !closing) run.i = xmlOn(attrs)
        break
      case 'w:u':
        if (run && !closing) run.u = xmlOn(attrs)
        break
      case 'w:strike':
        if (run && !closing) run.s = xmlOn(attrs)
        break
      case 'w:vertalign': {
        if (!run || closing) break
        const align = xmlVal(attrs).toLowerCase()
        run.sup = align === 'superscript'
        run.sub = align === 'subscript'
        break
      }
      case 'w:t':
        inText = !closing && !selfClosing
        break
      case 'w:tab':
        if (!closing) typeText('\t')
        break
      case 'w:br':
      case 'w:cr':
        if (!closing) typeText('\n')
        break
      case 'w:drawing':
      case 'w:pict':
      case 'w:object':
        if (!closing) images += 1
        break
      case 'w:tbl':
        if (closing) {
          const table = tables.pop()
          if (table) emit({ type: 'table', rows: table.rows })
        } else if (!selfClosing) {
          closePara()
          tables.push({ rows: [] })
        }
        break
      case 'w:tr':
        if (closing) {
          const row = rows.pop()
          if (row && tables.length) tables[tables.length - 1].rows.push(row)
        } else if (!selfClosing) {
          closePara()
          rows.push({ cells: [] })
        }
        break
      case 'w:tc':
        if (closing) {
          closePara()
          const cell = containers.pop()
          const row = rows[rows.length - 1]
          if (cell && row) row.cells.push(cell)
        } else if (!selfClosing) {
          closePara()
          if (containers.length >= MAX_DOCX_DEPTH) {
            truncated = true
            stopped = true
            break
          }
          containers.push({ blocks: [], colspan: 1 })
        }
        break
      case 'w:gridspan': {
        if (closing) break
        const cell = containers.length > 1 ? top() : null
        const span = Number(xmlVal(attrs))
        if (cell && span > 1) cell.colspan = Math.min(span, 64)
        break
      }
      default:
        break
    }
    if (stopped) break
  }
  XML_TOKEN.lastIndex = 0
  closePara()
  return { blocks: body.blocks, images, truncated }
}

/* -------------------------------------------------------------------- xlsx */

// A workbook is the same kind of package as a .docx: a ZIP of XML parts. The
// reader below turns the first sheets into dense arrays of cells, formats
// numbers and dates, and applies merged ranges, so the renderer only has to
// draw a grid.
const MAX_SHEET_COUNT = 12
const MAX_SHEET_ROWS = 2000
const MAX_SHEET_COLS = 200
const MAX_SHEET_CELLS = 60000
const MAX_SHEET_MERGES = 2000
const MAX_SHEET_TEXT = 2000
const MAX_WORKBOOK_XML_BYTES = 48 * 1024 * 1024
const MAX_WORKBOOK_TOKENS = 900000
const MAX_SHEET_SCAN_CELLS = 150000
const MAX_WORKBOOK_DENSE_CELLS = 420000

// Lazy token iteration: a workbook-wide token budget can stop a giant XML part
// mid-scan instead of materialising every token with String.match().
function* sheetTokens(xml, budget) {
  XML_TOKEN.lastIndex = 0
  try {
    let match
    while ((match = XML_TOKEN.exec(xml))) {
      if (budget) {
        if (budget.tokens <= 0) {
          budget.exhausted = true
          break
        }
        budget.tokens -= 1
      }
      yield match[0]
    }
  } finally {
    XML_TOKEN.lastIndex = 0
  }
}

// Builtin number formats that Excel treats as dates or times.
const DATE_FMT_IDS = new Set([
  14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56,
  57, 58,
])

function columnIndex(letters) {
  let value = 0
  for (let index = 0; index < letters.length; index += 1) {
    const code = letters.charCodeAt(index) - 64
    if (code < 1 || code > 26) break
    value = value * 26 + code
  }
  return Math.max(0, value - 1)
}

function splitRef(ref) {
  const match = /^\$?([A-Za-z]{1,3})\$?(\d+)$/.exec(String(ref || '').trim())
  if (!match) return null
  return { col: columnIndex(match[1].toUpperCase()), row: Math.max(0, Number(match[2]) - 1) }
}

// `<si>` holds either one `<t>` or a run list; `<rPh>` is phonetic metadata and
// must not leak into the value.
function xlsxSharedStrings(xml, budget) {
  const out = []
  if (!xml) return out
  let current = null
  let inText = false
  let phonetic = 0
  for (const token of sheetTokens(xml, budget)) {
    if (token.charCodeAt(0) !== 60) {
      if (inText && current !== null && !phonetic) current += xmlUnescape(token)
      continue
    }
    if (token.startsWith('<!--') || token.startsWith('<?')) continue
    const key = xmlTagName(token)
    if (!key) continue
    const closing = token[1] === '/'
    if (key === 'si') {
      if (closing) {
        out.push(current || '')
        current = null
      } else if (!token.endsWith('/>')) {
        current = ''
      }
    } else if (key === 'rph') {
      if (closing) phonetic = Math.max(0, phonetic - 1)
      else if (!token.endsWith('/>')) phonetic += 1
    } else if (key === 't') {
      inText = !closing && !token.endsWith('/>')
    }
    if (out.length > 400000) break
  }
  return out
}

function xlsxStyles(xml, budget) {
  const fonts = []
  const fills = []
  const xfs = []
  const formats = new Map()
  if (!xml) return { fonts, fills, xfs, formats }
  let scope = ''
  let font = null
  let fill = null
  let xf = null
  for (const token of sheetTokens(xml, budget)) {
    if (token.charCodeAt(0) !== 60) continue
    if (token.startsWith('<!--') || token.startsWith('<?')) continue
    const name = xmlTagName(token)
    if (!name) continue
    const closing = token[1] === '/'
    const selfClosing = token.endsWith('/>')
    const attrs = closing ? {} : xmlAttrs(token)
    if (name === 'fonts' || name === 'fills' || name === 'cellxfs' || name === 'numfmts') {
      scope = closing ? '' : name
      continue
    }
    if (scope === 'numfmts' && name === 'numfmt' && !closing) {
      const id = Number(attrs.numFmtId)
      if (Number.isFinite(id) && attrs.formatCode) formats.set(id, attrs.formatCode)
      continue
    }
    if (scope === 'fonts') {
      if (name === 'font') {
        if (closing) {
          fonts.push(font || { b: false, i: false })
          font = null
        } else if (!selfClosing) {
          font = { b: false, i: false }
        } else {
          // <font/> keeps the index alignment: style indices point into this list.
          fonts.push({ b: false, i: false })
        }
      } else if (font) {
        if (name === 'b') font.b = xmlOn(attrs)
        else if (name === 'i') font.i = xmlOn(attrs)
      }
      continue
    }
    if (scope === 'fills') {
      if (name === 'fill') {
        if (closing) {
          fills.push(fill)
          fill = null
        } else if (!selfClosing) {
          fill = null
        } else {
          fills.push(null)
        }
      } else if (name === 'fgcolor' && !closing) {
        const rgb = String(attrs.rgb || '')
        // Only literal colours are usable; theme/indexed ones need the theme part.
        if (/^[0-9a-fA-F]{8}$/.test(rgb)) fill = rgb.slice(2).toUpperCase()
      }
      continue
    }
    if (scope === 'cellxfs') {
      if (name === 'xf') {
        if (closing) {
          xfs.push(xf || { numFmtId: 0, fontId: 0, fillId: 0, align: '' })
          xf = null
        } else {
          xf = {
            numFmtId: Number(attrs.numFmtId) || 0,
            fontId: Number(attrs.fontId) || 0,
            fillId: Number(attrs.fillId) || 0,
            align: '',
          }
          if (selfClosing) {
            xfs.push(xf)
            xf = null
          }
        }
      } else if (name === 'alignment' && xf && !closing) {
        xf.align = String(attrs.horizontal || '')
      }
    }
  }
  return { fonts, fills, xfs, formats }
}

function groupThousands(text) {
  const [whole, fraction] = String(text).split('.')
  const sign = whole.startsWith('-') ? '-' : ''
  const digits = sign ? whole.slice(1) : whole
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction ? '.' + fraction : '')
}

function trimNumber(value) {
  if (!Number.isFinite(value)) return ''
  if (Number.isInteger(value) && Math.abs(value) < 1e15) return String(value)
  return String(Number(value.toFixed(6)))
}

// Excel counts days from 1899-12-30 (the 1900 leap-year bug is folded into the
// epoch), so 25569 days separate it from the Unix epoch.
function excelDate(serial) {
  if (!Number.isFinite(serial)) return ''
  const ms = Math.round((serial - 25569) * 86400000)
  const date = new Date(ms)
  if (Number.isNaN(date.getTime())) return trimNumber(serial)
  const pad = (value) => String(value).padStart(2, '0')
  const day = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
  if (Math.abs(serial % 1) < 1e-9) return day
  return `${day} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
}

function formatSheetNumber(value, kind) {
  if (kind.date) return excelDate(value)
  if (kind.percent) return trimNumber(value * 100) + '%'
  if (kind.thousands) return groupThousands(trimNumber(value))
  return trimNumber(value)
}

function xlsxNumberKind(styleIndex, styles) {
  const xf = styles.xfs[styleIndex] || null
  const id = xf ? xf.numFmtId : 0
  const code = styles.formats.get(id) || ''
  // Quoted literals and bracketed sections describe text, not date tokens.
  const bare = code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '')
  const date = DATE_FMT_IDS.has(id) || (bare !== '' && /[yd]/i.test(bare))
  const percent = bare.indexOf('%') >= 0 || id === 9 || id === 10
  return { date, percent, thousands: /#,##0/.test(bare) }
}

function xlsxWorkbook(xml, budget) {
  const sheets = []
  if (!xml) return sheets
  for (const token of sheetTokens(xml, budget)) {
    if (!/^<sheet[\s/>]/.test(token)) continue
    const attrs = xmlAttrs(token)
    const rid = attrs['r:id'] || attrs.id || ''
    if (attrs.name && rid) sheets.push({ name: xmlUnescape(attrs.name), rid: rid })
  }
  return sheets
}

function xlsxRels(xml, budget) {
  const map = new Map()
  if (!xml) return map
  for (const token of sheetTokens(xml, budget)) {
    if (!/^<Relationship[\s/>]/.test(token)) continue
    const attrs = xmlAttrs(token)
    if (attrs.Id && attrs.Target) map.set(attrs.Id, attrs.Target)
  }
  return map
}

// One worksheet: cells are sparse in the XML (only populated ones are written),
// so they are addressed by reference and only then densified into rows.
function xlsxWorksheet(xml, shared, styles, budget) {
  const rows = new Map()
  const merges = []
  let maxCol = -1
  let cells = 0
  let truncated = false
  let stop = false

  let rowIndex = -1
  let rowCells = null
  let cell = null
  let inValue = false
  let value = ''
  let formula = ''
  let inFormula = false

  const flush = () => {
    if (!cell) return
    const current = cell
    cell = null
    if (!rowCells) return
    if (current.col < 0) return
    // A populated cell beyond the column cap is content the preview cannot show,
    // so the response has to say it was truncated instead of silently dropping it.
    if (current.col >= MAX_SHEET_COLS) {
      truncated = true
      return
    }
    if (cells >= budget.cells) {
      truncated = true
      stop = true
      return
    }
    const text = value.length > MAX_SHEET_TEXT ? value.slice(0, MAX_SHEET_TEXT) : value
    const output = { v: text }
    const style = styles.xfs[current.style] || null
    const font = style ? styles.fonts[style.fontId] : null
    if (font && font.b) output.b = 1
    if (font && font.i) output.i = 1
    if (style && style.align === 'center') output.al = 'c'
    else if (style && (style.align === 'right' || style.align === 'end')) output.al = 'r'
    if (style && style.fillId) {
      const fill = styles.fills[style.fillId]
      if (typeof fill === 'string' && fill !== 'FFFFFF') output.bg = fill
    }
    if (current.type === 'n' && text !== '') {
      const number = Number(text)
      if (Number.isFinite(number)) output.v = formatSheetNumber(number, xlsxNumberKind(current.style, styles))
      output.t = 'n'
    } else if (current.type === 'f' || (text === '' && formula)) {
      // No cached result (openpyxl and some exporters write only <f>): show the
      // formula instead of an empty cell.
      output.v = '=' + (formula || text)
      output.t = 'f'
    } else if (current.type === 'd') {
      output.t = 'd'
    } else if (current.type === 'b') {
      output.v = text === '1' || text.toLowerCase() === 'true' ? 'TRUE' : 'FALSE'
    } else if (current.type === 'e') {
      output.t = 'e'
    }
    rowCells.set(current.col, output)
    cells += 1
    if (current.col > maxCol) maxCol = current.col
  }

  for (const token of sheetTokens(xml, budget)) {
    if (stop) break
    if (token.charCodeAt(0) !== 60) {
      if (inFormula) formula += xmlUnescape(token)
      else if (inValue) value += xmlUnescape(token)
      continue
    }
    if (token.startsWith('<!--') || token.startsWith('<?')) continue
    const name = xmlTagName(token)
    if (!name) continue
    const closing = token[1] === '/'
    const selfClosing = token.endsWith('/>')
    if (name === 'c' && !closing && budget) {
      if (budget.scanCells <= 0) {
        truncated = true
        stop = true
        break
      }
      budget.scanCells -= 1
    }
    const attrs = closing ? {} : xmlAttrs(token)
    if (name === 'row') {
      if (closing) {
        flush()
        if (rowCells && rowCells.size) rows.set(rowIndex, rowCells)
        rowCells = null
      } else {
        flush()
        // A row reference may be letters+digits or bare digits.
        const ref = splitRef(attrs.r || '')
        const plain = /^\d+$/.test(String(attrs.r || '')) ? Number(attrs.r) : 0
        rowIndex = ref ? ref.row : plain ? plain - 1 : rowIndex + 1
        if (rowIndex >= MAX_SHEET_ROWS) {
          truncated = true
          stop = true
          rowCells = null
          continue
        }
        rowCells = new Map()
        if (selfClosing) {
          rowCells = null
        }
      }
      continue
    }
    if (name === 'c') {
      if (closing) {
        flush()
        value = ''
        formula = ''
        inValue = false
        inFormula = false
        continue
      }
      flush()
      value = ''
      formula = ''
      inFormula = false
      const ref = splitRef(attrs.r || '')
      const type = String(attrs.t || 'n')
      cell = {
        col: ref ? ref.col : 0,
        style: Number(attrs.s) || 0,
        // Inline strings keep their text in <is>, everything else in <v>.
        type: type === 's' || type === 'str' || type === 'inlineStr' || type === 'b' || type === 'e' ? type : type === 'd' ? 'd' : 'n',
        inline: type === 'inlineStr',
      }
      if (selfClosing) {
        value = ''
        flush()
        value = ''
        formula = ''
      }
      continue
    }
    if (name === 'f') {
      // Formula source; only used when the exporter wrote no cached value.
      inFormula = !closing && !selfClosing
      continue
    }
    if (name === 'v') {
      inValue = !closing && !selfClosing
      if (closing && cell && cell.type === 's') {
        const index = Number(value)
        value = Number.isFinite(index) ? shared[index] || '' : ''
      }
      if (closing && cell && cell.inline) value = ''
      continue
    }
    if (name === 'is') {
      if (closing && cell && cell.inline && !value) value = ''
      continue
    }
    if (name === 't') {
      // <t> inside <is> (inline string); shared strings never appear here.
      if (!closing && cell && cell.inline && !selfClosing) inValue = true
      else if (closing && cell && cell.inline) inValue = false
      continue
    }
    if (name === 'mergecell') {
      if (closing) continue
      const ref = String(attrs.ref || '')
      const [from, to] = ref.split(':')
      const start = splitRef(from)
      const end = splitRef(to || from)
      if (start && end && merges.length < MAX_SHEET_MERGES) {
        merges.push({
          r1: Math.min(start.row, end.row),
          c1: Math.min(start.col, end.col),
          r2: Math.min(Math.max(start.row, end.row), MAX_SHEET_ROWS - 1),
          c2: Math.min(Math.max(start.col, end.col), MAX_SHEET_COLS - 1),
        })
      }
    }
  }
  flush()
  if (budget && budget.exhausted) truncated = true

  const rawHeight = Math.min(MAX_SHEET_ROWS, rows.size ? Math.max(...rows.keys()) + 1 : 0)
  const width = Math.min(MAX_SHEET_COLS, maxCol + 1)
  let height = rawHeight
  if (budget && typeof budget.dense === 'number' && width > 0) {
    const allowed = Math.max(0, Math.floor(budget.dense / width))
    if (allowed < height) {
      truncated = true
      height = allowed
    }
    budget.dense -= height * width
  }
  const grid = []
  for (let row = 0; row < height; row += 1) {
    const source = rows.get(row)
    const line = new Array(width).fill(null)
    if (source) {
      for (const [col, value2] of source) if (col < width) line[col] = value2
    }
    grid.push(line)
  }
  // Exporters often leave a block of styled-but-empty rows at the bottom; they
  // only add scroll height, so the trailing run is dropped.
  while (grid.length && grid[grid.length - 1].every((cell2) => cell2 === null)) grid.pop()
  const used = grid.length
  // Merged ranges: the anchor carries the span, the covered cells are dropped so
  // the renderer does not shift the row.
  for (const merge of merges) {
    if (merge.r1 >= used || merge.c1 >= width) continue
    const anchor = grid[merge.r1][merge.c1]
    if (!anchor) continue
    if (merge.c2 > merge.c1) anchor.cs = Math.min(merge.c2, width - 1) - merge.c1 + 1
    if (merge.r2 > merge.r1) anchor.rs = Math.min(merge.r2, used - 1) - merge.r1 + 1
    for (let row = merge.r1; row <= Math.min(merge.r2, used - 1); row += 1) {
      for (let col = merge.c1; col <= Math.min(merge.c2, width - 1); col += 1) {
        if (row === merge.r1 && col === merge.c1) continue
        grid[row][col] = { h: 1 }
      }
    }
  }
  return { rows: grid, cols: width, merges: merges.length, truncated, used: cells }
}

/* ------------------------------------------------------------------ entry */

export function parseDocx(bytes) {
  const xml = zipEntry(bytes, 'word/document.xml')
  if (!xml) throw new OfficeError(400, '不是 .docx：缺少 word/document.xml（.doc 是旧格式，无法解析）')
  const parsed = docxBlocks(xml.toString('utf8'))
  return { blocks: parsed.blocks, images: parsed.images, truncated: parsed.truncated }
}

export function parseSheet(bytes) {
  try {
    let unpackedBytes = 0
    const part = (name) => {
      const entry = zipEntry(bytes, name)
      if (!entry) return ''
      unpackedBytes += entry.length
      if (unpackedBytes > MAX_WORKBOOK_XML_BYTES) {
        throw new OfficeError(400, `表格解压内容过大（上限 ${MAX_WORKBOOK_XML_BYTES / 1048576}MB）`)
      }
      return entry.toString('utf8')
    }
    const budget = {
      cells: MAX_SHEET_CELLS,
      dense: MAX_WORKBOOK_DENSE_CELLS,
      scanCells: MAX_SHEET_SCAN_CELLS,
      tokens: MAX_WORKBOOK_TOKENS,
      exhausted: false,
    }
    const shared = xlsxSharedStrings(part('xl/sharedstrings.xml'), budget)
    const styles = xlsxStyles(part('xl/styles.xml'), budget)
    const book = xlsxWorkbook(part('xl/workbook.xml'), budget)
    if (!book.length) throw new OfficeError(400, '不是 .xlsx：缺少 xl/workbook.xml')
    const rels = xlsxRels(part('xl/_rels/workbook.xml.rels'), budget)
    const sheets = []
    let truncated = false
    for (const sheet of book.slice(0, MAX_SHEET_COUNT)) {
      const target = rels.get(sheet.rid)
      if (!target) continue
      const path = (target.startsWith('/') ? target.slice(1) : 'xl/' + target).replace(/^\/+/, '')
      const xml = part(path.toLowerCase())
      if (!xml) continue
      const parsed = xlsxWorksheet(xml, shared, styles, budget)
      budget.cells = Math.max(0, budget.cells - parsed.used)
      sheets.push({ name: sheet.name, cols: parsed.cols, rows: parsed.rows })
      if (parsed.truncated) truncated = true
      if (parsed.truncated || budget.cells <= 0 || budget.scanCells <= 0 || budget.tokens <= 0 || budget.dense <= 0) {
        if (book.length > sheets.length) truncated = true
        break
      }
    }
    return { sheets, truncated: truncated || budget.exhausted || book.length > sheets.length }
  } catch (error) {
    if (error instanceof OfficeError) throw error
    throw new OfficeError(400, `表格解析失败：${error instanceof Error ? error.message : String(error)}`)
  }
}

if (parentPort) {
  Promise.resolve()
    .then(() => {
      const data = workerData || {}
      const raw = data.bytes
      const bytes = Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
      const value = data.kind === 'sheet' ? parseSheet(bytes) : parseDocx(bytes)
      parentPort.postMessage({ ok: true, value })
    })
    .catch((error) => {
      parentPort.postMessage({
        ok: false,
        status: error && Number.isInteger(error.status) ? error.status : 400,
        message: error instanceof Error ? error.message : String(error),
      })
    })
}
