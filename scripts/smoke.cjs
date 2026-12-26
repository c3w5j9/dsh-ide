// Smoke test: loads the client bundle the way the renderer does and runs its
// apply() against a Cordis-like strict context (undeclared property access
// throws, exactly like the real ctx proxy), then asserts the three slots are
// claimed. Run with `npm test`; it needs no browser and no DSH instance.
const fs = require('node:fs')
const path = require('node:path')

const file = path.join(__dirname, '..', 'client.js')
const code = fs.readFileSync(file, 'utf8')

let captured = null
const listeners = []
globalThis.window = {
  __ModuleLoader__: { load(spec) { captured = spec } },
  addEventListener(type, fn) { listeners.push([type, fn]) },
  removeEventListener() {},
  setInterval: () => 1,
  clearInterval: () => {},
  location: { reload() { console.log('!! location.reload() would fire') } },
}
const fakeEl = () => ({
  set id(v) {}, get id() { return '' }, set textContent(v) {}, appendChild() {},
  style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, remove() {},
  getBoundingClientRect: () => ({ width: 0, height: 0, x: 0, y: 0 }),
  classList: { add() {}, remove() {} },
})
globalThis.document = {
  documentElement: { style: { setProperty() {} } },
  querySelector: () => null,
  querySelectorAll: () => [],
  getElementById: () => null,
  createElement: fakeEl,
  head: { appendChild() {} },
  body: { appendChild() {} },
}
globalThis.getComputedStyle = () => ({ display: 'block' })
globalThis.performance = { getEntriesByType: () => [{ name: 'plugins/??@local/dsh-ide/client.js&rev=deadbeef' }] }
globalThis.fetch = async () => ({ ok: true, json: async () => ({ ok: true, rev: 'deadbeef' }) })

eval(code)
if (!captured) throw new Error('module loader was not called')
console.log('module id      =', captured.id)

const React = {
  createElement: (...a) => ({ a }),
  useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
  useEffect: () => {}, useRef: (v) => ({ current: v }),
  useReducer: (r, s) => [s, () => {}], useMemo: (f) => f(), useCallback: (f) => f(),
  Fragment: 'Fragment', Component: class { constructor(p){this.props=p;this.state={}} setState(){} }, createContext: (v) => ({ v, Provider: 'Provider' }), useContext: (c) => c.v,
  useLayoutEffect: () => {}, useSyncExternalStore: (subscribe, getSnapshot) => getSnapshot(), memo: (component) => component,
}
const requireFn = (name) => {
  if (name === 'react') return React
  if (name === '@deepseek-ai/dsh-client-store') {
    return { createStore: (initial) => ({ get: () => initial, set() {}, subscribe: () => () => {} }) }
  }
  if (name === '@deepseek-ai/dsh-client-ui-slots') return { useStore: () => ({}) }
  throw new Error('unknown module ' + name)
}

let mod
try { mod = captured.factory(requireFn) } catch (e) { console.log('FACTORY THREW:', e.message); process.exit(1) }
console.log('exports keys   =', Object.keys(mod))
const declared = new Set(mod.inject || [])
console.log('inject         =', [...declared])

const regs = []
const slotDefs = []
const services = {
  slots: {
    inject(name, f) { regs.push(name); f(); return () => {} },
    register(def) { slotDefs.push(def); return { def, off: () => {} } },
    registerFactory() {},
  },
  styles: { insert: () => () => {} },
  clientModules: { graph: () => ({ entries: [{ id: '@local/dsh-ide', rev: 'deadbeef' }] }) },
  logger: { warn() {}, info() {} },
}
const base = {
  get: (name) => services[name],
  effect(f) { const d = f(); return typeof d === 'function' ? d : () => {} },
  inject(names, f) { f(proxy) },
  on() {}, emit() {},
  logger: services.logger,
}
const proxy = new Proxy(base, {
  get(target, prop, receiver) {
    if (typeof prop === 'symbol' || prop in target) return Reflect.get(target, prop, receiver)
    if (declared.has(prop)) return services[prop]
    throw new Error(`cannot get property "${String(prop)}" without inject`)
  },
})

try {
  mod.apply(proxy)
  console.log('apply OK; registered seats =', JSON.stringify(regs))
  const expected = ['shell.overlay', 'shell.overlay', 'conversation.session.header.utilities', 'contextMenu.content']
  if (JSON.stringify(regs) !== JSON.stringify(expected)) {
    console.log('SEAT MISMATCH, expected', JSON.stringify(expected))
    process.exit(1)
  }
  const toggleDef = slotDefs.find((def) => def.id === 'dsh-ide-toggle')
  const firstShippedUtilityOrder = -10 // conversation.session.header.utilities: session-panel
  console.log('header toggle  =', toggleDef ? `order ${toggleDef.order}` : 'missing')
  if (!toggleDef || !(toggleDef.name === 'conversation.session.header.utilities' && toggleDef.order < firstShippedUtilityOrder)) {
    console.log('HEADER ORDER FAILED: IDE must precede the shipped session-panel toggle')
    process.exit(1)
  }
} catch (e) {
  console.log('APPLY THREW:', e.message)
  console.log(e.stack.split('\n').slice(0, 5).join('\n'))
  process.exit(1)
}

// --- language resolution -------------------------------------------------
// Regression guard for the snapshot bug: this bundle loads in the boot
// bootstrap batch, before the locale plugin stamps <html lang> from the saved
// preference, so it has to resolve the language on use and trust the locale
// service over the (still static, still "en") document attribute. The resolver
// is lifted out of the built bundle and driven through a fake world, because the
// bug is invisible in the shape of the code - only in the order it reads.
const resolverStart = code.indexOf('let langCache = {')
const resolverEnd = code.indexOf('function t(key, vars)')
if (resolverStart < 0 || resolverEnd < resolverStart) {
  console.log('I18N: language resolver not found')
  process.exit(1)
}
const resolverBody = code.slice(resolverStart, resolverEnd)
const langIn = ({ localeActive, htmlLang }) => {
  const ctx = {
    get: (name) =>
      name === 'locale' && localeActive !== undefined ? { getSnapshot: () => ({ active: localeActive, revision: 1 }) } : undefined,
  }
  const doc = { documentElement: { lang: htmlLang } }
  return new Function('clientCtx', 'document', 'navigator', resolverBody + '\nreturn activeLang()')(
    ctx,
    doc,
    { language: 'zh-CN' },
  )
}
const langCases = [
  // The real regression: app locale zh, <html lang> still the static "en".
  { in: { localeActive: 'zh', htmlLang: 'en' }, want: 'zh', why: 'locale service wins over the static document language' },
  { in: { localeActive: 'en', htmlLang: 'zh-CN' }, want: 'en', why: 'a switch to English is followed too' },
  { in: { localeActive: undefined, htmlLang: 'en' }, want: 'en', why: 'no locale service yet: document still decides' },
  { in: { localeActive: undefined, htmlLang: 'zh-CN' }, want: 'zh', why: 'no locale service, Chinese document' },
]
const langWrong = langCases.filter((row) => langIn(row.in) !== row.want)
console.log('lang cases     =', langCases.length, langWrong.length ? 'FAILED' : 'ok')
if (langWrong.length) {
  for (const row of langWrong) console.log(`  ${JSON.stringify(row.in)} -> ${langIn(row.in)} (want ${row.want}: ${row.why})`)
  process.exit(1)
}

// --- terminal wiring -----------------------------------------------------
// The drawer owns a pty through four small calls plus one event stream; the names
// have to match the Host half or the drawer silently shows an empty screen.
const terminalWiring = [
  ['opens a pty in the workspace folder', /'pty-open', \{ cwd/.test(code)],
  ['sends input', /postTo\('pty-input'/.test(code) || /send\('pty-input'/.test(code)],
  ['sends resizes', /send\('pty-resize'/.test(code)],
  ['closes the pty', /postTo\('pty-close'/.test(code)],
  ['reads output after an offset with a bounded long-poll', /get\('pty-read', \{ id, offset, wait \}\)/.test(code)],
]
const wiringWrong = terminalWiring.filter((row) => !row[1])
console.log('term wiring    =', terminalWiring.length, wiringWrong.length ? 'FAILED' : 'ok')
if (wiringWrong.length) {
  for (const row of wiringWrong) console.log('  missing: ' + row[0])
  process.exit(1)
}

// --- stylesheet structure ------------------------------------------------
// Two sheets ship from two files: the editor's (`CSS`, section 28) and the
// terminal drawer's (`TERM_CSS`, section 27a). They are checked by parsing, not by
// grepping: a whole block of rules once landed inside `.dide-banner-btn{ … }` and
// every selector still existed as text while the browser discarded the rules as one
// invalid declaration. Selector-presence greps pass on that. A brace walk does not.
function sheetOf(name) {
  const head = 'const ' + name + ' = `\n'
  const at = code.indexOf(head)
  if (at < 0) return null
  const start = at + head.length
  const end = code.indexOf('\n`\n', start)
  return end < 0 ? null : code.slice(start, end)
}

// Walks the sheet the way a CSS parser does: strings and comments are opaque, and a
// `{` seen while a declaration list is open means a rule got nested into a rule.
// Group at-rules (@supports / @media / ...) and @keyframes are the deliberate
// exceptions: they own nested rule blocks, so track what kind of block each
// brace opened instead of treating every depth > 0 brace as an error.
const GROUP_AT_RULE = /^@(?:supports|media|layer|container|scope|document)\b/i
const KEYFRAMES_AT_RULE = /^@(?:-webkit-)?keyframes\b/i
function scanSheet(label, text) {
  const problems = []
  const rules = []
  const stack = []
  let buffer = ''
  let quote = null
  let comment = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    const next = text[i + 1]
    if (comment) {
      if (ch === '*' && next === '/') {
        comment = false
        i += 1
      }
      continue
    }
    if (quote) {
      if (ch === quote) quote = null
      continue
    }
    if (ch === '/' && next === '*') {
      comment = true
      i += 1
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '{') {
      const prelude = buffer.trim().replace(/\s+/g, ' ')
      const parent = stack[stack.length - 1]
      if (!parent) {
        rules.push(prelude)
        stack.push(KEYFRAMES_AT_RULE.test(prelude) ? 'keyframes' : GROUP_AT_RULE.test(prelude) ? 'group' : 'rule')
      } else if (parent === 'group') {
        rules.push(prelude)
        if (prelude.startsWith('@')) stack.push(KEYFRAMES_AT_RULE.test(prelude) ? 'keyframes' : GROUP_AT_RULE.test(prelude) ? 'group' : 'rule')
        else stack.push('rule')
      } else if (parent === 'keyframes') {
        stack.push('keyframe')
      } else {
        problems.push(`${label}: a block opens inside the declaration list of "${buffer.trim().split(/[;\n]/).pop().trim()}"`)
        stack.push('rule')
      }
      buffer = ''
      continue
    }
    if (ch === '}') {
      if (!stack.length) {
        problems.push(`${label}: unmatched "}"`)
      } else stack.pop()
      buffer = ''
      continue
    }
    buffer += ch
  }
  if (stack.length !== 0) problems.push(`${label}: ${stack.length} unclosed block(s)`)
  return { rules, problems }
}

const sheets = [
  { label: '28-css', text: sheetOf('CSS'), must: [] },
  {
    label: '27a-term-css',
    text: sheetOf('TERM_CSS'),
    // Every rule the drawer's DOM relies on: header layout, the scrollable body it
    // measures, and one host per live shell.
    must: [
      '.dide-term',
      '.dide-term-grip',
      '.dide-term-head',
      '.dide-term-title',
      '.dide-term-tabs',
      '.dide-term-tab',
      '.dide-term-tab-label',
      '.dide-term-tab-close',
      '.dide-term-note',
      '.dide-term-diag',
      '.dide-term-spacer',
      '.dide-term-btn',
      '.dide-term-body',
      '.dide-term-host',
    ],
  },
]
// Names the editor and the previews need to render at all; the terminal rebuild once
// deleted them because a cleanup anchor matched too much.
const editorMust = [
  '.dide-code',
  '.dide-textarea',
  '.dide-gutter',
  '.dide-minimap',
  '.dide-vscroll',
  '.dide-editor-body',
  '.dide-view-layer',
  '.dide-pdf-layer',
  '.dide-image-wrap',
  '.dide-pdf',
  '.dide-html',
  '.dide-docx',
  '.dide-welcome',
]
const cssProblems = []
for (const sheet of sheets) {
  if (!sheet.text) {
    cssProblems.push(`${sheet.label}: stylesheet not found in the bundle`)
    continue
  }
  const { rules, problems } = scanSheet(sheet.label, sheet.text)
  cssProblems.push(...problems)
  for (const selector of sheet.must) {
    if (!rules.some((rule) => rule.split(/[,\s>+~]/).includes(selector) || rule.startsWith(selector + '{') || rule.startsWith(selector + ' '))) {
      cssProblems.push(`${sheet.label}: no top-level rule for ${selector}`)
    }
  }
  if (sheet.label === '28-css') {
    for (const selector of editorMust) {
      if (!rules.some((rule) => rule.split(/[,\s>+~:]/).includes(selector))) cssProblems.push(`${sheet.label}: missing ${selector}`)
    }
    // Decoupling guard: the terminal drawer's rules live in their own sheet only.
    if (sheet.text.includes('dide-term')) cssProblems.push(`${sheet.label}: terminal rules leaked back into the editor sheet`)
  } else {
    const foreign = rules.filter((rule) => !rule.startsWith('.dide-term'))
    if (foreign.length) cssProblems.push(`${sheet.label}: unrelated rules in the terminal sheet: ${foreign.slice(0, 3).join(' | ')}`)
    if (/dide-(code|textarea|gutter|welcome|tree|minimap)/.test(sheet.text)) {
      cssProblems.push(`${sheet.label}: editor rules leaked into the terminal sheet`)
    }
  }
}
console.log('css structure  =', sheets.length, 'sheets', cssProblems.length ? 'FAILED' : 'ok')
if (cssProblems.length) {
  for (const problem of cssProblems.slice(0, 12)) console.log('  ' + problem)
  process.exit(1)
}

// --- interaction smoothness guards --------------------------------------
// These are cheap structural guards for the paths that made IDE mode stutter:
// offscreen line painting, whole-shell re-renders on resize, minimap rows that
// cannot be seen, and rebuilding the full document on every single-line edit.
const mainCss = sheets[0].text || ''
const perfGuards = [
  ['editor rows use a buffered visible window', /\.dide-hl-move\{/.test(mainCss) && /EDITOR_WINDOW_OVERSCAN/.test(code) && /totalWindowLines/.test(code)],
  ['highlight overlay is not a second scroller', /\.dide-code > \.dide-hl\{[^}]*overflow:hidden/.test(mainCss)],
  ['stores support primitive selectors', /function useStore\(store, select\)/.test(code)],
  ['heavy panes are memoised', /React\.memo\(EditorPane\)/.test(code) && /React\.memo\(FilePane\)/.test(code) && /React\.memo\(ChatPane\)/.test(code)],
  ['minimap only paints visible rows', /function minimapPaintRows/.test(code) && /minimapPaintRows\(all\.length, height, ROW\)/.test(code)],
  ['single-line edits reuse document tables', /function setEditHint/.test(code) && /editHints\.get\(path\)/.test(code)],
]
const perfWrong = perfGuards.filter((row) => !row[1])
console.log('perf guards    =', perfGuards.length, perfWrong.length ? 'FAILED' : 'ok')
if (perfWrong.length) {
  for (const row of perfWrong) console.log('  missing: ' + row[0])
  process.exit(1)
}
// --- i18n table sanity ---------------------------------------------------
// Every t('key') the bundle calls has to exist in both languages, and the two
// tables have to stay key-aligned, otherwise a missing entry renders as a raw
// key in the UI.
const dictStart = code.indexOf('const STRINGS = {')
// The table ends where language resolution starts. That anchor moved when the
// snapshot `const LANG` became the lazy `activeLang` cache: the bundle evaluates
// in the boot bootstrap batch, before the locale plugin stamps <html lang>.
const dictEnd = code.indexOf('let langCache = {')
if (dictStart < 0 || dictEnd < dictStart) {
  console.log('I18N: STRINGS table not found')
  process.exit(1)
}
const dict = code.slice(dictStart, dictEnd)
const enAt = dict.indexOf('      en: {')
const zhPart = dict.slice(0, enAt)
const enPart = dict.slice(enAt)
const keysOf = (part) => new Set([...part.matchAll(/'([a-zA-Z][\w.]*)':/g)].map((match) => match[1]))
const zhKeys = keysOf(zhPart)
const enKeys = keysOf(enPart)
const used = new Set([...code.matchAll(/[^a-zA-Z]t\('([a-zA-Z][\w.]*)'/g)].map((match) => match[1]))

const missing = [...used].filter((key) => !zhKeys.has(key))
const unmatched = [...zhKeys].filter((key) => !enKeys.has(key))
// Keys selected at runtime by t(prefixKey) cannot be found by a static scan.
const dynamicKeys = new Set(['msg.switchedFolder', 'msg.createdWorkspace', 'msg.switchedWorkspace'])
const unused = [...zhKeys].filter((key) => !used.has(key) && !dynamicKeys.has(key))
console.log('i18n keys      =', zhKeys.size, 'used =', used.size)
if (missing.length) {
  console.log('I18N MISSING in zh:', missing.join(', '))
  process.exit(1)
}
if (unmatched.length) {
  console.log('I18N zh/en mismatch:', unmatched.join(', '))
  process.exit(1)
}
console.log('i18n OK; unused keys =', unused.length ? unused.join(', ') : 'none')

// --- package runtime manifest -------------------------------------------
// A packed install only ships what `files` names. The terminal worker assets,
// the generated language worker, the Host search/office workers and the Host
// entry itself all have to survive packaging; omitting vendor/xterm once made
// the terminal open with three 404s while every source-level test stayed green.
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'))
const packageRequired = [
  'index.js',
  'search-worker.js',
  'office-worker.js',
  'language-worker.js',
  'client.js',
  'vendor/xterm/**',
  'cordis.patch.yml',
  'locale/*.json',
]
const packageMissing = packageRequired.filter((entry) => !Array.isArray(pkg.files) || !pkg.files.includes(entry))
console.log('package files  =', packageRequired.length - packageMissing.length, '/', packageRequired.length, packageMissing.length ? 'FAILED' : 'ok')
if (packageMissing.length) {
  console.log('  package.json files is missing: ' + packageMissing.join(', '))
  process.exit(1)
}
