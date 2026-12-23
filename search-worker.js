// Host-side search worker. It owns content reading, decoding and matching for
// both plain and regex searches, so a pathological pattern or a slow scan can
// be terminated by the HTTP layer without ever freezing the main event loop.
// The text decoder is shared with the Host editor reader, keeping GBK/UTF-16
// fallback behaviour identical for regex and plain-content searches.
import { promises as fsp } from 'node:fs'
import * as nodePath from 'node:path'
import { parentPort, workerData } from 'node:worker_threads'

export const MAX_MATCH_LINE = 4096

// Chinese exports (Alipay / WeChat / bank statements) are still mostly GBK, and a
// UTF-8 decode of those bytes produces replacement characters instead of text.
// Decode strictly, fall back once, and report which encoding won: the renderer
// needs it to explain why such a file is read-only.
const UTF8_STRICT = new TextDecoder('utf-8', { fatal: true })
const GBK_STRICT = new TextDecoder('gb18030', { fatal: true })

// A read cut at MAX_READ_BYTES can end in the middle of a multi-byte character,
// which makes a strict decode fail on a file that is perfectly valid UTF-8. One
// to three bytes off the tail is the fix; a GBK file fails earlier than that.
function decodeStrict(decoder, buffer, maxTrim) {
  for (let trim = 0; trim <= maxTrim; trim += 1) {
    const slice = trim ? buffer.subarray(0, buffer.length - trim) : buffer
    try {
      return decoder.decode(slice)
    } catch {
      /* try a shorter tail */
    }
  }
  return null
}

export function decodeText(buffer, options) {
  const tailTrim = options && options.truncated ? 3 : 0
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return { text: buffer.toString('utf8', 3), encoding: 'utf-8', binary: false }
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return { text: buffer.toString('utf16le', 2), encoding: 'utf-16le', binary: false }
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    const swapped = Buffer.from(buffer.subarray(2))
    // swap16() throws on an odd byte count; a truncated file should not 500.
    if (swapped.length % 2 === 0) swapped.swap16()
    return { text: swapped.toString('utf16le'), encoding: 'utf-16be', binary: false }
  }
  // A NUL in the head usually means binary - except a BOM-less UTF-16LE file,
  // whose NULs sit in every second byte.
  if (buffer.subarray(0, 4096).includes(0)) {
    const probe = buffer.subarray(0, Math.min(buffer.length, 8192))
    let odd = 0
    let even = 0
    for (let index = 0; index < probe.length; index += 1) {
      if (probe[index] !== 0) continue
      if (index % 2) odd += 1
      else even += 1
    }
    if (odd > probe.length / 4 && even < probe.length / 20) {
      return { text: buffer.toString('utf16le'), encoding: 'utf-16le', binary: false }
    }
    return { text: '', encoding: '', binary: true }
  }
  const utf8 = decodeStrict(UTF8_STRICT, buffer, tailTrim)
  if (utf8 !== null) return { text: utf8, encoding: 'utf-8', binary: false }
  const gbk = decodeStrict(GBK_STRICT, buffer, tailTrim ? 1 : 0)
  if (gbk !== null) return { text: gbk, encoding: 'gb18030', binary: false }
  // Neither UTF-8 nor GBK: treat it as opaque rather than showing garbage.
  return { text: '', encoding: '', binary: true }
}

// Both matchers receive one line's probe (bounded by MAX_MATCH_LINE): a plain
// `includes` keeps the old case-folding rule, a regex keeps the old `i` flag.
function makeMatcher(query, caseSensitive, regex) {
  if (regex) {
    const pattern = new RegExp(query, caseSensitive ? '' : 'i')
    return (text) => pattern.test(text)
  }
  if (caseSensitive) return (text) => text.includes(query)
  const needle = String(query).toLowerCase()
  return (text) => text.toLowerCase().includes(needle)
}

async function runSearchWorker(data) {
  const { mode, root, files, names, query, limit, caseSensitive } = data
  // `regex` defaults to true for callers that predate plain-mode support.
  const matcher = makeMatcher(query, Boolean(caseSensitive), data.regex !== false)
  const pending = []
  let sent = 0

  const flush = () => {
    if (!pending.length) return
    parentPort.postMessage({ type: 'hits', hits: pending.splice(0) })
  }
  const push = (hit) => {
    pending.push(hit)
    sent += 1
    if (pending.length >= 16 || sent >= limit) flush()
  }

  if (mode === 'names') {
    const list = Array.isArray(names) ? names : []
    for (const relative of list) {
      if (sent >= limit) break
      if (matcher(relative)) push({ path: root ? nodePath.join(root, relative) : relative, line: 0, text: relative })
    }
    flush()
  } else {
    const list = Array.isArray(files) ? files : []
    for (const file of list) {
      if (sent >= limit) break
      let decoded
      try {
        // Same decoder as the editor, so a GBK/UTF-16 export is searchable by its real text.
        decoded = decodeText(await fsp.readFile(file))
      } catch {
        continue
      }
      if (decoded.binary) continue
      const content = decoded.text
      const lines = content.split('\n')
      for (let index = 0; index < lines.length; index += 1) {
        if (sent >= limit) break
        const line = lines[index]
        const probe = line.length > MAX_MATCH_LINE ? line.slice(0, MAX_MATCH_LINE) : line
        if (!matcher(probe)) continue
        push({ path: file, line: index + 1, text: line.slice(0, 400) })
      }
    }
    flush()
  }
  parentPort.postMessage({ type: 'done' })
}

if (parentPort) {
  runSearchWorker(workerData).catch((error) => {
    parentPort.postMessage({ type: 'error', error: error instanceof Error ? error.message : String(error) })
  })
}
