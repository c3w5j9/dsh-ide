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
  useLayoutEffect: () => {}, useSyncExternalStore: (s) => s(),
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
