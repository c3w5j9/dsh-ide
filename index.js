// Host half: a small confined file service under /dsh-ide/fs for the IDE shell.
import { promises as fsp } from 'node:fs'
import * as nodePath from 'node:path'
import { tmpdir } from 'node:os'

const LOG_PATH = nodePath.join(tmpdir(), 'dsh-ide-client.log')
// Large text files open with their head instead of an empty buffer: a 7MB
// .jsonl used to render as a blank tab, which reads like a broken file.
const MAX_READ_BYTES = 8 * 1024 * 1024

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
const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
}
const MAX_BLOB_BYTES = 24 * 1024 * 1024
// The request body carries the text plus JSON framing, so a file that reads
// under MAX_READ_BYTES has to stay writable: the write cap sits one MB higher.
const MAX_WRITE_BYTES = MAX_READ_BYTES + 1024 * 1024
const MAX_SCAN_FILES = 4000
const SKIP_DIRS = new Set(['node_modules', '.git', '.hg', '.svn', 'dist', 'build', '__pycache__', '.venv', '.next'])

export const name = 'dsh-ide'
export const inject = ['webServer']

function send(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': String(Buffer.byteLength(body)),
  })
  res.end(body)
}

function isLoopbackHost(host) {
  if (!host) return false
  const name = String(host).toLowerCase().replace(/^\[/, '').replace(/\](:\d+)?$/, '')
  const bare = name.includes(':') ? name : name.split(':')[0]
  return bare === 'localhost' || bare === '127.0.0.1' || bare === '::1' || bare === '0.0.0.0'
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

function inside(root, target) {
  if (!root) return true
  const rel = nodePath.relative(root, target)
  return rel === '' || (!rel.startsWith('..') && !nodePath.isAbsolute(rel))
}

function abs(rawPath) {
  if (typeof rawPath !== 'string' || rawPath.length === 0) throw new Error('missing path')
  const resolved = nodePath.resolve(rawPath)
  if (!nodePath.isAbsolute(resolved)) throw new Error('path must be absolute')
  return resolved
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_WRITE_BYTES) throw new Error('body too large')
    chunks.push(chunk)
  }
  if (!chunks.length) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function versionOf(stat) {
  return `${Math.round(stat.mtimeMs)}:${stat.size}`
}

// Read once from the manifest so /ping cannot drift away from package.json
// the way the hardcoded string did.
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

async function listDir(dir, { hidden }) {
  const dirents = await fsp.readdir(dir, { withFileTypes: true })
  const entries = []
  for (const dirent of dirents) {
    if (!hidden && (dirent.name.startsWith('.') || SKIP_DIRS.has(dirent.name))) continue
    const full = nodePath.join(dir, dirent.name)
    let dirEntry = dirent.isDirectory()
    let size = 0
    if (dirent.isSymbolicLink()) {
      try {
        const stat = await fsp.stat(full)
        dirEntry = stat.isDirectory()
        size = stat.isFile() ? stat.size : 0
      } catch {
        continue
      }
    } else if (dirent.isFile()) {
      try {
        size = (await fsp.stat(full)).size
      } catch {
        size = 0
      }
    }
    entries.push({ name: dirent.name, path: full, dir: dirEntry, size })
  }
  entries.sort((a, b) => {
    if (a.dir !== b.dir) return a.dir ? -1 : 1
    return a.name.localeCompare(b.name, 'zh-Hans-CN')
  })
  return entries
}

async function readFile(file) {
  const stat = await fsp.stat(file)
  if (stat.isDirectory()) throw new Error('is a directory')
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
  }
}

async function walkFiles(root, out, depth) {
  if (depth > 8 || out.length >= MAX_SCAN_FILES) return
  let dirents
  try {
    dirents = await fsp.readdir(root, { withFileTypes: true })
  } catch {
    return
  }
  for (const dirent of dirents) {
    if (out.length >= MAX_SCAN_FILES) return
    if (dirent.name.startsWith('.') || SKIP_DIRS.has(dirent.name)) continue
    const full = nodePath.join(root, dirent.name)
    if (dirent.isDirectory()) {
      await walkFiles(full, out, depth + 1)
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

async function searchIn(root, query, limit) {
  const needle = query.toLowerCase()
  const files = []
  await walkFiles(root, files, 0)
  const results = []
  for (const file of files) {
    if (results.length >= limit) break
    let text
    try {
      text = await fsp.readFile(file, 'utf8')
    } catch {
      continue
    }
    if (text.includes('\u0000')) continue
    const lines = text.split('\n')
    for (let i = 0; i < lines.length; i += 1) {
      if (!lines[i].toLowerCase().includes(needle)) continue
      results.push({ path: file, line: i + 1, text: lines[i].slice(0, 400) })
      if (results.length >= limit) break
    }
  }
  return { results, scanned: files.length }
}

async function handle(ctx, req, res) {
  if (fenced(req)) {
    send(res, 403, { ok: false, error: 'cross-site request rejected' })
    return
  }

  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  const op = url.pathname.replace(/^\/dsh-ide\/fs\/?/, '') || 'ping'
  const params = url.searchParams

  try {
    if (op === 'log') {
      const payload = await readBody(req).catch(() => ({}))
      const line = JSON.stringify({ at: new Date().toISOString(), ...payload })
      try {
        await fsp.appendFile(LOG_PATH, line + '\n', 'utf8')
      } catch {
        // logging is best effort
      }
      send(res, 200, { ok: true })
      return
    }

    if (op === 'logs') {
      let text = ''
      try {
        text = await fsp.readFile(LOG_PATH, 'utf8')
      } catch {
        text = ''
      }
      const lines = text.split('\n').filter(Boolean).slice(-100)
      send(res, 200, { ok: true, path: LOG_PATH, lines })
      return
    }

    if (op === 'ping') {
      send(res, 200, { ok: true, version: await readVersion() })
      return
    }

    if (op === 'debug') {
      const registry = ctx.get('clientModules')
      let graph = null
      let error = null
      try {
        const raw = registry?.graph?.()
        graph = raw
          ? {
              keys: Object.keys(raw),
              rev: raw.rev,
              batches: raw.batches,
              mine: (raw.entries ?? []).filter((item) => String(item.id ?? '').includes('dsh-ide')),
            }
          : null
      } catch (thrown) {
        error = String(thrown && thrown.message ? thrown.message : thrown)
      }
      send(res, 200, { ok: true, hasRegistry: Boolean(registry), graph, error })
      return
    }

    if (op === 'session') {
      const sessionId = params.get('sessionId') ?? ''
      const sessions = ctx.get('sessions')
      const session = sessionId && sessions ? sessions.get(sessionId) : undefined
      const cwd = session?.header?.cwd ?? process.cwd()
      send(res, 200, { ok: true, cwd, sessionId })
      return
    }

    if (op === 'tree') {
      const root = params.get('root') ? abs(params.get('root')) : null
      const dir = abs(params.get('path') ?? root ?? process.cwd())
      if (root && !inside(root, dir)) {
        send(res, 403, { ok: false, error: 'outside workspace' })
        return
      }
      const entries = await listDir(dir, { hidden: params.get('hidden') === '1' })
      send(res, 200, { ok: true, path: dir, entries })
      return
    }

    if (op === 'blob') {
      const root = params.get('root') ? abs(params.get('root')) : null
      const blob = abs(params.get('path') ?? '')
      if (root && !inside(root, blob)) {
        send(res, 403, { ok: false, error: 'outside workspace' })
        return
      }
      const stats = await fsp.stat(blob).catch(() => null)
      if (!stats || !stats.isFile()) {
        send(res, 404, { ok: false, error: 'not found' })
        return
      }
      if (stats.size > MAX_BLOB_BYTES) {
        send(res, 400, { ok: false, error: 'image too large' })
        return
      }
      const bytes = await fsp.readFile(blob)
      send(res, 200, {
        ok: true,
        mime: MIME_BY_EXT[nodePath.extname(blob).toLowerCase()] || 'application/octet-stream',
        base64: bytes.toString('base64'),
        size: bytes.length,
      })
      return
    }

    if (op === 'file') {
      const root = params.get('root') ? abs(params.get('root')) : null
      const file = abs(params.get('path') ?? '')
      if (root && !inside(root, file)) {
        send(res, 403, { ok: false, error: 'outside workspace' })
        return
      }
      send(res, 200, { ok: true, ...(await readFile(file)) })
      return
    }

    if (op === 'write') {
      if (req.method !== 'POST') {
        send(res, 405, { ok: false, error: 'POST required' })
        return
      }
      const body = await readBody(req)
      const root = body.root ? abs(body.root) : null
      const file = abs(body.path ?? '')
      if (root && !inside(root, file)) {
        send(res, 403, { ok: false, error: 'outside workspace' })
        return
      }
      if (typeof body.text !== 'string') {
        send(res, 400, { ok: false, error: 'text required' })
        return
      }
      let current = null
      try {
        current = await fsp.stat(file)
      } catch {
        current = null
      }
      if (body.version && current && versionOf(current) !== body.version) {
        send(res, 409, { ok: false, error: 'file changed on disk', version: versionOf(current) })
        return
      }
      await fsp.writeFile(file, body.text, 'utf8')
      const stat = await fsp.stat(file)
      send(res, 200, { ok: true, path: file, version: versionOf(stat) })
      return
    }

    if (op === 'search') {
      const root = abs(params.get('root') ?? process.cwd())
      const query = params.get('q') ?? ''
      if (query.length < 2) {
        send(res, 200, { ok: true, results: [], scanned: 0 })
        return
      }
      const limit = Math.min(Number(params.get('limit') ?? 80) || 80, 200)
      send(res, 200, { ok: true, root, ...(await searchIn(root, query, limit)) })
      return
    }

    if (op === 'rev') {
      send(res, 200, { ok: true, rev: currentClientRev(ctx) })
      return
    }

    send(res, 404, { ok: false, error: `unknown op ${op}` })
  } catch (error) {
    send(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) })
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
      ctx.logger?.warn?.(`dsh-ide: route registration failed: ${error instanceof Error ? error.message : String(error)}`)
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
