// Behavioural tests for the pure helpers and the draft-storage layer added with
// unsaved-change protection, find/replace, go-to-line and terminal links.
// No browser is needed: the built bundle is sliced at explicit testable markers.
const fs = require('node:fs')
const path = require('node:path')

const code = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8')
let passed = 0
const failures = []

function check(name, condition, detail) {
  if (condition) {
    passed += 1
    console.log('  ok   ' + name)
    return
  }
  failures.push(name)
  console.log('  FAIL ' + name + (detail !== undefined ? ' :: ' + detail : ''))
}

function slice(marker) {
  const startToken = '// >>> testable:' + marker
  const endToken = '// <<< testable:' + marker
  const start = code.indexOf(startToken)
  const end = code.indexOf(endToken)
  if (start < 0 || end < start) throw new Error('missing testable section: ' + marker)
  return code.slice(start, end + endToken.length)
}

function load(marker, extras, names) {
  const keys = Object.keys(extras || {})
  const values = keys.map((key) => extras[key])
  const body = slice(marker) + '\nreturn { ' + names.join(', ') + ' }'
  return new Function(...keys, body)(...values)
}

console.log('\n--- find / replace helpers ---')
const find = load('find-replace', {}, ['findMatches', 'replaceLiteralAt', 'replaceAllLiteral'])
{
  const hits = find.findMatches('foo Foo foo', 'foo', false)
  check('case-insensitive find returns three ranges', hits.length === 3 && hits[0].start === 0 && hits[2].start === 8, JSON.stringify(hits))
  check('case-sensitive find returns two ranges', find.findMatches('foo Foo foo', 'foo', true).length === 2)
  const one = find.replaceLiteralAt('foo bar foo', { start: 8, end: 11 }, 'baz')
  check('replace one literal keeps the rest intact', one.text === 'foo bar baz' && one.count === 1 && one.caret === 11, JSON.stringify(one))
  const all = find.replaceAllLiteral('foo Foo foo', 'foo', false, 'x')
  check('replace all is case-insensitive when asked', all.text === 'x x x' && all.count === 3, JSON.stringify(all))
  const cs = find.replaceAllLiteral('foo Foo foo', 'foo', true, 'x')
  check('replace all respects case sensitivity', cs.text === 'x Foo x' && cs.count === 2, JSON.stringify(cs))
  const literal = find.replaceAllLiteral('a.b a.b', 'a.b', true, '$&-$1')
  check('replacement text is literal, not a regex template', literal.text === '$&-$1 $&-$1' && literal.count === 2, literal.text)
  const overlap = find.replaceAllLiteral('aaaa', 'aa', true, 'b')
  check('non-overlapping matches are replaced', overlap.text === 'bb' && overlap.count === 2, JSON.stringify(overlap))
  const none = find.replaceAllLiteral('abc', 'zz', true, 'x')
  check('no match leaves the text untouched', none.text === 'abc' && none.count === 0)
  const many = find.replaceAllLiteral('x'.repeat(4500), 'x', true, 'y')
  check('replace all is not capped at the 2000 find-hit display limit', many.count === 4500 && many.text === 'y'.repeat(4500), String(many.count))
}

console.log('\n--- go-to-line / terminal location helpers ---')
const tools = load('edit-tools', {}, [
  'parseGotoSpec',
  'lineColumnToOffset',
  'parseTerminalLocation',
  'findTerminalLinks',
  'resolveTerminalTarget',
  'terminalLineText',
  'createTerminalLinkProvider',
])
{
  const cases = [
    ['12', { line: 12, col: 1 }],
    [' 12:5 ', { line: 12, col: 5 }],
    [':20:3', { line: 20, col: 3 }],
    ['7,9', { line: 7, col: 9 }],
    ['99:4', { line: 20, col: 4 }, 20],
  ]
  for (const [input, want, cap] of cases) {
    const got = tools.parseGotoSpec(input, cap)
    check('goto parses ' + JSON.stringify(input), JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got))
  }
  for (const bad of ['', 'abc', '0', '12:0', '-1', '12-3']) {
    check('goto rejects ' + JSON.stringify(bad), tools.parseGotoSpec(bad) === null, JSON.stringify(tools.parseGotoSpec(bad)))
  }
  const text = 'alpha\nbeta\ngamma'
  const offsets = [
    [1, 1, 0],
    [1, 6, 5],
    [2, 2, 7],
    [3, 99, text.length],
    [99, 1, text.length],
  ]
  for (const [line, col, want] of offsets) {
    const got = tools.lineColumnToOffset(text, line, col)
    check(`offset for ${line}:${col}`, got === want, `got ${got}, want ${want}`)
  }

  const loc = tools.parseTerminalLocation('src/app.ts:42')
  check('parses relative path:line', loc && loc.path === 'src/app.ts' && loc.line === 42 && loc.col === 1, JSON.stringify(loc))
  const win = tools.parseTerminalLocation('C:\\repo\\src\\a.ts:12:5')
  check('parses Windows path:line:col', win && win.path === 'C:\\repo\\src\\a.ts' && win.line === 12 && win.col === 5, JSON.stringify(win))
  const fwd = tools.parseTerminalLocation('C:/repo/a.ts:12:5')
  check('parses Windows path with forward slashes', fwd && fwd.path === 'C:/repo/a.ts' && fwd.line === 12 && fwd.col === 5)
  const url = tools.parseTerminalLocation('file:///C:/repo/a.ts:3:4')
  check('parses file URL with position', url && url.path === 'file:///C:/repo/a.ts' && url.line === 3 && url.col === 4, JSON.stringify(url))
  check('rejects a clock time', tools.parseTerminalLocation('12:34') === null)
  check('rejects an http URL and port', tools.parseTerminalLocation('https://example.com:8080/x') === null)
  check('rejects plain words', tools.parseTerminalLocation('build:12') === null)

  const stack = '    at fn (C:\\repo\\src\\a.ts:12:5), done'
  const one = tools.findTerminalLinks(stack)
  check('finds a Windows path inside a stack frame', one.length === 1 && one[0].path === 'C:\\repo\\src\\a.ts' && stack.slice(one[0].start, one[0].end) === 'C:\\repo\\src\\a.ts:12:5', JSON.stringify(one))
  const quoted = 'open "C:\\My Folder\\a.ts:7:2" now'
  const q = tools.findTerminalLinks(quoted)
  check('finds a quoted path containing spaces', q.length === 1 && q[0].path === 'C:\\My Folder\\a.ts' && q[0].line === 7 && q[0].col === 2, JSON.stringify(q))
  const two = tools.findTerminalLinks('a.ts:1 then src/b.ts:2:3.')
  check('finds multiple links and trims trailing punctuation', two.length === 2 && two[0].path === 'a.ts' && two[1].path === 'src/b.ts' && two[1].col === 3, JSON.stringify(two))
  check('ignores clocks and schemes', tools.findTerminalLinks('built in 12:34 at https://example.com:8080/x').length === 0)

  const paths = [
    ['src/a.ts', 'C:\\repo', 'C:\\repo\\src\\a.ts'],
    ['./src/../src/a.ts', 'C:\\repo', 'C:\\repo\\src\\a.ts'],
    ['C:/repo/src/a.ts', 'C:\\repo', 'C:\\repo\\src\\a.ts'],
    ['file:///C:/My%20Repo/a.ts', 'C:\\repo', 'C:\\My Repo\\a.ts'],
    ['src/a.ts', '/home/me/proj', '/home/me/proj/src/a.ts'],
    ['../other/a.ts', '/home/me/proj', '/home/me/other/a.ts'],
  ]
  for (const [raw, root, want] of paths) {
    const got = tools.resolveTerminalTarget(raw, root)
    check(`resolves ${raw} against ${root}`, got === want, `got ${got}`)
  }

  const cells = ['错', '', '误', ' ', 's', 'r', 'c', '/', '中', '', 'a', '.', 't', 's', ':', '1', '2', ':', '3']
  const wideLine = {
    length: cells.length,
    getCell(index) {
      return { getChars: () => cells[index] || '' }
    },
  }
  const mapped = tools.terminalLineText(wideLine)
  check('terminal text keeps wide-character cells aligned', mapped.text === '错误 src/中a.ts:12:3' && mapped.columns[mapped.text.indexOf('中')] === 9 && mapped.columns[mapped.text.indexOf('a.ts')] === 11, JSON.stringify(mapped))
  let provided
  const fakeTerm = { buffer: { active: { getLine: (index) => (index === 0 ? wideLine : null) } } }
  const provider = tools.createTerminalLinkProvider(fakeTerm, () => {})
  provider.provideLinks(1, (links) => {
    provided = links
  })
  check('xterm provider emits one correctly-ranged link', Array.isArray(provided) && provided.length === 1 && provided[0].text === 'src/中a.ts:12:3' && provided[0].range.start.x === 5 && provided[0].range.end.x === 19, JSON.stringify(provided))
  let activated = null
  const provider2 = tools.createTerminalLinkProvider(fakeTerm, (hit) => {
    activated = hit
  })
  provider2.provideLinks(1, (links) => {
    if (links && links[0]) links[0].activate()
  })
  check('activating a link yields the parsed location', activated && activated.path === 'src/中a.ts' && activated.line === 12 && activated.col === 3, JSON.stringify(activated))
}

console.log('\n--- draft backup storage ---')
class MemoryStorage {
  constructor() {
    this.map = new Map()
    this.failWrites = false
  }
  get length() {
    return this.map.size
  }
  key(index) {
    return [...this.map.keys()][index] ?? null
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null
  }
  setItem(key, value) {
    if (this.failWrites) throw new Error('QuotaExceededError')
    this.map.set(String(key), String(value))
  }
  removeItem(key) {
    this.map.delete(String(key))
  }
}
const storage = new MemoryStorage()
let pendingTimer = null
const fakeWindow = {
  localStorage: storage,
  setTimeout(fn, ms) {
    pendingTimer = { fn, ms }
    return 7
  },
  clearTimeout() {},
}
const editorStore = {
  state: { tabs: [] },
  get() {
    return this.state
  },
  set(patch) {
    this.state = { ...this.state, ...patch }
  },
}
const uiStore = {
  state: { root: 'C:\\repo' },
  get() {
    return this.state
  },
  set(patch) {
    this.state = { ...this.state, ...patch }
  },
}
const draftStore = {
  state: { savedAt: 0, error: '' },
  get() {
    return this.state
  },
  set(patch) {
    this.state = { ...this.state, ...patch }
  },
}
const drafts = load(
  'drafts',
  {
    window: fakeWindow,
    editorStore,
    uiStore,
    draftStore,
    isDirty: (tab) => Boolean(tab && tab.text !== tab.saved),
    isTextTab: (tab) => Boolean(tab && (tab.kind === 'text' || tab.kind === 'markdown')),
    isWritable: (tab) => Boolean(tab && !tab.truncated && (!tab.encoding || tab.encoding === 'utf-8')),
  },
  [
    'DRAFT_MAX_CHARS',
    'DRAFT_MAX_ITEMS',
    'draftKey',
    'readDraft',
    'writeDraft',
    'listDrafts',
    'flushDraftBackups',
    'scheduleDraftBackup',
    'discardTabDrafts',
    'dirtyTabCount',
  ],
)
{
  const root = 'C:\\repo'
  const tab = (name, text, saved, extra) => ({ path: root + '\\' + name, name, kind: 'text', text, saved, version: 'v1', ...(extra || {}) })
  const a = tab('a.ts', 'edited a', 'disk a')
  check('writeDraft stores a dirty buffer', drafts.writeDraft(a, root) === true)
  const back = drafts.readDraft(root, a.path)
  check('readDraft returns text, base version and timestamp', back && back.text === 'edited a' && back.version === 'v1' && typeof back.at === 'number', JSON.stringify(back))
  check('a draft is scoped to its workspace', drafts.readDraft('D:\\other', a.path) === null)
  check('discardTabDrafts removes a confirmed-discard buffer', (drafts.discardTabDrafts([a], root), drafts.readDraft(root, a.path) === null))
  drafts.writeDraft(a, root)
  drafts.writeDraft({ ...a, text: 'disk a' }, root)
  check('a clean tab removes its old draft', drafts.readDraft(root, a.path) === null)

  const b = tab('b.ts', 'edited b', 'disk b')
  editorStore.state = { tabs: [{ ...a }, b] }
  const first = drafts.flushDraftBackups()
  check('flush backs up every dirty tab and reports success', first.saved === 2 && first.failed === 0 && draftStore.state.error === '' && draftStore.state.savedAt > 0, JSON.stringify(first))
  check('scheduled backup uses the debounce timer', (drafts.scheduleDraftBackup(), pendingTimer && pendingTimer.ms === 450 && typeof pendingTimer.fn === 'function'))
  editorStore.state = { tabs: [{ ...a }] }
  pendingTimer.fn()
  check('closing/discarding a tab drops its draft on the next flush', drafts.readDraft(root, b.path) === null && drafts.readDraft(root, a.path) !== null)
  check('dirtyTabCount counts dirty tabs only', drafts.dirtyTabCount() === 1)
  editorStore.state = { tabs: [] }
  drafts.flushDraftBackups()
  check('no dirty tabs clears all drafts for that workspace and resets status', drafts.readDraft(root, a.path) === null && draftStore.state.savedAt === 0 && draftStore.state.error === '')

  const huge = tab('huge.txt', 'x'.repeat(drafts.DRAFT_MAX_CHARS + 1), 'old')
  drafts.writeDraft({ ...huge, text: 'small draft', saved: 'old' }, root)
  check('an oversized draft is declined and does not leave an older draft behind', drafts.writeDraft(huge, root) === false && drafts.readDraft(root, huge.path) === null)
  storage.failWrites = true
  editorStore.state = { tabs: [tab('fail.ts', 'unsaved', 'old')] }
  const failed = drafts.flushDraftBackups()
  storage.failWrites = false
  check('quota failure is reported instead of pretending the draft exists', failed.failed === 1 && draftStore.state.error === 'failed' && drafts.readDraft(root, editorStore.state.tabs[0].path) === null, JSON.stringify(failed))

  editorStore.state = { tabs: [] }
  drafts.flushDraftBackups()
  for (let index = 0; index < drafts.DRAFT_MAX_ITEMS + 5; index += 1) {
    drafts.writeDraft(tab('many-' + index + '.ts', 'draft ' + index, 'base'), root)
  }
  check('draft count is pruned to the configured ceiling', drafts.listDrafts(storage).length <= drafts.DRAFT_MAX_ITEMS, String(drafts.listDrafts(storage).length))
}

console.log('\n--- feature wiring guards ---')
const guards = [
  ['explicit reload goes through the dirty guard', /function reloadClient\(\)/.test(code) && /onClick: \(\) => reloadClient\(\)/.test(code) && !/onClick: \(\) => window\.location\.reload\(\)/.test(code)],
  ['beforeunload prevents losing dirty tabs', /addEventListener\('beforeunload', onBeforeUnload\)/.test(code) && /dirtyTabCount\(\) > 0 && !dirtyUnloadAllowed/.test(code) && /event\.returnValue = ''/.test(code)],
  ['draft backup is subscribed for the lifetime of the host plugin', /editorStore\.subscribe\(scheduleDraftBackup\)/.test(code) && /cancelDraftBackup\(\)/.test(code)],
  ['save-all and revert are wired to tab actions', /function saveAllTabs\(\)/.test(code) && /function revertTab\(path\)/.test(code) && /title: t\('tab\.saveAll'\)/.test(code) && /title: t\('tab\.revert'\)/.test(code)],
  ['find bar exposes replacement controls', /replaceCurrentMatch/.test(code) && /replaceEveryMatch/.test(code) && /t\('find\.replaceAll'\)/.test(code) && /replaceOpen/.test(code)],
  [
    'revealing a find hit never focuses the textarea (typing in find box keeps focus)',
    (() => {
      const at = code.indexOf('node.setSelectionRange(hit.start, hit.end)')
      if (at < 0) return false
      const before = code.slice(Math.max(0, at - 250), at)
      const closeAt = code.indexOf('const closeFind = () => {')
      return !before.includes('node.focus()') && closeAt >= 0 && code.slice(closeAt, closeAt + 520).includes('textareaRef.current.focus()')
    })(),
  ],
  ['Ctrl+G opens the go-to prompt', /event\.key\.toLowerCase\(\) === 'g'/.test(code) && /gotoStore\.set\(\{ open: true/.test(code) && /parseGotoSpec\(goto\.value/.test(code)],
  ['terminal sessions register a link provider and dispose it', /term\.registerLinkProvider\(/.test(code) && /createTerminalLinkProvider\(term/.test(code) && /linkProvider\.dispose\(\)/.test(code)],
  ['clicking a terminal link opens the file and reveals the position', /async function openTerminalLocation\(hit\)/.test(code) && /openPathFromSession\(target\)/.test(code) && /requestLineReveal\(tab\.path, loc\.line, loc\.col\)/.test(code)],
  [
    'active visible terminal uses a host long-poll; input wakes the read',
    /TERM_POLL_WAIT_MS = 1500/.test(code) &&
      /const wait = activeNow && session\.longPoll \? TERM_POLL_WAIT_MS : 0/.test(code) &&
      /get\('pty-read', \{ id, offset, wait \}\)/.test(code) &&
      /session\.longPoll = started\.longPoll === true/.test(code) &&
      /session\.kick\(\)[\s\S]{0,180}send\('pty-input'/.test(code),
  ],
  [
    'a workspace switch replaces shells so new terminals start in the new root',
    /const workspaceRoot = useStore\(uiStore, \(s\) => s\.root\)/.test(code) &&
      /previous === workspaceRoot/.test(code) &&
      /if \(!ready \|\| !term\.open \|\| !workspaceRoot\) return undefined[\s\S]{0,90}if \(!liveRef\.current\.size\) spawn\(\)/.test(code) &&
      /const cwd = uiStore\.get\(\)\.root \|\| ''/.test(code) &&
      /void session\.start\(cwd\)/.test(code) &&
      /if \(token !== spawnTokenRef\.current\) return/.test(code),
  ],
  [
    'a pty allocated while its drawer is disposing is closed instead of leaked',
    /if \(session\.disposed\) \{[\s\S]{0,260}postTo\('pty-close', \{ id: started\.id \}\)/.test(code),
  ],
  [
    'IDE entry paints the shell first and mounts heavy panes one stage at a time',
    /const \[stage, setStage\] = React\.useState\(0\)/.test(code) &&
      /setStage\(\(value\) => Math\.min\(4, value \+ 1\)\)/.test(code) &&
      /useChatRelocation\(open && stage >= 3, sessionId, refsRef\)/.test(code) &&
      /showFiles \? h\(MemoFilePane\) : null/.test(code) &&
      /showEditor \? h\(MemoEditorPane\) : null/.test(code) &&
      /showChat \? h\(MemoChatPane, \{ contentRef, composerRef \}\) : null/.test(code) &&
      /showTerminal \? h\(MemoTerminalDrawer\) : null/.test(code),
  ],
  [
    're-entering the same workspace reuses cached rows and revalidates silently',
    /const cachedTree = previous\.root === root && Boolean\(tree\.entries/.test(code) &&
      /await refreshTree\(restore \? restore\.expanded : null\)/.test(code) &&
      /refreshTree\(treeStore\.get\(\)\.expanded, \{ silent: true \}\)/.test(code) &&
      /treeStore\.set\(silent \? \{ expanded \} : \{ entries: \{\}, loading: \{\}, expanded \}\)/.test(code),
  ],
  [
    'first-level tree expansion is deferred to an idle task',
    /function scheduleIdleTask\(task, timeout\)/.test(code) &&
      /window\.requestIdleCallback\(\(\) => task\(\), \{ timeout: timeout \|\| 300 \}\)/.test(code) &&
      /void expandFirstLevel\(root\)/.test(code) &&
      !/else \{\s*await expandFirstLevel\(root\)/.test(code),
  ],
  [
    'xterm loading is deferred to idle and chat bottom scroll is deferred past the first paint',
    /window\.requestIdleCallback\(begin, \{ timeout: 350 \}\)/.test(code) &&
      /scrollToBottom\(node, true\)/.test(code) &&
      /if \(!deferFirst\) apply\(\)/.test(code),
  ],
]
for (const [name, ok] of guards) check(name, ok)

console.log(`\nfeature tests: ${passed} passed, ${failures.length} failed`)
if (failures.length) {
  for (const name of failures) console.log('  failed: ' + name)
  process.exit(1)
}
