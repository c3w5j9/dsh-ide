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
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { Worker } from 'node:worker_threads'
import { decodeText } from './search-worker.js'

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
// HTML preview resources are served under /dsh-ide/preview/<signed-root>/...
// so relative URLs in the document resolve against its workspace path. HTML is
// deliberately absent from MIME_BY_EXT above: `/raw` must never become a
// same-origin scriptable document.
const PREVIEW_MIME_BY_EXT = {
  ...MIME_BY_EXT,
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.xhtml': 'application/xhtml+xml; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.wasm': 'application/wasm',
  '.avif': 'image/avif',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.eot': 'application/vnd.ms-fontobject',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
}
const PREVIEW_DOCUMENT_EXTS = new Set(['.html', '.htm', '.xhtml', '.svg', '.xml'])
// Preview frames are opaque-origin sandboxes: scripts may draw the page, but
// they cannot reach the DSH origin, its storage, or the Host file API.
const PREVIEW_CSP = 'sandbox allow-scripts allow-forms allow-modals allow-popups'
const PREVIEW_SECRET = randomBytes(32)
const MAX_RAW_BYTES = 24 * 1024 * 1024
// A .docx/.xlsx is a ZIP of XML parts parsed on office-worker.js. The archive
// size is checked here before reading; the per-part inflated caps live in the
// worker next to the inflater.
const MAX_DOCX_BYTES = 32 * 1024 * 1024
const MAX_SHEET_BYTES = 32 * 1024 * 1024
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

// Cancellation token for one HTTP request: fires when the client goes away
// before the response is finished. Node emits `close` on a normal finished
// response too, so `writableEnded` tells completion apart from an abort.
function requestCancel(req, res) {
  let aborted = false
  const listeners = new Set()
  const fire = () => {
    if (aborted) return
    aborted = true
    for (const fn of [...listeners]) {
      try {
        fn()
      } catch {
        /* one cancelled waiter must not break the others */
      }
    }
    listeners.clear()
  }
  const onResClose = () => {
    if (res && res.writableEnded) return
    fire()
  }
  const onReqAborted = () => {
    if (res && res.writableEnded) return
    fire()
  }
  if (res && typeof res.once === 'function') res.once('close', onResClose)
  if (req && typeof req.once === 'function') req.once('aborted', onReqAborted)
  return {
    get aborted() {
      return aborted || Boolean(res && res.destroyed && !res.writableEnded)
    },
    onCancel(fn) {
      if (aborted) {
        try {
          fn()
        } catch {
          /* ignore */
        }
        return () => {}
      }
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    dispose() {
      listeners.clear()
      if (res && typeof res.off === 'function') res.off('close', onResClose)
      if (req && typeof req.off === 'function') req.off('aborted', onReqAborted)
    },
  }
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

// canonicalTarget resolves links at guard time; a directory component can still
// be swapped for a link before the operation runs. Re-resolving right before the
// touch and re-checking `within` narrows that window: reads resolve the target
// itself, writes resolve the (real) parent and rebuild the final path from it.
async function verifyReadTarget(root, target) {
  const real = await realOrNull(target)
  if (!real) return target
  if (!within(root, real)) throw new HttpError(403, 'outside workspace')
  return real
}

async function verifyWriteTarget(root, target) {
  const realParent = await realOrNull(nodePath.dirname(target))
  if (!realParent) return target
  const resolved = nodePath.join(realParent, nodePath.basename(target))
  if (!within(root, resolved)) throw new HttpError(403, 'outside workspace')
  return REL(resolved) === REL(target) ? target : resolved
}

// Per-path serial queue. Mutations of the same canonical path (case-insensitive
// on Windows) run one at a time, so a version check and its atomic write cannot
// interleave with another save of the same file. Operations touching two paths
// (rename/restore) take keys in sorted order, which keeps lock order acyclic.
const pathLocks = new Map()
async function withPathLock(target, fn) {
  const key = REL(nodePath.resolve(target))
  const previous = pathLocks.get(key) || Promise.resolve()
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  pathLocks.set(key, gate)
  await previous
  try {
    return await fn()
  } finally {
    release()
    if (pathLocks.get(key) === gate) pathLocks.delete(key)
  }
}

async function withPathLocks(targets, fn) {
  const keys = [...new Set(targets.map((target) => REL(nodePath.resolve(target))))].sort()
  const run = (index) => (index >= keys.length ? fn() : withPathLock(keys[index], () => run(index + 1)))
  return run(0)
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

/* ------------------------------------------------------------ html preview */

// The preview route cannot carry the usual query-string scope: a relative
// stylesheet or script drops the parent URL's query. The workspace root is
// therefore signed into a path capability. The secret is per Host process, so
// an external page cannot fabricate a token; every request still revalidates
// the root against the workspace registries and confines the real target.
function previewTokenFor(root) {
  const payload = Buffer.from(JSON.stringify({ root }), 'utf8').toString('base64url')
  const signature = createHmac('sha256', PREVIEW_SECRET).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

function previewTokenRoot(token) {
  const raw = text(token)
  const dot = raw.indexOf('.')
  if (dot <= 0 || dot !== raw.lastIndexOf('.')) return null
  const payload = raw.slice(0, dot)
  const signature = raw.slice(dot + 1)
  if (!payload || !signature) return null
  const expected = createHmac('sha256', PREVIEW_SECRET).update(payload).digest()
  let given
  try {
    given = Buffer.from(signature, 'base64url')
  } catch {
    return null
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return data && typeof data.root === 'string' && data.root ? data.root : null
  } catch {
    return null
  }
}

function previewBaseFor(root, file) {
  const rel = nodePath.relative(root, file)
  const dir = nodePath.dirname(rel)
  const parts =
    dir === '.'
      ? []
      : dir
          .split(nodePath.sep)
          .filter(Boolean)
          .map((part) => encodeURIComponent(part))
  return `/dsh-ide/preview/${previewTokenFor(root)}/${parts.length ? parts.join('/') + '/' : ''}`
}

function sendFailure(res, error) {
  const status = error instanceof HttpError ? error.status : 400
  const message = error instanceof Error ? error.message : String(error)
  send(res, status, { ok: false, error: message, ...((error && error.extra) || {}) })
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
  const meta = {
    id,
    path: target,
    name: nodePath.basename(target),
    kind: stat.isDirectory() ? 'dir' : 'file',
    at: new Date().toISOString(),
  }
  // Persist the manifest BEFORE moving the payload. If the rename below fails
  // the bucket is removed and the file never left its original path; once the
  // rename succeeds, a readable meta.json is already on disk, so the entry can
  // always be listed and restored instead of becoming an unreachable payload.
  const metaPath = nodePath.join(bucket, 'meta.json')
  const metaTmp = metaPath + '.tmp'
  try {
    await fsp.writeFile(metaTmp, JSON.stringify(meta), 'utf8')
    await fsp.rename(metaTmp, metaPath)
  } catch (error) {
    await fsp.rm(bucket, { recursive: true, force: true }).catch(() => {})
    const code = (error && error.code) || 'meta write failed'
    throw new HttpError(409, `无法写入回收站索引（${code}），文件未移动`)
  }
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

// Reaching the file or depth cap used to end the walk silently. The tracker now
// says so (`truncated` + `reason`) and that flag is carried into the file index
// and search responses, while `timedOut` keeps its old meaning.
function markTruncated(tracker, reason) {
  tracker.truncated = true
  if (!tracker.reason) tracker.reason = reason
}

async function walkFiles(root, out, depth, deadline, options, state, cancel) {
  const tracker = state || {}
  if (cancel && cancel.aborted) {
    tracker.aborted = true
    return tracker
  }
  if (depth > MAX_SCAN_DEPTH) {
    markTruncated(tracker, 'depth')
    return tracker
  }
  if (out.length >= MAX_SCAN_FILES) {
    markTruncated(tracker, 'files')
    return tracker
  }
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
    if (cancel && cancel.aborted) {
      tracker.aborted = true
      return tracker
    }
    if (out.length >= MAX_SCAN_FILES) {
      markTruncated(tracker, 'files')
      return tracker
    }
    if (Date.now() > deadline) {
      tracker.timedOut = true
      return tracker
    }
    if (dirent.name.startsWith('.') || SKIP_DIRS.has(dirent.name)) continue
    const full = nodePath.join(root, dirent.name)
    if (dirent.isDirectory()) {
      await walkFiles(full, out, depth + 1, deadline, options, tracker, cancel)
      if (tracker.aborted) return tracker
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
    const state = { timedOut: false, truncated: false, reason: '' }
    await walkFiles(root, files, 0, Date.now() + MAX_SCAN_MS, { statSize: false }, state)
    const value = {
      at: Date.now(),
      files,
      timedOut: state.timedOut,
      truncated: Boolean(state.truncated),
      reason: state.reason || '',
      epoch,
    }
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

// One worker per search request. It is always terminated exactly once (done,
// timeout, error, abort or spawn failure), and the cancellation subscription is
// dropped on settle so nothing stays attached to the request token.
function runSearchWorker(data, timeoutMs, cancel) {
  return new Promise((resolve, reject) => {
    if (cancel && cancel.aborted) {
      resolve({ results: [], timedOut: false, aborted: true })
      return
    }
    const worker = new Worker(new URL('./search-worker.js', import.meta.url), { workerData: data })
    const results = []
    let settled = false
    let timer = null
    let offCancel = null
    const cleanup = () => {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
      if (offCancel) {
        offCancel()
        offCancel = null
      }
    }
    const finish = (value, terminate) => {
      if (settled) return
      settled = true
      cleanup()
      if (terminate) worker.terminate().catch(() => {})
      resolve(value)
    }
    const fail = (error) => {
      if (settled) return
      settled = true
      cleanup()
      worker.terminate().catch(() => {})
      reject(error)
    }
    timer = setTimeout(() => finish({ results, timedOut: true }, true), Math.max(20, timeoutMs))
    if (cancel) {
      offCancel = cancel.onCancel(() => finish({ results, timedOut: false, aborted: true }, true))
    }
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

async function searchIn(root, query, limit, options, cancel) {
  const nameOnly = Boolean(options && options.nameOnly)
  const caseSensitive = Boolean(options && options.caseSensitive)
  const regex = Boolean(options && options.regex)
  const cancelled = () => Boolean(cancel && cancel.aborted)
  if (regex) {
    if (query.length > MAX_REGEX_LENGTH) {
      throw new HttpError(400, `正则表达式过长（上限 ${MAX_REGEX_LENGTH} 字符）`)
    }
    if (NESTED_QUANT.test(query)) {
      throw new HttpError(400, '正则包含嵌套量词，可能灾难性回溯，请改写后再试')
    }
    try {
      // Validate here so a bad pattern answers 400 before any tree walk starts;
      // the worker compiles the same source again for the actual matching.
      new RegExp(query, caseSensitive ? '' : 'i')
    } catch (error) {
      throw new HttpError(400, `无效的正则表达式：${error instanceof Error ? error.message : String(error)}`)
    }
  }

  // Every read/decode/match runs in search-worker.js, plain and regex alike; the
  // main thread only walks the tree and schedules the worker. Plain name mode is
  // routed through the same worker so matching never scales with the event loop.
  if (nameOnly) {
    const index = await getFileIndex(root)
    const meta = { truncated: Boolean(index.truncated), reason: index.reason || '' }
    if (cancelled()) {
      return { results: [], scanned: index.files.length, timedOut: false, ...meta, aborted: true }
    }
    // Names are matched relative to the root (as they always were) and the
    // worker rebuilds the absolute path with `root` for the hit's `path`.
    const data = {
      mode: 'names',
      root,
      names: index.files.map((file) => nodePath.relative(root, file)),
      query,
      limit,
      caseSensitive,
      regex,
    }
    const found = await runSearchWorker(data, regex ? MAX_REGEX_MS : MAX_SCAN_MS, cancel)
    return {
      results: found.results,
      scanned: index.files.length,
      timedOut: found.timedOut || Boolean(index.timedOut),
      ...meta,
      ...(found.aborted ? { aborted: true } : {}),
    }
  }

  const deadline = Date.now() + MAX_SCAN_MS
  const files = []
  const state = { timedOut: false, truncated: false, reason: '' }
  await walkFiles(root, files, 0, deadline, { statSize: true }, state, cancel)
  const meta = { truncated: Boolean(state.truncated), reason: state.reason || '' }
  if (cancelled() || state.aborted) {
    return { results: [], scanned: files.length, timedOut: false, ...meta, aborted: true }
  }
  const remaining = deadline - Date.now()
  if (state.timedOut || remaining <= 0) {
    return { results: [], scanned: files.length, timedOut: true, ...meta }
  }
  const timeout = regex ? Math.max(50, Math.min(MAX_REGEX_MS, remaining)) : remaining
  const found = await runSearchWorker(
    { mode: 'content', files, query, limit, caseSensitive, regex },
    timeout,
    cancel,
  )
  return {
    results: found.results,
    scanned: files.length,
    timedOut: found.timedOut,
    ...meta,
    ...(found.aborted ? { aborted: true } : {}),
  }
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
// Bytes of output returned by one pty-read. The client keeps its own byte offset
// and polls again, so a large burst arrives in bounded JSON responses instead of
// one huge base64 string.
const PTY_READ_MAX_BYTES = 64 * 1024
// How long a naturally-exited terminal stays readable when nobody drains it.
// The normal path removes it as soon as the closing read returned every byte.
const PTY_CLOSED_GRACE_MS = 60 * 1000
let ptySerial = 0

function wakePtyWaiters(entry) {
  if (!entry || !entry.waiters || !entry.waiters.size) return
  for (const wake of [...entry.waiters]) wake()
}

function dropPty(entry) {
  if (!entry) return
  if (entry.gcTimer) {
    clearTimeout(entry.gcTimer)
    entry.gcTimer = null
  }
  if (PTYS.get(entry.id) === entry) PTYS.delete(entry.id)
}

// Terminate and forget every terminal this Host half owns. Run from the plugin
// disposal effect so a reload/disable never leaves shells or map entries behind.
function disposeAllPtys() {
  const entries = [...PTYS.values()]
  PTYS.clear()
  for (const entry of entries) {
    if (entry.gcTimer) {
      clearTimeout(entry.gcTimer)
      entry.gcTimer = null
    }
    entry.closed = true
    entry.disposed = true
    wakePtyWaiters(entry)
    try {
      Promise.resolve(entry.handle.terminate()).catch(() => {})
    } catch {
      /* already gone */
    }
  }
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
  const entry = {
    id,
    handle,
    chunks: [],
    offset: 0,
    base: 0,
    closed: false,
    exited: false,
    disposed: false,
    waiters: new Set(),
    gcTimer: null,
  }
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
    if (entry.exited) return
    entry.exited = true
    entry.closed = true
    wakePtyWaiters(entry)
    // Natural exit: the entry stays readable until the final read has returned
    // every remaining byte with closed=true (see ptyReadPayload), so a big tail
    // is not cut off by the chunk cap. A timer removes it if nobody ever reads.
    if (PTYS.get(entry.id) === entry && !entry.gcTimer && !entry.disposed) {
      entry.gcTimer = setTimeout(() => {
        entry.gcTimer = null
        if (PTYS.get(entry.id) === entry) {
          PTYS.delete(entry.id)
          wakePtyWaiters(entry)
        }
      }, PTY_CLOSED_GRACE_MS)
      if (typeof entry.gcTimer.unref === 'function') entry.gcTimer.unref()
    }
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
  const end = Math.min(entry.offset, from + PTY_READ_MAX_BYTES)
  const parts = []
  if (end > from) {
    let seen = entry.base
    for (const chunk of entry.chunks) {
      const chunkEnd = seen + chunk.length
      if (chunkEnd > from && seen < end) {
        parts.push(chunk.subarray(Math.max(0, from - seen), Math.min(chunk.length, end - seen)))
      }
      seen = chunkEnd
      if (seen >= end) break
    }
  }
  const data = Buffer.concat(parts)
  // `offset` is where this response stopped, not the stream's latest byte: the
  // caller sends it back on the next read to continue after the chunk cap.
  const offset = end > from ? Math.min(entry.offset, from + data.length) : Math.min(from, entry.offset)
  return {
    ok: true,
    data: data.toString('base64'),
    offset,
    // A caller that fell behind the retained window restarts from its base.
    lost: requested < entry.base,
    // `closed` means "the terminal ended AND everything up to its end has been
    // returned now". With unread bytes left after the chunk cap it stays false so
    // the client keeps polling and drains the tail before stopping on closed.
    closed: entry.closed && offset >= entry.offset,
  }
}

// Long-poll for new terminal output. Returns immediately when the caller is
// already behind, the terminal closed, or no wait was requested; otherwise it
// resolves on the next output chunk, close/exit, or the bounded timeout. The
// returned `cancel` removes the waiter and its timer when the HTTP request goes
// away before any of those happen.
function waitForPtyOutput(entry, requested, waitMs) {
  if (!(waitMs > 0) || entry.closed || requested < entry.base || requested < entry.offset) {
    return { promise: Promise.resolve(ptyReadPayload(entry, requested)), cancel: () => {} }
  }
  let cancel = () => {}
  const promise = new Promise((resolve) => {
    let active = true
    let timer = null
    const finish = () => {
      if (!active) return
      active = false
      if (timer) clearTimeout(timer)
      entry.waiters.delete(finish)
      resolve(ptyReadPayload(entry, requested))
    }
    cancel = finish
    timer = setTimeout(finish, waitMs)
    entry.waiters.add(finish)
  })
  return { promise, cancel }
}

// A naturally-exited pty is removed once its final read (closed=true, nothing
// left unread) has been handed out. An explicit pty-close already removed it.
function retireDrainedPty(entry, payload) {
  if (entry.exited && payload && payload.closed && PTYS.get(entry.id) === entry) dropPty(entry)
}

async function closePty(id) {
  const entry = PTYS.get(text(id))
  if (!entry) return { closed: true }
  dropPty(entry)
  entry.closed = true
  wakePtyWaiters(entry)
  await entry.handle.terminate().catch(() => {})
  return { closed: true }
}

// Office previews parse on office-worker.js. A worker error carries the same
// status/message the in-process parser raised (OfficeError), so the HTTP error
// shape stays byte-for-byte what it was before the move.
const OFFICE_TIMEOUT_MS = 30 * 1000
function runOfficeWorker(kind, bytes) {
  return new Promise((resolve, reject) => {
    const label = kind === 'sheet' ? '表格' : '文档'
    // A crash or spawn failure is not an OfficeError, so for sheets it keeps the
    // old `表格解析失败：…` wrapping the in-process try/catch used to apply.
    const crashMessage = (message) => (kind === 'sheet' ? `表格解析失败：${message}` : message)
    let worker
    try {
      worker = new Worker(new URL('./office-worker.js', import.meta.url), { workerData: { kind, bytes } })
    } catch (error) {
      reject(new HttpError(400, crashMessage(error instanceof Error ? error.message : String(error))))
      return
    }
    let settled = false
    let timer = null
    const settle = (fn, value, terminate) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      if (terminate) worker.terminate().catch(() => {})
      fn(value)
    }
    // Backstop for a pathological archive; normal parses are bounded by the
    // worker's own budgets and finish far earlier.
    timer = setTimeout(() => settle(reject, new HttpError(400, `${label}解析超时`), true), OFFICE_TIMEOUT_MS)
    if (typeof timer.unref === 'function') timer.unref()
    worker.on('message', (message) => {
      if (!message || typeof message !== 'object') return
      if (message.ok) {
        settle(resolve, message.value, true)
      } else {
        const status = Number.isInteger(message.status) ? message.status : 400
        settle(reject, new HttpError(status, String(message.message || `${label}解析失败`)), true)
      }
    })
    worker.on('error', (error) => {
      settle(reject, new HttpError(400, crashMessage(error instanceof Error ? error.message : String(error))), true)
    })
    worker.on('exit', () => {
      if (!settled) settle(reject, new HttpError(400, crashMessage('解析进程意外退出')), false)
    })
  })
}

// Serves the document's linked resources (CSS, JS, images, fonts, JSON, ...)
// from the workspace with the same relative layout as the real folder. Paths
// are readable only, require the signed root capability and cannot escape the
// resolved workspace (including through junctions). CORS is intentionally open
// for these read-only responses: the sandboxed frame has an opaque origin, so
// module scripts and fetch() need `Access-Control-Allow-Origin: *` to load its
// own sibling assets.
async function servePreview(ctx, req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'GET only')
  const prefix = '/dsh-ide/preview/'
  if (!url.pathname.startsWith(prefix)) throw new HttpError(404, 'not found')
  const rest = url.pathname.slice(prefix.length)
  const slash = rest.indexOf('/')
  if (slash <= 0) throw new HttpError(404, 'not found')
  const rootClaim = previewTokenRoot(rest.slice(0, slash))
  if (!rootClaim) throw new HttpError(403, 'invalid preview token')
  const scope = await resolveScope(ctx, { root: rootClaim })
  const encoded = rest.slice(slash + 1).split('/')
  if (!encoded.length || encoded.some((part) => !part)) throw new HttpError(404, 'not found')
  const parts = []
  for (const raw of encoded) {
    let part
    try {
      part = decodeURIComponent(raw)
    } catch {
      throw new HttpError(400, 'invalid path')
    }
    if (!part || part === '.' || part === '..' || part.includes('/') || part.includes('\\') || part.includes('\0')) {
      throw new HttpError(403, 'outside workspace')
    }
    parts.push(part)
  }
  const target = await canonicalTarget(nodePath.resolve(scope.root, ...parts))
  if (!within(scope.root, target)) throw new HttpError(403, 'outside workspace')
  const stat = await fsp.stat(target).catch(() => null)
  if (!stat || !stat.isFile()) throw new HttpError(404, 'not found')
  if (stat.size > MAX_RAW_BYTES) throw new HttpError(400, 'file too large')
  const ext = nodePath.extname(target).toLowerCase()
  const headers = {
    'content-type': PREVIEW_MIME_BY_EXT[ext] || 'application/octet-stream',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
    'cross-origin-resource-policy': 'cross-origin',
  }
  if (PREVIEW_DOCUMENT_EXTS.has(ext)) headers['content-security-policy'] = PREVIEW_CSP
  const bytes = await fsp.readFile(target)
  headers['content-length'] = String(bytes.length)
  res.writeHead(200, headers)
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  res.end(bytes)
}

async function handle(ctx, req, res) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  // The preview frame is sandboxed to an opaque origin, so its requests carry
  // `Origin: null` / cross-site fetch metadata. The signed root token is the
  // capability here; resolve it before the same-origin fence used by the file
  // API (which would otherwise reject every stylesheet the frame loads).
  if (url.pathname === '/dsh-ide/preview' || url.pathname.startsWith('/dsh-ide/preview/')) {
    try {
      await servePreview(ctx, req, res, url)
    } catch (error) {
      sendFailure(res, error)
    }
    return
  }
  if (fenced(req)) {
    send(res, 403, { ok: false, error: 'cross-site request rejected' })
    return
  }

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
      const cancel = requestCancel(req, res)
      const pending = waitForPtyOutput(entry, requested, waitMs)
      const offCancel = cancel.onCancel(pending.cancel)
      try {
        const payload = await pending.promise
        if (cancel.aborted || res.destroyed) return
        retireDrainedPty(entry, payload)
        send(res, 200, payload)
      } finally {
        offCancel()
        cancel.dispose()
      }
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
      const safeDir = await verifyReadTarget(scope.root, dir)
      const entries = await getDirListing(scope.root, safeDir, params.get('hidden') === '1')
      send(res, 200, { ok: true, root: scope.root, path: safeDir, entries })
      return
    }

    if (op === 'file') {
      const { root, path: guarded } = await guardPath(ctx, query, requirePath(params.get('path')))
      const file = await verifyReadTarget(root, guarded)
      send(res, 200, { ok: true, ...(await readFile(file)) })
      return
    }

    // Resolves the preview base (and its signed root capability) for an HTML
    // document. The client renders the current buffer with srcDoc, so unsaved
    // edits preview immediately; this base lets its relative CSS/JS/images load
    // read-only from the workspace.
    if (op === 'preview') {
      const { path: file, root } = await guardPath(ctx, query, requirePath(params.get('path')))
      if (!PREVIEW_MIME_BY_EXT[nodePath.extname(file).toLowerCase()]?.startsWith('text/html')) {
        throw new HttpError(400, 'not an HTML file')
      }
      const stat = await fsp.stat(file).catch(() => null)
      if (!stat || !stat.isFile()) throw new HttpError(404, 'not found')
      send(res, 200, {
        ok: true,
        path: file,
        version: versionOf(stat),
        size: stat.size,
        base: previewBaseFor(root, file),
      })
      return
    }

    // Binary passthrough for images: the browser loads it with `<img src>` and
    // nothing has to be base64-inflated into the renderer anymore.
    if (op === 'raw') {
      const { root, path: guarded } = await guardPath(ctx, query, requirePath(params.get('path')))
      const file = await verifyReadTarget(root, guarded)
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

    // Word preview: unzip + XML model building run on office-worker.js, so a
    // large table document cannot stall the Host event loop.
    if (op === 'docx') {
      const { root, path: guarded } = await guardPath(ctx, query, requirePath(params.get('path')))
      const file = await verifyReadTarget(root, guarded)
      const stat = await fsp.stat(file).catch(() => null)
      if (!stat || !stat.isFile()) throw new HttpError(404, 'not found')
      if (stat.size > MAX_DOCX_BYTES) throw new HttpError(400, '文档过大（上限 32MB）')
      const bytes = await fsp.readFile(file)
      const parsed = await runOfficeWorker('docx', bytes)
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

    // Spreadsheet preview: the same worker/package reader as .docx, then the
    // workbook, shared-string and style parts, one worksheet at a time.
    if (op === 'sheet') {
      const { root, path: guarded } = await guardPath(ctx, query, requirePath(params.get('path')))
      const file = await verifyReadTarget(root, guarded)
      const stat = await fsp.stat(file).catch(() => null)
      if (!stat || !stat.isFile()) throw new HttpError(404, 'not found')
      if (stat.size > MAX_SHEET_BYTES) throw new HttpError(400, '表格过大（上限 32MB）')
      const bytes = await fsp.readFile(file)
      const parsed = await runOfficeWorker('sheet', bytes)
      send(res, 200, {
        ok: true,
        path: file,
        version: versionOf(stat),
        size: stat.size,
        sheets: parsed.sheets,
        truncated: parsed.truncated,
      })
      return
    }

    if (op === 'write') {
      requirePost(req)
      const body = await readBody(req)
      const { root, path: guarded } = await guardPath(ctx, body, body.path, { forWrite: true })
      if (typeof body.text !== 'string') throw new HttpError(400, 'text required')
      // The version check, the atomic write and cache invalidation all happen
      // inside the per-path lock and re-stat there: two tabs saving the same
      // base version now serialise, and the second one gets a 409 conflict.
      const written = await withPathLock(guarded, async () => {
        const file = await verifyWriteTarget(root, guarded)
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
        return { path: file, version: versionOf(await fsp.stat(file)) }
      })
      send(res, 200, { ok: true, ...written })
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
          const safe = await verifyReadTarget(scope.root, target).catch(() => null)
          if (!safe) {
            versions[raw] = null
            return
          }
          const stat = await fsp.stat(safe).catch(() => null)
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
        send(res, 200, { ok: true, root: scope.root, results: [], scanned: 0, timedOut: false, truncated: false, reason: '' })
        return
      }
      const limit = Math.min(Number(params.get('limit') ?? 80) || 80, MAX_SEARCH_LIMIT)
      const options = {
        nameOnly: params.get('mode') === 'name',
        caseSensitive: params.get('case') === '1',
        regex: params.get('regex') === '1',
      }
      // A closed/aborted request terminates the running worker and stops the
      // walk instead of letting the scan run on for a client that is gone.
      const cancel = requestCancel(req, res)
      try {
        const outcome = await searchIn(scope.root, term, limit, options, cancel)
        if (cancel.aborted || res.destroyed) return
        send(res, 200, { ok: true, root: scope.root, ...outcome })
      } finally {
        cancel.dispose()
      }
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
        truncated: Boolean(index.truncated),
        reason: index.reason || '',
      })
      return
    }

    if (op === 'stat') {
      const { root, path: guarded } = await guardPath(ctx, query, requirePath(params.get('path')))
      const target = await verifyReadTarget(root, guarded)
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
      const { root, path: guarded } = await guardPath(ctx, body, body.path, { forWrite: true })
      if (op === 'mkdir') {
        const path = await withPathLock(guarded, async () => {
          const target = await verifyWriteTarget(root, guarded)
          await fsp.mkdir(target)
          invalidateRootCaches(root)
          return target
        })
        send(res, 200, { ok: true, path })
        return
      }
      if (op === 'create') {
        const created = await withPathLock(guarded, async () => {
          const target = await verifyWriteTarget(root, guarded)
          // 'wx' refuses to overwrite an existing file; the UI surfaces the error.
          const handle = await fsp.open(target, 'wx')
          await handle.close()
          invalidateRootCaches(root)
          return { path: target, version: versionOf(await fsp.stat(target)) }
        })
        send(res, 200, { ok: true, ...created })
        return
      }
      // Both ends are checked against the same resolved root, so a rename can
      // never move a file out of the workspace.
      const next = await guardPath(ctx, body, body.to, { forWrite: true })
      if (REL(guarded) === REL(next.path)) throw new HttpError(400, '目标与源同名')
      // Lock both ends in sorted order so a rename cannot deadlock with a write
      // or another rename, and the clash check cannot race with a create.
      const moved = await withPathLocks([guarded, next.path], async () => {
        const target = await verifyWriteTarget(root, guarded)
        const dest = await verifyWriteTarget(root, next.path)
        if (REL(target) === REL(dest)) throw new HttpError(400, '目标与源同名')
        // rename() replaces an existing file on every platform Node runs on, and
        // nothing puts the replaced file in the trash - so an unchecked rename is
        // silent data loss. Refuse instead, exactly like `create` does with 'wx'.
        const clash = await fsp.stat(dest).catch(() => null)
        if (clash) throw new HttpError(409, '目标已存在', { path: dest })
        await fsp.rename(target, dest)
        invalidateRootCaches(root)
        return { path: dest, from: target }
      })
      send(res, 200, { ok: true, ...moved })
      return
    }

    if (op === 'trash') {
      requirePost(req)
      const body = await readBody(req)
      const { root, path: guarded } = await guardPath(ctx, body, body.path, { forWrite: true })
      if (REL(guarded) === REL(root)) throw new HttpError(400, '不能删除工作区根目录')
      if (REL(guarded) === REL(trashRoot(root))) throw new HttpError(400, 'cannot delete the trash folder itself')
      const meta = await withPathLock(guarded, async () => {
        const target = await verifyWriteTarget(root, guarded)
        if (REL(target) === REL(root)) throw new HttpError(400, '不能删除工作区根目录')
        if (REL(target) === REL(trashRoot(root))) throw new HttpError(400, 'cannot delete the trash folder itself')
        const value = await moveToTrash(root, target)
        invalidateRootCaches(root)
        return value
      })
      send(res, 200, { ok: true, ...meta })
      return
    }

    if (op === 'restore') {
      requirePost(req)
      const body = await readBody(req)
      const scope = await resolveScope(ctx, body)
      // Read the manifest first to learn which paths this restore touches, then
      // take the bucket and destination locks in sorted order and re-run the
      // restore inside them (it re-reads and re-validates the manifest).
      const initial = await readTrashMeta(scope.root, body.id)
      const target = nodePath.resolve(initial.meta.path)
      if (!within(scope.root, target)) throw new HttpError(403, 'outside workspace')
      const meta = await withPathLocks([initial.bucket, target], () => restoreFromTrash(scope.root, body.id))
      invalidateRootCaches(scope.root)
      send(res, 200, { ok: true, ...meta })
      return
    }

    if (op === 'purge') {
      requirePost(req)
      const body = await readBody(req)
      const scope = await resolveScope(ctx, body)
      const { bucket } = await readTrashMeta(scope.root, body.id)
      await withPathLock(bucket, async () => {
        await readTrashMeta(scope.root, body.id)
        await fsp.rm(bucket, { recursive: true, force: true })
      })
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
    const previewRoute = {
      kind: 'prefix',
      path: '/dsh-ide/preview',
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
        const packageRoot = nodePath.dirname(fileURLToPath(import.meta.url))
        const xtermDir = nodePath.join(packageRoot, 'vendor', 'xterm')
        const allowed = {
          'xterm.js': { type: 'text/javascript; charset=utf-8', dir: xtermDir },
          'xterm.css': { type: 'text/css; charset=utf-8', dir: xtermDir },
          'addon-fit.js': { type: 'text/javascript; charset=utf-8', dir: xtermDir },
          // Generated into the package root by scripts/build.mjs for the browser
          // highlight worker; unlike the xterm files it does not live in vendor/.
          'language-worker.js': { type: 'text/javascript; charset=utf-8', dir: packageRoot },
        }
        const asset = Object.prototype.hasOwnProperty.call(allowed, name) ? allowed[name] : null
        if (!asset) {
          send(res, 404, { ok: false, error: 'unknown asset' })
          return
        }
        const file = nodePath.join(asset.dir, name)
        try {
          const bytes = await fsp.readFile(file)
          res.writeHead(200, { 'content-type': asset.type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' })
          res.end(bytes)
        } catch {
          send(res, 404, { ok: false, error: 'asset missing on disk' })
        }
      },
    }
    try {
      disposers.push(webServer.register(route))
      disposers.push(webServer.register(previewRoute))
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
      // Plugin disposal owns the terminals too: terminate every shell this Host
      // half spawned and drop the entries so a reload cannot leak orphan ptys.
      disposeAllPtys()
    })
  })
}
