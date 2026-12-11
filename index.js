// Host half: a confined local file service under /dsh-ide/fs for the IDE shell.
//
// Scope model (0.5): the caller never decides the root. A request names a
// session (`sid`) or a workspace (`wsid`) and the Host resolves the directory
// from its own registries; a plain `root` string is honoured only when it
// canonicalises to a directory the Host already knows (a registered workspace
// or a live session cwd). Every root and every target goes through
// `fs.realpath`, so a symlink or an NTFS junction inside the workspace cannot
// redirect the IO outside it.
import { promises as fsp } from 'node:fs'
import * as nodePath from 'node:path'
import { tmpdir } from 'node:os'
import { inflateRawSync } from 'node:zlib'

const LOG_PATH = nodePath.join(tmpdir(), 'dsh-ide-client.log')
const LOG_MAX_BYTES = 512 * 1024
const LOG_LINE_MAX = 8 * 1024

// Large text files open with their head instead of an empty buffer: a 7MB
// .jsonl used to render as a blank tab, which reads like a broken file.
const MAX_READ_BYTES = 8 * 1024 * 1024
const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
}
const MAX_RAW_BYTES = 24 * 1024 * 1024
// A .docx is a ZIP with the body in word/document.xml. Both the archive on disk
// and the inflated XML are capped, so a zip bomb cannot turn a preview click into
// a few gigabytes of heap.
const MAX_DOCX_BYTES = 32 * 1024 * 1024
const MAX_DOCX_XML_BYTES = 24 * 1024 * 1024
const MAX_DOCX_BLOCKS = 4000
const MAX_DOCX_TEXT = 2 * 1024 * 1024
// The request body carries the text plus JSON framing, so a file that reads
// under MAX_READ_BYTES has to stay writable: the write cap sits one MB higher.
const MAX_WRITE_BYTES = MAX_READ_BYTES + 1024 * 1024
const MAX_SCAN_FILES = 4000
const MAX_SCAN_MS = 3000
const MAX_SCAN_DEPTH = 8
const MAX_SEARCH_LIMIT = 200
const MAX_REGEX_LENGTH = 200
// A single line longer than this is only matched on its head: `test()` cannot be
// interrupted, so an unbounded line is where a pathological pattern wins.
const MAX_MATCH_LINE = 4096
// Classic nested-quantifier shapes, e.g. (a+)+ / (x*)* / (\d{1,}). A complete
// ReDoS analysis is out of scope; the scan budget is the backstop.
const NESTED_QUANT = /\([^()]*[*+}][^()]*\)[*+{]/
const MAX_BROWSE_ENTRIES = 500
const MAX_STAT_BATCH = 64
// Deletion is reversible: everything goes to a trash folder inside the workspace
// (same volume, so the move is a rename), and the tree never lists it.
const TRASH_DIR = '.dsh-ide-trash'
const TRASH_ID = /^[0-9]{8}-[0-9]{6}-[a-z0-9]{4}$/
const TRASH_KEEP = 200
const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.hg',
  '.svn',
  'dist',
  'build',
  '__pycache__',
  '.venv',
  '.next',
  TRASH_DIR,
])

export const name = 'dsh-ide'
export const inject = ['webServer']

// Windows compares paths case-insensitively; everything else keeps its case.
const REL = process.platform === 'win32' ? (value) => value.toLowerCase() : (value) => value

class HttpError extends Error {
  constructor(status, message, extra) {
    super(message)
    this.status = status
    this.extra = extra || null
  }
}

function text(value) {
  if (value === undefined || value === null) return ''
  return String(value)
}

function send(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': String(Buffer.byteLength(body)),
  })
  res.end(body)
}

function sendBytes(res, status, mime, bytes) {
  res.writeHead(status, {
    'content-type': mime,
    'cache-control': 'no-store',
    'content-length': String(bytes.length),
  })
  res.end(bytes)
}

function isLoopbackHost(host) {
  if (!host) return false
  let name = String(host).toLowerCase()
  // Strip the port without mangling a bracketed IPv6 literal; the previous
  // version compared "127.0.0.1:57559" against "127.0.0.1" and rejected its own
  // origin whenever the app ran on a non-default port.
  if (name.startsWith('[')) {
    const end = name.indexOf(']')
    name = end > 0 ? name.slice(1, end) : name.slice(1)
  } else {
    const colon = name.indexOf(':')
    if (colon >= 0) name = name.slice(0, colon)
  }
  return (
    name === 'localhost' ||
    name === '127.0.0.1' ||
    name === '::1' ||
    name === '0.0.0.0' ||
    name === '::ffff:127.0.0.1'
  )
}

// Same-origin browser fence; a cross-site page must not drive local file IO.
function fenced(req) {
  const site = req.headers['sec-fetch-site']
  if (site && site !== 'same-origin' && site !== 'same-site' && site !== 'none') return true
  const origin = req.headers.origin
  if (!origin) return false
  try {
    const parsed = new URL(origin)
    if (!isLoopbackHost(parsed.host)) return true
    if (req.headers.host && parsed.host !== req.headers.host) return true
    return false
  } catch {
    return true
  }
}

/* ------------------------------------------------------------------ paths */

async function realOrNull(target) {
  try {
    return await fsp.realpath(target)
  } catch {
    return null
  }
}

// A root has to exist and be a directory: canonicalising it here means every
// later prefix comparison runs against the real spelling on disk. Results are
// cached briefly because one tree expansion asks for the same root dozens of
// times in a row.
const rootCache = new Map()
const ROOT_CACHE_MS = 5000
async function canonicalRoot(raw) {
  const key = text(raw)
  const cached = rootCache.get(key)
  if (cached && Date.now() - cached.at < ROOT_CACHE_MS) return cached.path
  const abs = nodePath.resolve(key)
  const real = await realOrNull(abs)
  if (!real) throw new HttpError(400, 'workspace directory is not available')
  const stat = await fsp.stat(real).catch(() => null)
  if (!stat || !stat.isDirectory()) throw new HttpError(400, 'workspace path is not a directory')
  if (rootCache.size > 64) rootCache.clear()
  rootCache.set(key, { at: Date.now(), path: real })
  return real
}

// Reads canonicalise when the target exists (a link resolves to where it really
// points) and fall back to the literal path otherwise, so a missing file still
// answers 404 instead of leaking a different error. Writes canonicalise the
// parent, because the file itself usually does not exist yet.
async function canonicalTarget(raw, options) {
  const abs = nodePath.resolve(text(raw))
  const real = await realOrNull(abs)
  if (real) return real
  if (!options || !options.forWrite) return abs
  const parent = (await realOrNull(nodePath.dirname(abs))) || nodePath.dirname(abs)
  return nodePath.join(parent, nodePath.basename(abs))
}

function within(root, target) {
  const rel = nodePath.relative(REL(root), REL(target))
  if (rel === '') return true
  if (nodePath.isAbsolute(rel)) return false
  const lower = REL(rel)
  return lower !== '..' && !lower.startsWith('..' + nodePath.sep) && !lower.startsWith('../')
}

/* --------------------------------------------------------------- registries */

function sessionCwd(ctx, sessionId) {
  if (!sessionId) return null
  try {
    const sessions = ctx.get('sessions')
    const session = sessions && typeof sessions.get === 'function' ? sessions.get(sessionId) : null
    const cwd = session && session.header ? session.header.cwd : null
    return typeof cwd === 'string' && cwd ? cwd : null
  } catch {
    return null
  }
}

function workspaceRows(ctx) {
  try {
    const registry = ctx.get('workspaceRegistry')
    const rows = registry && typeof registry.list === 'function' ? registry.list() : null
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

function workspacePaths(ctx) {
  const out = []
  for (const row of workspaceRows(ctx)) {
    const path = row && typeof row === 'object' ? row.path : row
    if (typeof path === 'string' && path) out.push(path)
  }
  return out
}

function workspacePathById(ctx, id) {
  if (!id) return null
  for (const row of workspaceRows(ctx)) {
    if (!row || typeof row !== 'object') continue
    const keys = [row.id, row.workspaceId]
    if (keys.some((key) => key && String(key) === String(id))) {
      return typeof row.path === 'string' && row.path ? row.path : null
    }
  }
  return null
}

// The live sessions service exposes its rows in a couple of shapes depending on
// the build; try each one and stay silent when the service is absent.
function liveSessionCwds(ctx) {
  const out = []
  const push = (row) => {
    const cwd = row && row.header ? row.header.cwd : row
    if (typeof cwd === 'string' && cwd) out.push(cwd)
  }
  try {
    const sessions = ctx.get('sessions')
    if (!sessions) return out
    if (typeof sessions.getSnapshot === 'function') {
      const snapshot = sessions.getSnapshot()
      if (snapshot && snapshot.byId) Object.values(snapshot.byId).forEach(push)
    }
    if (typeof sessions.list === 'function') {
      let value = null
      try {
        value = sessions.list()
      } catch {
        value = null
      }
      if (Array.isArray(value)) value.forEach(push)
      else if (value && value.byId && typeof value.byId === 'object') Object.values(value.byId).forEach(push)
      else if (value && typeof value.getSnapshot === 'function') {
        const snapshot = value.getSnapshot()
        if (snapshot && snapshot.byId) Object.values(snapshot.byId).forEach(push)
      }
    }
  } catch {
    /* optional service */
  }
  return out
}

// The known-root set is what makes a literal `root` acceptable, so it is read
// from the registries rather than from the request. Listing it costs a walk over
// the session snapshot, hence the short cache.
let knownRootsCache = { at: 0, exact: new Set(), workspaces: [] }
function knownRoots(ctx) {
  const now = Date.now()
  if (now - knownRootsCache.at < 1000) return knownRootsCache
  const workspaces = workspacePaths(ctx)
  const exact = new Set()
  for (const candidate of [...workspaces, ...liveSessionCwds(ctx)]) {
    if (typeof candidate !== 'string' || !candidate) continue
    exact.add(REL(nodePath.resolve(candidate)))
  }
  knownRootsCache = { at: now, exact, workspaces }
  return knownRootsCache
}

async function isKnownRoot(ctx, canonical) {
  const state = knownRoots(ctx)
  const target = REL(canonical)
  // Cheap path: both sides are already canonical spellings, so a string compare
  // settles almost every request without touching the disk.
  if (state.exact.has(target)) return true
  // A workspace can still be recorded through a link; only the workspace rows
  // (a handful) are worth a realpath retry.
  for (const path of state.workspaces) {
    const real = await realOrNull(path)
    if (real && REL(real) === target) return true
  }
  return false
}

// Resolves the enforcement root for one request. This is the only place that
// decides what the file service may touch: an explicit workspace id wins, a
// literal path is honoured only when it canonicalises to a directory the Host
// already knows, and a session id is the fallback the caller cannot forge.
async function resolveScope(ctx, input) {
  const wsid = text(input && input.wsid)
  if (wsid) {
    const path = workspacePathById(ctx, wsid)
    if (!path) throw new HttpError(409, 'unknown workspace')
    return { root: await canonicalRoot(path), source: 'workspace' }
  }
  const claimed = text(input && input.root)
  if (claimed) {
    const canonical = await canonicalRoot(claimed)
    if (!(await isKnownRoot(ctx, canonical))) throw new HttpError(403, 'outside workspace')
    return { root: canonical, source: 'known-root' }
  }
  const sid = text(input && input.sid)
  if (sid) {
    const cwd = sessionCwd(ctx, sid)
    if (!cwd) throw new HttpError(409, 'session has no working directory')
    return { root: await canonicalRoot(cwd), source: 'session' }
  }
  throw new HttpError(403, 'workspace scope required')
}

async function guardPath(ctx, input, rawPath, options) {
  const scope = await resolveScope(ctx, input)
  const target = await canonicalTarget(rawPath, options)
  if (!within(scope.root, target)) throw new HttpError(403, 'outside workspace')
  return { root: scope.root, path: target }
}

/* -------------------------------------------------------------------- read */

function versionOf(stat) {
  // mtime alone misses two writes inside one millisecond; the inode catches a
  // delete-and-recreate, and the size catches a same-millisecond truncation.
  return `${Math.round(stat.mtimeMs)}:${stat.size}:${stat.ino || 0}`
}

// Read once from the manifest so /ping cannot drift away from package.json.
let cachedVersion = null
async function readVersion() {
  if (cachedVersion) return cachedVersion
  try {
    const raw = await fsp.readFile(new URL('./package.json', import.meta.url), 'utf8')
    cachedVersion = String(JSON.parse(raw).version || '0.0.0')
  } catch {
    cachedVersion = '0.0.0'
  }
  return cachedVersion
}

async function statEntry(dir, dirent, hidden, root) {
  // Skipped directories stay skipped even when hidden files are shown: the trash
  // folder is plumbing rather than content, and node_modules alone can bury the
  // tree under 30k rows.
  if (SKIP_DIRS.has(dirent.name)) return null
  if (!hidden && dirent.name.startsWith('.')) return null
  const full = nodePath.join(dir, dirent.name)
  let isDir = dirent.isDirectory()
  let size = 0
  try {
    if (dirent.isSymbolicLink()) {
      // A link that resolves outside the workspace is not listed at all: showing
      // it would advertise a row that every read then refuses.
      const real = await realOrNull(full)
      if (root && real && !within(root, real)) return null
      const stat = await fsp.stat(full)
      isDir = stat.isDirectory()
      size = stat.isFile() ? stat.size : 0
    } else if (dirent.isFile()) {
      size = (await fsp.stat(full)).size
    } else if (!isDir) {
      return null
    }
  } catch {
    return null
  }
  return { name: dirent.name, path: full, dir: isDir, size }
}

async function listDir(dir, options) {
  const hidden = Boolean(options && options.hidden)
  const root = (options && options.root) || null
  const dirents = await fsp.readdir(dir, { withFileTypes: true })
  const entries = []
  // Batched instead of one sequential stat per entry: a 2000-file directory used
  // to serialise 2000 round trips through the thread pool.
  const BATCH = 64
  for (let index = 0; index < dirents.length; index += BATCH) {
    const slice = dirents.slice(index, index + BATCH)
    const done = await Promise.all(slice.map((dirent) => statEntry(dir, dirent, hidden, root)))
    for (const entry of done) if (entry) entries.push(entry)
  }
  entries.sort((a, b) => {
    if (a.dir !== b.dir) return a.dir ? -1 : 1
    return a.name.localeCompare(b.name, 'zh-Hans-CN')
  })
  return entries
}

// Directory-only listing for the folder picker. This is the one op that reaches
// outside a workspace on purpose, so it never returns file contents or sizes.
async function listDirs(dir) {
  const dirents = await fsp.readdir(dir, { withFileTypes: true })
  const entries = []
  for (const dirent of dirents) {
    if (dirent.name.startsWith('.') || SKIP_DIRS.has(dirent.name)) continue
    const full = nodePath.join(dir, dirent.name)
    let isDir = dirent.isDirectory()
    if (dirent.isSymbolicLink()) {
      try {
        isDir = (await fsp.stat(full)).isDirectory()
      } catch {
        continue
      }
    }
    if (!isDir) continue
    entries.push({ name: dirent.name, path: full, dir: true })
    if (entries.length >= MAX_BROWSE_ENTRIES) break
  }
  entries.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
  return entries
}

async function readFile(file) {
  const stat = await fsp.stat(file)
  if (stat.isDirectory()) throw new HttpError(400, 'is a directory')
  if (stat.size > MAX_READ_BYTES) {
    const handle = await fsp.open(file, 'r')
    try {
      const buffer = Buffer.alloc(MAX_READ_BYTES)
      const { bytesRead } = await handle.read(buffer, 0, MAX_READ_BYTES, 0)
      const slice = buffer.subarray(0, bytesRead)
      const binary = slice.subarray(0, 4096).includes(0)
      return {
        path: file,
        text: binary ? '' : slice.toString('utf8'),
        version: versionOf(stat),
        truncated: true,
        binary,
        bytes: stat.size,
        loaded: bytesRead,
      }
    } finally {
      await handle.close()
    }
  }
  const buffer = await fsp.readFile(file)
  const binary = buffer.subarray(0, 4096).includes(0)
  return {
    path: file,
    text: binary ? '' : buffer.toString('utf8'),
    version: versionOf(stat),
    truncated: false,
    binary,
    bytes: stat.size,
    loaded: buffer.length,
  }
}

/* -------------------------------------------------------------------- docx */

// Word's own container: a ZIP with the body in word/document.xml. Reading it here
// keeps a document library out of the bundle - the client receives blocks, not
// XML, and nothing has to be fetched from the network to preview a file.
const DOCX_TAG = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<\/\s*[A-Za-z_][\w.:-]*\s*>|<[A-Za-z_][\w.:-]*(?:\s+[^<>]*?)?\/?>|[^<]+/g
const DOCX_ATTR = /([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
const DOCX_OFF = new Set(['0', 'false', 'off', 'none', 'null'])

function docxAttrs(tag) {
  const out = {}
  DOCX_ATTR.lastIndex = 0
  let match = DOCX_ATTR.exec(tag)
  while (match) {
    out[match[1]] = match[2] !== undefined ? match[2] : match[3]
    match = DOCX_ATTR.exec(tag)
  }
  return out
}

// A property element without w:val is "on"; w:val="0" is how Word writes "off".
function docxOn(attrs) {
  const raw = attrs['w:val'] !== undefined ? attrs['w:val'] : attrs.val
  return raw === undefined ? true : !DOCX_OFF.has(String(raw).toLowerCase())
}

function docxVal(attrs) {
  const raw = attrs['w:val'] !== undefined ? attrs['w:val'] : attrs.val
  return raw === undefined ? '' : String(raw)
}

// Minimal ZIP reader: walk the central directory and return one entry's bytes.
// Only the two methods Word uses are accepted, and the inflated size is bounded.
function zipEntry(bytes, wanted) {
  if (bytes.length < 22) throw new HttpError(400, 'docx 文件不完整')
  const floor = Math.max(0, bytes.length - 0x10000)
  let eocd = -1
  for (let at = bytes.length - 22; at >= floor; at -= 1) {
    if (bytes[at] === 0x50 && bytes[at + 1] === 0x4b && bytes[at + 2] === 0x05 && bytes[at + 3] === 0x06) {
      eocd = at
      break
    }
  }
  if (eocd < 0) throw new HttpError(400, '不是有效的 Word 文档（找不到 ZIP 目录）')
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
      if (raw > MAX_DOCX_XML_BYTES) throw new HttpError(400, '文档正文过大（上限 24MB）')
      if (localAt + 30 > bytes.length || bytes.readUInt32LE(localAt) !== 0x04034b50) {
        throw new HttpError(400, 'docx 目录损坏')
      }
      const start = localAt + 30 + bytes.readUInt16LE(localAt + 26) + bytes.readUInt16LE(localAt + 28)
      const slice = bytes.subarray(start, Math.min(bytes.length, start + compressed))
      if (method === 0) return slice
      if (method === 8) return inflateRawSync(slice, { maxOutputLength: MAX_DOCX_XML_BYTES })
      throw new HttpError(400, `docx 使用了不支持的压缩方式 ${method}`)
    }
    at = next
  }
  return null
}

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

  const top = () => containers[containers.length - 1]
  const emit = (block) => {
    const target = top()
    if (target.blocks.length >= MAX_DOCX_BLOCKS) {
      truncated = true
      return
    }
    target.blocks.push(block)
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
    if (current.text && para) para.runs.push(current)
  }
  const typeText = (chunk) => {
    if (!chunk) return
    textSize += chunk.length
    if (textSize > MAX_DOCX_TEXT) {
      truncated = true
      return
    }
    if (run) run.text += chunk
    else if (para) para.runs.push({ text: chunk })
  }

  for (const token of xml.match(DOCX_TAG) || []) {
    if (token.charCodeAt(0) !== 60) {
      if (inText) typeText(token)
      continue
    }
    if (token.startsWith('<!--') || token.startsWith('<?') || token.startsWith('<!')) continue
    const nameMatch = /^<\/?\s*([A-Za-z_][\w.:-]*)/.exec(token)
    if (!nameMatch) continue
    const name = nameMatch[1].toLowerCase()
    const closing = token[1] === '/'
    const selfClosing = token.endsWith('/>')
    const attrs = closing ? {} : docxAttrs(token)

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
        if (para && !closing) para.style = docxVal(attrs)
        break
      case 'w:jc':
        if (para && !closing) para.align = docxVal(attrs)
        break
      case 'w:numpr':
        if (para && !closing) para.list = true
        break
      case 'w:r':
        if (closing) closeRun()
        else if (!selfClosing) run = { text: '', b: false, i: false, u: false, s: false, sup: false, sub: false }
        break
      case 'w:b':
        if (run && !closing) run.b = docxOn(attrs)
        break
      case 'w:i':
        if (run && !closing) run.i = docxOn(attrs)
        break
      case 'w:u':
        if (run && !closing) run.u = docxOn(attrs)
        break
      case 'w:strike':
        if (run && !closing) run.s = docxOn(attrs)
        break
      case 'w:vertalign': {
        if (!run || closing) break
        const align = docxVal(attrs).toLowerCase()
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
          containers.push({ blocks: [], colspan: 1 })
        }
        break
      case 'w:gridspan': {
        if (closing) break
        const cell = containers.length > 1 ? top() : null
        const span = Number(docxVal(attrs))
        if (cell && span > 1) cell.colspan = Math.min(span, 64)
        break
      }
      default:
        break
    }
  }
  closePara()
  return { blocks: body.blocks, images, truncated }
}

/* --------------------------------------------------------------- mutations */

let atomicCounter = 0

// Write through a sibling temp file and rename: a crash or a full disk leaves
// the original intact instead of a half-written file.
async function writeAtomic(file, content) {
  const tmp = `${file}.dsh-ide-${process.pid}-${(atomicCounter += 1)}.tmp`
  await fsp.writeFile(tmp, content, 'utf8')
  try {
    await fsp.rename(tmp, file)
  } catch (error) {
    await fsp.rm(tmp, { force: true }).catch(() => {})
    throw new HttpError(409, `写入失败：${error instanceof Error ? error.message : String(error)}`)
  }
}

/* ------------------------------------------------------------------- trash */

function trashRoot(root) {
  return nodePath.join(root, TRASH_DIR)
}

function trashStamp() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  const salt = Math.random().toString(36).slice(2, 6).padEnd(4, '0')
  return `${date}-${time}-${salt}`
}

// Keeps the bracket bounded, oldest first.
async function trimTrash(root) {
  const dir = trashRoot(root)
  let names
  try {
    names = await fsp.readdir(dir)
  } catch {
    return
  }
  const ids = names.filter((name) => TRASH_ID.test(name)).sort()
  const extra = ids.length - TRASH_KEEP
  for (let index = 0; index < extra; index += 1) {
    await fsp.rm(nodePath.join(dir, ids[index]), { recursive: true, force: true }).catch(() => {})
  }
}

async function moveToTrash(root, target) {
  const stat = await fsp.stat(target).catch(() => null)
  if (!stat) throw new HttpError(404, 'not found')
  const id = trashStamp()
  const dir = trashRoot(root)
  await fsp.mkdir(dir, { recursive: true })
  const bucket = nodePath.join(dir, id)
  await fsp.mkdir(bucket)
  const payload = nodePath.join(bucket, 'payload')
  // rename keeps the original bytes and metadata; a copy would double the space
  // and lose the inode the version check relies on.
  await fsp.rename(target, payload)
  const meta = {
    id,
    path: target,
    name: nodePath.basename(target),
    kind: stat.isDirectory() ? 'dir' : 'file',
    at: new Date().toISOString(),
  }
  await fsp.writeFile(nodePath.join(bucket, 'meta.json'), JSON.stringify(meta), 'utf8')
  await trimTrash(root)
  return meta
}

async function readTrashMeta(root, id) {
  if (!TRASH_ID.test(String(id || ''))) throw new HttpError(400, 'invalid trash id')
  const bucket = nodePath.join(trashRoot(root), String(id))
  const raw = await fsp.readFile(nodePath.join(bucket, 'meta.json'), 'utf8').catch(() => null)
  if (!raw) throw new HttpError(404, 'trash entry not found')
  let meta
  try {
    meta = JSON.parse(raw)
  } catch {
    throw new HttpError(400, 'trash entry is corrupt')
  }
  if (!meta || typeof meta.path !== 'string') throw new HttpError(400, 'trash entry is corrupt')
  return { bucket, meta }
}

async function restoreFromTrash(root, id) {
  const { bucket, meta } = await readTrashMeta(root, id)
  const target = nodePath.resolve(meta.path)
  if (!within(root, target)) throw new HttpError(403, 'outside workspace')
  const exists = await fsp.stat(target).catch(() => null)
  if (exists) throw new HttpError(409, '原位置已有同名文件', { path: target })
  const payload = nodePath.join(bucket, 'payload')
  const hasPayload = await fsp.stat(payload).catch(() => null)
  if (!hasPayload) throw new HttpError(404, 'trash payload is gone')
  await fsp.rename(payload, target)
  await fsp.rm(bucket, { recursive: true, force: true }).catch(() => {})
  return meta
}

/* -------------------------------------------------------------------- scan */

async function walkFiles(root, out, depth, deadline) {
  if (depth > MAX_SCAN_DEPTH || out.length >= MAX_SCAN_FILES || Date.now() > deadline) return
  let dirents
  try {
    dirents = await fsp.readdir(root, { withFileTypes: true })
  } catch {
    return
  }
  for (const dirent of dirents) {
    if (out.length >= MAX_SCAN_FILES || Date.now() > deadline) return
    if (dirent.name.startsWith('.') || SKIP_DIRS.has(dirent.name)) continue
    const full = nodePath.join(root, dirent.name)
    if (dirent.isDirectory()) {
      await walkFiles(full, out, depth + 1, deadline)
      continue
    }
    if (!dirent.isFile()) continue
    try {
      const stat = await fsp.stat(full)
      if (stat.size > 512 * 1024) continue
    } catch {
      continue
    }
    out.push(full)
  }
}

async function searchIn(root, query, limit, options) {
  const nameOnly = Boolean(options && options.nameOnly)
  const caseSensitive = Boolean(options && options.caseSensitive)
  const regex = Boolean(options && options.regex)
  let match
  if (regex) {
    if (query.length > MAX_REGEX_LENGTH) {
      throw new HttpError(400, `正则表达式过长（上限 ${MAX_REGEX_LENGTH} 字符）`)
    }
    if (NESTED_QUANT.test(query)) {
      throw new HttpError(400, '正则包含嵌套量词，可能灾难性回溯，请改写后再试')
    }
    let pattern
    try {
      pattern = new RegExp(query, caseSensitive ? '' : 'i')
    } catch (error) {
      throw new HttpError(400, `无效的正则表达式：${error instanceof Error ? error.message : String(error)}`)
    }
    match = (content) => pattern.test(content)
  } else if (caseSensitive) {
    match = (content) => content.includes(query)
  } else {
    const needle = query.toLowerCase()
    match = (content) => content.toLowerCase().includes(needle)
  }
  const started = Date.now()
  const deadline = started + MAX_SCAN_MS
  const files = []
  await walkFiles(root, files, 0, deadline)
  const results = []
  let timedOut = Date.now() > deadline
  for (const file of files) {
    if (results.length >= limit) break
    if (Date.now() > deadline) {
      timedOut = true
      break
    }
    const relative = nodePath.relative(root, file)
    if (nameOnly) {
      if (match(relative)) results.push({ path: file, line: 0, text: relative })
      continue
    }
    let content
    try {
      content = await fsp.readFile(file, 'utf8')
    } catch {
      continue
    }
    if (content.includes('\u0000')) continue
    const lines = content.split('\n')
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index]
      const probe = line.length > MAX_MATCH_LINE ? line.slice(0, MAX_MATCH_LINE) : line
      if (!match(probe)) continue
      results.push({ path: file, line: index + 1, text: line.slice(0, 400) })
      if (results.length >= limit) break
    }
  }
  return { results, scanned: files.length, timedOut }
}

/* -------------------------------------------------------------------- log */

async function appendLog(payload) {
  const line = JSON.stringify(payload).slice(0, LOG_LINE_MAX) + '\n'
  try {
    const stat = await fsp.stat(LOG_PATH).catch(() => null)
    if (stat && stat.size > LOG_MAX_BYTES) await fsp.writeFile(LOG_PATH, '', 'utf8')
    await fsp.appendFile(LOG_PATH, line, 'utf8')
  } catch {
    /* logging is best effort */
  }
}

/* --------------------------------------------------------------- dispatch */

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_WRITE_BYTES) throw new HttpError(400, 'body too large')
    chunks.push(chunk)
  }
  if (!chunks.length) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400, 'invalid JSON body')
  }
}

function requirePath(value) {
  const raw = text(value)
  if (!raw) throw new HttpError(400, 'missing path')
  return raw
}

function requirePost(req) {
  if (req.method !== 'POST') throw new HttpError(405, 'POST required')
}

// Live client-bundle revision, so a renderer can notice that the Host is
// serving a newer bundle and reload itself instead of waiting for a restart.
function currentClientRev(ctx) {
  try {
    const raw = ctx.get('clientModules')?.graph?.()
    const mine = (raw?.entries ?? []).find((item) => String(item.id ?? '').includes('dsh-ide'))
    return mine?.rev ?? null
  } catch {
    return null
  }
}

async function handle(ctx, req, res) {
  if (fenced(req)) {
    send(res, 403, { ok: false, error: 'cross-site request rejected' })
    return
  }

  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  const op = url.pathname.replace(/^\/dsh-ide\/fs\/?/, '') || 'ping'
  const params = url.searchParams
  // Scope resolution reads plain fields (`sid` / `wsid` / `root`), so the query
  // string is flattened once instead of being probed through URLSearchParams.
  const query = Object.fromEntries(params.entries())

  try {
    if (op === 'ping') {
      send(res, 200, { ok: true, version: await readVersion() })
      return
    }

    if (op === 'rev') {
      send(res, 200, { ok: true, rev: currentClientRev(ctx) })
      return
    }

    if (op === 'session') {
      const sessionId = text(params.get('sessionId') || params.get('sid'))
      const cwd = sessionCwd(ctx, sessionId)
      send(res, 200, { ok: true, cwd: cwd || process.cwd(), sessionId, resolved: Boolean(cwd) })
      return
    }

    // Diagnostics stay, but bounded: one line per event, and the file resets
    // instead of growing without limit. The client only posts when DEBUG is on
    // or a stage failed.
    if (op === 'log') {
      const payload = await readBody(req).catch(() => ({}))
      await appendLog({ at: new Date().toISOString(), ...payload })
      send(res, 200, { ok: true })
      return
    }

    // Folder picker: directories only, no contents, no sizes.
    if (op === 'browse') {
      const raw = text(params.get('path'))
      if (!raw) throw new HttpError(400, 'missing path')
      const dir = await canonicalTarget(raw)
      const stat = await fsp.stat(dir).catch(() => null)
      if (!stat || !stat.isDirectory()) throw new HttpError(404, 'not a directory')
      send(res, 200, { ok: true, path: dir, entries: await listDirs(dir) })
      return
    }

    if (op === 'tree') {
      const scope = await resolveScope(ctx, query)
      const dir = await canonicalTarget(text(params.get('path')) || scope.root)
      if (!within(scope.root, dir)) throw new HttpError(403, 'outside workspace')
      const entries = await listDir(dir, { hidden: params.get('hidden') === '1', root: scope.root })
      send(res, 200, { ok: true, root: scope.root, path: dir, entries })
      return
    }

    if (op === 'file') {
      const { path: file } = await guardPath(ctx, query, requirePath(params.get('path')))
      send(res, 200, { ok: true, ...(await readFile(file)) })
      return
    }

    // Binary passthrough for images: the browser loads it with `<img src>` and
    // nothing has to be base64-inflated into the renderer anymore.
    if (op === 'raw') {
      const { path: file } = await guardPath(ctx, query, requirePath(params.get('path')))
      const stat = await fsp.stat(file).catch(() => null)
      if (!stat || !stat.isFile()) throw new HttpError(404, 'not found')
      if (stat.size > MAX_RAW_BYTES) throw new HttpError(400, 'image too large')
      const bytes = await fsp.readFile(file)
      sendBytes(res, 200, MIME_BY_EXT[nodePath.extname(file).toLowerCase()] || 'application/octet-stream', bytes)
      return
    }

    // Word preview: the Host unzips the body and hands back blocks, so a .docx
    // opens read-only without a document library in the bundle.
    if (op === 'docx') {
      const { path: file } = await guardPath(ctx, query, requirePath(params.get('path')))
      const stat = await fsp.stat(file).catch(() => null)
      if (!stat || !stat.isFile()) throw new HttpError(404, 'not found')
      if (stat.size > MAX_DOCX_BYTES) throw new HttpError(400, '文档过大（上限 32MB）')
      const xml = zipEntry(await fsp.readFile(file), 'word/document.xml')
      if (!xml) throw new HttpError(400, '不是 .docx：缺少 word/document.xml（.doc 是旧格式，无法解析）')
      const parsed = docxBlocks(xml.toString('utf8'))
      send(res, 200, {
        ok: true,
        path: file,
        version: versionOf(stat),
        size: stat.size,
        blocks: parsed.blocks,
        images: parsed.images,
        truncated: parsed.truncated,
      })
      return
    }

    if (op === 'write') {
      requirePost(req)
      const body = await readBody(req)
      const { path: file } = await guardPath(ctx, body, body.path, { forWrite: true })
      if (typeof body.text !== 'string') throw new HttpError(400, 'text required')
      const current = await fsp.stat(file).catch(() => null)
      if (current && current.isDirectory()) throw new HttpError(400, 'is a directory')
      if (body.version && current) {
        const version = versionOf(current)
        if (version !== body.version) {
          throw new HttpError(409, 'file changed on disk', { version })
        }
      }
      await writeAtomic(file, body.text)
      send(res, 200, { ok: true, path: file, version: versionOf(await fsp.stat(file)) })
      return
    }

    // Batched version probe for the external-edit watcher: one request per tick
    // instead of one per open tab.
    if (op === 'stats') {
      requirePost(req)
      const body = await readBody(req)
      const paths = Array.isArray(body.paths) ? body.paths.slice(0, MAX_STAT_BATCH) : []
      const scope = await resolveScope(ctx, body)
      const versions = {}
      await Promise.all(
        paths.map(async (raw) => {
          if (typeof raw !== 'string' || !raw) return
          const target = await canonicalTarget(raw)
          if (!within(scope.root, target)) {
            versions[raw] = null
            return
          }
          const stat = await fsp.stat(target).catch(() => null)
          versions[raw] = stat && stat.isFile() ? versionOf(stat) : null
        }),
      )
      send(res, 200, { ok: true, root: scope.root, versions })
      return
    }

    if (op === 'search') {
      const scope = await resolveScope(ctx, query)
      const term = text(params.get('q'))
      if (term.length < 2) {
        send(res, 200, { ok: true, root: scope.root, results: [], scanned: 0, timedOut: false })
        return
      }
      const limit = Math.min(Number(params.get('limit') ?? 80) || 80, MAX_SEARCH_LIMIT)
      const options = {
        nameOnly: params.get('mode') === 'name',
        caseSensitive: params.get('case') === '1',
        regex: params.get('regex') === '1',
      }
      send(res, 200, { ok: true, root: scope.root, ...(await searchIn(scope.root, term, limit, options)) })
      return
    }

    // File index for the quick-open palette (names only, no contents).
    if (op === 'files') {
      const scope = await resolveScope(ctx, query)
      const found = []
      await walkFiles(scope.root, found, 0, Date.now() + MAX_SCAN_MS)
      send(res, 200, {
        ok: true,
        root: scope.root,
        files: found.map((file) => nodePath.relative(scope.root, file)),
      })
      return
    }

    if (op === 'stat') {
      const { path: target } = await guardPath(ctx, query, requirePath(params.get('path')))
      const stat = await fsp.stat(target)
      send(res, 200, {
        ok: true,
        path: target,
        version: versionOf(stat),
        size: stat.size,
        mtimeMs: Math.round(stat.mtimeMs),
      })
      return
    }

    // Tree mutations: mkdir / create / rename. Every path is checked against the
    // resolved root exactly like the read ops. Deletion goes through /trash so it
    // stays reversible; there is no "unlink now" endpoint anymore.
    if (op === 'mkdir' || op === 'create' || op === 'rename') {
      requirePost(req)
      const body = await readBody(req)
      const { path: target } = await guardPath(ctx, body, body.path, { forWrite: true })
      if (op === 'mkdir') {
        await fsp.mkdir(target)
        send(res, 200, { ok: true, path: target })
        return
      }
      if (op === 'create') {
        // 'wx' refuses to overwrite an existing file; the UI surfaces the error.
        const handle = await fsp.open(target, 'wx')
        await handle.close()
        send(res, 200, { ok: true, path: target, version: versionOf(await fsp.stat(target)) })
        return
      }
      // Both ends are checked against the same resolved root, so a rename can
      // never move a file out of the workspace.
      const next = await guardPath(ctx, body, body.to, { forWrite: true })
      await fsp.rename(target, next.path)
      send(res, 200, { ok: true, path: next.path, from: target })
      return
    }

    if (op === 'trash') {
      requirePost(req)
      const body = await readBody(req)
      const { root, path: target } = await guardPath(ctx, body, body.path, { forWrite: true })
      if (target === trashRoot(root)) throw new HttpError(400, 'cannot delete the trash folder itself')
      const meta = await moveToTrash(root, target)
      send(res, 200, { ok: true, ...meta })
      return
    }

    if (op === 'restore') {
      requirePost(req)
      const body = await readBody(req)
      const scope = await resolveScope(ctx, body)
      const meta = await restoreFromTrash(scope.root, body.id)
      send(res, 200, { ok: true, ...meta })
      return
    }

    if (op === 'purge') {
      requirePost(req)
      const body = await readBody(req)
      const scope = await resolveScope(ctx, body)
      const { bucket } = await readTrashMeta(scope.root, body.id)
      await fsp.rm(bucket, { recursive: true, force: true })
      send(res, 200, { ok: true, id: body.id })
      return
    }

    throw new HttpError(404, `unknown op ${op}`)
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 400
    const message = error instanceof Error ? error.message : String(error)
    send(res, status, { ok: false, error: message, ...((error && error.extra) || {}) })
  }
}

export function apply(ctx) {
  ctx.inject(['webServer'], (inner) => {
    const webServer = inner.get('webServer')
    const disposers = []
    const route = {
      kind: 'prefix',
      path: '/dsh-ide/fs',
      handler: (req, res) => handle(ctx, req, res),
    }
    try {
      disposers.push(webServer.register(route))
    } catch (error) {
      ctx.logger?.warn?.(
        `dsh-ide: route registration failed: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
    inner.effect(() => () => {
      for (const dispose of disposers) {
        try {
          dispose()
        } catch {
          /* already released */
        }
      }
    })
  })
}
