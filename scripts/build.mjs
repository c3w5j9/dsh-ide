// Build the client bundle from src/ sections.
//
//   node scripts/build.mjs           write client.js
//   node scripts/build.mjs --check   verify client.js is up to date
//
// There is no module system here: the plugin ships one file that DSH serves
// directly, so the sections are concatenated into a single factory scope. What
// the build does add is a dependency check - every symbol a section uses from an
// earlier section is recorded in its `// @needs` header and verified here, so a
// section cannot quietly start depending on something declared 20 files later.
import fs from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..')
const srcDir = path.join(root, 'src')
const outFile = path.join(root, 'client.js')
const manifestPath = path.join(srcDir, 'manifest.json')

const HEADER = [
  '// GENERATED FILE - edit src/*.js, then run `npm run build`.',
  '// One section per file; the build concatenates them into this single factory',
  '// scope and verifies the declared dependencies between sections.',
].join('\n')

// Declarations at factory scope only: anything nested deeper is a local name and
// must not show up in the dependency table. Two classes matter here:
//   - function declarations are hoisted across the whole factory scope, so their
//     position relative to a call site is irrelevant;
//   - const/let/class are not, and a section that reads one declared later would
//     throw at load time. Those are the dependencies worth recording.
const DECLARATION_FN = /^ {0,4}(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/
const DECLARATION_BIND = /^ {0,4}(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=|^ {0,4}class\s+([A-Za-z_$][\w$]*)/
// `(?<![.\w$])` keeps method calls (`store.get`) and property names out, and the
// lookahead drops `{ key: … }` style keys.
const IDENTIFIER = /(?<![.\w$])[A-Za-z_$][\w$]*/g

// Quoted literals carry prose, not code; template bodies keep their `${…}`
// because those really are expressions.
function stripLiterals(line) {
  return line.replace(/'(?:[^'\\]|\\.)*'/g, "''").replace(/"(?:[^"\\]|\\.)*"/g, '""')
}

function isComment(line) {
  const trimmed = line.trimStart()
  return trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')
}

// Factory-scope statements are indented exactly four spaces. Anything deeper is
// inside a function body, where reading a later const is harmless: the body runs
// after the whole bundle has been evaluated.
function isTopLevel(line) {
  return /^ {4}\S/.test(line)
}

function readSection(row) {
  const file = path.join(srcDir, row.name + '.js')
  const raw = fs.readFileSync(file, 'utf8')
  const lines = raw.split('\n')
  const needs = []
  const body = []
  for (const line of lines) {
    if (line.startsWith('// @section ')) continue
    if (line.startsWith('// @needs')) {
      for (const part of line.replace('// @needs', '').split(',')) {
        const name = part.trim()
        if (name) needs.push(name)
      }
      continue
    }
    body.push(line)
  }
  return { ...row, needs, body }
}

function declaredBy(lines) {
  const fns = new Set()
  const binds = new Set()
  for (const line of lines) {
    const fn = DECLARATION_FN.exec(line)
    if (fn) fns.add(fn[1])
    const bind = DECLARATION_BIND.exec(line)
    if (bind) binds.add(bind[1] || bind[2])
  }
  return { fns, binds }
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
const sections = manifest.map(readSection)

// Pass 1: what does each section declare, and what does it reference?
const declared = new Map()
const referenced = new Map()
const topLevel = new Map()
for (const section of sections) {
  const own = declaredBy(section.body)
  declared.set(section.name, own)
  const names = new Set()
  const top = new Set()
  for (const line of section.body) {
    if (isComment(line)) continue
    const code = stripLiterals(line)
    for (const match of code.matchAll(IDENTIFIER)) {
      names.add(match[0])
      if (isTopLevel(line)) top.add(match[0])
    }
  }
  referenced.set(section.name, names)
  topLevel.set(section.name, top)
}

const allBindings = new Set()
for (const own of declared.values()) for (const name of own.binds) allBindings.add(name)

// Pass 2: a binding must already exist by the time a section reads it.
const problems = []
const inferred = new Map()
const seen = new Set()
for (const section of sections) {
  const own = declared.get(section.name)
  const top = topLevel.get(section.name)
  const used = new Set()
  for (const name of referenced.get(section.name)) {
    if (!allBindings.has(name)) continue
    if (own.binds.has(name)) continue
    used.add(name)
    if (top.has(name) && !seen.has(name)) {
      problems.push(`${section.name} reads "${name}" at factory scope before any section declares it`)
    }
  }
  for (const name of own.binds) seen.add(name)
  inferred.set(section.name, used)
}

if (process.argv.includes('--write-needs')) {
  for (const section of sections) {
    const used = [...inferred.get(section.name)].sort()
    const file = path.join(srcDir, section.name + '.js')
    const raw = fs.readFileSync(file, 'utf8')
    const lines = raw.split('\n')
    const next = []
    for (const line of lines) {
      if (line.startsWith('// @needs')) continue
      next.push(line)
      if (line.startsWith('// @section ')) next.push('// @needs ' + used.join(', '))
    }
    fs.writeFileSync(file, next.join('\n'), 'utf8')
    console.log('needs ' + section.name.padEnd(16) + (used.length ? used.join(' ') : '(none)'))
  }
  // The headers in memory are stale now; a second run does the verification.
  console.log('')
  process.exit(0)
}

for (const section of sections) {
  const used = inferred.get(section.name)
  const declaredNeeds = new Set(section.needs)
  for (const name of used) {
    if (!declaredNeeds.has(name)) problems.push(`${section.name} is missing "@needs ${name}"`)
  }
  for (const name of declaredNeeds) {
    if (!used.has(name)) problems.push(`${section.name} declares "@needs ${name}" but never uses it`)
  }
}

if (problems.length) {
  console.error('dependency check failed:')
  for (const problem of problems) console.error('  - ' + problem)
  process.exit(1)
}

const bundle = HEADER + '\n' + sections.map((section) => section.body.join('\n')).join('\n')

if (process.argv.includes('--check')) {
  const current = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : ''
  if (current !== bundle) {
    console.error('client.js is stale; run `node scripts/build.mjs`')
    process.exit(1)
  }
  console.log('client.js is up to date')
  process.exit(0)
}

fs.writeFileSync(outFile, bundle, 'utf8')
const bytes = Buffer.byteLength(bundle)
console.log(`built client.js from ${sections.length} sections (${bytes} bytes)`)
