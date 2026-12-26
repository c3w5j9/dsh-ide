// Offline regression for the Host half: boots index.js against a fake Cordis
// context and a captured route, then drives the handler over real temp
// directories. No DSH instance, no browser.
//
//   node scripts/host-test.cjs
//
// The point of most cases here is the scope model: a request must not be able to
// name its own root, and a link inside the workspace must not lead outside it.
const fs = require('node:fs')
const fsp = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const zlib = require('node:zlib')
const { Readable } = require('node:stream')
const { EventEmitter } = require('node:events')
const { pathToFileURL } = require('node:url')

const failures = []
let passed = 0
function check(name, condition, detail) {
  if (condition) {
    passed += 1
    console.log('  ok   ' + name)
    return
  }
  failures.push(name + (detail ? ' :: ' + detail : ''))
  console.log('  FAIL ' + name + (detail ? ' :: ' + detail : ''))
}

function makeRes() {
  // A real ServerResponse is an EventEmitter that emits `close` both when the
  // response finished and when the client went away; the abort tests need to
  // drive that distinction (writableEnded false + emit('close')).
  const state = { status: 0, headers: null, chunks: [] }
  const res = new EventEmitter()
  res.state = state
  res.writableEnded = false
  res.destroyed = false
  res.writeHead = (status, headers) => {
    state.status = status
    state.headers = headers || null
  }
  // The terminal stream is an event stream: it writes without ending.
  res.write = (chunk) => {
    if (chunk !== undefined && chunk !== null) state.chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)))
  }
  res.end = (body) => {
    if (body !== undefined && body !== null) state.chunks.push(Buffer.isBuffer(body) ? body : Buffer.from(String(body)))
    res.writableEnded = true
  }
  res.text = () => Buffer.concat(state.chunks).toString('utf8')
  res.bytes = () => Buffer.concat(state.chunks)
  res.json = () => {
    try {
      return JSON.parse(res.text())
    } catch {
      return null
    }
  }
  return res
}

function makeReq(url, options) {
  const opts = options || {}
  const payload = opts.body === undefined ? null : Buffer.from(JSON.stringify(opts.body))
  const stream = Readable.from(payload ? [payload] : [])
  stream.url = url
  stream.method = opts.method || 'GET'
  stream.headers = opts.headers || {}
  return stream
}

/* -------------------------------------------------------------- docx fixture */

// The Host reads .docx as a ZIP, so the fixture has to be a real archive. Stored
// (uncompressed) entries keep this writer to a few lines; the reader accepts both
// stored and deflated entries.
function crc32(buffer) {
  if (!crc32.table) {
    const table = new Int32Array(256)
    for (let n = 0; n < 256; n += 1) {
      let c = n
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      table[n] = c
    }
    crc32.table = table
  }
  let crc = -1
  for (let index = 0; index < buffer.length; index += 1) crc = (crc >>> 8) ^ crc32.table[(crc ^ buffer[index]) & 0xff]
  return (crc ^ -1) >>> 0
}

function zipStore(files) {
  const locals = []
  const centrals = []
  let offset = 0
  for (const file of files) {
    const name = Buffer.from(file.name, 'utf8')
    const data = Buffer.isBuffer(file.data) ? file.data : Buffer.from(String(file.data), 'utf8')
    const crc = crc32(data)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(name.length, 26)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(data.length, 20)
    central.writeUInt32LE(data.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt32LE(offset, 42)
    locals.push(local, name, data)
    centrals.push(central, name)
    offset += 30 + name.length + data.length
  }
  const centralBuf = Buffer.concat(centrals)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(files.length, 8)
  eocd.writeUInt16LE(files.length, 10)
  eocd.writeUInt32LE(centralBuf.length, 12)
  eocd.writeUInt32LE(offset, 16)
  return Buffer.concat([Buffer.concat(locals), centralBuf, eocd])
}

function zipDeflate(files) {
  const locals = []
  const centrals = []
  let offset = 0
  for (const file of files) {
    const name = Buffer.from(file.name, 'utf8')
    const raw = Buffer.isBuffer(file.data) ? file.data : Buffer.from(String(file.data), 'utf8')
    const data = zlib.deflateRawSync(raw, { level: 1 })
    const crc = crc32(raw)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt16LE(8, 8)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(raw.length, 22)
    local.writeUInt16LE(name.length, 26)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(8, 10)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(data.length, 20)
    central.writeUInt32LE(raw.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt32LE(offset, 42)
    locals.push(local, name, data)
    centrals.push(central, name)
    offset += 30 + name.length + data.length
  }
  const centralBuf = Buffer.concat(centrals)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(files.length, 8)
  eocd.writeUInt16LE(files.length, 10)
  eocd.writeUInt32LE(centralBuf.length, 12)
  eocd.writeUInt32LE(offset, 16)
  return Buffer.concat([Buffer.concat(locals), centralBuf, eocd])
}

const DOCX_XML = [
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
  '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>',
  '<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>季度报告</w:t></w:r></w:p>',
  '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>概览</w:t></w:r></w:p>',
  '<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>加粗</w:t></w:r><w:r><w:t xml:space="preserve"> 普通文本</w:t></w:r></w:p>',
  '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>居中</w:t></w:r></w:p>',
  '<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>要点一</w:t></w:r></w:p>',
  '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>指标</w:t></w:r></w:p></w:tc>',
  '<w:tc><w:p><w:r><w:t>数值</w:t></w:r></w:p></w:tc></w:tr>',
  '<w:tr><w:tc><w:p><w:r><w:t>收入</w:t></w:r></w:p></w:tc>',
  '<w:tc><w:p><w:r><w:t>42</w:t></w:r></w:p></w:tc></w:tr></w:tbl>',
  '<w:p/>',
  '</w:body></w:document>',
].join('')

// A minimal but structurally real workbook: shared strings, two worksheets, a
// custom date format, a percent format, a solid fill, an inline string, a formula
// without a cached value and a merged range.
const XLSX_PARTS = [
  {
    name: 'xl/workbook.xml',
    data: '<workbook><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/><sheet name="Sheet2" sheetId="2" r:id="rId2"/></sheets></workbook>',
  },
  {
    name: 'xl/_rels/workbook.xml.rels',
    data: '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>',
  },
  {
    name: 'xl/sharedStrings.xml',
    data: '<sst><si><t>月份</t></si><si><t>金额</t></si><si><r><t>合</t></r><r><t>计</t></r></si></sst>',
  },
  {
    name: 'xl/styles.xml',
    data:
      '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts>' +
      '<fonts><font><b/></font><font/></fonts>' +
      '<fills><fill/><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill></fills>' +
      '<cellXfs><xf numFmtId="0" fontId="0" fillId="1"/>' +
      '<xf numFmtId="164" fontId="1"/><xf numFmtId="9" fontId="1"><alignment horizontal="center"/></xf></cellXfs></styleSheet>',
  },
  {
    name: 'xl/worksheets/sheet1.xml',
    data:
      '<worksheet><sheetData>' +
      '<row r="1"><c r="A1" t="s" s="0"><v>0</v></c><c r="B1" t="s" s="0"><v>1</v></c></row>' +
      '<row r="2"><c r="A2" s="1"><v>45292</v></c><c r="B2"><v>1234.5</v></c></row>' +
      '<row r="3"><c r="A3" t="s"><v>2</v></c><c r="B3" s="2"><v>0.42</v></c></row>' +
      '<row r="5"><c r="A5" t="inlineStr"><is><t>内联字符串</t></is></c><c r="C5"><f>SUM(B2:B3)</f></c></row>' +
      '</sheetData><mergeCells count="1"><mergeCell ref="A5:B5"/></mergeCells></worksheet>',
  },
  {
    name: 'xl/worksheets/sheet2.xml',
    data: '<worksheet><sheetData/></worksheet>',
  },
]

/* ------------------------------------------------------ large table fixtures */

const TABLE_PARA = '<w:p><w:r><w:t>x</w:t></w:r></w:p>'

function bigTableDocx(rows, cols, paras) {
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:tbl>' +
    ('<w:tr>' + ('<w:tc>' + TABLE_PARA.repeat(paras) + '</w:tc>').repeat(cols) + '</w:tr>').repeat(rows) +
    '</w:tbl></w:body></w:document>'
  return zipDeflate([{ name: 'word/document.xml', data: xml }])
}

function colName(index) {
  let name = ''
  let value = index + 1
  while (value > 0) {
    const rest = (value - 1) % 26
    name = String.fromCharCode(65 + rest) + name
    value = Math.floor((value - 1) / 26)
  }
  return name
}

function makeXlsx(sheets, extra) {
  const workbook = []
  const rels = []
  const parts = []
  for (let index = 0; index < sheets.length; index += 1) {
    workbook.push(`<sheet name="S${index + 1}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`)
    rels.push(`<Relationship Id="rId${index + 1}" Target="worksheets/sheet${index + 1}.xml"/>`)
    parts.push({ name: `xl/worksheets/sheet${index + 1}.xml`, data: sheets[index] })
  }
  return zipDeflate([
    { name: 'xl/workbook.xml', data: `<workbook><sheets>${workbook.join('')}</sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: `<Relationships>${rels.join('')}</Relationships>` },
    { name: 'xl/sharedstrings.xml', data: '<sst></sst>' },
    { name: 'xl/styles.xml', data: '<styleSheet><fonts/><fills/><cellXfs/></styleSheet>' },
    ...(extra || []),
    ...parts,
  ])
}

function bigSheet(rows, cols) {
  let xml = '<worksheet><sheetData>'
  for (let row = 0; row < rows; row += 1) {
    xml += `<row r="${row + 1}">`
    for (let col = 0; col < cols; col += 1) {
      xml += `<c r="${colName(col)}${row + 1}"><v>${(row + col) % 1000}</v></c>`
    }
    xml += '</row>'
  }
  return xml + '</sheetData></worksheet>'
}


async function main() {
  console.log('== dsh-ide host regression ==')
  const mod = await import(pathToFileURL(path.join(__dirname, '..', 'index.js')).href)

  const base = await fsp.mkdtemp(path.join(os.tmpdir(), 'dsh-ide-host-'))
  const workspace = path.join(base, 'workspace')
  await fsp.mkdir(path.join(workspace, 'src'), { recursive: true })
  await fsp.mkdir(path.join(workspace, 'site', 'assets'), { recursive: true })
  await fsp.writeFile(path.join(workspace, 'README.md'), '# hello\nname: dsh-ide\n', 'utf8')
  await fsp.writeFile(path.join(workspace, 'src', 'app.js'), 'const answer = 42\n// needle here\n', 'utf8')
  await fsp.writeFile(
    path.join(workspace, 'site', 'index.html'),
    [
      '<!doctype html>',
      '<html lang="zh-CN">',
      '<head><meta charset="utf-8"><link rel="stylesheet" href="./styles.css"></head>',
      '<body><h1 id="title">预览页面</h1><img src="assets/pixel.svg" alt="pixel">',
      '<script type="module" src="app.js"></script></body></html>',
    ].join('\n'),
    'utf8',
  )
  await fsp.writeFile(path.join(workspace, 'site', 'styles.css'), 'h1 { color: rgb(18, 52, 86); }\n', 'utf8')
  await fsp.writeFile(path.join(workspace, 'site', 'app.js'), 'export const ready = true;\n', 'utf8')
  await fsp.writeFile(path.join(workspace, 'site', 'data.json'), '{"ok":true}\n', 'utf8')
  await fsp.writeFile(
    path.join(workspace, 'site', 'assets', 'pixel.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>',
    'utf8',
  )
  await fsp.mkdir(path.join(base, 'outside'), { recursive: true })
  await fsp.writeFile(path.join(base, 'outside', 'secret.txt'), 'TOP SECRET\n', 'utf8')
  await fsp.writeFile(
    path.join(workspace, 'report.docx'),
    zipStore([{ name: 'word/document.xml', data: Buffer.from(DOCX_XML, 'utf8') }]),
  )
  await fsp.writeFile(path.join(workspace, 'fake.docx'), 'not a zip at all\n', 'utf8')
  await fsp.writeFile(path.join(workspace, 'manual.pdf'), '%PDF-1.4\n1 0 obj\n<<>>\nendobj\n', 'utf8')
  await fsp.writeFile(path.join(workspace, 'books.xlsx'), zipStore(XLSX_PARTS))
  await fsp.writeFile(path.join(workspace, 'fake.xlsx'), 'definitely not a workbook\n', 'utf8')
  // `/raw` has to keep a scriptable document inert; the svg fixture proves the
  // response headers, not just the content type.
  await fsp.writeFile(
    path.join(workspace, 'evil.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(document.domain)</script></svg>',
    'utf8',
  )
  await fsp.writeFile(path.join(workspace, 'redos.txt'), 'a'.repeat(4095) + 'b' + 'a'.repeat(50) + '\n', 'utf8')
  await fsp.writeFile(path.join(workspace, 'large.bin'), Buffer.alloc(4 * 1024 * 1024, 0x61))
  await fsp.writeFile(path.join(workspace, 'big-table.docx'), bigTableDocx(60, 20, 20))
  await fsp.writeFile(path.join(workspace, 'overcap.xlsx'), makeXlsx([bigSheet(2000, 130)]))
  await fsp.writeFile(
    path.join(workspace, 'sparse12.xlsx'),
    makeXlsx(
      Array.from(
        { length: 12 },
        () => '<worksheet><sheetData><row r="2000"><c r="GR2000"><v>1</v></c></row></sheetData></worksheet>',
      ),
    ),
  )
  const hugeSheet = '<worksheet><sheetData>' + ' '.repeat(16.5 * 1024 * 1024) + '</sheetData></worksheet>'
  await fsp.writeFile(path.join(workspace, 'bomb.xlsx'), makeXlsx([hugeSheet, hugeSheet, hugeSheet]))
  // Column 201 (GS) is one past MAX_SHEET_COLS (200): it cannot be rendered and
  // has to flip the response's truncated flag instead of vanishing silently.
  await fsp.writeFile(
    path.join(workspace, 'wide.xlsx'),
    makeXlsx(['<worksheet><sheetData><row r="1"><c r="A1"><v>1</v></c><c r="GS1"><v>2</v></c></row></sheetData></worksheet>']),
  )

  // A junction inside the workspace that points at a directory outside it.
  const junction = path.join(workspace, 'link-out')
  let junctionReady = false
  try {
    await fsp.symlink(path.join(base, 'outside'), junction, 'junction')
    junctionReady = true
  } catch {
    junctionReady = false
  }

  // Workspaces for the walk caps: one with more files than the 4000-file cap,
  // one nested deeper than the depth-8 cap (a..h = depth 1..8, i = depth 9).
  const manyDir = path.join(base, 'many-files')
  await fsp.mkdir(manyDir, { recursive: true })
  const manyNames = Array.from({ length: 4005 }, (_, index) => `file-${String(index).padStart(4, '0')}.txt`)
  for (let index = 0; index < manyNames.length; index += 100) {
    await Promise.all(manyNames.slice(index, index + 100).map((name) => fsp.writeFile(path.join(manyDir, name), 'x\n', 'utf8')))
  }
  const deepDir = path.join(base, 'deep-tree')
  let deepAt = deepDir
  for (const part of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
    deepAt = path.join(deepAt, part)
    await fsp.mkdir(deepAt, { recursive: true })
  }
  await fsp.writeFile(path.join(deepAt, 'shallow.txt'), 'shallow\n', 'utf8')
  const tooDeep = path.join(deepAt, 'i', 'j')
  await fsp.mkdir(tooDeep, { recursive: true })
  await fsp.writeFile(path.join(tooDeep, 'deep.txt'), 'deep\n', 'utf8')
  await fsp.writeFile(path.join(deepDir, 'top.txt'), 'top\n', 'utf8')

  // The registry is mutable so one case can register a workspace mid-run: the
  // known-root set is cached for a second, and a fresh workspace used to answer
  // "403 outside workspace" until that cache expired.
  const registryRows = [
    { id: 'ws-1', workspaceId: 'ws-1', path: workspace, title: 'workspace' },
    { id: 'ws-many', workspaceId: 'ws-many', path: manyDir, title: 'many' },
    { id: 'ws-deep', workspaceId: 'ws-deep', path: deepDir, title: 'deep' },
  ]
  // A fake terminal provider: spawnTerminal hands back a handle whose output is a
  // real stream, so the pty routes can be driven end to end without touching the
  // machine's shells.
  const ptyLog = { specs: [], writes: [], resizes: [], terminated: 0, lastOutput: null }
  function makeFakePty() {
    const output = new Readable({ read() {} })
    ptyLog.lastOutput = output
    // `done` stays pending until a test ends the child on purpose, so natural
    // exit can be driven without a real shell.
    let finishDone
    const done = new Promise((resolve) => {
      finishDone = resolve
    })
    ptyLog.finishLast = () => finishDone()
    return {
      output,
      handle: {
        pid: 4242,
        output,
        done,
        write: async (data) => {
          ptyLog.writes.push(data)
        },
        resize: async (cols, rows) => {
          ptyLog.resizes.push([cols, rows])
        },
        inspectForeground: async () => undefined,
        inspectActivity: async () => ({ state: 'idle', revision: 0 }),
        signalForeground: async () => 0,
        terminate: async () => {
          ptyLog.terminated += 1
          output.push(null)
        },
      },
    }
  }
  const services = {
    sessions: {
      get: (id) => (id === 'sess-1' ? { header: { cwd: workspace } } : undefined),
      list: () => [],
    },
    workspaceRegistry: {
      list: () => registryRows,
    },
    subprocess: {
      resolveExecutable: async (name) => 'C:\\fake\\' + name + '.exe',
      spawnTerminal: async (spec) => {
        ptyLog.specs.push(spec)
        return makeFakePty().handle
      },
    },
  }

  // Every effect cleanup registered by the plugin is kept so the disposal test
  // can drive the same teardown Cordis runs when the plugin is unloaded.
  const cleanups = []
  const ctx = {
    get: (name) => services[name],
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') cleanups.push(dispose)
      return typeof dispose === 'function' ? dispose : () => {}
    },
    inject(names, fn) {
      fn({
        get: (name) => services[name],
        effect: (inner) => {
          const dispose = inner()
          if (typeof dispose === 'function') cleanups.push(dispose)
          return typeof dispose === 'function' ? dispose : () => {}
        },
      })
      return () => {}
    },
    logger: { warn() {}, info() {} },
  }

  // The Host registers more than one prefix (file ops and the vendored terminal
  // assets), so the harness keeps them all and dispatches by longest prefix, the
  // way the real web server does.
  const routes = []
  const webServer = {
    register(definition) {
      routes.push(definition)
      return () => {
        const at = routes.indexOf(definition)
        if (at >= 0) routes.splice(at, 1)
      }
    },
  }
  services.webServer = webServer
  mod.apply(ctx)
  check('route registered on /dsh-ide/fs', routes.some((row) => row.path === '/dsh-ide/fs'))
  check('HTML preview resources are registered on /dsh-ide/preview', routes.some((row) => row.path === '/dsh-ide/preview'))
  check('terminal assets are served from /dsh-ide/assets', routes.some((row) => row.path === '/dsh-ide/assets'))

  const dispatch = (url) => {
    const hit = routes
      .filter((row) => url.startsWith(row.path))
      .sort((left, right) => right.path.length - left.path.length)[0]
    return hit || null
  }

  // Starts one request without awaiting it, exposing the response object so a
  // test can simulate the client disconnecting (`res.emit('close')`).
  const beginUrl = (url, options) => {
    const opts = options || {}
    const res = makeRes()
    const hit = dispatch(url)
    let promise
    if (!hit) {
      res.writeHead(404, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ ok: false, error: 'no route' }))
      promise = Promise.resolve()
    } else {
      promise = Promise.resolve()
        .then(() => hit.handler(makeReq(url, opts), res))
        .catch((error) => {
          res.state.error = error
        })
    }
    return { res, promise, url }
  }
  const beginCall = (op, options) => {
    const opts = options || {}
    const query = new URLSearchParams(opts.query || {}).toString()
    const url = '/dsh-ide/fs/' + op + (query ? '?' + query : '')
    return beginUrl(url, opts)
  }
  const callUrl = async (url, options) => {
    const { res, promise } = beginUrl(url, options)
    await promise
    if (res.state.error) throw res.state.error
    return {
      status: res.state.status,
      body: res.json(),
      raw: res.text(),
      rawBytes: res.bytes(),
      headers: res.state.headers,
    }
  }
  const call = (op, options) => {
    const opts = options || {}
    const query = new URLSearchParams(opts.query || {}).toString()
    const url = '/dsh-ide/fs/' + op + (query ? '?' + query : '')
    return callUrl(url, opts)
  }
  const post = (op, body, headers) => call(op, { method: 'POST', body, headers })
  const getAsset = async (name) => {
    const url = '/dsh-ide/assets/' + name
    const res = makeRes()
    const hit = dispatch(url)
    if (!hit) {
      res.writeHead(404, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ ok: false, error: 'no route' }))
    } else {
      await hit.handler(makeReq(url), res)
    }
    return { status: res.state.status, headers: res.state.headers, bytes: res.bytes(), text: res.text(), raw: res.text() }
  }

  // --- static assets: xterm from vendor/xterm, the highlight worker from root
  for (const [assetName, assetType] of [
    ['xterm.js', 'text/javascript'],
    ['xterm.css', 'text/css'],
    ['addon-fit.js', 'text/javascript'],
  ]) {
    const asset = await getAsset(assetName)
    check(
      `xterm asset ${assetName} is served from vendor/xterm`,
      asset.status === 200 && String(asset.headers && asset.headers['content-type']).startsWith(assetType) && asset.bytes.length > 0,
      `status=${asset.status} type=${asset.headers && asset.headers['content-type']}`,
    )
  }
  // The browser language worker is generated into the package root (not vendor/).
  // When it has not been built yet, a temporary fixture proves the route maps to
  // the root file; it is removed again only if this test created it.
  const langWorkerPath = path.join(__dirname, '..', 'language-worker.js')
  let langWorkerBytes = null
  let tempLangWorker = null
  try {
    langWorkerBytes = await fsp.readFile(langWorkerPath)
  } catch {
    const tempContent = Buffer.from('// temporary language worker fixture for the Host asset route\nself.onmessage = () => {}\n', 'utf8')
    try {
      await fsp.writeFile(langWorkerPath, tempContent, { flag: 'wx' })
      langWorkerBytes = tempContent
      tempLangWorker = langWorkerPath
    } catch {
      langWorkerBytes = await fsp.readFile(langWorkerPath)
    }
  }
  try {
    const langAsset = await getAsset('language-worker.js')
    check(
      'the language worker is served from the package root',
      langAsset.status === 200 &&
        String(langAsset.headers && langAsset.headers['content-type']).startsWith('text/javascript') &&
        langAsset.bytes.equals(langWorkerBytes),
      `status=${langAsset.status} bytes=${langAsset.bytes.length} expected=${langWorkerBytes.length}`,
    )
  } finally {
    if (tempLangWorker) await fsp.rm(tempLangWorker, { force: true }).catch(() => {})
  }
  const unknownAsset = await getAsset('nope.js')
  check('an unknown asset is refused with 404', unknownAsset.status === 404, unknownAsset.raw)

  // --- liveness ---------------------------------------------------------
  const ping = await call('ping')
  check('ping answers 200 with a version', ping.status === 200 && Boolean(ping.body.version), ping.raw)

  // --- scope model ------------------------------------------------------
  const noScope = await call('tree', { query: { path: workspace } })
  check('tree without any scope is rejected', noScope.status === 403, noScope.raw)

  const unknownRoot = await call('tree', { query: { root: path.join(base, 'outside'), path: path.join(base, 'outside') } })
  check('tree on an unregistered root is rejected', unknownRoot.status === 403, unknownRoot.raw)

  const bySid = await call('tree', { query: { sid: 'sess-1', path: workspace } })
  check(
    'tree resolves the root from the session',
    bySid.status === 200 && Array.isArray(bySid.body.entries) && bySid.body.root === workspace,
    bySid.raw,
  )
  check(
    'tree lists folders before files',
    bySid.body && bySid.body.entries.length > 0 && bySid.body.entries[0].dir === true,
    JSON.stringify(bySid.body && bySid.body.entries),
  )

  const byKnownRoot = await call('tree', { query: { root: workspace, path: workspace } })
  check('tree accepts a registered workspace as root', byKnownRoot.status === 200, byKnownRoot.raw)

  const byWorkspaceId = await call('tree', { query: { wsid: 'ws-1', path: workspace } })
  check('tree accepts a workspace id', byWorkspaceId.status === 200, byWorkspaceId.raw)

  const badSid = await call('tree', { query: { sid: 'nope', path: workspace } })
  check('unknown session id is refused', badSid.status === 409, badSid.raw)

  // The known-root set is cached for a second. A workspace registered inside that
  // window used to be refused; a miss now re-walks the registries before saying no.
  const lateDir = path.join(base, 'late-workspace')
  await fsp.mkdir(lateDir, { recursive: true })
  await call('tree', { query: { sid: 'sess-1' } })
  registryRows.push({ id: 'ws-late', workspaceId: 'ws-late', path: lateDir, title: 'late' })
  const lateRoot = await call('tree', { query: { root: lateDir, path: lateDir } })
  check('a workspace registered just now is accepted immediately', lateRoot.status === 200, lateRoot.raw)

  const escape = await call('file', { query: { sid: 'sess-1', path: path.join(base, 'outside', 'secret.txt') } })
  check('absolute path outside the root is refused', escape.status === 403, escape.raw)

  const dotdot = await call('file', { query: { sid: 'sess-1', path: path.join(workspace, '..', 'outside', 'secret.txt') } })
  check('dot-dot traversal is refused', dotdot.status === 403, dotdot.raw)

  if (junctionReady) {
    const viaLink = await call('file', { query: { sid: 'sess-1', path: path.join(junction, 'secret.txt') } })
    check('junction inside the workspace cannot read outside', viaLink.status === 403, viaLink.raw)
    const linkTree = await call('tree', { query: { sid: 'sess-1', path: junction } })
    check('junction cannot be listed through the workspace', linkTree.status === 403, linkTree.raw)
    const linkWrite = await post('write', { sid: 'sess-1', path: path.join(junction, 'planted.txt'), text: 'x' })
    check('junction cannot be written through the workspace', linkWrite.status === 403, linkWrite.raw)
    const planted = await fsp.stat(path.join(base, 'outside', 'planted.txt')).catch(() => null)
    check('no file escaped through the junction', planted === null)
    const listing = await call('tree', { query: { sid: 'sess-1' } })
    const names = listing.status === 200 ? listing.body.entries.map((entry) => entry.name) : []
    check('a fence-crossing link is not advertised in the tree', !names.includes('link-out'), names.join(','))
  } else {
    console.log('  skip junction cases (could not create a junction here)')
  }

  // --- reads ------------------------------------------------------------
  const read = await call('file', { query: { sid: 'sess-1', path: path.join(workspace, 'README.md') } })
  check('file reads text inside the workspace', read.status === 200 && read.body.text.includes('hello'), read.raw)
  check('file returns a version token', read.status === 200 && /^\d+:\d+:\d+$/.test(String(read.body.version)), read.body && read.body.version)

  const missing = await call('file', { query: { sid: 'sess-1', path: path.join(workspace, 'nope.txt') } })
  check('missing file answers 404-ish instead of crashing', missing.status === 400 || missing.status === 404, missing.raw)

  const noPath = await call('file', { query: { sid: 'sess-1' } })
  check('file without a path is refused', noPath.status === 400, noPath.raw)

  const noPathStat = await call('stat', { query: { sid: 'sess-1' } })
  check('stat without a path is refused', noPathStat.status === 400, noPathStat.raw)

  const rawImage = await call('raw', { query: { sid: 'sess-1', path: path.join(workspace, 'README.md') } })
  check('raw serves bytes with a content type', rawImage.status === 200 && String(rawImage.headers['content-type']).length > 0, rawImage.raw.slice(0, 120))

  // --- encodings --------------------------------------------------------
  // Alipay and WeChat exports are GBK; decoding them as UTF-8 is what turned a
  // statement into replacement characters.
  const gbkPath = path.join(workspace, 'gbk.csv')
  await fsp.writeFile(gbkPath, Buffer.from([0xd6, 0xd0, 0xce, 0xc4, 0x2c, 0x31, 0x0a]))
  const gbk = await call('file', { query: { sid: 'sess-1', path: gbkPath } })
  check('GBK text is decoded, not mangled', gbk.status === 200 && gbk.body.text.startsWith('中文'), JSON.stringify(gbk.body && gbk.body.text))
  check('GBK text reports its encoding', gbk.body && gbk.body.encoding === 'gb18030', gbk.body && gbk.body.encoding)

  const bomPath = path.join(workspace, 'bom.txt')
  await fsp.writeFile(bomPath, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('你好', 'utf8')]))
  const bom = await call('file', { query: { sid: 'sess-1', path: bomPath } })
  check('a UTF-8 BOM is stripped', bom.status === 200 && bom.body.text === '你好', JSON.stringify(bom.body && bom.body.text))

  const utf16Path = path.join(workspace, 'utf16.txt')
  await fsp.writeFile(utf16Path, Buffer.from('abc', 'utf16le'))
  const utf16 = await call('file', { query: { sid: 'sess-1', path: utf16Path } })
  check('BOM-less UTF-16LE is detected', utf16.status === 200 && utf16.body.text === 'abc', JSON.stringify(utf16.body && utf16.body.text))
  check('UTF-16 reports its encoding', utf16.body && utf16.body.encoding === 'utf-16le', utf16.body && utf16.body.encoding)

  const binaryPath = path.join(workspace, 'blob.bin')
  await fsp.writeFile(binaryPath, Buffer.from([0x00, 0x01, 0x02, 0x00, 0xff, 0xfe, 0x00]))
  const blob = await call('file', { query: { sid: 'sess-1', path: binaryPath } })
  check('a real binary still reports binary', blob.status === 200 && blob.body.binary === true, blob.raw)

  const gbkSearch = await call('search', { query: { sid: 'sess-1', q: '中文' } })
  check(
    'search matches text inside a GBK file',
    gbkSearch.status === 200 && gbkSearch.body.results.some((hit) => hit.path.endsWith('gbk.csv')),
    gbkSearch.raw.slice(0, 200),
  )

  // A read stops at 8MB, which can land inside a multi-byte character. That must
  // not turn a valid UTF-8 file into "some other encoding".
  const bigPath = path.join(workspace, 'big-utf8.txt')
  const maxRead = 8 * 1024 * 1024
  await fsp.writeFile(bigPath, Buffer.concat([Buffer.alloc(maxRead - 1, 0x61), Buffer.from('中文', 'utf8')]))
  const big = await call('file', { query: { sid: 'sess-1', path: bigPath } })
  check(
    'a cut inside a multi-byte character still decodes as UTF-8',
    big.status === 200 && big.body.encoding === 'utf-8' && !big.body.text.includes('\ufffd'),
    big.body && (big.body.encoding + ' / ' + String(big.body.text.slice(-4))),
  )
  check('a truncated read reports truncated', big.body && big.body.truncated === true && big.body.loaded === maxRead, big.body && String(big.body.loaded))
  await fsp.rm(bigPath, { force: true })

  // --- documents --------------------------------------------------------
  const doc = await call('docx', { query: { sid: 'sess-1', path: path.join(workspace, 'report.docx') } })
  const blocks = doc.body && Array.isArray(doc.body.blocks) ? doc.body.blocks : []
  const paragraph = (predicate) => blocks.find((block) => block.type === 'p' && predicate(block))
  check('docx answers with blocks', doc.status === 200 && blocks.length > 0, doc.raw.slice(0, 200))
  check(
    'docx keeps the paragraph text',
    Boolean(paragraph((block) => block.runs.some((run) => run.text.includes('季度报告')))),
    JSON.stringify(blocks.slice(0, 2)),
  )
  check('docx maps the Title style', Boolean(paragraph((block) => block.style === 'Title')), JSON.stringify(blocks[0]))
  check('docx maps Heading1', Boolean(paragraph((block) => block.style === 'Heading1')))
  const bold = paragraph((block) => block.runs.some((run) => run.b))
  check('docx keeps run formatting', Boolean(bold), JSON.stringify(bold && bold.runs))
  check('docx keeps alignment', Boolean(paragraph((block) => block.align === 'center')))
  check('docx marks list paragraphs', Boolean(paragraph((block) => block.list)))
  const table = blocks.find((block) => block.type === 'table')
  check(
    'docx returns tables as rows and cells',
    Boolean(table) && table.rows.length === 2 && table.rows[0].cells.length === 2,
    JSON.stringify(table && table.rows),
  )
  check('docx reports no images for a text-only document', doc.body && doc.body.images === 0, doc.body && String(doc.body.images))
  check('docx returns a version token', Boolean(doc.body && /^\d+:\d+:\d+$/.test(String(doc.body.version))), doc.body && doc.body.version)

  const notZip = await call('docx', { query: { sid: 'sess-1', path: path.join(workspace, 'fake.docx') } })
  check('a non-zip .docx is rejected instead of crashing', notZip.status === 400, notZip.raw)

  const docxEscape = await call('docx', { query: { sid: 'sess-1', path: path.join(base, 'outside', 'secret.txt') } })
  check('docx outside the root is refused', docxEscape.status === 403, docxEscape.raw)
  const bigDocStarted = Date.now()
  const bigDoc = await call('docx', { query: { sid: 'sess-1', path: path.join(workspace, 'big-table.docx') } })
  const bigDocMs = Date.now() - bigDocStarted
  let bigDocBlocks = 0
  const countDocxBlocks = (list) => {
    for (const block of list || []) {
      bigDocBlocks += 1
      if (block && block.type === 'table') {
        for (const row of block.rows || []) {
          for (const cell of row.cells || []) countDocxBlocks(cell.blocks)
        }
      }
    }
  }
  countDocxBlocks(bigDoc.body && bigDoc.body.blocks)
  check(
    'docx nested tables share one block budget and stop scanning early',
    bigDoc.status === 200 &&
      bigDoc.body &&
      bigDoc.body.truncated === true &&
      bigDocBlocks <= 4000 &&
      bigDoc.rawBytes.length < 1500000 &&
      bigDocMs < 1500,
    `status=${bigDoc.status} truncated=${bigDoc.body && bigDoc.body.truncated} blocks=${bigDocBlocks} bytes=${bigDoc.rawBytes.length} ms=${bigDocMs}`,
  )

  // --- spreadsheets -----------------------------------------------------
  const book = await call('sheet', { query: { sid: 'sess-1', path: path.join(workspace, 'books.xlsx') } })
  const sheets = book.body && Array.isArray(book.body.sheets) ? book.body.sheets : []
  const first = sheets[0] || { rows: [], cols: 0 }
  const cell = (row, col) => (first.rows[row] ? first.rows[row][col] : null)
  check('sheet answers with worksheets', book.status === 200 && sheets.length === 2, book.raw.slice(0, 200))
  check('sheet keeps workbook order and names', sheets[0] && sheets[0].name === 'Sheet1' && sheets[1].name === 'Sheet2', JSON.stringify(sheets.map((sheet) => sheet.name)))
  check('sheet resolves shared strings', Boolean(cell(0, 0)) && cell(0, 0).v === '月份', JSON.stringify(cell(0, 0)))
  check('sheet joins shared-string runs', Boolean(cell(2, 0)) && cell(2, 0).v === '合计', JSON.stringify(cell(2, 0)))
  check('sheet formats a date serial', Boolean(cell(1, 0)) && /^\d{4}-\d{2}-\d{2}$/.test(cell(1, 0).v), JSON.stringify(cell(1, 0)))
  check('sheet keeps plain numbers numeric', Boolean(cell(1, 1)) && cell(1, 1).v === '1234.5' && cell(1, 1).t === 'n', JSON.stringify(cell(1, 1)))
  check('sheet formats percentages', Boolean(cell(2, 1)) && cell(2, 1).v === '42%', JSON.stringify(cell(2, 1)))
  check('sheet applies bold and fill from styles', Boolean(cell(0, 0)) && cell(0, 0).b === 1 && cell(0, 0).bg === 'FFF2CC', JSON.stringify(cell(0, 0)))
  check('sheet applies alignment from styles', Boolean(cell(2, 1)) && cell(2, 1).al === 'c', JSON.stringify(cell(2, 1)))
  check('sheet reads inline strings', Boolean(cell(4, 0)) && cell(4, 0).v === '内联字符串', JSON.stringify(cell(4, 0)))
  check('sheet falls back to the formula text', Boolean(cell(4, 2)) && cell(4, 2).v === '=SUM(B2:B3)', JSON.stringify(cell(4, 2)))
  check('sheet keeps the merged anchor span', Boolean(cell(4, 0)) && cell(4, 0).cs === 2, JSON.stringify(cell(4, 0)))
  check('sheet blanks the covered merge cell', Boolean(cell(4, 1)) && cell(4, 1).h === 1, JSON.stringify(cell(4, 1)))
  check('sheet keeps interior empty rows', first.rows.length === 5, String(first.rows.length))
  check('sheet reports an empty worksheet as 0 rows', Boolean(sheets[1]) && sheets[1].rows.length === 0, JSON.stringify(sheets[1] && sheets[1].rows.length))
  check('sheet returns a version token', Boolean(book.body && /^\d+:\d+:\d+$/.test(String(book.body.version))), book.body && book.body.version)
  check('a normal workbook is not marked truncated', book.status === 200 && book.body.truncated === false, book.raw.slice(0, 160))
  const wide = await call('sheet', { query: { sid: 'sess-1', path: path.join(workspace, 'wide.xlsx') } })
  const wideFirst = wide.body && wide.body.sheets && wide.body.sheets[0]
  check(
    'sheet flags content dropped beyond the 200-column cap as truncated',
    wide.status === 200 &&
      wide.body.truncated === true &&
      wideFirst &&
      wideFirst.cols === 1 &&
      wideFirst.rows.length === 1 &&
      wideFirst.rows[0].length === 1 &&
      wideFirst.rows[0][0] &&
      wideFirst.rows[0][0].v === '1',
    `status=${wide.status} body=${wide.raw.slice(0, 260)}`,
  )

  const notBook = await call('sheet', { query: { sid: 'sess-1', path: path.join(workspace, 'fake.xlsx') } })
  check('a non-zip .xlsx is rejected instead of crashing', notBook.status === 400, notBook.raw)

  const sheetEscape = await call('sheet', { query: { sid: 'sess-1', path: path.join(base, 'outside', 'secret.txt') } })
  check('sheet outside the root is refused', sheetEscape.status === 403, sheetEscape.raw)
  const overStarted = Date.now()
  const overCap = await call('sheet', { query: { sid: 'sess-1', path: path.join(workspace, 'overcap.xlsx') } })
  const overCapMs = Date.now() - overStarted
  const overSheet = overCap.body && overCap.body.sheets && overCap.body.sheets[0]
  check(
    'sheet stops at its cell/scan budget instead of parsing every input cell',
    overCap.status === 200 &&
      overCap.body.truncated === true &&
      overSheet &&
      overSheet.rows.length * overSheet.cols <= 62000 &&
      overCap.rawBytes.length < 2000000 &&
      overCapMs < 1500,
    `status=${overCap.status} rows=${overSheet && overSheet.rows.length} cols=${overSheet && overSheet.cols} bytes=${overCap.rawBytes.length} ms=${overCapMs}`,
  )
  // The parse runs on office-worker.js: ping is answered while the worker burns
  // CPU on a large workbook, proving the Host main thread is not blocked.
  const responsiveSheet = beginCall('sheet', { query: { sid: 'sess-1', path: path.join(workspace, 'overcap.xlsx') } })
  await new Promise((resolve) => setTimeout(resolve, 25))
  const responsivePingStart = Date.now()
  const responsivePing = await call('ping')
  const responsivePingMs = Date.now() - responsivePingStart
  await responsiveSheet.promise
  const responsiveSheetRes = responsiveSheet.res.json()
  check(
    'Host ping stays responsive while a large workbook parses on the office worker',
    responsivePing.status === 200 &&
      responsivePingMs < 300 &&
      responsiveSheet.res.state.status === 200 &&
      responsiveSheetRes &&
      responsiveSheetRes.truncated === true,
    `ping=${responsivePingMs}ms sheetStatus=${responsiveSheet.res.state.status}`,
  )
  const sparse = await call('sheet', { query: { sid: 'sess-1', path: path.join(workspace, 'sparse12.xlsx') } })
  const sparseSheets = (sparse.body && sparse.body.sheets) || []
  const denseCells = sparseSheets.reduce((sum, sheet) => sum + sheet.rows.length * sheet.cols, 0)
  check(
    'sheet caps dense area across sparse workbook sheets',
    sparse.status === 200 &&
      sparse.body.truncated === true &&
      denseCells <= 420000 &&
      sparse.rawBytes.length < 4000000,
    `status=${sparse.status} sheets=${sparseSheets.length} dense=${denseCells} bytes=${sparse.rawBytes.length}`,
  )
  const bomb = await call('sheet', { query: { sid: 'sess-1', path: path.join(workspace, 'bomb.xlsx') } })
  check(
    'sheet caps total inflated XML across workbook parts',
    bomb.status === 400 && /解压/.test(String(bomb.body && bomb.body.error)),
    `status=${bomb.status} ${bomb.raw.slice(0, 160)}`,
  )

  const pdfRaw = await call('raw', { query: { sid: 'sess-1', path: path.join(workspace, 'manual.pdf') } })
  check(
    'raw serves a .pdf as application/pdf',
    pdfRaw.status === 200 && String(pdfRaw.headers['content-type']) === 'application/pdf',
    String(pdfRaw.headers && pdfRaw.headers['content-type']),
  )
  const docxRaw = await call('raw', { query: { sid: 'sess-1', path: path.join(workspace, 'report.docx') } })
  check(
    'raw falls back to octet-stream for unknown types',
    docxRaw.status === 200 && String(docxRaw.headers['content-type']) === 'application/octet-stream',
    String(docxRaw.headers && docxRaw.headers['content-type']),
  )
  check(
    'raw marks every response nosniff',
    String(pdfRaw.headers['x-content-type-options']) === 'nosniff',
    JSON.stringify(pdfRaw.headers),
  )
  const svgRaw = await call('raw', { query: { sid: 'sess-1', path: path.join(workspace, 'evil.svg') } })
  check(
    'raw keeps a scriptable document inert',
    svgRaw.status === 200 &&
      /sandbox/.test(String(svgRaw.headers['content-security-policy'])) &&
      /^attachment/.test(String(svgRaw.headers['content-disposition'])),
    JSON.stringify(svgRaw.headers),
  )
  check(
    'raw leaves an inline viewer type alone',
    pdfRaw.status === 200 && pdfRaw.headers['content-disposition'] === undefined,
    JSON.stringify(pdfRaw.headers),
  )
  // --- HTML preview resources -------------------------------------------
  const siteIndex = path.join(workspace, 'site', 'index.html')
  const previewInfo = await call('preview', { query: { sid: 'sess-1', path: siteIndex } })
  const previewBase = previewInfo.body && previewInfo.body.base
  check(
    'preview resolves a signed base directory for HTML',
    previewInfo.status === 200 && /^\/dsh-ide\/preview\/[^/]+\/site\/$/.test(String(previewBase)),
    previewInfo.raw,
  )
  const previewToken = String(previewBase).split('/')[3]
  const previewHtml = await callUrl(String(previewBase) + 'index.html', {
    headers: { 'sec-fetch-site': 'cross-site', origin: 'null' },
  })
  const previewCsp = String(previewHtml.headers && previewHtml.headers['content-security-policy'])
  check(
    'preview serves HTML from an opaque sandbox that can run page scripts',
    previewHtml.status === 200 &&
      /^text\/html/.test(String(previewHtml.headers['content-type'])) &&
      /sandbox/.test(previewCsp) &&
      /allow-scripts/.test(previewCsp) &&
      !/allow-same-origin/.test(previewCsp),
    `status=${previewHtml.status} headers=${JSON.stringify(previewHtml.headers)}`,
  )
  check(
    'preview response is nosniff/no-referrer and usable from the opaque frame',
      previewHtml.headers['x-content-type-options'] === 'nosniff' &&
      previewHtml.headers['referrer-policy'] === 'no-referrer' &&
      previewHtml.headers['access-control-allow-origin'] === '*' &&
      /预览页面/.test(previewHtml.raw),
    JSON.stringify(previewHtml.headers),
  )
  const previewCss = await callUrl(String(previewBase) + 'styles.css', {
    headers: { 'sec-fetch-site': 'cross-site', origin: 'null' },
  })
  check(
    'preview resolves a relative stylesheet from the signed base',
    previewCss.status === 200 &&
      /^text\/css/.test(String(previewCss.headers['content-type'])) &&
      previewCss.headers['access-control-allow-origin'] === '*' &&
      previewCss.raw.includes('rgb(18, 52, 86)'),
    previewCss.raw.slice(0, 160),
  )
  const previewModule = await callUrl(String(previewBase) + 'app.js')
  check(
    'preview serves ES modules as JavaScript with CORS',
    previewModule.status === 200 &&
      /^text\/javascript/.test(String(previewModule.headers['content-type'])) &&
      previewModule.headers['access-control-allow-origin'] === '*' &&
      previewModule.raw.includes('export const ready'),
    String(previewModule.headers && previewModule.headers['content-type']),
  )
  const previewJson = await callUrl(String(previewBase) + 'data.json')
  check(
    'preview serves sibling JSON for fetch()',
    previewJson.status === 200 &&
      /^application\/json/.test(String(previewJson.headers['content-type'])) &&
      previewJson.headers['access-control-allow-origin'] === '*',
    previewJson.raw,
  )
  const previewSvg = await callUrl(String(previewBase) + 'assets/pixel.svg')
  check(
    'preview serves relative SVG assets inside the same sandbox policy',
    previewSvg.status === 200 &&
      /^image\/svg\+xml/.test(String(previewSvg.headers['content-type'])) &&
      /sandbox/.test(String(previewSvg.headers['content-security-policy'])),
    JSON.stringify(previewSvg.headers),
  )
  const forgedPreview = await callUrl('/dsh-ide/preview/forged.signature/site/index.html')
  check('preview rejects an unsigned or forged root token', forgedPreview.status === 403, forgedPreview.raw)
  const traversalPreview = await callUrl('/dsh-ide/preview/' + previewToken + '/%2e%2e/outside/secret.txt')
  check('preview rejects encoded traversal segments', traversalPreview.status === 403, traversalPreview.raw)
  if (junctionReady) {
    const linkPreview = await callUrl('/dsh-ide/preview/' + previewToken + '/link-out/secret.txt')
    check('preview cannot follow a junction outside the workspace', linkPreview.status === 403, linkPreview.raw)
  }
  const nonHtmlPreview = await call('preview', { query: { sid: 'sess-1', path: path.join(workspace, 'README.md') } })
  check('preview base is only issued for HTML documents', nonHtmlPreview.status === 400, nonHtmlPreview.raw)
  const outsidePreview = await call('preview', {
    query: { sid: 'sess-1', path: path.join(base, 'outside', 'secret.txt') },
  })
  check('preview base cannot be minted outside the workspace', outsidePreview.status === 403, outsidePreview.raw)
  const previewRaw = await call('raw', { query: { sid: 'sess-1', path: siteIndex } })
  check(
    'raw still refuses to serve HTML as a scriptable document',
    previewRaw.status === 200 && String(previewRaw.headers['content-type']) === 'application/octet-stream',
    String(previewRaw.headers && previewRaw.headers['content-type']),
  )
  // --- raw cache / range / streaming ------------------------------------
  const readmePath = path.join(workspace, 'README.md')
  const readmeBytes = await fsp.readFile(readmePath)
  const readmeStat = await call('stat', { query: { sid: 'sess-1', path: readmePath } })
  const readmeVersion = readmeStat.body && readmeStat.body.version
  const cachedRaw = await call('raw', { query: { sid: 'sess-1', path: readmePath, v: readmeVersion } })
  check(
    'versioned raw is privately immutable with a strong ETag',
    cachedRaw.status === 200 &&
      /private/.test(String(cachedRaw.headers['cache-control'])) &&
      /immutable/.test(String(cachedRaw.headers['cache-control'])) &&
      Boolean(cachedRaw.headers.etag) &&
      cachedRaw.headers['accept-ranges'] === 'bytes' &&
      cachedRaw.rawBytes.equals(readmeBytes),
    JSON.stringify(cachedRaw.headers),
  )
  const plainRaw = await call('raw', { query: { sid: 'sess-1', path: readmePath } })
  check(
    'unversioned raw revalidates instead of caching forever',
    plainRaw.status === 200 &&
      /no-cache/.test(String(plainRaw.headers['cache-control'])) &&
      !/immutable/.test(String(plainRaw.headers['cache-control'])) &&
      plainRaw.headers.etag === cachedRaw.headers.etag,
    JSON.stringify(plainRaw.headers),
  )
  const notModified = await call('raw', {
    query: { sid: 'sess-1', path: readmePath },
    headers: { 'if-none-match': cachedRaw.headers.etag },
  })
  check(
    'raw answers matching If-None-Match with 304 and no body',
    notModified.status === 304 && notModified.rawBytes.length === 0 && notModified.headers.etag === cachedRaw.headers.etag,
    `status=${notModified.status} bytes=${notModified.rawBytes.length}`,
  )
  const firstRange = await call('raw', {
    query: { sid: 'sess-1', path: readmePath },
    headers: { range: 'bytes=0-4' },
  })
  check(
    'raw serves a byte range with 206 metadata and exact bytes',
    firstRange.status === 206 &&
      firstRange.headers['content-range'] === `bytes 0-4/${readmeBytes.length}` &&
      firstRange.headers['content-length'] === '5' &&
      firstRange.rawBytes.equals(readmeBytes.subarray(0, 5)),
    JSON.stringify(firstRange.headers),
  )
  const suffixRange = await call('raw', {
    query: { sid: 'sess-1', path: readmePath },
    headers: { range: 'bytes=-5' },
  })
  check(
    'raw supports a suffix byte range',
    suffixRange.status === 206 && suffixRange.rawBytes.equals(readmeBytes.subarray(readmeBytes.length - 5)),
    `status=${suffixRange.status} ${JSON.stringify(suffixRange.headers)}`,
  )
  const staleIfRange = await call('raw', {
    query: { sid: 'sess-1', path: readmePath },
    headers: { range: 'bytes=0-4', 'if-range': '"stale-version"' },
  })
  check(
    'raw ignores Range when If-Range no longer matches',
    staleIfRange.status === 200 && staleIfRange.rawBytes.equals(readmeBytes),
    `status=${staleIfRange.status}`,
  )
  const badRange = await call('raw', {
    query: { sid: 'sess-1', path: readmePath },
    headers: { range: 'bytes=9999-' },
  })
  check(
    'raw answers an unsatisfiable range with 416',
    badRange.status === 416 &&
      badRange.headers['content-range'] === `bytes */${readmeBytes.length}` &&
      badRange.rawBytes.length === 0,
    `status=${badRange.status} ${JSON.stringify(badRange.headers)}`,
  )
  const headRaw = await call('raw', { query: { sid: 'sess-1', path: readmePath }, method: 'HEAD' })
  check(
    'raw HEAD returns headers without streaming a body',
    headRaw.status === 200 &&
      headRaw.rawBytes.length === 0 &&
      headRaw.headers['content-length'] === String(readmeBytes.length),
    `status=${headRaw.status} bytes=${headRaw.rawBytes.length}`,
  )
  const largePath = path.join(workspace, 'large.bin')
  const largePromise = call('raw', { query: { sid: 'sess-1', path: largePath } })
  await new Promise((resolve) => setTimeout(resolve, 5))
  const pingStarted = Date.now()
  const rawPing = await call('ping')
  const rawPingMs = Date.now() - pingStarted
  const largeRaw = await largePromise
  check(
    'large raw streams to completion',
    largeRaw.status === 200 && largeRaw.rawBytes.length === 4 * 1024 * 1024 && largeRaw.headers['accept-ranges'] === 'bytes',
    `status=${largeRaw.status} bytes=${largeRaw.rawBytes.length}`,
  )
  check(
    'ping stays responsive during a large raw transfer',
    rawPing.status === 200 && rawPingMs < 300,
    `ping=${rawPingMs}ms status=${rawPing.status}`,
  )

  // --- browse (folder picker) ------------------------------------------
  const browse = await call('browse', { query: { path: base } })
  check('browse lists directories only', browse.status === 200 && browse.body.entries.every((entry) => entry.dir === true), browse.raw)
  const browseMissing = await call('browse', { query: { path: path.join(base, 'nothing-here') } })
  check('browse on a missing directory answers 404', browseMissing.status === 404, browseMissing.raw)

  // --- writes -----------------------------------------------------------
  const target = path.join(workspace, 'src', 'app.js')
  const before = await call('stat', { query: { sid: 'sess-1', path: target } })
  const firstWrite = await post('write', { sid: 'sess-1', path: target, text: 'const answer = 43\n', version: before.body.version })
  check('write succeeds with a matching version', firstWrite.status === 200, firstWrite.raw)
  check('write reports a new version', firstWrite.status === 200 && firstWrite.body.version !== before.body.version)
  const onDisk = await fsp.readFile(target, 'utf8')
  check('write lands the exact content', onDisk === 'const answer = 43\n', JSON.stringify(onDisk))

  const stale = await post('write', { sid: 'sess-1', path: target, text: 'nope', version: before.body.version })
  check('stale version conflicts with 409', stale.status === 409, stale.raw)
  check('conflict answers with the current version', stale.status === 409 && typeof stale.body.version === 'string')
  check('conflicting write left the file alone', (await fsp.readFile(target, 'utf8')) === 'const answer = 43\n')

  const leftovers = (await fsp.readdir(path.join(workspace, 'src'))).filter((name) => name.includes('.dsh-ide-'))
  check('atomic write leaves no temp file behind', leftovers.length === 0, leftovers.join(','))

  const newFile = await post('write', { sid: 'sess-1', path: path.join(workspace, 'src', 'fresh.js'), text: 'export {}\n' })
  check('write creates a new file inside the workspace', newFile.status === 200, newFile.raw)

  // Two tabs saving from the same base version used to pass the stat check
  // concurrently and the last rename silently won. The per-path lock makes the
  // second writer re-stat inside the lock and answer 409.
  for (let round = 1; round <= 3; round += 1) {
    const racePath = path.join(workspace, 'src', `race-${round}.txt`)
    await fsp.writeFile(racePath, 'base\n', 'utf8')
    const raceStat = await call('stat', { query: { sid: 'sess-1', path: racePath } })
    const raceVersion = raceStat.body && raceStat.body.version
    const textA = `writer A round ${round}\n`
    const textB = `writer B wrote more bytes in round ${round}\n`
    const [raceA, raceB] = await Promise.all([
      post('write', { sid: 'sess-1', path: racePath, text: textA, version: raceVersion }),
      post('write', { sid: 'sess-1', path: racePath, text: textB, version: raceVersion }),
    ])
    const statuses = [raceA.status, raceB.status].sort()
    const winnerText = raceA.status === 200 ? textA : raceB.status === 200 ? textB : null
    const raceOnDisk = await fsp.readFile(racePath, 'utf8')
    check(
      `concurrent same-version writes: exactly one succeeds and the other conflicts (round ${round})`,
      statuses[0] === 200 && statuses[1] === 409 && winnerText !== null && raceOnDisk === winnerText,
      `statuses=${statuses} onDisk=${JSON.stringify(raceOnDisk)} bodyA=${raceA.raw} bodyB=${raceB.raw}`,
    )
    check(
      `the conflict names the version left by the winner (round ${round})`,
      (raceA.status === 409 ? raceA : raceB).body && (raceA.status === 409 ? raceA : raceB).body.version === (raceA.status === 200 ? raceA : raceB).body.version,
    )
  }
  const raceLeftovers = (await fsp.readdir(path.join(workspace, 'src'))).filter((name) => name.includes('.dsh-ide-'))
  check('concurrent saves leave no temp file behind', raceLeftovers.length === 0, raceLeftovers.join(','))

  const outsideWrite = await post('write', { sid: 'sess-1', path: path.join(base, 'outside', 'pwn.txt'), text: 'x' })
  check('write outside the root is refused', outsideWrite.status === 403, outsideWrite.raw)

  const create = await post('create', { sid: 'sess-1', path: path.join(workspace, 'created.txt') })
  check('create makes an empty file', create.status === 200, create.raw)
  const createAgain = await post('create', { sid: 'sess-1', path: path.join(workspace, 'created.txt') })
  check('create refuses to overwrite', createAgain.status === 400, createAgain.raw)

  const mkdir = await post('mkdir', { sid: 'sess-1', path: path.join(workspace, 'docs') })
  check('mkdir creates a directory', mkdir.status === 200, mkdir.raw)

  const renamed = await post('rename', {
    sid: 'sess-1',
    path: path.join(workspace, 'created.txt'),
    to: path.join(workspace, 'renamed.txt'),
  })
  check('rename works inside the workspace', renamed.status === 200, renamed.raw)

  const escapeRename = await post('rename', {
    sid: 'sess-1',
    path: path.join(workspace, 'renamed.txt'),
    to: path.join(base, 'outside', 'renamed.txt'),
  })
  check('rename cannot leave the workspace', escapeRename.status === 403, escapeRename.raw)

  // rename() replaces an existing target on POSIX and Windows alike, and nothing
  // puts the replaced file in the trash - so the guard has to refuse it.
  const keepA = path.join(workspace, 'keep-a.txt')
  const keepB = path.join(workspace, 'keep-b.txt')
  await fsp.writeFile(keepA, 'AAAA', 'utf8')
  await fsp.writeFile(keepB, 'BBBB', 'utf8')
  const clashRename = await post('rename', { sid: 'sess-1', path: keepA, to: keepB })
  check('rename refuses to overwrite an existing target', clashRename.status === 409, clashRename.raw)
  check('the overwrite target keeps its bytes', (await fsp.readFile(keepB, 'utf8')) === 'BBBB')
  check('the rename source is still there', (await fsp.stat(keepA).catch(() => null)) !== null)
  await fsp.rm(keepA, { force: true })
  await fsp.rm(keepB, { force: true })

  // --- deletion is reversible -------------------------------------------
  const renamedPath = path.join(workspace, 'renamed.txt')
  const trashed = await post('trash', { sid: 'sess-1', path: renamedPath })
  check('trash answers with an entry id', trashed.status === 200 && typeof trashed.body.id === 'string', trashed.raw)
  check('trashed file leaves its old path', (await fsp.stat(renamedPath).catch(() => null)) === null)
  // The manifest is written (temp + rename) before the payload moves, so a
  // completed trash always has both files and no temp left in the bucket.
  const trashBucket = path.join(workspace, '.dsh-ide-trash', String(trashed.body && trashed.body.id))
  const trashBucketNames = await fsp.readdir(trashBucket).catch(() => [])
  const trashBucketMeta = JSON.parse((await fsp.readFile(path.join(trashBucket, 'meta.json'), 'utf8').catch(() => 'null')))
  check(
    'a trashed entry has a persisted manifest and its payload, with no temp left',
    trashBucketNames.includes('meta.json') &&
      trashBucketNames.includes('payload') &&
      !trashBucketNames.some((name) => name.endsWith('.tmp')) &&
      trashBucketMeta &&
      trashBucketMeta.path === renamedPath,
    `${trashBucketNames.join(',')} meta=${JSON.stringify(trashBucketMeta)}`,
  )

  const listedWithHidden = await call('tree', { query: { sid: 'sess-1', hidden: '1' } })
  const hiddenNames = listedWithHidden.status === 200 ? listedWithHidden.body.entries.map((entry) => entry.name) : []
  check('the trash folder is never listed', !hiddenNames.includes('.dsh-ide-trash'), hiddenNames.join(','))

  const restored = await post('restore', { sid: 'sess-1', id: trashed.body.id })
  check('restore puts the file back', restored.status === 200, restored.raw)
  check('restored file keeps its bytes', (await fsp.readFile(renamedPath, 'utf8')) === '')

  const restoredAgain = await post('restore', { sid: 'sess-1', id: trashed.body.id })
  check('restoring the same entry twice is refused', restoredAgain.status === 404 || restoredAgain.status === 409, restoredAgain.raw)

  const badTrashId = await post('restore', { sid: 'sess-1', id: '../../etc/passwd' })
  check('restore rejects a traversal id', badTrashId.status === 400, badTrashId.raw)

  const missingTrashId = await post('restore', { sid: 'sess-1', id: '20200101-000000-zzzz' })
  check('restore on an unknown id answers 404', missingTrashId.status === 404, missingTrashId.raw)

  const trashedFolder = await post('trash', { sid: 'sess-1', path: path.join(workspace, 'docs') })
  check('trash accepts a folder', trashedFolder.status === 200, trashedFolder.raw)
  const folderBack = await post('restore', { sid: 'sess-1', id: trashedFolder.body.id })
  check('restore brings a folder back', folderBack.status === 200, folderBack.raw)
  const purgedGone = await post('purge', { sid: 'sess-1', id: trashedFolder.body.id })
  check('purge on an already restored entry answers 404', purgedGone.status === 404, purgedGone.raw)

  const trashedSrc = await post('trash', { sid: 'sess-1', path: path.join(workspace, 'src') })
  check('trash accepts a non-empty folder', trashedSrc.status === 200, trashedSrc.raw)
  const srcBack = await post('restore', { sid: 'sess-1', id: trashedSrc.body.id })
  const srcContent = await fsp.readFile(path.join(workspace, 'src', 'app.js'), 'utf8').catch(() => '')
  check('restored folder keeps its contents', srcBack.status === 200 && srcContent.includes('answer'), srcContent)
  check(
    'rename is gone: there is no unlink endpoint left',
    (await post('remove', { sid: 'sess-1', path: renamedPath })).status === 404,
  )

  // Trashing the workspace root itself used to fail with a raw EPERM string that
  // carried the absolute path; it has to be refused up front.
  const trashWorkspace = await post('trash', { sid: 'sess-1', path: workspace })
  check(
    'trash refuses the workspace root',
    trashWorkspace.status === 400 && trashWorkspace.body && trashWorkspace.body.error === '不能删除工作区根目录',
    trashWorkspace.raw,
  )
  check('the workspace root survives that attempt', (await fsp.stat(workspace).catch(() => null)) !== null)

  // --- trash failures must never lose the original ------------------------
  // index.js and this test share the same fs.promises object, so a temporary
  // fault injected here is seen by the Host's next writeFile/rename call.
  const fsPromises = require('node:fs').promises
  const trashFailPath = path.join(workspace, 'trash-fail.txt')
  const trashDir = path.join(workspace, '.dsh-ide-trash')
  const bucketsBeforeFail = (await fsp.readdir(trashDir).catch(() => [])).length
  await fsp.writeFile(trashFailPath, 'must survive\n', 'utf8')
  const realWriteFile = fsPromises.writeFile
  fsPromises.writeFile = async (file, ...args) => {
    if (String(file).endsWith('meta.json.tmp')) {
      const error = new Error('simulated disk full')
      error.code = 'ENOSPC'
      throw error
    }
    return realWriteFile.call(fsPromises, file, ...args)
  }
  let metaFailed
  try {
    metaFailed = await post('trash', { sid: 'sess-1', path: trashFailPath })
  } finally {
    fsPromises.writeFile = realWriteFile
  }
  const afterMetaFailNames = await fsp.readdir(trashDir).catch(() => [])
  check(
    'a failed trash manifest write refuses the delete with 409',
    metaFailed.status === 409 && /回收站索引/.test(String(metaFailed.body && metaFailed.body.error)),
    metaFailed.raw,
  )
  check(
    'a failed trash manifest write leaves the original file and its bytes in place',
    (await fsp.stat(trashFailPath).catch(() => null)) !== null && (await fsp.readFile(trashFailPath, 'utf8')) === 'must survive\n',
  )
  check('a failed trash manifest write cleans up its bucket', afterMetaFailNames.length === bucketsBeforeFail, `${bucketsBeforeFail} -> ${afterMetaFailNames.join(',')}`)

  const realRename = fsPromises.rename
  fsPromises.rename = async (from, to) => {
    if (String(to).endsWith(path.sep + 'payload') || String(to).endsWith('/payload')) {
      const error = new Error('simulated sharing violation')
      error.code = 'EPERM'
      throw error
    }
    return realRename.call(fsPromises, from, to)
  }
  let payloadFailed
  try {
    payloadFailed = await post('trash', { sid: 'sess-1', path: trashFailPath })
  } finally {
    fsPromises.rename = realRename
  }
  const afterPayloadFailNames = await fsp.readdir(trashDir).catch(() => [])
  check(
    'a failed payload move refuses the delete with 409 and keeps the file',
    payloadFailed.status === 409 &&
      /无法移入回收站/.test(String(payloadFailed.body && payloadFailed.body.error)) &&
      (await fsp.readFile(trashFailPath, 'utf8')) === 'must survive\n',
    payloadFailed.raw,
  )
  check('a failed payload move removes the pre-written manifest bucket', afterPayloadFailNames.length === bucketsBeforeFail, `${bucketsBeforeFail} -> ${afterPayloadFailNames.join(',')}`)
  const trashAfterFailures = await post('trash', { sid: 'sess-1', path: trashFailPath })
  check(
    'trashing still works after the injected failures',
    trashAfterFailures.status === 200 && (await fsp.stat(trashFailPath).catch(() => null)) === null,
    trashAfterFailures.raw,
  )
  if (trashAfterFailures.body && trashAfterFailures.body.id) {
    await post('restore', { sid: 'sess-1', id: trashAfterFailures.body.id })
  }

  const writeToDir = await post('write', { sid: 'sess-1', path: path.join(workspace, 'src'), text: 'x' })
  check('write refuses a directory target', writeToDir.status === 400, writeToDir.raw)

  const writeViaGet = await call('write', { query: { sid: 'sess-1', path: target } })
  check('write requires POST', writeViaGet.status === 405, writeViaGet.raw)

  // --- stats batch ------------------------------------------------------
  const stats = await post('stats', {
    sid: 'sess-1',
    paths: [target, path.join(workspace, 'nope.txt'), path.join(base, 'outside', 'secret.txt')],
  })
  check('stats answers for every requested path', stats.status === 200 && Object.keys(stats.body.versions).length === 3, stats.raw)
  check('stats reports a missing file as null', stats.body.versions[path.join(workspace, 'nope.txt')] === null)
  check('stats never leaks an outside version', stats.body.versions[path.join(base, 'outside', 'secret.txt')] === null)

  const emptyStats = await post('stats', { sid: 'sess-1', paths: [] })
  check('stats tolerates an empty list', emptyStats.status === 200 && Object.keys(emptyStats.body.versions).length === 0, emptyStats.raw)

  const hiddenTree = await call('tree', { query: { sid: 'sess-1', hidden: '1' } })
  check('tree with hidden=1 still answers', hiddenTree.status === 200, hiddenTree.raw)

  // --- search -----------------------------------------------------------
  // Note: the write cases above rewrote src/app.js, so search for what is on
  // disk now instead of the fixture's original comment.
  const found = await call('search', { query: { sid: 'sess-1', q: 'answer' } })
  check('search finds a hit', found.status === 200 && found.body.results.length > 0, found.raw)
  const regexHit = await call('search', { query: { sid: 'sess-1', q: 'ans.er', regex: '1' } })
  check(
    'normal regex content search still returns line hits from the worker',
    regexHit.status === 200 && regexHit.body.results.some((hit) => hit.path.endsWith('app.js') && hit.line === 1),
    regexHit.raw.slice(0, 220),
  )
  const regexName = await call('search', { query: { sid: 'sess-1', q: 'app\\.js$', mode: 'name', regex: '1' } })
  check(
    'normal regex name search still returns matching paths',
    regexName.status === 200 && regexName.body.results.some((hit) => hit.path.endsWith('app.js')),
    regexName.raw.slice(0, 220),
  )

  const shortQuery = await call('search', { query: { sid: 'sess-1', q: 'n' } })
  check('search ignores one-character queries', shortQuery.status === 200 && shortQuery.body.results.length === 0)

  const redos = await call('search', { query: { sid: 'sess-1', q: '(a+)+$', regex: '1' } })
  check('search rejects nested quantifiers', redos.status === 400, redos.raw)

  const longRegex = await call('search', { query: { sid: 'sess-1', q: 'a'.repeat(300), regex: '1' } })
  check('search rejects an oversized pattern', longRegex.status === 400, longRegex.raw)

  const brokenRegex = await call('search', { query: { sid: 'sess-1', q: '([a-z', regex: '1' } })
  check('search rejects an invalid pattern', brokenRegex.status === 400, brokenRegex.raw)

  const redosStarted = Date.now()
  const badSearch = call('search', { query: { sid: 'sess-1', q: '(a|aa)+$', regex: '1', limit: '80' } })
  await new Promise((resolve) => setTimeout(resolve, 80))
  const heartbeatStarted = Date.now()
  const heartbeat = await call('ping')
  const heartbeatMs = Date.now() - heartbeatStarted
  const badSearchRes = await badSearch
  const badSearchMs = Date.now() - redosStarted
  check(
    'pathological regex is terminated at the worker deadline',
    badSearchRes.status === 200 &&
      badSearchRes.body &&
      badSearchRes.body.timedOut === true &&
      badSearchMs < 2500,
    `status=${badSearchRes.status} timedOut=${badSearchRes.body && badSearchRes.body.timedOut} ms=${badSearchMs}`,
  )
  check(
    'Host ping stays responsive while the regex worker backtracks',
    heartbeat.status === 200 && heartbeatMs < 500,
    `ping=${heartbeatMs}ms status=${heartbeat.status}`,
  )

  const namedOnly = await call('search', { query: { sid: 'sess-1', q: 'app', mode: 'name' } })
  check('name-mode search matches paths', namedOnly.status === 200 && namedOnly.body.results.some((hit) => hit.path.endsWith('app.js')), namedOnly.raw)
  const rootPrefixName = await call('search', { query: { sid: 'sess-1', q: 'workspace', mode: 'name' } })
  check(
    'plain name-mode search matches relative names, not the absolute root prefix',
    rootPrefixName.status === 200 && rootPrefixName.body.results.length === 0,
    rootPrefixName.raw.slice(0, 200),
  )
  check('a normal search response carries truncated=false', found.status === 200 && found.body.truncated === false, found.raw.slice(0, 200))

  // --- search worker: plain mode, encodings, truncation, limit, cancel ----
  const searchFixture = path.join(workspace, 'search-fixture.txt')
  await fsp.writeFile(
    searchFixture,
    [
      'AlphaNeedle first line',
      'needle-long-' + 'x'.repeat(600),
      'y'.repeat(4100) + 'tailneedle',
      'line with 中文 and spaces',
    ].join('\n'),
    'utf8',
  )
  const utf16SearchPath = path.join(workspace, 'utf16-search.txt')
  await fsp.writeFile(
    utf16SearchPath,
    Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('宽字符搜索词 WIDEneedle\n', 'utf16le')]),
  )
  const uppercasePlain = await call('search', { query: { sid: 'sess-1', q: 'ALPHANEEDLE' } })
  const uppercaseCase = await call('search', { query: { sid: 'sess-1', q: 'ALPHANEEDLE', case: '1' } })
  check(
    'plain content search runs in the worker and folds case unless case=1',
    uppercasePlain.status === 200 &&
      uppercasePlain.body.results.some((hit) => hit.path === searchFixture && hit.line === 1 && hit.text === 'AlphaNeedle first line') &&
      !uppercaseCase.body.results.some((hit) => hit.path === searchFixture),
    `${uppercasePlain.raw.slice(0, 180)} / ${uppercaseCase.raw.slice(0, 180)}`,
  )
  const longHit = await call('search', { query: { sid: 'sess-1', q: 'needle-long-', limit: '20' } })
  const longResult = ((longHit.body && longHit.body.results) || []).find((hit) => hit.path === searchFixture && hit.line === 2)
  check(
    'plain search keeps the 400-character snippet cap',
    Boolean(longResult) && longResult.text.length === 400 && longResult.text.startsWith('needle-long-'),
    JSON.stringify(longResult),
  )
  const tailHit = await call('search', { query: { sid: 'sess-1', q: 'tailneedle' } })
  check(
    'plain search matches only the first 4096 characters of a line (as regex does)',
    tailHit.status === 200 && !tailHit.body.results.some((hit) => hit.path === searchFixture),
    tailHit.raw.slice(0, 200),
  )
  const utf16Hit = await call('search', { query: { sid: 'sess-1', q: '宽字符搜索词' } })
  const utf16Ascii = await call('search', { query: { sid: 'sess-1', q: 'WIDEneedle', case: '1' } })
  check(
    'plain worker search decodes BOM UTF-16 files',
    utf16Hit.status === 200 &&
      utf16Hit.body.results.some((hit) => hit.path === utf16SearchPath && hit.line === 1) &&
      utf16Ascii.status === 200 &&
      utf16Ascii.body.results.some((hit) => hit.path === utf16SearchPath && hit.line === 1),
    `${utf16Hit.raw.slice(0, 160)} / ${utf16Ascii.raw.slice(0, 160)}`,
  )
  const limitPath = path.join(workspace, 'limit-lines.txt')
  await fsp.writeFile(limitPath, Array.from({ length: 6 }, (_, line) => `limitneedle ${line}`).join('\n') + '\n', 'utf8')
  const limited = await call('search', { query: { sid: 'sess-1', q: 'limitneedle', limit: '2' } })
  check(
    'plain search honours limit',
    limited.status === 200 &&
      limited.body.results.length === 2 &&
      limited.body.results.every((hit) => hit.path === limitPath && hit.line <= 2),
    limited.raw.slice(0, 240),
  )
  const plainRegex = await call('search', { query: { sid: 'sess-1', q: 'limitneedle [0-9]$', regex: '1', limit: '20' } })
  check(
    'regex search still matches the same worker fixtures',
    plainRegex.status === 200 && plainRegex.body.results.filter((hit) => hit.path === limitPath).length === 6,
    plainRegex.raw.slice(0, 240),
  )

  // Cancelling (client disconnect) terminates the running worker instead of
  // letting a pathological pattern hold it until the 750ms deadline.
  const abortedSearch = beginCall('search', { query: { sid: 'sess-1', q: '(a|aa)+$', regex: '1', limit: '80' } })
  await new Promise((resolve) => setTimeout(resolve, 60))
  const abortAt = Date.now()
  abortedSearch.res.emit('close')
  await abortedSearch.promise
  const abortElapsed = Date.now() - abortAt
  check(
    'an aborted search terminates its worker promptly without responding',
    abortElapsed < 400 && abortedSearch.res.state.status === 0 && abortedSearch.res.state.chunks.length === 0,
    `elapsed=${abortElapsed} status=${abortedSearch.res.state.status}`,
  )
  const pingAfterAbort = await call('ping')
  check('Host stays healthy after an aborted search', pingAfterAbort.status === 200, pingAfterAbort.raw)

  const outsideSearch = await call('search', { query: { root: path.join(base, 'outside'), q: 'secret' } })
  check('search on an unregistered root is refused', outsideSearch.status === 403, outsideSearch.raw)

  // --- files index ------------------------------------------------------
  const index = await call('files', { query: { sid: 'sess-1' } })
  check('files index returns workspace-relative paths', index.status === 200 && index.body.files.every((entry) => !path.isAbsolute(entry)), index.raw.slice(0, 200))
  const cachedIndex = await call('files', { query: { sid: 'sess-1' } })
  check(
    'files index keeps large files without statting or dropping them',
    cachedIndex.status === 200 && cachedIndex.body.files.includes('large.bin') && cachedIndex.body.files.length === index.body.files.length,
    `entries=${cachedIndex.body && cachedIndex.body.files.length}`,
  )
  check(
    'a normal file index is not marked truncated',
    index.status === 200 && index.body.truncated === false && index.body.reason === '',
    index.raw.slice(0, 160),
  )

  // --- walk caps are reported, not silent ---------------------------------
  const manyFiles = await call('files', { query: { wsid: 'ws-many' } })
  check(
    'file index reports truncation at the 4000-file cap',
    manyFiles.status === 200 &&
      manyFiles.body.truncated === true &&
      manyFiles.body.reason === 'files' &&
      manyFiles.body.files.length === 4000,
    `status=${manyFiles.status} count=${manyFiles.body && manyFiles.body.files.length} truncated=${manyFiles.body && manyFiles.body.truncated} reason=${manyFiles.body && manyFiles.body.reason}`,
  )
  const manySearch = await call('search', { query: { wsid: 'ws-many', q: 'file-000', mode: 'name' } })
  check(
    'name search carries the file-cap truncation flag',
    manySearch.status === 200 && manySearch.body.truncated === true && manySearch.body.results.length > 0,
    manySearch.raw.slice(0, 220),
  )
  const deepFiles = await call('files', { query: { wsid: 'ws-deep' } })
  const deepList = (deepFiles.body && deepFiles.body.files) || []
  check(
    'file index reports truncation at the depth cap and keeps what is in range',
    deepFiles.status === 200 &&
      deepFiles.body.truncated === true &&
      deepFiles.body.reason === 'depth' &&
      deepList.some((entry) => entry.endsWith('shallow.txt')) &&
      deepList.some((entry) => entry.endsWith('top.txt')) &&
      !deepList.some((entry) => entry.endsWith('deep.txt')),
    `truncated=${deepFiles.body && deepFiles.body.truncated} reason=${deepFiles.body && deepFiles.body.reason} files=${deepList.join(',')}`,
  )
  const deepSearch = await call('search', { query: { wsid: 'ws-deep', q: 'deep', regex: '1' } })
  check(
    'content search carries the depth-cap truncation flag',
    deepSearch.status === 200 && deepSearch.body.truncated === true && deepSearch.body.reason === 'depth',
    deepSearch.raw.slice(0, 240),
  )
  const probePath = path.join(workspace, 'cache-probe.txt')
  const createdProbe = await post('create', { sid: 'sess-1', path: probePath })
  const afterCreate = await call('files', { query: { sid: 'sess-1' } })
  const treeAfterCreate = await call('tree', { query: { sid: 'sess-1' } })
  check(
    'file and directory caches are invalidated by a mutation',
    createdProbe.status === 200 &&
      afterCreate.status === 200 &&
      afterCreate.body.files.includes('cache-probe.txt') &&
      treeAfterCreate.status === 200 &&
      treeAfterCreate.body.entries.some((entry) => entry.name === 'cache-probe.txt'),
    `create=${createdProbe.status} filesIndexed=${Boolean(afterCreate.body && afterCreate.body.files.includes('cache-probe.txt'))}`,
  )

  // --- retired endpoints ------------------------------------------------
  const debug = await call('debug')
  check('debug endpoint is gone', debug.status === 404, debug.raw)
  const logs = await call('logs')
  check('logs endpoint is gone', logs.status === 404, logs.raw)

  const logPost = await post('log', { stage: 'fail-x', detail: 'y'.repeat(9000) })
  check('log still accepts a bounded entry', logPost.status === 200, logPost.raw)

  // Trimming the serialized object cut records mid-JSON and made the whole file
  // unreadable; every line has to stay parseable.
  const logFile = path.join(os.tmpdir(), 'dsh-ide-client.log')
  const logLines = (await fsp.readFile(logFile, 'utf8').catch(() => '')).split('\n').filter(Boolean)
  const logTail = logLines[logLines.length - 1] || ''
  let logRecord = null
  try {
    logRecord = JSON.parse(logTail)
  } catch {
    logRecord = null
  }
  check('the log keeps one parseable JSON record per line', logRecord !== null && typeof logRecord.stage === 'string', logTail.slice(0, 160))

  // --- cross-site fence -------------------------------------------------
  const crossSite = await call('ping', { headers: { 'sec-fetch-site': 'cross-site' } })
  check('cross-site request is rejected', crossSite.status === 403, crossSite.raw)
  const crossOrigin = await call('ping', { headers: { origin: 'https://evil.example' } })
  check('foreign origin is rejected', crossOrigin.status === 403, crossOrigin.raw)
  const sameOrigin = await call('ping', { headers: { origin: 'http://127.0.0.1:57559', host: '127.0.0.1:57559' } })
  check('loopback same-origin request is accepted', sameOrigin.status === 200, sameOrigin.raw)

  // --- terminal drawer --------------------------------------------------
  // A fake provider stands in for spawnTerminal, so the whole pty path runs here
  // (allocate, stream, input, resize, close) without starting a real shell.
  const ptyGet = await call('pty-open', { query: { sid: 'sess-1' } })
  check('pty-open refuses GET', ptyGet.status === 405, ptyGet.raw)
  const ptyOutside = await post('pty-open', { sid: 'sess-1', cwd: path.join(base, 'outside') })
  check('pty-open refuses a directory outside the workspace', ptyOutside.status === 403 || ptyOutside.status === 404, ptyOutside.raw)

  const ptyOpen = await post('pty-open', { sid: 'sess-1', cwd: workspace, cols: 90, rows: 30 })
  check(
    'pty-open allocates a terminal in the workspace',
    ptyOpen.status === 200 && Boolean(ptyOpen.body.id) && ptyOpen.body.longPoll === true && ptyLog.specs.length === 1 && ptyLog.specs[0].cwd === workspace,
    ptyOpen.raw,
  )
  check(
    'the terminal spec carries a shell and the requested size',
    Boolean(ptyLog.specs[0]) && ptyLog.specs[0].cols === 90 && ptyLog.specs[0].rows === 30
      && Array.isArray(ptyLog.specs[0].argv) && /pwsh/i.test(String(ptyLog.specs[0].argv[0])),
    JSON.stringify(ptyLog.specs[0] && ptyLog.specs[0].argv),
  )

  const ptyId = ptyOpen.body && ptyOpen.body.id
  // Output produced before the first read has to survive, and the offset has to
  // advance so the second read returns nothing new.
  ptyLog.lastOutput.push(Buffer.from('hello-pty'))
  // The stream delivers on the next tick; let it land before reading.
  await new Promise((resolve) => setImmediate(resolve))
  const firstRead = await call('pty-read', { query: { id: ptyId, offset: 0 } })
  check(
    'pty-read returns output after an offset',
    firstRead.status === 200 && firstRead.body.data === Buffer.from('hello-pty').toString('base64'),
    firstRead.raw,
  )
  const secondRead = await call('pty-read', { query: { id: ptyId, offset: firstRead.body.offset } })
  check(
    'pty-read advances its offset',
    secondRead.status === 200 && secondRead.body.data === '' && secondRead.body.offset === firstRead.body.offset,
    secondRead.raw,
  )
  // Long-poll: an idle read with ?wait= stays open, then wakes as soon as output
  // lands (the input echo path). No polling interval is involved.
  const firstPtyOutput = ptyLog.lastOutput
  let waitSettled = false
  const waitingRead = call('pty-read', { query: { id: ptyId, offset: secondRead.body.offset, wait: 1000 } })
  void waitingRead.then(() => {
    waitSettled = true
  })
  await new Promise((resolve) => setTimeout(resolve, 25))
  check('pty-read long-poll waits while there is no new output', waitSettled === false)
  const wakeStart = Date.now()
  firstPtyOutput.push(Buffer.from('echo!'))
  await new Promise((resolve) => setImmediate(resolve))
  const woken = await waitingRead
  check(
    'pty-read long-poll wakes on the next output chunk',
    woken.status === 200 && woken.body.data === Buffer.from('echo!').toString('base64') && woken.body.closed === false && Date.now() - wakeStart < 500,
    woken.raw,
  )
  const timeoutStart = Date.now()
  const timedOutRead = await call('pty-read', { query: { id: ptyId, offset: woken.body.offset, wait: 60 } })
  const timeoutElapsed = Date.now() - timeoutStart
  check(
    'pty-read long-poll is bounded by its wait timeout',
    timedOutRead.status === 200 && timedOutRead.body.data === '' && timeoutElapsed >= 40 && timeoutElapsed < 1000,
    `elapsed=${timeoutElapsed} body=${timedOutRead.raw}`,
  )

  const inputRes = await post('pty-input', { id: ptyId, data: 'Get-Date\n' })
  check('pty-input writes to the terminal', inputRes.status === 200 && ptyLog.writes.join('') === 'Get-Date\n', ptyLog.writes.join(''))
  const resizeRes = await post('pty-resize', { id: ptyId, cols: 120, rows: 40 })
  check(
    'pty-resize forwards the new grid',
    resizeRes.status === 200 && ptyLog.resizes.length === 1 && ptyLog.resizes[0][0] === 120 && ptyLog.resizes[0][1] === 40,
    JSON.stringify(ptyLog.resizes),
  )
  const defaultCwdOpen = await post('pty-open', { sid: 'sess-1', cols: 80, rows: 24 })
  check(
    'pty-open without cwd starts in the resolved workspace root',
    defaultCwdOpen.status === 200 && Boolean(defaultCwdOpen.body.id) && ptyLog.specs[ptyLog.specs.length - 1].cwd === workspace,
    defaultCwdOpen.raw,
  )
  const defaultCwdId = defaultCwdOpen.body && defaultCwdOpen.body.id
  if (defaultCwdId) {
    const defaultClose = await post('pty-close', { id: defaultCwdId })
    check('the fallback-cwd terminal closes cleanly', defaultClose.status === 200, defaultClose.raw)
  }
  const closingRead = call('pty-read', { query: { id: ptyId, offset: woken.body.offset, wait: 2000 } })
  await new Promise((resolve) => setTimeout(resolve, 25))
  const terminatedBeforeClose = ptyLog.terminated
  const closeRes = await post('pty-close', { id: ptyId })
  check('pty-close terminates the terminal', closeRes.status === 200 && ptyLog.terminated === terminatedBeforeClose + 1, closeRes.raw)
  const wokenByClose = await closingRead
  check(
    'pty-close wakes a waiting read immediately with closed=true',
    wokenByClose.status === 200 && wokenByClose.body.closed === true && wokenByClose.body.data === '',
    wokenByClose.raw,
  )
  const afterClose = await post('pty-input', { id: ptyId, data: 'x' })
  check('a closed terminal is gone', afterClose.status === 404, afterClose.raw)
  const ptyUnknown = await post('pty-input', { id: 'nope', data: 'x' })
  check('pty-input refuses an unknown terminal', ptyUnknown.status === 404, ptyUnknown.raw)
  const ptyReadUnknown = await call('pty-read', { query: { id: 'nope' } })
  check('pty-read refuses an unknown terminal', ptyReadUnknown.status === 404, ptyReadUnknown.raw)

  // --- pty-read chunk cap -------------------------------------------------
  const chunkOpen = await post('pty-open', { sid: 'sess-1', cwd: workspace })
  const chunkId = chunkOpen.body && chunkOpen.body.id
  const burst = Buffer.alloc(150 * 1024)
  for (let index = 0; index < burst.length; index += 1) burst[index] = index % 251
  ptyLog.lastOutput.push(burst)
  await new Promise((resolve) => setImmediate(resolve))
  const chunk1 = await call('pty-read', { query: { id: chunkId, offset: 0 } })
  const chunk1Bytes = Buffer.from(String((chunk1.body && chunk1.body.data) || ''), 'base64')
  check(
    'pty-read caps one response at 64KB and returns the offset reached',
    chunk1.status === 200 &&
      chunk1Bytes.length === 65536 &&
      chunk1.body.offset === 65536 &&
      chunk1.body.closed === false &&
      chunk1.body.lost === false,
    `status=${chunk1.status} bytes=${chunk1Bytes.length} offset=${chunk1.body && chunk1.body.offset}`,
  )
  const chunk2 = await call('pty-read', { query: { id: chunkId, offset: chunk1.body.offset } })
  const chunk2Bytes = Buffer.from(String((chunk2.body && chunk2.body.data) || ''), 'base64')
  check(
    'a second pty-read continues after the returned offset',
    chunk2.status === 200 && chunk2Bytes.length === 65536 && chunk2.body.offset === 131072 && chunk2.body.closed === false,
    `status=${chunk2.status} bytes=${chunk2Bytes.length} offset=${chunk2.body && chunk2.body.offset}`,
  )
  const chunk3 = await call('pty-read', { query: { id: chunkId, offset: chunk2.body.offset } })
  const chunk3Bytes = Buffer.from(String((chunk3.body && chunk3.body.data) || ''), 'base64')
  check(
    'the tail after the 64KB cap arrives in a final short chunk',
    chunk3.status === 200 &&
      chunk3Bytes.length === burst.length - 131072 &&
      chunk3.body.offset === burst.length &&
      chunk3.body.closed === false,
    `status=${chunk3.status} bytes=${chunk3Bytes.length} offset=${chunk3.body && chunk3.body.offset}`,
  )
  const chunk4 = await call('pty-read', { query: { id: chunkId, offset: chunk3.body.offset } })
  check(
    'reading at the end of a chunked stream returns no data',
    chunk4.status === 200 && chunk4.body.data === '' && chunk4.body.offset === burst.length,
    chunk4.raw,
  )
  check(
    'the capped chunks concatenate to the exact output bytes',
    Buffer.concat([chunk1Bytes, chunk2Bytes, chunk3Bytes]).equals(burst),
  )
  await post('pty-close', { id: chunkId })

  // Retained-window eviction: a reader behind the 4MB window gets lost=true and
  // restarts from the retained base (the second 1MB chunk here), capped at 64KB.
  const lostOpen = await post('pty-open', { sid: 'sess-1', cwd: workspace })
  const lostId = lostOpen.body && lostOpen.body.id
  for (let index = 0; index < 5; index += 1) ptyLog.lastOutput.push(Buffer.alloc(1024 * 1024, 0x61 + index))
  await new Promise((resolve) => setTimeout(resolve, 25))
  const lostRead = await call('pty-read', { query: { id: lostId, offset: 0 } })
  const lostBytes = Buffer.from(String((lostRead.body && lostRead.body.data) || ''), 'base64')
  check(
    'pty-read reports lost when the caller fell behind the retained window',
    lostRead.status === 200 &&
      lostRead.body.lost === true &&
      lostBytes.length === 65536 &&
      lostRead.body.offset === 1024 * 1024 + 65536 &&
      lostBytes.every((byte) => byte === 0x62),
    `status=${lostRead.status} lost=${lostRead.body && lostRead.body.lost} bytes=${lostBytes.length} offset=${lostRead.body && lostRead.body.offset}`,
  )
  const recoveredRead = await call('pty-read', { query: { id: lostId, offset: lostRead.body.offset } })
  const recoveredBytes = Buffer.from(String((recoveredRead.body && recoveredRead.body.data) || ''), 'base64')
  check(
    'the read after lost advances normally from the returned offset',
    recoveredRead.status === 200 &&
      recoveredRead.body.lost === false &&
      recoveredBytes.length === 65536 &&
      recoveredRead.body.offset === 1024 * 1024 + 131072,
    `lost=${recoveredRead.body && recoveredRead.body.lost} bytes=${recoveredBytes.length} offset=${recoveredRead.body && recoveredRead.body.offset}`,
  )
  await post('pty-close', { id: lostId })

  // --- pty natural exit: drain the tail, closed once, then the entry is gone
  const exitOpen = await post('pty-open', { sid: 'sess-1', cwd: workspace })
  const exitId = exitOpen.body && exitOpen.body.id
  const exitBurst = Buffer.alloc(100 * 1024, 0x62)
  ptyLog.lastOutput.push(exitBurst)
  await new Promise((resolve) => setImmediate(resolve))
  ptyLog.finishLast()
  await new Promise((resolve) => setImmediate(resolve))
  const exitRead1 = await call('pty-read', { query: { id: exitId, offset: 0 } })
  const exitBytes1 = Buffer.from(String((exitRead1.body && exitRead1.body.data) || ''), 'base64')
  check(
    'a naturally exited pty keeps closed=false while its tail is still undrained',
    exitRead1.status === 200 && exitBytes1.length === 65536 && exitRead1.body.offset === 65536 && exitRead1.body.closed === false,
    `status=${exitRead1.status} bytes=${exitBytes1.length} closed=${exitRead1.body && exitRead1.body.closed}`,
  )
  const exitRead2 = await call('pty-read', { query: { id: exitId, offset: exitRead1.body.offset } })
  const exitBytes2 = Buffer.from(String((exitRead2.body && exitRead2.body.data) || ''), 'base64')
  check(
    'the final pty-read returns the remaining tail with closed=true',
    exitRead2.status === 200 &&
      exitBytes2.length === exitBurst.length - 65536 &&
      exitRead2.body.offset === exitBurst.length &&
      exitRead2.body.closed === true &&
      Buffer.concat([exitBytes1, exitBytes2]).equals(exitBurst),
    `status=${exitRead2.status} bytes=${exitBytes2.length} closed=${exitRead2.body && exitRead2.body.closed}`,
  )
  const exitRead3 = await call('pty-read', { query: { id: exitId, offset: exitRead2.body.offset } })
  check('a drained, naturally exited pty is removed from the registry', exitRead3.status === 404, exitRead3.raw)

  const byeOpen = await post('pty-open', { sid: 'sess-1', cwd: workspace })
  const byeId = byeOpen.body && byeOpen.body.id
  ptyLog.lastOutput.push(Buffer.from('bye'))
  await new Promise((resolve) => setImmediate(resolve))
  ptyLog.finishLast()
  await new Promise((resolve) => setImmediate(resolve))
  const byeRead = await call('pty-read', { query: { id: byeId, offset: 0 } })
  check(
    'a short natural exit is delivered in one closed=true read',
    byeRead.status === 200 && byeRead.body.data === Buffer.from('bye').toString('base64') && byeRead.body.closed === true,
    byeRead.raw,
  )
  const byeAgain = await call('pty-read', { query: { id: byeId, offset: 0 } })
  const byeInput = await post('pty-input', { id: byeId, data: 'x' })
  check(
    'after that single closing read the exited terminal is gone',
    byeAgain.status === 404 && byeInput.status === 404,
    `${byeAgain.raw} / ${byeInput.raw}`,
  )

  // --- pty-read waiter is released when the HTTP request goes away ---------
  const cancelOpen = await post('pty-open', { sid: 'sess-1', cwd: workspace })
  const cancelPtyId = cancelOpen.body && cancelOpen.body.id
  const cancelReader = beginCall('pty-read', { query: { id: cancelPtyId, offset: 0, wait: 2000 } })
  await new Promise((resolve) => setTimeout(resolve, 30))
  const readerClosedAt = Date.now()
  cancelReader.res.emit('close')
  await cancelReader.promise
  const readerCloseMs = Date.now() - readerClosedAt
  check(
    'a closed pty-read request removes its waiter and timer without responding',
    readerCloseMs < 400 && cancelReader.res.state.status === 0 && cancelReader.res.state.chunks.length === 0,
    `elapsed=${readerCloseMs} status=${cancelReader.res.state.status}`,
  )
  ptyLog.lastOutput.push(Buffer.from('after-close'))
  await new Promise((resolve) => setImmediate(resolve))
  const afterCancelRead = await call('pty-read', { query: { id: cancelPtyId, offset: 0 } })
  check(
    'the terminal survives a cancelled reader and keeps streaming',
    afterCancelRead.status === 200 && afterCancelRead.body.data === Buffer.from('after-close').toString('base64'),
    afterCancelRead.raw,
  )
  await post('pty-close', { id: cancelPtyId })

  // --- contract: the two halves agree on the op table --------------------
  // A renamed endpoint fails silently in the browser (a 404 the UI reports as a
  // generic error), so the names are checked here instead.
  const clientSource = await fsp.readFile(path.join(__dirname, '..', 'client.js'), 'utf8')
  const hostSource = await fsp.readFile(path.join(__dirname, '..', 'index.js'), 'utf8')
  // `(?<![.\w])` keeps service lookups like `clientCtx.get('sessions')` out of the
  // HTTP op list.
  const called = new Set(
    [...clientSource.matchAll(/(?<![.\w])(?:get|postTo)\s*\(\s*'([a-z]+)'/g)].map((match) => match[1]),
  )
  if (/await post\(/.test(clientSource)) called.add('write')
  const served = new Set([...hostSource.matchAll(/op === '([a-z]+)'/g)].map((match) => match[1]))
  // Ops the client reaches without a literal op name: `/raw` is built by rawUrl(),
  // and mkdir/create share one call with a computed name.
  const dynamicOps = new Set(['raw', 'mkdir', 'create', 'purge'])
  const unknownOps = [...called].filter((op) => !served.has(op))
  check('every op the client calls is served by the Host', unknownOps.length === 0, unknownOps.join(','))
  const unusedOps = [...served].filter(
    (op) => !called.has(op) && !dynamicOps.has(op) && op !== 'log' && op !== 'ping' && op !== 'rev',
  )
  check('no Host op is left without a client caller', unusedOps.length === 0, unusedOps.join(','))

  // --- plugin disposal terminates and forgets every pty -------------------
  const disposeA = await post('pty-open', { sid: 'sess-1', cwd: workspace })
  const disposeB = await post('pty-open', { sid: 'sess-1', cwd: workspace })
  const disposeAId = disposeA.body && disposeA.body.id
  const disposeBId = disposeB.body && disposeB.body.id
  const disposeReader = beginCall('pty-read', { query: { id: disposeAId, offset: 0, wait: 2000 } })
  await new Promise((resolve) => setTimeout(resolve, 30))
  const terminatedBeforeDispose = ptyLog.terminated
  for (const dispose of cleanups.splice(0)) {
    try {
      dispose()
    } catch {
      /* cleanup is best effort, like Cordis */
    }
  }
  await disposeReader.promise
  check(
    'plugin disposal wakes a waiting pty-read with closed=true',
    disposeReader.res.state.status === 200 && disposeReader.res.json().closed === true && disposeReader.res.json().data === '',
    disposeReader.res.text(),
  )
  check(
    'plugin disposal terminates every open pty',
    ptyLog.terminated === terminatedBeforeDispose + 2,
    `terminated ${terminatedBeforeDispose} -> ${ptyLog.terminated}`,
  )
  // Routes were unregistered by the same cleanup; register them again to prove
  // the pty registry itself is empty rather than merely unreachable.
  mod.apply(ctx)
  const afterDisposeRead = await call('pty-read', { query: { id: disposeAId, offset: 0 } })
  const afterDisposeInput = await post('pty-input', { id: disposeBId, data: 'x' })
  check(
    'plugin disposal leaves no pty entries behind after the plugin comes back',
    afterDisposeRead.status === 404 && afterDisposeInput.status === 404,
    `${afterDisposeRead.raw} / ${afterDisposeInput.raw}`,
  )

  // --- cleanup ----------------------------------------------------------
  await fsp.rm(base, { recursive: true, force: true }).catch(() => {})

  console.log('')
  console.log(`${passed} passed, ${failures.length} failed`)
  if (failures.length) {
    for (const failure of failures) console.log(' - ' + failure)
    process.exit(1)
  }
}

main().catch((error) => {
  console.error('HOST TEST THREW:', error && error.stack ? error.stack : error)
  process.exit(1)
})
