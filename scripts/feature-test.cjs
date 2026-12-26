// Behavioural tests for the pure helpers and the draft-storage layer added with
// unsaved-change protection, find/replace, go-to-line and terminal links.
// No browser is needed: the built bundle is sliced at explicit testable markers.
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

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

console.log('\n--- editor eol / incremental document ---')
const eolTools = load('editor-eol', {}, ['detectEol', 'normalizeEol', 'withEol'])
{
  const crlf = 'one\r\ntwo\r\n'
  check('CRLF is detected and normalised for the textarea buffer',
    eolTools.detectEol(crlf) === '\r\n' && eolTools.normalizeEol(crlf) === 'one\ntwo\n')
  check('saving restores the original line ending', eolTools.withEol('one\ntwo\n', '\r\n') === crlf)
  check('LF and lone CR files keep their own line ending',
    eolTools.detectEol('a\nb') === '\n' && eolTools.withEol('a\nb', '\r') === 'a\rb')
}
const docEdit = load('document-edit', {}, ['applyDocumentLineEdit', 'previewRowsFor'])
{
  const oldText = 'one\ntwo\nthree'
  const doc = { text: oldText, rows: ['one', 'two', 'three'], starts: [0, 4, 8], plainMode: false, longest: 5, lineCount: 3 }
  const nextText = 'one\ntwo!\nthree'
  const edited = docEdit.applyDocumentLineEdit(doc, oldText, nextText, 6)
  check('single-line edit updates only its row and shifts later starts',
    edited && edited.rows[1] === 'two!' && edited.rows[0] === 'one' && edited.starts[2] === 9 && edited.longest === 5,
    JSON.stringify(edited && { rows: edited.rows, starts: edited.starts }))
  const stale = docEdit.applyDocumentLineEdit(doc, oldText, nextText, 14)
  check('a stale caret on a later unchanged line falls back to a full rebuild', stale === null)
  const sameLengthText = 'one\ntwo!\nthree'.replace('two!', 'TWO')
  const sameLength = docEdit.applyDocumentLineEdit(doc, oldText, sameLengthText, 6)
  check('same-length replacement reuses the line-start table',
    sameLength && sameLength.starts === doc.starts && sameLength.rows[1] === 'TWO')
  const trusted = docEdit.applyDocumentLineEdit(doc, oldText, nextText, 8, { start: 7, end: 7 })
  check('a beforeinput selection inside one line takes the trusted incremental path',
    trusted && trusted.rows[1] === 'two!' && trusted.starts[2] === 9)
  const crossLine = docEdit.applyDocumentLineEdit(
    doc,
    oldText,
    'one\ntwo!\nthree',
    0,
    { start: 3, end: 5 },
  )
  check('a range spanning lines falls back instead of corrupting rows', crossLine === null)

  const lines = new Array(20005).fill('x')
  const bigText = lines.join('\n')
  const starts = [0]
  for (let i = 0; i < bigText.length; i += 1) if (bigText.charCodeAt(i) === 10) starts.push(i + 1)
  const plain = { text: bigText, rows: [], starts, plainMode: true, longest: 1, lineCount: starts.length }
  const at = starts[10000] + 1
  const revised = bigText.slice(0, at) + 'y' + bigText.slice(at)
  const plainEdit = docEdit.applyDocumentLineEdit(plain, bigText, revised, at + 1)
  check('plainMode takes the incremental path without splitting the document',
    plainEdit && plainEdit.plainMode && plainEdit.rows.length === 0 && plainEdit.starts[10001] === starts[10001] + 1 && plainEdit.lineCount === starts.length,
    JSON.stringify(plainEdit && { plainMode: plainEdit.plainMode, rows: plainEdit.rows.length, next: plainEdit.starts[10001], want: starts[10001] + 1 }))
  const preview = docEdit.previewRowsFor(plain, true, [], 4000)
  check('plainMode preview slices only the first 4000 rows from line starts',
    preview.length === 4000 && preview[0] === 'x' && preview[3999] === 'x', String(preview.length))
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

console.log('\n--- HTML preview ---')
const htmlView = load('html-preview', {}, ['HTML_SANDBOX', 'htmlPreviewDocument', 'htmlPreviewScrollScript'])
{
  const sandbox = htmlView.HTML_SANDBOX.split(/\s+/)
  check(
    'HTML preview runs scripts in a sandbox without same-origin access',
    sandbox.includes('allow-scripts') && !sandbox.includes('allow-same-origin'),
    htmlView.HTML_SANDBOX,
  )
  const base = '/dsh-ide/preview/signed.token/site/'
  const source = '<!doctype html>\n<html><head><title>t</title></head><body><h1>ok</h1></body></html>'
  const doc = htmlView.htmlPreviewDocument(source, base)
  check(
    'base is injected into head and keeps the doctype first',
    doc.startsWith('<!doctype html>') &&
      doc.indexOf('<base href="' + base + '">') > doc.indexOf('<head>') &&
      doc.indexOf('<base href="' + base + '">') < doc.indexOf('<title>'),
    doc,
  )
  check(
    'the original document remains intact around the injected base',
    doc.includes('<title>t</title>') && doc.includes('<body><h1>ok</h1></body>'),
  )
  check(
    'the HTML preview injects its scroll bridge before page scripts',
    doc.indexOf('<base href="' + base + '">') < doc.indexOf('<script data-dsh-ide-preview-scroll>') &&
      doc.indexOf('<script data-dsh-ide-preview-scroll>') < doc.indexOf('<title>'),
    doc,
  )
  const noHead = '<html><body>x</body></html>'
  const doc2 = htmlView.htmlPreviewDocument(noHead, base)
  check(
    'a document without head receives base and bridge right after its html opening tag',
    doc2.startsWith('<html><base href="' + base + '"><meta name="referrer" content="no-referrer"><script data-dsh-ide-preview-scroll>') &&
      doc2.endsWith('<body>x</body></html>'),
    doc2,
  )
  const scrolled = htmlView.htmlPreviewDocument(source, base, { top: 432.6, left: 7 })
  check(
    'saved HTML preview position is embedded as sanitized numbers for restore',
    scrolled.includes('var t=433,l=7,') && scrolled.includes('window.scrollTo({left:l,top:t,behavior:"instant"})'),
    scrolled.slice(0, 520),
  )
  const unsafePosition = htmlView.htmlPreviewDocument(source, base, { top: '12);alert(1);//', left: -5 })
  check(
    'non-numeric or negative HTML scroll coordinates cannot inject script text',
    unsafePosition.includes('var t=0,l=0,') && !unsafePosition.includes('alert(1)'),
    unsafePosition.slice(0, 520),
  )
  const escaped = htmlView.htmlPreviewDocument(
    '<!doctype html><head></head>',
    '/dsh-ide/preview/a"b&c/',
  )
  check(
    'base href escapes attribute metacharacters',
    escaped.includes('href="/dsh-ide/preview/a&quot;b&amp;c/"'),
    escaped,
  )
  check('no base leaves the HTML source byte-for-byte untouched', htmlView.htmlPreviewDocument(source, '') === source)
  const upper = htmlView.htmlPreviewDocument('<!DOCTYPE HTML><HTML><HEAD><TITLE>x</TITLE></HEAD></HTML>', base)
  check(
    'doctype/head detection is case-insensitive',
    upper.startsWith('<!DOCTYPE HTML>') && upper.includes('<HEAD><base href="' + base + '">'),
    upper,
  )
  const beforeDoctype = htmlView.htmlPreviewDocument('  <!doctype html><head></head>', base)
  check(
    'leading whitespace before a doctype stays before it',
    beforeDoctype.startsWith('  <!doctype html><head><base href="' + base + '">'),
    beforeDoctype,
  )
}

console.log('\n--- directory tree defaults ---')
const treeDefaults = load('tree-defaults', {}, ['TREE_STATE_VERSION', 'restoredExpandedState'])
{
  check('tree snapshot version is bumped for the collapsed default', treeDefaults.TREE_STATE_VERSION === 2)
  const oldSnapshot = { expanded: { 'C:\\repo': true, 'C:\\repo\\src': true } }
  const fromOld = treeDefaults.restoredExpandedState(oldSnapshot)
  check(
    'a snapshot from the auto-expand version restores no folders',
    Object.keys(fromOld).length === 0,
    JSON.stringify(fromOld),
  )
  check('a missing snapshot starts collapsed', Object.keys(treeDefaults.restoredExpandedState(null)).length === 0)
  const current = {
    treeVersion: treeDefaults.TREE_STATE_VERSION,
    expanded: { 'C:\\repo': true, 'C:\\repo\\src': true, 'C:\\repo\\off': false, '': true },
  }
  const restored = treeDefaults.restoredExpandedState(current)
  check(
    'only explicit open folders from the current snapshot are restored',
    restored['C:\\repo'] === true &&
      restored['C:\\repo\\src'] === true &&
      !('C:\\repo\\off' in restored) &&
      !('' in restored) &&
      Object.keys(restored).length === 2,
    JSON.stringify(restored),
  )
  check('the restored map is a copy, not the saved object', restored !== current.expanded)
  check(
    'malformed expansion maps fall back to collapsed',
    Object.keys(treeDefaults.restoredExpandedState({ treeVersion: 2, expanded: [] })).length === 0 &&
      Object.keys(treeDefaults.restoredExpandedState({ treeVersion: 2, expanded: null })).length === 0,
  )
}

console.log('\n--- per-file view position memory ---')
{
  const editorScroll = new Map()
  const viewMemory = new Map()
  const store = load(
    'scroll-store',
    { editorScroll, viewMemory, SCROLL_MEMORY_LIMIT: 3 },
    [
      'cloneMemoryValue',
      'rememberView',
      'recallView',
      'snapshotScrollMemory',
      'restoreScrollMemory',
      'remapScrollMemory',
    ],
  )
  store.rememberView('C:\\repo\\a.html', 'html', { top: 120.4, left: 3, junk: 'ignored' })
  store.rememberView('C:\\repo\\a.html', 'image', { zoom: 1.5, x: -20, y: 30 })
  const htmlPos = store.recallView('C:\\repo\\a.html', 'html')
  check(
    'view positions keep numeric scroll data per file and slot',
    htmlPos && htmlPos.top === 120.4 && htmlPos.left === 3 && !('junk' in htmlPos),
    JSON.stringify(htmlPos),
  )
  htmlPos.top = 999
  check('recalled positions are copies, not live stored objects', store.recallView('C:\\repo\\a.html', 'html').top === 120.4)
  const imagePos = store.recallView('C:\\repo\\a.html', 'image')
  check(
    'image zoom and negative pan offsets are preserved',
    imagePos && imagePos.zoom === 1.5 && imagePos.x === -20 && imagePos.y === 30,
    JSON.stringify(imagePos),
  )
  store.rememberView('C:\\repo\\b.md', 'markdown', { top: 50, left: 0 })
  store.rememberView('C:\\repo\\c.csv', 'csv', { top: 9, left: 2 })
  store.rememberView('C:\\repo\\d.docx', 'docx', { top: 11 })
  check(
    'the view memory evicts the least recently touched file past its limit',
    viewMemory.size === 3 && !viewMemory.has('C:\\repo\\a.html') && viewMemory.has('C:\\repo\\d.docx'),
    [...viewMemory.keys()].join(','),
  )
  editorScroll.set('C:\\repo\\a.html', { top: 300, left: 10 })
  const snapshot = store.snapshotScrollMemory()
  check(
    'snapshot contains both source-editor and view positions',
    snapshot.editor.length === 1 && snapshot.editor[0][1].top === 300 && snapshot.views.length === 3,
    JSON.stringify(snapshot),
  )
  const editor2 = new Map()
  const view2 = new Map()
  const restoredStore = load(
    'scroll-store',
    { editorScroll: editor2, viewMemory: view2, SCROLL_MEMORY_LIMIT: 3 },
    ['restoreScrollMemory', 'recallView'],
  )
  restoredStore.restoreScrollMemory(JSON.parse(JSON.stringify(snapshot)))
  check(
    'a JSON round-tripped snapshot restores source and preview positions',
    editor2.get('C:\\repo\\a.html').top === 300 &&
      restoredStore.recallView('C:\\repo\\b.md', 'markdown').top === 50 &&
      restoredStore.recallView('C:\\repo\\d.docx', 'docx').top === 11,
    JSON.stringify([...view2.entries()]),
  )
  restoredStore.restoreScrollMemory({ editor: [['bad', { top: 'nan' }]], views: [['bad2', []]] })
  check('malformed persisted positions are ignored', !editor2.has('bad') && !view2.has('bad2'))

  store.remapScrollMemory((value) => value.replace('repo', 'moved'))
  check(
    'renaming a file or folder remaps all of its remembered views',
    !viewMemory.has('C:\\repo\\d.docx') && Boolean(store.recallView('C:\\moved\\d.docx', 'docx')),
    [...viewMemory.keys()].join(','),
  )

  const remembered = new Map()
  const scrollHelpers = load(
    'scroll-memory',
    {
      rememberView: (path, slot, value) => remembered.set(path + '|' + slot, value),
      recallView: (path, slot) => remembered.get(path + '|' + slot) || null,
    },
    ['rememberScroll', 'restoreScroll'],
  )
  const node = { scrollTop: 222, scrollLeft: 33 }
  scrollHelpers.rememberScroll('C:\\repo\\a.md', 'markdown', node)
  check(
    'rememberScroll records the node offsets under its file and slot',
    remembered.get('C:\\repo\\a.md|markdown').top === 222 && remembered.get('C:\\repo\\a.md|markdown').left === 33,
  )
  node.scrollTop = 0
  node.scrollLeft = 0
  scrollHelpers.restoreScroll('C:\\repo\\a.md', 'markdown', node)
  check('restoreScroll puts a returned view back at its remembered offsets', node.scrollTop === 222 && node.scrollLeft === 33)
  scrollHelpers.restoreScroll('C:\\repo\\new.md', 'markdown', node)
  check('a file with no remembered position starts at the top-left', node.scrollTop === 0 && node.scrollLeft === 0)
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
  const crlfTab = tab('win.ts', 'edited win', 'disk win', { eol: '\r\n' })
  drafts.writeDraft(crlfTab, root)
  check('a draft remembers the original line ending for restore', drafts.readDraft(root, crlfTab.path).eol === '\r\n')
  drafts.discardTabDrafts([crlfTab], root)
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
  [
    'IDE header button is leftmost and matches native ghost-button surfaces',
    /id: 'dsh-ide-toggle', order: -100/.test(code) &&
      !/readChipStyle|useChipStyle|dide-toggle-mirror/.test(code) &&
      /\.dide-toggle\{[^}]*background:transparent;/.test(code) &&
      /\.dide-toggle:hover\{[^}]*background:var\(--dsw-alias-interactive-bg-hover,var\(--dide-hover\)\)/.test(code) &&
      /\.dide-toggle:active\{[^}]*background:var\(--dsw-alias-interactive-bg-active,var\(--dide-hover-2\)\)/.test(code) &&
      /\.dide-toggle-on\{[^}]*background:var\(--dsw-alias-interactive-bg-hover,var\(--dide-hover\)\)/.test(code) &&
      /\.dide-toggle-on:hover\{[^}]*background:var\(--dsw-alias-interactive-bg-active,var\(--dide-hover-2\)\)/.test(code),
  ],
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
      /await refreshTree\(restore \? restoredExpandedState\(restore\) : \{\}\)/.test(code) &&
      /refreshTree\(treeStore\.get\(\)\.expanded, \{ silent: true \}\)/.test(code) &&
      /treeStore\.set\(silent \? \{ expanded \} : \{ entries: \{\}, loading: \{\}, expanded \}\)/.test(code),
  ],
  [
    'folders are collapsed by default on entry and workspace switches',
    !/expandFirstLevel/.test(code) &&
      /treeVersion: TREE_STATE_VERSION/.test(code) &&
      /await refreshTree\(restore \? restoredExpandedState\(restore\) : \{\}\)/.test(code) &&
      /function scheduleIdleTask\(task, timeout\)/.test(code) &&
      /window\.requestIdleCallback\(\(\) => task\(\), \{ timeout: timeout \|\| 300 \}\)/.test(code),
  ],
  [
    'directory rows toggle on click and keyboard while ignoring the extra double-click',
    /function toggleDir\(path\)[\s\S]{0,420}void loadDir\(path, false\)/.test(code) &&
      /if \(event\.detail > 1\) return/.test(code) &&
      /if \(entry\.dir\) toggleDir\(entry\.path\)\s*else void openFile\(entry\.path\)/.test(code) &&
      /event\.key !== 'Enter' && event\.key !== ' '/.test(code) &&
      /role: 'treeitem'/.test(code) &&
      /role: 'tree'/.test(code) &&
      /'aria-expanded': entry\.dir \? expanded : undefined/.test(code) &&
      /'aria-level': depth \+ 1/.test(code) &&
      /tabIndex: 0/.test(code) &&
      /\.dide-row:focus-visible\{/.test(code),
  ],
  [
    'xterm loading is deferred to idle and chat bottom scroll is deferred past the first paint',
    /window\.requestIdleCallback\(begin, \{ timeout: 350 \}\)/.test(code) &&
      /scrollToBottom\(node, true\)/.test(code) &&
      /if \(!deferFirst\) apply\(\)/.test(code),
  ],
  [
    'store subscriptions use useSyncExternalStore so staged mounts cannot miss root changes',
    /return React\.useSyncExternalStore\(subscribe, getSnapshot, getSnapshot\)/.test(code) &&
      /const subscribe = React\.useCallback\(\(onChange\) => store\.subscribe\(onChange\), \[store\]\)/.test(code) &&
      !/const \[, force\] = React\.useReducer/.test(code),
  ],
  [
    'opening another session clears the previous root before painting its panes',
    /if \(previous\.sessionId !== sid && previous\.root\) uiStore\.set\(\{ open: true, sessionId: sid, root: null \}\)/.test(code),
  ],
  [
    'a non-cached tree refresh never inherits expanded paths from another root',
    /await refreshTree\(restore \? restoredExpandedState\(restore\) : \{\}\)/.test(code) &&
      !/await refreshTree\(restore \? restore\.expanded : null\)/.test(code),
  ],
  [
    'the moved transcript pins its scroll-to-bottom arrow above the separate composer footer',
    /\[data-dsh-ide-moved="content"\] \[class\*="_toBottomSlot"\]\{bottom:12px!important\}/.test(code) &&
      /\[data-dsh-ide-moved="content"\]\{[^}]*overflow:hidden!important/.test(code) &&
      /\[data-dsh-ide-moved="content"\] \[data-conversation-scroll\]\{min-height:0!important;overflow-y:auto!important;overflow-x:hidden!important\}/.test(code),
  ],
  [
    'per-file positions persist in the IDE snapshot and follow renames',
    /scroll: snapshotScrollMemory\(\)/.test(code) &&
      /if \(saved\) restoreScrollMemory\(saved\.scroll\)/.test(code) &&
      /remapScrollMemory\(remap\)/.test(code),
  ],
  [
    'source editing restores its position when returning from preview or another file',
    /useRememberedScroll\(previewRef, plainPreview \? tab\.path : '', 'preview'\)/.test(code) &&
      /useRememberedScroll\(\s*markdownRef,/.test(code) &&
      /\{ className: 'dide-md', ref: markdownRef \}/.test(code) &&
      /\{ className: 'dide-preview-wrap', ref: previewRef \}/.test(code) &&
      /if \(tab && editing\) rememberEditorScroll\(path, top, left\)/.test(code) &&
      /if \(path\) rememberEditorScroll\(path, top, left\)/.test(code) &&
      /const saved = restoring \? editorScroll\.get\(path\) \|\| null : null/.test(code) &&
      /const saved = editorScroll\.get\(path\) \|\| null/.test(code),
  ],
  [
    'Word, spreadsheet and CSV views attach to the shared scroll-memory hook',
    /useRememberedScroll\(scrollRef, tab\.path, 'docx'\)/.test(code) &&
      /useRememberedScroll\(wrapRef, props\.memoryPath \|\| '', props\.memorySlot \|\| 'sheet'\)/.test(code) &&
      /memorySlot: 'sheet:' \+ index/.test(code) &&
      /memorySlot: 'csv'/.test(code) &&
      /recallView\(tab\.path, 'sheetActive'\)/.test(code) &&
      /rememberView\(tab\.path, 'sheetActive', \{ index: index \}\)/.test(code),
  ],
  [
    'images remember zoom and pan per file while being remounted on tab change',
    /recallView\(tab\.path, 'image'\)/.test(code) &&
      /rememberView\(tab\.path, 'image', view\)/.test(code) &&
      /h\(ImageView, \{ key: tab\.path, tab: tab \}\)/.test(code) &&
      /h\(SheetView, \{ key: tab\.path, tab: tab \}\)/.test(code),
  ],
  [
    'HTML previews restore and report their document scroll through the sandbox bridge',
    /htmlPreviewDocument\(tab\.text, tab\.previewBase \|\| '', recallView\(tab\.path, 'html'\)\)/.test(code) &&
      /htmlPreviewDocument\(source, base, position\)/.test(code) &&
      /data-dsh-ide-preview-scroll/.test(code) &&
      /__dshIdeHtmlScroll:true/.test(code) &&
      /window\.addEventListener\('message', onMessage\)/.test(code) &&
      /rememberView\(pathRef\.current, 'html', \{ top: Math\.max\(0, top\), left: Math\.max\(0, left\) \}\)/.test(code),
  ],
  [
    'open PDF viewers stay mounted in stacked layers so their internal position survives switches',
    /const pdfTabs = state\.tabs\.filter\(\(item\) => item\.kind === 'pdf'\)/.test(code) &&
      /pdfTabs\.map\(\(item\) =>/.test(code) &&
      /className: 'dide-pdf-layer'/.test(code) &&
      /\.dide-pdf-layer\.is-on\{/.test(code) &&
      /\.dide-view-layer\{/.test(code),
  ],
  [
    'HTML files are text tabs that open in rendered preview by default',
    /const HTML_EXTS = new Set\(\['html', 'htm'\]\)/.test(code) &&
      /tab\.kind === 'text' \|\| tab\.kind === 'markdown' \|\| tab\.kind === 'html'/.test(code) &&
      /kind: html \? 'html' : MD_EXTS\.has\(ext\) \? 'markdown' : 'text'/.test(code) &&
      /mode: MD_EXTS\.has\(ext\) \|\| \(html && previewBase\) \? 'preview' : 'edit'/.test(code) &&
      /get\('preview', \{ path \}\)/.test(code),
  ],
  [
    'HTML preview renders the live text buffer in a sandboxed browser frame',
    /function HtmlView\(props\)/.test(code) &&
      /h\(HtmlView, \{ tab: tab \}\)/.test(code) &&
      /srcDoc: doc/.test(code) &&
      /sandbox: HTML_SANDBOX/.test(code) &&
      /referrerPolicy: 'no-referrer'/.test(code) &&
      /tab\.kind !== 'html'/.test(code) &&
      /!\(\(tab\.kind === 'markdown' \|\| tab\.kind === 'html'\) && tab\.mode === 'preview'\)/.test(code),
  ],
  [
    'HTML remains editable, saveable, recoverable and watched',
    /async function saveTab[\s\S]{0,700}if \(!isTextTab\(tab\)\) \{/.test(code) &&
      /tab\.kind === 'markdown' \|\|\s*tab\.kind === 'html' \|\|/.test(code) &&
      /if \(tab && tab\.kind === 'html'\) \{/.test(code),
  ],
]
for (const [name, ok] of guards) check(name, ok)

console.log('\n--- store subscription hook ---')
// useSyncExternalStore subscribes during render/commit and only schedules a
// render when the selected snapshot actually changes. This mini renderer models
// that subscription contract without needing the real React runtime.
const buildStoreHook = new Function('React', slice('store-hook') + '\nreturn { createStore, useStore }')
function mountStoreHook(initial, select) {
  const hooks = []
  let cursor = 0
  let dirty = false
  let renders = 0
  let mounted = true
  let output
  const depsChanged = (previous, deps) =>
    !previous || !deps || deps.length !== previous.length || deps.some((dep, index) => !Object.is(dep, previous[index]))
  const React = {
    useCallback(fn, deps) {
      const at = cursor++
      const slot = hooks[at]
      if (!slot || depsChanged(slot.deps, deps)) {
        hooks[at] = { value: fn, deps: deps ? [...deps] : deps }
        return fn
      }
      return slot.value
    },
    useRef(initialArg) {
      const at = cursor++
      if (!hooks[at]) hooks[at] = { current: initialArg }
      return hooks[at]
    },
    useSyncExternalStore(subscribe, getSnapshot) {
      const at = cursor++
      const slot = hooks[at] || (hooks[at] = {})
      slot.getSnapshot = getSnapshot
      const value = getSnapshot()
      if (!slot.unsubscribe || slot.subscribe !== subscribe) {
        if (typeof slot.unsubscribe === 'function') slot.unsubscribe()
        slot.subscribe = subscribe
        slot.unsubscribe = subscribe(() => {
          if (!mounted) return
          const next = slot.getSnapshot()
          if (!Object.is(next, slot.last)) dirty = true
        })
      }
      slot.last = value
      return value
    },
  }
  const { createStore, useStore } = buildStoreHook(React)
  const store = createStore(initial)
  const render = () => {
    cursor = 0
    dirty = false
    renders += 1
    output = useStore(store, select)
  }
  const settle = () => {
    let guard = 0
    while (mounted && guard < 50) {
      guard += 1
      if (dirty) {
        render()
        continue
      }
      break
    }
  }
  const unmount = () => {
    mounted = false
    for (const slot of hooks) {
      if (slot && typeof slot.unsubscribe === 'function') slot.unsubscribe()
    }
  }
  render()
  return {
    get value() {
      return output
    },
    get renders() {
      return renders
    },
    store,
    settle,
    unmount,
  }
}
{
  const pane = mountStoreHook({ open: false, root: null }, (s) => s.root)
  check('store hook renders the initial selected value', pane.value === null && pane.renders === 1)
  // The first open flips open, then the root arrives before the next render.
  pane.store.set({ open: true })
  pane.store.set({ root: 'D:\\repo' })
  pane.settle()
  check('selected changes written together reach the pane', pane.value === 'D:\\repo', `value=${JSON.stringify(pane.value)} renders=${pane.renders}`)
  check('external store changes force one extra render', pane.renders === 2, String(pane.renders))

  pane.store.set({ root: 'D:\\other' })
  pane.settle()
  check('later selected changes still re-render', pane.value === 'D:\\other' && pane.renders === 3, `value=${pane.value} renders=${pane.renders}`)

  pane.store.set({ open: false, message: 'unrelated' })
  pane.settle()
  check('unrelated writes do not re-render a selected pane', pane.value === 'D:\\other' && pane.renders === 3, `renders=${pane.renders}`)

  pane.unmount()
  pane.store.set({ root: 'D:\\after-unmount' })
  pane.settle()
  check('unmount removes the subscription', pane.value === 'D:\\other' && pane.renders === 3, `value=${pane.value} renders=${pane.renders}`)
}
{
  const whole = mountStoreHook({ root: null, left: 268 })
  whole.store.set({ root: 'D:\\repo' })
  whole.settle()
  check('selector-less subscribers also receive external store changes', whole.value.root === 'D:\\repo' && whole.renders === 2, `value=${JSON.stringify(whole.value)} renders=${whole.renders}`)
}

console.log('\n--- language highlighting & go-to-definition ---')
const lang = load('language', {}, [
  'languageOfPath',
  'highlightModelFor',
  'highlightPartsFor',
  'findDefinitionAt',
  'hlTokenAt',
  'hlImportBindings',
  'hlImportCandidateFiles',
  'hlDefinitionNamed',
  'hlDefaultExportDefinition',
  'hlRowHtml',
  'modelDefinitions',
])
function modelText(model) {
  return model.lines.map((parts) => parts.map((p) => (typeof p === 'string' ? p : p.text)).join('')).join('\n')
}
function idents(model, text, role, kind) {
  return model.idents.filter(
    (t) => t.text === text && (role === undefined || t.role === role) && (kind === undefined || t.kind === kind),
  )
}
function jump(model, source, needle, from) {
  const at = source.indexOf(needle, from || 0)
  if (at < 0) return null
  return lang.findDefinitionAt(model, at)
}
{
  const cases = [
    ['src/app.TSX', 'ts'],
    ['scripts/run.mjs', 'js'],
    ['main.py', 'python'],
    ['Main.java', 'java'],
    ['engine.c', 'c'],
    ['engine.cpp', 'cpp'],
    ['App.cs', 'csharp'],
    ['main.go', 'go'],
    ['lib.rs', 'rust'],
    ['index.html', 'html'],
    ['theme.scss', 'scss'],
    ['data.jsonc', 'json'],
    ['compose.yaml', 'yaml'],
    ['settings.ps1', 'powershell'],
    ['query.sql', 'sql'],
    ['notes.txt', 'plain'],
  ]
  const wrong = cases.filter(([path, want]) => lang.languageOfPath(path) !== want)
  check('language detection covers the bundled language families', wrong.length === 0, JSON.stringify(wrong))
}
{
  const source = [
    "import { readFile } from 'node:fs'",
    'const MAX_COUNT = 10',
    'let total = 0',
    'function addItem(item, quantity = 1) {',
    '  total += quantity',
    '  console.log(item, total)',
    '  return total',
    '}',
    'const multiply = (a, b) => a * b',
    'const product = multiply(2, 3)',
    'console.log(MAX_COUNT, product)',
    'class Cart {',
    '  constructor(name) {',
    '    this.name = name',
    '  }',
    '  add(item) {',
    '    return addItem(item)',
    '  }',
    '}',
    'const cart = new Cart("main")',
    "cart.add('apple')",
    '',
  ].join('\n')
  const model = lang.highlightModelFor(source, 'js')
  check('JS model round-trips every character', modelText(model) === source)
  check('JS declaration names and roles are recognised',
    idents(model, 'addItem', 'def', 'function').length === 1 &&
    idents(model, 'item', 'def', 'param').length === 2 &&
    idents(model, 'quantity', 'def', 'param').length === 1 &&
    idents(model, 'multiply', 'def', 'function').length === 1 &&
    idents(model, 'Cart', 'def', 'type').length === 1 &&
    idents(model, 'add', 'def', 'function').length === 1,
    JSON.stringify(model.definitions.map((t) => `${t.text}:${t.kind}`)),
  )
  check('JS members and calls get function/property/builtin classes',
    idents(model, 'log', 'ref', 'function').length >= 2 &&
    idents(model, 'name', 'def', 'property').length === 1 &&
    idents(model, 'add', 'ref', 'function').length === 1 &&
    model.idents.some((t) => t.text === 'console' && t.cls === 'builtin'),
  )
  const call = jump(model, source, 'addItem(item)', source.indexOf('return addItem'))
  check('JS call jumps to its function declaration', call && call.name === 'addItem' && call.line === 4 && call.kind === 'function', JSON.stringify(call && { line: call.line, kind: call.kind }))
  const param = jump(model, source, 'item', source.indexOf('console.log(item'))
  check('JS parameter use resolves inside its own function', param && param.line === 4 && param.kind === 'param', JSON.stringify(param && { line: param.line, kind: param.kind }))
  const total = jump(model, source, 'total +=', 0)
  check('JS local variable resolves to its let binding', total && total.line === 3 && total.kind === 'variable', JSON.stringify(total && { line: total.line }))
  const arrow = jump(model, source, 'multiply(2, 3)', 0)
  check('JS arrow function assigned to const is jumpable', arrow && arrow.line === 9 && arrow.kind === 'function', JSON.stringify(arrow && { line: arrow.line, kind: arrow.kind }))
  const constant = jump(model, source, 'MAX_COUNT', source.lastIndexOf('MAX_COUNT'))
  check('JS constant reference resolves to its const declaration', constant && constant.line === 2 && constant.kind === 'variable', JSON.stringify(constant && { line: constant.line }))
  const method = jump(model, source, 'add', source.lastIndexOf("cart.add"))
  check('JS method call resolves to the class method', method && method.line === 16 && method.kind === 'function', JSON.stringify(method && { line: method.line }))
  const field = jump(model, source, 'name', source.indexOf('this.name') + 6)
  check('JS this.field resolves to its assigned property definition', field && field.line === 14 && field.kind === 'property', JSON.stringify(field && { line: field.line, kind: field.kind }))
  check('JS keywords/literals are not jump targets', lang.findDefinitionAt(model, source.indexOf('console')) === null && lang.findDefinitionAt(model, source.indexOf('return')) === null)
  const classes = new Set(model.lines.flatMap((parts) => parts.filter((p) => typeof p === 'object').map((p) => p.cls)))
  check('JS parts carry keyword, string, function, variable, property and type colours', ['kw', 'str', 'fn', 'var', 'prop', 'type'].every((c) => classes.has(c)), [...classes].join(','))
  check('line-local fallback still highlights a standalone snippet', lang.highlightPartsFor('function hi(name) { return name }', 'js').some((p) => p.cls === 'fn') && lang.highlightPartsFor('function hi(name) { return name }', 'js').some((p) => p.cls === 'kw'))
}
{
  const source = [
    'import os',
    'from pathlib import Path',
    'MAX_SIZE = 4',
    '',
    'class Store:',
    '    def __init__(self, name):',
    '        self.name = name',
    '        self.items = []',
    '',
    '    def add(self, item, count=1):',
    '        total = count + len(self.items)',
    '        for index, value in enumerate(self.items):',
    '            print(value)',
    '        return total',
    '',
    'def main():',
    '    s = Store("x")',
    '    s.add("apple")',
    '    return s',
    '',
  ].join('\n')
  const model = lang.highlightModelFor(source, 'python')
  check('Python model round-trips', modelText(model) === source)
  check('Python def/class/params/self attributes are classified',
    idents(model, 'Store', 'def', 'type').length === 1 &&
    idents(model, '__init__', 'def', 'function').length === 1 &&
    idents(model, 'name', 'def', 'param').length === 1 &&
    idents(model, 'self', 'def', 'param').length === 2 &&
    idents(model, 'items', 'def', 'property').length === 1 &&
    idents(model, 'item', 'def', 'param').length === 1 &&
    idents(model, 'total', 'def', 'variable').length === 1 &&
    idents(model, 'MAX_SIZE', 'def', 'variable').length === 1 &&
    idents(model, 'MAX_SIZE', 'def', 'variable')[0].cls === 'const',
    JSON.stringify(model.definitions.map((t) => `${t.text}:${t.kind}`)),
  )
  const addCall = jump(model, source, 'add("apple")', 0)
  check('Python method call jumps to the method', addCall && addCall.line === 10 && addCall.kind === 'function', JSON.stringify(addCall && { line: addCall.line }))
  const itemUse = jump(model, source, 'item', source.indexOf('count +') - 40)
  check('Python parameter use inside method resolves', itemUse && itemUse.line === 10 && itemUse.kind === 'param', JSON.stringify(itemUse && { line: itemUse.line, kind: itemUse.kind }))
  const attr = jump(model, source, 'items', source.indexOf('len(self.items)') + 8)
  check('Python self.attr resolves to its assignment', attr && attr.line === 8 && attr.kind === 'property', JSON.stringify(attr && { line: attr.line, kind: attr.kind }))
  const klass = jump(model, source, 'Store("x")', 0)
  check('Python class instantiation jumps to the class', klass && klass.line === 5 && klass.kind === 'type', JSON.stringify(klass && { line: klass.line, kind: klass.kind }))
  const builtin = jump(model, source, 'print(value)', 0)
  check('Python builtins resolve to nothing in the same file', builtin === null)
  const classes = new Set(model.lines.flatMap((parts) => parts.filter((p) => typeof p === 'object').map((p) => p.cls)))
  check('Python highlights decorator-free defs, builtins, properties and variables', ['kw', 'str', 'fn', 'var', 'prop', 'type', 'builtin', 'const'].every((c) => classes.has(c)), [...classes].join(','))
}
{
  const js = '/* block start\n * still comment\n */\nconst text = `line one\n${"code"} line two`\nfunction real() { return 1 }\n'
  const model = lang.highlightModelFor(js, 'js')
  check('JS block comments and template literals keep state across lines', model.lines[1].every((p) => typeof p === 'object' && p.cls === 'com') && model.lines[3].some((p) => p.cls === 'kw') && model.lines[4].every((p) => typeof p === 'object' && p.cls === 'str'))
  check('JS multiline states still round-trip', modelText(model) === js)
  check('JS function after stateful tokens is still a definition', idents(model, 'real', 'def', 'function').length === 1)
}
{
  const source = [
    'package main',
    'import "fmt"',
    'type Point struct {',
    '\tX int',
    '\tY int',
    '}',
    'func add(a int, b int) int {',
    '\treturn a + b',
    '}',
    'func (p *Point) Move(dx, dy int) int {',
    '\tvalue := add(p.X, dx)',
    '\ttotal := value + dy',
    '\tfmt.Println(total)',
    '\treturn total',
    '}',
    '',
  ].join('\n')
  const model = lang.highlightModelFor(source, 'go')
  check('Go model round-trips', modelText(model) === source)
  check('Go func, receiver, params, struct fields and := locals are classified',
    idents(model, 'add', 'def', 'function').length === 1 &&
    idents(model, 'Move', 'def', 'function').length === 1 &&
    idents(model, 'p', 'def', 'param').length === 1 &&
    idents(model, 'dx', 'def', 'param').length === 1 &&
    idents(model, 'value', 'def', 'variable').length === 1 &&
    idents(model, 'total', 'def', 'variable').length === 1 &&
    idents(model, 'X', 'def', 'property').length === 1,
    JSON.stringify(model.definitions.map((t) => `${t.text}:${t.kind}`)),
  )
  const local = jump(model, source, 'total', source.indexOf('fmt.Println'))
  check('Go := local resolves inside its function', local && local.line === 12 && local.kind === 'variable', JSON.stringify(local && { line: local.line }))
  const field = jump(model, source, 'X', source.indexOf('p.X') + 2)
  check('Go struct field access resolves to its declaration', field && field.line === 4 && field.kind === 'property', JSON.stringify(field && { line: field.line, kind: field.kind }))
  const call = jump(model, source, 'add', source.indexOf('add(p.X'))
  check('Go function call jumps to func', call && call.line === 7 && call.kind === 'function', JSON.stringify(call && { line: call.line }))
}
{
  const source = [
    'struct Point {',
    '    x: i32,',
    '    y: i32,',
    '}',
    'fn add(a: i32, b: i32) -> i32 {',
    '    let sum = a + b;',
    '    sum',
    '}',
    'impl Point {',
    '    fn move_by(&self, dx: i32) -> i32 {',
    '        let total = add(self.x, dx);',
    '        println!("{}", total);',
    '        total',
    '    }',
    '}',
    '',
  ].join('\n')
  const model = lang.highlightModelFor(source, 'rust')
  check('Rust model round-trips', modelText(model) === source)
  check('Rust fn, fields, let locals, lifetimes/keywords and macros are classified',
    idents(model, 'add', 'def', 'function').length === 1 &&
    idents(model, 'move_by', 'def', 'function').length === 1 &&
    idents(model, 'sum', 'def', 'variable').length === 1 &&
    idents(model, 'total', 'def', 'variable').length === 1 &&
    idents(model, 'x', 'def', 'property').length === 1 &&
    idents(model, 'dx', 'def', 'param').length === 1 &&
    model.idents.some((t) => t.text === 'println' && t.cls === 'builtin') &&
    model.idents.some((t) => t.text === 'i32' && t.cls === 'type'),
    JSON.stringify(model.definitions.map((t) => `${t.text}:${t.kind}`)),
  )
  const local = jump(model, source, 'total', source.indexOf('println!'))
  check('Rust let local resolves', local && local.line === 11 && local.kind === 'variable', JSON.stringify(local && { line: local.line }))
  const field = jump(model, source, 'x', source.indexOf('self.x') + 5)
  check('Rust self.field resolves to struct field', field && field.line === 2 && field.kind === 'property', JSON.stringify(field && { line: field.line, kind: field.kind }))
  const fn = jump(model, source, 'add', source.indexOf('add(self.x'))
  check('Rust function call resolves to fn', fn && fn.line === 5 && fn.kind === 'function', JSON.stringify(fn && { line: fn.line }))
  const lifetime = lang.highlightModelFor("fn pick<'a>(x: &'a str) -> &'a str { x }", 'rust')
  check('Rust lifetimes stay separate from char literals', lifetime.lines[0].some((p) => typeof p === 'object' && p.text === "'a") && modelText(lifetime) === "fn pick<'a>(x: &'a str) -> &'a str { x }")
}
{
  const source = [
    'public class Greeter {',
    '    private String prefix = "Hi";',
    '    public Greeter(String prefix) {',
    '        this.prefix = prefix;',
    '    }',
    '    public String greet(String name) throws Exception {',
    '        String message = prefix + name;',
    '        return helper(message);',
    '    }',
    '    private String helper(String text) {',
    '        return text.trim();',
    '    }',
    '}',
    '',
  ].join('\n')
  const model = lang.highlightModelFor(source, 'java')
  check('Java model round-trips', modelText(model) === source)
  check('Java class/fields/constructor/methods/params are classified',
    idents(model, 'Greeter', 'def', 'type').length === 1 &&
    idents(model, 'Greeter', 'def', 'function').length === 1 &&
    idents(model, 'prefix', 'def', 'property').length === 1 &&
    idents(model, 'prefix', 'def', 'param').length === 1 &&
    idents(model, 'greet', 'def', 'function').length === 1 &&
    idents(model, 'message', 'def', 'variable').length === 1 &&
    idents(model, 'helper', 'def', 'function').length === 1 &&
    model.idents.some((t) => t.text === 'String' && t.cls === 'type'),
    JSON.stringify(model.definitions.map((t) => `${t.text}:${t.kind}`)),
  )
  const helper = jump(model, source, 'helper(message)', 0)
  check('Java helper call resolves to its method', helper && helper.line === 10 && helper.kind === 'function', JSON.stringify(helper && { line: helper.line }))
  const field = jump(model, source, 'prefix', source.indexOf('prefix + name'))
  check('Java field use is not shadowed by another method parameter', field && field.line === 2 && field.kind === 'property', JSON.stringify(field && { line: field.line, kind: field.kind }))
  const trim = jump(model, source, 'text.trim', 0)
  check('Java variable use resolves to its local declaration', trim && trim.line === 10 && trim.kind === 'param', JSON.stringify(trim && { line: trim.line, kind: trim.kind }))
}
{
  const source = '#include <vector>\nint add(int a, int b) { return a + b; }\nint main() {\n  std::vector<int> values;\n  const char *label = "sum";\n  int total = add(1, 2);\n  return total;\n}\n'
  const model = lang.highlightModelFor(source, 'cpp')
  check('C++ model round-trips', modelText(model) === source)
  check('C++ preprocessor, template type, pointer declarator and function are classified',
    model.lines[0].every((p) => typeof p === 'object' && p.cls === 'meta') &&
    idents(model, 'add', 'def', 'function').length === 1 &&
    idents(model, 'values', 'def', 'variable').length === 1 &&
    idents(model, 'label', 'def', 'variable').length === 1 &&
    idents(model, 'total', 'def', 'variable').length === 1 &&
    model.idents.some((t) => t.text === 'vector' && t.cls === 'type'),
    JSON.stringify(model.definitions.map((t) => `${t.text}:${t.kind}`)),
  )
  const add = jump(model, source, 'add(1, 2)', 0)
  check('C++ function call jumps to its definition', add && add.line === 2 && add.kind === 'function', JSON.stringify(add && { line: add.line }))
  const total = jump(model, source, 'total', source.indexOf('return total'))
  check('C++ local resolves inside main', total && total.line === 6 && total.kind === 'variable', JSON.stringify(total && { line: total.line }))
  const ct = lang.highlightModelFor('int main() {\n  const char *p = NULL;\n  return 0;\n}\n', 'c')
  check('C uses its own keyword/type table', ct.idents.some((t) => t.text === 'NULL' && t.literal === true) && idents(ct, 'p', 'def', 'variable').length === 1)
}
{
  const source = '<!DOCTYPE html>\n<!-- card -->\n<div id="card" class="card wide" data-count=\'2\'>\n  <h1 class="title">Hello &amp; welcome</h1>\n  <img src="a.png" alt="x" />\n  <script>const notHighlightedAsJs = 1</script>\n</div>\n'
  const model = lang.highlightModelFor(source, 'html')
  check('markup model round-trips', modelText(model) === source)
  const flat = model.lines.flat()
  const objs = flat.filter((p) => typeof p === 'object')
  check('markup highlights doctype, comments, tags, attributes, values and entities',
    objs.some((p) => p.cls === 'meta' && p.text.startsWith('<!DOCTYPE')) &&
    objs.some((p) => p.cls === 'com' && p.text.includes('card')) &&
    objs.filter((p) => p.cls === 'tag').map((p) => p.text).join(',') === 'div,h1,h1,img,script,script,div' &&
    objs.some((p) => p.cls === 'attr' && p.text === 'data-count') &&
    objs.some((p) => p.cls === 'str' && p.text === '"card wide"') &&
    objs.some((p) => p.cls === 'num' && p.text === '&amp;'),
    objs.map((p) => p.cls + ':' + p.text).join(' | '),
  )
}
{
  const source = ':root {\n  --main-color: #336699;\n  --gap: 10px;\n}\n.card, #hero > a:hover {\n  display: flex;\n  margin: calc(var(--gap) * 2);\n  color: var(--main-color);\n  background-color: rgb(10, 20, 30) !important;\n  font-size: 14px;\n}\n'
  const model = lang.highlightModelFor(source, 'css')
  check('CSS model round-trips', modelText(model) === source)
  check('CSS selects properties, functions, variables, units, colours and selectors',
    idents(model, 'main-color', 'def', 'property').length === 1 &&
    idents(model, 'gap', 'ref', 'property').length === 1 &&
    idents(model, 'calc', 'ref', 'function').length === 1 &&
    idents(model, 'display', 'def', undefined).length === 0 &&
    model.idents.some((t) => t.text === 'display' && t.cls === 'prop') &&
    model.idents.some((t) => t.text === 'font-size' && t.cls === 'prop') &&
    model.idents.some((t) => t.text === 'px' && t.cls === 'num') &&
    model.idents.some((t) => t.text === 'card' && t.cls === 'tag') &&
    model.lines[1].some((p) => typeof p === 'object' && p.cls === 'num' && p.text === '#336699'),
    JSON.stringify(model.idents.map((t) => `${t.text}:${t.cls}:${t.role || ''}`)),
  )
  const ref = jump(model, source, 'main-color', source.lastIndexOf('main-color'))
  check('SCSS/CSS custom property reference resolves to its definition', ref && ref.line === 2 && ref.kind === 'property', JSON.stringify(ref && { line: ref.line }))
}
{
  const json = '{\n  "name": "dsh-ide",\n  "version": 1,\n  "private": true,\n  "items": [1, 2, null]\n}\n'
  const jm = lang.highlightModelFor(json, 'json')
  const jobjs = jm.lines.flat().filter((p) => typeof p === 'object')
  check('JSON keys are properties while string values stay strings', jobjs.filter((p) => p.cls === 'prop').map((p) => p.text).join(',') === '"name","version","private","items"' && jobjs.some((p) => p.cls === 'str' && p.text === '"dsh-ide"') && jobjs.some((p) => p.cls === 'num' && p.text === '1'))
  check('JSON round-trips', modelText(jm) === json)
  const yaml = 'name: dsh-ide\nenabled: true\nscripts:\n  - name: build\n    run: pnpm build\nnested:\n  key-with-dash: "value"\n'
  const ym = lang.highlightModelFor(yaml, 'yaml')
  check('YAML keys (including dashed/list keys) are properties and booleans are constants',
    idents(ym, 'key-with-dash', 'def', 'property').length === 1 &&
    idents(ym, 'name', 'def', 'property').length === 2 &&
    ym.idents.some((t) => t.text === 'true' && t.cls === 'const' && t.literal) &&
    modelText(ym) === yaml,
    JSON.stringify(ym.idents.map((t) => `${t.text}:${t.cls}:${t.role || ''}`)),
  )
}
{
  const source = '#!/usr/bin/env bash\nAPP_NAME="dsh"\ngreet() {\n  local target="$1"\n  backup=$target\n  echo "$target from ${APP_NAME}"\n}\nfunction deploy {\n  for host in web1 web2; do\n    greet "$host"\n  done\n}\ndeploy\n'
  const model = lang.highlightModelFor(source, 'shell')
  check('shell model round-trips', modelText(model) === source)
  check('shell functions, locals, assignments and loop variables are classified',
    idents(model, 'APP_NAME', 'def', 'variable').length === 1 &&
    idents(model, 'greet', 'def', 'function').length === 1 &&
    idents(model, 'target', 'def', 'variable').length === 1 &&
    idents(model, 'deploy', 'def', 'function').length === 1 &&
    idents(model, 'host', 'def', 'variable').length === 1 &&
    idents(model, 'greet', 'ref', 'function').length === 1 &&
    model.idents.some((t) => t.text === 'echo' && t.cls === 'builtin'),
    JSON.stringify(model.idents.map((t) => `${t.text}:${t.cls}:${t.role || ''}`)),
  )
  const call = jump(model, source, 'greet "$host"', 0)
  check('shell function call resolves to its declaration', call && call.line === 3 && call.kind === 'function', JSON.stringify(call && { line: call.line }))
  const target = lang.findDefinitionAt(model, source.indexOf('$target', source.indexOf('backup=')) + 1)
  check('shell $variable resolves to its assignment', target && target.line === 4 && target.kind === 'variable', JSON.stringify(target && { line: target.line }))
}
{
  const ps = 'function Get-Total {\n  param($first, [int]$second)\n  $sum = $first + $second\n  Write-Host $sum\n  return $sum\n}\nGet-Total 1 2\n'
  const model = lang.highlightModelFor(ps, 'powershell')
  check('PowerShell round-trips and classifies functions/params/variables/cmdlets',
    modelText(model) === ps &&
    idents(model, 'Get-Total', 'def', 'function').length === 1 &&
    idents(model, '$first', 'def', 'param').length === 1 &&
    idents(model, '$sum', 'def', 'variable').length === 1 &&
    model.idents.some((t) => t.text === 'Write-Host' && t.cls === 'builtin'),
    JSON.stringify(model.idents.map((t) => `${t.text}:${t.cls}:${t.role || ''}`)),
  )
  const call = jump(model, ps, 'Get-Total', ps.lastIndexOf('Get-Total'))
  check('PowerShell user command resolves to function', call && call.line === 1 && call.kind === 'function', JSON.stringify(call && { line: call.line }))
}
{
  const sql = "CREATE TABLE users (id INT PRIMARY KEY, name VARCHAR(80));\nSELECT count(*), u.name FROM users u WHERE u.id = 1 AND u.name IS NOT NULL;\nCREATE FUNCTION total_price(qty INT) RETURNS INT AS $$ BEGIN RETURN qty; END; $$ LANGUAGE plpgsql;\nSELECT total_price(2);\n"
  const model = lang.highlightModelFor(sql, 'sql')
  check('SQL round-trips and is case-insensitive for keywords/types/functions',
    modelText(model) === sql &&
    model.idents.some((t) => t.text.toLowerCase() === 'select' && t.cls === 'kw') &&
    model.idents.some((t) => t.text.toLowerCase() === 'varchar' && t.cls === 'type') &&
    model.idents.some((t) => t.text.toLowerCase() === 'count' && t.cls === 'builtin') &&
    idents(model, 'users', 'def', 'type').length === 1 &&
    idents(model, 'total_price', 'def', 'function').length === 1,
    JSON.stringify(model.definitions.map((t) => `${t.text}:${t.kind}`)),
  )
  const fn = jump(model, sql, 'total_price', sql.lastIndexOf('total_price'))
  check('SQL user function call resolves to CREATE FUNCTION name', fn && fn.line === 3 && fn.kind === 'function', JSON.stringify(fn && { line: fn.line }))
}
{
  const big = new Array(1200).fill(0).map((_, i) => `let value${i} = ${i + 1}`).join('\n')
  const t0 = Date.now()
  const model = lang.highlightModelFor(big, 'js')
  const elapsed = Date.now() - t0
  check('1200-line JS document tokenises within a sane startup budget', model.lines.length === 1200 && elapsed < 2500 && idents(model, 'value1199', 'def', 'variable').length === 1, `${elapsed}ms`)
  check('model cache returns the identical object for unchanged text and language', lang.highlightModelFor(big, 'js') === model)
}
{
  const bindings = lang.hlImportBindings(
    "import React, { useState as state, useEffect } from 'react'\nimport * as path from './path-utils'\nconst { readFile: read, join } = require('node:fs')\nconst lib = require('../lib/helpers')\nexport function local() {}\n",
    'ts',
  )
  const want = (local, source, imported) =>
    bindings.get(local) && bindings.get(local).source === source && bindings.get(local).imported === imported
  check('JS/TS import bindings cover default, aliased named, namespace and require forms',
    want('React', 'react', 'default') &&
    want('state', 'react', 'useState') &&
    want('useEffect', 'react', 'useEffect') &&
    want('path', './path-utils', '*') &&
    want('read', 'node:fs', 'readFile') &&
    want('join', 'node:fs', 'join') &&
    want('lib', '../lib/helpers', 'default') &&
    bindings.size === 7,
    JSON.stringify([...bindings.entries()]),
  )
  const py = lang.hlImportBindings('from .utils import helper as h, SIZE\nfrom . import models\nimport pkg.sub as s\nfrom pkg.core import (\n  Engine,\n  run as start,\n)\n', 'python')
  const pyWant = (local, source, imported) => py.get(local) && py.get(local).source === source && py.get(local).imported === imported
  check('Python import bindings cover relative, parenthesised and aliased forms',
    pyWant('h', '.utils', 'helper') &&
    pyWant('SIZE', '.utils', 'SIZE') &&
    pyWant('models', '.', 'models') &&
    pyWant('s', 'pkg.sub', '*') &&
    pyWant('Engine', 'pkg.core', 'Engine') &&
    pyWant('start', 'pkg.core', 'run'),
    JSON.stringify([...py.entries()]),
  )
  const jsCandidates = lang.hlImportCandidateFiles('D:\\proj\\src\\main.ts', './utils', 'ts', 'D:\\proj', 'utils')
  check('TS relative import candidates resolve extension and index files',
    jsCandidates.includes('D:\\proj\\src\\utils.ts') &&
    jsCandidates.includes('D:\\proj\\src\\utils.tsx') &&
    jsCandidates.includes('D:\\proj\\src\\utils\\index.ts') &&
    lang.hlImportCandidateFiles('D:\\proj\\src\\main.js', 'react', 'js', 'D:\\proj', 'x').length === 0,
    JSON.stringify(jsCandidates),
  )
  const pyCandidates = lang.hlImportCandidateFiles('/proj/app/main.py', '.utils', 'python', '/proj', 'utils')
  const pyRoot = lang.hlImportCandidateFiles('/proj/app/main.py', 'pkg.utils', 'python', '/proj', 'utils')
  check('Python import candidates resolve relative and workspace-root modules',
    pyCandidates.includes('/proj/app/utils.py') &&
    pyCandidates.includes('/proj/app/utils/__init__.py') &&
    pyRoot.includes('/proj/pkg/utils.py') &&
    pyRoot.includes('/proj/pkg/utils/__init__.py'),
    JSON.stringify({ pyCandidates, pyRoot }),
  )
  const target = lang.highlightModelFor('export function helper(value: number) {\n  return value + 1\n}\nexport const VERSION = 1\n', 'ts')
  const def = lang.hlDefinitionNamed(target, 'helper', 'function')
  check('named definition lookup returns a cross-file target position', def && def.line === 1 && def.col === 17 && def.kind === 'function', JSON.stringify(def))
  check('named definition lookup returns null for a missing export', lang.hlDefinitionNamed(target, 'absent', null) === null)
  const defaultSource = 'export default function Widget() {\n  return 1\n}\n'
  const defaultModel = lang.highlightModelFor(defaultSource, 'js')
  const defaultDef = lang.hlDefaultExportDefinition(defaultSource, defaultModel, 'function')
  check('default export resolves to its named function declaration', defaultDef && defaultDef.name === 'Widget' && defaultDef.line === 1, JSON.stringify(defaultDef))
  const reexportSource = 'function helper() { return 2 }\nexport { helper as default }\n'
  const reexportModel = lang.highlightModelFor(reexportSource, 'js')
  const reexportDef = lang.hlDefaultExportDefinition(reexportSource, reexportModel, 'function')
  check('export { name as default } resolves through the named declaration', reexportDef && reexportDef.name === 'helper', JSON.stringify(reexportDef))
  {
    // Exercise the generated worker bundle in-process: post a request, hydrate
    // its structured-clone shape, and verify the result matches the main builder.
    const workerSource = fs.readFileSync(path.join(__dirname, '..', 'language-worker.js'), 'utf8')
    const sandbox = { self: { postMessage(message) { sandbox.received = message } } }
    vm.runInNewContext(workerSource, sandbox)
    const source = 'class Box {\n  read(value) { return value + 1 }\n}\nconst box = new Box()\nbox.read(2)\n'
    sandbox.self.onmessage({ data: { id: 41, text: source, lang: 'js' } })
    const hydrate = load('language-worker', {}, ['hydrateLanguageModel'])
    const viaWorker = sandbox.received && sandbox.received.ok
      ? hydrate.hydrateLanguageModel(sandbox.received.model, source)
      : null
    const viaMain = lang.highlightModelFor(source, 'js')
    check('generated language worker returns a hydratable model identical to the main builder',
      viaWorker && sandbox.received.id === 41 && viaWorker.lineHtml.length === viaMain.lines.length &&
        !('idents' in sandbox.received.model) && !('lines' in sandbox.received.model) &&
        viaWorker.lineHtml.every((html, index) => html === lang.hlRowHtml(viaMain.lines[index])) &&
        lang.modelDefinitions(viaWorker).length === viaMain.definitions.length &&
        lang.hlTokenAt(viaWorker, source.indexOf('read(2)')).text === 'read' &&
        jump(viaWorker, source, 'read(2)').line === 2,
      JSON.stringify({ received: Boolean(viaWorker), defs: viaWorker && lang.modelDefinitions(viaWorker).length }))
    sandbox.self.onmessage({ data: { id: 42, text: '$count = 1\nWrite-Host $count\n', lang: 'powershell' } })
    const psModel = sandbox.received && sandbox.received.ok
      ? hydrate.hydrateLanguageModel(sandbox.received.model, '$count = 1\nWrite-Host $count\n')
      : null
    check('compact worker tokens keep language-specific symbol names (PowerShell $count)',
      psModel &&
        (lang.findDefinitionAt(psModel, '$count = 1\nWrite-Host $count\n'.lastIndexOf('$count')) || {}).line === 1,
      JSON.stringify({ ok: Boolean(psModel) }))
  }
  const imported = lang.highlightModelFor('from .utils import helper\n', 'python')
  const binding = imported.definitions.find((d) => d.text === 'helper')
  check('Python import bindings are marked as import definitions, not real local functions', binding && binding.kind === 'import', binding && binding.kind)
  const rowParts = lang.highlightModelFor('const tag = "<b>&"\n', 'js').lines[0]
  const rowHtml = lang.hlRowHtml(rowParts)
  check('fast row HTML escapes source markup and uses themed token classes',
    rowHtml === '<span class="dide-tk-kw">const</span> <span class="dide-tk-var">tag</span> = <span class="dide-tk-str">"&lt;b&gt;&amp;"</span>',
    rowHtml,
  )
  check('row HTML is cached on the tokenised line', lang.hlRowHtml(rowParts) === rowHtml && rowParts.html === rowHtml)
  check('scroll hot path uses cached innerHTML rows and idle row prefetch',
    /row\.innerHTML = hlRowHtml\(prepared !== undefined \? prepared : highlightParts\(text, language\)\)/.test(code) &&
      /const EDITOR_PREFETCH_AHEAD = 320/.test(code) &&
      /window\.requestIdleCallback\(step, \{ timeout: 180 \}\)/.test(code) &&
      /scheduleRowPrefetch\(rowNodes, gutterNodes, first, last, totalWindowLines\)/.test(code) &&
      /cancelRowPrefetch\(\)/.test(code),
  )
  check('prefetch stays directional, yields during gestures and minimap skips idle scroll redraws',
    /const EDITOR_PREFETCH_AHEAD = 320/.test(code) &&
      /const EDITOR_PREFETCH_BACK = 96/.test(code) &&
      /const EDITOR_WINDOW_OVERSCAN = 64/.test(code) &&
      /const EDITOR_WINDOW_HYST = 24/.test(code) &&
      /Math\.max\(16, EDITOR_SCROLL_QUIET_MS - sinceScroll\)/.test(code) &&
      /const direction = scrollDirRef\.current < 0 \? -1 : 1/.test(code) &&
      /const phases = direction < 0 \? \[before, after\] : \[after, before\]/.test(code) &&
      /scrollDirRef\.current = top > prevTop \? 1 : -1/.test(code) &&
      /if \(!force && !minimapHoverRef\.current && !minimapDragRef\.current\) return/.test(code) &&
      /syncMinimap\(node, true\)/.test(code),
  )
}

console.log('\n--- incremental scroll window ---')
{
  const slide = load('window-slide', {}, ['slideLayerWindow']).slideLayerWindow
  class MiniNode {
    constructor(tag, doc) {
      this.tagName = tag
      this.ownerDocument = doc
      this.childNodes = []
      this.parentNode = null
      this.style = { height: '' }
    }
    get firstChild() { return this.childNodes[0] || null }
    get lastChild() { return this.childNodes[this.childNodes.length - 1] || null }
    get nextSibling() {
      if (!this.parentNode) return null
      const list = this.parentNode.childNodes
      return list[list.indexOf(this) + 1] || null
    }
    get previousSibling() {
      if (!this.parentNode) return null
      const list = this.parentNode.childNodes
      const at = list.indexOf(this)
      return at > 0 ? list[at - 1] : null
    }
    appendChild(node) {
      if (node.isFragment) {
        const kids = node.childNodes.slice()
        for (const kid of kids) { kid.parentNode = null; this.appendChild(kid) }
        node.childNodes.length = 0
        return node
      }
      if (node.parentNode) node.parentNode.removeChild(node)
      node.parentNode = this
      this.childNodes.push(node)
      return node
    }
    insertBefore(node, before) {
      if (node.isFragment) {
        const kids = node.childNodes.slice()
        node.childNodes.length = 0
        for (const kid of kids) { kid.parentNode = null; this.insertBefore(kid, before) }
        return node
      }
      if (!before) return this.appendChild(node)
      if (node === before) return node
      if (node.parentNode) node.parentNode.removeChild(node)
      const at = this.childNodes.indexOf(before)
      if (at < 0) throw new Error('insertBefore: reference is not a child')
      this.childNodes.splice(at, 0, node)
      node.parentNode = this
      return node
    }
    removeChild(node) {
      const at = this.childNodes.indexOf(node)
      if (at < 0) throw new Error('removeChild: not a child')
      this.childNodes.splice(at, 1)
      node.parentNode = null
      return node
    }
    replaceChildren(...nodes) {
      for (const child of this.childNodes) child.parentNode = null
      this.childNodes = []
      for (const node of nodes) this.appendChild(node)
    }
  }
  class MiniDocument {
    createElement(tag) { return new MiniNode(tag, this) }
    createDocumentFragment() {
      const node = new MiniNode('#fragment', this)
      node.isFragment = true
      return node
    }
  }
  const doc = new MiniDocument()
  const total = 1200
  const nodes = new Map()
  const nodeAt = (index) => {
    if (!nodes.has(index)) {
      const node = doc.createElement('div')
      node.rowIndex = index
      nodes.set(index, node)
    }
    return nodes.get(index)
  }
  const mount = (container, first, last) => {
    container.replaceChildren()
    for (let index = first; index < last; index += 1) container.appendChild(nodeAt(index))
  }
  const expected = (first, last) => {
    const list = []
    for (let index = first; index < last; index += 1) list.push('row:' + index)
    return list.join('|')
  }
  const matches = (container, first, last) => {
    const got = container.childNodes.map((n) => 'row:' + n.rowIndex)
    return got.join('|') === expected(first, last) &&
      new Set(container.childNodes).size === container.childNodes.length &&
      container.childNodes.every((n) => n.parentNode === container)
  }
  const container = doc.createElement('div')
  let first = 0
  let last = 220
  mount(container, first, last)
  let allOk = matches(container, first, last)
  const moves = [
    [70, 290], [170, 390], [350, 580], [500, 740], [690, 920], [850, 1080],
    [950, 1120], [1000, 1200], [1050, 1200], [1000, 1180], [900, 1100],
    [700, 920], [500, 720], [300, 520], [100, 320], [0, 220], [0, 150],
    [10, 170], [0, 160], [40, 200],
  ]
  const failures = []
  for (const [nextFirst, nextLast] of moves) {
    const moved = slide(container, first, last, nextFirst, nextLast, total, nodeAt, doc)
    if (!moved || !matches(container, nextFirst, nextLast)) failures.push(`${first}-${last} -> ${nextFirst}-${nextLast} moved=${moved}`)
    first = nextFirst
    last = nextLast
  }
  check('downward, upward and edge-clamped slides keep exact row order in the virtual viewport', allOk && failures.length === 0, failures.join('; '))
  // Hundreds of small wheel-size moves in both directions, including bouncing
  // around the top and bottom clamps.
  mount(container, 0, 220)
  first = 0
  last = 220
  let cursor = 0
  let stressOk = true
  for (let step = 0; step < 400; step += 1) {
    cursor = Math.max(0, Math.min(total - 180, cursor + ((step % 37 < 23) ? 7 : -11)))
    const nextFirst = cursor
    const nextLast = Math.min(total, cursor + 220)
    const overlap = nextFirst < last && nextLast > first
    if (!overlap) continue
    const moved = slide(container, first, last, nextFirst, nextLast, total, nodeAt, doc)
    if (!moved) {
      // A direction reversal inside the same frame can be an expansion on both
      // sides; the real painter falls back to a full rebuild there.
      mount(container, nextFirst, nextLast)
    }
    if (!matches(container, nextFirst, nextLast)) { stressOk = false; break }
    first = nextFirst
    last = nextLast
  }
  check('400 mixed-direction wheel moves never corrupt the mounted window', stressOk)
  // A discontiguous jump or an expansion on both sides is rejected before any
  // DOM mutation so the fallback can rebuild safely.
  mount(container, 100, 300)
  const before = container.childNodes.map((n) => 'r' + n.rowIndex).join('|')
  const jump = slide(container, 100, 300, 400, 600, total, nodeAt, doc)
  const expand = slide(container, 100, 300, 50, 350, total, nodeAt, doc)
  const after = container.childNodes.map((n) => 'r' + n.rowIndex).join('|')
  check('discontiguous and two-sided moves fall back without touching the DOM', jump === false && expand === false && before === after)
  check('row nodes are reused across slides instead of recreated', nodes.get(150) === nodeAt(150) && container.childNodes.some((n) => n.rowIndex === 150))
  check('painter uses incremental slide before falling back to full rebuild',
    /const moveOk = slideLayerWindow\(/.test(code) &&
      /slid = slideLayerWindow\(/.test(code) &&
      /if \(slid\) \{/.test(code) &&
      /const stale = direction > 0 \? prefetch\.afterEnd < last \+ 32/.test(code) &&
      /if \(!prefetch\.active \|\| prefetch\.dir !== direction \|\| stale\)/.test(code) &&
      /first = Math\.max\(0, firstVisible - EDITOR_WINDOW_OVERSCAN\)/.test(code) &&
      !/nearEdge/.test(code),
  )
  check('highlight and gutter are transform-positioned virtual viewports (no spacer or scrollTop sync)',
    /function slideLayerWindow\(container, oldFirst, oldLast, newFirst, newLast, total, nodeAt, doc\)/.test(code) &&
      /container\.childNodes\.length !== oldLast - oldFirst/.test(code) &&
      /const localTop = top - first \* EDITOR_LINE_H/.test(code) &&
      /const moveNext = 'translate3d\(' \+ -left \+ 'px,' \+ -localTop \+ 'px,0\)'/.test(code) &&
      /const gutterNext = 'translate3d\(0px,' \+ -localTop \+ 'px,0\)'/.test(code) &&
      !/highlight\.scrollTop = top/.test(code.slice(code.indexOf('const paintLayers ='), code.indexOf('paintLayersRef.current = paintLayers'))) &&
      /\.dide-gutter-inner\{will-change:transform\}/.test(code) &&
      /\.dide-hl-move\{[^}]*will-change:transform/.test(code),
  )
}

console.log('\n--- native reading surface ---')
{
  const reader = load('reader-window', {}, ['readerWindowFor'])
  const start = reader.readerWindowFor(0, 800, 10000, null)
  check('first paint mounts visible rows plus overscan, not the document',
    start.first === 0 && start.last > 40 && start.last <= 45 + 2 * 64 + 2 && start.needsUpdate === true,
    JSON.stringify(start))
  const inside = reader.readerWindowFor(400, 800, 10000, start)
  check('wheel steps inside the band do no DOM work (hysteresis keeps the window)',
    inside.first === start.first && inside.last === start.last && inside.needsUpdate === false,
    JSON.stringify(inside))
  check('top and bottom edges count as slack instead of recentring every wheel step',
    reader.readerWindowFor(20, 800, 10000, start).needsUpdate === false,
    JSON.stringify(reader.readerWindowFor(20, 800, 10000, start)))
  const nearEdge = reader.readerWindowFor(1600, 800, 10000, start)
  check('approaching an edge recentres the band instead of sliding every frame',
    nearEdge.needsUpdate === true && nearEdge.first === 15 && nearEdge.last === 184,
    JSON.stringify(nearEdge))
  const bottom = reader.readerWindowFor(999999, 800, 10000, nearEdge)
  check('bottom clamps to the last row and keeps total height stable',
    bottom.last === 10000 && bottom.first === 10000 - 1 - 64 && bottom.needsUpdate === true,
    JSON.stringify(bottom))
  check('a further wheel step at the bottom keeps the same tail band',
    reader.readerWindowFor(999999, 800, 10000, bottom).needsUpdate === false)
  const small = reader.readerWindowFor(0, 800, 12, null)
  check('short files mount every row and never overflow',
    small.first === 0 && small.last === 12 && reader.readerWindowFor(0, 800, 12, small).needsUpdate === false)

  const line = load('doc-line', {}, ['docLineText'])
  const normal = { text: 'a\nbb\nccc', rows: ['a', 'bb', 'ccc'], starts: [0, 2, 5] }
  const plain = { text: 'a\nbb\nccc\n', rows: [], starts: [0, 2, 5, 9] }
  check('docLineText serves highlighted rows and slices plainMode lines on demand',
    line.docLineText(normal, 1) === 'bb' && line.docLineText(plain, 1) === 'bb' && line.docLineText(plain, 3) === '' &&
      line.docLineText(plain, 99) === '' && line.docLineText({ text: 'x', rows: [], starts: [] }, 0) === '')

  check('reading surface is one native scroller with padding placeholders',
    /className: 'dide-read'/.test(code) &&
      /content\.style\.paddingTop = 8 \+ first \* READER_ROW_H/.test(code) &&
      /content\.style\.paddingBottom = 8 \+ Math\.max\(0, total - last\) \* READER_ROW_H/.test(code) &&
      /\.dide-read\{grid-area:1\/1;[^}]*overflow:auto/.test(code) &&
      !/readerRef\.current\.scrollTop\s*=/.test(code.slice(code.indexOf('const paintReader'), code.indexOf('readerPaintRef.current = paintReader'))) &&
      /const win = readerWindowFor\(top, box\.clientHeight, total, st\)/.test(code) &&
      /if \(win\.needsUpdate && !st\.pending\)/.test(code),
  )
  check('textarea stays mounted for undo history but is hidden while reading',
    /' dide-textarea-hidden'/.test(code) &&
      /\.dide-textarea-hidden\{display:none\}/.test(code) &&
      /if \(!editingRef\.current\) return/.test(code) &&
      /if \(findStore\.get\(\)\.open \|\| gotoStore\.get\(\)\.open\) return/.test(code) &&
      /className: 'dide-read'/.test(code),
  )
  check('plainMode drops the second full-text layer and lets the textarea show its own text',
    /editing && !plainMode\s*\?\s*h\(\s*'pre'/.test(code) &&
      /' dide-textarea-visible'/.test(code) &&
      /\.dide-code > \.dide-textarea\.dide-textarea-visible\{color:var\(--dide-label\);-webkit-text-fill-color:currentColor\}/.test(code) &&
      !/dide-hl dide-hl-plain/.test(code),
  )
  check('whole-document tokenisation is deferred to idle and skipped during scrolling',
    /requestIdleCallback\(run, \{ timeout: 1400 \}\)/.test(code) &&
      /delay = window\.setTimeout\(schedule, inputActive \? 700 : 260\)/.test(code) &&
      /const quietFor = nowMs\(\) - scrollPulseRef\.current/.test(code) &&
      /if \(quietFor < EDITOR_SCROLL_QUIET_MS\)/.test(code) &&
      /const cachedModel = modelCacheRef\.current\.get\(doc\)/.test(code) &&
      /modelCacheRef\.current\.set\(doc, \{ language: language, model: model \}\)/.test(code) &&
      /bumpLanguageModel\(\)/.test(code),
  )
  check('editing surface only recentres on an edge (hysteresis), keeping the prefetch handoff',
    /firstVisible >= w\.first \+ EDITOR_WINDOW_HYST/.test(code) &&
      /lastVisible <= w\.last - EDITOR_WINDOW_HYST/.test(code) &&
      /const moveOk = slideLayerWindow\(/.test(code) &&
      /scheduleRowPrefetch\(rowNodes, gutterNodes, first, last, totalWindowLines\)/.test(code),
  )
  check('clicking reading text enters editing with the exact caret; losing focus returns to reading',
    /const hit = readerAt\(node, event\.clientX, event\.clientY\)/.test(code) &&
      /beginEditAt\(hit\)/.test(code) &&
      /const readerAt = \(scroller, clientX, clientY\) =>/.test(code) &&
      /caretRangeFromPoint/.test(code) &&
      /leaveEditing\(\)/.test(code) &&
      /editRequestStore\.set\(\{ path: null \}\)/.test(code) &&
      /const editRequestStore = createStore\(\{ path: null, start: 0, end: 0, nonce: 0 \}\)/.test(code),
  )
  check('editor scrollbar is the scroller native bar in the 10px gutter, not a JS-synced thumb',
    /\.dide-read::-webkit-scrollbar,\.dide-textarea::-webkit-scrollbar\{width:10px;height:0\}/.test(code) &&
      /\.dide-read::-webkit-scrollbar-thumb,\.dide-textarea::-webkit-scrollbar-thumb\{[^}]*border:2px solid transparent;border-radius:6px;background-clip:padding-box/.test(code) &&
      /\.dide-read:hover::-webkit-scrollbar-thumb,\.dide-read:focus::-webkit-scrollbar-thumb/.test(code) &&
      /\.dide-read::-webkit-scrollbar-thumb:hover,\.dide-textarea::-webkit-scrollbar-thumb:hover/.test(code) &&
      !/\.dide-read\{[^}]*scrollbar-width:none/.test(code) &&
      !/scroll-timeline-name:--dide-scroll/.test(code) &&
      !/dide-vscroll-follow/.test(code) &&
      !/timeline-scope:--dide-scroll/.test(code) &&
      !/h\(VScroll, \{[^}]*readerRef/.test(code) &&
      /h\(VScroll, \{ targetRef: treeRef, flag: root \|\| '', version: treeVersion \}\)/.test(code) &&
      /thumb\.style\.transform = 'translateY\(' \+ top \+ 'px\)'/.test(code),
  )
  check('single click on a symbol jumps to its definition on the reading surface and highlights it',
    /const onReaderClick = async \(hit\) =>/.test(code) &&
      /await jumpToDefinitionAt\(hit\.offset, \{\s*surface: 'read',\s*quiet: true,\s*allowSelf: false,\s*isCancelled,/.test(code) &&
      /const jumped = await jumpToDefinitionAt\(hit\.offset, \{/.test(code) &&
      /if \(jumped \|\| seq !== readerClickSeqRef\.current\) return/.test(code) &&
      /if \(!readerRef\.current \|\| readerStateRef\.current\.path !== path\) return/.test(code) &&
      /beginEditAt\(hit\)/.test(code),
  )
  check('go-to-definition selects the definition identifier and flashes its line on both surfaces',
    /const jumpToDefinitionAt = async \(offset, options\) =>/.test(code) &&
      /const surface = opts\.surface === 'read' \? 'read' : 'edit'/.test(code) &&
      /const sameToken =/.test(code) &&
      /target\.token\.start === token\.start && target\.token\.end === token\.end/.test(code) &&
      /if \(!allowSelf && token && sameToken\) return false/.test(code) &&
      /requestLineReveal\(current\.path, target\.line, target\.col, target\.col \+ nameLength, surface\)/.test(code) &&
      /requestLineReveal\(external\.path, external\.line, external\.col, external\.col \+ nameLength, surface\)/.test(code) &&
      /const offset = lineColumnToOffset\(tab\.text, line, reveal\.col\)/.test(code) &&
      /node\.setSelectionRange\(offset, endOffset\)/.test(code) &&
      /setFlash\(\{\s*key: reveal\.nonce,\s*path: tab\.path,\s*top: 8 \+ \(line - 1\) \* EDITOR_LINE_H - node\.scrollTop,?\s*\}\)/.test(code) &&
      /if \(!reveal \|\| !reveal\.path \|\| reveal\.surface === 'read'\) return/.test(code) &&
      /if \(!reveal \|\| !reveal\.path \|\| reveal\.surface !== 'read'\) return/.test(code) &&
      /revealReaderAt\(node, reveal\)/.test(code) &&
      /selectReaderText\(rowEl, startCol, endCol\)/.test(code) &&
      /const rowEl = node\.querySelector\('\.dide-read-row\[data-line="' \+ rowIndex \+ '"\]'\)/.test(code) &&
      /setFlash\(\{ key: request\.nonce, path: tab\.path, top: 8 \+ rowIndex \* READER_ROW_H - node\.scrollTop \}\)/.test(code),
  )
  check('reveal request carries the end column and target surface; flash band is styled and fades',
    /const revealStore = createStore\(\{ path: null, line: 1, col: 1, endCol: null, surface: 'edit', nonce: 0 \}\)/.test(code) &&
      /function requestLineReveal\(path, line, col, endCol, surface\)/.test(code) &&
      /endCol: Number\.isFinite\(end\) && end > startCol \? end : null/.test(code) &&
      /surface: surface === 'read' \? 'read' : 'edit'/.test(code) &&
      /function selectReaderText\(rowEl, start, end\)/.test(code) &&
      /document\.createTreeWalker\(rowEl, NodeFilter\.SHOW_TEXT\)/.test(code) &&
      /selection\.addRange\(range\)/.test(code) &&
      /\.dide-code\{[^}]*position:relative/.test(code) &&
      /\.dide-reveal-flash\{[^}]*height:20px;pointer-events:none/.test(code) &&
      /@keyframes dide-reveal-flash\{0%\{opacity:1\}65%\{opacity:1\}100%\{opacity:0\}\}/.test(code) &&
      /className: 'dide-reveal-flash'/.test(code),
  )
}

console.log('\n--- virtual tree window ---')
const treeWin = load('tree-window', {}, ['flattenTreeEntries', 'treeWindowFor', 'TREE_ROW_H'])
{
  const root = 'C:\\repo'
  const entries = {
    [root]: [
      { name: 'a', path: root + '\\a', dir: true },
      { name: 'b', path: root + '\\b', dir: false },
    ],
    [root + '\\a']: [
      { name: 'c', path: root + '\\a\\c', dir: false },
      { name: 'd', path: root + '\\a\\d', dir: true },
    ],
    [root + '\\a\\d']: [{ name: 'e', path: root + '\\a\\d\\e', dir: false }],
  }
  const flat = treeWin.flattenTreeEntries(root, entries, {
    [root]: true,
    [root + '\\a']: true,
    [root + '\\a\\d']: false,
  })
  check('tree flattening includes only expanded descendants with the right depth',
    flat.map((row) => row.entry.name + '@' + row.depth).join(',') === 'a@0,c@1,d@1,b@0',
    flat.map((row) => row.entry.name + '@' + row.depth).join(','))
  const cyclic = { [root]: [{ name: 'loop', path: root, dir: true }] }
  check('tree flattening tolerates a self-referential expanded entry',
    treeWin.flattenTreeEntries(root, cyclic, { [root]: true }).length === 1)
  const win = treeWin.treeWindowFor(2 + 500 * treeWin.TREE_ROW_H, 600, 5000)
  check('tree window mounts a bounded band around the visible rows',
    win.start > 450 && win.start < 500 && win.end > 520 && win.end < 560 && win.end - win.start < 80,
    JSON.stringify(win))
  check('empty trees produce an empty window', treeWin.treeWindowFor(0, 600, 0).start === 0 && treeWin.treeWindowFor(0, 600, 0).end === 0)
}

console.log('\n--- regression hardening ---')
{
  check('background reload rechecks dirty state and version after the disk read',
    /async function reloadTab\(path, expectedVersion\)/.test(code) &&
      /live\.version !== expectedVersion \|\| isDirty\(live\)/.test(code) &&
      /reloadTab\(activePath, changed\[0\]\.version\)/.test(code),
  )
  check('file watcher cleanup aborts the in-flight request and invalidates the run',
    /function stopFileWatch\(\)/.test(code) &&
      /ctx\.effect\(\(\) => \(\) => stopFileWatch\(\)\)/.test(code) &&
      /watchRun \+= 1/.test(code),
  )
  check('openIde and workspace switches reject stale async results',
    /let openRequest = 0/.test(code) &&
      /const stillCurrent = \(\) => token === openRequest && uiStore\.get\(\)\.open/.test(code) &&
      /openRequest \+= 1/.test(code) &&
      /if \(token !== workspaceSwitchToken\) return/.test(code),
  )
  check('reading-surface typing is blocked on read-only and truncated tabs',
    /if \(!isWritable\(tab\)\) return/.test(code),
  )
  check('terminal polling pauses while hidden/closed and drag commits height once',
    /if \(!state\.open \|\| state\.activeId !== session\.id\) return -1/.test(code) &&
      /if \(termRef\.current\) termRef\.current\.style\.height = next \+ 'px'/.test(code) &&
      /addEventListener\('pointercancel', up\)/.test(code),
  )
  check('language worker client handles replies, load errors and fallback',
    /function requestHighlightModel\(text, lang\)/.test(code) &&
      /new Worker\(LANGUAGE_WORKER_URL\)/.test(code) &&
      /hydrateLanguageModel\(message\.model, item\.text\)/.test(code) &&
      /if \(!worker\) return Promise\.resolve\(highlightModelFor\(text, lang\)\)/.test(code) &&
      /languageModelInflight && languageModelInflight\.text === text && languageModelInflight\.lang === lang/.test(code),
  )
  check('reading text can be selected by dragging without losing click navigation',
    /const onReaderMouseUp = \(event\) =>/.test(code) &&
      /if \(moved \|\| \(hasSelection && !press\.jump\)\) return/.test(code) &&
      /onMouseUp: onReaderMouseUp/.test(code),
  )
}

console.log(`\nfeature tests: ${passed} passed, ${failures.length} failed`)
if (failures.length) {
  for (const name of failures) console.log('  failed: ' + name)
  process.exit(1)
}
