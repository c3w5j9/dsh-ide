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
  useLayoutEffect: () => {}, useSyncExternalStore: (s) => s(), memo: (component) => component,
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
const services = {
  slots: {
    inject(name, f) { regs.push(name); f(); return () => {} },
    register(def) { return { def, off: () => {} } },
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
  ['reads output after an offset', /get\('pty-read', \{ id, offset \}\)/.test(code)],
]
const wiringWrong = terminalWiring.filter((row) => !row[1])
console.log('term wiring    =', terminalWiring.length, wiringWrong.length ? 'FAILED' : 'ok')
if (wiringWrong.length) {
  for (const row of wiringWrong) console.log('  missing: ' + row[0])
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
