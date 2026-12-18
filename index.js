// Host half: a confined local file service under /dsh-ide/fs for the IDE shell.
//
// Scope model (0.5): the caller never decides the root. A request names a
// session (`sid`) or a workspace (`wsid`) and the Host resolves the directory
// from its own registries; a plain `root` string is honoured only when it
// canonicalises to a directory the Host already knows (a registered workspace
// or a live session cwd). Every root and every target goes through
// `fs.realpath`, so a symlink or an NTFS junction inside the workspace cannot
// redirect the IO outside it.
import { createReadStream, promises as fsp } from 'node:fs'
import * as nodePath from 'node:path'
import { tmpdir } from 'node:os'
import { inflateRawSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { Worker } from 'node:worker_threads'
import { decodeText, MAX_MATCH_LINE } from './search-worker.js'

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
const MAX_DOCX_RUNS = 40000
const MAX_DOCX_DEPTH = 32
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
const MAX_REGEX_MS = 750
// Classic nested-quantifier shapes, e.g. (a+)+ / (x*)* / (\d{1,}). A complete
// ReDoS analysis is out of scope; the scan budget is the backstop.
const NESTED_QUANT = /\([^()]*[*+}][^()]*\)[*+{]/
const MAX_BROWSE_ENTRIES = 500
const MAX_STAT_BATCH = 64
// Short-lived directory/file indexes, invalidated by every mutation.
const FILE_INDEX_TTL_MS = 5000
const DIR_CACHE_TTL_MS = 1000
const INDEX_CACHE_MAX = 16
const DIR_CACHE_MAX = 256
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

function sendBytes(res, status, mime, bytes, extra) {
  res.writeHead(status, {
    'content-type': mime,
    'cache-control': 'no-store',
    'content-length': String(bytes.length),
    ...(extra || {}),
  })
  res.end(bytes)
}

// `/raw` answers file bytes from the app's own origin, so the response has to
// stay inert: an SVG is a document, and a document from this origin can drive
// the whole file API. Images ignore Content-Disposition when they load as a
// subresource, so `<img src>` keeps working while a top-level navigation to the
// same URL downloads instead of executing.
function rawSafetyHeaders(mime, file) {
  const headers = { 'x-content-type-options': 'nosniff' }
  if (mime === 'image/svg+xml') {
    headers['content-security-policy'] = "default-src 'none'; sandbox"
    headers['content-disposition'] = `attachment; filename="${encodeURIComponent(nodePath.basename(file))}"`
  }
  return headers
}

function etagMatches(header, etag) {
  if (!header) return false
  const wanted = String(etag).replace(/^W\//, '')
  return String(header)
    .split(',')
    .some((part) => {
      const value = part.trim()
      return value === '*' || value.replace(/^W\//, '') === wanted
    })
}

// One range only; multi-range (or malformed) headers are ignored and answered
// with the full body, which keeps the code simple and RFC-compliant.
function parseByteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(String(header || '').trim())
  if (!match || (!match[1] && !match[2])) return null
  if (!match[1]) {
    const suffix = Number(match[2])
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null
    if (size <= 0) return 'unsatisfiable'
    return { start: Math.max(0, size - suffix), end: size - 1 }
  }
  const start = Number(match[1])
  if (!Number.isSafeInteger(start)) return null
  if (start >= size) return 'unsatisfiable'
  const end = match[2] ? Number(match[2]) : size - 1
  if (!Number.isSafeInteger(end) || end < start) return null
  return { start, end: Math.min(end, size - 1) }
}

async function streamRaw(res, file, start, end) {
  const stream = createReadStream(file, { start, end })
  try {
    for await (const chunk of stream) {
      if (res.destroyed) break
      if (res.write(chunk) === false && typeof res.once === 'function') {
        if (res.destroyed) break
        await new Promise((resolve) => {
          const done = () => {
            res.removeListener('drain', done)
            res.removeListener('close', done)
            res.removeListener('error', done)
            resolve()
          }
          res.once('drain', done)
          res.once('close', done)
          res.once('error', done)
        })
        if (res.destroyed) break
      }
    }
    if (!res.destroyed) res.end()
  } catch (error) {
    stream.destroy()
    if (typeof res.destroy === 'function') res.destroy(error)
    else res.end()
  }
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
function knownRoots(ctx, force) {
  const now = Date.now()
  // `force` exists for one case: a workspace created a moment ago is not in the
  // cached snapshot yet, so the first request after creating one used to answer
  // 403 until the second tick. A miss is rare, so re-walking there is cheap.
  if (!force && now - knownRootsCache.at < 1000) return knownRootsCache
  const workspaces = workspacePaths(ctx)
  const exact = new Set()
  for (const candidate of [...workspaces, ...liveSessionCwds(ctx)]) {
    if (typeof candidate !== 'string' || !candidate) continue
    exact.add(REL(nodePath.resolve(candidate)))
  }
  knownRootsCache = { at: now, exact, workspaces }
  return knownRootsCache
}

async function isKnownRoot(ctx, canonical, force) {
  const state = knownRoots(ctx, force)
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
    // The known-root set is cached for a second; a workspace registered in that
    // window would otherwise be refused. Re-walk once before saying no.
    if (!(await isKnownRoot(ctx, canonical)) && !(await isKnownRoot(ctx, canonical, true))) {
      throw new HttpError(403, 'outside workspace')
    }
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

// Encoding detection/decoding lives in search-worker.js so the editor reader
// and the regex worker cannot drift on UTF-8, GBK, UTF-16 or binary handling.

async function readFile(file) {
  const stat = await fsp.stat(file)
  if (stat.isDirectory()) throw new HttpError(400, 'is a directory')
  if (stat.size > MAX_READ_BYTES) {
    const handle = await fsp.open(file, 'r')
    try {
      const buffer = Buffer.alloc(MAX_READ_BYTES)
      const { bytesRead } = await handle.read(buffer, 0, MAX_READ_BYTES, 0)
      const slice = buffer.subarray(0, bytesRead)
      const decoded = decodeText(slice, { truncated: true })
      return {
        path: file,
        text: decoded.text,
        encoding: decoded.encoding,
        version: versionOf(stat),
        truncated: true,
        binary: decoded.binary,
        bytes: stat.size,
        loaded: bytesRead,
      }
    } finally {
      await handle.close()
    }
  }
  const buffer = await fsp.readFile(file)
  const decoded = decodeText(buffer)
  return {
    path: file,
    text: decoded.text,
    encoding: decoded.encoding,
    version: versionOf(stat),
    truncated: false,
    binary: decoded.binary,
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

  DOCX_TAG.lastIndex = 0
  let match
  while (!stopped && (match = DOCX_TAG.exec(xml))) {
    const token = match[0]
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
        const span = Number(docxVal(attrs))
        if (cell && span > 1) cell.colspan = Math.min(span, 64)
        break
      }
      default:
        break
    }
    if (stopped) break
  }
  DOCX_TAG.lastIndex = 0
  closePara()
  return { blocks: body.blocks, images, truncated }
}

/* ------------------------------------------------------------------- xlsx */

// A workbook is the same kind of package as a .docx: a ZIP of XML parts. The
// reader below turns the first sheets into dense arrays of cells, formats
// numbers and dates Host-side, and applies merged ranges, so the renderer only
// has to draw a grid.
const MAX_SHEET_BYTES = 32 * 1024 * 1024
const MAX_SHEET_XML = 24 * 1024 * 1024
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
const SHEET_TOKENS = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<\/\s*[A-Za-z_][\w.:-]*\s*>|<[A-Za-z_][\w.:-]*(?:\s+[^<>]*?)?\/?>|[^<]+/g
// Lazy token iteration: a workbook-wide token budget can stop a giant
// XML part mid-scan instead of materialising every token with String.match().
function* sheetTokens(xml, budget) {
  SHEET_TOKENS.lastIndex = 0
  try {
    let match
    while ((match = SHEET_TOKENS.exec(xml))) {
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
    SHEET_TOKENS.lastIndex = 0
  }
}
// Builtin number formats that Excel treats as dates or times.
const DATE_FMT_IDS = new Set([
  14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56,
  57, 58,
])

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
    const name = (/^<\/?\s*([A-Za-z_][\w.:-]*)/.exec(token) || [])[1]
    if (!name) continue
    const key = name.toLowerCase()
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
    const name = ((/^<\/?\s*([A-Za-z_][\w.:-]*)/.exec(token) || [])[1] || '').toLowerCase()
    if (!name) continue
    const closing = token[1] === '/'
    const selfClosing = token.endsWith('/>')
    const attrs = closing ? {} : docxAttrs(token)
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
        if (name === 'b') font.b = docxOn(attrs)
        else if (name === 'i') font.i = docxOn(attrs)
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
      } else if (name === 'protection' || name === 'applyalignment') {
        // formatting-only leaves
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
    const attrs = docxAttrs(token)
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
    const attrs = docxAttrs(token)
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
    if (current.col < 0 || current.col >= MAX_SHEET_COLS) return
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
    const name = ((/^<\/?\s*([A-Za-z_][\w.:-]*)/.exec(token) || [])[1] || '').toLowerCase()
    if (!name) continue
    const closing = token[1] === '/'
    const selfClosing = token.endsWith('/>')
    if (name === 'c' && !closing && budget) {
      if (budget.scanCells <= 0) {
        truncated = true
        break
      }
      budget.scanCells -= 1
    }
    const attrs = closing ? {} : docxAttrs(token)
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
  while (grid.length && grid[grid.length - 1].every((cell) => cell === null)) grid.pop()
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

/* --------------------------------------------------------------- mutations */

let atomicCounter = 0

// Write through a sibling temp file and rename: a crash or a full disk leaves
// the original intact instead of a half-written file.
async function writeAtomic(file, content) {
  const tmp = `${file}.dsh-ide-${process.pid}-${(atomicCounter += 1)}.tmp`
  try {
    await fsp.writeFile(tmp, content, 'utf8')
    await fsp.rename(tmp, file)
  } catch (error) {
    // Both steps can fail (full disk, locked target); the temp file must not
    // survive either of them.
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

// Keeps the bracket bounded, oldest first. The id is `YYYYMMDD-HHMMSS-salt`, so
// it is parsed instead of compared as text: a plain string sort silently starts
// deleting the wrong entries the day the id format grows a field.
function trashStampMs(id) {
  const match = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})-/.exec(id)
  if (!match) return 0
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6]))
}

async function trimTrash(root) {
  const dir = trashRoot(root)
  let names
  try {
    names = await fsp.readdir(dir)
  } catch {
    return
  }
  const ids = names
    .filter((name) => TRASH_ID.test(name))
    .map((name) => ({ name, at: trashStampMs(name) }))
    .sort((left, right) => left.at - right.at || left.name.localeCompare(right.name))
  const extra = ids.length - TRASH_KEEP
  for (let index = 0; index < extra; index += 1) {
    await fsp.rm(nodePath.join(dir, ids[index].name), { recursive: true, force: true }).catch(() => {})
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
  try {
    await fsp.rename(target, payload)
  } catch (error) {
    // Do not hand the raw EPERM string back: it carries the absolute path.
    await fsp.rm(bucket, { recursive: true, force: true }).catch(() => {})
    const code = (error && error.code) || 'rename failed'
    throw new HttpError(409, `无法移入回收站（${code}），文件可能正被占用`)
  }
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

async function walkFiles(root, out, depth, deadline, options, state) {
  const tracker = state || {}
  if (depth > MAX_SCAN_DEPTH || out.length >= MAX_SCAN_FILES) return tracker
  if (Date.now() > deadline) {
    tracker.timedOut = true
    return tracker
  }
  let dirents
  try {
    dirents = await fsp.readdir(root, { withFileTypes: true })
  } catch {
    return tracker
  }
  for (const dirent of dirents) {
    if (out.length >= MAX_SCAN_FILES) return tracker
    if (Date.now() > deadline) {
      tracker.timedOut = true
      return tracker
    }
    if (dirent.name.startsWith('.') || SKIP_DIRS.has(dirent.name)) continue
    const full = nodePath.join(root, dirent.name)
    if (dirent.isDirectory()) {
      await walkFiles(full, out, depth + 1, deadline, options, tracker)
      continue
    }
    if (!dirent.isFile()) continue
    // Names-only indexes and name searches do not need sizes, so they skip a
    // stat round-trip per file entirely. Content search still filters >512KB.
    if (!options || options.statSize !== false) {
      try {
        const stat = await fsp.stat(full)
        if (stat.size > 512 * 1024) continue
      } catch {
        continue
      }
    }
    out.push(full)
  }
  return tracker
}

const fileIndexCache = new Map()
const fileIndexInflight = new Map()
const dirCache = new Map()
const dirInflight = new Map()
const cacheEpochs = new Map()

function rootKeyOf(root) {
  return REL(nodePath.resolve(root))
}

function trimCache(cache, limit) {
  while (cache.size > limit) cache.delete(cache.keys().next().value)
}

// Every mutation bumps the root epoch, drops cached listings/indexes and makes
// any walk already in flight retire without writing its stale result back.
function invalidateRootCaches(root) {
  if (!root) return
  const rootKey = rootKeyOf(root)
  cacheEpochs.set(rootKey, (cacheEpochs.get(rootKey) || 0) + 1)
  fileIndexCache.delete(rootKey)
  for (const key of [...dirCache.keys()]) {
    if (key.startsWith(rootKey + '\0')) dirCache.delete(key)
  }
}

async function getFileIndex(root) {
  const rootKey = rootKeyOf(root)
  const epoch = cacheEpochs.get(rootKey) || 0
  const cached = fileIndexCache.get(rootKey)
  if (cached && cached.epoch === epoch && Date.now() - cached.at < FILE_INDEX_TTL_MS) return cached
  const flightKey = rootKey + '\0' + epoch
  const existing = fileIndexInflight.get(flightKey)
  if (existing) return existing
  const promise = (async () => {
    const files = []
    const state = { timedOut: false }
    await walkFiles(root, files, 0, Date.now() + MAX_SCAN_MS, { statSize: false }, state)
    const value = { at: Date.now(), files, timedOut: state.timedOut, epoch }
    if (!state.timedOut && (cacheEpochs.get(rootKey) || 0) === epoch) {
      fileIndexCache.delete(rootKey)
      fileIndexCache.set(rootKey, value)
      trimCache(fileIndexCache, INDEX_CACHE_MAX)
    }
    return value
  })().finally(() => {
    if (fileIndexInflight.get(flightKey) === promise) fileIndexInflight.delete(flightKey)
  })
  fileIndexInflight.set(flightKey, promise)
  return promise
}

async function getDirListing(root, dir, hidden) {
  const rootKey = rootKeyOf(root)
  const epoch = cacheEpochs.get(rootKey) || 0
  const key = rootKey + '\0' + (hidden ? '1' : '0') + '\0' + REL(nodePath.resolve(dir))
  const cached = dirCache.get(key)
  if (cached && cached.epoch === epoch && Date.now() - cached.at < DIR_CACHE_TTL_MS) return cached.entries
  const flightKey = key + '\0' + epoch
  const existing = dirInflight.get(flightKey)
  if (existing) return existing
  const promise = listDir(dir, { hidden, root })
    .then((entries) => {
      if ((cacheEpochs.get(rootKey) || 0) === epoch) {
        dirCache.delete(key)
        dirCache.set(key, { at: Date.now(), entries, epoch })
        trimCache(dirCache, DIR_CACHE_MAX)
      }
      return entries
    })
    .finally(() => {
      if (dirInflight.get(flightKey) === promise) dirInflight.delete(flightKey)
    })
  dirInflight.set(flightKey, promise)
  return promise
}

function runRegexWorker(data, timeoutMs) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./search-worker.js', import.meta.url), { workerData: data })
    const results = []
    let settled = false
    const finish = (value, terminate) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (terminate) worker.terminate().catch(() => {})
      resolve(value)
    }
    const fail = (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      worker.terminate().catch(() => {})
      reject(error)
    }
    const timer = setTimeout(() => finish({ results, timedOut: true }, true), Math.max(20, timeoutMs))
    worker.on('message', (message) => {
      if (!message || typeof message !== 'object') return
      if (message.type === 'hits' && Array.isArray(message.hits)) {
        for (const hit of message.hits) if (results.length < data.limit) results.push(hit)
      } else if (message.type === 'done') {
        finish({ results, timedOut: false }, true)
      } else if (message.type === 'error') {
        fail(new Error(message.error || 'search worker failed'))
      }
    })
    worker.on('error', fail)
    worker.on('exit', () => {
      if (!settled) finish({ results, timedOut: false }, false)
    })
  })
}

async function searchIn(root, query, limit, options) {
  const nameOnly = Boolean(options && options.nameOnly)
  const caseSensitive = Boolean(options && options.caseSensitive)
  const regex = Boolean(options && options.regex)
  let pattern = null
  if (regex) {
    if (query.length > MAX_REGEX_LENGTH) {
      throw new HttpError(400, `正则表达式过长（上限 ${MAX_REGEX_LENGTH} 字符）`)
    }
    if (NESTED_QUANT.test(query)) {
      throw new HttpError(400, '正则包含嵌套量词，可能灾难性回溯，请改写后再试')
    }
    try {
      pattern = new RegExp(query, caseSensitive ? '' : 'i')
    } catch (error) {
      throw new HttpError(400, `无效的正则表达式：${error instanceof Error ? error.message : String(error)}`)
    }
  }

  if (regex) {
    // Regex evaluation never touches the main thread: the worker is terminated
    // at the hard deadline, preserving ping/stat/file requests during a match.
    if (nameOnly) {
      const index = await getFileIndex(root)
      const names = index.files.map((file) => nodePath.relative(root, file))
      const found = await runRegexWorker(
        { mode: 'names', root, names, query, limit, caseSensitive },
        MAX_REGEX_MS,
      )
      return { results: found.results, scanned: index.files.length, timedOut: found.timedOut || index.timedOut }
    }
    const deadline = Date.now() + MAX_SCAN_MS
    const files = []
    const state = { timedOut: false }
    await walkFiles(root, files, 0, deadline, { statSize: true }, state)
    if (state.timedOut || Date.now() > deadline) {
      return { results: [], scanned: files.length, timedOut: true }
    }
    const timeout = Math.max(50, Math.min(MAX_REGEX_MS, deadline - Date.now()))
    const found = await runRegexWorker(
      { mode: 'content', files, query, limit, caseSensitive },
      timeout,
    )
    return { results: found.results, scanned: files.length, timedOut: found.timedOut }
  }

  let match
  if (caseSensitive) {
    match = (content) => content.includes(query)
  } else {
    const needle = query.toLowerCase()
    match = (content) => content.toLowerCase().includes(needle)
  }

  if (nameOnly) {
    const index = await getFileIndex(root)
    const results = []
    for (const file of index.files) {
      if (results.length >= limit) break
      const relative = nodePath.relative(root, file)
      if (match(relative)) results.push({ path: file, line: 0, text: relative })
    }
    return { results, scanned: index.files.length, timedOut: Boolean(index.timedOut) }
  }

  const started = Date.now()
  const deadline = started + MAX_SCAN_MS
  const files = []
  const state = { timedOut: false }
  await walkFiles(root, files, 0, deadline, { statSize: true }, state)
  const results = []
  let timedOut = state.timedOut || Date.now() > deadline
  for (const file of files) {
    if (results.length >= limit) break
    if (Date.now() > deadline) {
      timedOut = true
      break
    }
    let decoded
    try {
      // Same decoder as the editor, so a GBK export is searchable by its real text.
      decoded = decodeText(await fsp.readFile(file))
    } catch {
      continue
    }
    if (decoded.binary) continue
    const content = decoded.text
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

// Every log line has to stay parseable: slicing the serialized object cut
// mid-JSON, which corrupted the whole file for anyone reading it back.
function clipLogText(value, limit) {
  const text = typeof value === 'string' ? value : ''
  return text.length > limit ? text.slice(0, Math.max(0, limit)) + '…' : text
}

async function appendLog(payload) {
  const raw = payload && typeof payload === 'object' ? payload : {}
  const entry = {
    at: typeof raw.at === 'string' && raw.at ? raw.at : new Date().toISOString(),
    stage: clipLogText(raw.stage, 160),
    detail: clipLogText(raw.detail, LOG_LINE_MAX - 320),
  }
  let line = JSON.stringify(entry)
  if (line.length > LOG_LINE_MAX) {
    entry.detail = clipLogText(entry.detail, Math.max(0, LOG_LINE_MAX - 400))
    line = JSON.stringify(entry)
  }
  try {
    const stat = await fsp.stat(LOG_PATH).catch(() => null)
    if (stat && stat.size > LOG_MAX_BYTES) await fsp.writeFile(LOG_PATH, '', 'utf8')
    await fsp.appendFile(LOG_PATH, line + '\n', 'utf8')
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

// ---------------------------------------------------------------- terminals
//
// One real pty per drawer, owned by this Host half and spoken to over two plain
// HTTP calls: `pty-read` returns base64 output after a byte offset; everything else is
// a small POST. The pty itself comes from the app's own subprocess service
// (`ctx.subprocess.spawnTerminal`), so the shell, environment and cleanup follow
// the same rules as every other spawned process rather than a private copy of
// node-pty.
const PTYS = new Map()
let ptySerial = 0

function wakePtyWaiters(entry) {
  if (!entry || !entry.waiters || !entry.waiters.size) return
  for (const wake of [...entry.waiters]) wake()
}

function terminalService(ctx) {
  const service = ctx && typeof ctx.get === 'function' ? ctx.get('subprocess') : null
  return service && typeof service.spawnTerminal === 'function' ? service : null
}

// pwsh first: the environment default is Windows PowerShell 5.1, and this is the
// one place the IDE gets to choose.
async function terminalArgv(service) {
  const candidates = process.platform === 'win32'
    ? [['pwsh', ['-NoLogo']], ['powershell', ['-NoLogo']], ['cmd.exe', []]]
    : [[process.env.SHELL || '/bin/bash', ['-i']], ['bash', ['-i']], ['/bin/sh', []]]
  for (const [name, args] of candidates) {
    try {
      const path = await service.resolveExecutable(name)
      return { argv: [path, ...args], name: nodePath.basename(path) }
    } catch {
      /* not installed; try the next one */
    }
  }
  throw new HttpError(501, 'no shell found for this platform')
}

async function openPty(ctx, body) {
  const service = terminalService(ctx)
  if (!service) throw new HttpError(501, 'this build has no terminal-capable subprocess service')
  const cwd = await canonicalTarget(text(body.cwd) || process.cwd())
  const cols = Math.max(20, Math.min(500, Number(body.cols) || 80))
  const rows = Math.max(5, Math.min(200, Number(body.rows) || 24))
  const shell = await terminalArgv(service)
  const handle = await service.spawnTerminal({
    argv: shell.argv,
    cwd,
    cols,
    rows,
    terminalType: 'xterm-256color',
    graceMs: 3000,
  })
  const id = 'p' + (++ptySerial).toString(36)
  const entry = { id, handle, chunks: [], offset: 0, base: 0, closed: false, waiters: new Set() }
  PTYS.set(id, entry)
  handle.output.on('data', (chunk) => {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8')
    entry.chunks.push(bytes)
    entry.offset += bytes.length
    // One reader keeps up trivially; a stuck one must not grow this without bound.
    while (entry.offset - entry.base > 4 * 1024 * 1024 && entry.chunks.length > 1) {
      entry.base += entry.chunks.shift().length
    }
    // A pending pty-read long-poll is woken as soon as bytes arrive, so input
    // echo no longer waits for the next polling tick.
    wakePtyWaiters(entry)
  })
  const finish = () => {
    entry.closed = true
    wakePtyWaiters(entry)
  }
  handle.done.then(finish, finish)
  return { id, shell: shell.name, pid: handle.pid, longPoll: true }
}

function ptyById(id) {
  const entry = PTYS.get(text(id))
  if (!entry) throw new HttpError(404, 'unknown terminal')
  return entry
}

function ptyReadPayload(entry, requested) {
  const from = Math.max(entry.base, requested)
  let seen = entry.base
  const parts = []
  for (const chunk of entry.chunks) {
    const chunkEnd = seen + chunk.length
    if (chunkEnd > from) parts.push(chunk.subarray(Math.max(0, from - seen)))
    seen = chunkEnd
  }
  return {
    ok: true,
    data: Buffer.concat(parts).toString('base64'),
    offset: entry.offset,
    // A caller that fell behind the retained window restarts from its base.
    lost: requested < entry.base,
    closed: entry.closed,
  }
}

// Long-poll for new terminal output. Returns immediately when the caller is
// already behind, the terminal closed, or no wait was requested; otherwise the
// promise resolves on the next output chunk, close/exit, or the bounded timeout.
function waitForPtyOutput(entry, requested, waitMs) {
  if (!(waitMs > 0) || entry.closed || requested < entry.base || requested < entry.offset) {
    return Promise.resolve(ptyReadPayload(entry, requested))
  }
  return new Promise((resolve) => {
    let active = true
    let timer = null
    const finish = () => {
      if (!active) return
      active = false
      if (timer) clearTimeout(timer)
      entry.waiters.delete(finish)
      resolve(ptyReadPayload(entry, requested))
    }
    timer = setTimeout(finish, waitMs)
    entry.waiters.add(finish)
  })
}

async function closePty(id) {
  const entry = PTYS.get(text(id))
  if (!entry) return { closed: true }
  PTYS.delete(entry.id)
  entry.closed = true
  wakePtyWaiters(entry)
  await entry.handle.terminate().catch(() => {})
  return { closed: true }
}

async function handle(ctx, req, res) {  if (fenced(req)) {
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

    // ---- terminal drawer: one pty, two verbs, one event stream -----------
    if (op === 'pty-open') {
      if (req.method !== 'POST') throw new HttpError(405, 'POST only')
      const body = await readBody(req).catch(() => ({}))
      const scope = await resolveScope(ctx, { ...query, ...body })
      const dir = await canonicalTarget(text(body.cwd) || scope.root)
      if (!within(scope.root, dir)) throw new HttpError(403, 'outside workspace')
      send(res, 200, { ok: true, ...(await openPty(ctx, { ...body, cwd: dir })) })
      return
    }

    if (op === 'pty-input') {
      if (req.method !== 'POST') throw new HttpError(405, 'POST only')
      const body = await readBody(req).catch(() => ({}))
      const entry = ptyById(body.id)
      const data = typeof body.data === 'string' ? body.data : ''
      if (data) await entry.handle.write(data).catch(() => {})
      send(res, 200, { ok: true })
      return
    }

    if (op === 'pty-resize') {
      if (req.method !== 'POST') throw new HttpError(405, 'POST only')
      const body = await readBody(req).catch(() => ({}))
      const entry = ptyById(body.id)
      const cols = Math.max(20, Math.min(500, Number(body.cols) || 80))
      const rows = Math.max(5, Math.min(200, Number(body.rows) || 24))
      await entry.handle.resize(cols, rows).catch(() => {})
      send(res, 200, { ok: true, cols, rows })
      return
    }

    if (op === 'pty-close') {
      if (req.method !== 'POST') throw new HttpError(405, 'POST only')
      const body = await readBody(req).catch(() => ({}))
      send(res, 200, { ok: true, ...(await closePty(body.id)) })
      return
    }

    // Output after a byte offset. Ordinary request, no streaming semantics: the
    // drawer polls this while it is visible and stops when it is hidden.
    if (op === 'pty-read') {
      const entry = ptyById(params.get('id'))
      const requested = Number(params.get('offset')) || 0
      const waitMs = Math.max(0, Math.min(2000, Number(params.get('wait')) || 0))
      send(res, 200, await waitForPtyOutput(entry, requested, waitMs))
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
      const entries = await getDirListing(scope.root, dir, params.get('hidden') === '1')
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
      const mime = MIME_BY_EXT[nodePath.extname(file).toLowerCase()] || 'application/octet-stream'
      const version = versionOf(stat)
      const etag = `"${version}"`
      const cacheControl =
        params.get('v') === version ? 'private, max-age=31536000, immutable' : 'private, no-cache'
      const headers = {
        ...rawSafetyHeaders(mime, file),
        etag,
        'accept-ranges': 'bytes',
        'cache-control': cacheControl,
      }
      if (etagMatches(req.headers['if-none-match'], etag)) {
        res.writeHead(304, headers)
        res.end()
        return
      }
      const ifRange = req.headers['if-range']
      const range =
        req.headers.range && (!ifRange || String(ifRange).trim() === etag)
          ? parseByteRange(req.headers.range, stat.size)
          : null
      if (range === 'unsatisfiable') {
        res.writeHead(416, { ...headers, 'content-range': `bytes */${stat.size}` })
        res.end()
        return
      }
      const start = range ? range.start : 0
      const end = range ? range.end : stat.size - 1
      const length = stat.size > 0 ? end - start + 1 : 0
      if (range) headers['content-range'] = `bytes ${start}-${end}/${stat.size}`
      res.writeHead(range ? 206 : 200, {
        'content-type': mime,
        'content-length': String(length),
        ...headers,
      })
      if (req.method === 'HEAD' || length === 0) {
        res.end()
        return
      }
      await streamRaw(res, file, start, end)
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

    // Spreadsheet preview: the same package reader as .docx, then the workbook,
    // shared-string and style parts, one worksheet at a time.
    if (op === 'sheet') {
      const { path: file } = await guardPath(ctx, query, requirePath(params.get('path')))
      const stat = await fsp.stat(file).catch(() => null)
      if (!stat || !stat.isFile()) throw new HttpError(404, 'not found')
      if (stat.size > MAX_SHEET_BYTES) throw new HttpError(400, '表格过大（上限 32MB）')
      const bytes = await fsp.readFile(file)
      let part
      try {
        let unpackedBytes = 0
        part = (name) => {
          const entry = zipEntry(bytes, name)
          if (!entry) return ''
          unpackedBytes += entry.length
          if (unpackedBytes > MAX_WORKBOOK_XML_BYTES) {
            throw new HttpError(400, `表格解压内容过大（上限 ${MAX_WORKBOOK_XML_BYTES / 1048576}MB）`)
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
        if (!book.length) throw new HttpError(400, '不是 .xlsx：缺少 xl/workbook.xml')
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
        send(res, 200, {
          ok: true,
          path: file,
          version: versionOf(stat),
          size: stat.size,
          sheets: sheets,
          truncated: truncated || budget.exhausted || book.length > sheets.length,
        })
      } catch (error) {
        if (error instanceof HttpError) throw error
        throw new HttpError(400, `表格解析失败：${error instanceof Error ? error.message : String(error)}`)
      }
      return
    }

    if (op === 'write') {
      requirePost(req)
      const body = await readBody(req)
      const { root, path: file } = await guardPath(ctx, body, body.path, { forWrite: true })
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
      invalidateRootCaches(root)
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
      const index = await getFileIndex(scope.root)
      send(res, 200, {
        ok: true,
        root: scope.root,
        files: index.files.map((file) => nodePath.relative(scope.root, file)),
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
      const { root, path: target } = await guardPath(ctx, body, body.path, { forWrite: true })
      if (op === 'mkdir') {
        await fsp.mkdir(target)
        invalidateRootCaches(root)
        send(res, 200, { ok: true, path: target })
        return
      }
      if (op === 'create') {
        // 'wx' refuses to overwrite an existing file; the UI surfaces the error.
        const handle = await fsp.open(target, 'wx')
        await handle.close()
        invalidateRootCaches(root)
        send(res, 200, { ok: true, path: target, version: versionOf(await fsp.stat(target)) })
        return
      }
      // Both ends are checked against the same resolved root, so a rename can
      // never move a file out of the workspace.
      const next = await guardPath(ctx, body, body.to, { forWrite: true })
      if (REL(target) === REL(next.path)) throw new HttpError(400, '目标与源同名')
      // rename() replaces an existing file on every platform Node runs on, and
      // nothing puts the replaced file in the trash - so an unchecked rename is
      // silent data loss. Refuse instead, exactly like `create` does with 'wx'.
      const clash = await fsp.stat(next.path).catch(() => null)
      if (clash) throw new HttpError(409, '目标已存在', { path: next.path })
      await fsp.rename(target, next.path)
      invalidateRootCaches(root)
      send(res, 200, { ok: true, path: next.path, from: target })
      return
    }

    if (op === 'trash') {
      requirePost(req)
      const body = await readBody(req)
      const { root, path: target } = await guardPath(ctx, body, body.path, { forWrite: true })
      if (REL(target) === REL(root)) throw new HttpError(400, '不能删除工作区根目录')
      if (REL(target) === REL(trashRoot(root))) throw new HttpError(400, 'cannot delete the trash folder itself')
      const meta = await moveToTrash(root, target)
      invalidateRootCaches(root)
      send(res, 200, { ok: true, ...meta })
      return
    }

    if (op === 'restore') {
      requirePost(req)
      const body = await readBody(req)
      const scope = await resolveScope(ctx, body)
      const meta = await restoreFromTrash(scope.root, body.id)
      invalidateRootCaches(scope.root)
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
    // Vendored xterm (MIT, see vendor/xterm/LICENSE) is served from this package
    // rather than from the app: the drawer renders its own terminal, so it needs a
    // copy of the emulator that no other plugin owns.
    const assets = {
      kind: 'prefix',
      path: '/dsh-ide/assets',
      handler: async (req, res) => {
        const name = nodePath.basename(new URL(req.url ?? '/', 'http://127.0.0.1').pathname)
        const allowed = {
          'xterm.js': 'text/javascript; charset=utf-8',
          'xterm.css': 'text/css; charset=utf-8',
          'addon-fit.js': 'text/javascript; charset=utf-8',
        }
        const type = allowed[name]
        if (!type) {
          send(res, 404, { ok: false, error: 'unknown asset' })
          return
        }
        const file = nodePath.join(nodePath.dirname(fileURLToPath(import.meta.url)), 'vendor', 'xterm', name)
        try {
          const bytes = await fsp.readFile(file)
          res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' })
          res.end(bytes)
        } catch {
          send(res, 404, { ok: false, error: 'asset missing on disk' })
        }
      },
    }
    try {
      disposers.push(webServer.register(route))
      disposers.push(webServer.register(assets))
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
