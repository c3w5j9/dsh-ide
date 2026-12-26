// GENERATED FILE - edit src/*.js, then run `npm run build`.
// One section per file; the build concatenates them into this single factory
// scope and verifies the declared dependencies between sections.
window.__ModuleLoader__.load({
  id: '@local/dsh-ide',
  factory(require) {
    // Diagnostics: report every stage to the host half so a silent client-side
    // failure lands in the host log file instead of a DevTools console nobody
    // reads. Only failures and DEBUG builds are posted.
    // DEBUG is off in normal use: the probes below dump layout and style
    // snapshots that are only worth their bandwidth while developing.
    const DEBUG = false
    function report(stage, detail) {
      if (!DEBUG && !/fail|error|miss/i.test(String(stage))) return
      try {
        fetch('/dsh-ide/fs/log', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ stage, detail: detail ? String(detail && detail.stack ? detail.stack : detail) : '', at: new Date().toISOString() }),
        }).catch(() => {})
      } catch (ignored) {
        // diagnostics must never break the plugin
      }
    }
    report('factory-enter')

    const React = require('react')
    const h = React.createElement

    const API = '/dsh-ide/fs'
    // Client context captured in apply(); optional services are looked up with
    // get() so the plugin still runs where a service is absent.
    let clientCtx = null

    /* ------------------------------------------------------------------ i18n */

    // Copy ships inline instead of being fetched: the bundle has no JSON import
    // and the first paint cannot wait for a round trip. `locale/*.json` keeps the
    // plugin metadata (title / description / detail); this table is the UI half.
    // Keys are grouped by surface and `{name}` placeholders are filled by t().
    const STRINGS = {
      zh: {
        'common.close': '关闭',
        'common.cancel': '取消',
        'common.untitledRoot': '未绑定工作目录',
        'toggle.label': 'IDE 模式 (Ctrl+Shift+I)',
        'toggle.exit': '退出 IDE',
        'topbar.reload': '重载',
        'topbar.reloadHint': '重载客户端以加载最新代码（Ctrl+Alt+R）；IDE 会自动回到打开状态',
        'topbar.openFolderHint': '选择文件夹：已有工作区就切换，没有就新建',
        'topbar.openWorkspaceHint': '打开已有工作区（会话一起切过去）',
        'topbar.pathHint': '{path}\n点击可直接编辑路径',
        'resize.tree': '拖拽调整文件树宽度',
        'resize.chat': '拖拽调整会话宽度',
        'resize.suffix': '，双击复位',
        'tree.newEntryHint': '新建文件 / 文件夹（右键行可重命名、删除）',
        'tree.hideHidden': '隐藏隐藏文件',
        'tree.showHidden': '显示隐藏文件',
        'tree.refresh': '刷新',
        'tree.splitHint': '拖拽调整文件树与搜索结果的占比',
        'tree.loading': '加载中…',
        'tree.openSessionFirst': '打开一个会话后再进入 IDE',
        'search.nameOnly': '只匹配文件名',
        'search.case': '区分大小写',
        'search.regex': '正则表达式',
        'search.placeholderName': '搜索文件名…',
        'search.placeholderContent': '搜索文件内容…',
        'search.nameLabel': '文件名',
        'search.contentLabel': '搜索内容…',
        'search.metaFiles': '{files} 个文件 · 扫描 {scanned} 个',
        'search.metaHits': '{hits} 处匹配 · {groups} 个文件 · 扫描 {scanned} 个',
        'search.timedOut': '扫描到时间上限，结果可能不完整',
        'search.truncated': '部分目录未扫描（文件数或深度上限）',
        'tab.reveal': '在文件树中定位',
        'tab.closeOthers': '关闭其他（{count}）',
        'tab.closeAll': '全部关闭',
        'tab.toPreview': '切换到预览',
        'tab.toEdit': '切换到编辑',
        'tab.find': '文件内查找 (Ctrl+F)',
        'tab.save': '保存 (Ctrl+S)',
        'tab.saveAll': '全部保存 (Ctrl+Alt+S)',
        'tab.revert': '还原到已保存版本',
        'tab.dirty': '未保存',
        'tab.stale': '磁盘已变',
        'tab.readOnly': '只读',
        'tab.preview': '预览',
        'tab.draftFailed': '草稿未备份',
        'tab.noFile': '未打开文件',
        'find.placeholder': '在文件内查找（Enter 下一个，Shift+Enter 上一个）',
        'find.prev': '上一个 (Shift+Enter)',
        'find.next': '下一个 (Enter)',
        'find.close': '关闭查找 (Esc)',
        'find.toggleReplace': '查找与替换 (Ctrl+H)',
        'find.replacePlaceholder': '替换为…（Enter 替换并找下一个）',
        'find.replace': '替换',
        'find.replaceAll': '全部替换',
        'goto.placeholder': '跳到行[:列]，例如 120 或 120:8',
        'goto.go': '跳转',
        'image.zoomOut': '缩小 (滚轮)',
        'image.zoomIn': '放大 (滚轮)',
        'image.fitHint': '适应窗口 (双击图片)',
        'image.fit': '适应',
        'pdf.zoomHint': '缩放到 {value}%',
        'image.binary': '二进制文件不可见',
        'docx.empty': '文档没有可显示的正文',
        'docx.images': '文档含 {count} 个图片/图形，当前只显示文字与表格',
        'docx.truncated': '内容过长，已截断显示',
        'sheet.empty': '这张表是空的',
        'sheet.truncated': '工作表过大，已截断显示',
        'banner.stale': '磁盘上的文件已改变（可能是会话里的修改）。',
        'banner.reload': '重新载入',
        'banner.keep': '保留当前内容',
        'banner.plainMode': '大文件：已关闭逐行语法高亮以保证流畅（编辑与保存正常）',
        'banner.truncated': '文件共 {total}MB，仅加载前 {loaded}MB（只读预览）',
        'banner.previewClipped': '预览只渲染前 {lines} 行（点眼睛切回编辑看全文）',
        'banner.encoding': '{encoding} 编码：已按该编码解码显示；写回会改变文件编码，因此本标签只读',
        'banner.renderError': 'IDE 渲染出错：{message}',
        'status.caret': '行 {line}，列 {col}',
        'status.lines': '共 {count} 行',
        'status.chars': '{count} 字符',
        'status.selected': '选中 {value}',
        'status.image': '图片',
        'status.binary': '二进制',
        'status.indent': '空格: 2',
        'status.busy': '处理中…',
        'status.plain': '纯文本',
        'status.draftSaved': '草稿已备份',
        'welcome.pickFolder': '用顶栏选择一个文件夹',
        'welcome.emptyFolder': '这个文件夹还是空的。右侧输入第一条消息就会在这个目录里开始工作，也可以点上面的按钮换一个文件夹。',
        'welcome.pickFile': '从左侧选一个文件开始编辑，或者用下面的入口快速开始。',
        'welcome.openFolder': '打开文件夹',
        'welcome.openWorkspace': '打开工作区',
        'welcome.recent': '最近打开',
        'welcome.quickOpen': '快速打开',
        'welcome.shortcuts': '快捷操作',
        'welcome.tip': '左栏顶部可直接搜索文件内容；minimap 的视口块只在悬浮时出现；顶栏路径点一下就能编辑。',
        'keys.toggle': '开关 IDE',
        'keys.save': '保存当前标签',
        'keys.find': '文件内查找',
        'keys.replace': '文件内查找替换',
        'keys.goto': '跳转到行:列',
        'keys.gotoDef': '跳到函数 / 变量的定义',
        'keys.saveAll': '保存全部改动',
        'keys.reload': '重载客户端',
        'keys.tab': '两格缩进',
        'keys.terminal': '开关编辑器下面的终端',
        'editor.gotoDefHint': 'Ctrl + 点击，或把光标放在函数/变量上按 F12：跳到定义',
        'editor.readHint': '点击函数、变量跳到定义并高亮；点击其他文本进入编辑。Ctrl + 点击跳到定义，F12 跳到光标处的定义',
        // Terminal drawer: this plugin's own pty, rendered by a vendored xterm.
        'term.title': '终端',
        'term.hint': '显示/隐藏编辑器下面的终端（Ctrl+J）',
        'term.starting': '正在启动终端…',
        'term.failed': '终端出错：{error}',
        'term.resizeHint': '上下拖动调整终端高度',
        'term.new': '新建',
        'term.newHint': '再开一个终端，原来那个继续跑',
        'term.untitled': '终端',
        'term.exited': '已退出',
        'term.closeOne': '关闭这个终端',
        'term.close': '隐藏',
        'term.closeHint': '关闭这个终端并收起抽屉（Ctrl+J）',
      'term.noBox': '终端容器没有高度，布局被挡住了；点「新建」重试',
        'picker.title': '选择文件夹',
        'picker.loading': '读取中…',
        'picker.empty': '没有子文件夹',
        'picker.use': '使用此文件夹',
        'picker.busy': '切换中…',
        'picker.newSession': '（新会话）',
        'picker.noSessions': '这个工作区还没有会话',
        'picker.noWorkspaces': '还没有工作区。用「打开文件夹」选一个目录，会自动登记为工作区。',
        'picker.workspaceCount': '{count} 个工作区 · 点会话直接打开',
        'picker.indexing': '建立索引…',
        'picker.noMatch': '没有匹配的文件',
        'picker.openFirst': '先打开一个工作区',
        'picker.fileCount': '{count} 个文件 · Ctrl+P',
        'picker.truncated': '已达索引上限，部分文件未列出',
        'picker.pathPlaceholder': '按文件名跳转（↑↓ 选择，Enter 打开，Esc 关闭）',
        'picker.collapse': '收起会话',
        'picker.expand': '展开会话',
        'picker.workspaceRow': '{path}\n点击打开该工作区最近的会话',
        'menu.openInIde': '在 IDE 中打开',
        'menu.newFile': '新建文件',
        'menu.newFolder': '新建文件夹',
        'menu.rename': '重命名',
        'menu.remove': '删除',
        'dialog.closeDirty': '{name} 有未保存的改动，仍要关闭吗？',
        'dialog.closeTabsDirty': '{count} 个标签有未保存的修改，仍要关闭吗？',
        'dialog.exitDirty': '{count} 个文件有未保存的修改，仍要退出 IDE 吗？',
        'dialog.reloadDirty': '{count} 个文件还有未保存的修改。草稿会自动备份，仍要重载吗？',
        'dialog.reloadDraftFailed': '{count} 个草稿未能写入本地备份，重载后会丢失这些修改。仍要继续吗？',
        'dialog.revertDirty': '放弃 {name} 中未保存的改动，还原到已保存版本？',
        'dialog.switchWorkspace': '切换工作区会关闭当前标签，未保存的改动会丢失。继续？',
        'dialog.switchSession': '切换会话会关闭当前标签，未保存的改动会丢失。继续？',
        'dialog.switchFolder': '切换目录会关闭当前标签，未保存的改动会丢失。继续？',
        'dialog.newFolderName': '新文件夹名称',
        'dialog.newFileName': '新文件名',
        'dialog.newFolderDefault': '新建文件夹',
        'dialog.rename': '重命名为',
        'dialog.remove': '删除 {name}？会移到回收站，30 秒内可撤销。',
        'msg.opening': '打开 {name} …',
        'msg.saved': '已保存 {name}',
        'msg.draftRestored': '已从草稿恢复 {name} 的未保存修改（备份于 {time}）',
        'msg.noDirty': '没有未保存的改动',
        'msg.saveAllDone': '已保存 {saved} 个文件',
        'msg.saveAllPartial': '已保存 {saved} 个文件，{failed} 个失败',
        'msg.reverted': '已将 {name} 还原到已保存版本',
        'msg.replacedOne': '已替换 1 处',
        'msg.replacedAll': '已替换 {count} 处',
        'msg.replaceNone': '没有可替换的匹配项',
        'msg.gotoInvalid': '行号格式无效，请输入“行”或“行:列”',
        'msg.noDefinition': '没有找到 {name} 的定义',
        'msg.noDefinitionHere': '这里没有可跳转的函数或变量',
        'msg.foundDefinition': '已跳到 {name} 的定义（第 {line} 行）',
        'msg.truncated': '文件较大，仅读取了前 {loaded}MB（共 {total}MB）',
        'msg.binaryHidden': '二进制文件不可见：{name}',
        'msg.legacyDoc': '{name} 是旧版二进制格式，无法预览（仅 .docx 可预览）',
        'msg.pdfTooLarge': 'PDF 过大（{size}MB），超过 24MB 上限',
        'msg.docxFailed': '无法预览 {name}：{error}',
        'msg.docxNeedsRestart': '宿主还是旧版本，没有 .docx 预览接口：重启 DSH 后生效',
        'msg.docxTruncated': '文档很长，只显示了前面一部分',
        'msg.sheetFailed': '无法预览 {name}：{error}',
        'msg.sheetNeedsRestart': '宿主还是旧版本，没有表格预览接口：重启 DSH 后生效',
        'msg.sheetTruncated': '表格较大，只显示了前面一部分',
        'msg.legacySheet': '{name} 是旧版 .xls 格式，无法预览（.xlsx 才支持）',
        'msg.htmlNeedsRestart': '宿主还未加载 HTML 预览服务：重启 DSH 后再打开，当前先显示源码',
        'msg.openFailed': '打开失败：{error}',
        'msg.imageFailed': '打开图片失败：{error}',
        'msg.created': '已创建 {name}',
        'msg.createFailed': '创建失败：{error}',
        'msg.removeFailed': '删除失败（目录需为空）：{error}',
        'msg.dirFailed': '目录读取失败：{error}',
        'msg.reloaded': '已重新载入 {name}',
        'msg.reloadFailed': '重新载入失败：{error}',
        'msg.switchedFolder': '已切换目录：{title}',
        'msg.createdWorkspace': '已新建工作区：{title}',
        'msg.switchedWorkspace': '已切换到工作区：{title}',
        'msg.switchFailed': '切换目录失败：{error}',
        'msg.switched': '已切换到：{label}',
        'msg.alreadyThere': '已在该会话：{title}',
        'msg.openingWorkspace': '正在打开工作区：{title}',
        'msg.openingSession': '正在打开会话：{title}',
        'msg.newSessionOf': '{title} 的新会话',
        'msg.workspaceUnavailable': '工作区目录不可用：{path}（{error}）',
        'msg.rootFailed': '工作目录解析失败：{error}',
        'msg.noUiWorkspace': '已切换到 {label}，但当前版本没有 uiWorkspace，会话未切换',
        'msg.noWorkspaceId': '{title}（未拿到工作区 id，会话未切换）',
        'msg.locateFailed': '无法在 IDE 中定位：{path}',
        'msg.truncatedLocked': '{name} 只读取了前 {loaded}MB，已禁止写回',
        'msg.notInTree': '{name} 不在当前工作区',
        'msg.encodingReadOnly': '该文件是 {encoding} 编码，保存会改变编码，已禁止写入',
        'msg.staleWarn': '{name} 在磁盘上已被改动，再次保存将覆盖',
        'msg.saveFailed': '保存失败：{error}',
        'msg.saveNotText': '{name} 不是文本文件，没有可保存的内容',
        'msg.saveTooLarge': '{name} 加上 JSON 转义超过 9MB 写入上限，无法保存',
        'msg.noSessionRoot': '这个会话没有可用的工作目录；用顶栏「打开文件夹」选一个目录再继续',
        'msg.searchFailed': '搜索失败：{error}',
        'msg.followFailed': '切换失败：{error}',
        'msg.renamed': '已重命名为 {name}',
        'msg.renameFailed': '重命名失败：{error}',
        'msg.trashed': '已删除 {name}（可撤销）',
        'msg.undo': '撤销',
        'msg.undone': '已恢复 {name}',
        'msg.undoFailed': '恢复失败：{error}',
        'msg.undoHint': '把刚删除的项放回原位（30 秒内有效）',
        'msg.hostOutdated': 'Host 半还是旧版（没有 /trash），重启 DSH 后删除才可用',
        'msg.indexFailed': '索引失败：{error}',
        'msg.imageTooLarge': '图片过大（{size}MB），超过 24MB 上限',
        'msg.buildNewer': '有新构建 {rev}，点右上角「重载」生效',
        'msg.pickFolderFailed': '打开文件夹失败：{error}，请用内置浏览器选择',
        'err.noOpenWorkspace': '当前版本没有 openWorkspace',
        'err.noOpenSession': '当前版本没有 openSession',
      },
      en: {
        'common.close': 'Close',
        'common.cancel': 'Cancel',
        'common.untitledRoot': 'No workspace',
        'toggle.label': 'IDE mode (Ctrl+Shift+I)',
        'toggle.exit': 'Exit IDE',
        'topbar.reload': 'Reload',
        'topbar.reloadHint': 'Reload the client to pick up new code (Ctrl+Alt+R); the IDE reopens by itself',
        'topbar.openFolderHint': 'Pick a folder: switch to its workspace, or create one',
        'topbar.openWorkspaceHint': 'Open an existing workspace (the session comes along)',
        'topbar.pathHint': '{path}\nClick to edit the path',
        'resize.tree': 'Drag to resize the file tree',
        'resize.chat': 'Drag to resize the conversation',
        'resize.suffix': ', double-click to reset',
        'tree.newEntryHint': 'New file / folder (right-click a row to rename or delete)',
        'tree.hideHidden': 'Hide dot files',
        'tree.showHidden': 'Show dot files',
        'tree.refresh': 'Refresh',
        'tree.splitHint': 'Drag to balance the tree and the results',
        'tree.loading': 'Loading…',
        'tree.openSessionFirst': 'Open a session first, then enter the IDE',
        'search.nameOnly': 'Match file names only',
        'search.case': 'Match case',
        'search.regex': 'Regular expression',
        'search.placeholderName': 'Search file names…',
        'search.placeholderContent': 'Search file contents…',
        'search.nameLabel': 'File name',
        'search.contentLabel': 'Search contents…',
        'search.metaFiles': '{files} files · {scanned} scanned',
        'search.metaHits': '{hits} matches · {groups} files · {scanned} scanned',
        'search.timedOut': 'Scan hit its time limit; results may be partial',
        'search.truncated': 'Some folders were not scanned (file/depth limit)',
        'tab.reveal': 'Reveal in file tree',
        'tab.closeOthers': 'Close others ({count})',
        'tab.closeAll': 'Close all',
        'tab.toPreview': 'Switch to preview',
        'tab.toEdit': 'Switch to editing',
        'tab.find': 'Find in file (Ctrl+F)',
        'tab.save': 'Save (Ctrl+S)',
        'tab.saveAll': 'Save all (Ctrl+Alt+S)',
        'tab.revert': 'Revert to saved',
        'tab.dirty': 'Unsaved',
        'tab.stale': 'Changed on disk',
        'tab.readOnly': 'Read only',
        'tab.preview': 'Preview',
        'tab.draftFailed': 'Draft not backed up',
        'tab.noFile': 'No file open',
        'find.placeholder': 'Find in file (Enter next, Shift+Enter previous)',
        'find.prev': 'Previous (Shift+Enter)',
        'find.next': 'Next (Enter)',
        'find.close': 'Close find (Esc)',
        'find.toggleReplace': 'Find and replace (Ctrl+H)',
        'find.replacePlaceholder': 'Replace with… (Enter replaces and finds next)',
        'find.replace': 'Replace',
        'find.replaceAll': 'Replace all',
        'goto.placeholder': 'Go to line[:column], e.g. 120 or 120:8',
        'goto.go': 'Go',
        'image.zoomOut': 'Zoom out (wheel)',
        'image.zoomIn': 'Zoom in (wheel)',
        'image.fitHint': 'Fit to window (double-click)',
        'image.fit': 'Fit',
        'pdf.zoomHint': 'Zoom to {value}%',
        'image.binary': 'Binary file, nothing to show',
        'docx.empty': 'No body text to show',
        'docx.images': 'The document has {count} image(s); only text and tables are drawn',
        'docx.truncated': 'Content truncated for display',
        'sheet.empty': 'This sheet is empty',
        'sheet.truncated': 'Sheet truncated for display',
        'banner.stale': 'The file changed on disk (the session may have edited it).',
        'banner.reload': 'Reload',
        'banner.keep': 'Keep my version',
        'banner.plainMode': 'Large file: per-line highlighting is off to stay responsive (editing and saving still work)',
        'banner.truncated': '{total}MB total, first {loaded}MB loaded (read-only preview)',
        'banner.previewClipped': 'Preview draws the first {lines} lines only (switch to edit with the eye button for the rest)',
        'banner.encoding': 'Encoding: {encoding} — decoded for display. Saving would re-encode the file, so this tab is read-only.',
        'banner.renderError': 'IDE render failed: {message}',
        'status.caret': 'Ln {line}, Col {col}',
        'status.lines': '{count} lines',
        'status.chars': '{count} chars',
        'status.selected': 'Sel {value}',
        'status.image': 'Image',
        'status.binary': 'Binary',
        'status.indent': 'Spaces: 2',
        'status.busy': 'Working…',
        'status.plain': 'Plain text',
        'status.draftSaved': 'Draft backed up',
        'welcome.pickFolder': 'Pick a folder in the top bar',
        'welcome.emptyFolder': 'This folder is empty. Send the first message on the right to start working here, or pick another folder above.',
        'welcome.pickFile': 'Pick a file on the left, or start from one of the entries below.',
        'welcome.openFolder': 'Open folder',
        'welcome.openWorkspace': 'Open workspace',
        'welcome.recent': 'Recent',
        'welcome.quickOpen': 'Quick open',
        'welcome.shortcuts': 'Shortcuts',
        'welcome.tip': 'Search file contents from the top of the left column; the minimap viewport block appears on hover; click the path to edit it.',
        'keys.toggle': 'Toggle IDE',
        'keys.save': 'Save current tab',
        'keys.find': 'Find in file',
        'keys.replace': 'Find and replace in file',
        'keys.goto': 'Go to line:column',
        'keys.gotoDef': 'Go to definition of a function / variable',
        'keys.saveAll': 'Save all changes',
        'keys.reload': 'Reload client',
        'keys.tab': 'Two-space indent',
        'keys.terminal': 'Toggle the terminal under the editor',
        'editor.gotoDefHint': 'Ctrl+Click, or put the caret on a function / variable and press F12 to go to its definition',
        'editor.readHint': 'Click a function or variable to jump to its definition and highlight it; click other text to edit. Ctrl+Click goes to definition; F12 jumps to the definition under the caret',
        'term.title': 'Terminal',
        'term.hint': 'Show or hide the terminal under the editor (Ctrl+J)',
        'term.starting': 'Starting the terminal…',
        'term.failed': 'Terminal error: {error}',
        'term.resizeHint': 'Drag to resize the terminal',
        'term.new': 'New',
        'term.newHint': 'Start another terminal; the others keep running',
        'term.untitled': 'Terminal',
        'term.exited': 'Exited',
        'term.closeOne': 'Close this terminal',
        'term.close': 'Hide',
        'term.closeHint': 'Close this terminal and collapse the drawer (Ctrl+J)',
      'term.noBox': 'The terminal box has no height (layout is blocked); press New to retry',
        'picker.title': 'Pick a folder',
        'picker.loading': 'Loading…',
        'picker.empty': 'No subfolders',
        'picker.use': 'Use this folder',
        'picker.busy': 'Switching…',
        'picker.newSession': '(new session)',
        'picker.noSessions': 'This workspace has no sessions yet',
        'picker.noWorkspaces': 'No workspaces yet. Pick a folder with "Open folder" and it is registered automatically.',
        'picker.workspaceCount': '{count} workspaces · click a session to open it',
        'picker.indexing': 'Indexing…',
        'picker.noMatch': 'No matching files',
        'picker.openFirst': 'Open a workspace first',
        'picker.fileCount': '{count} files · Ctrl+P',
        'picker.truncated': 'Index limit reached; some files are not listed',
        'picker.pathPlaceholder': 'Jump to a file (↑↓ to move, Enter to open, Esc to close)',
        'picker.collapse': 'Collapse sessions',
        'picker.expand': 'Expand sessions',
        'picker.workspaceRow': '{path}\nOpen the most recent session of this workspace',
        'menu.openInIde': 'Open in IDE',
        'menu.newFile': 'New file',
        'menu.newFolder': 'New folder',
        'menu.rename': 'Rename',
        'menu.remove': 'Delete',
        'dialog.closeDirty': '{name} has unsaved changes. Close it anyway?',
        'dialog.closeTabsDirty': '{count} tabs have unsaved changes. Close them anyway?',
        'dialog.exitDirty': '{count} files have unsaved changes. Leave the IDE anyway?',
        'dialog.reloadDirty': '{count} files have unsaved changes. Drafts are backed up automatically; reload anyway?',
        'dialog.reloadDraftFailed': '{count} draft(s) could not be written to local storage; reloading will lose those edits. Continue anyway?',
        'dialog.revertDirty': 'Discard the unsaved changes in {name} and revert to the saved version?',
        'dialog.switchWorkspace': 'Switching workspaces closes the current tabs and discards unsaved changes. Continue?',
        'dialog.switchSession': 'Switching sessions closes the current tabs and discards unsaved changes. Continue?',
        'dialog.switchFolder': 'Switching folders closes the current tabs and discards unsaved changes. Continue?',
        'dialog.newFolderName': 'Folder name',
        'dialog.newFileName': 'File name',
        'dialog.newFolderDefault': 'new-folder',
        'dialog.rename': 'Rename to',
        'dialog.remove': 'Delete {name}? It moves to the trash and stays undoable for 30 seconds.',
        'msg.opening': 'Opening {name} …',
        'msg.saved': 'Saved {name}',
        'msg.draftRestored': 'Restored unsaved changes in {name} from a draft (backed up at {time})',
        'msg.noDirty': 'Nothing to save',
        'msg.saveAllDone': 'Saved {saved} file(s)',
        'msg.saveAllPartial': 'Saved {saved} file(s), {failed} failed',
        'msg.reverted': 'Reverted {name} to the saved version',
        'msg.replacedOne': 'Replaced 1 match',
        'msg.replacedAll': 'Replaced {count} matches',
        'msg.replaceNone': 'No matches to replace',
        'msg.gotoInvalid': 'Invalid line number; use "line" or "line:column"',
        'msg.noDefinition': 'No definition found for {name}',
        'msg.noDefinitionHere': 'There is no function or variable to jump from here',
        'msg.foundDefinition': 'Jumped to the definition of {name} (line {line})',
        'msg.truncated': 'Large file: only the first {loaded}MB of {total}MB was read',
        'msg.binaryHidden': 'Cannot show binary file: {name}',
        'msg.legacyDoc': '{name} uses the old binary format and cannot be previewed (only .docx)',
        'msg.pdfTooLarge': 'PDF too large ({size}MB); the cap is 24MB',
        'msg.docxFailed': 'Cannot preview {name}: {error}',
        'msg.docxNeedsRestart': 'This Host predates the .docx endpoint: restart DSH and it will work',
        'msg.docxTruncated': 'Long document; only the first part is shown',
        'msg.sheetFailed': 'Cannot preview {name}: {error}',
        'msg.sheetNeedsRestart': 'This Host predates the spreadsheet endpoint: restart DSH and it will work',
        'msg.sheetTruncated': 'Large sheet; only the first part is shown',
        'msg.legacySheet': '{name} uses the old .xls format and cannot be previewed (only .xlsx)',
        'msg.htmlNeedsRestart': 'This Host predates the HTML preview service: restart DSH, then reopen the file; source is shown for now',
        'msg.openFailed': 'Open failed: {error}',
        'msg.imageFailed': 'Opening the image failed: {error}',
        'msg.created': 'Created {name}',
        'msg.createFailed': 'Create failed: {error}',
        'msg.removeFailed': 'Delete failed (folders must be empty): {error}',
        'msg.dirFailed': 'Reading the folder failed: {error}',
        'msg.reloaded': 'Reloaded {name}',
        'msg.reloadFailed': 'Reload failed: {error}',
        'msg.switchedFolder': 'Switched to folder: {title}',
        'msg.createdWorkspace': 'Created workspace: {title}',
        'msg.switchedWorkspace': 'Switched to workspace: {title}',
        'msg.switchFailed': 'Switching the folder failed: {error}',
        'msg.switched': 'Switched to: {label}',
        'msg.alreadyThere': 'Already in that session: {title}',
        'msg.openingWorkspace': 'Opening workspace: {title}',
        'msg.openingSession': 'Opening session: {title}',
        'msg.newSessionOf': '{title} (new session)',
        'msg.workspaceUnavailable': 'Workspace folder is unavailable: {path} ({error})',
        'msg.rootFailed': 'Could not resolve the working directory: {error}',
        'msg.noUiWorkspace': 'Switched to {label}, but this build has no uiWorkspace, so the session did not move',
        'msg.noWorkspaceId': '{title} (no workspace id, so the session did not move)',
        'msg.locateFailed': 'Cannot locate this file in the IDE: {path}',
        'msg.truncatedLocked': '{name} only loaded its first {loaded}MB, so writing back is disabled',
        'msg.notInTree': '{name} is not in this workspace',
        'msg.encodingReadOnly': 'This file is {encoding}; saving would change its encoding, so writing is disabled',
        'msg.staleWarn': '{name} changed on disk; saving again overwrites it',
        'msg.saveFailed': 'Save failed: {error}',
        'msg.saveNotText': '{name} is not a text file — there is nothing to save',
        'msg.saveTooLarge': '{name} grows past the 9MB write limit once JSON-escaped, so it cannot be saved',
        'msg.noSessionRoot': 'This session has no working directory; use "Open folder" in the top bar to pick one',
        'msg.searchFailed': 'Search failed: {error}',
        'msg.followFailed': 'Switch failed: {error}',
        'msg.renamed': 'Renamed to {name}',
        'msg.renameFailed': 'Rename failed: {error}',
        'msg.trashed': 'Deleted {name} (undo available)',
        'msg.undo': 'Undo',
        'msg.undone': 'Restored {name}',
        'msg.undoFailed': 'Restore failed: {error}',
        'msg.undoHint': 'Put the last deleted entry back (valid for 30 seconds)',
        'msg.hostOutdated': 'The Host half is still the old build (no /trash); restart DSH to delete files',
        'msg.indexFailed': 'Indexing failed: {error}',
        'msg.imageTooLarge': 'Image too large ({size}MB); the cap is 24MB',
        'msg.buildNewer': 'New build {rev} available; click "Reload" in the top bar',
        'msg.pickFolderFailed': 'Opening the folder picker failed: {error}; use the built-in browser',
        'err.noOpenWorkspace': 'this build has no openWorkspace',
        'err.noOpenSession': 'this build has no openSession',
      },
    }

    // The app renders in the document language; anything unknown falls back to
    // Chinese, which is the source language of this table.
    //
    // Resolved on use, not at module evaluation. This bundle is declared
    // `dsh.client.immediately`, so it lands in the boot bootstrap batch, which
    // runs before the Vite shell - and before the locale plugin stamps
    // <html lang> from the saved preference. A snapshot taken here therefore
    // always reads the static "en" of the shipped index.html, which is how a
    // page reload used to flip the whole IDE to English while the app itself
    // stayed Chinese. `documentElement.lang` is only the fallback now: the
    // locale service is the authority, and reading it late also follows a
    // language switch without another reload.
    let langCache = { at: 0, value: 'zh' }

    function activeLang() {
      const now = Date.now()
      // A render walks dozens of keys; one service lookup per half second is
      // enough to follow a language switch.
      if (now - langCache.at < 500) return langCache.value
      let raw = ''
      try {
        const locale = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('locale') : null
        const snapshot = locale && typeof locale.getSnapshot === 'function' ? locale.getSnapshot() : null
        if (snapshot && typeof snapshot.active === 'string') raw = snapshot.active
      } catch {
        /* locale service not mounted yet: fall through to the document */
      }
      if (!raw) {
        try {
          raw = String(
            (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) ||
              (typeof navigator !== 'undefined' && navigator.language) ||
              'zh',
          )
        } catch {
          raw = 'zh'
        }
      }
      const value = String(raw).toLowerCase().startsWith('en') ? 'en' : 'zh'
      langCache = { at: now, value }
      return value
    }

    function t(key, vars) {
      const table = STRINGS[activeLang()] || STRINGS.zh
      const value = table[key] !== undefined ? table[key] : STRINGS.zh[key]
      if (value === undefined) return key
      if (!vars) return value
      return value.replace(/\{(\w+)\}/g, (whole, name) => (vars[name] === undefined ? whole : String(vars[name])))
    }

    /* ------------------------------------------------------------------ store */

    // >>> testable:store-hook
    function createStore(initial) {
      let state = initial
      const listeners = new Set()
      return {
        get: () => state,
        set(patch) {
          state = typeof patch === 'function' ? { ...state, ...patch(state) } : { ...state, ...patch }
          for (const fn of [...listeners]) fn()
        },
        subscribe(fn) {
          listeners.add(fn)
          return () => listeners.delete(fn)
        },
      }
    }

    // `select` is optional. Components that only care about one primitive slice
    // (the tree root, the status message, the search overlay flag) pass a
    // selector so unrelated writes - especially a divider drag updating left /
    // right on every frame - do not re-render their whole subtree.
    //
    // Subscribe through useSyncExternalStore, not useEffect. Panels are mounted
    // in staged frames now; with the old render -> useEffect gap a store write
    // landing between those two phases was missed. That left the file pane
    // showing the previous workspace while the top bar already showed the new
    // root (and the stale tree then requested folders outside the new scope).
    function useStore(store, select) {
      const selectRef = React.useRef(select)
      selectRef.current = select
      const subscribe = React.useCallback((onChange) => store.subscribe(onChange), [store])
      const getSnapshot = React.useCallback(() => {
        const pick = selectRef.current
        return pick ? pick(store.get()) : store.get()
      }, [store])
      return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
    }
    // <<< testable:store-hook

    // The bundle revision this page actually loaded. Shown in the status bar so
    // "did my edit land?" is answerable without a restart or a screenshot.
    const revStore = createStore({ rev: '' })

    const uiStore = createStore({
      open: false,
      sessionId: null,
      root: null,
      left: 268,
      right: 468,
      message: '',
      busy: false,
    })

    const treeStore = createStore({ entries: {}, loading: {}, expanded: {}, hidden: false })

    const editorStore = createStore({ tabs: [], active: null })

    const searchStore = createStore({      query: '',
      results: [],
      scanning: false,
      scanned: 0,
      timedOut: false,
      truncated: false,
      reason: '',
      mode: 'content',
      caseSensitive: false,
      regex: false,
      // Share of the left column given to the tree while results are open.
      treeRatio: 0.45,
    })

    // Shared popup menu (tree rows, tabs) and the Ctrl+P palette.
    const menuStore = createStore({ open: false, x: 0, y: 0, items: [] })
    const paletteStore = createStore({ open: false, query: '', active: 0, files: [], loading: false, truncated: false })

    // Folder picker: browse the disk, then bind the IDE to the chosen directory.
    const pickerStore = createStore({ open: false, path: '', entries: [], loading: false, error: '', busy: false })

    // Workspace menu: workspaces plus their sessions, so opening one is a single
    // click instead of landing on an empty draft.
    const wsStore = createStore({ open: false, items: [], expanded: {} })

    // In-file search & replace (Ctrl+F / Ctrl+H inside the IDE).
    const findStore = createStore({
      open: false,
      query: '',
      index: 0,
      caseSensitive: false,
      replacement: '',
      replaceOpen: false,
      tick: 0,
    })
    // A content-search hit asks the editor to enter edit mode and select an
    // exact range. The editor surface owns when that is applied; the tree only
    // records the request so no DOM polling is needed.
    const editRequestStore = createStore({ path: null, start: 0, end: 0, nonce: 0 })
    // Ctrl+G inline prompt and the cross-component "reveal this line" request
    // used by go-to-line and clickable terminal paths.
    const gotoStore = createStore({ open: false, value: '' })
    const revealStore = createStore({ path: null, line: 1, col: 1, endCol: null, surface: 'edit', nonce: 0 })
    // Last draft-backup outcome, summarised for the status bar.
    const draftStore = createStore({ savedAt: 0, error: '' })
    const caretStore = createStore({ line: 1, col: 1, sel: 0 })
    // Last reversible deletion. The payload lives in the workspace trash on the
    // Host side; this only remembers which entry the user can still put back.
    const undoStore = createStore({ entry: null })
    const headerStore = createStore({ mounted: false })

    /* --------------------------------------------------------------- layout */

    const LAYOUT_KEY = 'dsh-ide:layout'
    const OPEN_FLAG = 'dsh-ide:open'
    // IDE state that must survive closing the mode (and a page reload): which
    // workspace, which tabs, which folders were open, where each scroller sat.
    const STATE_KEY = 'dsh-ide:state'
    const editorScroll = new Map()
    // Reuse the stored entry: scroll handlers run every frame and allocating a
    // fresh {top,left} object for each event was pure GC churn.
    function rememberEditorScroll(path, top, left) {
      if (!path) return
      const saved = editorScroll.get(path)
      if (saved) {
        if (saved.top !== top || saved.left !== left) {
          saved.top = top
          saved.left = left
        }
        return
      }
      editorScroll.set(path, { top: top, left: left })
    }
    // Per-file view positions for everything that is not the source textarea:
    // plain/Markdown/HTML previews, CSV/XLSX sheets, DOCX and image zoom/pan.
    // Path -> { [slot]: { top, left, ... } }; the path key lets rename re-map it.
    const viewMemory = new Map()
    const SCROLL_MEMORY_LIMIT = 200
    const DEFAULT_LEFT = 268
    const DEFAULT_RIGHT = 468
    const MIN_LEFT = 180
    const MIN_RIGHT = 320
    const MIN_MID = 320

    // >>> testable:scroll-store
    function cloneMemoryValue(value) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return null
      const clean = {}
      for (const key of ['top', 'left', 'zoom', 'x', 'y', 'index']) {
        const number = value[key]
        if (typeof number !== 'number' || !Number.isFinite(number)) continue
        clean[key] = Math.max(-1e8, Math.min(1e8, number))
      }
      return Object.keys(clean).length ? clean : null
    }

    function rememberView(path, slot, value) {
      if (typeof path !== 'string' || !path || path.length > 4096) return
      if (typeof slot !== 'string' || !slot || slot.length > 80) return
      const clean = cloneMemoryValue(value)
      if (!clean) return
      const entry = viewMemory.get(path) || {}
      entry[slot] = clean
      // Re-insert so the oldest untouched path is evicted first.
      viewMemory.delete(path)
      viewMemory.set(path, entry)
      while (viewMemory.size > SCROLL_MEMORY_LIMIT) viewMemory.delete(viewMemory.keys().next().value)
    }

    function recallView(path, slot) {
      if (typeof path !== 'string' || !path || typeof slot !== 'string' || !slot) return null
      const entry = viewMemory.get(path)
      return entry ? cloneMemoryValue(entry[slot]) : null
    }

    function snapshotScrollMemory() {
      const editor = []
      for (const [path, value] of [...editorScroll.entries()].slice(-SCROLL_MEMORY_LIMIT)) {
        const clean = cloneMemoryValue(value)
        if (clean) editor.push([path, clean])
      }
      const views = []
      for (const [path, slots] of [...viewMemory.entries()].slice(-SCROLL_MEMORY_LIMIT)) {
        if (!slots || typeof slots !== 'object' || Array.isArray(slots)) continue
        const cleanSlots = {}
        for (const [slot, value] of Object.entries(slots)) {
          if (slot.length > 80) continue
          const clean = cloneMemoryValue(value)
          if (clean) cleanSlots[slot] = clean
        }
        if (Object.keys(cleanSlots).length) views.push([path, cleanSlots])
      }
      return { editor, views }
    }

    function restoreScrollMemory(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return
      if (Array.isArray(snapshot.editor)) {
        for (const pair of snapshot.editor.slice(-SCROLL_MEMORY_LIMIT)) {
          if (!Array.isArray(pair) || typeof pair[0] !== 'string' || !pair[0] || pair[0].length > 4096) continue
          const clean = cloneMemoryValue(pair[1])
          if (!clean) continue
          editorScroll.delete(pair[0])
          editorScroll.set(pair[0], clean)
        }
      }
      if (Array.isArray(snapshot.views)) {
        for (const pair of snapshot.views.slice(-SCROLL_MEMORY_LIMIT)) {
          if (!Array.isArray(pair) || typeof pair[0] !== 'string' || !pair[0] || pair[0].length > 4096) continue
          const slots = pair[1]
          if (!slots || typeof slots !== 'object' || Array.isArray(slots)) continue
          const entry = {}
          for (const [slot, value] of Object.entries(slots)) {
            if (slot.length > 80) continue
            const clean = cloneMemoryValue(value)
            if (clean) entry[slot] = clean
          }
          if (!Object.keys(entry).length) continue
          viewMemory.delete(pair[0])
          viewMemory.set(pair[0], entry)
        }
      }
      while (editorScroll.size > SCROLL_MEMORY_LIMIT) editorScroll.delete(editorScroll.keys().next().value)
      while (viewMemory.size > SCROLL_MEMORY_LIMIT) viewMemory.delete(viewMemory.keys().next().value)
    }

    function remapScrollMemory(remap) {
      for (const key of [...editorScroll.keys()]) {
        const moved = remap(key)
        if (moved === key) continue
        editorScroll.set(moved, editorScroll.get(key))
        editorScroll.delete(key)
      }
      for (const key of [...viewMemory.keys()]) {
        const moved = remap(key)
        if (moved === key) continue
        viewMemory.set(moved, viewMemory.get(key))
        viewMemory.delete(key)
      }
    }
    // <<< testable:scroll-store

    function viewportWidth() {
      if (typeof window === 'undefined') return 1600
      return window.innerWidth || 1600
    }

    function clampWidth(side, value) {
      const ui = uiStore.get()
      const sibling = side === 'left' ? ui.right : ui.left
      const room = viewportWidth() - sibling - MIN_MID - 16
      const min = side === 'left' ? MIN_LEFT : MIN_RIGHT
      const max = Math.max(min, room)
      return Math.round(Math.max(min, Math.min(value, max)))
    }

    // Compressed mode: the middle column must never fall under a third of the
    // width, which is what a narrow window inherits from a layout dragged wide on
    // a big screen. When it would, the split is computed from the available width
    // instead of a constant ratio: the tree needs enough room for a file name, the
    // session column must not swallow the editor.
    const COMPACT_TREE_MIN = 200
    const COMPACT_TREE_MAX = 260
    const COMPACT_CHAT_MIN = 300
    const COMPACT_CHAT_RATIO = 0.42
    const GUTTERS = 14

    function wantsCompact(width, left, right) {
      return width > 0 && (Number(left) || 0) + (Number(right) || 0) > (width * 2) / 3
    }

    function compactWidths(width) {
      const room = Math.max(0, width - GUTTERS)
      const left = Math.min(COMPACT_TREE_MAX, Math.max(COMPACT_TREE_MIN, Math.round(room * 0.16)))
      const chat = Math.round((room - left) * COMPACT_CHAT_RATIO)
      const right = Math.min(Math.round(room * 0.45), Math.max(COMPACT_CHAT_MIN, chat))
      return { left: left, right: right }
    }

    // Run non-critical startup work only after the browser has painted and has
    // idle time. The timeout keeps it bounded when the page stays busy.
    function scheduleIdleTask(task, timeout) {
      if (typeof window === 'undefined') return 0
      if (typeof window.requestIdleCallback === 'function') {
        return window.requestIdleCallback(() => task(), { timeout: timeout || 300 })
      }
      return window.setTimeout(task, 32)
    }

    // Install one plugin stylesheet through the optional styles service, or own
    // a single <style> tag and return its disposer. Shared by the editor and
    // terminal sheets so their lifecycle rules cannot drift apart.
    function installStyle(ctx, css, id) {
      let styles = null
      try {
        styles = ctx && typeof ctx.get === 'function' ? ctx.get('styles') : null
      } catch {
        styles = null
      }
      if (styles && typeof styles.insert === 'function') {
        try {
          const handle = styles.insert(css)
          if (handle && typeof handle.remove === 'function') {
            return () => {
              try {
                handle.remove()
              } catch {
                /* already gone */
              }
            }
          }
          if (typeof handle === 'function') return handle
          return null
        } catch {
          /* fall through to a plain style tag */
        }
      }
      if (document.getElementById(id)) return null
      const tag = document.createElement('style')
      tag.id = id
      tag.textContent = css
      document.head.appendChild(tag)
      return () => {
        try {
          if (tag.parentNode) tag.parentNode.removeChild(tag)
          else if (typeof tag.remove === 'function') tag.remove()
        } catch {
          /* already gone */
        }
      }
    }

    function persistLayout() {
      try {
        const ui = uiStore.get()
        window.localStorage.setItem(LAYOUT_KEY, JSON.stringify({ left: ui.left, right: ui.right }))
      } catch {
        /* storage can be unavailable; layout simply stops persisting */
      }
    }

    function restoreLayout() {
      try {
        const raw = window.localStorage.getItem(LAYOUT_KEY)
        if (!raw) return
        const saved = JSON.parse(raw)
        if (!saved || typeof saved.left !== 'number' || typeof saved.right !== 'number') return
        uiStore.set({ left: saved.left, right: saved.right })
      } catch {
        /* ignore a malformed stored layout */
      }
    }

    // The lowercase copy is only needed until the document text changes. A
    // query edit used to copy the entire file again (5-7 ms on a 1.7 MB tab)
    // even though the haystack was identical.
    // >>> testable:find-replace
    let findLowerCache = { text: null, lower: '' }
    function lowerForFind(text) {
      if (findLowerCache.text === text) return findLowerCache.lower
      const lower = text.toLowerCase()
      findLowerCache = { text, lower }
      return lower
    }

    function findMatches(text, query, caseSensitive, limit) {
      if (!query) return []
      const haystack = caseSensitive ? text : lowerForFind(text)
      const needle = caseSensitive ? query : query.toLowerCase()
      const hits = []
      let from = 0
      const cap = limit === undefined ? 2000 : limit
      while (hits.length < cap) {
        const at = haystack.indexOf(needle, from)
        if (at < 0) break
        hits.push({ start: at, end: at + needle.length })
        from = at + Math.max(needle.length, 1)
      }
      return hits
    }

    function replaceLiteralAt(text, hit, replacement) {
      const insert = String(replacement === undefined || replacement === null ? '' : replacement)
      if (!hit || !Number.isInteger(hit.start) || !Number.isInteger(hit.end)) return { text, count: 0, caret: 0 }
      if (hit.start < 0 || hit.end < hit.start || hit.end > text.length) return { text, count: 0, caret: 0 }
      return {
        text: text.slice(0, hit.start) + insert + text.slice(hit.end),
        count: 1,
        caret: hit.start + insert.length,
      }
    }

    function replaceAllLiteral(text, query, caseSensitive, replacement) {
      if (!query) return { text, count: 0, caret: 0 }
      // Stream through the haystack instead of materialising every hit: a 2 MB
      // file where every character matches must not allocate millions of objects.
      const haystack = caseSensitive ? text : lowerForFind(text)
      const needle = caseSensitive ? query : query.toLowerCase()
      const insert = String(replacement === undefined || replacement === null ? '' : replacement)
      const parts = []
      let cursor = 0
      let from = 0
      let count = 0
      while (true) {
        const at = haystack.indexOf(needle, from)
        if (at < 0) break
        parts.push(text.slice(cursor, at), insert)
        cursor = at + needle.length
        from = at + Math.max(needle.length, 1)
        count += 1
      }
      if (!count) return { text, count: 0, caret: 0 }
      parts.push(text.slice(cursor))
      return { text: parts.join(''), count, caret: 0 }
    }
    // <<< testable:find-replace

    if (typeof window !== 'undefined') {
      restoreLayout()
      // A bundle reload (the app recreates client modules on its own schedule)
      // must not throw the user out of IDE mode: keep trying to resolve the
      // session for a few seconds, then reopen where they left off.
      try {
        report('reopen-flag', String(window.localStorage.getItem(OPEN_FLAG)) + '/' + String(window.sessionStorage.getItem(OPEN_FLAG)))
        if (window.localStorage.getItem(OPEN_FLAG) === '1' || window.sessionStorage.getItem(OPEN_FLAG) === '1') {
          let tries = 0
          const attempt = () => {
            if (uiStore.get().open) return
            const sid = resolveSessionId()
            if (sid) {
              openIde(sid)
              return
            }
            tries += 1
            if (tries < 14) window.setTimeout(attempt, 700)
            else report('reopen-miss', String(tries))
          }
          window.setTimeout(attempt, 700)
        }
      } catch {
        /* private mode */
      }
    }

    /* ----------------------------------------------------------- scroll memory */

    // >>> testable:scroll-memory
    function rememberScroll(path, slot, node) {
      if (!node) return
      const top = Math.max(0, Number(node.scrollTop) || 0)
      const left = Math.max(0, Number(node.scrollLeft) || 0)
      rememberView(path, slot, { top: top, left: left })
    }

    function restoreScroll(path, slot, node) {
      if (!node) return
      const saved = recallView(path, slot)
      node.scrollTop = saved && Number.isFinite(saved.top) ? Math.max(0, saved.top) : 0
      node.scrollLeft = saved && Number.isFinite(saved.left) ? Math.max(0, saved.left) : 0
    }
    // <<< testable:scroll-memory

    // One hook for every ordinary overflow:auto view. `path`/`slot` identify
    // the file view; when either changes (tab switch, preview<->source, sheet
    // change) the newly mounted content restores its own last position and the
    // scroll listener writes only to that view's memory.
    function useRememberedScroll(ref, path, slot) {
      React.useEffect(() => {
        const node = ref.current
        if (!node || !path || !slot) return undefined
        restoreScroll(path, slot, node)
        const onScroll = () => rememberScroll(path, slot, node)
        node.addEventListener('scroll', onScroll, { passive: true })
        return () => node.removeEventListener('scroll', onScroll)
      }, [ref, path, slot])
      return ref
    }

    /* -------------------------------------------------------------------- api */

    // Every request names a scope, never a free directory: the Host resolves the
    // root from its own workspace registry and only accepts a literal path when
    // it canonicalises to a workspace the app already knows. `sid` rides along
    // as the fallback the caller cannot forge.
    function scopeFields() {
      const root = uiStore.get().root || ''
      const sid = uiStore.get().sessionId || resolveSessionId() || ''
      if (root) return sid ? { root, sid } : { root }
      return sid ? { sid } : {}
    }

    // `<img src>` for a workspace file: the browser streams it straight from the
    // Host, so a 20MB screenshot never becomes a base64 string in the renderer.
    function rawUrl(path, version) {
      const query = new URLSearchParams({ ...scopeFields(), path: String(path) })
      if (version) query.set('v', version)
      return `${API}/raw?${query.toString()}`
    }

    async function get(op, params, options) {
      const query = new URLSearchParams()
      for (const [key, value] of Object.entries({ ...scopeFields(), ...(params || {}) })) {
        if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
      }
      const signal = options && options.signal
      const response = await fetch(`${API}/${op}?${query.toString()}`, {
        credentials: 'same-origin',
        ...(signal ? { signal } : {}),
      })
      const data = await response.json().catch(() => ({ ok: false, error: `HTTP ${response.status}` }))
      if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`)
      return data
    }

    async function postTo(op, payload, options) {
      const signal = options && options.signal
      const response = await fetch(`${API}/${op}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...scopeFields(), ...(payload || {}) }),
        ...(signal ? { signal } : {}),
      })
      const data = await response.json().catch(() => ({ ok: false, error: `HTTP ${response.status}` }))
      if (!response.ok || data.ok === false) {
        const error = new Error(data.error || `HTTP ${response.status}`)
        error.status = response.status
        error.version = data.version
        throw error
      }
      return data
    }

    const post = (payload) => postTo('write', payload)

    /* ------------------------------------------------------------------- tree */

    function setMessage(message) {
      uiStore.set({ message })
    }

    // A generation invalidates every in-flight tree response on refresh/root
    // switch; dirRequests dedupes concurrent loads of the same directory and
    // lets a forced reload cancel (and supersede) an older one.
    let treeGeneration = 0
    const dirRequests = new Map()
    const DIR_LOAD_CONCURRENCY = 4

    // Snapshot version 2 is the first one where every expanded folder in a
    // snapshot was opened by the user. Older snapshots (or the pre-version
    // format) also contained folders the IDE expanded by itself on startup, so
    // restoring them would defeat the collapsed-by-default tree.
    // >>> testable:tree-defaults
    const TREE_STATE_VERSION = 2

    function restoredExpandedState(saved) {
      if (!saved || saved.treeVersion !== TREE_STATE_VERSION) return {}
      const source = saved.expanded
      if (!source || typeof source !== 'object' || Array.isArray(source)) return {}
      const expanded = {}
      for (const [path, open] of Object.entries(source)) {
        if (open === true && typeof path === 'string' && path) expanded[path] = true
      }
      return expanded
    }
    // <<< testable:tree-defaults

    async function runLimited(items, limit, worker) {
      let next = 0
      const width = Math.min(Math.max(1, limit || 1), items.length)
      const runners = []
      for (let index = 0; index < width; index += 1) {
        runners.push((async () => {
          while (next < items.length) {
            const item = items[next]
            next += 1
            await worker(item)
          }
        })())
      }
      await Promise.all(runners)
    }

    function loadDir(dir, force) {
      const state = treeStore.get()
      if (!force && state.entries[dir]) return Promise.resolve()
      const root = uiStore.get().root || ''
      const hidden = Boolean(state.hidden)
      const key = root + '\0' + (hidden ? '1' : '0') + '\0' + dir
      const generation = treeGeneration
      const current = dirRequests.get(key)
      if (current && !force && current.generation === generation) return current.promise
      if (current && current.controller) current.controller.abort()
      const controller = typeof AbortController === 'function' ? new AbortController() : null
      const record = { generation, root, controller }
      const promise = (async () => {
        treeStore.set((s) => ({ loading: { ...s.loading, [dir]: true } }))
        try {
          const data = await get(
            'tree',
            { path: dir, hidden },
            controller ? { signal: controller.signal } : undefined,
          )
          if (generation !== treeGeneration || dirRequests.get(key) !== record || (uiStore.get().root || '') !== root) return
          treeStore.set((s) => ({
            entries: { ...s.entries, [dir]: data.entries },
            loading: { ...s.loading, [dir]: false },
          }))
        } catch (error) {
          if (generation !== treeGeneration || dirRequests.get(key) !== record || (uiStore.get().root || '') !== root) return
          treeStore.set((s) => ({ loading: { ...s.loading, [dir]: false } }))
          if (!error || error.name !== 'AbortError') setMessage(t('msg.dirFailed', { error: error.message }))
        } finally {
          if (dirRequests.get(key) === record) dirRequests.delete(key)
        }
      })()
      record.promise = promise
      dirRequests.set(key, record)
      return promise
    }

    async function loadDirs(dirs, force, limit) {
      await runLimited(dirs || [], limit || DIR_LOAD_CONCURRENCY, (dir) => loadDir(dir, Boolean(force)))
    }

    // Every directory between the workspace root and `path`, root first. The tree
    // has to load and expand each of them before the file's own row exists.
    function ancestorDirs(root, path) {
      if (!root || !path) return []
      const separator = root.includes('\\') ? '\\' : '/'
      const normalize = (value) => String(value).replace(/[\\/]+/g, separator)
      const base = normalize(root).replace(new RegExp(escapeRegExp(separator) + '+$'), '')
      const target = normalize(path)
      if (!target.toLowerCase().startsWith(base.toLowerCase())) return []
      const parts = target.slice(base.length).replace(/^[\\/]+/, '').split(/[\\/]/)
      parts.pop()
      const dirs = [base]
      let current = base
      for (const part of parts) {
        if (!part) continue
        current = current + separator + part
        dirs.push(current)
      }
      return dirs
    }

    function toggleDir(path) {
      const state = treeStore.get()
      const expanded = { ...state.expanded }
      if (expanded[path]) {
        delete expanded[path]
        treeStore.set({ expanded })
        return
      }
      expanded[path] = true
      treeStore.set({ expanded })
      void loadDir(path, false)
    }

    // Reloads the tree while keeping the folders that were open. `keepExpanded`
    // overrides the remembered set (used when restoring a reloaded session).
    async function refreshTree(keepExpanded, options) {
      const root = uiStore.get().root
      if (!root) return
      const silent = Boolean(options && options.silent)
      const base = keepExpanded && typeof keepExpanded === 'object' ? keepExpanded : treeStore.get().expanded
      const expanded = { ...base, [root]: true }
      treeGeneration += 1
      const generation = treeGeneration
      for (const request of dirRequests.values()) {
        if (request.controller) request.controller.abort()
      }
      dirRequests.clear()
      // A silent revalidation keeps the existing rows on screen until fresh
      // listings replace them; only an explicit/root-changing load clears first.
      treeStore.set(silent ? { expanded } : { entries: {}, loading: {}, expanded })
      await loadDir(root, true)
      if (generation !== treeGeneration) return
      const extra = Object.keys(expanded).filter((dir) => dir !== root)
      if (extra.length) await loadDirs(extra, true, DIR_LOAD_CONCURRENCY)
    }

    /* ---------------------------------------------------------- unsaved drafts */

    // >>> testable:drafts
    // Unsaved text is mirrored to localStorage while a tab is dirty. The file on
    // disk is never touched here: this is only the crash / accidental reload net.
    const DRAFT_PREFIX = 'dsh-ide:draft:v1:'
    const DRAFT_MAX_CHARS = 2 * 1024 * 1024
    const DRAFT_TOTAL_CHARS = 4 * 1024 * 1024
    const DRAFT_MAX_ITEMS = 30
    const DRAFT_DEBOUNCE_MS = 450
    let draftTimer = 0
    // Set only after an explicit reload confirmation so beforeunload does not
    // ask the same question a second time.
    let dirtyUnloadAllowed = false

    function draftStorage() {
      try {
        return window.localStorage
      } catch {
        return null
      }
    }

    function draftKey(root, path) {
      return DRAFT_PREFIX + encodeURIComponent(String(root || '') + '\n' + String(path || ''))
    }

    function readDraft(root, path) {
      const storage = draftStorage()
      if (!storage || !root || !path) return null
      try {
        const raw = storage.getItem(draftKey(root, path))
        if (!raw) return null
        const draft = JSON.parse(raw)
        if (!draft || typeof draft !== 'object' || typeof draft.text !== 'string') return null
        if (draft.root !== root || draft.path !== path) return null
        return draft
      } catch {
        return null
      }
    }

    function removeDraft(root, path) {
      const storage = draftStorage()
      if (!storage || !root || !path) return
      try {
        storage.removeItem(draftKey(root, path))
      } catch {
        /* storage can be unavailable in private mode */
      }
    }

    function listDrafts(storage) {
      const rows = []
      if (!storage) return rows
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index)
        if (!key || !key.startsWith(DRAFT_PREFIX)) continue
        try {
          const raw = storage.getItem(key) || ''
          const value = JSON.parse(raw)
          if (value && typeof value === 'object') rows.push({ key, raw, value })
        } catch {
          /* ignore a malformed entry, it will not match any workspace */
        }
      }
      return rows
    }

    // `rows` is already parsed (once per flush). Only metadata and the raw JSON
    // string are needed here, so pruning never re-parses every draft payload.
    function pruneDraftRows(storage, rows, keepKey, incomingChars) {
      const candidates = rows.filter((row) => row.key !== keepKey)
      let total = incomingChars
      let count = candidates.length + 1
      for (const row of candidates) total += row.raw.length
      candidates.sort((left, right) => (Number(left.value.at) || 0) - (Number(right.value.at) || 0))
      const survivors = []
      for (const row of candidates) {
        if (total <= DRAFT_TOTAL_CHARS && count <= DRAFT_MAX_ITEMS) {
          survivors.push(row)
          continue
        }
        storage.removeItem(row.key)
        total -= row.raw.length
        count -= 1
      }
      return survivors
    }

    function draftPayload(tab, root) {
      if (tab.text.length > DRAFT_MAX_CHARS) return null
      const value = {
        root,
        path: tab.path,
        text: tab.text,
        version: tab.version || '',
        at: Date.now(),
        eol: tab.eol || '\n',
      }
      const raw = JSON.stringify(value)
      return raw.length > DRAFT_MAX_CHARS ? null : { payload: raw, value: value }
    }

    function writeDraft(tab, root) {
      if (!root || !tab || typeof tab.path !== 'string' || !tab.path) return false
      if (typeof tab.text !== 'string' || !isDirty(tab) || !isTextTab(tab) || !isWritable(tab)) {
        removeDraft(root, tab.path)
        return true
      }
      const built = draftPayload(tab, root)
      if (!built) {
        // An older, shorter draft is stale now: never resurrect it as if it were
        // the latest edit, just decline this backup.
        removeDraft(root, tab.path)
        return false
      }
      const storage = draftStorage()
      if (!storage) return false
      const key = draftKey(root, tab.path)
      try {
        const rows = listDrafts(storage)
        pruneDraftRows(storage, rows, key, built.payload.length)
        storage.setItem(key, built.payload)
        return true
      } catch {
        try {
          storage.removeItem(key)
        } catch {
          /* nothing else to do */
        }
        return false
      }
    }

    function flushDraftBackups() {
      if (draftTimer) {
        window.clearTimeout(draftTimer)
        draftTimer = 0
      }
      const root = uiStore.get().root || ''
      const tabs = editorStore.get().tabs || []
      if (!root) {
        draftStore.set({ savedAt: 0, error: '' })
        return { saved: 0, failed: 0 }
      }
      const storage = draftStorage()
      // Enumerate and JSON.parse every stored draft once for the whole flush.
      // Previously each dirty tab re-parsed every draft in localStorage.
      let rows = storage ? listDrafts(storage) : []
      const keep = new Set()
      let saved = 0
      let failed = 0
      for (const tab of tabs) {
        if (!tab || !isDirty(tab) || !isTextTab(tab) || !isWritable(tab) || typeof tab.text !== 'string') continue
        const key = draftKey(root, tab.path)
        keep.add(key)
        const built = draftPayload(tab, root)
        if (!built || !storage) {
          removeDraft(root, tab.path)
          rows = rows.filter((row) => row.key !== key)
          failed += 1
          continue
        }
        try {
          rows = pruneDraftRows(storage, rows, key, built.payload.length)
          storage.setItem(key, built.payload)
          rows.push({ key, raw: built.payload, value: built.value })
          saved += 1
        } catch {
          try {
            storage.removeItem(key)
          } catch {
            /* nothing else to do */
          }
          rows = rows.filter((row) => row.key !== key)
          failed += 1
        }
      }
      if (storage) {
        for (const row of rows) {
          if (!row.value || row.value.root !== root || keep.has(row.key)) continue
          try {
            storage.removeItem(row.key)
          } catch {
            /* ignore */
          }
        }
      }
      draftStore.set({ savedAt: saved ? Date.now() : 0, error: failed ? 'failed' : '' })
      return { saved, failed }
    }

    function scheduleDraftBackup() {
      if (draftTimer) window.clearTimeout(draftTimer)
      draftTimer = window.setTimeout(() => {
        draftTimer = 0
        flushDraftBackups()
      }, DRAFT_DEBOUNCE_MS)
    }

    function cancelDraftBackup() {
      if (draftTimer) window.clearTimeout(draftTimer)
      draftTimer = 0
    }

    function discardTabDrafts(tabs, root) {
      const workspace = root || uiStore.get().root || ''
      if (!workspace || !Array.isArray(tabs)) return
      for (const tab of tabs) {
        if (tab && typeof tab.path === 'string') removeDraft(workspace, tab.path)
      }
    }

    function dirtyTabCount() {
      const tabs = editorStore.get().tabs || []
      let count = 0
      for (const tab of tabs) if (isDirty(tab)) count += 1
      return count
    }
    // <<< testable:drafts

    /* ---------------------------------------------------------------- editor */

    function activeTab() {
      const state = editorStore.get()
      return state.tabs.find((tab) => tab.path === state.active) || null
    }

    function isDirty(tab) {
      return tab && tab.text !== tab.saved
    }

    function nameOf(path) {
      return path.split(/[\\/]/).pop() || path
    }

    function extOf(path) {
      const name = nameOf(path)
      const dot = name.lastIndexOf('.')
      return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
    }

    const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'svg'])
    const MD_EXTS = new Set(['md', 'markdown', 'mdx'])
    const HTML_EXTS = new Set(['html', 'htm'])
    const PDF_EXTS = new Set(['pdf'])
    const DOCX_EXTS = new Set(['docx'])
    const SHEET_EXTS = new Set(['xlsx', 'xlsm'])
    // Delimited text stays a text tab: source in edit mode, grid in preview.
    const TABLE_TEXT_EXTS = new Set(['csv', 'tsv', 'tab'])
    // Old containers (.doc is OLE, .odt is another XML package): they keep the
    // "binary" notice instead of pretending to be previewable.
    const LEGACY_DOC_EXTS = new Set(['doc', 'rtf', 'odt', 'ppt', 'pptx'])
    const LEGACY_SHEET_EXTS = new Set(['xls'])

    // These kinds all carry a text body: editing, saving, find and the minimap
    // hang off this. HTML is text with a rendered default preview, like Markdown.
    function isTextTab(tab) {
      return Boolean(tab) && (tab.kind === 'text' || tab.kind === 'markdown' || tab.kind === 'html')
    }

    // A text tab whose preview is a grid instead of highlighted source.
    function isTableText(tab) {
      return isTextTab(tab) && TABLE_TEXT_EXTS.has(tab.ext)
    }

    // A tab may hold text the editor is not allowed to write back: only the head
    // of a huge file, or a file decoded from GBK/UTF-16.
    function isWritable(tab) {
      if (!tab || tab.truncated) return false
      return !tab.encoding || tab.encoding === 'utf-8'
    }

    // >>> testable:editor-eol
    // The textarea normalises CRLF/CR to LF, so the in-memory buffer is kept in
    // LF form and the original line ending is restored when writing back. Without
    // this, offsets (find/reveal) drift on Windows files and the first edit
    // silently rewrites the whole file to LF.
    function detectEol(value) {
      const match = /\r\n|\n|\r/.exec(String(value || ''))
      return match ? match[0] : '\n'
    }

    function normalizeEol(value) {
      return String(value || '').replace(/\r\n?/g, '\n')
    }

    function withEol(value, eol) {
      const lineEnding = eol === '\r\n' || eol === '\r' ? eol : '\n'
      return lineEnding === '\n' ? value : value.replace(/\n/g, lineEnding)
    }
    // <<< testable:editor-eol

    function tabIcon(tab) {
      if (!tab) return 'file'
      if (tab.kind === 'image') return 'image'
      if (tab.kind === 'markdown') return 'markdown'
      if (tab.kind === 'html') return 'html'
      if (tab.kind === 'pdf') return 'pdf'
      if (tab.kind === 'docx') return 'docx'
      if (tab.kind === 'sheet') return 'sheet'
      return isTableText(tab) ? 'sheet' : 'file'
    }

    // The editor needs the document split into lines, plus each line's offset. That
    // costs one string per line, and it was being redone on every tab switch and
    // every keystroke. Entries are keyed by path and validated against the text
    // itself, so a cached document can never go stale.
    const documentCache = new Map()
    const DOCUMENT_CACHE_SIZE = 12

    // A stable small number per built document. The minimap keys its cached
    // glyph layer on this instead of on `text.length`: an edit that keeps the
    // length (a → b) left the old lines painted until the size changed.
    let documentSerial = 0
    const documentIds = new WeakMap()
    // Bumped whenever a tab's text changes. Workspace/open flows use it to tell
    // whether a user edit landed while an async preflight was in flight.
    let editEpoch = 0
    // The textarea tells us where the caret landed after an input event; using
    // that position avoids diffing the whole file character by character (which
    // was slower than splitting it). Consumed by the next buildDocument call and
    // only trusted when the suffix after the edited line still matches.
    const editHints = new Map()
    function setEditHint(path, text, caret, range) {
      editHints.set(path, { text, caret, range: range || null })
      if (editHints.size > 16) editHints.delete(editHints.keys().next().value)
    }

    function docId(doc) {
      if (!doc) return 0
      if (!documentIds.has(doc)) {
        documentSerial += 1
        documentIds.set(doc, documentSerial)
      }
      return documentIds.get(doc)
    }

    // >>> testable:document-edit
    function longestLineFromStarts(starts, textLength) {
      let longest = 0
      for (let index = 0; index < starts.length; index += 1) {
        const end = index + 1 < starts.length ? starts[index + 1] - 1 : textLength
        const length = end - starts[index]
        if (length > longest) longest = length
      }
      return Math.max(0, longest)
    }

    function completeLineEdit(oldDoc, oldText, text, rowIndex, oldRow, nextRow) {
      if (typeof oldRow !== 'string' || nextRow === oldRow) return null
      const shift = text.length - oldText.length
      // A same-length replacement leaves every line start untouched.
      let starts = oldDoc.starts
      if (shift !== 0) {
        starts = oldDoc.starts.slice()
        for (let index = rowIndex + 1; index < starts.length; index += 1) starts[index] += shift
      }
      let longest = oldDoc.longest
      // Growing past the previous maximum needs no scan: the new row is the
      // maximum. Only shrinking the maximum row needs looking for the next one.
      if (nextRow.length > longest) {
        longest = nextRow.length
      } else if (oldRow.length === longest && nextRow.length < longest) {
        longest = longestLineFromStarts(starts, text.length)
      }
      const lineCount = starts.length
      const plainMode = text.length > 2000000 || lineCount > 20000 || (longest > 8000 && text.length > 400000)
      if (oldDoc.rows.length && !plainMode) {
        const rows = oldDoc.rows.slice()
        rows[rowIndex] = nextRow
        return { text, rows, starts, plainMode: false, longest, lineCount }
      }
      if (!oldDoc.rows.length && oldDoc.plainMode && plainMode) {
        return { text, rows: [], starts, plainMode: true, longest, lineCount }
      }
      return null
    }

    // Trusted path: `beforeinput` recorded the exact selection the browser
    // replaced. When that range lies inside one old line and inserts no newline,
    // no whole-file prefix/suffix comparison is needed.
    function applyTrustedRangeEdit(oldDoc, oldText, text, range) {
      if (!range || !Number.isInteger(range.start) || !Number.isInteger(range.end)) return null
      if (range.start < 0 || range.end < range.start || range.end > oldText.length) return null
      const replaceStart = range.start
      const replaceEnd = range.end
      let rowIndex = -1
      let low = 0
      let high = oldDoc.starts.length - 1
      while (low <= high) {
        const mid = (low + high) >> 1
        if (oldDoc.starts[mid] <= replaceStart) {
          rowIndex = mid
          low = mid + 1
        } else {
          high = mid - 1
        }
      }
      if (rowIndex < 0) return null
      const lineStart = oldDoc.starts[rowIndex]
      const oldLineEnd = rowIndex + 1 < oldDoc.starts.length ? oldDoc.starts[rowIndex + 1] - 1 : oldText.length
      const insertedLength = text.length - (oldText.length - (replaceEnd - replaceStart))
      if (replaceEnd > oldLineEnd || insertedLength < 0 || insertedLength > 4096) return null
      const inserted = text.slice(replaceStart, replaceStart + insertedLength)
      if (inserted.includes('\n')) return null
      const newLineEnd = oldLineEnd - (replaceEnd - replaceStart) + insertedLength
      const hasFollowingLine = rowIndex + 1 < oldDoc.starts.length
      const endMatches = hasFollowingLine
        ? text.charCodeAt(newLineEnd) === 10
        : newLineEnd === text.length
      if (!endMatches) return null
      const oldRow = oldDoc.rows.length ? oldDoc.rows[rowIndex] : oldText.slice(lineStart, oldLineEnd)
      const nextRow = text.slice(lineStart, newLineEnd)
      return completeLineEdit(oldDoc, oldText, text, rowIndex, oldRow, nextRow)
    }

    // Apply one logical-line edit without rescanning the document. Returns null
    // whenever the change cannot be proven to touch a single line (caret on a
    // later unchanged row, threshold crossing, etc.), so callers fall back to the
    // full rebuild. Both highlighted and plainMode documents take this path.
    function applyDocumentLineEdit(oldDoc, oldText, text, rawCaret, rawRange) {
      if (!oldDoc || !oldDoc.starts || !oldDoc.starts.length || !oldText || !text) return null
      if (rawRange) {
        const trusted = applyTrustedRangeEdit(oldDoc, oldText, text, rawRange)
        if (trusted) return trusted
      }
      const caret = Math.max(0, Math.min(text.length, Number(rawCaret) || 0))
      const lineStart = text.lastIndexOf('\n', caret - 1) + 1
      let rowIndex = -1
      let low = 0
      let high = oldDoc.starts.length - 1
      while (low <= high) {
        const mid = (low + high) >> 1
        if (oldDoc.starts[mid] === lineStart) {
          rowIndex = mid
          break
        }
        if (oldDoc.starts[mid] < lineStart) low = mid + 1
        else high = mid - 1
      }
      if (rowIndex < 0) return null
      const lineEnd = text.indexOf('\n', caret)
      const newNextStart = lineEnd < 0 ? text.length : lineEnd + 1
      const oldNextStart = rowIndex + 1 < oldDoc.starts.length ? oldDoc.starts[rowIndex + 1] : oldText.length
      const sameSuffixLength = text.length - newNextStart === oldText.length - oldNextStart
      // Native slice + endsWith is substantially faster than a charCodeAt loop
      // here (large slices are views; the comparison stays in native code).
      const suffix = text.slice(newNextStart)
      const prefix = text.slice(0, lineStart)
      const sameSuffix =
        sameSuffixLength &&
        (suffix.length === 0 ? oldNextStart === oldText.length : oldText.endsWith(suffix))
      // Both sides of the edited line must be unchanged. Checking only the
      // suffix would accept a multi-line replacement whose caret lands on its
      // last line, or a stale caret on an unchanged later line.
      const samePrefix = lineStart === 0 || oldText.startsWith(prefix)
      // Adding or removing the newline at the end of the last row leaves an
      // empty suffix on both sides, so compare the row-count shape too.
      const sameRowShape = (lineEnd >= 0) === (rowIndex + 1 < oldDoc.starts.length)
      const oldRow = oldDoc.rows.length
        ? oldDoc.rows[rowIndex]
        : oldText.slice(oldDoc.starts[rowIndex], Math.max(oldDoc.starts[rowIndex], oldNextStart - 1))
      if (!sameRowShape || !sameSuffix || !samePrefix || typeof oldRow !== 'string') return null
      const nextRow = lineEnd < 0 ? text.slice(lineStart) : text.slice(lineStart, lineEnd)
      // An identical line means the real change is elsewhere (or a stale caret
      // landed on a later row); let the full rebuild handle it.
      return completeLineEdit(oldDoc, oldText, text, rowIndex, oldRow, nextRow)
    }

    // First `limit` rows for the plain-code preview. plainMode slices from the
    // shared line-start table instead of splitting the whole document again.
    function previewRowsFor(doc, plainMode, lines, limit) {
      if (!plainMode) return lines.length > limit ? lines.slice(0, limit) : lines
      const count = Math.min(doc.lineCount || 0, limit)
      const rows = new Array(count)
      for (let index = 0; index < count; index += 1) {
        const start = doc.starts[index] || 0
        const end = index + 1 < doc.starts.length ? doc.starts[index + 1] - 1 : doc.text.length
        rows[index] = doc.text.slice(start, Math.max(start, end))
      }
      return rows
    }
    // <<< testable:document-edit

    function buildDocument(tab) {
      const text = tab ? tab.text : ''
      const path = tab ? tab.path : ''
      const cached = documentCache.get(path)
      if (cached && cached.text === text) return cached.doc
      const hint = editHints.get(path)
      if (hint) editHints.delete(path)

      // Typing inside one logical line is by far the common edit. With the caret
      // from the input event we can rebuild just that line and shift the starts
      // after it, instead of splitting and re-scanning the whole file on every
      // keystroke.
      if (hint && hint.text === text && cached && cached.doc && cached.text && text) {
        const nextDoc = applyDocumentLineEdit(cached.doc, cached.text, text, hint.caret, hint.range)
        if (nextDoc) {
          documentCache.set(path, { text, doc: nextDoc })
          return nextDoc
        }
      }

      // One pass with no allocations decides whether highlighting is affordable:
      // line count and the longest line. `longest` then sizes the paint layer wide
      // enough for horizontal scrolling, so it is measured over every line.
      let lineCount = text ? 1 : 0
      let longest = 0
      let lineStart = 0
      // Line starts are cheap (one number per line) and let the wrapped-text
      // reader slice a visible line on demand. plainMode previously kept no
      // line table at all, which forced any virtualised plain renderer to
      // split the whole document again.
      const starts = []
      if (text) starts.push(0)
      for (let index = 0; index < text.length; index += 1) {
        if (text.charCodeAt(index) !== 10) continue
        const length = index - lineStart
        if (length > longest) longest = length
        lineCount += 1
        lineStart = index + 1
        starts.push(lineStart)
      }
      if (text && text.length - lineStart > longest) longest = text.length - lineStart

      // Only genuinely huge dumps lose highlighting; a 24KB HTML file with one long
      // minified line must keep its colours. The line ceiling is separate: the
      // highlight layer stops at 20000 lines, so past that the transparent textarea
      // would draw over nothing.
      // Highlighting is the point of the editor, so even a 7000-line file keeps it:
      // the measured cost of scrolling it is the browser painting, not this layer.
      // Only absurd sizes drop to plain.
      const plainMode = Boolean(
        tab && (text.length > 2000000 || lineCount > 20000 || (longest > 8000 && text.length > 400000)),
      )

      let rows = []
      if (!plainMode && text) {
        rows = text.split('\n')
      }
      const doc = { text, rows, starts, plainMode, longest, lineCount: Math.max(rows.length || lineCount, 1) }

      documentCache.set(path, { text, doc })
      if (documentCache.size > DOCUMENT_CACHE_SIZE) {
        const oldest = documentCache.keys().next().value
        documentCache.delete(oldest)
      }
      return doc
    }

    // >>> testable:doc-line
    // One line's text for either document flavour. Highlighted documents keep
    // their split rows; plainMode keeps only line starts and slices the line on
    // demand, so a 40k-line log never becomes 40k strings just to draw a screen.
    function docLineText(doc, index) {
      if (!doc || index < 0) return ''
      if (doc.rows && index < doc.rows.length) return doc.rows[index]
      if (!doc.starts || doc.starts[index] === undefined) return ''
      const start = doc.starts[index]
      const end = index + 1 < doc.starts.length ? doc.starts[index + 1] - 1 : doc.text.length
      return doc.text.slice(start, Math.max(start, end))
    }
    // <<< testable:doc-line

    async function openFile(path) {
      const state = editorStore.get()
      if (state.tabs.some((tab) => tab.path === path)) {
        editorStore.set({ active: path })
        return
      }
      setMessage(t('msg.opening', { name: nameOf(path) }))
      const ext = extOf(path)
      if (IMAGE_EXTS.has(ext)) {
        try {
          // The browser loads the bytes itself: no base64 round trip through the
          // renderer, and the version token keeps the cache honest after an
          // external edit.
          const info = await get('stat', { path })
          if (info.size > 24 * 1024 * 1024) {
            setMessage(t('msg.imageTooLarge', { size: (info.size / 1048576).toFixed(1) }))
            return
          }
          const tab = {
            path,
            name: nameOf(path),
            ext: ext,
            kind: 'image',
            text: '',
            saved: '',
            mode: 'preview',
            version: info.version,
            url: rawUrl(path, info.version),
            size: info.size,
          }
          editorStore.set((s) => ({ tabs: [...s.tabs.filter((item) => item.path !== path), tab], active: path }))
          setMessage('')
        } catch (error) {
          setMessage(t('msg.imageFailed', { error: error.message }))
        }
        return
      }
      if (PDF_EXTS.has(ext)) {
        try {
          // Served by /raw as application/pdf, so Chromium's own viewer does the
          // page layout: nothing to parse here, and the version token keeps the
          // frame honest after an external edit.
          const info = await get('stat', { path })
          if (info.size > 24 * 1024 * 1024) {
            setMessage(t('msg.pdfTooLarge', { size: (info.size / 1048576).toFixed(1) }))
            return
          }
          const tab = {
            path,
            name: nameOf(path),
            ext: ext,
            kind: 'pdf',
            text: '',
            saved: '',
            mode: 'preview',
            version: info.version,
            url: rawUrl(path, info.version),
            size: info.size,
          }
          editorStore.set((s) => ({ tabs: [...s.tabs.filter((item) => item.path !== path), tab], active: path }))
          setMessage('')
        } catch (error) {
          setMessage(t('msg.openFailed', { error: error.message }))
        }
        return
      }
      if (DOCX_EXTS.has(ext)) {
        try {
          // The Host unzips word/document.xml and returns blocks; a .docx is a
          // package, so the renderer gets a document model instead of markup.
          const data = await get('docx', { path })
          const tab = {
            path,
            name: nameOf(path),
            ext: ext,
            kind: 'docx',
            text: '',
            saved: '',
            mode: 'preview',
            version: data.version,
            size: data.size,
            blocks: Array.isArray(data.blocks) ? data.blocks : [],
            images: data.images || 0,
            truncated: Boolean(data.truncated),
          }
          editorStore.set((s) => ({ tabs: [...s.tabs.filter((item) => item.path !== path), tab], active: path }))
          setMessage(data.truncated ? t('msg.docxTruncated') : '')
        } catch (error) {
          // The op itself is new: a Host that predates 0.7.0 answers 404
          // "unknown op docx", and "重启 DSH" is the whole fix - say so instead
          // of echoing the endpoint error.
          const detail = String((error && error.message) || '')
          setMessage(
            /unknown op|HTTP 404/i.test(detail)
              ? t('msg.docxNeedsRestart')
              : t('msg.docxFailed', { name: nameOf(path), error: detail }),
          )
        }
        return
      }
      if (SHEET_EXTS.has(ext)) {
        try {
          // Same split as .docx: the Host owns the package format, the renderer
          // gets a grid model with values already formatted (dates, percents,
          // thousands separators).
          const data = await get('sheet', { path })
          const tab = {
            path,
            name: nameOf(path),
            ext: ext,
            kind: 'sheet',
            text: '',
            saved: '',
            mode: 'preview',
            version: data.version,
            size: data.size,
            sheets: Array.isArray(data.sheets) ? data.sheets : [],
            truncated: Boolean(data.truncated),
          }
          editorStore.set((s) => ({ tabs: [...s.tabs.filter((item) => item.path !== path), tab], active: path }))
          setMessage(data.truncated ? t('msg.sheetTruncated') : '')
        } catch (error) {
          const detail = String((error && error.message) || '')
          setMessage(
            /unknown op|HTTP 404/i.test(detail)
              ? t('msg.sheetNeedsRestart')
              : t('msg.sheetFailed', { name: nameOf(path), error: detail }),
          )
        }
        return
      }
      try {
        const data = await get('file', { path })
        if (data.binary) {
          // A NUL byte in the head means "show a notice", not "draw a blank tab".
          const tab = {
            path,
            name: nameOf(path),
            ext: ext,
            kind: 'binary',
            text: '',
            saved: '',
            mode: 'preview',
            bytes: data.bytes || 0,
          }
          editorStore.set((s) => ({ tabs: [...s.tabs.filter((item) => item.path !== path), tab], active: path }))
          setMessage(
            LEGACY_SHEET_EXTS.has(ext)
              ? t('msg.legacySheet', { name: nameOf(path) })
              : LEGACY_DOC_EXTS.has(ext)
                ? t('msg.legacyDoc', { name: nameOf(path) })
                : t('msg.binaryHidden', { name: nameOf(path) }),
          )
          return
        }
        const sourceText = typeof data.text === 'string' ? data.text : ''
        const eol = detectEol(sourceText)
        const normalizedText = normalizeEol(sourceText)
        const html = HTML_EXTS.has(ext)
        let previewBase = ''
        if (html) {
          try {
            const info = await get('preview', { path })
            if (info && typeof info.base === 'string' && info.base.startsWith('/dsh-ide/preview/')) previewBase = info.base
          } catch {
            // A Client newer than its Host lacks the preview route until DSH is
            // restarted. Keep the file editable instead of opening a broken frame.
          }
        }
        const tab = {
          path,
          name: nameOf(path),
          ext: ext,
          kind: html ? 'html' : MD_EXTS.has(ext) ? 'markdown' : 'text',
          text: normalizedText,
          saved: normalizedText,
          eol: eol,
          version: data.version,
          // The Host reports what it decoded with. Anything but UTF-8 stays
          // read-only: writing it back would silently re-encode the file.
          encoding: data.encoding || 'utf-8',
          truncated: Boolean(data.truncated),
          loaded: data.loaded || (sourceText ? sourceText.length : 0),
          bytes: data.bytes || 0,
          // Markdown and HTML open rendered by default, with the eye button
          // switching to the source. HTML keeps its live text buffer and uses
          // previewBase for relative workspace assets.
          ...(html ? { previewBase: previewBase } : {}),
          mode: MD_EXTS.has(ext) || (html && previewBase) ? 'preview' : 'edit',
        }
        // A dirty buffer backed up before a crash or reload wins over the disk
        // copy, but stays dirty (text !== saved). If the disk changed meanwhile,
        // reuse the existing stale banner so saving cannot silently clobber it.
        const root = uiStore.get().root || ''
        const draft = readDraft(root, path)
        let draftRestored = false
        const draftText = draft ? normalizeEol(draft.text) : ''
        if (draft && isWritable(tab) && draftText !== normalizedText) {
          tab.text = draftText
          if (draft.eol === '\r\n' || draft.eol === '\r' || draft.eol === '\n') tab.eol = draft.eol
          draftRestored = true
          if (draft.version && draft.version !== data.version) tab.stale = true
        }
        if (draft && !draftRestored) removeDraft(root, path)
        editorStore.set((s) => ({ tabs: [...s.tabs.filter((item) => item.path !== path), tab], active: path }))
        // The encoding notice belongs to the banner and the status bar; a toast
        // here only repeated it in the error colour.
        if (draftRestored) {
          let when = ''
          try {
            when = new Date(draft.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          } catch {
            when = ''
          }
          setMessage(t('msg.draftRestored', { name: nameOf(path), time: when }))
        } else {
          setMessage(
            data.truncated
              ? t('msg.truncated', { loaded: (data.loaded / 1048576).toFixed(1), total: (data.bytes / 1048576).toFixed(1) })
              : html && !previewBase
                ? t('msg.htmlNeedsRestart')
                : '',
          )
        }
      } catch (error) {
        setMessage(t('msg.openFailed', { error: error.message }))
      }
    }

    function closeTab(path) {
      const tab = editorStore.get().tabs.find((item) => item.path === path)
      if (isDirty(tab) && !window.confirm(t('dialog.closeDirty', { name: tab.name }))) return
      if (tab) discardTabDrafts([tab])
      editorStore.set((s) => {
        const tabs = s.tabs.filter((item) => item.path !== path)
        const active = s.active === path ? (tabs.length ? tabs[tabs.length - 1].path : null) : s.active
        return { tabs, active }
      })
    }

    let tabDragPath = null

    function reorderTabs(from, to) {
      if (!from || !to || from === to) return
      editorStore.set((state) => {
        const tabs = [...state.tabs]
        const fromIndex = tabs.findIndex((tab) => tab.path === from)
        const toIndex = tabs.findIndex((tab) => tab.path === to)
        if (fromIndex < 0 || toIndex < 0) return {}
        const [moved] = tabs.splice(fromIndex, 1)
        tabs.splice(toIndex, 0, moved)
        return { tabs }
      })
    }

    function closeOtherTabs(keepPath) {
      const dirty = editorStore.get().tabs.filter((tab) => tab.path !== keepPath && isDirty(tab))
      if (dirty.length && !window.confirm(t('dialog.closeTabsDirty', { count: dirty.length }))) return
      discardTabDrafts(editorStore.get().tabs.filter((tab) => tab.path !== keepPath))
      editorStore.set((state) => ({ tabs: state.tabs.filter((tab) => tab.path === keepPath), active: keepPath }))
    }

    function closeAllTabs() {
      const dirty = editorStore.get().tabs.filter((tab) => isDirty(tab))
      if (dirty.length && !window.confirm(t('dialog.closeTabsDirty', { count: dirty.length }))) return
      discardTabDrafts(editorStore.get().tabs)
      editorStore.set({ tabs: [], active: null })
    }

    function patchTab(path, patch) {
      let textChanged = false
      editorStore.set((s) => ({
        tabs: s.tabs.map((tab) => {
          if (tab.path !== path) return tab
          const change = patch(tab)
          if (change && Object.prototype.hasOwnProperty.call(change, 'text') && change.text !== tab.text) {
            textChanged = true
          }
          return { ...tab, ...change }
        }),
      }))
      if (textChanged) editEpoch += 1
    }

    async function saveTab(path, quiet) {
      const tab = editorStore.get().tabs.find((item) => item.path === path)
      if (!tab) return false
      // An image or binary tab has no editable body; writing it back would
      // truncate the file to zero bytes. Say so instead of swallowing Ctrl+S.
      if (!isTextTab(tab)) {
        if (!quiet) setMessage(t('msg.saveNotText', { name: tab.name }))
        return false
      }
      // A truncated tab only holds the head of the file; saving it would delete
      // everything past MAX_READ_BYTES, so the write is refused outright.
      if (tab.truncated) {
        if (!quiet) setMessage(t('msg.truncatedLocked', { name: tab.name, loaded: (tab.loaded / 1048576).toFixed(1) }))
        return false
      }
      // A GBK/UTF-16 file was decoded for display; writing UTF-8 back would
      // change the file's encoding behind the user's back.
      if (tab.encoding && tab.encoding !== 'utf-8') {
        if (!quiet) setMessage(t('msg.encodingReadOnly', { encoding: tab.encoding }))
        return false
      }
      // The Host caps the request body at 9MB. JSON escaping can push an 8MB
      // file past that, and the user would only see an opaque "body too large"
      // after the save silently did nothing.
      const savingText = tab.text
      // Write back with the file's original line ending; the editor works in LF.
      const wireText = withEol(savingText, tab.eol || '\n')
      if (JSON.stringify(wireText).length > 9 * 1024 * 1024 - 4096) {
        if (!quiet) setMessage(t('msg.saveTooLarge', { name: tab.name }))
        return false
      }
      uiStore.set({ busy: true })
      try {
        const data = await post({ path, text: wireText, version: tab.version })
        // Only the exact text that was sent counts as saved. Typing during the
        // request must leave the tab dirty instead of marking newer edits clean.
        patchTab(path, (item) =>
          item.text === savingText ? { saved: savingText, version: data.version, stale: false } : { version: data.version },
        )
        const now = editorStore.get().tabs.find((item) => item.path === path)
        if (!isDirty(now)) removeDraft(uiStore.get().root || '', path)
        if (!quiet) setMessage(t('msg.saved', { name: tab.name }))
        return true
      } catch (error) {
        if (error.status === 409) {
          patchTab(path, () => ({ version: null }))
          if (!quiet) setMessage(t('msg.staleWarn', { name: tab.name }))
        } else {
          if (!quiet) setMessage(t('msg.saveFailed', { error: error.message }))
        }
        return false
      } finally {
        uiStore.set({ busy: false })
      }
    }

    async function saveAllTabs() {
      const dirty = editorStore.get().tabs.filter((tab) => isDirty(tab))
      if (!dirty.length) {
        setMessage(t('msg.noDirty'))
        return { saved: 0, failed: 0 }
      }
      uiStore.set({ busy: true })
      let saved = 0
      let failed = 0
      for (const tab of dirty) {
        if (!isTextTab(tab) || !isWritable(tab)) {
          failed += 1
          continue
        }
        if (await saveTab(tab.path, true)) saved += 1
        else failed += 1
      }
      uiStore.set({ busy: false })
      setMessage(failed ? t('msg.saveAllPartial', { saved, failed }) : t('msg.saveAllDone', { saved }))
      return { saved, failed }
    }

    // Discard only this tab's in-memory edits. If the disk moved underneath a
    // dirty tab, prefer the real disk copy over the stale pre-edit baseline.
    async function revertTab(path) {
      const tab = editorStore.get().tabs.find((item) => item.path === path)
      if (!tab || !isDirty(tab)) return false
      if (!window.confirm(t('dialog.revertDirty', { name: tab.name }))) return false
      const root = uiStore.get().root || ''
      if (tab.stale) {
        await reloadTab(path)
        const now = editorStore.get().tabs.find((item) => item.path === path)
        if (!isDirty(now)) removeDraft(root, path)
        return true
      }
      patchTab(path, () => ({ text: tab.saved, stale: false }))
      removeDraft(root, path)
      setMessage(t('msg.reverted', { name: tab.name }))
      return true
    }

    // `endCol` (exclusive) selects a symbol at the destination; `surface` picks
    // which editor surface reveals it: 'edit' mounts the textarea with a caret
    // (Ctrl+G, terminal links, F12/Ctrl+Click) while 'read' keeps the native
    // reading surface and highlights the target there (single-click jump).
    function requestLineReveal(path, line, col, endCol, surface) {
      const tab = editorStore.get().tabs.find((item) => item.path === path)
      if (!tab || !isTextTab(tab)) return false
      if (editorStore.get().active !== path) editorStore.set({ active: path })
      if (tab.mode !== 'edit') patchTab(path, () => ({ mode: 'edit' }))
      const startCol = Math.max(1, Math.floor(Number(col) || 1))
      const end = Math.floor(Number(endCol))
      revealStore.set({
        path,
        line: Math.max(1, Math.floor(Number(line) || 1)),
        col: startCol,
        endCol: Number.isFinite(end) && end > startCol ? end : null,
        surface: surface === 'read' ? 'read' : 'edit',
        nonce: (revealStore.get().nonce || 0) + 1,
      })
      return true
    }

    /* --------------------------------------------------- navigation & links */

    // >>> testable:edit-tools
    function parseGotoSpec(raw, maxLine) {
      const value = String(raw === undefined || raw === null ? '' : raw).trim()
      if (!value) return null
      const match = /^:?(\d+)(?:\s*[:：,]\s*(\d+))?$/.exec(value)
      if (!match) return null
      const line = Number(match[1])
      const col = match[2] === undefined ? 1 : Number(match[2])
      if (!Number.isSafeInteger(line) || !Number.isSafeInteger(col) || line < 1 || col < 1) return null
      const cap = Number.isFinite(maxLine) && maxLine > 0 ? Math.floor(maxLine) : line
      return { line: Math.min(line, cap), col }
    }

    // Converts a 1-based line/column to a textarea selection offset. The column
    // is clamped to the end of that line; an out-of-range line lands at EOF.
    function lineColumnToOffset(text, line, col) {
      const source = String(text || '')
      const targetLine = Math.max(1, Math.floor(Number(line) || 1))
      let index = 0
      let current = 1
      while (current < targetLine) {
        const nl = source.indexOf('\n', index)
        if (nl < 0) return source.length
        index = nl + 1
        current += 1
      }
      let end = source.indexOf('\n', index)
      if (end < 0) end = source.length
      if (end > index && source.charCodeAt(end - 1) === 13) end -= 1
      const column = Math.max(1, Math.floor(Number(col) || 1))
      return index + Math.min(column - 1, end - index)
    }

    function looksLikeTerminalPath(path) {
      if (/^file:\/\//i.test(path)) return true
      if (/^[A-Za-z]:[\\/]/.test(path)) return true
      if (/[\\/]/.test(path)) return true
      return /\.[A-Za-z][A-Za-z0-9_+-]*$/.test(path)
    }

    // `path:line`, `path:line:col`, Windows drive letters and file:// URLs.
    // Times like 12:34 and URL ports like example.com:8080 are rejected unless
    // the part before the suffix really looks like a path.
    function parseTerminalLocation(raw) {
      let value = String(raw === undefined || raw === null ? '' : raw).trim()
      if (value.length >= 2) {
        const first = value[0]
        if ((first === '"' || first === "'") && value[value.length - 1] === first) value = value.slice(1, -1)
      }
      if (!value) return null
      let match = /^(.+):(\d+):(\d+)$/.exec(value)
      let path
      let line
      let col
      if (match) {
        path = match[1]
        line = Number(match[2])
        col = Number(match[3])
      } else {
        match = /^(.+):(\d+)$/.exec(value)
        if (!match) return null
        path = match[1]
        line = Number(match[2])
        col = 1
      }
      if (!path || !Number.isSafeInteger(line) || !Number.isSafeInteger(col) || line < 1 || col < 1) return null
      if (/^[A-Za-z][A-Za-z0-9+.-]*:\/\//.test(path) && !/^file:\/\//i.test(path)) return null
      if (!looksLikeTerminalPath(path)) return null
      return { path, line, col }
    }

    // Scan one terminal row. Double/single quoted paths may contain spaces; raw
    // tokens cover the common compiler and stack-trace shapes. Trailing
    // punctuation from `(path:line:col),` is trimmed before parsing.
    function findTerminalLinks(text) {
      const source = String(text || '')
      const links = []
      const occupied = []
      const quotes = /(['"])([^'"\r\n]+)\1/g
      let quoted
      while ((quoted = quotes.exec(source))) {
        const content = quoted[2]
        const start = quoted.index + 1
        const end = start + content.length
        const loc = parseTerminalLocation(content)
        if (!loc) continue
        links.push({ ...loc, start, end })
        occupied.push([start, end])
      }
      const tokens = /[^\s"'`<>]+/g
      let token
      while ((token = tokens.exec(source))) {
        const raw = token[0]
        let lead = 0
        while (lead < raw.length && '([{'.includes(raw[lead])) lead += 1
        let trail = raw.length
        while (trail > lead && ')]}>,.;:'.includes(raw[trail - 1])) trail -= 1
        if (trail <= lead) continue
        const start = token.index + lead
        const end = token.index + trail
        if (occupied.some(([from, to]) => start < to && end > from)) continue
        if (links.some((link) => start < link.end && end > link.start)) continue
        const loc = parseTerminalLocation(raw.slice(lead, trail))
        if (!loc) continue
        links.push({ ...loc, start, end })
      }
      links.sort((left, right) => left.start - right.start)
      return links
    }

    function normalizeTerminalPath(path, sep) {
      const raw = String(path || '')
      const clean = (input, absolute) => {
        const parts = []
        for (const part of String(input).split(/[\\/]+/)) {
          if (!part || part === '.') continue
          if (part === '..') {
            if (parts.length && parts[parts.length - 1] !== '..') parts.pop()
            else if (!absolute) parts.push('..')
          } else {
            parts.push(part)
          }
        }
        return parts
      }
      if (sep === '\\') {
        const drive = /^[A-Za-z]:/.exec(raw)
        if (drive) {
          const rest = raw.slice(2)
          const absolute = /^[\\/]/.test(rest)
          return drive[0] + (absolute ? '\\' : '') + clean(rest, absolute).join('\\')
        }
        if (raw.startsWith('\\\\')) return '\\\\' + clean(raw.slice(2), true).join('\\')
        const absolute = raw.startsWith('\\')
        return (absolute ? '\\' : '') + clean(raw, absolute).join('\\')
      }
      const absolute = raw.startsWith('/')
      return (absolute ? '/' : '') + clean(raw, absolute).join('/')
    }

    // Relative terminal paths are resolved against the workspace root (not the
    // shell's current directory, which xterm does not expose portably).
    function resolveTerminalTarget(rawPath, root) {
      let path = String(rawPath || '').trim()
      if (!path) return ''
      if (/^file:\/\//i.test(path)) {
        try {
          const url = new URL(path)
          let pathname = decodeURIComponent(url.pathname)
          if (url.hostname && url.hostname !== 'localhost') pathname = '//' + url.hostname + pathname
          if (/^\/[A-Za-z]:\//.test(pathname)) pathname = pathname.slice(1)
          path = pathname
        } catch {
          return path
        }
      }
      const base = String(root || '')
      const windows = /^[A-Za-z]:[\\/]/.test(base) || base.includes('\\')
      if (windows && path.startsWith('//')) path = '\\\\' + path.slice(2)
      if (/^[A-Za-z]:[\\/]/.test(path) || path.startsWith('\\\\')) return normalizeTerminalPath(path, '\\')
      if (path.startsWith('/')) return normalizeTerminalPath(path, '/')
      if (!base) return windows ? normalizeTerminalPath(path, '\\') : normalizeTerminalPath(path, '/')
      if (windows) return normalizeTerminalPath(base.replace(/[\\/]+$/, '') + '\\' + path.replace(/\//g, '\\'), '\\')
      return normalizeTerminalPath(base.replace(/[\\/]+$/, '') + '/' + path.replace(/\\/g, '/'), '/')
    }

    // Map a terminal buffer line to text plus the 1-based cell column of every
    // character, so wide (CJK) characters keep xterm link ranges aligned.
    function terminalLineText(line) {
      if (!line) return { text: '', columns: [] }
      const width = typeof line.length === 'number' ? line.length : 0
      if (width > 0 && typeof line.getCell === 'function') {
        let text = ''
        const columns = []
        for (let col = 0; col < width; col += 1) {
          let cell = null
          try {
            cell = line.getCell(col)
          } catch {
            cell = null
          }
          if (!cell) continue
          let chars = ''
          try {
            chars = typeof cell.getChars === 'function' ? cell.getChars() : ''
          } catch {
            chars = ''
          }
          if (!chars) continue
          for (let index = 0; index < chars.length; index += 1) {
            text += chars[index]
            columns.push(col + 1)
          }
        }
        return { text, columns }
      }
      let plain = ''
      try {
        plain = typeof line.translateToString === 'function' ? line.translateToString(true) : ''
      } catch {
        plain = ''
      }
      const columns = []
      for (let index = 0; index < plain.length; index += 1) columns.push(index + 1)
      return { text: plain, columns }
    }

    function createTerminalLinkProvider(term, onActivate) {
      return {
        provideLinks(rowNumber, callback) {
          let line = null
          try {
            line = term.buffer.active.getLine(rowNumber - 1)
          } catch {
            line = null
          }
          if (!line) {
            callback(undefined)
            return
          }
          const row = terminalLineText(line)
          const links = []
          for (const hit of findTerminalLinks(row.text)) {
            const startX = row.columns[hit.start]
            const endX = row.columns[hit.end - 1]
            if (!startX || !endX) continue
            links.push({
              text: row.text.slice(hit.start, hit.end),
              range: { start: { x: startX, y: rowNumber }, end: { x: endX, y: rowNumber } },
              activate: () => onActivate(hit),
            })
          }
          callback(links.length ? links : undefined)
        },
      }
    }
    // <<< testable:edit-tools

    /* ------------------------------------------------------- language service */
    // A small, dependency-free language layer shared by the three consumers of
    // source text: the React preview, the imperative edit rows and go-to-definition.
    // It is deliberately a lexer + declaration recogniser rather than a full
    // parser: every line is tokenised with whole-document state (block comments,
    // multi-line strings, template literals), identifiers receive a semantic
    // class (function / variable / parameter / type / property / builtin), and
    // declaration sites are kept so a click on a use can find its definition.
    // >>> testable:language

    function hlWords(source) {
      return new Set(String(source || '').trim().split(/\s+/).filter(Boolean))
    }

    const HL_EXT_LANG = {
      js: 'js', mjs: 'js', cjs: 'js', jsx: 'js',
      ts: 'ts', tsx: 'ts', mts: 'ts', cts: 'ts',
      py: 'python', pyw: 'python', pyi: 'python',
      java: 'java', kt: 'kotlin', kts: 'kotlin',
      c: 'c', 'h': 'c', cc: 'cpp', cpp: 'cpp', cxx: 'cpp', hpp: 'cpp', hh: 'cpp', hxx: 'cpp',
      cs: 'csharp',
      go: 'go', rs: 'rust', rb: 'ruby', php: 'php',
      swift: 'swift', dart: 'dart', lua: 'lua',
      sh: 'shell', bash: 'shell', zsh: 'shell', ksh: 'shell',
      ps1: 'powershell', psm1: 'powershell', psd1: 'powershell',
      sql: 'sql',
      html: 'html', htm: 'html', xhtml: 'html', xml: 'xml', svg: 'xml', xsd: 'xml', xsl: 'xml', plist: 'xml', vue: 'html', svelte: 'html',
      css: 'css', scss: 'scss', less: 'less',
      json: 'json', jsonc: 'json', json5: 'json',
      yml: 'yaml', yaml: 'yaml', toml: 'toml',
      md: 'markdown', markdown: 'markdown', mdx: 'markdown',
      txt: 'plain', log: 'plain', ini: 'ini', cfg: 'ini', conf: 'ini', properties: 'ini',
    }

    function languageOfPath(path) {
      const value = String(path || '')
      const base = (value.split(/[\\/]/).pop() || '').toLowerCase()
      if (!base) return 'plain'
      const dot = base.lastIndexOf('.')
      const ext = dot > 0 ? base.slice(dot + 1) : ''
      if (ext && HL_EXT_LANG[ext]) return HL_EXT_LANG[ext]
      if (base === 'dockerfile' || base.startsWith('dockerfile.')) return 'shell'
      if (base === 'makefile' || base === 'gnumakefile' || base === 'cmakelists.txt') return 'shell'
      return 'plain'
    }

    // ------------------------------------------------------------- word tables
    const HL_KW_JS = hlWords(`
      break case catch class const continue debugger default delete do else enum export extends finally for from function get if implements import in infer instanceof interface is keyof let namespace new of override private protected public readonly require return satisfies set static super switch this throw try type typeof var void while with yield async await as abstract declare module asserts
    `)
    const HL_CONST_JS = hlWords('true false null undefined NaN Infinity')
    const HL_TYPE_JS = hlWords(`
      string number boolean any unknown never object bigint symbol void Array ReadonlyArray Record Partial Required Pick Omit Exclude Extract NonNullable Promise Map WeakMap Set WeakSet Date RegExp Error URL File Blob Uint8Array Int32Array Float64Array
    `)
    const HL_BUILTIN_JS = hlWords(`
      console window document globalThis global process module exports Math JSON Object Function Boolean String Number Symbol BigInt Reflect Proxy Error TypeError RangeError SyntaxError ReferenceError EvalError URIError AggregateError Intl WebAssembly
      parseInt parseFloat isNaN isFinite decodeURI decodeURIComponent encodeURI encodeURIComponent
      setTimeout clearTimeout setInterval clearInterval queueMicrotask requestAnimationFrame cancelAnimationFrame structuredClone
      fetch localStorage sessionStorage navigator crypto performance URL URLSearchParams TextEncoder TextDecoder AbortController AbortSignal Event EventTarget CustomEvent MutationObserver ResizeObserver IntersectionObserver
    `)

    const HL_KW_PY = hlWords(`
      and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case
    `)
    const HL_CONST_PY = hlWords('True False None NotImplemented Ellipsis __name__ __file__ __doc__')
    const HL_BUILTIN_PY = hlWords(`
      abs aiter all anext any ascii bin bool breakpoint bytearray bytes callable chr classmethod compile complex delattr dict dir divmod enumerate eval exec filter float format frozenset getattr globals hasattr hash help hex id input int isinstance issubclass iter len list locals map max memoryview min next object oct open ord pow print property range repr reversed round set setattr slice sorted staticmethod str sum super tuple type vars zip __import__
      Exception BaseException ValueError TypeError KeyError IndexError NameError AttributeError RuntimeError StopIteration ZeroDivisionError OSError IOError FileNotFoundError ImportError ModuleNotFoundError NotImplementedError KeyboardInterrupt SystemExit
    `)

    const HL_KW_JAVA = hlWords(`
      abstract assert break case catch class const continue default do else enum extends final finally for goto if implements import instanceof interface native new package private protected public return static strictfp super switch synchronized this throw throws transient try var volatile while yield record sealed permits non-sealed
    `)
    const HL_TYPE_JAVA = hlWords(`
      boolean byte char short int long float double void String Integer Long Double Float Boolean Character Byte Short Math Object System Exception RuntimeException Thread Runnable
      List Map Set ArrayList HashMap HashSet LinkedList TreeMap Optional Stream Arrays Collections Objects StringBuilder StringBuffer
    `)

    const HL_KW_C = hlWords(`
      auto break case const continue default do else enum extern for goto if inline register restrict return sizeof static struct switch typedef union volatile while _Alignas _Alignof _Atomic _Generic _Imaginary _Noreturn _Static_assert _Thread_local
    `)
    const HL_TYPE_C = hlWords(`
      char short int long float double void signed unsigned _Bool _Complex size_t ssize_t ptrdiff_t int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t FILE wchar_t bool
    `)
    const HL_BUILTIN_C = hlWords(`
      printf fprintf sprintf snprintf scanf sscanf malloc calloc realloc free memcpy memmove memset memcmp strlen strcpy strncpy strcmp strncmp fopen fclose fread fwrite puts putchar getchar exit abort assert
    `)
    const HL_CONST_C = hlWords('NULL true false')

    const HL_KW_CPP = new Set([
      ...HL_KW_C,
      ...hlWords(`alignas alignof and and_eq asm bitand bitor bool catch char8_t char16_t char32_t class compl concept consteval constexpr constinit const_cast co_await co_return co_yield decltype delete dynamic_cast explicit export false friend mutable namespace new noexcept not not_eq nullptr operator or or_eq private protected public reinterpret_cast requires static_assert static_cast template this thread_local throw true try typeid typename using virtual wchar_t xor xor_eq final override`),
    ])
    const HL_TYPE_CPP = new Set([
      ...HL_TYPE_C,
      ...hlWords(`string wstring vector map unordered_map set unordered_set list deque array queue stack pair tuple shared_ptr unique_ptr weak_ptr optional variant any function iostream ostream istream stringstream`),
    ])
    const HL_BUILTIN_CPP = new Set([
      ...HL_BUILTIN_C,
      ...hlWords(`std cout cin cerr clog endl getline make_pair make_shared make_unique move forward swap sort find max min accumulate`),
    ])

    const HL_KW_CS = hlWords(`
      abstract as base break case catch checked class const continue default delegate do else enum event explicit extern finally fixed for foreach goto if implicit in interface internal is lock namespace new operator out override params private protected public readonly ref return sealed sizeof stackalloc static struct switch this throw try typeof unchecked unsafe using virtual volatile while async await record init required partial where get set value yield nameof when var dynamic
    `)
    const HL_TYPE_CS = hlWords(`
      bool byte char decimal double float int long object sbyte short string uint ulong ushort void IntPtr Task List Dictionary HashSet IEnumerable IEnumerator Nullable DateTime TimeSpan Guid Console Math Exception ArgumentException InvalidOperationException
    `)
    const HL_CONST_CS = hlWords('true false null')

    const HL_KW_KOTLIN = hlWords(`
      as break class continue do else false for fun if in interface is null object package return super this throw true try typealias typeof val var when while by catch constructor delegate dynamic field file finally get import init param property receiver set setparam where actual abstract annotation companion const crossinline data enum expect external final infix inline inner internal lateinit noinline open operator out override private protected public reified sealed suspend tailrec vararg
    `)
    const HL_TYPE_KOTLIN = hlWords(`Int Long Short Byte Double Float Boolean Char String Unit Any Nothing Array List MutableList Map MutableMap Set MutableSet Sequence Pair Triple Result`)
    const HL_BUILTIN_KOTLIN = hlWords('println print readLine listOf mutableListOf mapOf setOf arrayOf require check error TODO')

    const HL_KW_SWIFT = hlWords(`
      associatedtype class deinit enum extension fileprivate func import init inout internal let open operator private protocol public rethrows static struct subscript typealias var break case continue default defer do else fallthrough for guard if in repeat return throw switch where while as catch is super self Self
    `)
    const HL_CONST_SWIFT = hlWords('true false nil')
    const HL_TYPE_SWIFT = hlWords(`Int UInt Int8 Int16 Int32 Int64 Double Float Bool Character String Array Dictionary Set Optional Void Any AnyObject Result Error`)
    const HL_BUILTIN_SWIFT = hlWords('print debugPrint dump fatalError min max abs zip map filter reduce stride')

    const HL_KW_DART = hlWords(`
      abstract as assert async await break case catch class const continue covariant default deferred do dynamic else enum export extends extension external factory false final finally for Function get hide if implements import in interface is late library mixin new null on operator part required rethrow return set show static super switch sync this throw true try typedef var void while with yield
    `)
    const HL_TYPE_DART = hlWords(`int double num bool String List Map Set Object Future Stream Iterable Duration DateTime RegExp Uri Symbol Type Null Never`)
    const HL_BUILTIN_DART = hlWords('print stdout stdin sqrt max min parse tryParse toString')

    const HL_KW_PHP = hlWords(`
      abstract and array as break callable case catch class clone const continue declare default die do echo else elseif empty enddeclare endfor endforeach endif endswitch endwhile eval exit extends final finally fn for foreach function global goto if implements include include_once instanceof insteadof interface isset list match namespace new or print private protected public readonly require require_once return static switch throw trait try unset use var while xor yield
    `)
    const HL_TYPE_PHP = hlWords(`int integer float string bool boolean array object callable iterable mixed void null false true self parent static Closure Generator Exception Throwable Error Exception RuntimeException InvalidArgumentException`)

    const HL_KW_GO = hlWords(`
      break default func interface select case defer go map struct chan else goto package switch const fallthrough if range type continue for import return var
    `)
    const HL_TYPE_GO = hlWords(`bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr any comparable`)
    const HL_BUILTIN_GO = hlWords(`append cap close complex copy delete imag len make new panic print println real recover clear min max`)
    const HL_CONST_GO = hlWords('true false nil iota')

    const HL_KW_RUST = hlWords(`
      as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait type unsafe use where while abstract become box do final macro override priv typeof unsized virtual yield try union
    `)
    const HL_TYPE_RUST = hlWords(`
      i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str String Vec Option Result Box Rc Arc RefCell Cell HashMap HashSet BTreeMap BTreeSet VecDeque Cow Path PathBuf OsString OsStr CString CStr Ordering Duration Instant Iterator IntoIterator From Into AsRef AsMut Default Clone Copy Debug Display Error Send Sync Sized
    `)
    const HL_BUILTIN_RUST = hlWords(`
      println print eprintln eprint format format_args vec panic assert assert_eq assert_ne debug_assert debug_assert_eq todo unimplemented unreachable unreachable_unchecked matches write writeln cfg derive allow warn deny test cold inline
    `)
    const HL_CONST_RUST = hlWords('true false None Some Ok Err')

    const HL_KW_RUBY = hlWords(`
      BEGIN END alias and begin break case class def defined do else elsif end ensure for if in module next not or redo rescue retry return self super then undef unless until when while yield require require_relative include extend prepend attr_accessor attr_reader attr_writer private protected public
    `)
    const HL_CONST_RUBY = hlWords('true false nil')
    const HL_BUILTIN_RUBY = hlWords('puts print p pp raise loop lambda proc gets rand sleep format sprintf Integer Float String Array Hash')

    const HL_KW_LUA = hlWords(`
      and break do else elseif end false for function goto if in local nil not or repeat return then true until while
    `)
    const HL_BUILTIN_LUA = hlWords('print pairs ipairs next type tostring tonumber table string math io os pcall xpcall require select unpack rawset rawget setmetatable getmetatable error assert load tonumber')

    const HL_KW_SHELL = hlWords(`
      if then else elif fi for while until do done case esac in function select time coproc return exit break continue local export readonly declare typeset unset shift eval exec source trap set alias unalias
    `)
    const HL_BUILTIN_SHELL = hlWords('echo printf read cd pwd test true false export env bash sh cat grep sed awk find xargs mkdir rm cp mv touch chmod chown curl wget git node npm pnpm python python3 pip sudo kill ps sleep head tail sort uniq wc cut tr xdg-open start')

    const HL_KW_PS = hlWords(`
      if else elseif switch for foreach while do until break continue return function filter workflow param begin process end try catch finally throw trap exit in class enum using namespace hidden static data default
    `)
    const HL_BUILTIN_PS = hlWords('write-host write-output write-error get-childitem get-content set-content get-item get-process get-location set-location new-item remove-item copy-item move-item test-path select-object where-object foreach-object sort-object measure-object convertto-json convertfrom-json invoke-webrequest')

    const HL_KW_SQL = hlWords(`
      select from where insert update delete create alter drop truncate table view index trigger procedure function database schema into values set join inner left right full outer cross on using group by having order asc desc limit offset union all distinct as and or not null is in like glob between exists case when then else end begin commit rollback transaction primary key foreign references unique check default constraint auto_increment cascade restrict if replace temporary recursive over partition returning declare cursor open fetch close loop while for each row before after instead of exec execute call grant revoke alter column add modify rename to with
    `)
    const HL_TYPE_SQL = hlWords(`
      int integer bigint smallint tinyint decimal numeric float real double precision char varchar nvarchar text nchar binary varbinary blob date time datetime timestamp interval boolean bool bit json jsonb uuid serial bigserial money
    `)
    const HL_BUILTIN_SQL = hlWords(`
      count sum avg min max coalesce isnull ifnull nullif cast convert round floor ceil ceiling abs lower upper trim ltrim rtrim length char_length substring substr replace concat now current_date current_time current_timestamp dateadd datediff year month day hour minute second row_number rank dense_rank lead lag first_value last_value
    `)
    const HL_CONST_SQL = hlWords('true false null')

    const HL_CONST_CSS = hlWords('none block inline flex grid absolute relative fixed sticky static hidden visible inherit initial unset auto important')

    const HL_KW_YAML = hlWords('true false null yes no on off y n')

    // ---------------------------------------------------------- language specs
    // family selects the semantic annotator; the remaining fields drive the
    // stateful lexer.
    const HL_SPECS = {
      js: {
        family: 'js', line: ['//'], block: [['/*', '*/']], quotes: "'\"`", multilineQuotes: '`',
        decorator: true, regex: true, keywords: HL_KW_JS, constants: HL_CONST_JS, types: HL_TYPE_JS,
        builtins: HL_BUILTIN_JS, upperIsType: true, jsx: true,
      },
      ts: {
        family: 'js', line: ['//'], block: [['/*', '*/']], quotes: "'\"`", multilineQuotes: '`',
        decorator: true, regex: true, keywords: HL_KW_JS, constants: HL_CONST_JS, types: HL_TYPE_JS,
        builtins: HL_BUILTIN_JS, upperIsType: true, typescript: true, jsx: true,
      },
      python: {
        family: 'python', line: ['#'], block: [], quotes: "'\"", triple: true, prefixStrings: true,
        decorator: true, keywords: HL_KW_PY, constants: HL_CONST_PY, types: new Set(), builtins: HL_BUILTIN_PY,
        upperIsType: true, allCapsConst: false,
      },
      java: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: "'\"", decorator: true,
        keywords: HL_KW_JAVA, constants: hlWords('true false null'), types: HL_TYPE_JAVA, builtins: new Set(),
        upperIsType: true, colonParams: false, lang: 'java',
      },
      c: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: "'\"", preprocessor: true,
        keywords: HL_KW_C, constants: HL_CONST_C, types: HL_TYPE_C, builtins: HL_BUILTIN_C,
        upperIsType: true, colonParams: false, lang: 'c',
      },
      cpp: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: "'\"", preprocessor: true,
        keywords: HL_KW_CPP, constants: HL_CONST_C, types: HL_TYPE_CPP, builtins: HL_BUILTIN_CPP,
        upperIsType: true, colonParams: false, lang: 'cpp', rawStrings: true,
      },
      csharp: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: "'\"", preprocessor: true, decorator: false,
        keywords: HL_KW_CS, constants: HL_CONST_CS, types: HL_TYPE_CS, builtins: HL_TYPE_CS,
        upperIsType: true, colonParams: false, lang: 'csharp', verbatimStrings: true,
      },
      kotlin: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: "'\"", triple: true, multilineQuotes: '"',
        keywords: HL_KW_KOTLIN, constants: hlWords('true false null'), types: HL_TYPE_KOTLIN, builtins: HL_BUILTIN_KOTLIN,
        upperIsType: true, colonParams: true, lang: 'kotlin', declKw: true,
      },
      swift: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: '"', triple: true, multilineQuotes: '"',
        keywords: HL_KW_SWIFT, constants: HL_CONST_SWIFT, types: HL_TYPE_SWIFT, builtins: HL_BUILTIN_SWIFT,
        upperIsType: true, colonParams: true, lang: 'swift', declKw: true,
      },
      dart: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: "'\"", triple: true, multilineQuotes: "'\"",
        keywords: HL_KW_DART, constants: hlWords('true false null'), types: HL_TYPE_DART, builtins: HL_BUILTIN_DART,
        upperIsType: true, colonParams: false, lang: 'dart', declKw: true,
      },
      php: {
        family: 'c', line: ['//', '#'], block: [['/*', '*/']], quotes: "'\"", multilineQuotes: '', decorator: false,
        keywords: HL_KW_PHP, constants: hlWords('true false null TRUE FALSE NULL'), types: HL_TYPE_PHP, builtins: hlWords('echo print isset unset empty count strlen array_map array_filter array_keys in_array explode implode sprintf printf'),
        upperIsType: false, colonParams: false, lang: 'php',
      },
      go: {
        family: 'go', line: ['//'], block: [['/*', '*/']], quotes: "'\"`", multilineQuotes: '`',
        keywords: HL_KW_GO, constants: HL_CONST_GO, types: HL_TYPE_GO, builtins: HL_BUILTIN_GO,
        upperIsType: false,
      },
      rust: {
        family: 'rust', line: ['//'], block: [['/*', '*/']], quotes: '"', multilineQuotes: '',
        keywords: HL_KW_RUST, constants: HL_CONST_RUST, types: HL_TYPE_RUST, builtins: HL_BUILTIN_RUST,
        upperIsType: true, lifetimes: true,
      },
      ruby: {
        family: 'ruby', line: ['#'], block: [['=begin', '=end']], quotes: "'\"`", multilineQuotes: '',
        keywords: HL_KW_RUBY, constants: HL_CONST_RUBY, types: new Set(), builtins: HL_BUILTIN_RUBY,
        upperIsType: true, allCapsConst: false, rubyVars: true, regex: true,
      },
      lua: {
        family: 'lua', line: ['--'], block: [['--[[', ']]']], quotes: "'\"", multilineQuotes: '',
        keywords: HL_KW_LUA, constants: hlWords('true false nil'), types: new Set(), builtins: HL_BUILTIN_LUA,
        upperIsType: false,
      },
      shell: {
        family: 'shell', line: ['#'], block: [], quotes: "'\"`", multilineQuotes: '"',
        keywords: HL_KW_SHELL, constants: hlWords('true false'), types: new Set(), builtins: HL_BUILTIN_SHELL,
        upperIsType: false, shellVars: true, defaultPlain: true,
      },
      powershell: {
        family: 'powershell', line: ['#'], block: [['<#', '#>']], quotes: "'\"", multilineQuotes: '',
        keywords: HL_KW_PS, constants: hlWords('true false null $true $false $null'), types: new Set(), builtins: HL_BUILTIN_PS,
        upperIsType: false, ignoreCase: true, shellVars: true, hyphenIdents: true, defaultPlain: true,
      },
      sql: {
        family: 'sql', line: ['--'], block: [['/*', '*/']], quotes: "'\"", multilineQuotes: '',
        keywords: HL_KW_SQL, constants: HL_CONST_SQL, types: HL_TYPE_SQL, builtins: HL_BUILTIN_SQL,
        upperIsType: false, ignoreCase: true, sqlStrings: true, defaultPlain: true,
      },
      css: {
        family: 'css', line: [], block: [['/*', '*/']], quotes: "'\"", decorator: true, hashColor: true,
        keywords: new Set(), constants: HL_CONST_CSS, types: new Set(), builtins: new Set(),
        upperIsType: false, cssVars: false, defaultPlain: true, hyphenIdents: true,
      },
      scss: {
        family: 'css', line: ['//'], block: [['/*', '*/']], quotes: "'\"", decorator: true, hashColor: true,
        keywords: new Set(), constants: HL_CONST_CSS, types: new Set(), builtins: new Set(),
        upperIsType: false, cssVars: true, defaultPlain: true, hyphenIdents: true,
      },
      less: {
        family: 'css', line: ['//'], block: [['/*', '*/']], quotes: "'\"", decorator: true, hashColor: true,
        keywords: new Set(), constants: HL_CONST_CSS, types: new Set(), builtins: new Set(),
        upperIsType: false, cssVars: false, defaultPlain: true, hyphenIdents: true,
      },
      json: {
        family: 'json', line: ['//'], block: [['/*', '*/']], quotes: '"',
        keywords: new Set(), constants: hlWords('true false null'), types: new Set(), builtins: new Set(),
        upperIsType: false, jsonKeys: true, defaultPlain: true,
      },
      yaml: {
        family: 'yaml', line: ['#'], block: [], quotes: "'\"",
        keywords: new Set(), constants: HL_KW_YAML, types: new Set(), builtins: new Set(),
        upperIsType: false, yamlKeys: true, defaultPlain: true, hyphenIdents: true, ignoreCase: true,
      },
      toml: {
        family: 'toml', line: ['#'], block: [], quotes: "'\"", triple: true, multilineQuotes: '',
        keywords: new Set(), constants: HL_KW_YAML, types: new Set(), builtins: new Set(),
        upperIsType: false, tomlKeys: true, defaultPlain: true, hyphenIdents: true,
      },
      ini: {
        family: 'ini', line: [';', '#'], block: [], quotes: "'\"",
        keywords: new Set(), constants: HL_KW_YAML, types: new Set(), builtins: new Set(),
        upperIsType: false, iniKeys: true, defaultPlain: true, hyphenIdents: true, ignoreCase: true,
      },
      html: {
        family: 'markup', line: [], block: [], quotes: '',
        keywords: new Set(), constants: new Set(), types: new Set(), builtins: new Set(), upperIsType: false,
      },
      xml: {
        family: 'markup', line: [], block: [], quotes: '',
        keywords: new Set(), constants: new Set(), types: new Set(), builtins: new Set(), upperIsType: false,
      },
      markdown: {
        family: 'markdown', line: [], block: [], quotes: '',
        keywords: new Set(), constants: new Set(), types: new Set(), builtins: new Set(), upperIsType: false, defaultPlain: true,
      },
      plain: {
        family: 'plain', line: [], block: [], quotes: '',
        keywords: new Set(), constants: new Set(), types: new Set(), builtins: new Set(), upperIsType: false, defaultPlain: true,
      },
    }

    // ------------------------------------------------------------------ lexer
    const HL_NUMBER_RE = /(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?[\d_]+)?|\.\d[\d_]*(?:[eE][+-]?[\d_]+)?)(?:[uUlLfFdDnN]+)?/y
    const HL_HEX_COLOR_RE = /#[0-9a-fA-F]{3,8}(?![0-9a-fA-F])/y
    const HL_PY_PREFIX_RE = /(?:[rRbBuUfF]{1,2})?(?:"""|'''|"|')/y
    const HL_RUST_LIFETIME_RE = /'[A-Za-z_][A-Za-z0-9_]*(?!')/y

    function hlIsIdentStart(code) {
      return (
        (code >= 65 && code <= 90) ||
        (code >= 97 && code <= 122) ||
        code === 95 || code === 36 ||
        (code >= 0x00c0 && code <= 0x02af) ||
        (code >= 0x0370 && code <= 0x1fff) ||
        (code >= 0x3040 && code <= 0x9fff) ||
        (code >= 0xac00 && code <= 0xd7af)
      )
    }

    function hlIsIdentPart(code) {
      return hlIsIdentStart(code) || (code >= 48 && code <= 57)
    }

    // Reads from the opening delimiter index, returns the index just past the
    // closing delimiter. `quote` is one char, or three for Python-style triple
    // quotes. Backslash escapes work for every language; doubled quote escapes
    // cover SQL's '' and TOML's "".
    function hlReadQuoted(text, at, quote, options) {
      const n = text.length
      const qlen = quote.length
      let i = at + qlen
      const multiline = Boolean(options && options.multiline)
      const escapes = !(options && options.raw)
      while (i < n) {
        const ch = text[i]
        if (escapes && ch === '\\') {
          i += 2
          continue
        }
        if (text.startsWith(quote, i)) {
          if (options && options.doubled && text.startsWith(quote + quote, i)) {
            i += qlen * 2
            continue
          }
          return i + qlen
        }
        if (ch === '\n' && !multiline) return i
        i += 1
      }
      return n
    }

    function hlLexCode(text, spec) {
      const tokens = []
      const n = text.length
      const push = (type, start, end, cls) => {
        if (end > start) tokens.push({ type, start, end, text: text.slice(start, end), cls: cls || null })
      }
      const lineComments = spec.line || []
      const blocks = spec.block || []
      const quoteChars = spec.quotes || ''
      const multilineQuotes = spec.multilineQuotes || ''
      let i = 0
      let lineStart = true
      const atLineStart = (pos) => {
        let j = pos - 1
        while (j >= 0 && (text[j] === ' ' || text[j] === '\t')) j -= 1
        return j < 0 || text[j] === '\n'
      }
      while (i < n) {
        const ch = text[i]
        const code = text.charCodeAt(i)
        if (ch === '\n') {
          lineStart = true
          i += 1
          continue
        }
        if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\f' || ch === '\v') {
          i += 1
          continue
        }
        if (ch !== ' ' && ch !== '\t') {
          // A meaningful token resets the line-start flag after the checks that
          // need it below have had a chance to see it.
        }
        // Preprocessor directives (#include, #define, #region ...) take the whole
        // line; Rust attributes `#[...]` are not preprocessor lines.
        if (spec.preprocessor && ch === '#' && atLineStart(i)) {
          let end = text.indexOf('\n', i)
          if (end < 0) end = n
          push('meta', i, end, 'meta')
          i = end
          continue
        }
        if (i === 0 && ch === '#' && text[1] === '!') {
          let end = text.indexOf('\n', i)
          if (end < 0) end = n
          push('comment', i, end, 'com')
          i = end
          continue
        }
        // String prefixes come before identifiers: Python's f"..." / rb'...'.
        if (spec.prefixStrings && (hlIsIdentStart(code) || ch === '"' || ch === "'")) {
          HL_PY_PREFIX_RE.lastIndex = i
          const m = HL_PY_PREFIX_RE.exec(text)
          if (m && m.index === i) {
            const raw = m[0]
            let q = ''
            if (raw.endsWith('"""')) q = '"""'
            else if (raw.endsWith("'''")) q = "'''"
            else q = raw[raw.length - 1]
            const openAt = i + raw.length - q.length
            const end = hlReadQuoted(text, openAt, q, { multiline: q.length === 3 })
            push('string', i, end, 'str')
            i = end
            lineStart = false
            continue
          }
        }
        let matchedComment = false
        for (const marker of lineComments) {
          if (!text.startsWith(marker, i)) continue
          // Lua's block comment start `--[[` is checked below through blocks;
          // a plain line comment must not swallow it.
          if (marker === '--' && blocks.some((pair) => pair[0].startsWith('--') && text.startsWith(pair[0], i))) continue
          let end = text.indexOf('\n', i)
          if (end < 0) end = n
          push('comment', i, end, 'com')
          i = end
          matchedComment = true
          break
        }
        if (matchedComment) continue
        let matchedBlock = false
        for (const pair of blocks) {
          if (!text.startsWith(pair[0], i)) continue
          const closeAt = text.indexOf(pair[1], i + pair[0].length)
          const end = closeAt < 0 ? n : closeAt + pair[1].length
          push('comment', i, end, 'com')
          i = end
          matchedBlock = true
          break
        }
        if (matchedBlock) continue
        // PHP/XML processing instructions are not interesting syntactically.
        if (spec.family === 'c' && spec.lang === 'php' && (text.startsWith('<?', i) || text.startsWith('?>', i))) {
          const end = i + 2
          push('meta', i, end, 'meta')
          i = end
          lineStart = false
          continue
        }
        // Rust lifetimes / loop labels: 'a, 'static — but not a char literal 'a'.
        if (spec.lifetimes && ch === "'") {
          HL_RUST_LIFETIME_RE.lastIndex = i
          const lm = HL_RUST_LIFETIME_RE.exec(text)
          if (lm && lm.index === i) {
            push('meta', i, i + lm[0].length, 'type')
            i += lm[0].length
            lineStart = false
            continue
          }
        }
        // Shell / PowerShell variable expansions. $name is already an identifier
        // run (we allow $ as an identifier start); ${name} and specials need care.
        if (spec.shellVars && ch === '$') {
          if (text[i + 1] === '{') {
            const close = text.indexOf('}', i + 2)
            const end = close < 0 ? i + 2 : close + 1
            const raw = text.slice(i, end)
            const name = raw.slice(2, -1).replace(/^[!#]/, '').split(/[:\-+=?*@%^/\\[]/)[0]
            tokens.push({ type: 'ident', start: i, end, text: raw, name: name || raw, cls: 'var', role: null, shellVar: true })
            i = end
            lineStart = false
            continue
          }
          if (text[i + 1] && /[0-9?!#@$*\-]/.test(text[i + 1])) {
            push('meta', i, i + 2, 'builtin')
            i += 2
            lineStart = false
            continue
          }
          if (spec.family === 'powershell' && hlIsIdentStart(text.charCodeAt(i + 1) || 0)) {
            // PowerShell variables include $name and ${env:PATH}; the generic
            // identifier reader below already keeps the leading $.
          }
        }
        // Decorators and CSS at-rules.
        if (ch === '@' && spec.decorator && hlIsIdentStart(text.charCodeAt(i + 1) || 0)) {
          let j = i + 1
          j += 1
          while (j < n && hlIsIdentPart(text.charCodeAt(j))) j += 1
          push('meta', i, j, 'meta')
          i = j
          lineStart = false
          continue
        }
        if (ch === '#' && spec.hashColor) {
          HL_HEX_COLOR_RE.lastIndex = i
          const hm = HL_HEX_COLOR_RE.exec(text)
          if (hm && hm.index === i) {
            push('number', i, i + hm[0].length, 'num')
            i += hm[0].length
            lineStart = false
            continue
          }
        }
        // JavaScript / Ruby regex literals: only where an expression may start.
        if (spec.regex && ch === '/' && text[i + 1] !== '/' && text[i + 1] !== '*') {
          const prev = tokens.length ? tokens[tokens.length - 1] : null
          const allowed =
            !prev ||
            (prev.type === 'op' && !/^(\+\+|--|\)|\])$/.test(prev.text)) ||
            (prev.type === 'punct' && /^[([{,;:?]$/.test(prev.text)) ||
            (prev.type === 'ident' && /^(return|throw|case|delete|void|typeof|instanceof|in|of|new|yield|await|else|do|and|or|not|when)$/.test(prev.text))
          if (allowed) {
            let j = i + 1
            let inClass = false
            let ok = false
            while (j < n) {
              const c = text[j]
              if (c === '\\') { j += 2; continue }
              if (c === '\n') break
              if (c === '[') inClass = true
              else if (c === ']') inClass = false
              else if (c === '/' && !inClass) { ok = true; j += 1; break }
              j += 1
            }
            if (ok) {
              while (j < n && /[a-z]/i.test(text[j])) j += 1
              push('string', i, j, 'str')
              i = j
              lineStart = false
              continue
            }
          }
        }
        // Strings (triple first, then the configured single-char quotes).
        if (spec.triple && (text.startsWith('"""', i) || text.startsWith("'''", i))) {
          const q = text.startsWith('"""', i) ? '"""' : "'''"
          const end = hlReadQuoted(text, i, q, { multiline: true })
          push('string', i, end, 'str')
          i = end
          lineStart = false
          continue
        }
        if (spec.verbatimStrings && ch === '@' && text[i + 1] === '"') {
          // C# verbatim string: @"...""..." spans lines, only "" is an escape.
          let j = i + 2
          while (j < n) {
            if (text[j] === '"') {
              if (text[j + 1] === '"') { j += 2; continue }
              j += 1
              break
            }
            j += 1
          }
          push('string', i, j, 'str')
          i = j
          lineStart = false
          continue
        }
        if (quoteChars.includes(ch)) {
          const end = hlReadQuoted(text, i, ch, {
            multiline: multilineQuotes.includes(ch),
            doubled: Boolean(spec.sqlStrings && ch === "'"),
          })
          push('string', i, end, 'str')
          i = end
          lineStart = false
          continue
        }
        // Raw strings C++ R"delim( ... )delim" — at least keep them from being
        // scanned as code; exact delimiter support is not needed for highlighting.
        if (spec.rawStrings && ch === 'R' && text[i + 1] === '"') {
          const paren = text.indexOf('(', i + 2)
          if (paren > 0 && paren - i <= 18) {
            const delim = text.slice(i + 2, paren)
            const closeAt = text.indexOf(')' + delim + '"', paren + 1)
            const end = closeAt < 0 ? n : closeAt + delim.length + 2
            push('string', i, end, 'str')
            i = end
            lineStart = false
            continue
          }
        }
        // Numbers, including .5 and digit separators.
        if ((code >= 48 && code <= 57) || (ch === '.' && text.charCodeAt(i + 1) >= 48 && text.charCodeAt(i + 1) <= 57)) {
          HL_NUMBER_RE.lastIndex = i
          const nm = HL_NUMBER_RE.exec(text)
          if (nm && nm.index === i) {
            push('number', i, i + nm[0].length, 'num')
            i += nm[0].length
            lineStart = false
            continue
          }
        }
        if (hlIsIdentStart(code)) {
          let j = i + 1
          while (j < n) {
            if (hlIsIdentPart(text.charCodeAt(j))) { j += 1; continue }
            // PowerShell cmdlet/function names: Verb-Noun, but `a-b` without
            // letters on the right stays subtraction.
            if (spec.hyphenIdents && text[j] === '-' && hlIsIdentStart(text.charCodeAt(j + 1) || 0)) { j += 1; continue }
            break
          }
          tokens.push({ type: 'ident', start: i, end: j, text: text.slice(i, j), cls: null, role: null })
          i = j
          lineStart = false
          continue
        }
        if (ch === ':' && (text[i + 1] === '=' || text[i + 1] === ':')) {
          push('op', i, i + 2, null)
          i += 2
          lineStart = false
          continue
        }
        if ('+-*/%=<>!&|^~?@\\#'.includes(ch)) {
          let j = i + 1
          while (j < n && '+-*/%=<>!&|^~?@\\#'.includes(text[j])) {
            // Do not swallow a comment opener inside an operator run.
            if (text[j] === '/' && (text[j + 1] === '/' || text[j + 1] === '*')) break
            j += 1
          }
          push('op', i, j, null)
          i = j
          lineStart = false
          continue
        }
        if ('{}[]();,.:'.includes(ch)) {
          push('punct', i, i + 1, null)
          i += 1
          lineStart = false
          continue
        }
        // Anything else is opaque punctuation; keep its extent so a click can
        // still resolve to the exact source offset.
        push('punct', i, i + 1, null)
        i += 1
        lineStart = false
      }
      return tokens
    }

    // HTML / XML / Vue / Svelte template markup. Tags, attributes, quoted values,
    // comments, doctype and entities get their own classes. Embedded script/style
    // bodies are left as plain text: the outer markup still reads correctly and
    // no half-parsed JavaScript leaks into tag colouring.
    function hlLexMarkup(text) {
      const tokens = []
      const n = text.length
      const push = (type, start, end, cls) => {
        if (end > start) tokens.push({ type, start, end, text: text.slice(start, end), cls: cls || null })
      }
      let i = 0
      let scriptBody = ''
      // Built lazily and reused for every <script>/<style> close-tag search.
      // Calling text.toLowerCase() inside the loop was O(scripts * document).
      let lowerText = null
      while (i < n) {
        if (scriptBody) {
          // Raw body of <script>/<style>: consume until the matching closing tag.
          if (lowerText === null) lowerText = text.toLowerCase()
          const closeAt = lowerText.indexOf('</' + scriptBody, i)
          const end = closeAt < 0 ? n : closeAt
          i = end
          scriptBody = ''
          continue
        }
        const ch = text[i]
        if (ch !== '<') {
          // Text run: stop at the next tag opener. Entities are coloured inside
          // the run so a single pass is enough.
          let end = text.indexOf('<', i)
          if (end < 0) end = n
          let cursor = i
          while (cursor < end) {
            const amp = text.indexOf('&', cursor)
            if (amp < 0 || amp >= end) break
            const semi = text.indexOf(';', amp + 1)
            if (semi > amp && semi - amp <= 12 && /^&[#A-Za-z0-9]+;$/.test(text.slice(amp, semi + 1))) {
              if (amp > cursor) push('plain', cursor, amp, null)
              push('number', amp, semi + 1, 'num')
              cursor = semi + 1
            } else {
              cursor = amp + 1
            }
          }
          // Text itself is not emitted as a token; gaps are painted plain by the
          // parts builder. Only entities above break it up.
          i = end
          continue
        }
        if (text.startsWith('<!--', i)) {
          const closeAt = text.indexOf('-->', i + 4)
          const end = closeAt < 0 ? n : closeAt + 3
          push('comment', i, end, 'com')
          i = end
          continue
        }
        if (text.startsWith('<![CDATA[', i)) {
          const closeAt = text.indexOf(']]>', i + 9)
          const end = closeAt < 0 ? n : closeAt + 3
          push('string', i, end, 'str')
          i = end
          continue
        }
        if (text.startsWith('<!', i) || text.startsWith('<?', i)) {
          const closeAt = text.indexOf('>', i + 2)
          const end = closeAt < 0 ? n : closeAt + 1
          push('meta', i, end, 'meta')
          i = end
          continue
        }
        // Opening or closing tag.
        let j = i + 1
        let closing = false
        if (text[j] === '/') { closing = true; j += 1 }
        if (!/[A-Za-z_]/.test(text[j] || '')) {
          push('op', i, i + 1, null)
          i += 1
          continue
        }
        const nameStart = j
        while (j < n && /[A-Za-z0-9_:.-]/.test(text[j])) j += 1
        const tagName = text.slice(nameStart, j).toLowerCase()
        push('tag', nameStart, j, 'tag')
        // Attributes until the closing > (quotes respected).
        while (j < n) {
          if (text[j] === '>') { j += 1; break }
          if (text[j] === '/' && text[j + 1] === '>') { j += 2; break }
          if (text[j] === '<' && text[j + 1] === '/') break
          if (/\s/.test(text[j])) { j += 1; continue }
          // Attribute name (Vue/Alpine shorthands : @ # included).
          if (!/[A-Za-z_@:#.\[(]/.test(text[j])) { j += 1; continue }
          const attrStart = j
          j += 1
          let bracket = 0
          while (j < n) {
            const c = text[j]
            if (c === '[') bracket += 1
            else if (c === ']') bracket = Math.max(0, bracket - 1)
            if (bracket === 0 && (c === '=' || c === '>' || c === '/' || /\s/.test(c))) break
            j += 1
          }
          push('attr', attrStart, j, 'attr')
          while (j < n && /\s/.test(text[j])) j += 1
          if (text[j] === '=') {
            j += 1
            while (j < n && /\s/.test(text[j])) j += 1
            const q = text[j]
            if (q === '"' || q === "'") {
              const end = hlReadQuoted(text, j, q, { multiline: true })
              push('string', j, end, 'str')
              j = end
            } else {
              const valueStart = j
              while (j < n && !/[\s>]/.test(text[j])) j += 1
              push('string', valueStart, j, 'str')
            }
          }
        }
        i = j
        if (!closing && (tagName === 'script' || tagName === 'style')) scriptBody = tagName
      }
      return tokens
    }

    // ----------------------------------------------------------- annotator utils
    function hlWordIn(set, word, lower) {
      if (!set || !set.size) return false
      return set.has(word) || (lower !== undefined && set.has(lower))
    }

    function hlBaseClass(tok, spec, lower) {
      const word = tok.text
      const key = spec.ignoreCase ? lower : word
      if (hlWordIn(spec.constants, key, lower) || hlWordIn(spec.constants, word, lower)) {
        tok.literal = true
        return 'const'
      }
      if (hlWordIn(spec.keywords, key, lower)) return 'kw'
      if (hlWordIn(spec.types, key, lower)) return 'type'
      if (hlWordIn(spec.builtins, key, lower)) return 'builtin'
      if (spec.upperIsType && /^[A-Z][A-Za-z0-9_]*$/.test(word)) {
        if (spec.allCapsConst !== false && word.length > 1 && /^[A-Z][A-Z0-9_]*$/.test(word)) return 'const'
        return 'type'
      }
      return spec.defaultPlain ? null : 'var'
    }

    function hlDefine(tok, kind, cls) {
      if (!tok) return
      tok.role = 'def'
      tok.kind = kind
      if (cls) tok.cls = cls
    }

    function hlRef(tok, kind, cls) {
      if (!tok) return
      if (!tok.role) {
        tok.role = 'ref'
        tok.kind = kind || 'variable'
      }
      if (!cls) return
      if (cls === 'fn' && (tok.cls === 'kw' || tok.cls === 'const' || tok.cls === 'type' || tok.cls === 'builtin')) return
      if (cls === 'prop' && (tok.cls === 'kw' || tok.cls === 'const' || tok.cls === 'type')) return
      tok.cls = cls
    }

    function hlBuildPairs(code) {
      const open = new Map()
      const close = new Map()
      const stack = []
      const pairs = { ')': '(', ']': '[', '}': '{' }
      for (let i = 0; i < code.length; i += 1) {
        const t = code[i]
        if (t.type !== 'punct') continue
        const text = t.text
        if (text === '(' || text === '[' || text === '{') stack.push({ text, i })
        else if (pairs[text]) {
          // Tolerate mismatches (editing half-written code) by unwinding to the
          // nearest matching opener instead of throwing.
          let at = stack.length - 1
          while (at >= 0 && stack[at].text !== pairs[text]) at -= 1
          if (at >= 0) {
            const opener = stack[at]
            stack.length = at
            open.set(opener.i, i)
            close.set(i, opener.i)
          }
        }
      }
      return { open, close }
    }

    function hlIsMember(prev) {
      return Boolean(prev) && (prev.text === '.' || prev.text === '?.' || prev.text === '->' || prev.text === '::')
    }

    // Index of the next token at or after `at` that sits at the same bracket
    // depth, starting from a delimiter. Used for function bodies/prototypes.
    function hlAfterClose(code, pairs, closeAt) {
      let p = closeAt + 1
      while (p < code.length) {
        const t = code[p]
        // Qualifiers between ) and { / ; in C-family signatures.
        if (t.type === 'ident' && /^(throws|where)$/.test(t.text)) {
          p += 1
          // Skip the exception/type list that belongs to the qualifier.
          while (p < code.length) {
            const x = code[p]
            if (x.type === 'ident' || x.type === 'punct' && (x.text === ',' || x.text === '.' || x.text === '[' || x.text === ']') || x.type === 'op' && /^([<>&*:]+)$/.test(x.text)) {
              p += 1
              continue
            }
            break
          }
          continue
        }
        if (t.type === 'ident' && /^(const|noexcept|override|final|mutable|volatile|synchronized|async|requires|sealed|abstract|extern|inline|constexpr|virtual)$/.test(t.text)) {
          p += 1
          // noexcept(expr) / requires(...) carry a parenthesised clause.
          if (code[p] && code[p].text === '(' && pairs.open && pairs.open.has(p)) p = pairs.open.get(p) + 1
          continue
        }
        // C++ constructor initializer list: `Foo() : a(1), b(2) {`.
        if (t.text === ':' && p + 1 < code.length) {
          let q = p + 1
          let depth = 0
          while (q < code.length) {
            const x = code[q]
            if (depth === 0 && (x.text === '{' || x.text === ';')) return q
            if (x.type === 'punct') {
              if (x.text === '(' || x.text === '{') depth += 1
              else if (x.text === ')' || x.text === '}') depth -= 1
            }
            q += 1
          }
          return p
        }
        return p
      }
      return -1
    }

    // Marks binding identifiers inside a parameter list.
    //   colonStyle: `name: Type` (Kotlin/Swift/TS) — the first identifier of a
    //               segment is the binding.
    //   otherwise:  `Type name` (C/Java/C#/PHP/Go) — the last identifier before
    //               `=` in the segment is the binding.
    // The `{...}` body that follows a parameter list, when there is one. Used to
    // give parameters (and other locals) a lexical lifetime for go-to-definition,
    // so a parameter named `prefix` in a constructor cannot shadow a field for
    // references in a different method.
    function hlBodyScopeAfter(code, closeAt) {
      for (let q = closeAt + 1; q < code.length && q < closeAt + 120; q += 1) {
        const t = code[q]
        if (t.text === ';') return null
        if (t.text === '=>') {
          if (!(code[q + 1] && code[q + 1].text === '{')) return null
          q += 1
          const open = code[q]
          let depth = 0
          for (let k = q; k < code.length; k += 1) {
            if (code[k].text === '{') depth += 1
            else if (code[k].text === '}') {
              depth -= 1
              if (depth === 0) return { start: open.start, end: code[k].end }
            }
          }
          return null
        }
        if (t.text === '=' && !(code[q + 1] && code[q + 1].text === '>')) {
          // Expression-bodied function/method (Kotlin `= expr`, C++ `= default`).
          return null
        }
        if (t.text === '{') {
          let depth = 0
          for (let k = q; k < code.length; k += 1) {
            if (code[k].text === '{') depth += 1
            else if (code[k].text === '}') {
              depth -= 1
              if (depth === 0) return { start: t.start, end: code[k].end }
            }
          }
          return null
        }
      }
      return null
    }

    function hlMarkParams(code, openAt, closeAt, style, roles) {
      const bodyScope = hlBodyScopeAfter(code, closeAt)
      // Split the span at top-level (relative to this parameter list) commas.
      let depth = 0
      let angle = 0
      let start = openAt + 1
      const segments = []
      for (let p = openAt + 1; p < closeAt; p += 1) {
        const t = code[p]
        if (t.type === 'punct') {
          const x = t.text
          if (x === '(' || x === '[' || x === '{') depth += 1
          else if (x === ')' || x === ']' || x === '}') depth = Math.max(0, depth - 1)
          else if (x === ',' && depth === 0 && angle === 0) {
            segments.push([start, p])
            start = p + 1
          }
        } else if (t.type === 'op') {
          if (t.text === '<') angle += 1
          else if (t.text === '>') angle = Math.max(0, angle - 1)
          else if (t.text === '>>' || t.text === '>>>') angle = Math.max(0, angle - 2)
        }
      }
      if (start < closeAt) segments.push([start, closeAt])
      for (const [from, to] of segments) {
        // Cut a default value at the segment's own top level.
        let d = 0
        let end = to
        for (let p = from; p < to; p += 1) {
          const t = code[p]
          if (t.type === 'punct') {
            if (t.text === '(' || t.text === '[' || t.text === '{') d += 1
            else if (t.text === ')' || t.text === ']' || t.text === '}') d = Math.max(0, d - 1)
          }
          if (d === 0 && t.type === 'op' && t.text === '=') { end = p; break }
        }
        const idents = []
        let d2 = 0
        for (let p = from; p < end; p += 1) {
          const t = code[p]
          if (t.type === 'punct') {
            if (t.text === '(' || t.text === '[' || t.text === '{') d2 += 1
            else if (t.text === ')' || t.text === ']' || t.text === '}') d2 = Math.max(0, d2 - 1)
          }
          if (t.type === 'ident') idents.push({ tok: t, idx: p, depth: d2, angle })
        }
        if (!idents.length) continue
        let binding = null
        if (style === 'first') {
          binding = idents[0].tok
        } else if (style === 'colon') {
          // Skip leading TS modifiers (public/private/readonly) and Rust `mut`.
          const first = idents.find((x) => !/^(public|private|protected|readonly|override|mut|ref|out|in)$/.test(x.tok.text))
          if (!first) continue
          const afterFirst = code[first.idx + 1]
          // Destructured parameter `{a, b}: T` has no single binding; leave the
          // pieces as ordinary identifiers rather than guessing.
          if (afterFirst && afterFirst.text === ':') binding = first.tok
          else if (idents.length === 1) binding = first.tok
          else {
            // Go/Rust `mut x`: only one candidate after dropping modifiers.
            const rest = idents.filter((x) => x !== first && !/^(mut|ref|const)$/.test(x.tok.text))
            if (!rest.length && first) binding = first.tok
          }
        } else {
          binding = idents[idents.length - 1].tok
        }
        if (binding && binding.type === 'ident' && binding.cls !== 'type' && binding.cls !== 'kw' && binding.cls !== 'const' && !/^(void|mut|ref|out|in|params|this)$/.test(binding.text)) {
          hlDefine(binding, 'param', binding.cls === 'type' ? 'var' : binding.cls === 'builtin' ? 'builtin' : 'var')
          if (bodyScope) binding.scope = bodyScope
          roles.push(binding)
        }
      }
    }

    // A small stack of enclosing brace owners lets method/property heuristics
    // know whether they are inside a class/struct/object body. Only the presence
    // of a class-like owner matters; it is intentionally tolerant of TS types.
    function hlClassScopes(code, pairs, classWords) {
      const scopes = new Array(code.length).fill(null)
      const stack = []
      for (let p = 0; p < code.length; p += 1) {
        const t = code[p]
        if (t.type === 'punct' && t.text === '{') {
          let owner = null
          // Look back past class/struct/interface/object header until the statement boundary.
          for (let q = p - 1, steps = 0; q >= 0 && steps < 24; q -= 1, steps += 1) {
            const x = code[q]
            if (x.type === 'punct' && (x.text === ';' || x.text === '}' || x.text === '{')) break
            if (x.type === 'ident' && classWords.has(x.text)) { owner = x.text; break }
          }
          stack.push({ owner })
        } else if (t.type === 'punct' && t.text === '}') {
          stack.pop()
        }
        scopes[p] = stack.length ? stack[stack.length - 1].owner : null
      }
      return scopes
    }

    function hlGapNewline(text, left, right) {
      return text.slice(left.end, right.start).includes('\n')
    }

    const HL_JS_DECL_MODIFIERS = new Set(['async', 'static', 'get', 'set', 'public', 'private', 'protected', 'readonly', 'abstract', 'override', 'declare'])

    // Does the token at `at` start a function expression / arrow function?
    function hlJsLooksFunction(code, pairs, at) {
      let q = at
      if (!code[q]) return false
      if (code[q].text === 'async') q += 1
      const t = code[q]
      if (!t) return false
      if (t.text === 'function') return true
      if (t.type === 'ident' && code[q + 1] && code[q + 1].text === '=>') return true
      if (t.text === '(' && pairs.open.has(q)) {
        const close = pairs.open.get(q)
        const after = code[close + 1]
        if (after && after.text === '=>') return true
        // TS generic arrow: <T>(x: T) => ...
      }
      return false
    }

    function hlAnnotateJS(code, text, spec, pairs, scopes, roles) {
      const ts = Boolean(spec.typescript)
      const n = code.length
      const declWords = new Set(['const', 'let', 'var', 'using'])

      // Read a variable declaration beginning at keyword index p. It records
      // every top-level binding (including comma-separated declarators) and
      // classifies arrow/function initialisers as functions.
      const markDeclaration = (p) => {
        let q = p + 1
        let expecting = true
        let inInit = false
        let prev = code[p]
        while (q < n) {
          const t = code[q]
          if (!t) break
          if (!expecting && prev && hlGapNewline(text, prev, t)) {
            // A newline ends the statement unless the previous token asks for
            // continuation or the next line starts a comma-separated binding.
            const continues = prev.type === 'op' && !/^(\+\+|--|!|~)$/.test(prev.text)
            const prevWord = prev.type === 'ident' && /^(const|let|var|of|in|await|yield|return|new|typeof|void|delete)$/.test(prev.text)
            if (!continues && !prevWord && t.text !== ',' && inInit) break
          }
          if (expecting) {
            if (t.type === 'ident' && t.cls !== 'kw') {
              // Optional TS definite assignment `x!` / optional `x?`.
              let r = q + 1
              if (code[r] && (code[r].text === '!' || code[r].text === '?')) r += 1
              // Skip a TS type annotation before the initializer.
              if (ts && code[r] && code[r].text === ':') {
                r += 1
                while (r < n) {
                  const x = code[r]
                  if (x.text === '=' || x.text === ',' || x.text === ';') break
                  if (x.text === '(' || x.text === '[' || x.text === '{') {
                    const c = pairs.open.get(r)
                    r = c === undefined ? r + 1 : c + 1
                    continue
                  }
                  r += 1
                }
              }
              let kind = 'variable'
              if (code[r] && code[r].text === '=' && hlJsLooksFunction(code, pairs, r + 1)) kind = 'function'
              const allCapsConst = t.text.length > 1 && /^[A-Z][A-Z0-9_]*$/.test(t.text) && code[p].text === 'const'
              hlDefine(t, kind, kind === 'function' ? 'fn' : allCapsConst ? 'const' : 'var')
              roles.push(t)
              q = r
              prev = t
              expecting = false
              if (code[q] && code[q].text === '=') {
                inInit = true
                prev = code[q]
                q += 1
              }
              continue
            }
            if (t.text === '{' || t.text === '[') {
              const close = pairs.open.get(q)
              const after = close === undefined ? q + 1 : close + 1
              const kind = code[after] && code[after].text === '=' && hlJsLooksFunction(code, pairs, after + 1) ? 'function' : 'variable'
              hlDefinePattern(close, kind, roles, code, pairs, q)
              q = after
              expecting = false
              if (code[q] && code[q].text === '=') {
                inInit = true
                prev = code[q]
                q += 1
              }
              continue
            }
            break
          }
          // Inside an initializer: only top-level commas can start another
          // binding; bracket groups are skipped wholesale.
          if (t.type === 'punct' && (t.text === '(' || t.text === '[' || t.text === '{')) {
            const close = pairs.open.get(q)
            if (close === undefined) break
            prev = code[close]
            q = close + 1
            continue
          }
          if (t.text === ',') {
            expecting = true
            inInit = false
            prev = t
            q += 1
            continue
          }
          if (t.text === ';' || t.text === ')' || (t.type === 'ident' && (t.text === 'of' || t.text === 'in'))) break
          prev = t
          q += 1
        }
      }
      const hlDefinePattern = (close, kind, rolesList, codeList, pairMap, openAt) => {
        if (close === undefined) return
        let nested = 0
        for (let k = openAt + 1; k < close; k += 1) {
          const t = codeList[k]
          if (t.type === 'punct' && (t.text === '{' || t.text === '[')) nested += 1
          else if (t.type === 'punct' && (t.text === '}' || t.text === ']')) nested -= 1
          if (t.type !== 'ident' || t.cls === 'kw' || t.cls === 'const' || t.cls === 'type') continue
          const before = codeList[k - 1]
          const after = codeList[k + 1]
          if (before && before.text === '=') continue
          if (after && after.text === ':' && codeList[k - 2] && codeList[k - 2].text !== '...') continue
          if (before && (before.text === '.' || before.text === '?.')) continue
          if (after && after.text === '(') continue
          hlDefine(t, kind === 'function' ? 'function' : 'variable', 'var')
          rolesList.push(t)
        }
      }

      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        // const / let / var declarations
        if (declWords.has(t.text) && t.cls === 'kw') {
          markDeclaration(p)
          continue
        }
        if (t.text === 'function') {
          let q = p + 1
          if (code[q] && code[q].text === '*') q += 1
          if (code[q] && code[q].type === 'ident') {
            hlDefine(code[q], 'function', 'fn')
            roles.push(code[q])
            q += 1
          }
          if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
            hlMarkParams(code, q, pairs.open.get(q), ts ? 'colon' : 'first', roles)
          }
          continue
        }
        if (t.text === 'class' || t.text === 'interface' || t.text === 'enum' || t.text === 'namespace' || t.text === 'module' || (ts && t.text === 'type')) {
          const q = p + 1
          if (code[q] && code[q].type === 'ident') {
            hlDefine(code[q], 'type', 'type')
            roles.push(code[q])
          }
          continue
        }
        if (t.text === 'catch' && code[p + 1] && code[p + 1].text === '(' && pairs.open.has(p + 1)) {
          hlMarkParams(code, p + 1, pairs.open.get(p + 1), 'first', roles)
          continue
        }
      }

      // Method definitions and their parameter lists.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.cls !== 'var' && t.cls !== 'prop' && t.cls !== 'fn') continue
        if (t.role === 'def') {
          // function declarations already marked: still mark their parameters.
          if (t.kind === 'function' && code[p + 1] && code[p + 1].text === '(' && pairs.open.has(p + 1)) {
            hlMarkParams(code, p + 1, pairs.open.get(p + 1), ts ? 'colon' : 'first', roles)
          }
          continue
        }
        if (!code[p + 1] || code[p + 1].text !== '(') continue
        const close = pairs.open.get(p + 1)
        if (close === undefined) continue
        const prev = code[p - 1]
        const after = code[close + 1]
        const prevOk = !prev || (prev.type === 'ident' && HL_JS_DECL_MODIFIERS.has(prev.text)) || ['{', '}', ';', ',', '*'].includes(prev.text)
        const inClass = Boolean(scopes[p])
        let methodLike = after && after.text === '{' && prevOk
        if (ts && inClass && after && (after.text === ':' || after.text === '{')) {
          // Interface/class method signature: `name(args): Type;` or `{`.
          methodLike = true
        }
        if (methodLike) {
          hlDefine(t, 'function', 'fn')
          roles.push(t)
          hlMarkParams(code, p + 1, close, ts ? 'colon' : 'first', roles)
        }
      }

      // Single-parameter arrows: `x => ...` (a parenthesised list is handled
      // below from its closing paren).
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type === 'ident' && t.cls === 'var' && code[p + 1] && code[p + 1].text === '=>') {
          hlDefine(t, 'param', 'var')
          roles.push(t)
        } else if (t.text === ')' && code[p + 1] && code[p + 1].text === '=>' && pairs.close.has(p)) {
          hlMarkParams(code, pairs.close.get(p), p, ts ? 'colon' : 'first', roles)
        }
      }

      // Class fields: `count = 0`, `name: string`, `handler = () => {}`.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.cls !== 'var' || t.role === 'def') continue
        if (!scopes[p]) continue
        const prev = code[p - 1]
        const next = code[p + 1]
        const atMemberStart = !prev || ['{', '}', ';'].includes(prev.text) || (prev.type === 'ident' && HL_JS_DECL_MODIFIERS.has(prev.text)) || prev.text === '*'
        if (!atMemberStart || !next) continue
        if (next.text === '=') {
          const kind = hlJsLooksFunction(code, pairs, p + 2) ? 'function' : 'property'
          hlDefine(t, kind, kind === 'function' ? 'fn' : 'prop')
          roles.push(t)
        } else if (next.text === ':' || next.text === ';') {
          hlDefine(t, 'property', 'prop')
          roles.push(t)
        }
      }

      // Calls, member accesses and object keys.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.cls === 'kw' || t.cls === 'const' || t.role === 'def') continue
        const prev = code[p - 1]
        const next = code[p + 1]
        if (next && next.text === '(') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (hlIsMember(prev)) {
          if (next && next.type === 'op' && /^(=|\+=|-=|\*=|\/=|%=|&&=|\|\|=|\?\?=)$/.test(next.text)) {
            hlDefine(t, 'property', 'prop')
            roles.push(t)
          } else hlRef(t, 'property', 'prop')
          continue
        }
        if (next && next.text === ':' && prev && (prev.text === '{' || prev.text === ',')) {
          // Object literal / type-literal key. Not a binding; colour it like a
          // property and keep it out of the definition table.
          if (t.cls === 'var') t.cls = 'prop'
        }
      }
    }

    function hlDepths(code) {
      const depths = new Array(code.length).fill(0)
      let depth = 0
      for (let p = 0; p < code.length; p += 1) {
        const t = code[p]
        depths[p] = depth
        if (t.type !== 'punct') continue
        if (t.text === '(' || t.text === '[' || t.text === '{') depth += 1
        else if (t.text === ')' || t.text === ']' || t.text === '}') depth = Math.max(0, depth - 1)
      }
      return depths
    }

    function hlAnnotatePython(code, text, spec, pairs, roles) {
      const n = code.length
      const depths = hlDepths(code)
      const markTargets = (from, to, kinds) => {
        for (let k = from; k < to; k += 1) {
          const t = code[k]
          if (t.type !== 'ident' || t.cls === 'kw' || t.cls === 'const') continue
          const prev = code[k - 1]
          const next = code[k + 1]
          if (prev && (prev.text === '.' || prev.text === '?.')) continue
          if (next && next.text === '(') continue
          if (next && next.text === ':' && depths[k] > depths[Math.min(to - 1, k)]) continue
          hlDefine(t, kinds || 'variable', 'var')
          roles.push(t)
        }
      }
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (t.text === 'def' && t.cls === 'kw') {
          const name = code[p + 1]
          if (name && name.type === 'ident') {
            hlDefine(name, 'function', 'fn')
            roles.push(name)
          }
          let q = p + 2
          // TS-style generic type params do not exist; Python's def name is
          // immediately followed by '('.
          if (name && name.type === 'ident') q = p + 2
          else q = p + 1
          if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
            hlMarkParams(code, q, pairs.open.get(q), 'colon', roles)
          }
          continue
        }
        if (t.text === 'class' && t.cls === 'kw') {
          const name = code[p + 1]
          if (name && name.type === 'ident') {
            hlDefine(name, 'type', 'type')
            roles.push(name)
          }
          continue
        }
        if (t.text === 'lambda' && t.cls === 'kw') {
          // Parameters run until the top-level colon that opens the body.
          let q = p + 1
          let d = 0
          for (; q < n; q += 1) {
            const x = code[q]
            if (x.type === 'punct') {
              if (x.text === '(' || x.text === '[' || x.text === '{') d += 1
              else if (x.text === ')' || x.text === ']' || x.text === '}') d -= 1
              else if (x.text === ':' && d === 0) break
            }
            if (x.type !== 'ident' || x.cls === 'kw' || x.cls === 'const') continue
            const prev = code[q - 1]
            const next = code[q + 1]
            if (prev && (prev.text === '.' || prev.text === '?.')) continue
            if (next && next.text === '(') continue
            if (next && next.text === '=') {
              // `x=default` — x is the binding, everything after = is an expression.
              hlDefine(x, 'param', 'var')
              roles.push(x)
              // Skip the default expression until a top-level comma.
              let dd = 0
              q += 1
              while (q + 1 < n) {
                const y = code[q + 1]
                if (y.type === 'punct') {
                  if (y.text === '(' || y.text === '[' || y.text === '{') dd += 1
                  else if (y.text === ')' || y.text === ']' || y.text === '}') dd -= 1
                  else if (y.text === ',' && dd === 0) break
                  else if (y.text === ':' && dd === 0) break
                }
                q += 1
              }
              continue
            }
            // `x: int` annotation inside lambda is rare; treat plain identifiers
            // before a comma/colon as bindings.
            if (next && (next.text === ',' || next.text === ':')) {
              hlDefine(x, 'param', 'var')
              roles.push(x)
            }
          }
          continue
        }
        if (t.text === 'for' && t.cls === 'kw') {
          let q = p + 1
          let d = 0
          for (; q < n; q += 1) {
            const x = code[q]
            if (x.type === 'punct') {
              if (x.text === '(' || x.text === '[' || x.text === '{') d += 1
              else if (x.text === ')' || x.text === ']' || x.text === '}') d -= 1
            }
            if (x.type === 'ident' && x.text === 'in' && x.cls === 'kw' && d === 0) break
            if (x.type === 'ident' && x.cls !== 'kw' && x.cls !== 'const') {
              const prev = code[q - 1]
              if (!prev || (prev.text !== '.' && prev.text !== '?.') || x === code[p + 1]) {
                if (!prev || prev.text !== '.') {
                  hlDefine(x, 'variable', 'var')
                  roles.push(x)
                }
              }
            }
          }
          continue
        }
        if (t.text === 'as' && t.cls === 'kw') {
          const name = code[p + 1]
          if (name && name.type === 'ident' && name.cls !== 'kw' && name.cls !== 'const') {
            hlDefine(name, 'import', 'var')
            roles.push(name)
          }
          continue
        }
      }

      // import / from ... import bindings. The name after `as` is marked above;
      // here the plain imported names become definitions that point at the
      // import statement (a later cross-file resolver can refine that target).
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.text !== 'import' || t.cls !== 'kw') continue
        let q = p + 1
        let depth = 0
        let expectName = true
        let prev = t
        while (q < n) {
          const x = code[q]
          if (depth === 0 && code[q - 1] !== t && hlGapNewline(text, prev, x) && prev.text !== ',' && prev.text !== '\\') break
          if (x.text === '(') { depth += 1; q += 1; prev = x; continue }
          if (x.text === ')') { depth -= 1; q += 1; prev = x; continue }
          if (x.text === ';') break
          if (x.type === 'ident' && x.cls === 'kw') {
            if (x.text === 'as' && code[q + 1] && code[q + 1].type === 'ident') {
              q += 2
              prev = code[q - 1]
              expectName = false
              continue
            }
            if (x.text === 'import') { expectName = true; q += 1; prev = x; continue }
            break
          }
          if (x.type === 'ident') {
            if (expectName && !x.role) {
              hlDefine(x, 'import', x.cls === 'type' ? 'type' : 'var')
              roles.push(x)
            }
            expectName = false
            q += 1
            prev = x
            continue
          }
          if (x.text === ',') { expectName = true; q += 1; prev = x; continue }
          if (x.text === '.') { q += 1; prev = x; continue }
          q += 1
          prev = x
        }
      }

      // Assignment targets: plain = and augmented assignments at statement
      // depth; walrus := at any depth. Keyword arguments live inside parens and
      // are therefore skipped by the depth check.
      const assignOps = new Set(['=', '+=', '-=', '*=', '/=', '//=', '%=', '**=', '&=', '|=', '^=', '>>=', '<<=', '@='])
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'op') continue
        const isWalrus = t.text === ':='
        if (!isWalrus && !assignOps.has(t.text)) continue
        if (!isWalrus && depths[p] !== 0) continue
        const prev = code[p - 1]
        if (!prev) continue
        if (prev.type === 'ident' && prev.cls !== 'kw' && prev.cls !== 'const') {
          const before = code[p - 2]
          if (before && (before.text === '.' || before.text === '?.')) {
            // Attribute target: self.x = ... / obj.count += 1
            hlDefine(prev, 'property', 'prop')
            roles.push(prev)
          } else {
            // Skip keyword-argument shape `f(x=1)` even if bracket tracking was
            // confused by an unbalanced slice: a preceding '(' or ',' at a
            // deeper depth means this is an argument default.
            const inCall = before && (before.text === '(' || before.text === ',') && depths[p - 1] > 0
            if (!inCall) {
              const constName = prev.text.length > 1 && /^[A-Z][A-Z0-9_]*$/.test(prev.text)
              hlDefine(prev, 'variable', constName ? 'const' : 'var')
              roles.push(prev)
            }
          }
          // Tuple target: a, b = ... / a, b, c = ...
          if (!isWalrus && !(before && (before.text === '.' || before.text === '?.'))) {
            let q = p - 2
            while (q >= 0 && code[q].text === ',' && code[q - 1] && code[q - 1].type === 'ident') {
              const cand = code[q - 1]
              if (cand.cls !== 'kw' && cand.cls !== 'const' && !(code[q - 2] && code[q - 2].text === '.')) {
                hlDefine(cand, 'variable', 'var')
                roles.push(cand)
              }
              q -= 2
            }
          }
          continue
        }
        // Parenthesised / bracketed tuple target: (a, b) = ...
        if (!isWalrus && (prev.text === ')' || prev.text === ']') && pairs.close.has(p - 1)) {
          const open = pairs.close.get(p - 1)
          markTargets(open + 1, p - 1, 'variable')
        }
      }

      // Calls and attribute accesses.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.cls === 'kw' || t.cls === 'const' || t.role === 'def') continue
        const prev = code[p - 1]
        const next = code[p + 1]
        if (next && next.text === '(') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (prev && (prev.text === '.' || prev.text === '?.')) hlRef(t, 'property', 'prop')
      }
    }

    function hlSkipAnglesBack(code, q) {
      let t = code[q]
      if (!t || t.type !== 'op' || !/^>+$/.test(t.text)) return q
      let need = t.text.length
      q -= 1
      while (q >= 0 && need > 0) {
        const x = code[q]
        if (x.type === 'op') {
          if (/^<+$/.test(x.text)) need -= x.text.length
          else if (/^>+$/.test(x.text)) need += x.text.length
        }
        q -= 1
      }
      return q
    }

    // Skips a generic argument list starting at `<`; returns the token index
    // after its matching `>` (or -1 when it does not close).
    function hlSkipAnglesForward(code, q) {
      let t = code[q]
      if (!t || t.text !== '<') return q
      let need = 1
      q += 1
      while (q < code.length && need > 0) {
        const x = code[q]
        if (x.type === 'op') {
          if (/^<+$/.test(x.text)) need += x.text.length
          else if (/^>+$/.test(x.text)) need -= x.text.length
        }
        q += 1
      }
      return need === 0 ? q : -1
    }

    function hlAnnotateC(code, text, spec, pairs, scopes, roles) {
      const n = code.length
      const lang = spec.lang
      const colonParams = Boolean(spec.colonParams)
      const typeKeywordOk = /^(auto|var|dynamic|void|decltype|typeof|let|val)$/
      const typeLike = (tok) => {
        if (!tok || tok.type !== 'ident') return false
        if (tok.cls === 'type') return true
        return typeKeywordOk.test(tok.text) && lang !== 'php'
      }
      // Index of the type token that precedes a declarator name, stepping over
      // pointers, references, nullable markers and generic argument lists.
      const typeBefore = (p) => {
        let q = p - 1
        while (q >= 0) {
          const t = code[q]
          if (t.type === 'op' && /^[*&?]+$/.test(t.text)) { q -= 1; continue }
          if (t.text === '...') { q -= 1; continue }
          if (t.type === 'op' && /^>+$/.test(t.text)) {
            const at = hlSkipAnglesBack(code, q)
            if (at < 0) return null
            q = at
            continue
          }
          break
        }
        return q >= 0 ? code[q] : null
      }
      const declFuncWords = new Set(['function', 'func', 'fun', 'sub'])

      // Keyword-introduced declarations.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (t.cls === 'kw' && (t.text === 'class' || t.text === 'struct' || t.text === 'interface' || t.text === 'enum' || t.text === 'trait' || t.text === 'union' || t.text === 'protocol' || t.text === 'record' || t.text === 'namespace' || t.text === 'extension')) {
          const name = code[p + 1]
          if (name && name.type === 'ident' && name.cls !== 'kw') {
            hlDefine(name, 'type', 'type')
            roles.push(name)
          }
          // `enum class Color` — skip to the real name.
          if (name && name.text === 'class') {
            const real = code[p + 2]
            if (real && real.type === 'ident') {
              hlDefine(real, 'type', 'type')
              roles.push(real)
            }
          }
          continue
        }
        if (declFuncWords.has(t.text) && (t.cls === 'kw' || lang === 'php')) {
          let q = p + 1
          if (lang === 'php' && code[q] && code[q].text === '&') q += 1
          if (code[q] && code[q].text === '<') {
            const afterAngles = hlSkipAnglesForward(code, q)
            if (afterAngles > 0) q = afterAngles
          }
          if (code[q] && code[q].type === 'ident' && code[q].cls !== 'kw' && code[q].cls !== 'const') {
            // PHP `function list()` would be a keyword, guarded above.
            hlDefine(code[q], 'function', 'fn')
            roles.push(code[q])
            q += 1
          }
          if (code[q] && code[q].text === '<') {
            const afterAngles = hlSkipAnglesForward(code, q)
            if (afterAngles > 0) q = afterAngles
          }
          if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
            hlMarkParams(code, q, pairs.open.get(q), colonParams ? 'colon' : 'last', roles)
          }
          continue
        }
        if (lang === 'kotlin' && t.text === 'val' || lang === 'kotlin' && t.text === 'var') {
          const name = code[p + 1]
          if (name && name.type === 'ident' && name.cls !== 'kw') {
            hlDefine(name, scopes[p] ? 'property' : 'variable', 'var')
            roles.push(name)
          }
          continue
        }
        if (lang === 'swift' && (t.text === 'let' || t.text === 'var')) {
          const name = code[p + 1]
          if (name && name.type === 'ident' && name.cls !== 'kw') {
            hlDefine(name, scopes[p] ? 'property' : 'variable', 'var')
            roles.push(name)
          }
          continue
        }
        if (lang === 'dart' && /^(final|const|var|late)$/.test(t.text)) {
          // `final int x`, `final String? name`, `final x = 1`: skip type tokens
          // until the first identifier that is not a modifier or a type.
          let q = p + 1
          while (q < n) {
            const x = code[q]
            if (x.type === 'op' && /^[?*]+$/.test(x.text)) { q += 1; continue }
            if (x.type === 'ident' && (x.cls === 'kw' || x.cls === 'type')) { q += 1; continue }
            break
          }
          const name = code[q]
          if (name && name.type === 'ident' && name.cls !== 'kw' && name.cls !== 'const') {
            hlDefine(name, scopes[p] ? 'property' : 'variable', 'var')
            roles.push(name)
          }
          continue
        }
        if (lang === 'kotlin' && (t.text === 'typealias')) {
          const name = code[p + 1]
          if (name && name.type === 'ident') { hlDefine(name, 'type', 'type'); roles.push(name) }
        }
      }

      // `Type name` style declarations (C/C++/Java/C#/Dart/PHP typed vars).
      if (lang !== 'swift' && lang !== 'kotlin') {
        for (let p = 0; p < n; p += 1) {
          const t = code[p]
          if (t.type !== 'ident' || t.cls !== 'var' || t.role === 'def') continue
          if (t.text.startsWith('$')) continue
          const prev = code[p - 1]
          if (hlIsMember(prev)) continue
          const next = code[p + 1]
          if (next && next.text === '(') continue // function/prototype, handled below
          const before = typeBefore(p)
          if (!typeLike(before)) continue
          // `returnType name` at statement level is much more likely a variable
          // than anything else once the next token is not '('.
          hlDefine(t, scopes[p] ? 'property' : 'variable', 'var')
          roles.push(t)
        }
      }

      // PHP's sigil variables: assignment targets, properties and parameters.
      if (lang === 'php') {
        for (let p = 0; p < n; p += 1) {
          const t = code[p]
          if (t.type !== 'ident' || !t.text.startsWith('$') || t.role === 'def') continue
          if (/^\$(this|GLOBALS|_SERVER|_GET|_POST|_SESSION|_COOKIE|_FILES|_ENV|_REQUEST)$/.test(t.text)) {
            if (t.cls === 'var') t.cls = 'builtin'
            continue
          }
          const next = code[p + 1]
          const prev = code[p - 1]
          if (next && next.type === 'op' && /^(=|\+=|-=|\*=|\/=|\.=|\?\?=|\*\*=)$/.test(next.text)) {
            hlDefine(t, 'variable', 'var')
            roles.push(t)
          } else if (prev && prev.type === 'ident' && /^(public|private|protected|var|readonly|static)$/.test(prev.text)) {
            hlDefine(t, 'property', 'prop')
            roles.push(t)
          }
        }
      }

      // Function definitions, prototypes, constructors and calls.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (t.cls === 'kw' || t.cls === 'const') continue
        const next = code[p + 1]
        if (!next || next.text !== '(' || !pairs.open.has(p + 1)) {
          // Non-call identifiers after a member operator become properties.
          if (t.role !== 'def' && hlIsMember(code[p - 1])) hlRef(t, 'property', 'prop')
          continue
        }
        const close = pairs.open.get(p + 1)
        // Already marked by a keyword (`fun foo`, `function foo`, `def`).
        if (t.role === 'def' && t.kind === 'function') continue
        const prev = code[p - 1]
        const afterIdx = hlAfterClose(code, pairs, close)
        const after = afterIdx >= 0 ? code[afterIdx] : null
        let isDef = false
        if (!hlIsMember(prev) && !(prev && prev.type === 'op' && !/^[*&>]+$/.test(prev.text)) && !(prev && prev.type === 'ident' && /^(new|return|throw|case|sizeof|delete|await|yield|else|do|in|of|typeof|instanceof|echo|print|require|include|import)$/.test(prev.text))) {
          if (after && after.text === '{') isDef = true
          else if (typeLike(typeBefore(p)) && after && (after.text === ';' || after.type === 'ident' && /^(throws|where|const|override|noexcept|requires)$/.test(after.text))) isDef = true
          // Java/C#/C++ constructors and interface methods: inside a class
          // body and followed by `{` or `;`.
          else if (
            scopes[p] &&
            after &&
            (after.text === '{' || after.text === ';' || after.text === ':') &&
            (!prev ||
              prev.text === '{' || prev.text === '}' || prev.text === ';' || prev.text === '*' ||
              (prev.type === 'ident' && (prev.cls === 'type' || (prev.cls === 'kw' && /^(public|private|protected|internal|static|final|abstract|virtual|override|async|unsafe|extern|sealed|readonly|partial|default|synchronized|native|strictfp|new|fun|func)$/.test(prev.text)))))
          )
            isDef = true
        }
        if (isDef) {
          hlDefine(t, 'function', 'fn')
          roles.push(t)
          hlMarkParams(code, p + 1, close, colonParams ? 'colon' : 'last', roles)
        } else {
          hlRef(t, 'function', 'fn')
        }
      }
    }

    function hlAnnotateGo(code, text, spec, pairs, roles) {
      const n = code.length
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (t.text === 'func') {
          let q = p + 1
          if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
            // `func (r *T) Name(` is a method; `func(x int) {` is a closure.
            const close = pairs.open.get(q)
            const after = code[close + 1]
            if (after && after.type === 'ident' && after.cls !== 'kw' && code[close + 2] && (code[close + 2].text === '(' || code[close + 2].text === '[')) {
              hlMarkParams(code, q, close, 'first', roles)
              for (let k = q + 1; k < close; k += 1) {
                const r = code[k]
                if (r.type === 'ident' && /^[A-Z]/.test(r.text) && r.cls === 'var') {
                  r.cls = 'type'
                  r.role = 'ref'
                  r.kind = 'type'
                }
              }
              q = close + 1
            } else {
              hlMarkParams(code, q, close, 'first', roles)
              continue
            }
          }
          const name = code[q]
          if (name && name.type === 'ident' && name.cls !== 'kw') {
            hlDefine(name, 'function', 'fn')
            roles.push(name)
            q += 1
            if (code[q] && code[q].text === '[' && pairs.open.has(q)) q = pairs.open.get(q) + 1
            if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
              hlMarkParams(code, q, pairs.open.get(q), 'first', roles)
            }
          }
          continue
        }
        if (t.text === 'type') {
          let q = p + 1
          if (code[q] && code[q].text === '(') {
            const close = pairs.open.get(q)
            if (close !== undefined) {
              // Grouped type declarations: one name per line.
              for (let k = q + 1; k < close; k += 1) {
                const x = code[k]
                if (x.type !== 'ident' || x.cls === 'kw') continue
                const prev = code[k - 1]
                const next = code[k + 1]
                const atStart = !prev || prev.text === '(' || (prev.end < x.start && text.slice(prev.end, x.start).includes('\n'))
                if (atStart && next && (next.type === 'ident' || next.text === '[' || next.text === '*' || next.text === 'struct' || next.text === 'interface')) {
                  hlDefine(x, 'type', 'type')
                  roles.push(x)
                }
              }
            }
            continue
          }
          if (code[q] && code[q].type === 'ident' && code[q].cls !== 'kw') {
            hlDefine(code[q], 'type', 'type')
            roles.push(code[q])
          }
          continue
        }
        if (t.text === 'var' || t.text === 'const') {
          let q = p + 1
          if (code[q] && code[q].text === '(') {
            const close = pairs.open.get(q)
            if (close !== undefined) {
              for (let k = q + 1; k < close; k += 1) {
                const x = code[k]
                if (x.type !== 'ident' || x.cls === 'kw') continue
                const prev = code[k - 1]
                const atStart = !prev || prev.text === '(' || text.slice(prev.end, x.start).includes('\n')
                if (atStart && (!code[k + 1] || code[k + 1].type === 'ident' || code[k + 1].text === '=' || code[k + 1].text === '[' || code[k + 1].text === '*')) {
                  hlDefine(x, 'variable', 'var')
                  roles.push(x)
                }
              }
            }
            continue
          }
          if (code[q] && code[q].type === 'ident' && code[q].cls !== 'kw') {
            hlDefine(code[q], 'variable', 'var')
            roles.push(code[q])
          }
          continue
        }
      }
      // Short variable declarations: `value := expr`, `a, b := f()`.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'op' || t.text !== ':=') continue
        const prev = code[p - 1]
        if (prev && prev.type === 'ident' && prev.cls !== 'kw' && prev.cls !== 'const') {
          hlDefine(prev, 'variable', 'var')
          roles.push(prev)
          let q = p - 2
          while (q >= 0 && code[q].text === ',' && code[q - 1] && code[q - 1].type === 'ident') {
            const cand = code[q - 1]
            if (cand.cls !== 'kw' && cand.cls !== 'const') {
              hlDefine(cand, 'variable', 'var')
              roles.push(cand)
            }
            q -= 2
          }
        }
      }
      const goScopes = hlClassScopes(code, pairs, new Set(['struct', 'interface']))
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        const nextTok = code[p + 1]
        if (t.cls === 'var' && t.role !== 'def' && goScopes[p] === 'struct' && nextTok && (nextTok.cls === 'type' || nextTok.cls === 'builtin' || nextTok.text === '[' || nextTok.text === '*' || nextTok.text === 'map' || nextTok.text === 'chan' || nextTok.text === 'func' || nextTok.text === 'interface' || nextTok.text === 'struct')) {
          hlDefine(t, 'property', 'prop')
          roles.push(t)
          continue
        }
        if (t.cls === 'kw' || t.cls === 'const' || t.role === 'def') continue
        const prev = code[p - 1]
        const next = code[p + 1]
        if (next && next.text === '(') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (hlIsMember(prev)) hlRef(t, 'property', 'prop')
      }
    }

    function hlAnnotateRust(code, text, spec, pairs, scopes, roles) {
      const n = code.length
      const markPattern = (openAt, closeAt) => {
        for (let k = openAt + 1; k < closeAt; k += 1) {
          const x = code[k]
          if (x.type !== 'ident' || x.cls === 'kw' || x.cls === 'const' || x.cls === 'type') continue
          const before = code[k - 1]
          const after = code[k + 1]
          if (before && (before.text === '.' || before.text === '::')) continue
          if (after && after.text === ':' && before && before.text !== 'mut') continue
          if (after && after.text === '(') continue
          hlDefine(x, 'variable', 'var')
          roles.push(x)
        }
      }
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (t.text === 'fn') {
          const q0 = p + 1
          let q = q0
          if (code[q] && code[q].type === 'ident') {
            hlDefine(code[q], 'function', 'fn')
            roles.push(code[q])
            q += 1
            if (code[q] && code[q].text === '<') {
              const after = hlSkipAnglesForward(code, q)
              if (after > 0) q = after
            }
            if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
              hlMarkParams(code, q, pairs.open.get(q), 'colon', roles)
            }
          }
          continue
        }
        if (t.text === 'let') {
          let q = p + 1
          if (code[q] && code[q].text === 'mut') q += 1
          const name = code[q]
          if (name && name.type === 'ident' && name.cls !== 'kw' && name.cls !== 'const') {
            hlDefine(name, 'variable', 'var')
            roles.push(name)
          } else if (name && (name.text === '(' || name.text === '[') && pairs.open.has(q)) {
            markPattern(q, pairs.open.get(q))
          }
          continue
        }
        if (t.text === 'const' || t.text === 'static') {
          let q = p + 1
          if (code[q] && code[q].text === 'mut') q += 1
          const name = code[q]
          if (name && name.type === 'ident' && name.cls !== 'kw' && name.cls !== 'const') {
            hlDefine(name, 'variable', 'const')
            roles.push(name)
          }
          continue
        }
        if (t.text === 'struct' || t.text === 'enum' || t.text === 'trait' || t.text === 'union' || t.text === 'type' || t.text === 'mod') {
          const name = code[p + 1]
          if (name && name.type === 'ident' && name.cls !== 'kw') {
            hlDefine(name, 'type', 'type')
            roles.push(name)
          }
          continue
        }
        if (t.text === 'impl') {
          const name = code[p + 1]
          if (name && name.type === 'ident') {
            if (!name.role) { name.role = 'ref'; name.kind = 'type' }
            if (name.cls === 'var') name.cls = 'type'
          }
          continue
        }
      }
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.cls === 'kw' || t.cls === 'const' || t.role === 'def') continue
        const prev = code[p - 1]
        const next = code[p + 1]
        if (scopes[p] === 'struct' && next && next.text === ':') {
          hlDefine(t, 'property', 'prop')
          roles.push(t)
          continue
        }
        if (next && next.text === '(') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (next && next.text === '!') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (prev && (prev.text === '.' || prev.text === '::')) {
          hlRef(t, 'property', 'prop')
          continue
        }
        if (next && next.text === ':' && prev && (prev.text === '{' || prev.text === ',')) {
          if (t.cls === 'var') t.cls = 'prop'
        }
      }
    }

    function hlAnnotateShell(code, text, spec, pairs, roles) {
      const n = code.length
      const ps = spec.family === 'powershell'
      const assignment = /^(=|\+=|-=|\*=|\/=|%=|\.=|\?\?=)$/
      const commandStart = (p) => {
        const t = code[p]
        const prev = code[p - 1]
        if (!prev) return true
        if (hlGapNewline(text, prev, t)) return true
        if (prev.type === 'op' && /^(&&|\|\||\||&|;)$/.test(prev.text)) return true
        if (prev.type === 'punct' && /^[;({)]$/.test(prev.text)) return true
        if (prev.type === 'ident' && /^(then|do|else|elif|time|exec|command|builtin|nohup|xargs|return|throw)$/i.test(prev.text)) return true
        return false
      }
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        const isVar = t.text.startsWith('$')
        if (isVar) {
          if (!t.name) t.name = t.text.replace(/^\$\{?/, '').replace(/\}$/, '')
          if (!t.cls) t.cls = 'var'
        }
        if (t.text === 'function' || (ps && (t.text === 'filter' || t.text === 'workflow'))) {
          let q = p + 1
          if (ps && code[q] && code[q].text === 'global') {
            // `function global:Name` — colon is a scope qualifier.
            if (code[q + 1] && code[q + 1].text === ':') q += 2
          }
          if (code[q] && code[q].type === 'ident') {
            hlDefine(code[q], 'function', 'fn')
            roles.push(code[q])
          }
          continue
        }
        if (ps && t.text.toLowerCase() === 'param' && code[p + 1] && code[p + 1].text === '(' && pairs.open.has(p + 1)) {
          const close = pairs.open.get(p + 1)
          for (let k = p + 2; k < close; k += 1) {
            const x = code[k]
            if (x.type === 'ident' && x.text.startsWith('$') && x.role !== 'def') {
              if (!x.name) x.name = x.text.replace(/^\$/, '')
              hlDefine(x, 'param', 'var')
              roles.push(x)
            }
          }
          continue
        }
        if (!ps && (t.text === 'for' || t.text === 'select')) {
          const name = code[p + 1]
          if (name && name.type === 'ident' && name.cls !== 'kw') {
            hlDefine(name, 'variable', 'var')
            roles.push(name)
          }
          continue
        }
        if (!ps && t.text === 'function') continue
        if (!isVar && t.role !== 'def') {
          const next = code[p + 1]
          if (next && next.type === 'op' && assignment.test(next.text)) {
            hlDefine(t, 'variable', 'var')
            roles.push(t)
            continue
          }
          const prev = code[p - 1]
          if (!ps && prev && prev.type === 'ident' && /^(local|export|readonly|declare|typeset)$/.test(prev.text) && (!next || next.text === ';' || next.type === 'ident')) {
            hlDefine(t, 'variable', 'var')
            roles.push(t)
            continue
          }
          // `name() {` (shell) — empty parentheses mark a function definition.
          if (!ps && next && next.text === '(' && pairs.open.has(p + 1)) {
            const close = pairs.open.get(p + 1)
            if (close === p + 2 && code[close + 1] && code[close + 1].text === '{') {
              hlDefine(t, 'function', 'fn')
              roles.push(t)
              continue
            }
          }
        }
        if (isVar) {
          const next = code[p + 1]
          if (next && next.type === 'op' && assignment.test(next.text)) {
            hlDefine(t, 'variable', 'var')
            roles.push(t)
          }
          continue
        }
        if (t.cls === 'kw' || t.cls === 'const' || t.cls === 'builtin' || t.role === 'def') continue
        if (t.cls === null && commandStart(p)) {
          t.cls = 'fn'
          t.role = t.role || 'ref'
          t.kind = t.kind || 'function'
        }
      }
    }

    function hlAnnotateSQL(code, text, spec, pairs, roles) {
      const n = code.length
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        const word = t.text.toLowerCase()
        if (word === 'function' || word === 'procedure') {
          const name = code[p + 1]
          if (name && name.type === 'ident' && !(name.cls === 'kw' && name.cls !== 'builtin')) {
            if (name.cls !== 'kw' || name.text.toLowerCase() === 'function') {
              hlDefine(name, 'function', 'fn')
              roles.push(name)
              if (code[p + 2] && code[p + 2].text === '(' && pairs.open.has(p + 2)) {
                const close = pairs.open.get(p + 2)
                for (let k = p + 3; k < close; k += 1) {
                  const x = code[k]
                  if (x.type === 'ident' && x.cls === null) {
                    hlDefine(x, 'param', 'var')
                    roles.push(x)
                  }
                }
              }
            }
          }
          continue
        }
        if (word === 'declare') {
          let q = p + 1
          while (q < n && code[q].type !== 'ident') q += 1
          if (q < n && code[q].role !== 'def') {
            hlDefine(code[q], 'variable', 'var')
            roles.push(code[q])
          }
          continue
        }
        if (word === 'create') {
          // CREATE [OR REPLACE] [TEMP] TABLE [IF NOT EXISTS] name
          let q = p + 1
          const kinds = /^(table|view|index|trigger|database|schema|sequence|type)$/
          while (q < n && q - p < 12) {
            const x = code[q]
            if (x.type === 'ident') {
              const lx = x.text.toLowerCase()
              if (kinds.test(lx)) {
                q += 1
                // optional CONCURRENTLY / UNIQUE already before kind; skip IF NOT EXISTS
                while (q < n && code[q].type === 'ident' && /^(if|not|exists|only)$/.test(code[q].text.toLowerCase())) q += 1
                if (code[q] && code[q].type === 'ident' && code[q].cls === null) {
                  hlDefine(code[q], 'type', 'type')
                  roles.push(code[q])
                }
                break
              }
            }
            q += 1
          }
        }
      }
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (t.role === 'def' || t.cls === 'kw' || t.cls === 'const' || t.cls === 'type') continue
        const next = code[p + 1]
        if (next && next.text === '(') {
          t.role = t.role || 'ref'
          t.kind = 'function'
          if (t.cls === null) t.cls = 'fn'
          continue
        }
        if (t.cls === null) t.cls = 'var'
      }
    }

    function hlAnnotateCSS(code, text, spec, pairs, roles) {
      const n = code.length
      const depths = hlDepths(code)
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        const prev = code[p - 1]
        const next = code[p + 1]
        if (t.text.startsWith('$')) {
          if (!t.name) t.name = t.text.slice(1)
          t.cls = 'var'
          if (next && next.text === ':') {
            hlDefine(t, 'variable', 'var')
            roles.push(t)
          }
          continue
        }
        if (t.cls === 'kw' || t.cls === 'const') continue
        if (prev && prev.type === 'number' && prev.end === t.start) {
          // Unit suffix (px, rem, ms, fr ...) belongs to the number visually.
          t.cls = 'num'
          continue
        }
        if (next && next.text === '(') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (depths[p] > 0) {
          if (next && next.text === ':') {
            const custom = prev && prev.type === 'op' && prev.text === '--'
            t.cls = custom ? 'var' : 'prop'
            if (custom) {
              if (!t.name) t.name = '--' + t.text
              hlDefine(t, 'property', 'var')
              roles.push(t)
            }
            continue
          }
          // Inside a declaration block a bare identifier is a value; leave
          // unknown values plain unless they look like a SCSS variable above.
          continue
        }
        // Selectors and at-rule preludes.
        if (!next || next.text !== ':') {
          if (t.cls === null) t.cls = 'tag'
        } else if (prev && (prev.text === '.' || prev.text === '#')) {
          t.cls = 'tag'
        }
      }
      // Custom property references: var(--name) — one ident preceded by `--`.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.role === 'def') continue
        const prev = code[p - 1]
        if (prev && prev.type === 'op' && prev.text === '--') {
          if (t.cls === null || t.cls === 'var' || t.cls === 'prop') {
            if (!t.name) t.name = '--' + t.text
            t.cls = 'var'
            if (!t.role) { t.role = 'ref'; t.kind = 'property' }
          }
        }
      }
    }

    function hlAnnotateData(code, text, spec, pairs, roles) {
      const n = code.length
      const family = spec.family
      if (family === 'json') {
        for (let p = 0; p < n; p += 1) {
          const t = code[p]
          if (t.type !== 'string') continue
          const next = code[p + 1]
          if (next && next.text === ':') t.cls = 'prop'
        }
        return
      }
      const firstOnLine = (p) => {
        if (p === 0) return true
        const prev = code[p - 1]
        const t = code[p]
        if (hlGapNewline(text, prev, t)) return true
        if (family === 'yaml' && prev.text === '-' && (p - 1 === 0 || hlGapNewline(text, code[p - 2], prev))) return true
        return false
      }
      if (family === 'yaml') {
        for (let p = 0; p < n; p += 1) {
          const t = code[p]
          const next = code[p + 1]
          if ((t.type === 'ident' || t.type === 'string') && next && next.text === ':') {
            const prev = code[p - 1]
            const keyPos = firstOnLine(p) || (prev && (prev.text === '{' || prev.text === ',') && depthsSafeOpen(code, pairs, p))
            if (keyPos) {
              if (t.type === 'ident') {
                if (t.cls === 'kw' || t.cls === 'const') continue
                hlDefine(t, 'property', 'prop')
                roles.push(t)
              } else t.cls = 'prop'
            }
          }
        }
        return
      }
      // TOML / INI: [section] headers and key = value pairs.
      const sectionDepth = hlDepths(code)
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        const prev = code[p - 1]
        const next = code[p + 1]
        const indent = t.type === 'ident'
        if (indent && prev && prev.text === '[' && sectionDepth[p] > 0) {
          if (t.cls === null || t.cls === 'var' || t.cls === 'prop') {
            hlDefine(t, 'type', 'type')
            roles.push(t)
          }
          continue
        }
        if (t.type !== 'ident' && t.type !== 'string') continue
        if (!next) continue
        const keySep = family === 'toml' ? next.text === '=' : next.text === '=' || next.text === ':'
        const dotted = family === 'toml' && next.text === '.'
        if (!keySep && !dotted) continue
        const atKey = firstOnLine(p) || (prev && (prev.text === '.' || prev.text === '{' || prev.text === ',') && sectionDepth[p] <= 1)
        if (!atKey) continue
        if (t.type === 'ident') {
          if (t.cls === 'kw' || t.cls === 'const') continue
          hlDefine(t, 'property', 'prop')
          roles.push(t)
        } else t.cls = 'prop'
      }
    }

    // True when the nearest unmatched opener around p is `{` or `[` (an inline
    // mapping/list), as opposed to top-level plain text.
    function depthsSafeOpen(code, pairs, p) {
      for (let q = p - 1; q >= 0; q -= 1) {
        const t = code[q]
        if (t.type !== 'punct') continue
        if (t.text === '{' || t.text === '[') {
          return pairs.open.has(q) && pairs.open.get(q) > p
        }
        if (t.text === '}' || t.text === ']') return false
      }
      return false
    }

    function hlAnnotateScripting(code, text, spec, pairs, roles) {
      const n = code.length
      const ruby = spec.family === 'ruby'
      const isAssign = /^(=|\+=|-=|\*=|\/=|%=|\*\*=|\.=|\|\|=|&&=|\/\/=)$/
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (ruby && (t.text === 'def' || t.text === 'class' || t.text === 'module')) {
          let q = p + 1
          // `def self.name` / `class Foo::Bar`
          if (t.text === 'def' && code[q] && code[q].text === 'self' && code[q + 1] && code[q + 1].text === '.') q += 2
          if (code[q] && code[q].type === 'ident' && code[q].cls !== 'kw') {
            hlDefine(code[q], t.text === 'def' ? 'function' : 'type', t.text === 'def' ? 'fn' : 'type')
            roles.push(code[q])
            q += 1
            while (code[q] && code[q].text === '::' || code[q] && code[q].text === '.' && code[q + 1] && code[q + 1].type === 'ident' && t.text !== 'def') {
              q += 1
              if (code[q] && code[q].type === 'ident') { hlDefine(code[q], 'type', 'type'); roles.push(code[q]); q += 1 }
            }
            if (t.text === 'def' && code[q] && code[q].text === '(' && pairs.open.has(q)) {
              hlMarkParams(code, q, pairs.open.get(q), 'first', roles)
            }
          }
          continue
        }
        if (!ruby && t.text === 'function') {
          let q = p + 1
          let last = null
          while (code[q] && code[q].type === 'ident' && code[q].cls !== 'kw') {
            last = code[q]
            q += 1
            if (code[q] && (code[q].text === '.' || code[q].text === ':')) q += 1
            else break
          }
          if (last) {
            hlDefine(last, 'function', 'fn')
            roles.push(last)
          }
          if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
            hlMarkParams(code, q, pairs.open.get(q), 'first', roles)
          }
          continue
        }
        if (!ruby && t.text === 'local') {
          let q = p + 1
          if (code[q] && code[q].text === 'function') continue
          while (code[q] && (code[q].type === 'ident' || code[q].text === ',')) {
            const x = code[q]
            if (x.type === 'ident' && x.cls !== 'kw' && x.cls !== 'const') {
              hlDefine(x, 'variable', 'var')
              roles.push(x)
            }
            q += 1
          }
          continue
        }
        if (!ruby && t.text === 'for') {
          let q = p + 1
          while (code[q] && code[q].text !== 'in' && code[q].text !== '=' && code[q].text !== 'do') {
            const x = code[q]
            if (x.type === 'ident' && x.cls !== 'kw' && x.cls !== 'const') {
              hlDefine(x, 'variable', 'var')
              roles.push(x)
            }
            q += 1
          }
          continue
        }
      }
      // Assignment targets (local variables and table/instance properties).
      const depths = hlDepths(code)
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'op' || !isAssign.test(t.text)) continue
        if (!ruby && t.text === '=' && depths[p] > 0) {
          // Lua table fields `{ name = value }` are properties, but local
          // assignments inside parentheses are still definitions; keep them.
        }
        const prev = code[p - 1]
        if (!prev) continue
        if (prev.type === 'ident' && prev.cls !== 'kw' && prev.cls !== 'const') {
          const before = code[p - 2]
          if (before && (before.text === '.' || before.text === '::')) {
            hlDefine(prev, 'property', 'prop')
            roles.push(prev)
          } else {
            hlDefine(prev, 'variable', 'var')
            roles.push(prev)
          }
          let q = p - 2
          while (q >= 0 && code[q].text === ',' && code[q - 1] && code[q - 1].type === 'ident') {
            const cand = code[q - 1]
            if (cand.cls !== 'kw' && cand.cls !== 'const') {
              hlDefine(cand, 'variable', 'var')
              roles.push(cand)
            }
            q -= 2
          }
        }
      }
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.cls === 'kw' || t.cls === 'const' || t.role === 'def') continue
        const prev = code[p - 1]
        const next = code[p + 1]
        if (next && next.text === '(') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (ruby && next && next.text === ':' && prev && (prev.text === ':' || prev.type === 'ident')) {
          // Ruby symbols (`:name`) / hash keys (`name: value`).
          if (prev.text === ':') t.cls = 'var'
          else if (prev.text === '{' || prev.text === ',') t.cls = 'prop'
          continue
        }
        if (hlIsMember(prev)) hlRef(t, 'property', 'prop')
      }
    }

    const HL_CLASS_WORDS = hlWords('class interface enum struct trait object union protocol extension actor record namespace impl')
    const HL_LEGACY_KEYWORDS = new Set([
      ...HL_KW_JS, ...HL_KW_PY, 'fn', 'let', 'mut', 'pub', 'use', 'impl', 'trait', 'fun', 'val', 'echo',
    ])
    const HL_LEGACY_RE = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\/\/[^\n]*|#[^\n]*)|(\b\d[\d._]*\b)|([A-Za-z_$][\w$]*)/g

    // The previous generic highlighter, kept for plain text and Markdown source
    // (where a code-keyword table would be misleading). Each line is independent.
    function hlLegacyParts(line) {
      if (typeof line !== 'string') return []
      const parts = []
      const re = HL_LEGACY_RE
      re.lastIndex = 0
      let last = 0
      let match = re.exec(line)
      while (match) {
        if (match.index > last) parts.push(line.slice(last, match.index))
        const nextChar = line.charAt(match.index + match[0].length)
        const cls = match[1]
          ? 'str'
          : match[2]
            ? 'com'
            : match[3]
              ? 'num'
              : HL_LEGACY_KEYWORDS.has(match[4])
                ? 'kw'
                : nextChar === '('
                  ? 'fn'
                  : null
        if (cls) parts.push({ cls, text: match[0] })
        else parts.push(match[0])
        last = match.index + match[0].length
        match = re.exec(line)
      }
      if (last < line.length) parts.push(line.slice(last))
      return parts
    }

    function hlAnnotate(code, text, spec) {
      for (const t of code) {
        if (t.type !== 'ident') continue
        t.role = null
        t.kind = null
        t.cls = hlBaseClass(t, spec, spec.ignoreCase ? t.text.toLowerCase() : undefined)
      }
      const pairs = hlBuildPairs(code)
      const roles = []
      const family = spec.family
      if (family === 'js') {
        const scopes = hlClassScopes(code, pairs, HL_CLASS_WORDS)
        hlAnnotateJS(code, text, spec, pairs, scopes, roles)
      } else if (family === 'python') {
        hlAnnotatePython(code, text, spec, pairs, roles)
      } else if (family === 'c') {
        const scopes = hlClassScopes(code, pairs, HL_CLASS_WORDS)
        hlAnnotateC(code, text, spec, pairs, scopes, roles)
      } else if (family === 'go') {
        hlAnnotateGo(code, text, spec, pairs, roles)
      } else if (family === 'rust') {
        const scopes = hlClassScopes(code, pairs, HL_CLASS_WORDS)
        hlAnnotateRust(code, text, spec, pairs, scopes, roles)
      } else if (family === 'shell' || family === 'powershell') {
        hlAnnotateShell(code, text, spec, pairs, roles)
      } else if (family === 'sql') {
        hlAnnotateSQL(code, text, spec, pairs, roles)
      } else if (family === 'css') {
        hlAnnotateCSS(code, text, spec, pairs, roles)
      } else if (family === 'json' || family === 'yaml' || family === 'toml' || family === 'ini') {
        hlAnnotateData(code, text, spec, pairs, roles)
      } else if (family === 'ruby' || family === 'lua') {
        hlAnnotateScripting(code, text, spec, pairs, roles)
      }
      return { pairs, roles }
    }

    function hlPartsFromTokens(text, tokens) {
      const lines = [[]]
      const append = (str, cls) => {
        if (!str) return
        let from = 0
        const len = str.length
        while (from < len) {
          const nl = str.indexOf('\n', from)
          const chunk = nl < 0 ? str.slice(from) : str.slice(from, nl)
          if (chunk) {
            const cur = lines[lines.length - 1]
            const last = cur[cur.length - 1]
            if (cls) {
              if (last && typeof last === 'object' && last.cls === cls) last.text += chunk
              else cur.push({ cls, text: chunk })
            } else if (typeof last === 'string') cur[cur.length - 1] = last + chunk
            else cur.push(chunk)
          }
          if (nl < 0) break
          lines.push([])
          from = nl + 1
        }
      }
      let pos = 0
      for (const t of tokens) {
        if (t.start < pos) continue
        if (t.start > pos) append(text.slice(pos, t.start), null)
        append(t.text || text.slice(t.start, t.end), t.cls || null)
        pos = t.end
      }
      if (pos < text.length) append(text.slice(pos), null)
      return lines
    }

    function hlLineStarts(text) {
      const starts = [0]
      for (let i = 0; i < text.length; i += 1) {
        if (text.charCodeAt(i) === 10) starts.push(i + 1)
      }
      return starts
    }

    // Serialising one already-tokenised row once is much cheaper than creating
    // dozens of spans through createElement/appendChild on the scroll path. The
    // HTML is cached on the parts array itself and reused for every window that
    // shows this row again. Text is escaped; class names are fixed by the lexer.
    function hlEscapeHtml(value) {
      return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    }

    function hlPartsToHtml(parts) {
      let out = ''
      if (!Array.isArray(parts)) return out
      for (const part of parts) {
        if (typeof part === 'string') out += hlEscapeHtml(part)
        else if (part && part.text) {
          const cls = String(part.cls || '').replace(/[^a-z0-9_-]/gi, '')
          out += '<span class="dide-tk-' + cls + '">' + hlEscapeHtml(part.text) + '</span>'
        }
      }
      return out
    }

    function hlRowHtml(parts) {
      if (!Array.isArray(parts)) return ''
      if (typeof parts.html !== 'string') parts.html = hlPartsToHtml(parts)
      return parts.html
    }

    function hlLineColAt(starts, offset) {
      let low = 0
      let high = starts.length - 1
      while (low < high) {
        const mid = (low + high + 1) >> 1
        if (starts[mid] <= offset) low = mid
        else high = mid - 1
      }
      return { line: low + 1, col: Math.max(1, offset - starts[low] + 1) }
    }

    function hlSymbolKey(tok, lang) {
      let name = tok.name || tok.text
      if (tok.type === 'ident' && tok.cls !== null && tok.text.startsWith('$') && (lang === 'shell' || lang === 'powershell')) {
        if (!tok.name) name = name.replace(/^\$\{?/, '').replace(/\}$/, '')
      }
      if (lang === 'sql' || lang === 'powershell') name = name.toLowerCase()
      return name
    }

    // Give locals and parameters the lifetime of the braces that enclose them.
    // Function parameters already carry the body range found after their
    // signature; this fills in ordinary block-local declarations.
    function hlAssignLocalScopes(code, pairs) {
      const stack = []
      for (let p = 0; p < code.length; p += 1) {
        const t = code[p]
        if (t.type === 'punct' && t.text === '}') {
          stack.pop()
          continue
        }
        if (t.role === 'def' && (t.kind === 'variable' || t.kind === 'param') && !t.scope) {
          const openAt = stack.length ? stack[stack.length - 1] : undefined
          if (openAt !== undefined && pairs.open.has(openAt)) {
            const closeTok = code[pairs.open.get(openAt)]
            if (closeTok) t.scope = { start: code[openAt].start, end: closeTok.end }
          }
        }
        if (t.type === 'punct' && t.text === '{') stack.push(p)
      }
    }

    function hlBuildCodeModel(text, lang, spec) {
      const tokens = hlLexCode(text, spec)
      const code = tokens.filter((t) => t.type !== 'comment')
      const annotated = hlAnnotate(code, text, spec)
      hlAssignLocalScopes(code, annotated.pairs)
      const lines = hlPartsFromTokens(text, tokens)
      const idents = []
      const definitions = []
      for (const t of code) {
        if (t.type !== 'ident') continue
        t.symbol = hlSymbolKey(t, lang)
        idents.push(t)
        if (t.role === 'def') {
          definitions.push(t)
        }
      }
      return {
        lang,
        textLength: text.length,
        lines,
        idents,
        definitions,
        starts: hlLineStarts(text),
      }
    }

    function hlBuildMarkupModel(text, lang) {
      const tokens = hlLexMarkup(text)
      return {
        lang,
        textLength: text.length,
        lines: hlPartsFromTokens(text, tokens),
        idents: [],
        definitions: [],
        starts: hlLineStarts(text),
      }
    }

    function hlBuildLegacyModel(text, lang) {
      const rows = text ? text.split('\n') : []
      const lines = rows.map((line) => hlLegacyParts(line))
      return { lang, textLength: text.length, lines, idents: [], definitions: [], starts: hlLineStarts(text) }
    }

    const HL_MODEL_CACHE = new Map()
    // Two slots are enough for the active document plus a cross-file jump
    // target. The renderer keeps the compact per-document copy, so retaining six
    // full token models in the worker only added GC pressure on large files.
    const HL_MODEL_CACHE_MAX = 2
    function highlightModelFor(text, lang) {
      const source = typeof text === 'string' ? text : ''
      const language = lang && HL_SPECS[lang] ? lang : 'plain'
      const key = language + '\u0000' + source
      const cached = HL_MODEL_CACHE.get(key)
      if (cached) {
        HL_MODEL_CACHE.delete(key)
        HL_MODEL_CACHE.set(key, cached)
        return cached
      }
      const spec = HL_SPECS[language] || HL_SPECS.plain
      let model
      if (spec.family === 'plain' || spec.family === 'markdown') model = hlBuildLegacyModel(source, language)
      else if (spec.family === 'markup') model = hlBuildMarkupModel(source, language)
      else model = hlBuildCodeModel(source, language, spec)
      HL_MODEL_CACHE.set(key, model)
      while (HL_MODEL_CACHE.size > HL_MODEL_CACHE_MAX) {
        HL_MODEL_CACHE.delete(HL_MODEL_CACHE.keys().next().value)
      }
      return model
    }

    // Line-local fallback for find-hit slices and isolated preview snippets.
    const HL_LINE_CACHE = new Map()
    function highlightPartsFor(line, lang, prepared) {
      if (typeof line !== 'string') return []
      if (Array.isArray(prepared)) return prepared
      const language = lang && HL_SPECS[lang] ? lang : 'plain'
      const spec = HL_SPECS[language] || HL_SPECS.plain
      if (spec.family === 'plain' || spec.family === 'markdown') return hlLegacyParts(line)
      const key = language + '\u0000' + line
      const cached = HL_LINE_CACHE.get(key)
      if (cached) return cached
      let parts
      if (spec.family === 'markup') parts = hlPartsFromTokens(line, hlLexMarkup(line))[0] || []
      else {
        const tokens = hlLexCode(line, spec)
        const code = tokens.filter((t) => t.type !== 'comment')
        hlAnnotate(code, line, spec)
        parts = hlPartsFromTokens(line, tokens)[0] || []
      }
      if (HL_LINE_CACHE.size > 600) HL_LINE_CACHE.delete(HL_LINE_CACHE.keys().next().value)
      HL_LINE_CACHE.set(key, parts)
      return parts
    }

    // ----------------------------------------------------- go to definition
    // Compact model tokens arrive from the worker as typed arrays. Definitions
    // are materialised only on the first actual navigation, not on every idle
    // highlight build; a single clicked token is decoded on demand.
    function decodeCompactToken(model, index) {
      const start = model.tokenStarts[index]
      const end = model.tokenEnds[index]
      const tok = {
        type: 'ident',
        start: start,
        end: end,
        text: model.source.slice(start, end),
        cls: model.clsDict[model.tokenCls[index]] || null,
        role: model.roleDict[model.tokenRole[index]] || null,
        kind: model.kindDict[model.tokenKind[index]] || null,
      }
      if (model.tokenFlags[index] & 1) tok.literal = true
      const named = model.tokenNames ? model.tokenNames.get(index) : undefined
      if (named !== undefined) tok.name = named
      tok.symbol = hlSymbolKey(tok, model.lang)
      const scope = model.scopeByIndex ? model.scopeByIndex.get(index) : undefined
      if (scope) tok.scope = scope
      return tok
    }

    function modelDefinitions(model) {
      if (!model) return []
      if (!model.compact) return model.definitions || []
      if (model.definitions) return model.definitions
      const list = []
      const indexes = model.defIndexes || []
      for (let at = 0; at < indexes.length; at += 1) {
        const tok = decodeCompactToken(model, indexes[at])
        const start = model.defScopeStarts ? model.defScopeStarts[at] : -1
        const end = model.defScopeEnds ? model.defScopeEnds[at] : -1
        if (start >= 0 && end > start) tok.scope = { start: start, end: end }
        list.push(tok)
      }
      model.definitions = list
      return list
    }

    function hlTokenAt(model, offset) {
      if (model && model.compact) {
        const starts = model.tokenStarts
        if (!starts || !starts.length) return null
        const at = Math.max(0, Math.min(Number(offset) || 0, model.textLength || 0))
        let low = 0
        let high = starts.length - 1
        let found = -1
        while (low <= high) {
          const mid = (low + high) >> 1
          if (starts[mid] <= at) {
            found = mid
            low = mid + 1
          } else high = mid - 1
        }
        if (found < 0) return null
        const tok = decodeCompactToken(model, found)
        if (at < tok.start || at > tok.end) return null
        if (at === tok.end && at !== tok.start && /[A-Za-z0-9_$]/.test(model.source[at] || '')) return null
        return tok
      }
      if (!model || !model.idents || !model.idents.length) return null
      const idents = model.idents
      const at = Math.max(0, Math.min(Number(offset) || 0, model.textLength || 0))
      let low = 0
      let high = idents.length - 1
      let found = -1
      while (low <= high) {
        const mid = (low + high) >> 1
        if (idents[mid].start <= at) {
          found = mid
          low = mid + 1
        } else high = mid - 1
      }
      if (found < 0) return null
      // A caret sits in the gap after a token often (click on the right half of
      // the last glyph places it at `end`); accept that only when it is not on
      // whitespace far from the token.
      const tok = idents[found]
      if (at < tok.start || at > tok.end) return null
      if (at === tok.end && at !== tok.start && model._text && /[A-Za-z0-9_$]/.test(model._text[at] || '')) return null
      return tok
    }

    function hlIsJumpToken(tok) {
      if (!tok) return false
      if (tok.role === 'def') return true
      if (tok.cls === 'kw' || tok.cls === 'str' || tok.cls === 'com' || tok.cls === 'num') return false
      if (tok.cls === 'const') return tok.role === 'def' || !tok.literal
      return Boolean(tok.cls)
    }

    function findDefinitionAt(model, offset) {
      const definitions = modelDefinitions(model)
      if (!definitions.length) return null
      const tok = hlTokenAt(model, offset)
      if (!tok || !hlIsJumpToken(tok)) return null
      const self = (t) => {
        const pos = hlLineColAt(model.starts, t.start)
        return { name: t.name || t.text, kind: t.kind || 'variable', line: pos.line, col: pos.col, offset: t.start, token: t }
      }
      if (tok.role === 'def') return self(tok)
      const name = tok.symbol || hlSymbolKey(tok, model.lang)
      let pool = definitions.filter((d) => d.symbol === name)
      // Locals and parameters only exist inside their block. Fields/methods are
      // global for navigation, so a constructor parameter cannot shadow a field
      // for references in another method.
      pool = pool.filter((d) => !d.scope || (tok.start >= d.scope.start && tok.start <= d.scope.end))
      if (!pool.length) return null
      const wantKind = (kind) => {
        const exact = pool.filter((d) => d.kind === kind)
        if (exact.length) pool = exact
      }
      if (tok.kind === 'function' || tok.cls === 'fn') wantKind('function')
      else if (tok.cls === 'type') wantKind('type')
      else if (tok.kind === 'property' || tok.cls === 'prop') {
        const props = pool.filter((d) => d.kind === 'property')
        if (props.length) pool = props
        else wantKind('function')
      }
      let bestBefore = null
      let bestAfter = null
      for (const d of pool) {
        if (d.start < tok.start) {
          if (!bestBefore || d.start > bestBefore.start) bestBefore = d
        } else if (d.start > tok.end) {
          if (!bestAfter || d.start < bestAfter.start) bestAfter = d
        }
      }
      const chosen = bestBefore || bestAfter
      return chosen ? self(chosen) : null
    }

    // ------------------------------------------------- cross-file imports
    // Pure binding extraction and path candidates for local modules. The editor
    // only calls the Host for candidates after the user asks to jump; bare
    // package specifiers (node_modules / site-packages) are intentionally not
    // followed.
    function hlImportBindings(text, lang) {
      const bindings = new Map()
      const add = (local, source, imported) => {
        if (local && /^[A-Za-z_$][\w$]*$/.test(local)) bindings.set(local, { source, imported: imported || local })
      }
      if (lang === 'js' || lang === 'ts') {
        const fromRe = /\bimport\s+(?:type\s+)?([^;'"`]*?)\s+from\s*['"]([^'"]+)['"]/g
        let m
        while ((m = fromRe.exec(text))) {
          const clause = m[1]
          const source = m[2]
          const ns = /\*\s+as\s+([A-Za-z_$][\w$]*)/.exec(clause)
          if (ns) add(ns[1], source, '*')
          const brace = /\{([\s\S]*?)\}/.exec(clause)
          if (brace) {
            for (const raw of brace[1].split(',')) {
              const part = raw.trim().replace(/^type\s+/, '')
              if (!part) continue
              const alias = /\s+as\s+/.exec(part)
              if (alias) add(part.slice(alias.index + alias[0].length).trim(), source, part.slice(0, alias.index).trim())
              else add(part, source, part)
            }
          }
          const before = clause.replace(/\{[\s\S]*?\}/g, '').replace(/\*\s+as\s+[A-Za-z_$][\w$]*/g, '').trim()
          const defaultName = before.split(',')[0].trim()
          if (defaultName && /^[A-Za-z_$][\w$]*$/.test(defaultName)) add(defaultName, source, 'default')
        }
        const reqObjRe = /\b(?:const|let|var)\s*\{([\s\S]*?)\}\s*=\s*require\(\s*['"]([^'"]+)['"]\s*\)/g
        while ((m = reqObjRe.exec(text))) {
          for (const raw of m[1].split(',')) {
            const part = raw.trim()
            if (!part) continue
            const pair = /^([A-Za-z_$][\w$]*)\s*:\s*([A-Za-z_$][\w$]*)$/.exec(part)
            if (pair) add(pair[2], m[2], pair[1])
            else if (/^[A-Za-z_$][\w$]*$/.test(part)) add(part, m[2], part)
          }
        }
        const reqDefaultRe = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*require\(\s*['"]([^'"]+)['"]\s*\)/g
        while ((m = reqDefaultRe.exec(text))) add(m[1], m[2], 'default')
        return bindings
      }
      if (lang === 'python') {
        const fromRe = /(?:^|\n)[ \t]*from\s+([.\w]+)\s+import\s+(?:\(([\s\S]*?)\)|([^\n#]+))/g
        let m
        while ((m = fromRe.exec(text))) {
          const source = m[1]
          const clause = (m[2] || m[3] || '').replace(/\\\n/g, ' ').replace(/#[^\n]*/g, '')
          for (const raw of clause.split(',')) {
            const part = raw.trim().replace(/[()]/g, '')
            if (!part || part === '*') continue
            const alias = /^([A-Za-z_]\w*)\s+as\s+([A-Za-z_]\w*)$/.exec(part)
            if (alias) add(alias[2], source, alias[1])
            else if (/^[A-Za-z_]\w*$/.test(part)) add(part, source, part)
          }
        }
        const plainRe = /(?:^|\n)[ \t]*import\s+([^\n#]+)/g
        while ((m = plainRe.exec(text))) {
          for (const raw of m[1].split(',')) {
            const part = raw.trim()
            const alias = /^([A-Za-z_][\w]*(?:\.[A-Za-z_]\w*)*)\s+as\s+([A-Za-z_]\w*)$/.exec(part)
            if (alias) add(alias[2], alias[1], '*')
          }
        }
      }
      return bindings
    }

    function hlDirname(path) {
      const value = String(path || '')
      const cut = Math.max(value.lastIndexOf('\\'), value.lastIndexOf('/'))
      return cut < 0 ? '' : value.slice(0, cut)
    }

    function hlJoinPath(baseDir, relative) {
      const dir = String(baseDir || '')
      const sep = dir.includes('\\') ? '\\' : '/'
      const raw = String(relative || '').replace(/[\\/]+/g, sep)
      const driveMatch = /^([A-Za-z]:)/.exec(dir)
      const drive = driveMatch ? driveMatch[1] : ''
      const rest = (drive ? dir.slice(drive.length + 1) : dir) + sep + raw
      const parts = []
      for (const seg of rest.split(sep)) {
        if (!seg || seg === '.') continue
        if (seg === '..') {
          if (parts.length) parts.pop()
          continue
        }
        parts.push(seg)
      }
      return (drive ? drive + sep : sep) + parts.join(sep)
    }

    function hlImportCandidateFiles(currentPath, source, lang, workspaceRoot, importedName) {
      const spec = String(source || '')
      const out = []
      const push = (p) => {
        if (p && !out.includes(p)) out.push(p)
      }
      const sep = String(currentPath || '').includes('\\') ? '\\' : '/'
      if (lang === 'js' || lang === 'ts') {
        if (!spec.startsWith('.')) return out
        const base = hlJoinPath(hlDirname(currentPath), spec)
        const dot = base.lastIndexOf('.')
        const slash = Math.max(base.lastIndexOf('\\'), base.lastIndexOf('/'))
        if (dot > slash + 1 && /^\.(?:[cm]?[jt]sx?|json)$/i.test(base.slice(dot))) {
          push(base)
          return out
        }
        const tsFirst = lang === 'ts'
        const exts = tsFirst ? ['.ts', '.tsx', '.d.ts', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '.json'] : ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts', '.json']
        for (const ext of exts) push(base + ext)
        for (const ext of exts) push(base + sep + 'index' + ext)
        return out
      }
      if (lang === 'python') {
        const root = String(workspaceRoot || '')
        if (spec.startsWith('.')) {
          const dots = /^\.+/.exec(spec)[0].length
          let baseDir = hlDirname(currentPath)
          for (let i = 1; i < dots; i += 1) baseDir = hlDirname(baseDir)
          const rest = spec.slice(dots).replace(/\./g, '/')
          if (rest) {
            const base = hlJoinPath(baseDir, rest)
            push(base + '.py')
            push(base + sep + '__init__.py')
            push(base + sep + 'index.py')
          } else {
            // `from . import helper`: helper may be a symbol in __init__.py or a
            // sibling module file.
            push(hlJoinPath(baseDir, '__init__.py'))
            if (importedName && importedName !== '*') {
              const mod = hlJoinPath(baseDir, importedName)
              push(mod + '.py')
              push(mod + sep + '__init__.py')
            }
          }
          return out
        }
        const rel = spec.replace(/\./g, '/')
        const bases = [root, hlDirname(currentPath)].filter(Boolean)
        for (const baseDir of bases) {
          const base = hlJoinPath(baseDir, rel)
          push(base + '.py')
          push(base + sep + '__init__.py')
          if (importedName && importedName !== '*') {
            const sub = hlJoinPath(base, importedName)
            push(sub + '.py')
            push(sub + sep + '__init__.py')
          }
        }
      }
      return out
    }

    function hlDefinitionNamed(model, name, preferKind) {
      const definitions = modelDefinitions(model)
      if (!definitions.length) return null
      let pool = definitions.filter((d) => (d.name || d.text) === name || d.text === name)
      if (!pool.length) return null
      if (preferKind) {
        const exact = pool.filter((d) => d.kind === preferKind)
        if (exact.length) pool = exact
      }
      const d = pool[0]
      const pos = hlLineColAt(model.starts, d.start)
      return { name: d.name || d.text, kind: d.kind || 'variable', line: pos.line, col: pos.col, offset: d.start }
    }

    // Resolve `export default ...` to a named declaration when the default export
    // is not itself called `default`: default function/class declarations,
    // `export default identifier`, and `export { name as default }`.
    function hlDefaultExportDefinition(text, model, preferKind) {
      if (!model) return null
      const source = String(text || '')
      const pick = (raw) => {
        const name = String(raw || '').trim()
        if (!name) return null
        return hlDefinitionNamed(model, name, preferKind) || hlDefinitionNamed(model, name, null)
      }
      let match = /\bexport\s+default\s+(?:async\s+)?(?:function|class)\s+([A-Za-z_$][\w$]*)/.exec(source)
      if (match) {
        const found = pick(match[1])
        if (found) return found
      }
      match = /\bexport\s+default\s+([A-Za-z_$][\w$]*)\s*(?:;|\r?\n|$)/.exec(source)
      if (match) {
        const found = pick(match[1])
        if (found) return found
      }
      const lists = /\bexport\s*\{([\s\S]*?)\}/g
      while ((match = lists.exec(source))) {
        for (const raw of match[1].split(',')) {
          const alias = /^([A-Za-z_$][\w$]*)\s+as\s+default$/.exec(raw.trim())
          if (!alias) continue
          const found = pick(alias[1])
          if (found) return found
        }
      }
      return null
    }
    // <<< testable:language

    /* ------------------------------------------------------- language worker */

    // Whole-document tokenisation runs in a dedicated worker so a large file
    // never blocks typing, scrolling or chat streaming. The worker is served by
    // the Host from the bundle generated out of 06b-language.js; if it cannot be
    // created (old Host / CSP), callers fall back to the synchronous builder.
    const LANGUAGE_WORKER_URL = '/dsh-ide/assets/language-worker.js'
    let languageWorker = null
    let languageWorkerBroken = false
    let languageWorkerSerial = 0
    let languageModelInflight = null
    const languageWorkerPending = new Map()

    // >>> testable:language-worker
    function hydrateLanguageModel(raw, text) {
      if (
        !raw ||
        !Array.isArray(raw.lineHtml) ||
        !raw.tokenStarts ||
        typeof raw.tokenStarts.length !== 'number' ||
        !raw.tokenEnds ||
        !raw.starts
      ) {
        throw new Error('language worker returned a malformed model')
      }
      const tokenNames = new Map()
      const nameIndexes = raw.nameIndexes || []
      const nameValues = raw.nameValues || []
      for (let index = 0; index < nameIndexes.length; index += 1) {
        tokenNames.set(nameIndexes[index], nameValues[index])
      }
      const defIndexes = raw.defIndexes || []
      const defScopeStarts = raw.defScopeStarts || []
      const defScopeEnds = raw.defScopeEnds || []
      const scopeByIndex = new Map()
      for (let index = 0; index < defIndexes.length; index += 1) {
        const start = defScopeStarts[index]
        const end = defScopeEnds[index]
        if (start >= 0 && end > start) scopeByIndex.set(defIndexes[index], { start: start, end: end })
      }
      return {
        compact: true,
        lang: raw.lang,
        textLength: raw.textLength,
        source: String(text || ''),
        lineHtml: raw.lineHtml,
        starts: raw.starts,
        tokenStarts: raw.tokenStarts,
        tokenEnds: raw.tokenEnds,
        tokenCls: raw.tokenCls,
        tokenRole: raw.tokenRole,
        tokenKind: raw.tokenKind,
        tokenFlags: raw.tokenFlags,
        clsDict: raw.clsDict || [''],
        roleDict: raw.roleDict || [''],
        kindDict: raw.kindDict || [''],
        tokenNames: tokenNames,
        scopeByIndex: scopeByIndex,
        defIndexes: defIndexes,
        defScopeStarts: defScopeStarts,
        defScopeEnds: defScopeEnds,
        definitions: null,
        idents: null,
        lines: null,
      }
    }
    // <<< testable:language-worker

    function failLanguageWorker(reason) {
      const pending = Array.from(languageWorkerPending.values())
      languageWorkerPending.clear()
      if (languageWorker) {
        try {
          languageWorker.terminate()
        } catch {
          /* already gone */
        }
        languageWorker = null
      }
      languageWorkerBroken = true
      for (const item of pending) {
        window.clearTimeout(item.timer)
        item.reject(reason instanceof Error ? reason : new Error(String(reason || 'language worker failed')))
      }
    }

    function languageWorkerClient() {
      if (languageWorkerBroken || typeof Worker !== 'function') return null
      if (languageWorker) return languageWorker
      try {
        const worker = new Worker(LANGUAGE_WORKER_URL)
        worker.onmessage = (event) => {
          const message = event.data || {}
          const item = languageWorkerPending.get(message.id)
          if (!item) return
          languageWorkerPending.delete(message.id)
          window.clearTimeout(item.timer)
          if (!message.ok || !message.model) {
            item.reject(new Error(message.error || 'language worker returned no model'))
            return
          }
          try {
            item.resolve(hydrateLanguageModel(message.model, item.text))
          } catch (error) {
            item.reject(error)
          }
        }
        worker.onerror = (event) => {
          failLanguageWorker(new Error((event && event.message) || 'language worker failed to load'))
        }
        worker.onmessageerror = () => failLanguageWorker(new Error('language worker message could not be decoded'))
        languageWorker = worker
      } catch {
        languageWorkerBroken = true
        return null
      }
      return languageWorker
    }

    function requestHighlightModel(text, lang) {
      // A jump triggered while the idle build is still in flight asks for the
      // same document/model: share that promise instead of queueing a duplicate
      // whole-file job and serialising the same token table twice.
      if (languageModelInflight && languageModelInflight.text === text && languageModelInflight.lang === lang) {
        return languageModelInflight.promise
      }
      const worker = languageWorkerClient()
      if (!worker) return Promise.resolve(highlightModelFor(text, lang))
      const id = ++languageWorkerSerial
      const promise = new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => {
          if (!languageWorkerPending.has(id)) return
          languageWorkerPending.delete(id)
          reject(new Error('language worker timed out'))
        }, 10000)
        languageWorkerPending.set(id, { resolve, reject, timer, text: text })
        try {
          worker.postMessage({ id, text, lang })
        } catch (error) {
          languageWorkerPending.delete(id)
          window.clearTimeout(timer)
          reject(error)
        }
      }).finally(() => {
        if (languageModelInflight && languageModelInflight.promise === promise) languageModelInflight = null
      })
      languageModelInflight = { text: text, lang: lang, promise: promise }
      return promise
    }

    /* ----------------------------------------------------------------- search */

    let searchToken = 0
    let searchTimer = 0
    let searchAbort = null

    function cancelSearchRequest() {
      window.clearTimeout(searchTimer)
      searchTimer = 0
      if (searchAbort) {
        searchAbort.abort()
        searchAbort = null
      }
    }

    function setSearchOption(patch) {
      searchStore.set(patch)
      const query = searchStore.get().query
      if (query.trim().length >= 2) void runSearch(query)
    }

    // Drag the divider between the tree and the results to rebalance them.
    function startTreeSplit(event, body) {
      if (!body) return
      event.preventDefault()
      const rect = body.getBoundingClientRect()
      let lastY = event.clientY
      let frame = 0
      let finished = false
      const apply = () => {
        frame = 0
        if (finished) return
        const ratio = (lastY - rect.top) / Math.max(1, rect.height)
        searchStore.set({ treeRatio: Math.min(0.8, Math.max(0.2, ratio)) })
      }
      const move = (moveEvent) => {
        lastY = moveEvent.clientY
        if (!frame) frame = window.requestAnimationFrame(apply)
      }
      const up = (endEvent) => {
        if (finished) return
        finished = true
        if (endEvent && typeof endEvent.clientY === 'number') lastY = endEvent.clientY
        if (frame) window.cancelAnimationFrame(frame)
        frame = 0
        const ratio = (lastY - rect.top) / Math.max(1, rect.height)
        searchStore.set({ treeRatio: Math.min(0.8, Math.max(0.2, ratio)) })
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        window.removeEventListener('pointercancel', up)
        window.removeEventListener('blur', up)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', up)
      window.addEventListener('blur', up)
    }

    async function runSearch(query) {
      searchStore.set({ query })
      const token = ++searchToken
      cancelSearchRequest()
      if (query.trim().length < 2) {
        searchStore.set({ results: [], scanning: false, scanned: 0, timedOut: false, truncated: false, reason: '' })
        return
      }
      searchStore.set({ scanning: true })
      // One scan per pause instead of one per keystroke: the host walks the tree
      // per request, and typing a word used to queue that walk eight times.
      searchTimer = window.setTimeout(() => {
        const controller = typeof AbortController === 'function' ? new AbortController() : null
        searchAbort = controller
        void scanTree(query, token, controller)
      }, 220)
    }

    async function scanTree(query, token, controller) {
      const options = searchStore.get()
      try {
        const data = await get(
          'search',
          {
            q: query,
            limit: 80,
            mode: options.mode === 'name' ? 'name' : '',
            case: options.caseSensitive ? '1' : '',
            regex: options.regex ? '1' : '',
          },
          controller ? { signal: controller.signal } : undefined,
        )
        if (token !== searchToken) return
        searchStore.set({
          results: data.results,
          scanning: false,
          scanned: data.scanned,
          timedOut: Boolean(data.timedOut),
          truncated: Boolean(data.truncated),
          reason: data.reason || '',
        })
      } catch (error) {
        if (token !== searchToken || (error && error.name === 'AbortError')) return
        searchStore.set({ results: [], scanning: false, scanned: 0, timedOut: false, truncated: false, reason: '' })
        setMessage(t('msg.searchFailed', { error: error.message }))
      } finally {
        if (controller && searchAbort === controller) searchAbort = null
      }
    }

    /* ------------------------------------------------------------------- open */

    // Incremented by every open/close request. Async continuations compare their
    // captured token so a slow earlier `session` response cannot overwrite the
    // root, tabs or tree of a newer open, or of an IDE the user already closed.
    let openRequest = 0

    function resolveSessionId() {
      const node = document.querySelector('[data-conversation-content][data-conversation-session]')
      return node ? node.getAttribute('data-conversation-session') : null
    }

    function readIdeState() {
      try {
        return JSON.parse(window.sessionStorage.getItem(STATE_KEY) || 'null')
      } catch {
        return null
      }
    }

    // Snapshot taken while the overlay is still mounted, so the DOM can still be
    // measured. Cheap enough to run on every close.
    function saveIdeState() {
      const editor = editorStore.get()
      const tree = treeStore.get()
      const treeNode = document.querySelector('.dide-tree')
      try {
        window.sessionStorage.setItem(
          STATE_KEY,
          JSON.stringify({
            sessionId: uiStore.get().sessionId,
            root: uiStore.get().root,
            treeVersion: TREE_STATE_VERSION,
            expanded: tree.expanded,
            treeScroll: treeNode ? treeNode.scrollTop : 0,
            active: editor.active,
            tabs: editor.tabs.map((tab) => ({ path: tab.path, mode: tab.mode })),
            scroll: snapshotScrollMemory(),
          }),
        )
      } catch {
        /* private mode: state simply stops persisting */
      }
    }

    // Reopen the remembered tabs from disk (paths only), then restore their view
    // mode and the tab that was active.
    async function restoreTabs(saved, stillCurrent) {
      const seen = new Set()
      const items = (Array.isArray(saved && saved.tabs) ? saved.tabs.slice(0, 12) : []).filter((item) => {
        if (!item || typeof item.path !== 'string' || seen.has(item.path)) return false
        seen.add(item.path)
        return true
      })
      if (!items.length) return
      const activePath =
        saved && typeof saved.active === 'string' && items.some((item) => item.path === saved.active)
          ? saved.active
          : null
      const first = items.find((item) => item.path === activePath) || items[0]
      const openOne = async (item) => {
        if (stillCurrent && !stillCurrent()) return false
        await openFile(item.path)
        if (stillCurrent && !stillCurrent()) return false
        const tab = editorStore.get().tabs.find((entry) => entry.path === item.path)
        if (tab && (item.mode === 'preview' || item.mode === 'edit') && tab.mode !== item.mode) {
          patchTab(item.path, () => ({ mode: item.mode }))
        }
        return true
      }
      // The active document opens alone first so the first paint is useful even
      // when there are a dozen remembered tabs. The rest follow in small batches
      // and never steal focus from the tab the user deliberately activated.
      if (!(await openOne(first))) return
      if (activePath && editorStore.get().active === first.path) editorStore.set({ active: activePath })
      const rest = items.filter((item) => item !== first)
      for (let index = 0; index < rest.length; index += 3) {
        if (stillCurrent && !stillCurrent()) return
        await Promise.all(
          rest.slice(index, index + 3).map(async (item) => {
            if (!(await openOne(item))) return
            if (stillCurrent && !stillCurrent()) return
            if (!activePath) return
            const state = editorStore.get()
            if (state.active === item.path && state.tabs.some((tab) => tab.path === activePath)) {
              editorStore.set({ active: activePath })
            }
          }),
        )
        if (stillCurrent && !stillCurrent()) return
      }
      // Preserve the old sequential-restore outcome when there was no saved
      // active tab: the last successfully reopened one becomes active.
      if (!activePath) {
        const opened = new Set(editorStore.get().tabs.map((tab) => tab.path))
        const fallback = [...items].reverse().find((item) => opened.has(item.path))
        if (fallback && editorStore.get().active !== fallback.path) editorStore.set({ active: fallback.path })
      }
    }

    async function openIde(sessionId) {
      const sid = sessionId || resolveSessionId() || uiStore.get().sessionId
      const token = ++openRequest
      const stillCurrent = () => token === openRequest && uiStore.get().open
      const previous = { sessionId: uiStore.get().sessionId, root: uiStore.get().root }
      const saved = readIdeState()
      // Positions live in module maps while the page is open; rehydrating from
      // the session snapshot makes them survive a full reload as well.
      if (saved) restoreScrollMemory(saved.scroll)
      // When the target session differs, do not paint the previous session's
      // workspace while the new one is being resolved. Re-entering the same
      // session keeps its root so the cached tree can appear immediately.
      if (previous.sessionId !== sid && previous.root) uiStore.set({ open: true, sessionId: sid, root: null })
      else uiStore.set({ open: true, sessionId: sid })
      // The renderer reloads itself when the bundle changes; remembering the
      // switch means a reload lands back in IDE mode instead of dropping out.
      try {
        window.localStorage.setItem(OPEN_FLAG, '1')
      } catch {
        /* private mode */
      }
      try {
        const info = await get('session', { sessionId: sid || '' })
        if (!stillCurrent()) return
        // `resolved: false` means the Host fell back to its own process.cwd():
        // that directory is not a workspace, so every later request would answer
        // 403 outside workspace and the IDE would open empty. Prefer what we had,
        // and stay unbound (with a hint) when there is nothing to fall back to.
        const cwd = info && info.resolved && typeof info.cwd === 'string' && info.cwd ? info.cwd : null
        // Same session and the user picked a folder themselves: keep their
        // choice instead of snapping back to the session cwd. After a reload the
        // remembered workspace wins over the session cwd.
        const remembered = saved && saved.sessionId === sid && saved.root ? saved.root : null
        const root = previous.root && previous.sessionId === sid ? previous.root : remembered || cwd || null
        if (!root) {
          uiStore.set({ root: null })
          setMessage(t('msg.noSessionRoot'))
          return
        }
        // Only a different workspace invalidates the tabs: reopening the same
        // one used to clear every unsaved edit on the floor for no reason.
        if (root !== previous.root) editorStore.set({ tabs: [], active: null })
        uiStore.set({ root })
        setMessage('')
        const restore = saved && saved.root === root ? saved : null
        const tree = treeStore.get()
        const cachedTree = previous.root === root && Boolean(tree.entries && Object.prototype.hasOwnProperty.call(tree.entries, root))
        if (cachedTree) {
          // Re-entering the same workspace shows the already-loaded tree at once;
          // a silent revalidation runs after the entry frames have painted.
          scheduleIdleTask(() => {
            if (!uiStore.get().open || uiStore.get().root !== root) return
            void refreshTree(treeStore.get().expanded, { silent: true })
          }, 600)
        } else {
          // Never inherit expanded directory paths from a previous root: they
          // would be requested under the new scope and fail as outside workspace.
          await refreshTree(restore ? restoredExpandedState(restore) : {})
          if (!stillCurrent()) return
        }
        if (restore) {
          if (!editorStore.get().tabs.length) {
            await restoreTabs(restore, () => stillCurrent() && uiStore.get().root === root)
            if (!stillCurrent()) return
          }
          if (typeof restore.treeScroll === 'number' && restore.treeScroll > 0) {
            window.setTimeout(() => {
              if (!stillCurrent()) return
              const node = document.querySelector('.dide-tree')
              if (node) node.scrollTop = restore.treeScroll
            }, 160)
          }
        }
        // Keep the stored snapshot in step with what is on screen right now, so
        // a reload lands on the same workspace even after a switch.
        saveIdeState()
      } catch (error) {
        if (stillCurrent()) setMessage(t('msg.rootFailed', { error: error.message }))
      }
    }

    // `skipConfirm` is only for callers that already asked the same question
    // (switching workspace, session or folder): asking twice made the switch feel
    // broken, and answering the second prompt with "cancel" used to be ignored
    // while the app navigated away and dropped the tabs anyway.
    function closeIde(skipConfirm) {
      const dirty = editorStore.get().tabs.filter((tab) => isDirty(tab))
      if (!skipConfirm && dirty.length && !window.confirm(t('dialog.exitDirty', { count: dirty.length }))) return false
      openRequest += 1
      saveIdeState()
      uiStore.set({ open: false })
      try {
        window.localStorage.setItem(OPEN_FLAG, '0')
      } catch {
        /* private mode */
      }
      return true
    }

    /* ------------------------------------------------------------- workspace */

    // Only the newest picker navigation may publish entries. Closing the picker
    // or clicking another folder invalidates an older request still in flight.
    let pickerRequest = 0

    // Parent directory for the picker; keeps Windows drive roots ("C:\") intact.
    function parentPath(path) {
      if (!path) return ''
      const trimmed = path.replace(/[\\/]+$/, '')
      const cut = Math.max(trimmed.lastIndexOf('\\'), trimmed.lastIndexOf('/'))
      if (cut < 0) return path
      const up = trimmed.slice(0, cut)
      if (!up) return path
      return /^[a-zA-Z]:$/.test(up) ? up + '\\' : up
    }

    async function loadPickerDir(dir) {
      const seq = ++pickerRequest
      pickerStore.set({ path: dir, loading: true, error: '' })
      try {
        const data = await get('browse', { path: dir })
        if (seq !== pickerRequest) return
        pickerStore.set({ entries: (data.entries || []).filter((entry) => entry.dir), loading: false })
      } catch (error) {
        if (seq !== pickerRequest) return
        pickerStore.set({ entries: [], loading: false, error: error.message })
      }
    }

    async function openPicker() {
      const seq = ++pickerRequest
      pickerStore.set({ open: true, entries: [], error: '' })
      // The IDE may not have a root yet (no session bound); start the browser at
      // the Host's idea of the working directory instead of an empty path.
      let start = uiStore.get().root || ''
      if (!start) {
        try {
          const info = await get('session', {})
          if (seq !== pickerRequest) return
          start = info.cwd || ''
        } catch {
          if (seq !== pickerRequest) return
          start = ''
        }
      }
      if (start) await loadPickerDir(start)
      else pickerStore.set({ loading: false, error: t('common.untitledRoot') })
    }

    function closePicker() {
      pickerRequest += 1
      pickerStore.set({ open: false })
    }

    /* ------------------------------------------------------------ workspaces */

    // A newer workspace/session switch supersedes every earlier one, including
    // requests that are still awaiting browse/register.
    let workspaceSwitchToken = 0

    // Sessions of one workspace, newest real session first; the client list
    // snapshot supplies titles, the workspace row supplies membership.
    function sessionsOf(view) {
      const ids = view && Array.isArray(view.sessionIds) ? view.sessionIds : []
      const sessionService = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('sessions') : null
      const source = sessionService && sessionService.list
      const rows = source && typeof source.getSnapshot === 'function' ? source.getSnapshot() : null
      const byId = rows && rows.byId ? rows.byId : {}
      return ids
        .map((sid) => {
          const row = byId[sid]
          return {
            id: sid,
            title: row ? row.displayTitle || row.title || String(sid) : String(sid),
            blank: Boolean(row && row.blank),
            updatedAt: row && typeof row.updatedAt === 'number' ? row.updatedAt : 0,
          }
        })
        .sort((left, right) => {
          if (left.blank !== right.blank) return left.blank ? 1 : -1
          return right.updatedAt - left.updatedAt
        })
    }

    // `ctx.workspaces.list` is the Host-authoritative snapshot the sidebar reads.
    function readWorkspaceList() {
      const service = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('workspaces') : null
      const source = service && service.list
      if (!source || typeof source.getSnapshot !== 'function') return []
      const snapshot = source.getSnapshot()
      const items = snapshot && Array.isArray(snapshot.items) ? snapshot.items : []
      return items
        .filter((item) => item && item.workspaceId && item.path)
        .map((item) => ({
          id: item.workspaceId,
          title: item.title || item.path,
          path: item.path,
          sessions: sessionsOf(item),
        }))
    }

    // HH:mm for today, M-D otherwise; the host sends epoch milliseconds.
    function shortTime(value) {
      if (!value) return ''
      const stamp = value < 1e12 ? value * 1000 : value
      const date = new Date(stamp)
      if (Number.isNaN(date.getTime())) return ''
      const pad = (part) => String(part).padStart(2, '0')
      if (date.toDateString() === new Date().toDateString()) return pad(date.getHours()) + ':' + pad(date.getMinutes())
      return pad(date.getMonth() + 1) + '-' + pad(date.getDate())
    }

    function openWorkspaceMenu() {
      const items = readWorkspaceList()
      const current = items.find((item) => item.path === uiStore.get().root)
      wsStore.set({ open: true, items, expanded: current ? { [current.id]: true } : {} })
    }

    function closeWorkspaceMenu() {
      wsStore.set({ open: false })
    }

    function toggleWorkspace(id) {
      wsStore.set((s) => ({ expanded: { ...s.expanded, [id]: !s.expanded[id] } }))
    }

    async function openWorkspaceItem(item) {
      // Prefer the newest real session, so t('welcome.openWorkspace') shows a conversation when
      // one exists instead of the empty new-session screen.
      const latest = item.sessions.find((session) => !session.blank) || item.sessions[0]
      if (latest) {
        await openSessionItem(item, latest)
        return
      }
      wsStore.set({ open: false })
      try {
        await get('browse', { path: item.path })
      } catch (error) {
        setMessage(t('msg.workspaceUnavailable', { path: item.path, error: error.message }))
        return
      }
      // Ask after the async preflight: edits typed while it was in flight are
      // covered, and a cancelled dialog has not cleared anything yet.
      if (editorStore.get().tabs.some((tab) => isDirty(tab)) && !window.confirm(t('dialog.switchWorkspace'))) return
      const token = ++workspaceSwitchToken
      discardTabDrafts(editorStore.get().tabs, uiStore.get().root)
      uiStore.set({ root: item.path })
      treeStore.set({ entries: {}, loading: {}, expanded: {} })
      editorStore.set({ tabs: [], active: null })
      setMessage(t('msg.openingWorkspace', { title: item.title }))
      await refreshTree()
      if (token !== workspaceSwitchToken) return
      await followWorkspace(item.id, item.title, item.path)
    }

    async function openSessionItem(item, session) {
      wsStore.set({ open: false })
      try {
        await get('browse', { path: item.path })
      } catch (error) {
        setMessage(t('msg.workspaceUnavailable', { path: item.path, error: error.message }))
        return
      }
      if (editorStore.get().tabs.some((tab) => isDirty(tab)) && !window.confirm(t('dialog.switchSession'))) return
      const token = ++workspaceSwitchToken
      discardTabDrafts(editorStore.get().tabs, uiStore.get().root)
      uiStore.set({ root: item.path })
      treeStore.set({ entries: {}, loading: {}, expanded: {} })
      editorStore.set({ tabs: [], active: null })
      setMessage(t('msg.openingSession', { title: session.blank ? t('msg.newSessionOf', { title: item.title }) : session.title }))
      await refreshTree()
      if (token !== workspaceSwitchToken) return
      await followSession(session.id, session.title, item.path)
    }

    // Switching the IDE root. The app's own workspace service is the authority:
    // `create({ path })` resolves an existing workspace or registers a new one,
    // so a folder picked here also shows up in the sidebar.
    async function applyRoot(rawPath) {
      const path = String(rawPath || '').trim()
      if (!path) return
      const dirtyBefore = editorStore.get().tabs.some((tab) => isDirty(tab))
      const epochBefore = editEpoch
      if (dirtyBefore && !window.confirm(t('dialog.switchFolder'))) return
      pickerStore.set({ busy: true })
      let registered = null
      try {
        registered = await registerWorkspace(path)
      } catch (error) {
        // Invalid folder, or the workspace service refused: nothing switches.
        setMessage(t('msg.switchFailed', { error: error.message }))
        pickerStore.set({ busy: false })
        return
      }
      // If the user typed while registerWorkspace was in flight, the earlier
      // acceptance no longer covers the new dirty state.
      const dirtyNow = editorStore.get().tabs.some((tab) => isDirty(tab))
      if (dirtyNow && (!dirtyBefore || editEpoch !== epochBefore) && !window.confirm(t('dialog.switchFolder'))) {
        pickerStore.set({ busy: false })
        return
      }
      const token = ++workspaceSwitchToken
      closePicker()
      discardTabDrafts(editorStore.get().tabs, uiStore.get().root)
      uiStore.set({ root: path })
      treeStore.set({ entries: {}, loading: {}, expanded: {} })
      editorStore.set({ tabs: [], active: null })
      const title = registered && registered.workspace ? registered.workspace.title || path : path
      const prefixKey = !registered ? 'msg.switchedFolder' : registered.created ? 'msg.createdWorkspace' : 'msg.switchedWorkspace'
      setMessage(t(prefixKey, { title }))
      pickerStore.set({ busy: false })
      await refreshTree()
      if (token !== workspaceSwitchToken) return
      // Bring the conversation along: the app switches to a session that belongs
      // to this workspace, exactly like clicking it in the sidebar. Without this
      // the tree moved but the right pane stayed in the old workspace.
      // WorkspaceView carries `workspaceId` (see the controller projection), not
      // `id`; reading the wrong field silently skipped the session switch.
      const view = registered && registered.workspace ? registered.workspace : null
      const workspaceId = view ? view.workspaceId || view.id : null
      if (!workspaceId) {
        if (view) setMessage(t('msg.noWorkspaceId', { title }))
        return
      }
      // A folder that is already a workspace with history opens its newest real
      // session: landing on a fresh blank draft is what made t('welcome.openFolder') look
      // like it dropped the conversation on the floor.
      const latest = sessionsOf(view).find((session) => !session.blank)
      if (token !== workspaceSwitchToken) return
      if (latest) await followSession(latest.id, latest.title, path)
      else await followWorkspace(workspaceId, title, path)
    }

    // Wait for the app to mount the session that belongs to the new workspace.
    async function waitForNewSession(previous) {
      for (let tries = 0; tries < 18; tries += 1) {
        const sid = resolveSessionId()
        if (sid && sid !== previous) return sid
        await new Promise((resolve) => window.setTimeout(resolve, 120))
      }
      return resolveSessionId()
    }

    // Switching workspace or session has to move the app, not just the tree.
    // Both actions hand the conversation DOM back first, navigate, then reopen
    // the IDE around whatever session is mounted afterwards.
    async function reopenAround(action, label, path) {
      const uiWorkspace = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('uiWorkspace') : null
      if (!uiWorkspace) {
        setMessage(t('msg.noUiWorkspace', { label }))
        return
      }
      const wasOpen = uiStore.get().open
      const previous = uiStore.get().sessionId
      try {
        // Hand the conversation DOM back first: a node moved out of the old
        // workspace would otherwise survive the switch inside our pane. The
        // caller already asked about unsaved tabs, so there is no second prompt
        // here - a "cancel" at this point used to be ignored while the app
        // navigated away and openIde dropped the tabs anyway.
        if (wasOpen && !closeIde(true)) return
        await action(uiWorkspace)
        const next = await waitForNewSession(previous)
        if (wasOpen) {
          await openIde(next || undefined)
          // A brand-new workspace has no session yet, so openIde fell back to
          // the old cwd: pin the tree back to the folder the user picked.
          if (uiStore.get().root !== path) {
            uiStore.set({ root: path })
            await refreshTree()
          }
        }
        setMessage(t('msg.switched', { label }))
      } catch (error) {
        if (wasOpen && !uiStore.get().open) void openIde()
        setMessage(t('msg.followFailed', { error: error.message }))
      }
    }

    async function followWorkspace(workspaceId, title, path) {
      await reopenAround(async (uiWorkspace) => {
        if (typeof uiWorkspace.openWorkspace !== 'function') throw new Error(t('err.noOpenWorkspace'))
        // The workspace list is fed by a stream, so a workspace created a moment
        // ago can still be "unknown" to openWorkspace for a few frames.
        let lastError = null
        for (let attempt = 0; attempt < 8; attempt += 1) {
          try {
            await uiWorkspace.openWorkspace(workspaceId)
            return
          } catch (error) {
            lastError = error
            if (!/unknown workspace/i.test(String(error && error.message))) throw error
            await new Promise((resolve) => window.setTimeout(resolve, 150))
          }
        }
        throw lastError || new Error('workspace did not open')
      }, title, path)
    }

    async function followSession(sessionId, title, path) {
      if (uiStore.get().open && uiStore.get().sessionId === sessionId) {
        setMessage(t('msg.alreadyThere', { title }))
        return
      }
      await reopenAround(async (uiWorkspace) => {
        if (typeof uiWorkspace.openSession !== 'function') throw new Error(t('err.noOpenSession'))
        uiWorkspace.openSession(sessionId)
        // openSession kicks navigation; give the frame a beat to swap the node.
        await new Promise((resolve) => window.setTimeout(resolve, 120))
      }, title, path)
    }

    // The workspace service is optional: without it the IDE still browses the
    // folder, it just cannot register it as a workspace.
    async function registerWorkspace(path) {
      const service = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('workspaces') : null
      if (!service || typeof service.create !== 'function') return null
      const result = await service.create({ path })
      if (!result) return null
      return result.workspace ? result : { workspace: result, created: false }
    }

    // Native folder dialog when the shell offers one; `supported: false` tells
    // the caller to fall back to the in-IDE browser.
    async function pickFolder() {
      const bridge = typeof globalThis !== 'undefined' ? globalThis.__DSH_DIRECTORY_PICKER__ : null
      try {
        if (bridge && typeof bridge.pick === 'function') return { supported: true, path: await bridge.pick() }
        const uiWorkspace = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('uiWorkspace') : null
        if (uiWorkspace && typeof uiWorkspace.pickDirectory === 'function') {
          return { supported: true, path: await uiWorkspace.pickDirectory() }
        }
      } catch (error) {
        setMessage(t('msg.pickFolderFailed', { error: error.message }))
        return { supported: false, path: null }
      }
      return { supported: false, path: null }
    }

    async function chooseFolder() {
      const picked = await pickFolder()
      if (!picked.supported) {
        openPicker()
        return
      }
      if (picked.path) await applyRoot(picked.path)
    }

    /* --------------------------------------------------------------- file ops */

    function joinPath(dir, name) {
      const sep = dir.includes('\\') ? '\\' : '/'
      return dir.replace(/[\\/]+$/, '') + sep + name
    }

    function refreshAfterWrite(dir) {
      const target = dir || uiStore.get().root
      if (target) void loadDir(target, true)
    }

    async function createEntry(dir, kind) {
      const base = dir || uiStore.get().root
      if (!base) return
      const name = window.prompt(kind === 'dir' ? t('dialog.newFolderName') : t('dialog.newFileName'), kind === 'dir' ? t('dialog.newFolderDefault') : 'untitled.txt')
      if (!name || !name.trim()) return
      const path = joinPath(base, name.trim())
      try {
        await postTo(kind === 'dir' ? 'mkdir' : 'create', { path })
        refreshAfterWrite(base)
        setMessage(t('msg.created', { name: name.trim() }))
        if (kind === 'file') void openFile(path)
      } catch (error) {
        setMessage(t('msg.createFailed', { error: error.message }))
      }
    }

    async function renameEntry(entry) {
      const name = window.prompt(t('dialog.rename'), entry.name)
      if (!name || !name.trim() || name.trim() === entry.name) return
      const next = joinPath(parentPath(entry.path), name.trim())
      const sep = entry.path.includes('\\') ? '\\' : '/'
      // A directory rename moves everything below it, so tabs and cached
      // listings have to follow instead of pointing at stale paths.
      const remap = (path) =>
        path === entry.path ? next : path.startsWith(entry.path + sep) ? next + path.slice(entry.path.length) : path
      try {
        await postTo('rename', { path: entry.path, to: next })
        editorStore.set((state) => ({
          tabs: state.tabs.map((tab) => {
            const moved = remap(tab.path)
            return moved === tab.path ? tab : { ...tab, path: moved, name: nameOf(moved) }
          }),
          active: state.active ? remap(state.active) : null,
        }))
        treeStore.set((state) => {
          const entries = {}
          for (const [dir, list] of Object.entries(state.entries)) {
            entries[remap(dir)] = list.map((child) => {
              const moved = remap(child.path)
              return moved === child.path ? child : { ...child, path: moved, name: nameOf(moved) }
            })
          }
          const expanded = {}
          for (const [dir, value] of Object.entries(state.expanded)) expanded[remap(dir)] = value
          return { entries, expanded }
        })
        // Remembered scroll positions and the search results are keyed by path
        // too; without this they keep pointing at the pre-rename names.
        remapScrollMemory(remap)
        searchStore.set((state) => ({
          results: state.results.map((hit) => ({ ...hit, path: remap(hit.path) })),
        }))
        refreshAfterWrite(parentPath(entry.path))
        setMessage(t('msg.renamed', { name: name.trim() }))
      } catch (error) {
        setMessage(t('msg.renameFailed', { error: error.message }))
      }
    }

    async function deleteEntry(entry) {
      if (!window.confirm(t('dialog.remove', { name: entry.name }))) return
      let meta
      try {
        // Reversible by construction: the Host moves the entry into the
        // workspace trash, so nothing is unlinked until the bracket rotates.
        meta = await postTo('trash', { path: entry.path })
      } catch (error) {
        // A stale Host half (client hot-swapped, app not restarted yet) answers
        // "unknown op trash"; say so instead of leaking the transport error.
        const message = String(error && error.message ? error.message : error)
        setMessage(
          message.includes('unknown op')
            ? t('msg.hostOutdated')
            : t('msg.removeFailed', { error: message }),
        )
        return
      }
      // Drop everything that lived under the removed path: tabs, cached
      // listings and expansion flags.
      const within = (path) =>
        path === entry.path || path.startsWith(entry.path + '\\') || path.startsWith(entry.path + '/')
      editorStore.set((state) => {
        const tabs = state.tabs.filter((tab) => !within(tab.path))
        return { tabs, active: tabs.some((tab) => tab.path === state.active) ? state.active : null }
      })
      treeStore.set((state) => {
        const entries = {}
        for (const [dir, list] of Object.entries(state.entries)) if (!within(dir)) entries[dir] = list
        const expanded = {}
        for (const [dir, value] of Object.entries(state.expanded)) if (!within(dir)) expanded[dir] = value
        return { entries, expanded }
      })
      refreshAfterWrite(parentPath(entry.path))
      armUndo({ id: meta.id, name: entry.name, path: entry.path })
      setMessage(t('msg.trashed', { name: entry.name }))
    }

    let undoTimer = 0
    function armUndo(entry) {
      undoStore.set({ entry })
      window.clearTimeout(undoTimer)
      undoTimer = window.setTimeout(() => undoStore.set({ entry: null }), 30000)
    }

    function clearUndo() {
      window.clearTimeout(undoTimer)
      undoStore.set({ entry: null })
    }

    async function undoDelete() {
      const entry = undoStore.get().entry
      if (!entry) return
      clearUndo()
      try {
        await postTo('restore', { id: entry.id })
      } catch (error) {
        setMessage(t('msg.undoFailed', { error: error.message }))
        return
      }
      refreshAfterWrite(parentPath(entry.path))
      setMessage(t('msg.undone', { name: entry.name }))
    }

    function openMenu(x, y, items) {
      // Positioned from the cursor, so keep the popup inside the window.
      const width = 210
      const height = items.length * 30 + 12
      const left = Math.max(6, Math.min(Math.round(x), window.innerWidth - width - 6))
      const top = Math.max(6, Math.min(Math.round(y), window.innerHeight - height - 6))
      menuStore.set({ open: true, x: left, y: top, items })
    }

    function closeMenu() {
      menuStore.set({ open: false, items: [] })
    }

    function openRowMenu(event, entry) {
      event.preventDefault()
      event.stopPropagation()
      const dir = entry.dir ? entry.path : parentPath(entry.path)
      openMenu(event.clientX, event.clientY, [
        { label: t('menu.newFile'), run: () => void createEntry(dir, 'file') },
        { label: t('menu.newFolder'), run: () => void createEntry(dir, 'dir') },
        { label: t('menu.rename'), run: () => void renameEntry(entry) },
        { label: t('menu.remove'), run: () => void deleteEntry(entry) },
      ])
    }

    /* ------------------------------------------------------------- quick open */

    const fileIndexCache = { root: null, at: 0, files: [], truncated: false }

    async function loadFileIndex(force) {
      const root = uiStore.get().root
      if (!root) return []
      if (!force && fileIndexCache.root === root && Date.now() - fileIndexCache.at < 30000) return fileIndexCache.files
      const data = await get('files', {})
      fileIndexCache.root = root
      fileIndexCache.at = Date.now()
      fileIndexCache.files = Array.isArray(data.files) ? data.files : []
      fileIndexCache.truncated = Boolean(data.truncated)
      return fileIndexCache.files
    }

    async function openPalette() {
      paletteStore.set({ open: true, query: '', active: 0, loading: true, files: [], truncated: false })
      try {
        const files = await loadFileIndex(false)
        paletteStore.set({ files, loading: false, truncated: fileIndexCache.truncated })
      } catch (error) {
        paletteStore.set({ loading: false })
        setMessage(t('msg.indexFailed', { error: error.message }))
      }
    }

    function closePalette() {
      paletteStore.set({ open: false })
    }

    // Subsequence score: every query character must appear in order; an exact
    // substring always outranks a scattered match, and among exact matches the
    // earliest offset wins. Scattered matches are pushed past every exact one so
    // they can never jump ahead of a real hit.
    const SCATTER_BASE = 100000
    function fuzzyRank(path, query) {
      const lower = path.toLowerCase()
      const needle = query.toLowerCase()
      let at = 0
      for (const char of needle) {
        at = lower.indexOf(char, at)
        if (at < 0) return -1
        at += 1
      }
      const exact = lower.lastIndexOf(needle)
      return exact >= 0 ? exact : SCATTER_BASE + lower.length
    }

    function chooseQuickFile(relative) {
      const root = uiStore.get().root
      if (!root) return
      const sep = root.includes('\\') ? '\\' : '/'
      const path = root.replace(/[\\/]+$/, '') + sep + relative.split(/[\\/]/).join(sep)
      closePalette()
      void openFile(path)
    }

    /* --------------------------------------------------------- external edits */

    async function reloadTab(path, expectedVersion) {
      const tab = editorStore.get().tabs.find((item) => item.path === path)
      if (!tab) return false
      // A background reload must not overwrite edits typed while its request was
      // in flight. Explicit reloads (no expectedVersion) still discard the buffer
      // after their own confirmation.
      const stillValid = () => {
        const live = editorStore.get().tabs.find((item) => item.path === path)
        if (!live) return null
        if (!expectedVersion) return live
        if (live.version !== expectedVersion || isDirty(live)) {
          if (!live.stale) patchTab(path, () => ({ stale: true }))
          return null
        }
        return live
      }
      try {
        // A PDF or a .docx has no text body to refresh: the version token (and,
        // for a PDF, the URL the frame points at) is all that moves.
        if (tab.kind === 'pdf') {
          const info = await get('stat', { path })
          if (!stillValid()) return false
          patchTab(path, () => ({ version: info.version, url: rawUrl(path, info.version), size: info.size, stale: false }))
          setMessage(t('msg.reloaded', { name: nameOf(path) }))
          return true
        }
        if (tab.kind === 'docx') {
          const data = await get('docx', { path })
          if (!stillValid()) return false
          patchTab(path, () => ({
            version: data.version,
            size: data.size,
            blocks: Array.isArray(data.blocks) ? data.blocks : [],
            images: data.images || 0,
            truncated: Boolean(data.truncated),
            stale: false,
          }))
          setMessage(t('msg.reloaded', { name: nameOf(path) }))
          return true
        }
        if (tab.kind === 'sheet') {
          const data = await get('sheet', { path })
          if (!stillValid()) return false
          patchTab(path, () => ({
            version: data.version,
            size: data.size,
            sheets: Array.isArray(data.sheets) ? data.sheets : [],
            truncated: Boolean(data.truncated),
            stale: false,
          }))
          setMessage(t('msg.reloaded', { name: nameOf(path) }))
          return true
        }
        const data = await get('file', { path })
        if (!stillValid()) return false
        const rawText = data.binary ? '' : data.text
        const eol = detectEol(rawText)
        const text = normalizeEol(rawText)
        let previewBase = ''
        if (tab && tab.kind === 'html') {
          try {
            const info = await get('preview', { path })
            if (info && typeof info.base === 'string' && info.base.startsWith('/dsh-ide/preview/')) previewBase = info.base
          } catch {
            /* keep the existing base; a stale token is refreshed on the next reload */
          }
        }
        patchTab(path, () => ({
          text,
          saved: text,
          eol: eol,
          version: data.version,
          encoding: data.encoding || 'utf-8',
          truncated: Boolean(data.truncated),
          loaded: data.loaded || text.length,
          bytes: data.bytes || 0,
          stale: false,
          ...(previewBase ? { previewBase: previewBase } : {}),
        }))
        // Reloading explicitly discards the buffer (and any draft of it).
        removeDraft(uiStore.get().root || '', path)
        setMessage(t('msg.reloaded', { name: nameOf(path) }))
        return true
      } catch (error) {
        setMessage(t('msg.reloadFailed', { error: error.message }))
        return false
      }
    }

    // Agent edits land on disk while the editor is open. One batched version
    // probe per tick (instead of one `stat` per tab) keeps the cost flat as tabs
    // accumulate, and a hidden page skips the tick entirely.
    let watchTimer = 0
    let watchBusy = false
    let watchAbort = null
    let watchRun = 0
    function stopFileWatch() {
      window.clearInterval(watchTimer)
      watchTimer = 0
      if (watchAbort) {
        watchAbort.abort()
        watchAbort = null
      }
      watchRun += 1
      watchBusy = false
    }
    function startFileWatch() {
      stopFileWatch()
      const run = watchRun
      watchTimer = window.setInterval(async () => {
        if (watchBusy || run !== watchRun || document.hidden || !uiStore.get().open) return
        const tabs = editorStore
          .get()
          .tabs.filter(
            (tab) =>
              tab.version &&
              (tab.kind === 'text' ||
                tab.kind === 'markdown' ||
                tab.kind === 'html' ||
                tab.kind === 'pdf' ||
                tab.kind === 'docx' ||
                tab.kind === 'sheet'),
          )
        if (!tabs.length) return
        watchBusy = true
        const controller = typeof AbortController === 'function' ? new AbortController() : null
        watchAbort = controller
        try {
          let versions
          try {
            // The Host caps one stats call at 64 paths; a page with more tabs used
            // to leave everything past the cap unwatched for good. Batches of 60
            // keep a little room around that ceiling.
            versions = {}
            for (let index = 0; index < tabs.length; index += 60) {
              const batch = tabs.slice(index, index + 60)
              const data = await postTo(
                'stats',
                { paths: batch.map((tab) => tab.path) },
                controller ? { signal: controller.signal } : undefined,
              )
              Object.assign(versions, data.versions || {})
            }
          } catch (error) {
            /* scope moved, aborted or the host restarted: the next tick retries */
            return
          }
          if (run !== watchRun) return
          const current = editorStore.get()
          const activePath = current.active
          const changed = []
          for (const tab of tabs) {
            const live = current.tabs.find((item) => item.path === tab.path)
            if (!live) continue
            const next = versions[live.path]
            // null means the file is gone (or no longer reachable): that is an
            // external change too, so the tab must stop pretending it is fine.
            if (!next) {
              if (!live.stale) patchTab(live.path, () => ({ stale: true }))
              continue
            }
            if (next === live.version) continue
            if (isDirty(live)) {
              patchTab(live.path, () => ({ stale: true }))
              continue
            }
            changed.push({ path: live.path, version: live.version })
          }
          if (!changed.length) return
          // The active document is refreshed first, then at most two at a time
          // so a batch of changed previews cannot pile long parses together.
          changed.sort((left, right) => Number(right.path === activePath) - Number(left.path === activePath))
          let next = 0
          if (activePath && changed[0].path === activePath) {
            await reloadTab(activePath, changed[0].version)
            next = 1
          }
          for (let index = next; index < changed.length; index += 2) {
            if (run !== watchRun) return
            await Promise.all(changed.slice(index, index + 2).map((item) => reloadTab(item.path, item.version)))
          }
        } finally {
          if (watchAbort === controller) watchAbort = null
          if (run === watchRun) watchBusy = false
        }
      }, 4000)
    }

    /* ------------------------------------------------------------ editor keys */

    const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' }

    // A keydown that belongs to an IME composition must never be treated as a
    // command: Enter there means "commit this candidate", and intercepting it
    // inserted a newline in the middle of a Chinese word.
    function isComposingEvent(event) {
      if (!event) return false
      if (event.isComposing) return true
      const native = event.nativeEvent
      return Boolean((native && native.isComposing) || event.keyCode === 229)
    }

    function commentToken(ext) {
      if (['py', 'sh', 'bash', 'zsh', 'yml', 'yaml', 'toml', 'ps1', 'rb', 'conf', 'ini'].includes(ext)) return '#'
      if (ext === 'sql') return '--'
      return '//'
    }

    function escapeRegExp(value) {
      return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }

    function toggleComment(tab, node) {
      if (!tab) return
      const token = commentToken(tab.ext)
      const start = node.selectionStart
      const end = node.selectionEnd
      const from = tab.text.lastIndexOf('\n', start - 1) + 1
      let to = tab.text.indexOf('\n', end)
      if (to < 0) to = tab.text.length
      const block = tab.text.slice(from, to)
      const lines = block.split('\n')
      const meaningful = lines.filter((line) => line.trim())
      const commented = meaningful.length > 0 && meaningful.every((line) => line.trim().startsWith(token))
      const next = lines
        .map((line) => {
          if (!line.trim()) return line
          if (commented) return line.replace(new RegExp('^(\\s*)' + escapeRegExp(token) + ' ?'), '$1')
          return line.replace(/^(\s*)/, `$1${token} `)
        })
        .join('\n')
      const updated = tab.text.slice(0, from) + next + tab.text.slice(to)
      patchTab(tab.path, () => ({ text: updated }))
      window.requestAnimationFrame(() => {
        node.selectionStart = from
        node.selectionEnd = from + next.length
        updateCaret(node, { ...tab, text: updated })
      })
    }



    /* --------------------------------------------------------------- relayout */

    // IDE mode hosts the shipped conversation inside the right pane. One region
    // node already contains the message flow AND the composer seat, so it moves
    // whole and returns into a comment placeholder when the IDE closes; moving
    // the pieces separately broke the sticky composer layout.
    const CHAT_SELECTOR = '[data-conversation-content][data-conversation-session]'
    const COMPOSER_SELECTOR = '[data-composer-seat]'

    // Two app nodes are streamed into the right pane: the transcript region and,
    // separately, the composer seat. They must not overlap: pinning the composer
    // over the scroller covered streaming answers and blocked the wheel.
    const RELOCATIONS = [
      { key: 'content', selector: CHAT_SELECTOR, slot: 'content' },
      { key: 'composer', selector: COMPOSER_SELECTOR, slot: 'composer' },
    ]

    function describeEl(el) {
      if (!el || el.nodeType !== 1) return '?'
      const cls = (el.className && typeof el.className === 'string' ? el.className : '')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 3)
        .join('.')
      const rect = el.getBoundingClientRect()
      return el.tagName.toLowerCase() + (cls ? '.' + cls : '') + ' {' + Math.round(rect.width) + 'x' + Math.round(rect.height) + '}'
    }

    function useChatRelocation(open, sessionId, refsRef) {
      React.useEffect(() => {
        if (!open) return undefined
        let stopped = false
        const moved = new Map()
        // Every deferred bottom pass is owned by this effect so closing or
        // switching sessions cannot leave stale timers scanning a node that now
        // belongs to the app again.
        const timers = new Set()
        const frames = new Set()
        let observer = null
        const discardOwnRecords = () => {
          if (observer && typeof observer.takeRecords === 'function') observer.takeRecords()
        }
        // The conversation is meant to sit at the newest message on both sides of
        // the switch. Reparenting resets the scroller, so the bottom is re-applied
        // a few times to survive the layout passes that follow a mount.
        const scrollToBottom = (node, deferFirst) => {
          const apply = () => {
            if (!node || !node.isConnected) return
            // Never touch the composer's own draft scroller.
            if (node.closest && node.closest('[data-composer-seat]')) return
            const scrollOne = (el) => {
              if (!el || !el.isConnected) return
              if (el.closest && el.closest('[data-composer-seat]')) return
              if (el.scrollHeight > el.clientHeight + 2) el.scrollTop = el.scrollHeight
            }
            let marked = false
            try {
              if (node.matches && node.matches('[data-conversation-scroll]')) marked = true
              const scrollers = node.querySelectorAll ? node.querySelectorAll('[data-conversation-scroll]') : []
              if (scrollers.length) {
                marked = true
                for (const el of scrollers) if (el !== node) scrollOne(el)
              }
            } catch {
              marked = false
            }
            scrollOne(node)
            if (marked) return
            // Older host without the conversation scroll marker: keep the
            // original fallback so bottom landing behaviour does not regress.
            if (!node.querySelectorAll) return
            for (const el of node.querySelectorAll('*')) scrollOne(el)
          }
          // Attaching in the entry effect used to force a full layout read here
          // before the first IDE frame could paint. The first pass is deferred to
          // rAF; detaching on exit keeps its immediate pass.
          if (!deferFirst) apply()
          if (stopped) return
          const frame = window.requestAnimationFrame(() => {
            frames.delete(frame)
            if (!stopped) apply()
          })
          frames.add(frame)
          for (const delay of [120, 420]) {
            const id = window.setTimeout(() => {
              timers.delete(id)
              if (!stopped) apply()
            }, delay)
            timers.add(id)
          }
        }

        const slotOf = (target) => {
          const refs = refsRef.current || {}
          const ref = refs[target.slot]
          return (ref && ref.current) || null
        }

        const detach = (target) => {
          const entry = moved.get(target.key)
          if (!entry) return
          moved.delete(target.key)
          try {
            entry.node.removeAttribute('data-dsh-ide-moved')
            if (entry.placeholder && entry.placeholder.parentNode) {
              entry.placeholder.parentNode.insertBefore(entry.node, entry.placeholder)
            }
            if (entry.placeholder) entry.placeholder.remove()
          } catch {
            /* the app already replaced the node */
          }
          // Back in the app's own layout: land on the newest message again.
          scrollToBottom(entry.node)
        }

        const attach = (target) => {
          const slot = slotOf(target)
          if (!slot) return false
          const node = document.querySelector(target.selector)
          if (!node || slot.contains(node)) return false
          const parent = node.parentNode
          if (!parent) return false
          const placeholder = document.createComment('dsh-ide-' + target.key)
          parent.insertBefore(placeholder, node)
          node.setAttribute('data-dsh-ide-moved', target.key)
          slot.appendChild(node)
          moved.set(target.key, { node, placeholder })
          scrollToBottom(node, true)
          if (DEBUG) report('chat-attached', target.key + ' ' + describeEl(node))
          return true
        }

        // The app re-mounted the conversation: our copy is now a stale transcript.
        // Moving it back would resurrect it beside the new one, so it is dropped
        // and the fresh node is adopted on the next attach.
        const forget = (target) => {
          const entry = moved.get(target.key)
          if (!entry) return
          moved.delete(target.key)
          try {
            if (entry.placeholder && entry.placeholder.parentNode) entry.placeholder.remove()
            entry.node.removeAttribute('data-dsh-ide-moved')
            if (entry.node.parentNode) entry.node.parentNode.removeChild(entry.node)
          } catch {
            /* already detached by the app */
          }
          report('chat-forgot', target.key)
        }

        let lastBlank = 0
        const sweep = (forceBlank) => {
          let changed = false
          for (const target of RELOCATIONS) {
            const entry = moved.get(target.key)
            const slot = slotOf(target)
            if (entry) {
              const current = document.querySelector(target.selector)
              if (current && current !== entry.node) {
                forget(target)
                changed = true
              } else if (!slot || !slot.contains(entry.node)) {
                detach(target)
                changed = true
              }
            }
            if (!moved.has(target.key) && attach(target)) changed = true
          }
          // Our own move/placeholder edits are childList mutations too. Drop
          // those records so attaching does not schedule a second sweep.
          if (changed) discardOwnRecords()
          const now = Date.now()
          if (changed || forceBlank || now - lastBlank > 4000) {
            lastBlank = now
            layoutBlank()
          }
        }

        // A session with no transcript still renders its hero inside the composer
        // seat; our split layout then keeps a full-height empty body above it and
        // the hero sinks to the bottom. Emptiness comes from the session summary
        // (`blank`), with geometry as the fallback when the row is not listed yet.
        let diagSent = false
        const layoutBlank = () => {
          const chat = document.querySelector('.dide-chat')
          if (!chat) return
          const sid = resolveSessionId()
          let row = null
          if (sid) {
            const service = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('sessions') : null
            const source = service && service.list
            const rows = source && typeof source.getSnapshot === 'function' ? source.getSnapshot() : null
            row = rows && rows.byId ? rows.byId[sid] : null
          }
          let blank
          if (row) {
            // The summary is authoritative: an empty session gets the full-pane
            // hero even if its (empty) transcript box happens to fill the body.
            // Reading it before geometry avoids both forced layout reads.
            blank = Boolean(row.blank)
          } else {
            const chatHeight = chat.getBoundingClientRect().height
            if (!chatHeight) return
            const content = document.querySelector('[data-dsh-ide-moved="content"]')
            const contentHeight = content ? content.getBoundingClientRect().height : 0
            blank = contentHeight < chatHeight * 0.55
          }
          chat.classList.toggle('dide-chat-blank', blank)
          if (DEBUG && !diagSent && typeof performance !== 'undefined') {
            diagSent = true
            const content = document.querySelector('[data-dsh-ide-moved="content"]')
            const box = (selector) => {
              const el = document.querySelector(selector)
              if (!el) return null
              const r = el.getBoundingClientRect()
              return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]
            }
            void fetch(API + '/log', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                stage: 'chat-layout',
                detail: JSON.stringify({
                  viewport: [window.innerWidth, window.innerHeight],
                  chat: box('.dide-chat'),
                  body: box('.dide-chat-body'),
                  foot: box('.dide-chat-foot'),
                  content: box('[data-dsh-ide-moved="content"]'),
                  seat: box('[data-composer-seat]'),
                  card: box('[data-dsh-ide-moved="composer"] > *'),
                  session: sid,
                  blank,
                  contentChildren: content ? content.childElementCount : -1,
                }),
              }),
            }).catch(() => {})
          }
        }

        sweep(true)

        // A transcript streams while it is open and the app remounts it on its
        // own schedule. Only mutations that can introduce or remove the
        // conversation/composer node itself (the app's mount point is outside
        // .dide-root) schedule a sweep; ordinary streaming childList churn inside
        // our pane is ignored. The slow timer stays as the fallback.
        let pendingFrame = 0
        let pendingForce = false
        const schedule = (forceBlank) => {
          if (stopped) return
          if (forceBlank) pendingForce = true
          if (pendingFrame) return
          pendingFrame = window.requestAnimationFrame(() => {
            pendingFrame = 0
            const force = pendingForce
            pendingForce = false
            if (stopped) return
            sweep(force)
          })
        }
        const matchesRelocation = (node) => {
          if (!node || node.nodeType !== 1) return false
          if (node.matches && (node.matches(CHAT_SELECTOR) || node.matches(COMPOSER_SELECTOR))) return true
          return Boolean(node.querySelector && node.querySelector(CHAT_SELECTOR + ',' + COMPOSER_SELECTOR))
        }
        if (typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.body) {
          const relevant = (records) => {
            for (const record of records) {
              if (record.type !== 'childList') continue
              const target = record.target && record.target.nodeType === 1
                ? record.target
                : record.target && record.target.parentElement
              if (target && typeof target.closest === 'function' && target.closest('.dide-root')) continue
              const added = record.addedNodes
              if (added) {
                for (let index = 0; index < added.length; index += 1) {
                  if (matchesRelocation(added[index])) return true
                }
              }
              const removed = record.removedNodes
              if (removed) {
                for (let index = 0; index < removed.length; index += 1) {
                  if (matchesRelocation(removed[index])) return true
                }
              }
            }
            return false
          }
          observer = new MutationObserver((records) => {
            if (!stopped && (typeof document === 'undefined' || !document.hidden) && relevant(records)) schedule(true)
          })
          // Child lists only: attribute and text churn inside a streaming reply
          // happens constantly and never changes what we need to move.
          observer.observe(document.body, { childList: true, subtree: true })
        }
        const onVisible = () => {
          if (!stopped && typeof document !== 'undefined' && !document.hidden) schedule(true)
        }
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          document.addEventListener('visibilitychange', onVisible)
        }
        const timer = window.setInterval(() => {
          if (stopped) return
          if (typeof document !== 'undefined' && document.hidden) return
          sweep(false)
        }, 1000)

        return () => {
          stopped = true
          if (pendingFrame) {
            window.cancelAnimationFrame(pendingFrame)
            pendingFrame = 0
          }
          for (const id of timers) window.clearTimeout(id)
          timers.clear()
          for (const id of frames) window.cancelAnimationFrame(id)
          frames.clear()
          if (observer) observer.disconnect()
          if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
            document.removeEventListener('visibilitychange', onVisible)
          }
          window.clearInterval(timer)
          for (const target of RELOCATIONS) detach(target)
          discardOwnRecords()
        }
      }, [open, sessionId])
    }

    /* ------------------------------------------------------------- components */

    // Anything rendered into a slot shares the app's React tree, so a render
    // error would blank the whole window. This boundary keeps a bad render
    // inside the plugin instead.
    class IdeBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }
      static getDerivedStateFromError(error) {
        return { error }
      }
      componentDidCatch(error) {
        report('render-failed', error)
      }
      render() {
        if (this.state.error) {
          const message = this.state.error && this.state.error.message ? this.state.error.message : String(this.state.error)
          return h('div', { className: 'dide-banner' }, t('banner.renderError', { message }))
        }
        return this.props.children
      }
    }

    function guard(Component) {
      return function GuardedIdeSurface(props) {
        return h(IdeBoundary, null, h(Component, props))
      }
    }

    function ImageView(props) {
      const tab = props.tab
      // zoom 0 means "fit the window"; any other value is an explicit scale of
      // the natural pixels. x/y pan both the image and the checkerboard, so the
      // stage behaves like one infinite canvas.
      const [view, setView] = React.useState(() => {
        const saved = recallView(tab.path, 'image')
        const zoom = Number(saved && saved.zoom)
        const x = Number(saved && saved.x)
        const y = Number(saved && saved.y)
        if (Number.isFinite(zoom) && zoom >= 0 && zoom <= 8 && Number.isFinite(x) && Number.isFinite(y)) {
          return { zoom: zoom, x: x, y: y }
        }
        return { zoom: 0, x: 0, y: 0 }
      })
      const [fit, setFit] = React.useState(0)
      const stageRef = React.useRef(null)
      const imgRef = React.useRef(null)
      const dragRef = React.useRef(null)
      const viewRef = React.useRef(view)
      viewRef.current = view
      const explicit = view.zoom > 0
      const scale = view.zoom > 0 ? view.zoom : fit || 1

      React.useEffect(() => {
        return () => rememberView(tab.path, 'image', viewRef.current)
      }, [tab.path])

      React.useEffect(() => {
        rememberView(tab.path, 'image', view)
      }, [tab.path, view.zoom, view.x, view.y])

      // The un-zoomed image is laid out by max-width/max-height, so the scale we
      // must anchor the first wheel step to is the one CSS actually produced.
      const measuredScale = () => {
        const img = imgRef.current
        if (!img || !img.naturalWidth) return fit || 1
        const width = img.getBoundingClientRect().width
        return width ? width / img.naturalWidth : fit || 1
      }
      const measureFit = () => {
        const next = measuredScale()
        if (next > 0) setFit(next)
      }

      const clampZoom = (value) => Math.min(8, Math.max(0.05, Math.round(value * 1000) / 1000))

      const zoomAt = (factor, clientX, clientY) => {
        setView((current) => {
          const stage = stageRef.current
          if (!stage) return current
          const box = stage.getBoundingClientRect()
          const base = current.zoom > 0 ? current.zoom : measuredScale()
          const next = clampZoom(base * factor)
          const k = next / base
          if (k === 1) return current
          const cx = clientX - box.left - box.width / 2
          const cy = clientY - box.top - box.height / 2
          return { zoom: next, x: cx - (cx - current.x) * k, y: cy - (cy - current.y) * k }
        })
      }

      const zoomBy = (factor) => {
        const box = stageRef.current ? stageRef.current.getBoundingClientRect() : null
        zoomAt(factor, box ? box.left + box.width / 2 : 0, box ? box.top + box.height / 2 : 0)
      }

      const onWheel = (event) => {
        if (event.target.closest && event.target.closest('.dide-zoom-bar')) return
        event.preventDefault()
        // pow() keeps the step proportional to the wheel delta: a 100px notch
        // is ~1.16x, not a jarring 1.5x.
        zoomAt(Math.pow(1.0015, -event.deltaY), event.clientX, event.clientY)
      }

      const onPointerDown = (event) => {
        if (event.target.closest && event.target.closest('.dide-zoom-bar')) return
        event.preventDefault()
        dragRef.current = { x: event.clientX - view.x, y: event.clientY - view.y }
        try {
          event.currentTarget.setPointerCapture(event.pointerId)
        } catch {
          /* capture is a nicety */
        }
      }
      const onPointerMove = (event) => {
        const origin = dragRef.current
        if (!origin) return
        setView((current) => ({ ...current, x: event.clientX - origin.x, y: event.clientY - origin.y }))
      }
      const onPointerUp = () => {
        dragRef.current = null
      }

      return h(
        'div',
        {
          className: 'dide-image-wrap' + (explicit ? ' dide-image-wrap-zoom' : ''),
          ref: stageRef,
          style: { '--pan-x': view.x + 'px', '--pan-y': view.y + 'px' },
          onWheel: onWheel,
          onPointerDown: onPointerDown,
          onPointerMove: onPointerMove,
          onPointerUp: onPointerUp,
          onDoubleClick: () => setView({ zoom: 0, x: 0, y: 0 }),
        },
        h('img', {
          className: 'dide-image',
          ref: imgRef,
          src: tab.url,
          alt: tab.name,
          draggable: false,
          onLoad: measureFit,
          style: explicit
            ? { transform: `translate(${view.x}px, ${view.y}px) scale(${scale})`, maxWidth: 'none', maxHeight: 'none' }
            : { maxWidth: '100%', maxHeight: '100%' },
        }),
        h(
          'div',
          { className: 'dide-zoom-bar', onPointerDown: (event) => event.stopPropagation() },
          h('button', { type: 'button', className: 'dide-icon-btn', title: t('image.zoomOut'), onClick: () => zoomBy(1 / 1.25) }, h(Icon, { name: 'minus' })),
          h('span', { className: 'dide-zoom-label' }, Math.round(scale * 100) + '%'),
          h('button', { type: 'button', className: 'dide-icon-btn', title: t('image.zoomIn'), onClick: () => zoomBy(1.25) }, h(Icon, { name: 'plus' })),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-zoom-fit',
              title: t('image.fitHint'),
              onClick: () => setView({ zoom: 0, x: 0, y: 0 }),
            },
            t('image.fit'),
          ),
        ),
      )
    }

    function Icon(props) {
      const paths = {
        chevron: 'M9 6l6 6-6 6',
        folder: 'M3 7a2 2 0 012-2h3.6l1.7 2H19a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z',
        file: 'M6 3h8l4 4v14H6zM14 3v5h4',
        plus: 'M12 5v14M5 12h14',
        minus: 'M5 12h14',
        refresh: 'M20 12a8 8 0 11-2.3-5.6M20 4v5h-5',
        save: 'M5 4h11l3 3v13H5zM8 4v6h7V4M8 20v-6h8v6',
        saveAll: 'M4 4h10l3 3v9H4zM8 4v5h6V4M7 19h12v-8M7 21h12',
        revert: 'M9 7L4 12l5 5M4 12h10a5 5 0 010 10h-2',
        goto: 'M5 12h14M13 6l6 6-6 6',
        close: 'M6 6l12 12M18 6L6 18',
        columns: 'M4 5h16v14H4zM10 5v14M15 5v14',
        search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16.5 16.5L21 21',
        eye: 'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6zM12 15a3 3 0 100-6 3 3 0 000 6z',
        edit: 'M4 20h4l10-10-4-4L4 16zM14 6l4 4',
        image: 'M4 5h16v14H4zM4 15l4.5-4.5 3.5 3.5 3-3L20 15M9 9.5a1 1 0 100-2 1 1 0 000 2',
        markdown: 'M4 6h16v12H4zM7 15V9l2 2 2-2v6M15 9v6M13 13l2 2 2-2',
        html: 'M4 5h16v14H4zM8 9l-2 3 2 3M16 9l2 3-2 3M13.5 8l-3 8',
        pdf: 'M6 3h8l4 4v14H6zM14 3v5h4M8.5 17v-5h1.2a1.3 1.3 0 010 2.6H8.5M12.5 17v-5h1a1.7 1.7 0 010 5z',
        docx: 'M6 3h8l4 4v14H6zM14 3v5h4M8 12.5h8M8 15.5h8M8 18.5h5',
        sheet: 'M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16',
      }
      return h(
        'svg',
        { className: 'dide-icon', viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: paths[props.name] || paths.file }),
      )
    }

    // Layout glyph: a rounded frame with the left column filled in, so the
    // control reads as "IDE layout" rather than a generic panel icon.
    function IdeGlyph(props) {
      const active = !!(props && props.active)
      return h(
        'svg',
        {
          className: 'dide-glyph',
          viewBox: '0 0 16 16',
          width: 15,
          height: 15,
          'aria-hidden': 'true',
          focusable: 'false',
        },
        h('rect', {
          x: 1.75,
          y: 2.75,
          width: 12.5,
          height: 10.5,
          rx: 2.1,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.3,
          opacity: 0.95,
        }),
        h('rect', {
          x: 2.6,
          y: 3.6,
          width: 3.05,
          height: 8.8,
          rx: 1.05,
          fill: 'currentColor',
          opacity: active ? 0.95 : 0.5,
        }),
        h('line', {
          x1: 7.05,
          y1: 4.3,
          x2: 12.6,
          y2: 4.3,
          stroke: 'currentColor',
          strokeWidth: 1.1,
          strokeLinecap: 'round',
          opacity: 0.45,
        }),
        h('line', {
          x1: 7.05,
          y1: 7.4,
          x2: 12.6,
          y2: 7.4,
          stroke: 'currentColor',
          strokeWidth: 1.1,
          strokeLinecap: 'round',
          opacity: 0.3,
        }),
      )
    }

    // The entry button has to look exactly like the app's own header chips, so
    // its colour, radius, height and font come from a live reference element
    // (the 创造模式 chip first, then the "更多操作" button) instead of a guess.

    /* ------------------------------------------------------------- documents */

    // PDF goes straight to the renderer's own viewer: /raw already answers with
    // application/pdf, so paging, zoom and search are Chromium's, not ours.
    //
    // The viewer sizes its viewport from the frame's CSS box, and it does that
    // once per load: a frame that was laid out small (or whose height was still
    // unresolved) keeps drawing a postage-stamp page. Hence the absolute fill and
    // the explicit zoom buttons - fit-width first, then fixed scales.
    const PDF_ZOOMS = ['100', '125', '150', '200']

    function PdfView(props) {
      const tab = props.tab
      const [zoom, setZoom] = React.useState('fit')
      React.useEffect(() => {
        setZoom('fit')
      }, [tab.path])
      const hash = zoom === 'fit' ? '#view=FitH&navpanes=0' : '#zoom=' + zoom + '&navpanes=0'
      const src = tab.url + hash
      return h(
        'div',
        { className: 'dide-pdf' },
        h('iframe', {
          // Remount on any change of the URL: an <iframe> keeps showing the old
          // bytes (and the old zoom) if only the fragment moves.
          key: src,
          className: 'dide-pdf-frame',
          src: src,
          title: tab.name,
        }),
        h(
          'div',
          { className: 'dide-zoom-bar dide-pdf-bar' },
          h(
            'button',
            {
              type: 'button',
              className: 'dide-zoom-fit' + (zoom === 'fit' ? ' is-on' : ''),
              title: t('image.fitHint'),
              onClick: () => setZoom('fit'),
            },
            t('image.fit'),
          ),
          PDF_ZOOMS.map((value) =>
            h(
              'button',
              {
                key: value,
                type: 'button',
                className: 'dide-zoom-fit' + (zoom === value ? ' is-on' : ''),
                title: t('pdf.zoomHint', { value: value }),
                onClick: () => setZoom(value),
              },
              value + '%',
            ),
          ),
        ),
      )
    }

    // Word: the Host has already turned word/document.xml into blocks, so what is
    // left is drawing them. Read-only by design - saving a .docx would mean
    // rebuilding the whole package.
    function docxLevel(style) {
      const key = String(style || '')
        .toLowerCase()
        .replace(/[\s_-]/g, '')
      if (!key) return 0
      if (key === 'title') return -1
      if (key === 'subtitle') return 7
      const heading = /^heading([1-9])$/.exec(key)
      return heading ? Number(heading[1]) : 0
    }

    // Word carries list membership in the style definition (List Bullet / List
    // Number) or inline in numPr; numbering.xml would be needed for real sequence
    // numbers, so ordered items are counted here instead.
    function docxListKind(block) {
      const key = String(block.style || '')
        .toLowerCase()
        .replace(/[\s_-]/g, '')
      if (key.startsWith('listnumber')) return 'number'
      if (key.startsWith('list')) return 'bullet'
      return block.list ? 'bullet' : ''
    }

    function docxRun(run, key) {
      const style = {}
      if (run.b) style.fontWeight = 700
      if (run.i) style.fontStyle = 'italic'
      const trim = []
      if (run.u) trim.push('underline')
      if (run.s) trim.push('line-through')
      if (trim.length) style.textDecoration = trim.join(' ')
      if (run.sup) style.verticalAlign = 'super'
      if (run.sub) style.verticalAlign = 'sub'
      return h('span', { key: key, style: Object.keys(style).length ? style : undefined }, run.text)
    }

    function DocxParagraph(props) {
      const block = props.block
      const level = docxLevel(block.style)
      const align =
        block.align === 'center'
          ? 'center'
          : block.align === 'right' || block.align === 'end'
            ? 'right'
            : block.align === 'both' || block.align === 'justify'
              ? 'justify'
              : undefined
      const runs = []
      const marker = props.marker || ''
      if (marker) runs.push(h('span', { key: 'bullet', className: 'dide-docx-bullet' }, marker))
      const list = block.runs || []
      for (let index = 0; index < list.length; index += 1) runs.push(docxRun(list[index], 'r' + index))
      let tag = 'p'
      let className = 'dide-docx-block'
      if (level === -1) {
        tag = 'h1'
        className += ' dide-docx-title'
      } else if (level === 7) {
        tag = 'p'
        className += ' dide-docx-subtitle'
      } else if (level > 0) {
        tag = 'h' + Math.min(level, 6)
        className += ' dide-docx-h' + Math.min(level, 6)
      }
      if (marker) className += ' dide-docx-li'
      return h(tag, { className: className, style: align ? { textAlign: align } : undefined }, runs)
    }

    function DocxTable(props) {
      const rows = props.block.rows || []
      return h(
        'table',
        { className: 'dide-docx-table' },
        h(
          'tbody',
          null,
          rows.map((row, rowIndex) =>
            h(
              'tr',
              { key: rowIndex },
              (row.cells || []).map((cell, cellIndex) =>
                h(
                  'td',
                  { key: cellIndex, colSpan: cell.colspan || 1 },
                  (() => {
                    const cellBlocks = cell.blocks || []
                    const markers = docxMarkers(cellBlocks)
                    return cellBlocks.map((block, blockIndex) =>
                      renderDocxBlock(block, rowIndex + '-' + cellIndex + '-' + blockIndex, markers[blockIndex]),
                    )
                  })(),
                ),
              ),
            ),
          ),
        ),
      )
    }

    // List markers for a run of blocks: ordered items count up, anything that is
    // neither a bullet nor a number resets the counter.
    function docxMarkers(blocks) {
      const markers = []
      let counter = 0
      for (const block of blocks) {
        const kind = block && block.type === 'p' ? docxListKind(block) : ''
        if (kind === 'number') {
          counter += 1
          markers.push(counter + '.')
          continue
        }
        if (kind !== 'bullet') counter = 0
        markers.push(kind === 'bullet' ? '•' : '')
      }
      return markers
    }

    function renderDocxBlock(block, key, marker) {
      if (!block) return null
      if (block.type === 'table') return h(DocxTable, { key: key, block: block })
      return h(DocxParagraph, { key: key, block: block, marker: marker })
    }

    function DocxView(props) {
      const tab = props.tab
      const scrollRef = React.useRef(null)
      useRememberedScroll(scrollRef, tab.path, 'docx')
      const blocks = tab.blocks || []
      if (!blocks.length) {
        return h(
          'div',
          { className: 'dide-binary' },
          h(Icon, { name: 'docx' }),
          h('div', { className: 'dide-binary-title' }, t('docx.empty')),
          h('div', { className: 'dide-binary-sub' }, `${tab.name} · ${((tab.size || 0) / 1024).toFixed(1)} KB`),
        )
      }
      const markers = docxMarkers(blocks)
      return h(
        'div',
        { className: 'dide-docx', ref: scrollRef },
        h(
          'div',
          { className: 'dide-docx-page' },
          blocks.map((block, index) => renderDocxBlock(block, index, markers[index])),
          tab.images
            ? h('div', { className: 'dide-docx-note' }, t('docx.images', { count: tab.images }))
            : null,
          tab.truncated ? h('div', { className: 'dide-docx-note' }, t('docx.truncated')) : null,
        ),
      )
    }

    /* ------------------------------------------------------------ spreadsheets */

    const SHEET_ROW_PX = 24

    function columnName(index) {
      let name = ''
      let value = index + 1
      while (value > 0) {
        const rest = (value - 1) % 26
        name = String.fromCharCode(65 + rest) + name
        value = Math.floor((value - 1) / 26)
      }
      return name
    }

    // Text width in a proportional UI font: ~7px per ASCII glyph, ~12px per CJK
    // one. The cap keeps a long paragraph from pushing every column off screen.
    function sheetTextWidth(text) {
      let width = 0
      for (const char of String(text)) width += char.codePointAt(0) > 0x2e80 ? 12 : 7
      return width
    }

    function sheetWidths(rows, cols) {
      const widths = new Array(cols).fill(56)
      const limit = Math.min(rows.length, 400)
      for (let row = 0; row < limit; row += 1) {
        const line = rows[row]
        if (!line) continue
        for (let col = 0; col < cols; col += 1) {
          const cell = line[col]
          if (!cell || cell.h) continue
          const text = typeof cell === 'string' ? cell : cell.v == null ? '' : cell.v
          if (!text) continue
          const width = Math.min(380, Math.max(56, sheetTextWidth(text) + 18))
          if (width > widths[col]) widths[col] = width
        }
      }
      return widths
    }

    function sheetCell(cell) {
      if (typeof cell === 'string') return { v: cell }
      return cell || null
    }

    // A window step only adds/removes a few rows. Memoised rows let React reuse
    // the untouched ones instead of rebuilding thousands of <td> elements on
    // every scroll boundary.
    function SheetRowInner(props) {
      const line = props.line || []
      const cols = props.cols
      const cells = []
      for (let col = 0; col < cols; col += 1) {
        const cell = sheetCell(line[col])
        // A covered cell of a merged range is dropped, not drawn empty: the
        // span on the anchor already occupies this slot.
        if (cell && cell.h) continue
        const style = {}
        if (cell && cell.bg) style.background = '#' + cell.bg
        if (cell && cell.b) style.fontWeight = 600
        if (cell && cell.i) style.fontStyle = 'italic'
        const numeric = cell && cell.t === 'n'
        const align = cell && cell.al ? (cell.al === 'c' ? 'center' : 'right') : numeric ? 'right' : undefined
        if (align) style.textAlign = align
        const text = cell ? String(cell.v == null ? '' : cell.v) : ''
        cells.push(
          h(
            'td',
            {
              key: col,
              className: 'dide-sheet-cell' + (numeric ? ' dide-sheet-num' : '') + (cell && cell.t === 'e' ? ' dide-sheet-err' : ''),
              style: Object.keys(style).length ? style : undefined,
              colSpan: cell && cell.cs ? cell.cs : undefined,
              rowSpan: cell && cell.rs ? cell.rs : undefined,
              // Cells are clipped to their column width; the tooltip is how the
              // rest of a long value stays reachable.
              title: text.length > 12 ? text : undefined,
            },
            text,
          ),
        )
      }
      return h(
        'tr',
        { className: 'dide-sheet-row' },
        h('th', { className: 'dide-sheet-rowhead', scope: 'row' }, String(props.rowIndex + 1)),
        cells,
      )
    }
    const SheetRow = React.memo(SheetRowInner)
    const SheetHeader = React.memo(function SheetHeader(props) {
      return h(
        'tr',
        null,
        h('th', { className: 'dide-sheet-corner' }, ''),
        Array.from({ length: props.cols }, (_, index) =>
          h('th', { key: index, className: 'dide-sheet-colhead' }, columnName(index)),
        ),
      )
    })

    // One grid for both readers: .xlsx arrives as a cell model, CSV is parsed in
    // the renderer into the same shape. Rows are virtualised - a 2000-row sheet
    // is 48k pixels of table and only the visible window is mounted.
    function SpreadsheetGrid(props) {
      const sheet = props.sheet
      const rows = sheet.rows || []
      const cols = sheet.cols || 0
      // Column widths walk up to 400 rows; scrolling re-renders this component on
      // every animation frame, so the walk is done once per sheet instead.
      const widths = React.useMemo(
        () => (sheet.widths && sheet.widths.length === cols ? sheet.widths : sheetWidths(rows, cols)),
        [sheet, rows, cols],
      )
      const wrapRef = React.useRef(null)
      const [win, setWin] = React.useState({ start: 0, end: 62 })
      useRememberedScroll(wrapRef, props.memoryPath || '', props.memorySlot || 'sheet')

      const measure = () => {
        const node = wrapRef.current
        if (!node) return
        const viewport = node.clientHeight || 600
        const start = Math.max(0, Math.floor(node.scrollTop / SHEET_ROW_PX) - 6)
        const end = Math.min(rows.length, start + Math.ceil(viewport / SHEET_ROW_PX) + 12)
        setWin((current) => (current.start === start && current.end === end ? current : { start: start, end: end }))
      }

      React.useEffect(() => {
        measure()
      }, [sheet, rows.length, cols])

      React.useEffect(() => {
        const node = wrapRef.current
        if (!node) return undefined
        let frame = 0
        const onScroll = () => {
          if (frame) return
          frame = window.requestAnimationFrame(() => {
            frame = 0
            measure()
          })
        }
        node.addEventListener('scroll', onScroll, { passive: true })
        return () => {
          node.removeEventListener('scroll', onScroll)
          if (frame) window.cancelAnimationFrame(frame)
        }
      }, [rows.length])

      if (!cols || !rows.length) {
        return h(
          'div',
          { className: 'dide-binary' },
          h(Icon, { name: 'sheet' }),
          h('div', { className: 'dide-binary-title' }, t('sheet.empty')),
          h('div', { className: 'dide-binary-sub' }, props.subtitle || ''),
        )
      }

      const rowNodes = []
      if (win.start > 0) {
        rowNodes.push(
          h(
            'tr',
            { key: 'gap-top', className: 'dide-sheet-gap' },
            h('td', {
              colSpan: cols + 1,
              style: { height: win.start * SHEET_ROW_PX + 'px', padding: 0, border: 0 },
            }),
          ),
        )
      }
      for (let row = win.start; row < win.end; row += 1) {
        const line = rows[row] || []
        rowNodes.push(
          h(SheetRow, { key: row, rowIndex: row, line: line, cols: cols }),
        )
      }
      if (win.end < rows.length) {
        rowNodes.push(
          h(
            'tr',
            { key: 'gap-bottom', className: 'dide-sheet-gap' },
            h('td', {
              colSpan: cols + 1,
              style: { height: (rows.length - win.end) * SHEET_ROW_PX + 'px', padding: 0, border: 0 },
            }),
          ),
        )
      }

      return h(
        'div',
        { className: 'dide-sheet-wrap', ref: wrapRef },
        h(
          'table',
          { className: 'dide-sheet-table' },
          h(
            'colgroup',
            null,
            h('col', { style: { width: '48px' } }),
            widths.map((width, index) => h('col', { key: index, style: { width: width + 'px' } })),
          ),
          h(
            'thead',
            null,
            h(SheetHeader, { cols: cols }),
          ),
          h('tbody', null, rowNodes),
        ),
      )
    }

    function SheetView(props) {
      const tab = props.tab
      const sheets = tab.sheets || []
      const [active, setActive] = React.useState(() => {
        const saved = recallView(tab.path, 'sheetActive')
        const index = Number(saved && saved.index)
        return Number.isInteger(index) && index >= 0 ? index : 0
      })
      const index = Math.min(Math.max(active, 0), Math.max(0, sheets.length - 1))
      React.useEffect(() => {
        rememberView(tab.path, 'sheetActive', { index: index })
      }, [tab.path, index])
      const sheet = sheets[index]
      if (!sheet) {
        return h(
          'div',
          { className: 'dide-binary' },
          h(Icon, { name: 'sheet' }),
          h('div', { className: 'dide-binary-title' }, t('sheet.empty')),
          h('div', { className: 'dide-binary-sub' }, `${tab.name} · ${((tab.size || 0) / 1024).toFixed(1)} KB`),
        )
      }
      return h(
        'div',
        { className: 'dide-sheet' },
        sheets.length > 1
          ? h(
              'div',
              { className: 'dide-sheet-tabs' },
              sheets.map((item, sheetIndex) =>
                h(
                  'button',
                  {
                    key: item.name + sheetIndex,
                    type: 'button',
                    className: 'dide-sheet-tab' + (sheetIndex === index ? ' is-on' : ''),
                    onClick: () => setActive(sheetIndex),
                  },
                  item.name,
                ),
              ),
            )
          : null,
        h(SpreadsheetGrid, {
          sheet: sheet,
          subtitle: `${sheet.name} · ${(sheet.rows || []).length} × ${sheet.cols || 0}`,
          memoryPath: tab.path,
          memorySlot: 'sheet:' + index,
        }),
        tab.truncated ? h('div', { className: 'dide-sheet-note' }, t('sheet.truncated')) : null,
      )
    }

    // CSV/TSV: quoted fields, doubled quotes, CRLF. Caps match the xlsx reader so
    // the same grid can draw either.
    function parseDelimited(text, delimiter) {
      const rows = []
      let row = []
      let field = ''
      let quoted = false
      for (let index = 0; index < text.length; index += 1) {
        const char = text[index]
        if (quoted) {
          if (char === '"') {
            if (text[index + 1] === '"') {
              field += '"'
              index += 1
            } else {
              quoted = false
            }
          } else {
            field += char
          }
          continue
        }
        if (char === '"') quoted = true
        else if (char === delimiter) {
          row.push(field)
          field = ''
        } else if (char === '\n') {
          row.push(field)
          rows.push(row)
          row = []
          field = ''
          if (rows.length >= 5000) break
        } else if (char !== '\r') {
          field += char
        }
      }
      if (field || row.length) {
        row.push(field)
        rows.push(row)
      }
      let cols = 0
      for (const line of rows) if (line.length > cols) cols = line.length
      cols = Math.min(cols, 120)
      return { rows, cols }
    }

    function CsvView(props) {
      const tab = props.tab
      const delimiter = tab.ext === 'csv' ? ',' : '\t'
      const model = React.useMemo(() => parseDelimited(tab.text || '', delimiter), [tab.text, delimiter])
      const rows = React.useMemo(() => model.rows.map((line) => line.slice(0, model.cols)), [model])
      // A fresh object every render would defeat the width memo inside the grid.
      const sheet = React.useMemo(() => ({ rows: rows, cols: model.cols }), [rows, model.cols])
      return h(
        'div',
        { className: 'dide-sheet' },
        h(SpreadsheetGrid, {
          sheet: sheet,
          subtitle: `${rows.length} × ${model.cols}`,
          memoryPath: tab.path,
          memorySlot: 'csv',
        }),
      )
    }

    /* ------------------------------------------------------------- HTML preview */

    // Scripts may draw the page, but the frame deliberately has no same-origin
    // capability: a workspace HTML file must not reach DSH storage or the Host
    // file API. Forms/modals/popups are allowed because ordinary preview pages
    // expect them; top-level navigation is not.
    // >>> testable:html-preview
    const HTML_SANDBOX = 'allow-scripts allow-forms allow-modals allow-popups'

    function escapeHtmlAttribute(value) {
      return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
    }

    // Runs inside the opaque-origin preview frame. `window.scrollY` and the
    // parent's map are on opposite sides of the sandbox, so a tiny bridge
    // reports the document position with postMessage and restores the position
    // captured when the tab was left. Numbers are embedded directly (never a
    // string) so the saved value cannot inject markup.
    function htmlPreviewScrollScript(position) {
      const top = Math.max(0, Math.round(Number(position && position.top) || 0))
      const left = Math.max(0, Math.round(Number(position && position.left) || 0))
      return (
        '<script data-dsh-ide-preview-scroll>(function(){' +
        'var t=' + top + ',l=' + left + ',lastT=-1,lastL=-1,ready=false;' +
        'function read(){var d=document.scrollingElement||document.documentElement;' +
        'return{t:Math.max(0,window.scrollY||(d&&d.scrollTop)||0),l:Math.max(0,window.scrollX||(d&&d.scrollLeft)||0)}}' +
        'function send(force){var p=read();if(!force&&p.t===lastT&&p.l===lastL)return;lastT=p.t;lastL=p.l;' +
        'try{parent.postMessage({__dshIdeHtmlScroll:true,top:p.t,left:p.l},"*")}catch(e){}}' +
        'function restore(){if(!ready||(!t&&!l))return;' +
        'try{window.scrollTo({left:l,top:t,behavior:"instant"})}catch(e){try{window.scrollTo(l,t)}catch(_){}}}' +
        'function start(){ready=true;restore();' +
        'if(window.requestAnimationFrame){window.requestAnimationFrame(function(){restore();send(true)})}else{send(true)}}' +
        'if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",start,{once:true})}else{start()}' +
        'window.addEventListener("load",function(){restore();send(false)},{once:true});' +
        'window.addEventListener("scroll",function(){send(false)},{passive:true});' +
        '})()</script>'
      )
    }

    // srcdoc documents inherit the embedding page as their fallback URL, which
    // would make ./style.css point at the DSH app. Plant the signed preview base
    // as the first <base> so relative assets resolve inside the workspace. Keep
    // a leading doctype first so the page still renders in standards mode. The
    // scroll bridge sits before page-owned scripts so its load listener and
    // initial restore run before the page paints its first frame.
    function htmlPreviewDocument(source, base, position) {
      const html = String(source == null ? '' : source)
      if (!base) return html
      const tag =
        '<base href="' +
        escapeHtmlAttribute(base) +
        '"><meta name="referrer" content="no-referrer">' +
        htmlPreviewScrollScript(position)
      const doctype = /^\s*<!doctype[^>]*>/i.exec(html)
      let at = doctype ? doctype[0].length : 0
      const head = /<head(?:\s[^>]*)?>/i.exec(html)
      if (head && head.index >= at) at = head.index + head[0].length
      else if (!doctype) {
        const htmlTag = /<html(?:\s[^>]*)?>/i.exec(html)
        if (htmlTag) at = htmlTag.index + htmlTag[0].length
      }
      return html.slice(0, at) + tag + html.slice(at)
    }
    // <<< testable:html-preview

    function HtmlView(props) {
      const tab = props.tab
      const iframeRef = React.useRef(null)
      const pathRef = React.useRef(tab.path)
      pathRef.current = tab.path
      const doc = React.useMemo(
        () => htmlPreviewDocument(tab.text, tab.previewBase || '', recallView(tab.path, 'html')),
        [tab.path, tab.text, tab.previewBase],
      )
      React.useEffect(() => {
        const onMessage = (event) => {
          const frame = iframeRef.current
          if (!frame || event.source !== frame.contentWindow) return
          const data = event.data
          if (!data || data.__dshIdeHtmlScroll !== true) return
          const top = Number(data.top)
          const left = Number(data.left)
          if (!Number.isFinite(top) || !Number.isFinite(left)) return
          rememberView(pathRef.current, 'html', { top: Math.max(0, top), left: Math.max(0, left) })
        }
        window.addEventListener('message', onMessage)
        return () => window.removeEventListener('message', onMessage)
      }, [])
      return h(
        'div',
        { className: 'dide-html' },
        h('iframe', {
          key: tab.path,
          ref: iframeRef,
          className: 'dide-html-frame',
          title: tab.name,
          srcDoc: doc,
          sandbox: HTML_SANDBOX,
          referrerPolicy: 'no-referrer',
        }),
      )
    }

    function IdeButton(props) {
      const open = useStore(uiStore, (s) => s.open)
      return h(
        'button',
        {
          type: 'button',
          className:
            'dide-toggle' +
            (open ? ' dide-toggle-on' : '') +
            (props && props.floating ? ' dide-toggle-float' : ''),
          'aria-label': t('toggle.label'),
          'aria-pressed': open ? 'true' : 'false',
          // A stable hook for layout probes: the old selector matched the
          // localized label text, so switching language broke measurement.
          'data-dide-toggle': '1',
          onClick: (event) => {
            event.preventDefault()
            event.stopPropagation()
            if (uiStore.get().open) closeIde()
            else void openIde((props && props.sessionId) || null)
          },
        },
        h(IdeGlyph, { active: open }),
        h('span', { className: 'dide-toggle-label' }, 'IDE'),
        open ? h('span', { className: 'dide-live-dot' }) : null,
      )
    }

    function IdeToggle(props) {
      const sessionId = (props && props.sessionId) || null
      React.useEffect(() => {
        headerStore.set({ mounted: true })
        return () => headerStore.set({ mounted: false })
      }, [])
      return h(IdeButton, { sessionId, floating: false })
    }

    // Last-resort entry point: shows a small pill top-right whenever the header
    // seat has not rendered (for example after a host header refactor).
    function IdeLauncher() {
      const open = useStore(uiStore, (s) => s.open)
      const mounted = useStore(headerStore, (s) => s.mounted)
      if (open || mounted) return null
      return h(IdeButton, { floating: true })
    }

    // Coloured dot per file family: the tree gains information without a second
    // icon set.

    const FILE_COLORS = {
      py: '#3572a5',
      js: '#e0c53c',
      mjs: '#e0c53c',
      cjs: '#e0c53c',
      ts: '#3178c6',
      tsx: '#3178c6',
      jsx: '#61dafb',
      json: '#cbcb41',
      md: '#519aba',
      markdown: '#519aba',
      html: '#e34c26',
      css: '#8a63d2',
      scss: '#c6538c',
      yml: '#cb171e',
      yaml: '#cb171e',
      toml: '#9c4221',
      sh: '#4eaa25',
      ps1: '#012456',
      png: '#a074c4',
      jpg: '#a074c4',
      jpeg: '#a074c4',
      gif: '#a074c4',
      svg: '#ffb13b',
      webp: '#a074c4',
      ico: '#a074c4',
      sql: '#dad8d8',
      go: '#00add8',
      rs: '#dea584',
      java: '#b07219',
      txt: '#8b949e',
      pdf: '#e5484d',
      docx: '#2b6cb0',
      doc: '#2b6cb0',
      xlsx: '#1d7a46',
      xlsm: '#1d7a46',
      xls: '#1d7a46',
      csv: '#2f9e6b',
      tsv: '#2f9e6b',
    }

    function fileColor(name) {
      const dot = name.lastIndexOf('.')
      const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
      return FILE_COLORS[ext] || 'var(--dide-label-3)'
    }

    // Stable numeric ids let primitive selectors compare object slices by identity
    // without allocating in the selector.
    const sliceIds = new WeakMap()
    let sliceSerial = 0
    function sliceId(value) {
      if (!value || typeof value !== 'object') return 0
      let id = sliceIds.get(value)
      if (!id) {
        sliceSerial += 1
        id = sliceSerial
        sliceIds.set(value, id)
      }
      return id
    }

    // >>> testable:tree-window
    const TREE_ROW_H = 23
    const TREE_OVERSCAN = 10

    // Flatten the expanded portion of the tree into fixed-height rows so the
    // renderer only mounts the visible window. Nested recursion previously
    // mounted every expanded descendant and re-rendered all of them on any
    // loading/entries update.
    function flattenTreeEntries(root, entries, expanded) {
      const out = []
      const seen = new Set()
      if (root) seen.add(root)
      const walk = (list, depth) => {
        if (!Array.isArray(list)) return
        for (const entry of list) {
          if (!entry || !entry.path) continue
          const open = Boolean(entry.dir && expanded && expanded[entry.path])
          out.push({ entry: entry, depth: depth, expanded: open })
          if (!open) continue
          const children = entries ? entries[entry.path] : null
          if (!children || seen.has(entry.path)) continue
          seen.add(entry.path)
          walk(children, depth + 1)
        }
      }
      walk(entries ? entries[root] : null, 0)
      return out
    }

    function treeWindowFor(scrollTop, viewportHeight, total) {
      const count = Math.max(0, Number(total) || 0)
      if (!count) return { start: 0, end: 0 }
      const top = Math.max(0, Number(scrollTop) || 0)
      const height = Math.max(0, Number(viewportHeight) || 0)
      const firstVisible = Math.max(0, Math.min(count - 1, Math.floor((top - 2) / TREE_ROW_H)))
      const lastVisible = Math.min(
        count,
        Math.max(firstVisible + 1, Math.ceil((top + height - 2) / TREE_ROW_H)),
      )
      const start = Math.max(0, firstVisible - TREE_OVERSCAN)
      const end = Math.min(count, lastVisible + TREE_OVERSCAN)
      return { start: start, end: end }
    }
    // <<< testable:tree-window

    // Rows only subscribe to whether they are the active file; expansion and
    // loading are passed by the virtualised list.
    function TreeRowInner({ entry, depth, expanded, loading }) {
      const active = useStore(editorStore, (s) => s.active === entry.path)
      return h(
        'div',
        { className: 'dide-node' },
        h(
          'div',
          {
            className: 'dide-row' + (active ? ' dide-row-active' : ''),
            style: { paddingLeft: 6 + depth * 12 + 'px', '--dide-depth': String(depth) },
            title: entry.path,
            'data-path': entry.path,
            role: 'treeitem',
            tabIndex: 0,
            'aria-expanded': entry.dir ? expanded : undefined,
            'aria-level': depth + 1,
            onContextMenu: (event) => openRowMenu(event, entry),
            onClick: (event) => {
              // A double click emits two click events. Let the first one toggle
              // (or open) and ignore the second so a quick double click cannot
              // expand and immediately collapse the folder again.
              if (event.detail > 1) return
              if (entry.dir) toggleDir(entry.path)
              else void openFile(entry.path)
            },
            onKeyDown: (event) => {
              if (event.target !== event.currentTarget) return
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              if (entry.dir) toggleDir(entry.path)
              else void openFile(entry.path)
            },
          },
          h(
            'span',
            {
              className: 'dide-caret' + (entry.dir ? '' : ' dide-caret-hidden') + (expanded ? ' dide-caret-open' : ''),
              'aria-hidden': 'true',
            },
            h(Icon, { name: 'chevron' }),
          ),
          h(
            'span',
            { className: 'dide-row-icon' },
            entry.dir
              ? h(Icon, { name: 'folder' })
              : h('span', { className: 'dide-file-dot', style: { background: fileColor(entry.name) } }),
          ),
          h('span', { className: 'dide-row-name' }, entry.name),
          loading ? h('span', { className: 'dide-row-loading' }, '…') : null,
        ),
      )
    }

    const TreeRow = React.memo(TreeRowInner)

    function relativeTo(path, root) {
      if (!root) return path
      return path.toLowerCase().startsWith(root.toLowerCase()) ? path.slice(root.length + 1) : path
    }

    // Jump to one content hit: open the file, switch to edit, put the selection
    // on the match and centre it, so the hit is visible instead of just "opened".
    async function openSearchHit(hit, query) {
      await openFile(hit.path)
      const tab = editorStore.get().tabs.find((item) => item.path === hit.path)
      if (!tab || !isTextTab(tab) || tab.truncated) return
      if (tab.mode !== 'edit') patchTab(hit.path, () => ({ mode: 'edit' }))
      const docNow = buildDocument(tab)
      const lineNumber = Math.max(1, Math.min(docNow.lineCount, (hit.line || 1)))
      const index = lineNumber - 1
      const start = docNow.starts && docNow.starts[index] !== undefined ? docNow.starts[index] : 0
      const lineText = docLineText(docNow, index)
      let offset = 0
      let length = lineText.length
      const needle = String(query || '')
      if (needle && !searchStore.get().regex) {
        const at = lineText.toLowerCase().indexOf(needle.toLowerCase())
        if (at >= 0) {
          offset = at
          length = needle.length
        }
      }
      revealRange(hit.path, start + offset, start + offset + Math.max(1, length))
    }

    // The editor opens in its native-scrolling reading surface. Asking for an
    // exact selection switches that tab into the textarea editing surface and
    // the editor applies the range once it is mounted.
    function revealRange(path, start, end) {
      const safeStart = Math.max(0, Number(start) || 0)
      const safeEnd = Math.max(safeStart, Number(end) || 0)
      editRequestStore.set({
        path,
        start: safeStart,
        end: safeEnd,
        nonce: (editRequestStore.get().nonce || 0) + 1,
      })
    }

    // Expand every folder between the workspace root and the file, then bring its
    // row into view and flash it: the tree is lazy, so the row does not exist
    // until its parents have been loaded.
    async function revealInTree(path) {
      const root = uiStore.get().root
      const dirs = ancestorDirs(root, path)
      if (!dirs.length) {
        setMessage(t('msg.notInTree', { name: nameOf(path) }))
        return
      }
      const expanded = { ...treeStore.get().expanded }
      for (const dir of dirs) expanded[dir] = true
      treeStore.set({ expanded })
      for (const dir of dirs) await loadDir(dir, false)
      // A deeply located row may be outside the mounted window: move the tree
      // scroller to its flattened index first, then wait for the row to mount.
      const currentTree = treeStore.get()
      const flat = flattenTreeEntries(root, currentTree.entries, currentTree.expanded)
      const index = flat.findIndex((item) => item.entry.path === path)
      const treeNode = document.querySelector('.dide-tree')
      if (treeNode && index >= 0) {
        treeNode.scrollTop = Math.max(
          0,
          2 + index * TREE_ROW_H - Math.max(0, treeNode.clientHeight / 2 - TREE_ROW_H / 2),
        )
      }
      const selector = '.dide-row[data-path=' + JSON.stringify(path) + ']'
      const flash = (tries) => {
        const row = document.querySelector(selector)
        if (!row) {
          if (tries > 0) window.setTimeout(() => flash(tries - 1), 60)
          return
        }
        row.scrollIntoView({ block: 'center' })
        row.classList.add('is-flash')
        window.setTimeout(() => row.classList.remove('is-flash'), 900)
      }
      flash(6)
    }

    function dirOf(path, root) {
      const relative = relativeTo(path, root)
      const cut = Math.max(relative.lastIndexOf('\\'), relative.lastIndexOf('/'))
      return cut > 0 ? relative.slice(0, cut) : '.'
    }

    function SearchResults() {
      const query = useStore(searchStore, (s) => s.query)
      const mode = useStore(searchStore, (s) => s.mode)
      const scanning = useStore(searchStore, (s) => s.scanning)
      const scanned = useStore(searchStore, (s) => s.scanned)
      const timedOut = useStore(searchStore, (s) => s.timedOut)
      const truncated = useStore(searchStore, (s) => s.truncated)
      // Results are replaced (never mutated) on each scan; sliceId keeps
      // treeRatio drags from re-rendering the hit list.
      useStore(searchStore, (s) => sliceId(s.results))
      const results = searchStore.get().results
      const root = useStore(uiStore, (s) => s.root)
      const trimmed = query.trim()
      // An empty box means "show me the tree again": no overlay at all.
      if (!trimmed) return null
      if (mode === 'name') {
        // Filename hits are files, not lines: render a file list, no line numbers.
        // Dedupe by path so an older host that answers with content rows still
        // renders one row per file.
        const seen = new Set()
        const files = results.filter((hit) => {
          if (seen.has(hit.path)) return false
          seen.add(hit.path)
          return true
        })
        return h(
          'div',
          { className: 'dide-results-inner' },
          h(
            'div',
            { className: 'dide-search-meta' },
            (scanning
              ? t('search.placeholderName')
              : t('search.metaFiles', { files: files.length, scanned })) +
              (timedOut ? ' · ' + t('search.timedOut') : '') +
              (truncated ? ' · ' + t('search.truncated') : ''),
          ),
          h(
            'div',
            { className: 'dide-results-scroll' },
            files.map((hit) =>
              h(
                'div',
                { key: hit.path, className: 'dide-file-hit', title: hit.path, onClick: () => void openFile(hit.path) },
                h('span', { className: 'dide-file-dot', style: { background: fileColor(hit.path) } }),
                h('span', { className: 'dide-file-hit-name' }, nameOf(hit.path)),
                h('span', { className: 'dide-file-hit-dir' }, dirOf(hit.path, root)),
              ),
            ),
          ),
        )
      }
      // Content hits stay grouped by file with line numbers.
      const groups = new Map()
      for (const hit of results) {
        const list = groups.get(hit.path) || []
        list.push(hit)
        groups.set(hit.path, list)
      }
      const rows = []
      for (const [path, hits] of groups) {
        rows.push(
          h(
            'div',
            { key: 'g:' + path, className: 'dide-hit-group', title: path },
            h('span', { className: 'dide-hit-group-name' }, relativeTo(path, root)),
            h('span', { className: 'dide-hit-count' }, String(hits.length)),
          ),
        )
        for (const hit of hits) {
          rows.push(
            h(
              'div',
              {
                key: path + ':' + hit.line + ':' + (hit.text || '').length,
                className: 'dide-hit',
                title: path + ':' + hit.line,
                onClick: () => void openSearchHit(hit, query),
              },
              h('span', { className: 'dide-hit-line' }, ':' + hit.line),
              h('div', { className: 'dide-hit-text' }, (hit.text || '').trim().slice(0, 160)),
            ),
          )
        }
      }
      return h(
        'div',
        { className: 'dide-results-inner' },
        h(
          'div',
          { className: 'dide-search-meta' },
          scanning
            ? t('search.contentLabel')
            : t('search.metaHits', { hits: results.length, groups: groups.size, scanned }) +
              (timedOut ? ' · ' + t('search.timedOut') : '') +
              (truncated ? ' · ' + t('search.truncated') : ''),
        ),
        h('div', { className: 'dide-results-scroll' }, rows),
      )
    }

    // Kept outside FilePane so typing a query or toggling a filter re-renders
    // only this small control strip, not the tree header/layout around it.
    function SearchControls() {
      const query = useStore(searchStore, (s) => s.query)
      const mode = useStore(searchStore, (s) => s.mode)
      const caseSensitive = useStore(searchStore, (s) => s.caseSensitive)
      const regex = useStore(searchStore, (s) => s.regex)
      return h(
        'div',
        { className: 'dide-search-bottom' },
        h(
          'div',
          { className: 'dide-search-filters' },
          h(
            'button',
            {
              type: 'button',
              className: 'dide-chip-toggle' + (mode === 'name' ? ' is-on' : ''),
              title: t('search.nameOnly'),
              onClick: () => setSearchOption({ mode: mode === 'name' ? 'content' : 'name' }),
            },
            t('search.nameLabel'),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-chip-toggle' + (caseSensitive ? ' is-on' : ''),
              title: t('search.case'),
              onClick: () => setSearchOption({ caseSensitive: !caseSensitive }),
            },
            'Aa',
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-chip-toggle' + (regex ? ' is-on' : ''),
              title: t('search.regex'),
              onClick: () => setSearchOption({ regex: !regex }),
            },
            '.*',
          ),
        ),
        h(
          'div',
          { className: 'dide-search-box' },
          h(Icon, { name: 'search' }),
          h('input', {
            className: 'dide-search-input',
            placeholder: mode === 'name' ? t('search.placeholderName') : t('search.placeholderContent'),
            value: query,
            onChange: (event) => void runSearch(event.target.value),
          }),
        ),
      )
    }
    const MemoSearchControls = React.memo(SearchControls)
    const MemoSearchResults = React.memo(SearchResults)

    // The expanded tree is flattened into fixed-height rows and only the visible
    // window is mounted. Row identity is the path, so expanding/loading a folder
    // leaves existing rows untouched while unseen descendants cost no React nodes.
    function TreeRows({ root, scrollRef }) {
      const tree = useStore(treeStore)
      const rootEntries = root ? tree.entries[root] : null
      const flat = React.useMemo(
        () => flattenTreeEntries(root, tree.entries, tree.expanded),
        [root, tree.entries, tree.expanded],
      )
      const [win, setWin] = React.useState({ start: 0, end: 64 })
      React.useEffect(() => {
        const node = scrollRef && scrollRef.current
        const next = treeWindowFor(node ? node.scrollTop : 0, node ? node.clientHeight : 600, flat.length)
        setWin((current) => (current.start === next.start && current.end === next.end ? current : next))
      }, [flat.length, root, scrollRef])
      React.useEffect(() => {
        const node = scrollRef && scrollRef.current
        if (!node) return undefined
        let frame = 0
        const measure = () => {
          frame = 0
          const next = treeWindowFor(node.scrollTop, node.clientHeight || 600, flat.length)
          setWin((current) => (current.start === next.start && current.end === next.end ? current : next))
        }
        const onScroll = () => {
          if (!frame) frame = window.requestAnimationFrame(measure)
        }
        node.addEventListener('scroll', onScroll, { passive: true })
        let observer = null
        if (typeof window.ResizeObserver === 'function') {
          observer = new window.ResizeObserver(onScroll)
          observer.observe(node)
        }
        return () => {
          node.removeEventListener('scroll', onScroll)
          if (observer) observer.disconnect()
          if (frame) window.cancelAnimationFrame(frame)
        }
      }, [flat.length, root, scrollRef])
      if (!rootEntries) {
        return h('div', { className: 'dide-empty' }, root ? t('tree.loading') : t('tree.openSessionFirst'))
      }
      const start = Math.min(win.start, flat.length)
      const end = Math.min(flat.length, Math.max(start, win.end))
      const rows = []
      for (let index = start; index < end; index += 1) {
        const item = flat[index]
        rows.push(
          h(TreeRow, {
            key: item.entry.path,
            entry: item.entry,
            depth: item.depth,
            expanded: item.expanded,
            loading: Boolean(tree.loading[item.entry.path]),
          }),
        )
      }
      return h(
        'div',
        {
          className: 'dide-tree-list',
          style: {
            paddingTop: start * TREE_ROW_H + 'px',
            paddingBottom: Math.max(0, flat.length - end) * TREE_ROW_H + 'px',
          },
        },
        rows,
      )
    }
    const MemoTreeRows = React.memo(TreeRows)

    function FilePane() {
      const root = useStore(uiStore, (s) => s.root)
      const treeHidden = useStore(treeStore, (s) => s.hidden)
      const treeEntries = useStore(treeStore, (s) => s.entries)
      const treeExpanded = useStore(treeStore, (s) => s.expanded)
      const treeVersion =
        (treeEntries ? sliceId(treeEntries) : 0) + ':' + (treeExpanded ? sliceId(treeExpanded) : 0)
      const showing = useStore(searchStore, (s) => Boolean(s.query.trim()))
      const treeRatio = useStore(searchStore, (s) => s.treeRatio)
      const treeRef = React.useRef(null)
      const bodyRef = React.useRef(null)
      return h(
        'div',
        { className: 'dide-files' },
        h(
          'div',
          { className: 'dide-files-head' },
          h('span', { className: 'dide-files-title', title: root || '' }, root ? nameOf(root) || root : t('common.untitledRoot')),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-icon-btn',
              title: t('tree.newEntryHint'),
              onClick: (event) => {
                const dir = root
                if (!dir) return
                const box = event.currentTarget.getBoundingClientRect()
                openMenu(Math.round(box.left), Math.round(box.bottom + 4), [
                  { label: t('menu.newFile'), run: () => void createEntry(dir, 'file') },
                  { label: t('menu.newFolder'), run: () => void createEntry(dir, 'dir') },
                ])
              },
            },
            h(Icon, { name: 'plus' }),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-icon-btn' + (treeHidden ? ' dide-icon-btn-on' : ''),
              title: treeHidden ? t('tree.hideHidden') : t('tree.showHidden'),
              onClick: () => {
                treeStore.set((s) => ({ hidden: !s.hidden, entries: {} }))
                void refreshTree()
              },
            },
            h(Icon, { name: 'eye' }),
          ),
          h(
            'button',
            { type: 'button', className: 'dide-icon-btn', title: t('tree.refresh'), onClick: () => void refreshTree() },
            h(Icon, { name: 'refresh' }),
          ),
        ),
        h(
          'div',
          { className: 'dide-files-body', ref: bodyRef },
          h(
            'div',
            {
              className: 'dide-tree-wrap',
              style: showing ? { flex: treeRatio + ' 1 0' } : undefined,
            },
            h(
              'div',
              { className: 'dide-tree', ref: treeRef, role: 'tree', 'aria-label': root ? nameOf(root) || root : undefined },
              h(MemoTreeRows, { root, scrollRef: treeRef }),
            ),
            // Same overlay scrollbar as the editor: one component, one palette.
            h(VScroll, { targetRef: treeRef, flag: root || '', version: treeVersion }),
          ),
          showing
            ? h('div', {
                className: 'dide-splitter',
                title: t('tree.splitHint'),
                onPointerDown: (event) => startTreeSplit(event, bodyRef.current),
              })
            : null,
          showing
            ? h(
                'div',
                { className: 'dide-results-pane', style: { flex: 1 - treeRatio + ' 1 0' } },
                h(MemoSearchResults),
              )
            : null,
        ),
        // Search lives at the bottom edge of the column: the tree keeps the full
        // height, and clearing the box simply uncovers it again.
        h(MemoSearchControls),
      )
    }

    // Line index of an absolute offset, by binary search over the line starts.

    function lineIndexAt(starts, at) {
      let low = 0
      let high = starts.length - 1
      while (low < high) {
        const mid = (low + high + 1) >> 1
        if (starts[mid] <= at) low = mid
        else high = mid - 1
      }
      return Math.max(0, low)
    }

    // Tokenisation now lives in 06b-language. These two helpers remain the
    // rendering boundary: `prepared` is the already-tokenised slice for this
    // line from the whole-document model, so block comments / template strings
    // keep their state across lines. Without it (find-hit slices, oversized
    // files) the language layer falls back to a line-local pass.
    function highlightParts(line, lang, prepared) {
      return highlightPartsFor(line, lang, prepared)
    }

    function highlightLine(line, lang, prepared) {
      // Defensive: a render that hands over an undefined line used to throw inside
      // charAt and take the whole IDE overlay down with it.
      if (typeof line !== 'string') return []
      return highlightParts(line, lang, prepared).map((part, index) =>
        typeof part === 'string'
          ? part
          : h('span', { key: 'k' + index, className: 'dide-tk-' + part.cls }, part.text),
      )
    }

    // scrollHeight/clientHeight force a layout flush. The box only changes when the
    // document, the pane size or the viewport changes, so those events invalidate
    // the entry explicitly; frame loops then read the cached numbers instead of
    // flushing layout on a timer.
    const scrollBoxCache = new WeakMap()

    function scrollBox(node) {
      const cached = scrollBoxCache.get(node)
      if (cached) return cached
      const next = { scrollHeight: node.scrollHeight, clientHeight: node.clientHeight }
      scrollBoxCache.set(node, next)
      return next
    }

    // Thin scrollbar used by the file tree pane (the editor uses the scroller's
    // own native scrollbar - see the .dide-read / .dide-textarea scrollbar
    // rules - so nothing can drift out of phase with the scroll offset).
    // Geometry is measured once and refreshed on scroll / ResizeObserver ticks;
    // position comes from the target's own scroll event inside one rAF.
    function VScroll(props) {
      const target = props.targetRef
      const barRef = React.useRef(null)
      const thumbRef = React.useRef(null)
      const dragging = React.useRef(false)
      const dragBoxRef = React.useRef(null)
      const scheduleRef = React.useRef(null)

      React.useEffect(() => {
        const node = target.current
        const bar = barRef.current
        const thumb = thumbRef.current
        if (!node || !bar || !thumb) return undefined
        let frame = 0
        let hide = 0
        let reveal = false
        let live = false
        let shownOpacity = ''
        let lastHeight = -1
        let lastTop = -1
        scrollBoxCache.delete(node)
        const paint = () => {
          frame = 0
          const show = reveal
          reveal = false
          // Cached: reading these forces a layout flush, and the scroll path has just
          // written scrollTop on two layers.
          const box = scrollBox(node)
          const max = box.scrollHeight - box.clientHeight
          if (max < 8) {
            window.clearTimeout(hide)
            hide = 0
            if (live) {
              bar.classList.remove('is-live')
              live = false
            }
            if (shownOpacity !== '0') {
              thumb.style.opacity = '0'
              shownOpacity = '0'
            }
            return
          }
          if (shownOpacity !== '1') {
            thumb.style.opacity = '1'
            shownOpacity = '1'
          }
          const height = Math.max(28, (box.clientHeight / Math.max(1, box.scrollHeight)) * box.clientHeight)
          const top = (node.scrollTop / max) * Math.max(0, box.clientHeight - height)
          if (height !== lastHeight) {
            thumb.style.height = height + 'px'
            lastHeight = height
          }
          if (top !== lastTop) {
            thumb.style.transform = 'translateY(' + top + 'px)'
            lastTop = top
          }
          if (show) {
            if (!live) {
              bar.classList.add('is-live')
              live = true
            }
            window.clearTimeout(hide)
            hide = window.setTimeout(() => {
              live = false
              bar.classList.remove('is-live')
            }, 2600)
          }
        }
        const schedule = (show) => {
          if (show) reveal = true
          if (!frame) frame = window.requestAnimationFrame(paint)
        }
        scheduleRef.current = schedule
        const onScroll = () => schedule(true)
        node.addEventListener('scroll', onScroll, { passive: true })
        // The old 600ms idle tick forced a layout read twice a second even when
        // nothing moved. Only real size changes invalidate the cached box now.
        let observer = null
        if (typeof window.ResizeObserver === 'function') {
          observer = new window.ResizeObserver(() => {
            scrollBoxCache.delete(node)
            schedule(false)
          })
          observer.observe(node)
        }
        // Measure once without revealing: the bar only shows up while scrolling.
        schedule(false)
        return () => {
          node.removeEventListener('scroll', onScroll)
          if (observer) observer.disconnect()
          if (frame) window.cancelAnimationFrame(frame)
          window.clearTimeout(hide)
          scrollBoxCache.delete(node)
          if (scheduleRef.current === schedule) scheduleRef.current = null
        }
      }, [target, props.flag])

      // Editing or switching tabs changes scrollHeight; drop the cached box and
      // refresh the thumb geometry on the next frame (no idle poll, no forced
      // layout inside React's commit). Keeps the thumb length honest while typing.
      React.useEffect(() => {
        if (target.current) scrollBoxCache.delete(target.current)
        if (scheduleRef.current) scheduleRef.current(false)
      }, [target, props.version])

      // Geometry is measured once on pointerdown; pointermove only needs the cached
      // numbers, not a layout read per event.
      const measureBar = () => {
        const node = target.current
        const bar = barRef.current
        const thumb = thumbRef.current
        if (!node || !bar || !thumb) return null
        const rect = bar.getBoundingClientRect()
        const thumbHeight = thumb.offsetHeight
        return {
          top: rect.top,
          thumbHeight: thumbHeight,
          span: Math.max(1, rect.height - thumbHeight),
          scrollable: node.scrollHeight - node.clientHeight,
        }
      }

      const seek = (clientY, geometry) => {
        const node = target.current
        const box = geometry || measureBar()
        if (!node || !box) return
        const ratio = Math.min(1, Math.max(0, (clientY - box.top - box.thumbHeight / 2) / box.span))
        node.scrollTop = ratio * box.scrollable
      }

      return h(
        'div',
        {
          className: 'dide-vscroll',
          ref: barRef,
          onPointerDown: (event) => {
            event.preventDefault()
            dragging.current = true
            const box = measureBar()
            dragBoxRef.current = box
            seek(event.clientY, box)
            try {
              event.currentTarget.setPointerCapture(event.pointerId)
            } catch {
              /* capture is a nicety */
            }
          },
          onPointerMove: (event) => {
            if (!dragging.current) return
            seek(event.clientY, dragBoxRef.current || undefined)
          },
          onPointerUp: () => {
            dragging.current = false
            dragBoxRef.current = null
          },
          onPointerCancel: () => {
            dragging.current = false
            dragBoxRef.current = null
          },
        },
        h('div', { className: 'dide-vscroll-thumb', ref: thumbRef }),
      )
    }

    // Editor rows are rendered through a moving window (visible rows plus an
    // overscan) with equal-height spacers keeping the scroll range identical to
    // the textarea. This is what makes a 7k+ line highlighted file cheap to
    // scroll: the DOM holds ~hundreds of rows instead of tens of thousands.
    const EDITOR_LINE_H = 20
    // The editing surface keeps a wider band than the old 32-row window and
    // only recentres once the visible rows approach its edge. A DOM change now
    // happens about once per 40 scrolled rows instead of on every wheel event,
    // which is what made the transform layer re-raster every frame.
    const EDITOR_WINDOW_OVERSCAN = 64
    const EDITOR_WINDOW_HYST = 24
    const EDITOR_WINDOW_INITIAL = 160
    // Rows built ahead in the direction of travel. The forward band is larger
    // than the trailing one because continuous wheel/trackpad scrolling only
    // consumes rows ahead; keeping the builder running in tiny slices during a
    // gesture prevents an unpredicted row burst every time the window advances.
    const EDITOR_PREFETCH_AHEAD = 320
    const EDITOR_PREFETCH_BACK = 96
    const EDITOR_CACHE_MARGIN = 384
    const EDITOR_SCROLL_QUIET_MS = 140

    // >>> testable:window-slide
    // A virtual viewport holds only [first,last) rows — no spacer nodes and no
    // scrollable huge layer. Scroll position is applied as a compositor-friendly
    // translate on the row container, like CodeMirror/Monaco viewport rendering.
    // Sliding replaces only rows entering/leaving; directional scrolling keeps
    // both endpoints monotonic. Discontiguous jumps return false for a rebuild.
    function slideLayerWindow(container, oldFirst, oldLast, newFirst, newLast, total, nodeAt, doc) {
      if (oldLast <= oldFirst || newLast <= newFirst) return false
      if (newFirst >= oldLast || newLast <= oldFirst) return false
      if (newFirst < 0 || newLast > total || oldFirst < 0 || oldLast > total) return false
      const down = newFirst >= oldFirst && newLast >= oldLast
      const up = newFirst <= oldFirst && newLast <= oldLast
      if (!down && !up) return false
      if (container.childNodes.length !== oldLast - oldFirst) return false
      if (down) {
        const drop = newFirst - oldFirst
        for (let n = 0; n < drop; n += 1) {
          container.removeChild(container.firstChild)
        }
        const added = newLast - oldLast
        if (added > 0) {
          const fragment = doc.createDocumentFragment()
          for (let index = oldLast; index < newLast; index += 1) fragment.appendChild(nodeAt(index))
          container.appendChild(fragment)
        }
        return true
      }
      const drop = oldLast - newLast
      if (drop > 0) {
        for (let n = 0; n < drop; n += 1) {
          container.removeChild(container.lastChild)
        }
      }
      const added = oldFirst - newFirst
      if (added > 0) {
        const fragment = doc.createDocumentFragment()
        for (let index = newFirst; index < oldFirst; index += 1) fragment.appendChild(nodeAt(index))
        container.insertBefore(fragment, container.firstChild)
      }
      return true
    }
    // <<< testable:window-slide

    // >>> testable:reader-window
    // Reading surface geometry. All rows above/below the mounted band are
    // expressed through the content's top/bottom padding, so the scroller is
    // one native scroll container (CodeMirror-style) instead of a transparent
    // textarea synced with a second transform layer from a scroll handler.
    // The band only recentres when the visible range gets within HYST rows of
    // an edge; ordinary wheel steps therefore do no DOM work at all.
    const READER_ROW_H = 20
    const READER_OVERSCAN = 64
    const READER_HYST = 24

    function readerWindowFor(scrollTop, viewportHeight, total, current) {
      const count = Math.max(1, Number(total) || 1)
      const top = Math.max(0, Number(scrollTop) || 0)
      const height = Math.max(0, Number(viewportHeight) || 0)
      const visibleFirst = Math.max(0, Math.min(count - 1, Math.floor((top - 8) / READER_ROW_H)))
      const visibleLast = Math.min(
        count,
        Math.max(visibleFirst + 1, Math.ceil((top + height - 8) / READER_ROW_H)),
      )
      // A document edge already provides infinite slack: with the band
      // anchored at row 0 there is nothing above to add, and likewise at the
      // last row. Without this, every wheel step near the top or bottom would
      // fail the margin test and rebuild the band on each frame.
      const stable =
        current &&
        current.last > current.first &&
        (current.first === 0 || visibleFirst >= current.first + READER_HYST) &&
        (current.last === count || visibleLast <= current.last - READER_HYST)
      if (stable) {
        return {
          first: current.first,
          last: current.last,
          visibleFirst,
          visibleLast,
          needsUpdate: false,
        }
      }
      const first = Math.max(0, visibleFirst - READER_OVERSCAN)
      const last = Math.min(count, visibleLast + READER_OVERSCAN)
      return {
        first,
        last,
        visibleFirst,
        visibleLast,
        needsUpdate: !current || current.first !== first || current.last !== last,
      }
    }
    // <<< testable:reader-window

    // >>> testable:reader-select
    // Select [start,end) character offsets inside one reader row using a DOM
    // Range. Row markup is token spans, so walk text nodes to translate column
    // offsets into (node, offset) pairs; the browser paints the highlight.
    function selectReaderText(rowEl, start, end) {
      try {
        if (!rowEl || !(end > start)) return false
        const walker = document.createTreeWalker(rowEl, NodeFilter.SHOW_TEXT)
        let pos = 0
        let startNode = null
        let startOffset = 0
        let endNode = null
        let endOffset = 0
        let node
        while ((node = walker.nextNode())) {
          const len = node.nodeValue ? node.nodeValue.length : 0
          if (!startNode && start <= pos + len) {
            startNode = node
            startOffset = Math.max(0, start - pos)
          }
          if (startNode && end <= pos + len) {
            endNode = node
            endOffset = Math.max(0, end - pos)
            break
          }
          pos += len
        }
        if (!startNode || !endNode) return false
        const range = document.createRange()
        range.setStart(startNode, Math.min(startOffset, startNode.nodeValue.length))
        range.setEnd(endNode, Math.min(endOffset, endNode.nodeValue.length))
        if (range.collapsed) return false
        const selection = window.getSelection()
        if (!selection) return false
        selection.removeAllRanges()
        selection.addRange(range)
        return true
      } catch {
        return false
      }
    }
    // <<< testable:reader-select

    function EditorPane() {
      const state = useStore(editorStore)
      // No uiStore subscription here on purpose: messages and the busy flag change
      // on every save/open, and re-rendering the whole editor for a status line was
      // pure waste.
      const find = useStore(findStore)
      const goto = useStore(gotoStore)
      const reveal = useStore(revealStore)
      const editRequest = useStore(editRequestStore)
      const tab = state.tabs.find((item) => item.path === state.active) || null
      // Reading is the default surface: it is one native scroller with only
      // the visible rows mounted, so the compositor keeps scrolling while the
      // main thread is busy (chat streaming, minimap, typing elsewhere).
      // Clicking the text switches this tab to the textarea editing surface.
      const [editPath, setEditPath] = React.useState(null)
      // Short-lived line band shown where a go-to-definition / reveal landed.
      const [flash, setFlash] = React.useState(null)
      const [, bumpLanguageModel] = React.useReducer((x) => x + 1, 0)
      const pendingCaretRef = React.useRef(null)
      const pendingInputRef = React.useRef(null)
      const suppressFocusRef = React.useRef(false)
      const readerClickSeqRef = React.useRef(0)
      const readerPressRef = React.useRef(null)
      const textareaRef = React.useRef(null)
      const readerRef = React.useRef(null)
      const readerContentRef = React.useRef(null)
      const previewRef = React.useRef(null)
      const markdownRef = React.useRef(null)
      const gutterRef = React.useRef(null)
      const highlightRef = React.useRef(null)
      const minimapRef = React.useRef(null)
      const minimapHoverRef = React.useRef(false)
      const minimapDragRef = React.useRef(false)
      const minimapLayerRef = React.useRef(null)
      const minimapMetricsRef = React.useRef(null)
      const minimapSizeRef = React.useRef(null)
      const minimapPaintedRef = React.useRef({ canvas: null, key: '' })
      const minimapBoxRef = React.useRef(false)
      const tabsRef = React.useRef(null)
      const layerScrollRef = React.useRef({ node: null, path: '', doc: null, top: -1, left: -1 })
      const hlMoveRef = React.useRef(null)
      const paintLayersRef = React.useRef(null)
      const prefetchRef = React.useRef({ epoch: 0, idle: 0, timeout: 0, active: false })
      const scrollPulseRef = React.useRef(0)
      const scrollTopRef = React.useRef(-1)
      const scrollDirRef = React.useRef(1)
      // Imperative window state for the two paint layers. Keeping this out of
      // React state lets a scroll/jump event replace the visible rows in the same
      // frame, with no blank band waiting for a commit.
      const layerWindowRef = React.useRef({
        key: '', first: 0, last: 0, top: -1, left: -1, count: -1, doc: null, matchRows: undefined, model: null,
      })
      const lineNodeCache = React.useRef(null)
      if (!lineNodeCache.current) lineNodeCache.current = { key: '', nodes: [] }
      const gutterNodeCache = React.useRef(null)
      if (!gutterNodeCache.current) gutterNodeCache.current = { key: '', nodes: [] }
      // Native reading surface state. Kept out of React state so scrolling only
      // touches the scroller's own padding/rows and the gutter transform.
      const readerStateRef = React.useRef({
        node: null, path: '', doc: null, model: null, plain: null,
        first: 0, last: 0, top: -1, left: -1,
        gutterTop: NaN, gutterFirst: -1, pending: false, raf: 0,
      })
      const readerGutterCacheRef = React.useRef(new Map())
      const readerPaintRef = React.useRef(null)
      const appliedEditRequestRef = React.useRef(0)
      // Whole-document tokenisation is deferred until after the first paint and
      // only runs when the main thread is idle (and not during a scroll
      // gesture). Row rendering falls back to the line-local tokenizer meanwhile.
      const modelCacheRef = React.useRef(new WeakMap())
      // Exactly one scroll surface is mounted at a time: the reader in reading
      // mode, the visible textarea in editing mode. The gutter-only helpers and
      // the minimap need whichever one is live.
      const activeScrollNode = () => readerRef.current || textareaRef.current
      const leaveEditing = () => {
        const path = tab ? tab.path : ''
        if (!editPath || editPath !== path) return
        setEditPath((current) => (current === path ? null : current))
      }

      // Opening or switching to another tab always lands on the reading
      // surface; the per-tab edit session does not leak across tabs.
      React.useEffect(() => {
        if (editPath !== null && editPath !== state.active) setEditPath(null)
        setFlash(null)
      }, [state.active, editPath])

      // Minimap: each line becomes one thin bar on a canvas (scaled text at 3px
      // turned into mush), plus a viewport box. Click or drag scrolls the file.
      //
      // Its geometry is measured here, not in the draw path: reading clientWidth /
      // clientHeight right after the scroll handler wrote scrollTop on two layers
      // forces a layout flush in the middle of every scroll frame.
      const measureMinimap = (attempt) => {
        const canvas = minimapRef.current
        const strip = canvas && canvas.parentElement
        if (!canvas || !strip) return null
        const wrap = canvas.closest ? canvas.closest('.dide-edit-wrap') : strip.parentElement
        const paneHeight = Math.round(wrap ? wrap.clientHeight : 0)
        if (paneHeight < 120) {
          // Measuring during a transient zero-height layout (right after a mode
          // switch) pinned the strip at its 24px minimum and left the minimap a
          // sliver. Wait for a real height instead.
          const tries = attempt || 0
          if (tries < 6) {
            window.setTimeout(() => {
              measureMinimap(tries + 1)
              const node = activeScrollNode()
              if (node) drawMinimap(node)
            }, 120)
          }
          return null
        }
        const want = Math.max(24, Math.min(paneHeight, Math.max(1, lines.length) * 2))
        if (Math.abs(strip.clientHeight - want) > 1) strip.style.height = want + 'px'
        const size = {
          width: Math.max(1, Math.round(canvas.clientWidth)),
          height: Math.max(1, Math.round(canvas.clientHeight)),
        }
        minimapSizeRef.current = size
        return size
      }

      const drawMinimap = (node) => {
        const canvas = minimapRef.current
        if (!canvas || !tab || tab.mode !== 'edit') return
        const size = minimapSizeRef.current || measureMinimap()
        if (!size) return
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        const dpr = window.devicePixelRatio || 1
        // The component already holds the split lines; splitting the whole file
        // again on every scroll frame was the reason big files scrolled badly.
        const all = lines
        const ROW = 2
        const width = size.width
        const height = size.height
        if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
          canvas.width = Math.round(width * dpr)
          canvas.height = Math.round(height * dpr)
        }
        const dark = currentTheme !== 'light'
        const limit = Math.min(all.length, 8000)
        // Walking 8000 lines per scroll frame just to find the longest one showed up
        // in profiles; the answer only changes when the text does.
        const textKey = String(tab.path || '') + '|' + docId(doc)
        if (!minimapMetricsRef.current || minimapMetricsRef.current.key !== textKey) {
          let longest = 1
          for (let index = 0; index < limit; index += 1) {
            if (all[index].length > longest) longest = all[index].length
          }
          minimapMetricsRef.current = { key: textKey, longest: longest }
        }
        const longest = minimapMetricsRef.current.longest
        // Real size, not stretched: 2px per line means a 30-line file fills 60px
        // of the strip instead of being smeared over 900. Long lines are scaled
        // horizontally so a 2000-char line still fits inside the 56px width.
        const drawn = Math.min(height, Math.max(1, all.length) * ROW)
        const sx = Math.min(1, (width - 4) / Math.max(1, Math.min(longest, 400) * 1.2))
        // Rows below the strip's own height are clipped by the canvas, so only paint
        // the ones that can be seen. `longest` above still scans the full 8000-line
        // window, keeping the horizontal scale identical.
        const paintLimit = minimapPaintRows(all.length, height, ROW)
        // Re-typesetting thousands of 2px runs on every scroll frame is what made
        // dragging stutter. The glyph layer is built once per (size, file, theme)
        // and only blitted afterwards.
        // DPR belongs in the key: moving the window to a monitor with a different
        // scale resets the visible canvas backing store; without it the old
        // painted-key check returns early and leaves the strip blank.
        const key =
          width + 'x' + height + '@' + dpr + '|' + String(tab.path || '') + '|' + docId(doc) + '|' + dark + '|' + sx.toFixed(2)
        let layer = minimapLayerRef.current
        if (!layer || layer.key !== key) {
          const off = document.createElement('canvas')
          off.width = Math.round(width * dpr)
          off.height = Math.round(height * dpr)
          const octx = off.getContext('2d')
          if (!octx) return
          octx.setTransform(dpr * sx, 0, 0, dpr, 0, 0)
          octx.textBaseline = 'top'
          octx.font = '2px ' + MINIMAP_FONT
          octx.globalAlpha = 0.62
          for (let index = 0; index < paintLimit; index += 1) {
            const line = all[index]
            if (!line || !line.trim()) continue
            octx.fillStyle = miniInk(line, dark)
            octx.fillText(line.slice(0, 400), 2 / sx, index * ROW)
          }
          layer = { key: key, canvas: off }
          minimapLayerRef.current = layer
        }
        const showBox = minimapHoverRef.current || minimapDragRef.current
        // While scrolling with the pointer elsewhere the glyph layer does not change
        // at all - the only moving part is the viewport box, which is drawn on hover.
        // The skip only holds for the same canvas element: leaving and re-entering the
        // editor mounts a fresh, blank canvas with an unchanged key, and skipping then
        // left the strip empty until the pointer moved over it.
        const boxWasShown = minimapBoxRef.current
        const painted = minimapPaintedRef.current
        if (!showBox && !boxWasShown && painted.canvas === canvas && painted.key === key) return
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.globalAlpha = minimapHoverRef.current ? 1 : 0.78
        ctx.drawImage(layer.canvas, 0, 0)
        ctx.globalAlpha = 1
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        minimapPaintedRef.current = { canvas: canvas, key: key }
        minimapBoxRef.current = showBox

        // The viewport box is a hover affordance: hidden by default, shown only
        // while the pointer is on the strip or a drag is in progress.
        if (!showBox) return

        const box = scrollBox(node)
        const scrollable = Math.max(1, box.scrollHeight - box.clientHeight)
        const visibleRatio = Math.min(1, box.clientHeight / Math.max(1, box.scrollHeight))
        const boxHeight = Math.max(12, drawn * visibleRatio)
        const boxTop = (Math.min(scrollable, Math.max(0, node.scrollTop)) / scrollable) * Math.max(0, drawn - boxHeight)
        // Same two colours as the scrollbar thumb, read from the rail tokens, so
        // the viewport box and the thumb are visibly the same material.
        const ink = railInk(dark)
        ctx.fillStyle = ink.fill
        ctx.fillRect(0, boxTop, width, boxHeight)
        ctx.strokeStyle = ink.edge
        ctx.lineWidth = 1
        ctx.strokeRect(0.5, boxTop + 0.5, width - 1, Math.max(1, boxHeight - 1))
      }

      let minimapFrame = 0
      const syncMinimap = (node, force) => {
        if (!node) return
        // The glyph layer is static while scrolling; only the hover/drag
        // viewport box moves. Without those gestures there is nothing to draw,
        // so scrolling avoids scheduling a canvas callback every frame.
        if (!force && !minimapHoverRef.current && !minimapDragRef.current) return
        if (minimapFrame) return
        minimapFrame = window.requestAnimationFrame(() => {
          minimapFrame = 0
          drawMinimap(node)
        })
      }

      const jumpMinimap = (event) => {
        const canvas = minimapRef.current
        const node = activeScrollNode()
        if (!canvas || !node) return
        const box = canvas.getBoundingClientRect()
        const drawn = Math.min(canvas.clientHeight, Math.max(1, lines.length) * 2)
        const visible = Math.min(1, node.clientHeight / Math.max(1, node.scrollHeight))
        const boxHeight = Math.max(12, drawn * visible)
        const track = Math.max(1, canvas.clientHeight - boxHeight)
        const ratio = Math.min(1, Math.max(0, (event.clientY - box.top - boxHeight / 2) / track))
        const scrollable = Math.max(0, node.scrollHeight - node.clientHeight)
        node.scrollTop = Math.max(0, Math.min(scrollable, ratio * scrollable))
        // The layers follow the textarea's own scroll event; nothing to sync here.
        syncMinimap(node)
      }

      // Opening a tab or coming back from preview must show the strip at once: the
      // 280 ms debounce below exists for typing, not for mounting.
      React.useEffect(() => {
        if (!tab || tab.mode !== 'edit') return undefined
        minimapSizeRef.current = null
        const draw = () => {
          measureMinimap()
          const node = activeScrollNode()
          if (node) drawMinimap(node)
        }
        // One pass on the next frame, one after the layout settles: the strip's height
        // is set from a measurement, and the very first pass can still see a
        // zero-height box.
        const frame = window.requestAnimationFrame(draw)
        const late = window.setTimeout(draw, 120)
        return () => {
          window.cancelAnimationFrame(frame)
          window.clearTimeout(late)
        }
      }, [tab ? tab.path : '', tab ? tab.mode : ''])

      // Redrawing on every keystroke meant re-typesetting up to 8000 glyph runs
      // per character. Wait for the typing to pause instead.
      React.useEffect(() => {
        if (!tab || tab.mode !== 'edit') return undefined
        const handle = window.setTimeout(() => {
          measureMinimap()
          const node = activeScrollNode()
          if (node) drawMinimap(node)
        }, 280)
        return () => window.clearTimeout(handle)
      }, [tab ? tab.text : ''])

      // The canvas is sized from its CSS box; after a window resize it keeps the old
      // pixel size until the next scroll, so the map looks stretched.
      React.useEffect(() => {
        if (!tab || tab.mode !== 'edit') return undefined
        const onResize = () => {
          minimapSizeRef.current = null
          const node = activeScrollNode()
          if (node) {
            // The viewport box may be drawn before ResizeObserver fires; drop the
            // stale box here too so the hover box uses the new pane height.
            scrollBoxCache.delete(node)
            syncMinimap(node, true)
          }
        }
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
      }, [tab ? tab.path : '', tab ? tab.mode : ''])

      // Wheel over a crowded tab strip scrolls it sideways instead of doing
      // nothing (the strip has no vertical overflow to consume the delta).
      React.useEffect(() => {
        const strip = tabsRef.current
        if (!strip) return undefined
        // Fade the right edge only while the strip actually overflows.
        const sync = () => strip.classList.toggle('is-overflow', strip.scrollWidth > strip.clientWidth + 2)
        sync()
        let observer = null
        if (typeof window.ResizeObserver === 'function') {
          observer = new window.ResizeObserver(sync)
          observer.observe(strip)
        }
        window.addEventListener('resize', sync)
        return () => {
          if (observer) observer.disconnect()
          window.removeEventListener('resize', sync)
        }
      }, [state.tabs.length])

      React.useEffect(() => {
        const strip = tabsRef.current
        if (!strip) return undefined
        const onWheel = (event) => {
          if (!event.deltaY && !event.deltaX) return
          const before = strip.scrollLeft
          strip.scrollLeft = before + (event.deltaY || event.deltaX)
          if (strip.scrollLeft !== before) event.preventDefault()
        }
        strip.addEventListener('wheel', onWheel, { passive: false })
        return () => strip.removeEventListener('wheel', onWheel)
      }, [state.tabs.length])

      // A tab opened from the tree can land outside the strip's viewport. Scroll it
      // in by hand: scrollIntoView would also move the panes' own scrollers.
      React.useEffect(() => {
        const strip = tabsRef.current
        if (!strip || !state.active) return
        const node = strip.querySelector('[data-path=' + JSON.stringify(state.active) + ']')
        if (!node) return
        const view = strip.getBoundingClientRect()
        const box = node.getBoundingClientRect()
        if (box.left < view.left) strip.scrollLeft -= view.left - box.left + 8
        else if (box.right > view.right) strip.scrollLeft += box.right - view.right + 8
      }, [state.active, state.tabs.length])

      // Everything derived from the file text is computed once per text change, and
      // cached per file: switching back to an unedited tab reuses its split. The
      // plain toggle is part of the key - without it the memo returned the old
      // document and the switch did nothing.
      const doc = React.useMemo(() => buildDocument(tab), [tab ? tab.text : '', tab ? tab.path : ''])
      const lines = doc.rows
      const plainMode = doc.plainMode
      const lineCount = doc.lineCount
      const language = languageOfPath(tab ? tab.path : '')
      // Whole-document lexical state gives correct block-comment / multi-line
      // string colours, but it costs tens of milliseconds on a medium JS file.
      // Building it during render froze opening AND every keystroke. Visible
      // rows are highlighted immediately with the line-local tokenizer; the
      // whole-document model is then built once the main thread is idle and no
      // scroll gesture is active, and the visible rows are patched in place.
      // F12 still builds the semantic model synchronously on demand.
      // Markdown and delimited-table previews do not use the language model at
      // all; do not spend an idle task tokenising them.
      const previewNeedsNoModel = Boolean(tab && tab.mode === 'preview' && (tab.kind === 'markdown' || isTableText(tab)))
      const inputActive = Boolean(tab && editPath === tab.path)
      const modelEligible = Boolean(!previewNeedsNoModel && doc.text && !plainMode && doc.text.length <= 300000)
      // Per-document WeakMap instead of a single slot: switching back to a tab
      // whose model was already built reuses it immediately (no colour flash and
      // no second idle task), while old documents stay collectable.
      const cachedModel = modelCacheRef.current.get(doc)
      const languageModel = cachedModel && cachedModel.language === language ? cachedModel.model : null
      React.useEffect(() => {
        if (!modelEligible || languageModel) return undefined
        let cancelled = false
        let idle = 0
        let timer = 0
        let delay = 0
        const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now())
        const run = () => {
          idle = 0
          timer = 0
          if (cancelled) return
          const quietFor = nowMs() - scrollPulseRef.current
          if (quietFor < EDITOR_SCROLL_QUIET_MS) {
            timer = window.setTimeout(run, Math.max(16, EDITOR_SCROLL_QUIET_MS - quietFor))
            return
          }
          // Tokenisation happens off the main thread; a synchronous fallback
          // only runs when the worker asset is unavailable.
          requestHighlightModel(doc.text, language)
            .catch(() => {
              if (cancelled) return null
              return highlightModelFor(doc.text, language)
            })
            .then((model) => {
              if (cancelled || !model) return
              modelCacheRef.current.set(doc, { language: language, model: model })
              bumpLanguageModel()
            })
            .catch(() => {
              /* keep line-local highlighting if even the fallback failed */
            })
        }
        const schedule = () => {
          if (cancelled) return
          if (typeof window.requestIdleCallback === 'function') {
            idle = window.requestIdleCallback(run, { timeout: 1400 })
          } else {
            timer = window.setTimeout(run, 60)
          }
        }
        // Wait for a typing pause first. requestIdleCallback alone fires in
        // the first short gap between keystrokes, which would rebuild the whole
        // model (tens of ms) mid-typing and bring the original hitch back.
        // Wait longer while the textarea owns focus: typing pauses of a few
        // hundred ms otherwise queue whole-file worker builds for text that is
        // already stale by the time the worker picks the job up.
        delay = window.setTimeout(schedule, inputActive ? 700 : 260)
        return () => {
          cancelled = true
          if (delay) window.clearTimeout(delay)
          if (idle && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle)
          if (timer) window.clearTimeout(timer)
        }
      }, [modelEligible, languageModel, doc, language, inputActive])
      // Surface selection. Reading is the default (native scrolling, one
      // mounted band); clicking into the text or asking for find / reveal /
      // an exact selection enters the textarea editing surface for this tab.
      const textMode = Boolean(tab && isTextTab(tab) && tab.mode === 'edit')
      const editing = textMode && editPath === (tab ? tab.path : '')
      const reading = textMode && !editing
      const winKey = (tab ? tab.path : '') + '|' + (tab ? tab.mode : '')
      // Read from event handlers that may have been created by an earlier
      // render. Hiding the textarea (display:none) resets its scrollTop and can
      // emit a late scroll event; that must never overwrite the remembered
      // reading position with 0.
      const editingRef = React.useRef(false)
      editingRef.current = editing
      const refocusEditor = () => {
        const node = editing ? textareaRef.current : readerRef.current
        if (!node || typeof node.focus !== 'function') return
        try {
          node.focus({ preventScroll: true })
        } catch {
          node.focus()
        }
      }
      // Ctrl/Cmd+Click or F12. The caret is already at the clicked offset when
      // this runs, so the same lookup serves mouse and keyboard paths. A jump
      // reuses the existing line:col reveal machinery, which also scrolls the
      // target row to the middle of the viewport and updates the caret/status.
      // Resolve a local ES/TS/Python import to a declaration in another file of
      // the workspace. It runs only after a jump was requested and the local
      // file had no declaration (or only the import binding itself). Bare
      // package names are never read; only relative/workspace modules apply.
      const resolveImportedDefinition = async (current, token, isCancelled) => {
        const langId = languageOfPath(current.path)
        if (langId !== 'js' && langId !== 'ts' && langId !== 'python') return null
        const localName = token.name || token.text
        const bindings = hlImportBindings(current.text, langId)
        let binding = bindings.get(localName)
        let namespaceProperty = false
        // `ns.member`: the clicked token is the property, while the import
        // binding belongs to the namespace identifier before the dot.
        if (!binding && token.kind === 'property') {
          const before = current.text.slice(Math.max(0, token.start - 96), token.start)
          const ns = /([A-Za-z_$][\w$]*)\s*\.\s*$/.exec(before)
          const candidate = ns ? bindings.get(ns[1]) : null
          if (candidate && candidate.imported === '*') {
            binding = candidate
            namespaceProperty = true
          }
        }
        if (!binding) return null
        const defaultImport = binding.imported === 'default'
        const wanted = binding.imported === '*' ? localName : binding.imported
        const candidates = hlImportCandidateFiles(current.path, binding.source, langId, uiStore.get().root || '', binding.imported)
        const prefer = token.cls === 'type' ? 'type' : token.kind === 'function' || token.cls === 'fn' ? 'function' : null
        for (const candidate of candidates) {
          if (isCancelled && isCancelled()) return null
          if (candidate === current.path) continue
          let data
          try {
            data = await get('file', { path: candidate })
          } catch {
            continue
          }
          if (isCancelled && isCancelled()) return null
          if (!data || data.binary || typeof data.text !== 'string') continue
          const targetLang = languageOfPath(candidate)
          let targetModel
          try {
            targetModel = await requestHighlightModel(data.text, targetLang)
          } catch {
            targetModel = highlightModelFor(data.text, targetLang)
          }
          if (isCancelled && isCancelled()) return null
          const found =
            defaultImport && (langId === 'js' || langId === 'ts')
              ? hlDefaultExportDefinition(data.text, targetModel, prefer) || hlDefaultExportDefinition(data.text, targetModel, null)
              : hlDefinitionNamed(targetModel, wanted, prefer) || hlDefinitionNamed(targetModel, wanted, null)
          if (found) return { ...found, path: candidate }
          // Clicking a namespace/import binding itself can land on the module's
          // first declaration even when its name differs from the local alias.
          if (!namespaceProperty && binding.imported === '*' && langId === 'js') {
            return { name: localName, kind: 'module', line: 1, col: 1, offset: 0, path: candidate }
          }
          // `from . import helpers` may name a module rather than a symbol.
          if (langId === 'python' && binding.imported !== '*') {
            const base = nameOf(candidate).replace(/\.[^.]+$/, '')
            if (base === wanted || base === '__init__' && binding.source.endsWith('.' + wanted)) {
              return { name: wanted, kind: 'module', line: 1, col: 1, offset: 0, path: candidate }
            }
          }
        }
        return null
      }

      // Go to definition. Called by Ctrl/Cmd+Click and F12 (edit surface by
      // default) and by a plain click on a function/variable in the reading
      // surface (`surface: 'read'`, `quiet`, `allowSelf: false`).
      //   - `surface: 'read'` keeps the native reading surface, scrolls the
      //     target line to the middle and selects the identifier there.
      //   - `quiet` suppresses the "no definition" status message so a plain
      //     click on a non-symbol falls through to normal caret editing.
      //   - `allowSelf: false` treats a click on the declaration itself as
      //     "edit here", not as a jump to the same spot.
      // Every successful jump selects the definition identifier (col..endCol)
      // and flashes its line, so the landing site is visibly highlighted.
      const jumpToDefinitionAt = async (offset, options) => {
        const opts = options || {}
        const surface = opts.surface === 'read' ? 'read' : 'edit'
        const quiet = Boolean(opts.quiet)
        const allowSelf = opts.allowSelf !== false
        const cancelled = () => Boolean(opts.isCancelled && opts.isCancelled())
        if (!tab || !isTextTab(tab)) return false
        if (cancelled()) return false
        const current = tab
        let model = languageModel
        if (!model) {
          try {
            model = await requestHighlightModel(current.text, language)
          } catch {
            model = highlightModelFor(current.text, language)
          }
          if (cancelled()) return false
          const liveNow = editorStore.get().tabs.find((item) => item.path === current.path)
          if (!liveNow || liveNow.text !== current.text || editorStore.get().active !== current.path) return false
          // The click/keystroke that built the model on demand can reuse it on
          // the following render without another idle build or a colour flash.
          modelCacheRef.current.set(doc, { language: language, model: model })
        }
        const at = Math.max(0, Math.min(Number(offset) || 0, current.text.length))
        const token = hlTokenAt(model, at)
        let target = findDefinitionAt(model, at)
        // A plain click on the declaration itself is an edit gesture, not a
        // jump to the same character.
        const sameToken =
          target &&
          target.token &&
          token &&
          (target.token === token || (target.token.start === token.start && target.token.end === token.end))
        if (!allowSelf && token && sameToken) return false
        // Imported Python names are marked as import bindings. JS/TS imported
        // names have no local definition at all. Both prefer the real module
        // declaration when one exists, then fall back to the import line.
        if (token && token.cls && token.cls !== 'kw' && (!target || target.kind === 'import')) {
          try {
            const external = await resolveImportedDefinition(current, token, cancelled)
            if (cancelled()) return false
            if (external) {
              await openFile(external.path)
              if (opts.isCancelledAfterOpen && opts.isCancelledAfterOpen()) return false
              const nameLength = Math.max(1, String(external.name || token.name || token.text || '').length)
              if (requestLineReveal(external.path, external.line, external.col, external.col + nameLength, surface)) {
                setMessage(t('msg.foundDefinition', { name: external.name, line: external.line }))
                return true
              }
            }
          } catch {
            /* an unavailable optional module target must not break local navigation */
          }
        }
        if (!target) {
          if (!quiet) {
            const name = token && token.cls && token.cls !== 'kw' ? token.name || token.text : ''
            setMessage(name ? t('msg.noDefinition', { name: name }) : t('msg.noDefinitionHere'))
          }
          return false
        }
        // An unresolved import binding (bare package, missing module): a plain
        // click should edit the import line rather than jump onto itself.
        if (!allowSelf && target.kind === 'import') return false
        const nameLength =
          target.token && Number.isFinite(target.token.end)
            ? Math.max(1, target.token.end - target.token.start)
            : Math.max(1, String(target.name || '').length)
        requestLineReveal(current.path, target.line, target.col, target.col + nameLength, surface)
        setMessage(t('msg.foundDefinition', { name: target.name, line: target.line }))
        return true
      }
      // A closed find bar leaves its query behind; without the `find.open` guard
      // every keystroke in the editor re-scanned the whole file for nothing.
      const matches = React.useMemo(
        () => (find.open && doc.text && find.query ? findMatches(doc.text, find.query, find.caseSensitive) : []),
        [doc.text, find.query, find.caseSensitive, find.open],
      )
      const current = matches.length ? Math.min(Math.max(find.index, 0), matches.length - 1) : 0

      const step = (delta) => {
        const total = matches.length
        if (!total) return
        findStore.set({ index: (current + delta + total) % total })
      }

      const replaceCurrentMatch = () => {
        if (!tab || !isTextTab(tab) || !isWritable(tab) || !matches.length) return
        const hit = matches[current]
        if (!hit) return
        const result = replaceLiteralAt(tab.text, hit, find.replacement || '')
        if (!result.count) return
        patchTab(tab.path, () => ({ text: result.text, mode: 'edit' }))
        const remaining = findMatches(result.text, find.query, find.caseSensitive)
        let next = 0
        if (remaining.length) {
          const after = remaining.findIndex((item) => item.start >= result.caret)
          next = after >= 0 ? after : 0
        }
        findStore.set({ index: next, tick: (find.tick || 0) + 1 })
        setMessage(t('msg.replacedOne'))
      }

      const replaceEveryMatch = () => {
        if (!tab || !isTextTab(tab) || !isWritable(tab) || !find.query) return
        const result = replaceAllLiteral(tab.text, find.query, find.caseSensitive, find.replacement || '')
        if (!result.count) {
          setMessage(t('msg.replaceNone'))
          return
        }
        patchTab(tab.path, () => ({ text: result.text, mode: 'edit' }))
        findStore.set({ index: 0, tick: (find.tick || 0) + 1 })
        setMessage(t('msg.replacedAll', { count: result.count }))
      }

      const submitGoto = () => {
        if (!tab || !isTextTab(tab)) {
          gotoStore.set({ open: false, value: '' })
          return
        }
        const docNow = buildDocument(tab)
        const target = parseGotoSpec(goto.value, Math.max(1, docNow.lineCount))
        if (!target) {
          setMessage(t('msg.gotoInvalid'))
          return
        }
        gotoStore.set({ open: false, value: '' })
        requestLineReveal(tab.path, target.line, target.col)
      }

      const closeFind = () => {
        findStore.set({ open: false })
        // Returning focus to the editor is done explicitly on close. The match
        // reveal effect deliberately never focuses the textarea: doing that when
        // the query changed stole focus from the find box after the first letter.
        if (textareaRef.current) textareaRef.current.focus()
      }

      // Reveal the current hit inside the textarea (edit mode).
      React.useEffect(() => {
        if (!tab || tab.mode !== 'edit' || !matches.length) return
        if (!editing) {
          // Find is used from the reading surface too. Entering the editing
          // surface for the hit must not steal focus from the find box.
          suppressFocusRef.current = true
          if (editPath !== tab.path) setEditPath(tab.path)
          return
        }
        const node = textareaRef.current
        if (!node) return
        const hit = matches[current]
        if (!hit) return
        node.setSelectionRange(hit.start, hit.end)
        // Every document now carries its line starts, including plainMode.
        const lineIndex = lineIndexAt(doc.starts, hit.start)
        const target = Math.max(0, lineIndex * 20 - Math.round(node.clientHeight / 2))
        node.scrollTop = target
        syncScrollLayers(node)
      }, [current, find.query, find.caseSensitive, tab && tab.path, tab && tab.mode, matches.length, find.tick, editing])

      // Reveal on the editing surface: select the requested range (symbol when
      // endCol is set, caret otherwise) once the target tab's textarea mounts.
      // Ctrl+G, terminal links, search hits and F12/Ctrl+Click land here.
      React.useEffect(() => {
        if (!reveal || !reveal.path || reveal.surface === 'read') return
        if (!tab || tab.path !== reveal.path || tab.mode !== 'edit') return
        if (!editing) {
          suppressFocusRef.current = false
          if (editPath !== tab.path) setEditPath(tab.path)
          return
        }
        const node = textareaRef.current
        if (!node) return
        const docNow = buildDocument(tab)
        const line = Math.min(Math.max(1, Math.floor(Number(reveal.line) || 1)), Math.max(1, docNow.lineCount))
        const offset = lineColumnToOffset(tab.text, line, reveal.col)
        const endOffset = reveal.endCol
          ? Math.max(offset, lineColumnToOffset(tab.text, line, reveal.endCol))
          : offset
        node.focus()
        try {
          node.setSelectionRange(offset, endOffset)
        } catch {
          /* some inputs refuse a selection */
        }
        const target = Math.max(0, (line - 1) * EDITOR_LINE_H - Math.round(node.clientHeight / 2 - EDITOR_LINE_H / 2))
        node.scrollTop = target
        syncScrollLayers(node)
        updateCaret(node, tab)
        setFlash({
          key: reveal.nonce,
          path: tab.path,
          top: 8 + (line - 1) * EDITOR_LINE_H - node.scrollTop,
        })
        revealStore.set({ path: null })
      }, [reveal.nonce, reveal.path, reveal.surface, tab && tab.path, tab && tab.mode, tab && tab.text, editing])

      // A content-search hit asks for an exact selection. Enter the editing
      // surface, then select and centre the range once the textarea is visible
      // (a display:none textarea cannot own a selection or scroll position).
      React.useEffect(() => {
        if (!editRequest || !editRequest.path) return
        if (!tab || tab.path !== editRequest.path || tab.mode !== 'edit') return
        if (!editing) {
          pendingCaretRef.current = {
            path: tab.path,
            start: Number(editRequest.start) || 0,
            end: Number.isFinite(Number(editRequest.end)) ? Number(editRequest.end) : Number(editRequest.start) || 0,
          }
          suppressFocusRef.current = false
          if (editPath !== tab.path) setEditPath(tab.path)
          return
        }
        if (appliedEditRequestRef.current === editRequest.nonce) return
        const node = textareaRef.current
        if (!node) return
        appliedEditRequestRef.current = editRequest.nonce
        const max = tab.text.length
        const start = Math.max(0, Math.min(max, Number(editRequest.start) || 0))
        const end = Math.max(start, Math.min(max, Number(editRequest.end) || start))
        try {
          node.focus({ preventScroll: true })
        } catch {
          node.focus()
        }
        try {
          node.setSelectionRange(start, end)
        } catch {
          /* some inputs refuse a selection */
        }
        const line = lineIndexAt(doc.starts, start)
        const target = Math.max(0, line * EDITOR_LINE_H - Math.round(node.clientHeight / 2 - EDITOR_LINE_H / 2))
        node.scrollTop = target
        node.scrollLeft = 0
        syncScrollLayers(node)
        updateCaret(node, tab)
        editRequestStore.set({ path: null })
      }, [editRequest.nonce, editRequest.path, editRequest.start, editRequest.end, tab && tab.path, tab && tab.mode, editing])

      // Hits are bucketed per line once, instead of being filtered for every
      // rendered line: 2000 hits across 20000 lines used to mean 40 million
      // comparisons on every keystroke.
      const matchRows = React.useMemo(() => {
        // Marks only exist while the find bar is open, matching the previous
        // behaviour; a leftover query must not paint the document.
        if (!find.open || !matches.length) return null
        const byLine = new Map()
        for (const hit of matches) {
          const index = lineIndexAt(doc.starts, hit.start)
          const bucket = byLine.get(index)
          if (bucket) bucket.push(hit)
          else byLine.set(index, [hit])
        }
        return byLine
      }, [matches, doc, find.open])

      // Preview needs its own rows. In plainMode buildDocument never splits the
      // text (that is exactly the point of plainMode), so reusing doc.rows left a
      // big file as a blank preview pane. Only the first screenful is ever
      // materialised, on demand from the line-start table when preview is shown.
      const PREVIEW_LINES = 4000
      // Only the plain-code preview stops at PREVIEW_LINES: markdown renders the
      // whole text and the CSV grid virtualises itself, so the note would lie.
      const plainPreview =
        Boolean(tab) &&
        isTextTab(tab) &&
        tab.kind !== 'markdown' &&
        tab.kind !== 'html' &&
        !isTableText(tab) &&
        tab.mode === 'preview'
      const previewRows = React.useMemo(() => {
        if (!plainPreview) return []
        return previewRowsFor(doc, plainMode, lines, PREVIEW_LINES)
      }, [plainPreview, plainMode, doc, lines])
      const previewClipped = doc.lineCount > PREVIEW_LINES
      useRememberedScroll(previewRef, plainPreview ? tab.path : '', 'preview')
      useRememberedScroll(
        markdownRef,
        tab && tab.kind === 'markdown' && tab.mode === 'preview' ? tab.path : '',
        'markdown',
      )

      // Rendered lines are cached by their own text. Typing edits one line, so
      // every other line hands back the same element array as last render and
      // React can skip reconciling those subtrees.
      const highlightCache = React.useRef(null)
      if (!highlightCache.current) highlightCache.current = new Map()
      const modelLineHtml = (index) =>
        languageModel && languageModel.lineHtml ? languageModel.lineHtml[index] : undefined
      const modelLineParts = (index) =>
        languageModel && languageModel.lines ? languageModel.lines[index] : undefined
      const highlighted = (text, index) => {
        const cache = highlightCache.current
        if (cache.model !== languageModel) {
          cache.clear()
          cache.model = languageModel
        }
        // Whole-document tokens depend on the line, not only its text: the same
        // `}` is code in one place and part of a template literal in another.
        const key = index === undefined ? 'slice\u0000' + text : index + '\u0000' + text
        const cached = cache.get(key)
        if (cached) return cached
        const directHtml = index === undefined ? undefined : modelLineHtml(index)
        const built =
          typeof directHtml === 'string'
            ? h('span', { dangerouslySetInnerHTML: { __html: directHtml } })
            : highlightLine(text, language, index === undefined ? undefined : modelLineParts(index))
        if (cache.size > 30000) cache.clear()
        cache.set(key, built)
        return built
      }

      const renderLine = (text, index) => {
        const hits = matchRows ? matchRows.get(index) : null
        if (!hits || !hits.length) return highlighted(text, index)
        const offset = doc.starts[index] || 0
        const nodes = []
        let cursor = 0
        let key = 0
        for (const hit of hits) {
          const start = Math.max(0, hit.start - offset)
          const end = Math.min(text.length, hit.end - offset)
          if (start > cursor) nodes.push(h('span', { key: 'p' + key++ }, highlighted(text.slice(cursor, start))))
          nodes.push(h('mark', { key: 'm' + key++, className: 'dide-mark' }, text.slice(start, end)))
          cursor = Math.max(cursor, end)
        }
        if (cursor < text.length) nodes.push(h('span', { key: 'p' + key++ }, highlighted(text.slice(cursor))))
        return nodes
      }

      // Visible-row window for the textarea editing surface.
      const totalWindowLines = editing && !plainMode ? Math.min(lineCount, 20000) : 0
      const gutterDigits = String(Math.max(1, lineCount)).length
      const lastLineCountRef = React.useRef(-1)

      const appendHighlight = (parent, value, prepared) => {
        for (const part of highlightParts(value, language, prepared)) {
          if (typeof part === 'string') {
            if (part) parent.appendChild(document.createTextNode(part))
          } else {
            const span = document.createElement('span')
            span.className = 'dide-tk-' + part.cls
            span.textContent = part.text
            parent.appendChild(span)
          }
        }
      }

      const buildHighlightRow = (index, text, hits) => {
        const row = document.createElement('div')
        row.className = 'dide-hl-line'
        if (!hits || !hits.length) {
          // One innerHTML parse per row (cached on the tokenised parts) replaces
          // dozens of createElement/appendChild calls on this hot path.
          const directHtml = modelLineHtml(index)
          if (typeof directHtml === 'string') {
            row.innerHTML = directHtml
          } else {
            const prepared = modelLineParts(index)
            row.innerHTML = hlRowHtml(prepared !== undefined ? prepared : highlightParts(text, language))
          }
          return row
        }
        const offset = doc.starts[index] || 0
        let cursor = 0
        for (const hit of hits) {
          const start = Math.max(0, hit.start - offset)
          const end = Math.min(text.length, hit.end - offset)
          if (start > cursor) appendHighlight(row, text.slice(cursor, start))
          const mark = document.createElement('mark')
          mark.className = 'dide-mark'
          mark.textContent = text.slice(start, end)
          row.appendChild(mark)
          cursor = Math.max(cursor, end)
        }
        if (cursor < text.length) appendHighlight(row, text.slice(cursor))
        return row
      }

      // Row/gutter cache accessors shared by the paint path and idle prefetch.
      // One entry describes exactly what was built, so reuse is a three-field
      // comparison instead of duplicated checks in every loop.
      const ensureHighlightRow = (rowNodes, index) => {
        const text = lines[index]
        const hits = matchRows ? matchRows.get(index) || null : null
        const parts = modelLineParts(index)
        const html = modelLineHtml(index)
        const prev = rowNodes[index]
        if (prev && prev.text === text && prev.hits === hits && prev.parts === parts && prev.html === html) return prev
        const entry = { text: text, hits: hits, parts: parts, html: html, node: buildHighlightRow(index, text, hits) }
        rowNodes[index] = entry
        return entry
      }

      const ensureGutterNode = (gutterNodes, index) => {
        let node = gutterNodes[index]
        if (!node) {
          node = document.createElement('div')
          node.className = 'dide-gutter-line'
          node.textContent = String(index + 1)
          gutterNodes[index] = node
        }
        return node
      }

      const pruneRowCache = (rowNodes, gutterNodes, first, last) => {
        const low = first - EDITOR_CACHE_MARGIN
        const high = last + EDITOR_CACHE_MARGIN
        for (let index = 0; index < rowNodes.length; index += 1) {
          if (rowNodes[index] && (index < low || index > high)) rowNodes[index] = null
        }
        for (let index = 0; index < gutterNodes.length; index += 1) {
          if (gutterNodes[index] && (index < low || index > high)) gutterNodes[index] = null
        }
      }

      const cancelRowPrefetch = () => {
        const state = prefetchRef.current
        state.epoch += 1
        if (state.idle && typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(state.idle)
        }
        if (state.timeout) window.clearTimeout(state.timeout)
        state.idle = 0
        state.timeout = 0
        state.active = false
      }

      // Build row DOM outside the viewport in small idle slices. Scrolling into
      // the prefetched band then only moves existing nodes into the window, so a
      // wheel event never has to create hundreds of coloured spans on the spot.
      const scheduleRowPrefetch = (rowNodes, gutterNodes, first, last, total) => {
        cancelRowPrefetch()
        const state0 = prefetchRef.current
        const epoch = state0.epoch
        state0.active = true
        const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now())
        const direction = scrollDirRef.current < 0 ? -1 : 1
        // Work in the direction of travel first: that is the band the next
        // wheel events will expose. The trailing band is smaller and is mostly
        // useful when the user reverses direction.
        const after = { dir: 1, cursor: last, end: Math.min(total, last + (direction > 0 ? EDITOR_PREFETCH_AHEAD : EDITOR_PREFETCH_BACK)) }
        const before = { dir: -1, cursor: first - 1, end: Math.max(0, first - (direction < 0 ? EDITOR_PREFETCH_AHEAD : EDITOR_PREFETCH_BACK)) }
        state0.dir = direction
        state0.afterEnd = after.end
        state0.beforeStart = before.end
        const phases = direction < 0 ? [before, after] : [after, before]
        let phaseIndex = 0
        const phaseHasWork = (phase) => (phase.dir > 0 ? phase.cursor < phase.end : phase.cursor >= phase.end)
        const nextIndex = () => {
          while (phaseIndex < phases.length) {
            const phase = phases[phaseIndex]
            if (phase.dir > 0) {
              if (phase.cursor < phase.end) return phase.cursor++
            } else if (phase.cursor >= phase.end) {
              return phase.cursor--
            }
            phaseIndex += 1
          }
          return -1
        }
        const ensure = (index) => {
          if (index < 0 || index >= total || index >= lines.length) return
          ensureHighlightRow(rowNodes, index)
          ensureGutterNode(gutterNodes, index)
        }
        const queue = () => {
          const state = prefetchRef.current
          if (state.epoch !== epoch) return
          const sinceScroll = now() - scrollPulseRef.current
          if (sinceScroll < EDITOR_SCROLL_QUIET_MS) {
            // During a gesture rows are recycled per frame in tiny deltas, so
            // background DOM building would only steal frame budget. Wait for
            // the scroll to go quiet; already built nodes stay in the cache.
            state.timeout = window.setTimeout(() => {
              if (state.epoch !== epoch) return
              state.timeout = 0
              queue()
            }, Math.max(16, EDITOR_SCROLL_QUIET_MS - sinceScroll))
            return
          }
          if (typeof window.requestIdleCallback === 'function') {
            state.idle = window.requestIdleCallback(step, { timeout: 180 })
          } else {
            state.timeout = window.setTimeout(() => step(null), 16)
          }
        }
        const step = (deadline) => {
          const state = prefetchRef.current
          if (state.epoch !== epoch) return
          state.idle = 0
          state.timeout = 0
          if (now() - scrollPulseRef.current < EDITOR_SCROLL_QUIET_MS) {
            queue()
            return
          }
          const started = now()
          const budget = 6
          let built = 0
          while (true) {
            const remaining = deadline && typeof deadline.timeRemaining === 'function' ? deadline.timeRemaining() : budget
            // Always make progress, even if an idle callback has no allowance.
            if (built > 0 && (remaining <= 0.8 || now() - started >= budget)) break
            if (built === 0 && now() - started >= budget * 4) break
            const index = nextIndex()
            if (index < 0) break
            ensure(index)
            built += 1
          }
          if (phaseIndex < phases.length && phaseHasWork(phases[phaseIndex])) queue()
          else state.active = false
        }
        queue()
      }

      React.useEffect(() => () => cancelRowPrefetch(), [])

      // Paint the visible window and sync both layers' offsets. `measure` drops
      // the cached box only when the document's line count or the viewport size
      // actually changed; a normal keystroke reuses the cached height and never
      // forces a synchronous layout of the whole textarea.
      const paintLayers = (node, options) => {
        if (!editing || plainMode || !node || totalWindowLines <= 0) return
        const opts = options || {}
        if (!opts.rebuild && !opts.measure) {
          scrollPulseRef.current = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()
        }
        const highlight = highlightRef.current
        const gutter = gutterRef.current
        const move = hlMoveRef.current
        if (!highlight || !gutter || !move) return
        if (opts.measure) scrollBoxCache.delete(node)
        const box = scrollBox(node)
        const height = box.clientHeight
        const top = Math.max(0, Number.isFinite(opts.top) ? opts.top : node.scrollTop)
        const left = Math.max(0, Number.isFinite(opts.left) ? opts.left : node.scrollLeft)
        const prevTop = scrollTopRef.current
        if (prevTop >= 0 && !opts.rebuild && !opts.measure && top !== prevTop) {
          scrollDirRef.current = top > prevTop ? 1 : -1
        }
        scrollTopRef.current = top
        const w = layerWindowRef.current
        const keyChanged = w.key !== winKey || w.count !== totalWindowLines
        const documentChanged = w.doc !== doc || w.matchRows !== matchRows || w.model !== languageModel
        let first = 0
        let last = 0
        if (height > 0) {
          const firstVisible = Math.max(0, Math.min(totalWindowLines - 1, Math.floor((top - 8) / EDITOR_LINE_H)))
          const lastVisible = Math.min(
            totalWindowLines,
            Math.max(firstVisible + 1, Math.ceil((top + height - 8) / EDITOR_LINE_H)),
          )
          // Keep the mounted band still while the visible rows stay inside its
          // hysteresis margin. Only when the reader approaches an edge does the
          // band recentre (by OVERSCAN rows on both sides). Ordinary wheel
          // steps therefore move two transforms and nothing else - no DOM
          // mutation, no innerHTML, no compositor re-raster of the layer.
          const stable =
            !opts.rebuild &&
            !opts.measure &&
            !keyChanged &&
            !documentChanged &&
            w.last > w.first &&
            (w.first === 0 || firstVisible >= w.first + EDITOR_WINDOW_HYST) &&
            (w.last === totalWindowLines || lastVisible <= w.last - EDITOR_WINDOW_HYST)
          if (stable) {
            first = w.first
            last = w.last
          } else {
            first = Math.max(0, firstVisible - EDITOR_WINDOW_OVERSCAN)
            last = Math.min(totalWindowLines, lastVisible + EDITOR_WINDOW_OVERSCAN)
          }
        } else {
          // No layout yet (mid-mount or a headless DOM): still render a bounded
          // initial window instead of an empty layer.
          first = 0
          last = Math.min(totalWindowLines, EDITOR_WINDOW_INITIAL)
        }
        const rangeChanged = first !== w.first || last !== w.last
        const rebuild = Boolean(opts.rebuild) || keyChanged || rangeChanged || documentChanged
        if (rebuild) {
          const lineCache = lineNodeCache.current
          if (lineCache.key !== winKey) {
            lineCache.key = winKey
            lineCache.nodes = []
          }
          const gutterCache = gutterNodeCache.current
          if (gutterCache.key !== winKey) {
            gutterCache.key = winKey
            gutterCache.nodes = []
          }
          const rowNodes = lineCache.nodes
          const gutterNodes = gutterCache.nodes
          let slid = false
          let patched = false
          // A pure directional scroll keeps the same document/model. Move only
          // the rows that enter or leave the window; replacing all ~200 rows on
          // every edge crossing was the remaining source of periodic hitches.
          if (rangeChanged && !keyChanged && !documentChanged && !opts.rebuild && !opts.measure && w.last > w.first) {
            const moveOk = slideLayerWindow(
              move, w.first, w.last, first, last, totalWindowLines,
              (index) => ensureHighlightRow(rowNodes, index).node,
              document,
            )
            if (moveOk) {
              slid = slideLayerWindow(
                gutter, w.first, w.last, first, last, totalWindowLines,
                (index) => ensureGutterNode(gutterNodes, index),
                document,
              )
            }
          }
          if (slid) {
            pruneRowCache(rowNodes, gutterNodes, first, last)
            w.first = first
            w.last = last
            w.matchRows = matchRows
            // Force both offsets through the regular sync below: scrollTop on the
            // moved layers must reflect the new viewport even if the row cache
            // was warm.
            w.top = -1
          } else {
            // Any old prefetch closure belongs to a previous document/model or
            // window: stop it before the row tables it writes into can go stale.
            cancelRowPrefetch()
          const canPatch =
            !keyChanged &&
            !rangeChanged &&
            !opts.measure &&
            documentChanged &&
            move.childNodes.length > 0 &&
            gutter.childNodes.length > 0
          if (canPatch) {
            // A normal keystroke or a find-hit update changes only a few rows.
            // Replace just those row nodes and leave the rest of the DOM (and
            // both scroll containers) untouched.
            let patchOk = true
            for (let index = first; index < last; index += 1) {
              const prev = rowNodes[index]
              const oldNode = prev && prev.node
              // The windowed layer no longer carries leading/trailing gap nodes:
              // its children are exactly [first, last), so the slot is index-first.
              const slot = index - first
              const gutterNode = gutterNodes[index]
              if (!oldNode || move.childNodes[slot] !== oldNode || !gutterNode || gutterNode.parentNode !== gutter) {
                patchOk = false
                break
              }
              // ensure returns the same entry when nothing changed; only a
              // replaced entry needs a DOM swap.
              const entry = ensureHighlightRow(rowNodes, index)
              if (entry !== prev) move.replaceChild(entry.node, oldNode)
            }
            patched = patchOk
          }
          if (!patched) {
            const children = []
            for (let index = first; index < last; index += 1) {
              children.push(ensureHighlightRow(rowNodes, index).node)
            }
            move.replaceChildren(...children)

            const gutterChildren = []
            for (let index = first; index < last; index += 1) {
              gutterChildren.push(ensureGutterNode(gutterNodes, index))
            }
            gutter.replaceChildren(...gutterChildren)
            pruneRowCache(rowNodes, gutterNodes, first, last)
            w.top = -1
            w.left = -1
          }
          }
          w.key = winKey
          w.first = first
          w.last = last
          w.count = totalWindowLines
          w.doc = doc
          w.matchRows = matchRows
          w.model = languageModel
          // Sliding every few lines must not restart the prefetch cursor each
          // time. Keep an active builder until its target band is stale (user
          // reversed direction or the window outran the scheduled band); full
          // rebuilds always schedule a fresh one.
          if (slid) {
            const prefetch = prefetchRef.current
            const direction = scrollDirRef.current < 0 ? -1 : 1
            const stale = direction > 0 ? prefetch.afterEnd < last + 32 : prefetch.beforeStart > first - 32
            if (!prefetch.active || prefetch.dir !== direction || stale) {
              scheduleRowPrefetch(rowNodes, gutterNodes, first, last, totalWindowLines)
            }
          } else if (!patched) {
            scheduleRowPrefetch(rowNodes, gutterNodes, first, last, totalWindowLines)
          }
        }
        w.key = winKey
        w.count = totalWindowLines
        if (w.top !== top || w.left !== left) {
          // The DOM only contains [first,last). Position that strip inside the
          // clipped viewport with one compositor transform: no oversized
          // scrollable layer, no spacer nodes, no second scrollTop to keep in
          // sync. `first*H` is the absolute line origin baked into the strip.
          const localTop = top - first * EDITOR_LINE_H
          const moveNext = 'translate3d(' + -left + 'px,' + -localTop + 'px,0)'
          if (move.style.transform !== moveNext) move.style.transform = moveNext
          const gutterNext = 'translate3d(0px,' + -localTop + 'px,0)'
          if (gutter.style.transform !== gutterNext) gutter.style.transform = gutterNext
          w.top = top
          w.left = left
        }
      }
      paintLayersRef.current = paintLayers

      // Follow the textarea's scroll offset on the two paint layers. Each target is
      // written only when its value actually changed, and the highlight layer's
      // horizontal offset is a transform so it never needs its own scroll range.
      const syncScrollLayers = (node) => {
        if (!node || !editingRef.current) return
        const top = node.scrollTop
        const left = node.scrollLeft
        const path = tab ? tab.path : ''
        const last = layerScrollRef.current
        if (last.node !== node || last.path !== path || last.doc !== doc) {
          last.node = node
          last.path = path
          last.doc = doc
          last.top = -1
          last.left = -1
        }
        if (editing && !plainMode) {
          paintLayers(node, { top: top, left: left })
          last.top = top
          last.left = left
        } else {
          if (last.top !== top) {
            if (highlightRef.current) highlightRef.current.scrollTop = top
            last.top = top
          }
          if (last.left !== left) {
            if (highlightRef.current) highlightRef.current.scrollLeft = left
            last.left = left
          }
        }
        if (tab && editing) rememberEditorScroll(path, top, left)
      }

      // ---- native reading surface -------------------------------------
      // Only [first,last) rows are in the DOM. Padding on the content stands in
      // for every row outside the band, so scrollHeight is always the whole
      // document and the browser owns the scroll offset. Nothing is positioned
      // by a scroll handler; a handler only notices when the band must recentre.
      const buildReaderRow = (index) => {
        const row = document.createElement('div')
        row.className = 'dide-hl-line dide-read-row'
        row.setAttribute('data-line', String(index))
        if (plainMode) {
          row.textContent = docLineText(doc, index)
        } else {
          const text = lines[index] !== undefined ? lines[index] : docLineText(doc, index)
          const directHtml = modelLineHtml(index)
          if (typeof directHtml === 'string') {
            row.innerHTML = directHtml
          } else {
            const prepared = modelLineParts(index)
            row.innerHTML = hlRowHtml(prepared !== undefined ? prepared : highlightParts(text, language))
          }
        }
        return row
      }

      const buildReaderGutter = (index) => {
        const cache = readerGutterCacheRef.current
        let node = cache.get(index)
        if (!node) {
          node = document.createElement('div')
          node.className = 'dide-gutter-line'
          node.textContent = String(index + 1)
          cache.set(index, node)
        }
        return node
      }

      const paintReader = (node, options) => {
        const scroller = node || readerRef.current
        const content = readerContentRef.current
        const gutter = gutterRef.current
        if (!reading || !scroller || !content || !gutter) return
        const st = readerStateRef.current
        const path = tab ? tab.path : ''
        const opts = options || {}
        const top = Math.max(0, Number.isFinite(opts.top) ? opts.top : scroller.scrollTop)
        const left = Math.max(0, Number.isFinite(opts.left) ? opts.left : scroller.scrollLeft)
        const total = Math.max(1, doc.lineCount)
        const fresh =
          Boolean(opts.rebuild) ||
          st.node !== scroller ||
          st.path !== path ||
          st.doc !== doc ||
          st.model !== languageModel ||
          st.plain !== plainMode ||
          st.last <= st.first
        const box = scrollBox(scroller)
        const win = readerWindowFor(top, box.clientHeight, total, fresh ? null : st)
        const first = win.first
        const last = win.last
        if (fresh || win.needsUpdate) {
          const oldFirst = st.first
          const oldLast = st.last
          const disjoint = fresh || oldLast <= oldFirst || first >= oldLast || last <= oldFirst
          if (disjoint) {
            const rowsFrag = document.createDocumentFragment()
            const gutterFrag = document.createDocumentFragment()
            for (let index = first; index < last; index += 1) {
              rowsFrag.appendChild(buildReaderRow(index))
              gutterFrag.appendChild(buildReaderGutter(index))
            }
            content.replaceChildren(rowsFrag)
            gutter.replaceChildren(gutterFrag)
          } else {
            if (first < oldFirst) {
              const rowsFrag = document.createDocumentFragment()
              const gutterFrag = document.createDocumentFragment()
              for (let index = first; index < oldFirst; index += 1) {
                rowsFrag.appendChild(buildReaderRow(index))
                gutterFrag.appendChild(buildReaderGutter(index))
              }
              content.insertBefore(rowsFrag, content.firstChild)
              gutter.insertBefore(gutterFrag, gutter.firstChild)
            }
            if (last > oldLast) {
              const rowsFrag = document.createDocumentFragment()
              const gutterFrag = document.createDocumentFragment()
              for (let index = oldLast; index < last; index += 1) {
                rowsFrag.appendChild(buildReaderRow(index))
                gutterFrag.appendChild(buildReaderGutter(index))
              }
              content.appendChild(rowsFrag)
              gutter.appendChild(gutterFrag)
            }
            let dropTop = first - oldFirst
            while (dropTop-- > 0) {
              content.removeChild(content.firstChild)
              gutter.removeChild(gutter.firstChild)
            }
            let dropBottom = oldLast - last
            while (dropBottom-- > 0) {
              content.removeChild(content.lastChild)
              gutter.removeChild(gutter.lastChild)
            }
          }
          content.style.paddingTop = 8 + first * READER_ROW_H + 'px'
          content.style.paddingBottom = 8 + Math.max(0, total - last) * READER_ROW_H + 'px'
          content.style.minWidth =
            'max(100%, calc(' + Math.max(1, Math.min(20000, Number(doc.longest) || 1)) + 'ch + 24px))'
          st.first = first
          st.last = last
          st.gutterFirst = first
          const cache = readerGutterCacheRef.current
          if (cache.size > 1200) {
            for (const key of Array.from(cache.keys())) {
              if (key < first - 256 || key > last + 256) cache.delete(key)
            }
          }
        }
        if (st.gutterTop !== top || st.gutterFirst !== st.first) {
          gutter.style.transform = 'translate3d(0px,' + (st.first * READER_ROW_H - top) + 'px,0)'
          st.gutterTop = top
          st.gutterFirst = st.first
        }
        st.node = scroller
        st.path = path
        st.doc = doc
        st.model = languageModel
        st.plain = plainMode
        st.top = top
        st.left = left
        if (path) rememberEditorScroll(path, top, left)
      }
      readerPaintRef.current = paintReader

      // Map a pointer position inside the scroller to a line/column. The DOM
      // caret hit-test keeps columns exact with tokens, tabs and long lines;
      // the geometry fallback only handles clicks in empty padding.
      const readerAt = (scroller, clientX, clientY) => {
        const total = Math.max(1, doc.lineCount)
        const rect = scroller.getBoundingClientRect()
        const y = clientY - rect.top + scroller.scrollTop - 8
        const guessed = Math.max(0, Math.min(total - 1, Math.floor(y / READER_ROW_H)))
        let range = null
        try {
          if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(clientX, clientY)
          else if (document.caretPositionFromPoint) {
            const pos = document.caretPositionFromPoint(clientX, clientY)
            if (pos) {
              range = document.createRange()
              range.setStart(pos.offsetNode, pos.offset)
              range.collapse(true)
            }
          }
        } catch {
          range = null
        }
        let line = guessed
        let col = 0
        let matchedRow = false
        const startNode = range && range.startContainer
        if (startNode) {
          const el = startNode.nodeType === 1 ? startNode : startNode.parentElement
          const rowEl = el && el.closest ? el.closest('.dide-read-row') : null
          if (rowEl && scroller.contains(rowEl)) {
            const parsed = Number(rowEl.getAttribute('data-line'))
            if (Number.isFinite(parsed) && parsed >= 0 && parsed < total) {
              line = parsed
              matchedRow = true
              try {
                const before = document.createRange()
                before.selectNodeContents(rowEl)
                before.setEnd(range.startContainer, range.startOffset)
                col = before.toString().length
              } catch {
                col = 0
              }
            }
          }
        }
        if (!matchedRow) {
          // Click landed beside the glyphs (short line / trailing empty area):
          // keep the geometry line and estimate the column from the monospace
          // cell width so the caret still lands where the pointer is.
          const rowEl = scroller.querySelector('.dide-read-row[data-line="' + line + '"]')
          if (rowEl) {
            const rect = rowEl.getBoundingClientRect()
            const probe = document.createElement('span')
            probe.textContent = 'MMMMMMMMMM'
            probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:inherit;pointer-events:none'
            scroller.appendChild(probe)
            const cell = probe.getBoundingClientRect().width / 10
            probe.remove()
            if (cell > 0) col = Math.max(0, Math.round((clientX - rect.left) / cell))
          }
        }
        const lineText = docLineText(doc, line)
        const clampedCol = Math.max(0, Math.min(lineText.length, col))
        const lineStart = doc.starts && doc.starts[line] !== undefined ? doc.starts[line] : 0
        return { line, col: clampedCol, offset: Math.max(0, Math.min(doc.text.length, lineStart + clampedCol)) }
      }

      const beginEditAt = (hit, insert) => {
        if (!tab || !isTextTab(tab) || tab.mode !== 'edit') return
        const max = tab.text.length
        const start = Math.max(0, Math.min(max, hit ? hit.offset : 0))
        pendingCaretRef.current = {
          path: tab.path,
          start,
          end: start,
          insert: typeof insert === 'string' && insert ? insert : '',
        }
        suppressFocusRef.current = false
        if (editPath !== tab.path) setEditPath(tab.path)
      }

      // Land a 'read' reveal on the native reading surface: scroll the target
      // line into the middle, reconcile the mounted band synchronously so the
      // row exists now, select the definition identifier (col..endCol) with a
      // DOM Range and flash the line band. Focus stays on the reader, so the
      // next click on another symbol keeps jumping without entering edit mode.
      const revealReaderAt = (node, request) => {
        if (!node || !tab) return
        const docNow = buildDocument(tab)
        const line = Math.min(Math.max(1, Math.floor(Number(request.line) || 1)), Math.max(1, docNow.lineCount))
        const target = Math.max(0, (line - 1) * READER_ROW_H - Math.round(node.clientHeight / 2 - READER_ROW_H / 2))
        node.scrollTop = target
        node.scrollLeft = 0
        paintReader(node, {})
        try {
          node.focus({ preventScroll: true })
        } catch {
          node.focus()
        }
        const rowIndex = line - 1
        const rowEl = node.querySelector('.dide-read-row[data-line="' + rowIndex + '"]')
        if (rowEl && request.endCol) {
          const startCol = Math.max(0, Math.floor(Number(request.col) || 1) - 1)
          const endCol = Math.max(startCol, Math.floor(Number(request.endCol) || 0) - 1)
          selectReaderText(rowEl, startCol, endCol)
        }
        setFlash({ key: request.nonce, path: tab.path, top: 8 + rowIndex * READER_ROW_H - node.scrollTop })
      }

      const onReaderScroll = (event) => {
        const node = event.currentTarget
        const st = readerStateRef.current
        if (st.node !== node) return
        const top = Math.max(0, node.scrollTop)
        const left = Math.max(0, node.scrollLeft)
        const total = Math.max(1, doc.lineCount)
        // One transform keeps the separate line-number column glued to the
        // native scroller. It is written only when the offset actually moved.
        if (st.gutterTop !== top && gutterRef.current) {
          gutterRef.current.style.transform = 'translate3d(0px,' + (st.first * READER_ROW_H - top) + 'px,0)'
          st.gutterTop = top
        }
        if (tab && st.path === tab.path) rememberEditorScroll(tab.path, top, left)
        st.top = top
        st.left = left
        scrollPulseRef.current = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()
        const box = scrollBox(node)
        const win = readerWindowFor(top, box.clientHeight, total, st)
        if (win.needsUpdate && !st.pending) {
          st.pending = true
          st.raf = window.requestAnimationFrame(() => {
            st.pending = false
            st.raf = 0
            if (readerPaintRef.current) readerPaintRef.current(null, {})
          })
        }
        syncMinimap(node)
      }

      const onReaderMouseDown = (event) => {
        if (event.button !== 0) return
        // Defer the action to mouseup so dragging can create a native text
        // selection (and copy it) instead of being swallowed on mousedown.
        readerPressRef.current = {
          x: event.clientX,
          y: event.clientY,
          jump: event.ctrlKey || event.metaKey,
        }
        if (event.ctrlKey || event.metaKey) event.preventDefault()
      }

      const onReaderMouseUp = (event) => {
        const press = readerPressRef.current
        readerPressRef.current = null
        if (!press || event.button !== 0) return
        const moved = Math.abs(event.clientX - press.x) + Math.abs(event.clientY - press.y) > 4
        const selection = typeof window.getSelection === 'function' ? window.getSelection() : null
        const hasSelection = Boolean(selection && selection.rangeCount && !selection.isCollapsed)
        // A drag or a non-empty selection is a selection gesture, not navigation.
        if (moved || (hasSelection && !press.jump)) return
        const node = event.currentTarget
        const hit = readerAt(node, event.clientX, event.clientY)
        if (press.jump) {
          event.preventDefault()
          void jumpToDefinitionAt(hit.offset)
          return
        }
        void onReaderClick(hit)
      }

      // Plain click on the reading surface:
      //   - on an identifier (function / variable / parameter / type / property)
      //     with a resolvable definition -> jump there, stay in reading mode,
      //     select the definition identifier and flash its line (VSCode-like
      //     single-click go-to-definition);
      //   - on the declaration itself, on a keyword, or on a symbol with no
      //     known definition -> fall through to editing at the clicked caret;
      //   - on whitespace / punctuation -> edit at the clicked caret.
      // Imported modules resolve asynchronously; a newer click invalidates an
      // older pending one, and the fallback never fires after the reader was
      // replaced (edit mode, tab switch, new document).
      const onReaderClick = async (hit) => {
        if (!tab || !isTextTab(tab) || tab.mode !== 'edit') return
        const seq = ++readerClickSeqRef.current
        const path = tab.path
        const expectedText = tab.text
        const isCancelled = () =>
          seq !== readerClickSeqRef.current ||
          editorStore.get().active !== path ||
          (() => {
            const live = editorStore.get().tabs.find((item) => item.path === path)
            return !live || live.text !== expectedText
          })()
        const lineText = docLineText(doc, hit.line)
        const isWordChar = (ch) => Boolean(ch) && /[A-Za-z0-9_$]/.test(ch)
        const onWord =
          isWordChar(lineText.charAt(hit.col)) || (hit.col > 0 && isWordChar(lineText.charAt(hit.col - 1)))
        if (onWord && !plainMode) {
          const jumped = await jumpToDefinitionAt(hit.offset, {
            surface: 'read',
            quiet: true,
            allowSelf: false,
            isCancelled,
            isCancelledAfterOpen: () => seq !== readerClickSeqRef.current,
          })
          if (jumped || seq !== readerClickSeqRef.current) return
        }
        const state = editorStore.get()
        const live = state.tabs.find((item) => item.path === path)
        if (!live || live.text !== expectedText || state.active !== path) return
        if (!readerRef.current || readerStateRef.current.path !== path) return
        if (seq !== readerClickSeqRef.current) return
        beginEditAt(hit)
      }

      const onReaderKeyDown = (event) => {
        if (event.key === 'F12' && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault()
          const saved = tab ? editorScroll.get(tab.path) : null
          const topLine = Math.max(
            0,
            Math.min(Math.max(0, doc.starts.length - 1), Math.floor(((saved && saved.top) || 0) / READER_ROW_H)),
          )
          void jumpToDefinitionAt(doc.starts[topLine] || 0)
          return
        }
        // Keyboard text insertion is an editing action: truncated/non-UTF-8
        // buffers are read-only everywhere, including this reading surface.
        if (!isWritable(tab)) return
        if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
        let insert = ''
        if (event.key === 'Enter') insert = '\n'
        else if (event.key === 'Tab') insert = '  '
        else if (event.key.length === 1) insert = event.key
        else return
        readerClickSeqRef.current += 1
        event.preventDefault()
        const saved = tab ? editorScroll.get(tab.path) : null
        const topLine = Math.max(
          0,
          Math.min(Math.max(0, doc.starts.length - 1), Math.floor(((saved && saved.top) || 0) / READER_ROW_H)),
        )
        const offset = doc.starts[topLine] !== undefined ? doc.starts[topLine] : 0
        beginEditAt({ offset }, insert)
      }

      // Restore scroll, caret and focus when the editing surface mounts.
      // Runs before the paint layout effect below so that effect paints the
      // restored window, never row 0 for one frame.
      React.useLayoutEffect(() => {
        if (!editing) return
        const node = textareaRef.current
        if (!node) return
        const path = tab ? tab.path : ''
        const last = layerScrollRef.current
        if (last.node !== node || last.path !== path || last.doc !== doc) {
          last.node = node
          last.path = path
          last.doc = doc
          last.top = -1
          last.left = -1
        }
        const saved = editorScroll.get(path) || null
        const top = saved ? Math.max(0, saved.top) : 0
        const left = saved ? Math.max(0, saved.left) : 0
        const pending = pendingCaretRef.current
        const hit = pending && pending.path === path ? pending : null
        pendingCaretRef.current = null
        const max = tab ? tab.text.length : 0
        let caretStart
        let caretEnd
        if (hit) {
          caretStart = Math.max(0, Math.min(max, Number(hit.start) || 0))
          caretEnd = Math.max(caretStart, Math.min(max, Number.isFinite(Number(hit.end)) ? Number(hit.end) : caretStart))
        } else {
          const line = Math.max(0, Math.min(Math.max(0, doc.starts.length - 1), Math.floor(top / EDITOR_LINE_H)))
          caretStart = doc.starts && doc.starts.length ? doc.starts[line] : 0
          caretEnd = caretStart
        }
        const focusNow = !suppressFocusRef.current
        suppressFocusRef.current = false
        if (focusNow) {
          try {
            node.focus({ preventScroll: true })
          } catch {
            node.focus()
          }
        }
        try {
          node.setSelectionRange(caretStart, caretEnd)
        } catch {
          /* some inputs refuse a selection */
        }
        let caretText = tab ? tab.text : ''
        if (hit && hit.insert && tab) {
          const insert = String(hit.insert)
          const replaceStart = caretStart
          const replaceEnd = caretEnd
          const next = tab.text.slice(0, caretStart) + insert + tab.text.slice(caretEnd)
          node.value = next
          caretStart += insert.length
          caretEnd = caretStart
          try {
            node.setSelectionRange(caretStart, caretEnd)
          } catch {
            /* ignore */
          }
          caretText = next
          setEditHint(path, next, caretStart, { start: replaceStart, end: replaceEnd })
          patchTab(path, () => ({ text: next }))
        }
        node.scrollTop = top
        node.scrollLeft = left
        last.top = node.scrollTop
        last.left = node.scrollLeft
        syncScrollLayers(node)
        updateCaret(node, { ...(tab || {}), text: caretText })
      }, [editing, tab && tab.path])

      // Rebuild the visible window before paint when the document, find hits or
      // active tab changed. Reads only the cached textarea height, never layout.
      React.useLayoutEffect(() => {
        if (!editing) return
        const path = tab ? tab.path : ''
        const last = layerScrollRef.current
        const samePath = last.path === path
        const top = samePath && last.top > 0 ? last.top : 0
        const left = samePath && last.left > 0 ? last.left : 0
        if (plainMode) {
          if (gutterRef.current) gutterRef.current.replaceChildren()
          const windowState = layerWindowRef.current
          windowState.key = ''
          windowState.count = -1
          windowState.top = -1
          windowState.left = -1
          if (highlightRef.current) {
            highlightRef.current.scrollTop = top
            highlightRef.current.scrollLeft = left
          }
        } else {
          const node = textareaRef.current
          if (!node) return
          const changedCount = lastLineCountRef.current !== lineCount
          paintLayers(node, { rebuild: true, measure: changedCount, top: top, left: left })
        }
        lastLineCountRef.current = lineCount
      }, [editing, plainMode, doc, matchRows, winKey, lineCount, languageModel])

      // The reading surface restores its scroll offset and builds the visible
      // band before paint. Leaving editing invalidates the edit painter's
      // window/caches so the next editing session always rebuilds against the
      // freshly attached layers.
      React.useLayoutEffect(() => {
        if (!reading) return
        const w = layerWindowRef.current
        if (w.key !== '') {
          w.key = ''
          w.first = 0
          w.last = 0
          w.top = -1
          w.left = -1
          w.count = -1
          w.doc = null
          w.model = null
          w.matchRows = undefined
        }
        scrollTopRef.current = -1
        cancelRowPrefetch()
        const node = readerRef.current
        if (!node) return
        const st = readerStateRef.current
        const path = tab ? tab.path : ''
        const switched = st.path !== path
        const restoring = st.node !== node || switched
        const saved = restoring ? editorScroll.get(path) || null : null
        const restoreTop = saved ? Math.max(0, saved.top) : 0
        const restoreLeft = saved ? Math.max(0, saved.left) : 0
        // Build the rows and the padding first, with the saved offset as the
        // painting origin. A freshly mounted scroller has no scroll range yet,
        // so writing scrollTop before the content exists would clamp it to 0.
        paintReader(node, restoring ? { rebuild: true, top: restoreTop, left: restoreLeft } : { rebuild: true })
        if (restoring) {
          node.scrollTop = restoreTop
          node.scrollLeft = restoreLeft
          // Sync to the actually clamped offset (document may have shrunk).
          paintReader(node, {})
        }
        if (switched) {
          try {
            node.focus({ preventScroll: true })
          } catch {
            node.focus()
          }
        }
      }, [reading, tab && tab.path, doc, languageModel, plainMode])

      // 'read' surface reveal: used by single-click go-to-definition. Keeps
      // the native reading surface (never mounts the textarea) and lands with
      // the same identifier highlight + line flash as the editing surface.
      // If the request arrives while editing, drop back to reading first.
      React.useEffect(() => {
        if (!reveal || !reveal.path || reveal.surface !== 'read') return
        if (!tab || tab.path !== reveal.path || tab.mode !== 'edit') return
        if (editing) {
          suppressFocusRef.current = false
          if (editPath === tab.path) setEditPath(null)
          return
        }
        if (!reading) return
        const node = readerRef.current
        if (!node) return
        revealReaderAt(node, reveal)
        revealStore.set({ path: null })
      }, [reveal.nonce, reveal.path, reveal.surface, tab && tab.path, tab && tab.mode, tab && tab.text, editing, reading, languageModel, doc])

      React.useEffect(
        () => () => {
          const st = readerStateRef.current
          if (st.raf) window.cancelAnimationFrame(st.raf)
          st.pending = false
          st.raf = 0
        },
        [],
      )

      // Initial measurement and viewport resizes (window resize, terminal drawer,
      // splitter) recompute the mounted band for whichever surface is live.
      React.useEffect(() => {
        if (!textMode) return undefined
        const node = editing ? textareaRef.current : readerRef.current
        if (!node) return undefined
        const measure = () => {
          scrollBoxCache.delete(node)
          if (editing) {
            if (!plainMode && paintLayersRef.current) {
              paintLayersRef.current(node, {
                rebuild: true,
                measure: true,
                top: node.scrollTop,
                left: node.scrollLeft,
              })
            }
          } else if (readerPaintRef.current) {
            readerPaintRef.current(node, { rebuild: false })
          }
        }
        measure()
        let observer = null
        if (typeof window.ResizeObserver === 'function') {
          observer = new window.ResizeObserver(measure)
          observer.observe(node)
        }
        window.addEventListener('resize', measure)
        return () => {
          if (observer) observer.disconnect()
          window.removeEventListener('resize', measure)
        }
      }, [textMode, editing, plainMode, winKey, totalWindowLines, doc])

      const canReplace = Boolean(tab && isTextTab(tab) && isWritable(tab) && find.query)
      const findBar =
        find.open && isTextTab(tab)
          ? h(
              'div',
              { className: 'dide-find' },
              h(Icon, { name: 'search' }),
              h('input', {
                className: 'dide-find-input',
                autoFocus: true,
                placeholder: t('find.placeholder'),
                value: find.query,
                onChange: (event) => findStore.set({ query: event.target.value, index: 0 }),
                onKeyDown: (event) => {
                  if (isComposingEvent(event)) return
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    step(event.shiftKey ? -1 : 1)
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    event.stopPropagation()
                    closeFind()
                  }
                },
              }),
              h('span', { className: 'dide-find-count' }, matches.length ? `${current + 1}/${matches.length}` : '0/0'),
              h(
                'button',
                { type: 'button', className: 'dide-icon-btn dide-find-prev', title: t('find.prev'), onClick: () => step(-1) },
                h(Icon, { name: 'chevron' }),
              ),
              h(
                'button',
                { type: 'button', className: 'dide-icon-btn dide-icon-btn-down dide-find-next', title: t('find.next'), onClick: () => step(1) },
                h(Icon, { name: 'chevron' }),
              ),
              h(
                'label',
                { className: 'dide-find-case', title: t('search.case') },
                h('input', {
                  type: 'checkbox',
                  checked: find.caseSensitive,
                  onChange: (event) => findStore.set({ caseSensitive: event.target.checked, index: 0 }),
                }),
                'Aa',
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dide-find-toggle' + (find.replaceOpen ? ' is-on' : ''),
                  title: t('find.toggleReplace'),
                  'aria-pressed': find.replaceOpen ? 'true' : 'false',
                  onClick: () => {
                    const next = !find.replaceOpen
                    findStore.set({ replaceOpen: next })
                    if (next) {
                      window.requestAnimationFrame(() => {
                        const input = document.querySelector('.dide-replace .dide-find-input')
                        if (input && typeof input.focus === 'function') input.focus()
                      })
                    }
                  },
                },
                t('find.replace'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dide-icon-btn',
                  title: t('find.close'),
                  onClick: closeFind,
                },
                h(Icon, { name: 'close' }),
              ),
            )
          : null

      const replaceRow =
        find.open && find.replaceOpen && isTextTab(tab)
          ? h(
              'div',
              { className: 'dide-find dide-replace' },
              h('input', {
                className: 'dide-find-input',
                placeholder: t('find.replacePlaceholder'),
                value: find.replacement || '',
                disabled: !canReplace,
                onChange: (event) => findStore.set({ replacement: event.target.value }),
                onKeyDown: (event) => {
                  if (isComposingEvent(event)) return
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    replaceCurrentMatch()
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    event.stopPropagation()
                    closeFind()
                  }
                },
              }),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dide-find-btn',
                  disabled: !canReplace || !matches.length,
                  onClick: replaceCurrentMatch,
                },
                t('find.replace'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dide-find-btn',
                  disabled: !canReplace || !matches.length,
                  onClick: replaceEveryMatch,
                },
                t('find.replaceAll'),
              ),
            )
          : null

      const gotoBar =
        goto.open && isTextTab(tab)
          ? h(
              'div',
              { className: 'dide-find dide-goto' },
              h(Icon, { name: 'goto' }),
              h('input', {
                className: 'dide-find-input dide-goto-input',
                autoFocus: true,
                spellCheck: false,
                placeholder: t('goto.placeholder'),
                value: goto.value,
                onChange: (event) => gotoStore.set({ value: event.target.value }),
                onKeyDown: (event) => {
                  if (isComposingEvent(event)) return
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    submitGoto()
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    event.stopPropagation()
                    gotoStore.set({ open: false, value: '' })
                    refocusEditor()
                  }
                },
              }),
              h('button', { type: 'button', className: 'dide-find-btn', onClick: submitGoto }, t('goto.go')),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dide-icon-btn',
                  title: t('common.cancel'),
                  onClick: () => {
                    gotoStore.set({ open: false, value: '' })
                    refocusEditor()
                  },
                },
                h(Icon, { name: 'close' }),
              ),
            )
          : null

      const toolBars = findBar || replaceRow || gotoBar ? h('div', { className: 'dide-find-wrap' }, gotoBar, findBar, replaceRow) : null
      // The browser's built-in PDF viewer owns its internal scroll offset and
      // resets it when the iframe is hidden or remounted. Keep every open PDF
      // layer mounted and full-size; the active non-PDF view is an opaque layer
      // above it, so switching to another file and back preserves the viewer's
      // internal page position without touching the plugin-less PDF document.
      const pdfTabs = state.tabs.filter((item) => item.kind === 'pdf')
      const pdfActive = Boolean(tab && tab.kind === 'pdf')

      return h(
        'div',
        { className: 'dide-editor' },
        h(
          'div',
          { className: 'dide-tabs-row' },
          h(
            'div',
            { className: 'dide-tabs', ref: tabsRef },
            state.tabs.map((item) =>
            h(
              'div',
              {
                key: item.path,
                className: 'dide-tab' + (item.path === state.active ? ' dide-tab-active' : ''),
                title: item.path,
                'data-path': item.path,
                draggable: true,
                onClick: () => editorStore.set({ active: item.path }),
                onAuxClick: (event) => {
                  if (event.button !== 1) return
                  event.preventDefault()
                  closeTab(item.path)
                },
                onContextMenu: (event) => {
                  event.preventDefault()
                  const others = state.tabs.filter((tab) => tab.path !== item.path)
                  openMenu(event.clientX, event.clientY, [
                    { label: t('tab.reveal'), run: () => void revealInTree(item.path) },
                    { label: t('common.close'), run: () => closeTab(item.path) },
                    { label: t('tab.closeOthers', { count: others.length }), run: () => closeOtherTabs(item.path) },
                    { label: t('tab.closeAll'), run: () => closeAllTabs() },
                  ])
                },
                onDragStart: (event) => {
                  tabDragPath = item.path
                  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
                },
                onDragOver: (event) => {
                  event.preventDefault()
                  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
                },
                onDrop: (event) => {
                  event.preventDefault()
                  const from = tabDragPath
                  tabDragPath = null
                  reorderTabs(from, item.path)
                },
                onDragEnd: () => {
                  tabDragPath = null
                },
              },
              h(Icon, { name: tabIcon(item) }),
                h('span', { className: 'dide-tab-name' }, item.name),
                isDirty(item) ? h('span', { className: 'dide-dirty-dot' }) : null,
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-tab-close',
                    onClick: (event) => {
                      event.stopPropagation()
                      closeTab(item.path)
                    },
                  },
                  h(Icon, { name: 'close' }),
                ),
              ),
            ),
          ),
          h(
            'div',
            { className: 'dide-tabs-actions' },
            tab && isTextTab(tab)
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-icon-btn',
                    title: tab.mode === 'edit' ? t('tab.toPreview') : t('tab.toEdit'),
                    onClick: () => patchTab(tab.path, (item) => ({ mode: item.mode === 'edit' ? 'preview' : 'edit' })),
                  },
                  h(Icon, { name: tab.mode === 'edit' ? 'eye' : 'edit' }),
                )
              : null,
            tab && isTextTab(tab)
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-icon-btn' + (find.open ? ' dide-icon-btn-strong' : ''),
                    title: t('tab.find'),
                    onClick: () => findStore.set({ open: !find.open }),
                  },
                  h(Icon, { name: 'search' }),
                )
              : null,
            tab && isTextTab(tab) && isWritable(tab)
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-icon-btn' + (isDirty(tab) ? ' dide-icon-btn-strong' : ''),
                    title: t('tab.save'),
                    onClick: () => void saveTab(tab.path),
                  },
                  h(Icon, { name: 'save' }),
                )
              : null,
            tab && isTextTab(tab) && isWritable(tab) && isDirty(tab)
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-icon-btn',
                    title: t('tab.revert'),
                    onClick: () => void revertTab(tab.path),
                  },
                  h(Icon, { name: 'revert' }),
                )
              : null,
            state.tabs.some((item) => isDirty(item) && isTextTab(item) && isWritable(item))
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-icon-btn',
                    title: t('tab.saveAll'),
                    onClick: () => void saveAllTabs(),
                  },
                  h(Icon, { name: 'saveAll' }),
                )
              : null,
          ),
        ),
        toolBars,
        h(
          'div',
          { className: 'dide-editor-body' },
          !pdfActive
            ? h(
                'div',
                { className: 'dide-view-layer' },
        tab && tab.kind === 'image' ? h(ImageView, { key: tab.path, tab: tab }) : null,
        tab && tab.kind === 'docx' ? h(DocxView, { key: tab.path, tab: tab }) : null,
        tab && tab.kind === 'sheet' ? h(SheetView, { key: tab.path, tab: tab }) : null,
        tab && tab.kind === 'binary'
          ? h(
              'div',
              { className: 'dide-binary' },
              h(Icon, { name: 'file' }),
              h('div', { className: 'dide-binary-title' }, t('image.binary')),
              h('div', { className: 'dide-binary-sub' }, `${tab.name} · ${(tab.bytes / 1024).toFixed(1)} KB`),
            )
          : null,
        tab && tab.kind !== 'image' && tab.kind === 'markdown' && tab.mode === 'preview'
          ? h('div', { className: 'dide-md', ref: markdownRef }, renderMarkdown(tab.text))
          : null,
        tab && tab.kind === 'html' && tab.mode === 'preview' ? h(HtmlView, { tab: tab }) : null,
        tab &&
        isTextTab(tab) &&
        !((tab.kind === 'markdown' || tab.kind === 'html') && tab.mode === 'preview')
          ? tab.mode === 'preview'
            ? isTableText(tab)
              ? h(CsvView, { tab: tab })
              : h(
                'div',
                { className: 'dide-preview-wrap', ref: previewRef },
                h(
                  'pre',
                  { className: 'dide-preview' },
                  previewRows.map((line, index) =>
                    h(
                      'div',
                      { key: index, className: 'dide-line' },
                      h('span', { className: 'dide-ln' }, String(index + 1)),
                      h('span', { className: 'dide-lc' }, renderLine(line, index)),
                    ),
                  ),
                ),
              )
            : h(
                'div',
                { className: 'dide-edit-wrap' + (editing ? ' is-editing' : ' is-reading') },
                h('div', {
                  className: 'dide-gutter',
                  style:
                    plainMode && editing
                      ? undefined
                      : { width: 'calc(' + gutterDigits + 'ch + 20px)', boxSizing: 'border-box' },
                }, h('div', { className: 'dide-gutter-inner', ref: gutterRef })),
                plainMode
                  ? null
                  : h(
                  'div',
                  { className: 'dide-minimap' },
                  h('canvas', {
                    className: 'dide-minimap-canvas',
                    ref: minimapRef,
                    onPointerDown: (event) => {
                      event.preventDefault()
                      minimapDragRef.current = true
                      try {
                        event.currentTarget.setPointerCapture(event.pointerId)
                      } catch {
                        /* capture is a nicety, not a requirement */
                      }
                      jumpMinimap(event)
                    },
                    onPointerEnter: (event) => {
                      minimapHoverRef.current = true
                      const box = event.currentTarget.parentElement
                      if (box) {
                        box.classList.remove('is-dim')
                        window.clearTimeout(Number(box.dataset.timer || 0))
                        box.dataset.timer = String(window.setTimeout(() => box.classList.add('is-dim'), 1500))
                      }
                      const active = activeScrollNode()
                      if (active) drawMinimap(active)
                    },
                    onPointerMove: (event) => {
                      // One handler for both jobs: React keeps a single listener
                      // per event name, and a second onPointerMove here silently
                      // replaced the drag below (which is why the box only
                      // jumped on press and never followed the pointer).
                      if (event.buttons === 1) jumpMinimap(event)
                      const box = event.currentTarget.parentElement
                      if (box && box.classList.contains('is-dim')) {
                        box.classList.remove('is-dim')
                        window.clearTimeout(Number(box.dataset.timer || 0))
                        box.dataset.timer = String(window.setTimeout(() => box.classList.add('is-dim'), 1200))
                      }
                    },
                    onPointerLeave: () => {
                      minimapHoverRef.current = false
                      minimapDragRef.current = false
                      const active = activeScrollNode()
                      if (active) drawMinimap(active)
                    },
                    onPointerUp: () => {
                      minimapDragRef.current = false
                    },
                  }),
                ),
                h(
                  'div',
                  { className: 'dide-code' },
                  editing && !plainMode
                    ? h(
                        'pre',
                        { className: 'dide-hl', ref: highlightRef, 'aria-hidden': 'true' },
                        h('div', { className: 'dide-hl-move', ref: hlMoveRef }),
                      )
                    : null,
                  reading
                    ? h(
                        'div',
                        {
                          className: 'dide-read',
                          ref: readerRef,
                          tabIndex: 0,
                          role: 'textbox',
                          'aria-readonly': 'true',
                          'aria-multiline': 'true',
                          'aria-label': tab.name,
                          title: t('editor.readHint'),
                          onScroll: onReaderScroll,
                          onMouseDown: onReaderMouseDown,
                          onMouseUp: onReaderMouseUp,
                          onKeyDown: onReaderKeyDown,
                        },
                        h('div', { className: 'dide-read-content', ref: readerContentRef }),
                      )
                    : null,
                  flash && tab && flash.path === tab.path
                    ? h('div', {
                        key: flash.key,
                        className: 'dide-reveal-flash',
                        style: { top: flash.top + 'px' },
                        'aria-hidden': 'true',
                        onAnimationEnd: () =>
                          setFlash((cur) => (cur && cur.key === flash.key ? null : cur)),
                      })
                    : null,
                  h('textarea', {
                    ref: textareaRef,
                    className:
                      'dide-textarea' +
                      (editing ? '' : ' dide-textarea-hidden') +
                      (plainMode && editing ? ' dide-textarea-visible' : ''),
                    tabIndex: editing ? undefined : -1,
                    'aria-hidden': editing ? undefined : 'true',
                    spellCheck: false,
                    wrap: 'off',
                    readOnly: !isWritable(tab),
                    title: t('editor.gotoDefHint'),
                    value: tab.text,
                    onBeforeInput: (event) => {
                      if (event.nativeEvent && event.nativeEvent.isComposing) {
                        pendingInputRef.current = null
                        return
                      }
                      const node = event.target
                      pendingInputRef.current = {
                        path: tab.path,
                        start: node.selectionStart,
                        end: node.selectionEnd,
                      }
                    },
                    onChange: (event) => {
                      const text = event.target.value
                      const pending = pendingInputRef.current
                      pendingInputRef.current = null
                      const range = pending && pending.path === tab.path ? pending : null
                      setEditHint(tab.path, text, event.target.selectionStart, range)
                      patchTab(tab.path, () => ({ text }))
                    },
                    onBlur: () => {
                      // Clicking away (chat, tree, tabs) returns to the native
                      // reading surface. Find/goto keep editing alive because
                      // those bars own focus while they are open.
                      pendingInputRef.current = null
                      if (findStore.get().open || gotoStore.get().open) return
                      leaveEditing()
                    },
                    onScroll: (event) => {
                      // A hidden textarea (reading surface active) can still
                      // emit a scroll event when its display toggles; it must
                      // not touch the remembered reading position or layers.
                      if (!editingRef.current) return
                      // The gutter and the paint layer do not scroll themselves; they
                      // are moved to the textarea's offset (only the values that changed).
                      syncScrollLayers(event.target)
                      const node = event.target
                      syncMinimap(node)
                    },
                    onSelect: (event) => updateCaret(event.target, tab),
                    onClick: (event) => {
                      updateCaret(event.target, tab)
                      // Ctrl/Cmd+Click on an identifier jumps to its declaration.
                      // The browser has already placed the caret at the click
                      // position by the time click fires.
                      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
                        event.preventDefault()
                        void jumpToDefinitionAt(event.target.selectionStart)
                      }
                    },
                    onKeyUp: (event) => updateCaret(event.target, tab),
                    onMouseUp: (event) => {
                      updateCaret(event.target, tab)
                      syncMinimap(event.target)
                    },
                    onKeyDown: (event) => {
                      // Go to definition works on read-only tabs too, so it sits
                      // before the writability guard below.
                      if (event.key === 'F12' && !event.ctrlKey && !event.metaKey && !event.altKey) {
                        event.preventDefault()
                        void jumpToDefinitionAt(event.target.selectionStart)
                        return
                      }
                      // A read-only tab (truncated, or decoded from GBK/UTF-16) must
                      // not be edited through these handlers: the textarea is
                      // readOnly, but Enter/Tab/pairs still rewrote the model and
                      // lit the "unsaved" dot on a tab that can never be saved.
                      if (!isWritable(tab)) return
                      // An IME owns this keydown: Enter commits a candidate word.
                      if (isComposingEvent(event)) return
                      const node = event.target
                      if (event.key === 'Tab') {
                        event.preventDefault()
                        const start = node.selectionStart
                        const end = node.selectionEnd
                        const next = tab.text.slice(0, start) + '  ' + tab.text.slice(end)
                        patchTab(tab.path, () => ({ text: next }))
                        window.requestAnimationFrame(() => {
                          node.selectionStart = start + 2
                          node.selectionEnd = start + 2
                          updateCaret(node, { ...tab, text: next })
                        })
                        return
                      }
                      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key === '/') {
                        event.preventDefault()
                        toggleComment(tab, node)
                        return
                      }
                      if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.altKey) {
                        const start = node.selectionStart
                        const end = node.selectionEnd
                        const before = tab.text.slice(0, start)
                        const line = before.slice(before.lastIndexOf('\n') + 1)
                        const indent = (/^\s*/.exec(line) || [''])[0]
                        const opener = /[{([]$/.test(before.replace(/\s+$/, ''))
                        const insert = '\n' + indent + (opener ? '  ' : '')
                        event.preventDefault()
                        const next = tab.text.slice(0, start) + insert + tab.text.slice(end)
                        patchTab(tab.path, () => ({ text: next }))
                        window.requestAnimationFrame(() => {
                          node.selectionStart = node.selectionEnd = start + insert.length
                          updateCaret(node, { ...tab, text: next })
                        })
                        return
                      }
                      const closer = PAIRS[event.key]
                      if (closer && !event.ctrlKey && !event.metaKey && !event.altKey) {
                        const start = node.selectionStart
                        const end = node.selectionEnd
                        event.preventDefault()
                        const selected = tab.text.slice(start, end)
                        const insert = event.key + selected + closer
                        const next = tab.text.slice(0, start) + insert + tab.text.slice(end)
                        patchTab(tab.path, () => ({ text: next }))
                        const caret = start + 1 + selected.length
                        window.requestAnimationFrame(() => {
                          node.selectionStart = node.selectionEnd = caret
                          updateCaret(node, { ...tab, text: next })
                        })
                      }
                    },
                  }),
                ),
              )
          : null,
        tab
          ? null
          : h(WelcomePane),
              )
            : null,
          pdfTabs.map((item) =>
            h(
              'div',
              {
                key: 'pdf-layer:' + item.path,
                className: 'dide-pdf-layer' + (pdfActive && tab && tab.path === item.path ? ' is-on' : ''),
                'aria-hidden': pdfActive && tab && tab.path === item.path ? undefined : 'true',
              },
              h(PdfView, { tab: item }),
            ),
          ),
        ),
        tab && tab.stale
          ? h(
              'div',
              { className: 'dide-banner dide-banner-warn' },
              t('banner.stale'),
              h('button', { type: 'button', className: 'dide-banner-btn', onClick: () => void reloadTab(tab.path) }, t('banner.reload')),
              h(
                'button',
                { type: 'button', className: 'dide-banner-btn', onClick: () => patchTab(tab.path, () => ({ stale: false })) },
                t('banner.keep'),
              ),
            )
          : null,
        tab && plainMode
          ? h('div', { className: 'dide-banner dide-banner-quiet' }, t('banner.plainMode'))
          : null,
        tab && plainPreview && previewClipped
          ? h('div', { className: 'dide-banner dide-banner-quiet' }, t('banner.previewClipped', { lines: 4000 }))
          : null,
        tab && tab.truncated
          ? h(
              'div',
              { className: 'dide-banner' },
              t('banner.truncated', { total: (tab.bytes / 1048576).toFixed(1), loaded: (tab.loaded / 1048576).toFixed(1) }),
            )
          : null,
        tab && tab.encoding && tab.encoding !== 'utf-8' && isTextTab(tab)
          ? h('div', { className: 'dide-banner dide-banner-quiet' }, t('banner.encoding', { encoding: tab.encoding }))
          : null,
      )
    }

    function bgOf(selector) {
      const node = document.querySelector(selector)
      return node ? window.getComputedStyle(node).backgroundColor : null
    }

    // First screen of a workspace: where you are, what to do next, and the few
    // files worth opening. Shown whenever no tab is open, so a fresh folder is
    // never a blank pane.

    function WelcomePane() {
      const ui = useStore(uiStore)
      const tree = useStore(treeStore)
      const entries = ui.root ? tree.entries[ui.root] || [] : []
      const files = entries.filter((entry) => !entry.dir).slice(0, 10)
      const empty = Boolean(ui.root) && entries.length === 0 && !tree.loading[ui.root]
      const saved = readIdeState()
      const recent = (saved && Array.isArray(saved.tabs) ? saved.tabs : [])
        .map((tab) => tab && tab.path)
        .filter((path) => typeof path === 'string')
        .slice(0, 6)
      const shortcuts = [
        ['Ctrl+Shift+I', t('keys.toggle')],
        ['Ctrl+S', t('keys.save')],
        ['Ctrl+Alt+S', t('keys.saveAll')],
        ['Ctrl+F', t('keys.find')],
        ['Ctrl+H', t('keys.replace')],
        ['Ctrl+G', t('keys.goto')],
        ['F12', t('keys.gotoDef')],
        ['Ctrl+J', t('keys.terminal')],
        ['Ctrl+Alt+R', t('keys.reload')],
        ['Tab', t('keys.tab')],
      ]
      return h(
        'div',
        { className: 'dide-welcome' },
        h(
          'div',
          { className: 'dide-welcome-head' },
          h('div', { className: 'dide-welcome-title' }, ui.root ? nameOf(ui.root) || ui.root : t('common.untitledRoot')),
          h('div', { className: 'dide-welcome-path' }, ui.root || t('welcome.pickFolder')),
        ),
        h(
          'div',
          { className: 'dide-welcome-lead' },
          empty
            ? t('welcome.emptyFolder')
            : t('welcome.pickFile'),
        ),
        h(
          'div',
          { className: 'dide-welcome-actions' },
          h(
            'button',
            { type: 'button', className: 'dide-top-btn', onClick: () => void chooseFolder() },
            h(Icon, { name: 'folder' }),
            t('welcome.openFolder'),
          ),
          h('button', { type: 'button', className: 'dide-top-btn', onClick: openWorkspaceMenu }, t('welcome.openWorkspace')),
        ),
        recent.length
          ? h(
              'div',
              { className: 'dide-welcome-section' },
              h('div', { className: 'dide-welcome-label' }, t('welcome.recent')),
              h(
                'div',
                { className: 'dide-welcome-chips' },
                recent.map((path) =>
                  h(
                    'button',
                    { key: path, type: 'button', className: 'dide-chip', title: path, onClick: () => void openFile(path) },
                    nameOf(path),
                  ),
                ),
              ),
            )
          : null,
        files.length
          ? h(
              'div',
              { className: 'dide-welcome-section' },
              h('div', { className: 'dide-welcome-label' }, t('welcome.quickOpen')),
              h(
                'div',
                { className: 'dide-welcome-chips' },
                files.map((entry) =>
                  h(
                    'button',
                    {
                      key: entry.path,
                      type: 'button',
                      className: 'dide-chip',
                      title: entry.path,
                      onClick: () => void openFile(entry.path),
                    },
                    entry.name,
                  ),
                ),
              ),
            )
          : null,
        h(
          'div',
          { className: 'dide-welcome-section' },
          h('div', { className: 'dide-welcome-label' }, t('welcome.shortcuts')),
          h(
            'div',
            { className: 'dide-welcome-keys' },
            shortcuts.map(([key, label]) =>
              h('div', { key: key, className: 'dide-welcome-key' }, h('kbd', null, key), label),
            ),
          ),
        ),
        h(
          'div',
          { className: 'dide-welcome-tip' },
          t('welcome.tip'),
        ),
      )
    }
    // Canvas text never resolves var(), so the stack is inlined here too.

    const MINIMAP_FONT = "'Cascadia Code', Consolas, 'Microsoft YaHei', monospace"

    let currentTheme = 'dark'

    // The minimap viewport box is painted on canvas, which cannot resolve var(),
    // so its two colours are read back from the very tokens the minimap strip
    // and the scrollbar thumb use, and cached per theme. One source, three
    // consumers: the box and the thumb can never drift apart again.
    let railInkCache = { key: '', fill: '', edge: '' }
    function railInk(dark) {
      const key = dark ? 'dark' : 'light'
      if (railInkCache.key === key) return railInkCache
      let fill = dark ? 'rgba(226,230,236,0.10)' : 'rgba(60,66,78,0.09)'
      let edge = dark ? 'rgba(226,230,236,0.22)' : 'rgba(60,66,78,0.22)'
      try {
        const root = document.querySelector('.dide-root')
        const styles = root ? window.getComputedStyle(root) : null
        const readFill = styles ? styles.getPropertyValue('--dide-rail-fill').trim() : ''
        const readEdge = styles ? styles.getPropertyValue('--dide-rail-edge').trim() : ''
        if (readFill) fill = readFill
        if (readEdge) edge = readEdge
      } catch {
        /* the literals above are the same values the stylesheet ships */
      }
      railInkCache = { key, fill, edge }
      return railInkCache
    }

    // Rows that can actually land inside the canvas box. Anything below the strip's
    // height is clipped, so re-typesetting it on every rebuild is pure waste; the
    // longest-line metric still scans the full 8000-line window so the horizontal
    // scale does not change.
    function minimapPaintRows(allLength, height, rowHeight) {
      return Math.min(allLength, 8000, Math.max(0, Math.ceil(height / rowHeight)))
    }

    // Hoisted: miniInk runs once per painted row on every minimap rebuild, so it
    // should not allocate a fresh RegExp object for each line.
    const MINIMAP_KEYWORD_RE = /^(import|from|def|class|function|const|let|var|if|else|for|while|return|export|async|await|try|catch|with|print)\b/
    const MINIMAP_NUMBER_RE = /^[\d.,+-]+$/

    // Dominant colour of a line for the minimap; cheap on purpose.
    function miniInk(line, dark) {
      const trimmed = line.trim()
      if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('--') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
        return dark ? 'rgba(106,153,85,0.9)' : 'rgba(0,128,0,0.85)'
      }
      if (trimmed.startsWith('"') || trimmed.startsWith("'") || trimmed.startsWith('`')) {
        return dark ? 'rgba(206,145,120,0.9)' : 'rgba(163,21,21,0.85)'
      }
      if (MINIMAP_KEYWORD_RE.test(trimmed)) {
        return dark ? 'rgba(197,134,192,0.9)' : 'rgba(175,0,219,0.85)'
      }
      if (MINIMAP_NUMBER_RE.test(trimmed.slice(0, 12))) {
        return dark ? 'rgba(181,206,168,0.85)' : 'rgba(9,134,88,0.85)'
      }
      return dark ? 'rgba(196,204,216,0.75)' : 'rgba(96,104,118,0.7)'
    }

    function readTheme() {
      try {
        const bg = window.getComputedStyle(document.body).backgroundColor || ''
        const parsed = /rgba?\(([^)]+)\)/.exec(bg)
        const parts = parsed ? parsed[1].split(',').map((item) => parseFloat(item)) : []
        if (parts.length < 3) return 'dark'
        const lum = (0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]) / 255
        return lum > 0.55 ? 'light' : 'dark'
      } catch {
        return 'dark'
      }
    }

    // Computed-style probe: proves whether the editor layer rules are really live
    // in the renderer instead of guessing from a screenshot.
    function probeHeader() {
      try {
        const button = document.querySelector('.dide-toggle')
        if (!button) {
          report('header-probe', 'no-button')
          return
        }
        const box = button.parentElement
        const chain = []
        let node = box
        for (let depth = 0; depth < 3 && node; depth += 1) {
          const style = window.getComputedStyle(node)
          chain.push({
            d: depth,
            cls: String(node.className).slice(0, 44),
            ox: style.overflowX,
            sw: node.scrollWidth,
            cw: node.clientWidth,
            bg: style.backgroundImage.slice(0, 48),
            sh: style.boxShadow.slice(0, 48),
            mask: String(style.maskImage || style.webkitMaskImage || '').slice(0, 32),
          })
          node = node.parentElement
        }
        const siblings = Array.from(box ? box.children : []).map((child) => {
          const style = window.getComputedStyle(child)
          const rect = child.getBoundingClientRect()
          return {
            cls: String(child.className).slice(0, 34),
            w: Math.round(rect.width),
            x: Math.round(rect.left),
            bg: style.backgroundImage.slice(0, 40),
            sh: style.boxShadow.slice(0, 40),
            bf: style.backdropFilter || style.webkitBackdropFilter || '',
          }
        })
        const rect = button.getBoundingClientRect()
        const offsets = [[8, -4], [24, -2], [44, 2], [10, 12], [30, 8], [-14, -2]]
        const points = offsets.map((pair) => {
          const x = Math.round(rect.right + pair[0])
          const y = Math.round(rect.top + pair[1])
          const hit = document.elementFromPoint(x, y)
          if (!hit) return { x: x, y: y, hit: 'none' }
          const style = window.getComputedStyle(hit)
          return {
            x: x,
            y: y,
            tag: hit.tagName.toLowerCase(),
            cls: String(hit.className).slice(0, 40),
            bgc: style.backgroundColor,
            bgi: style.backgroundImage.slice(0, 40),
            sh: style.boxShadow.slice(0, 40),
            op: style.opacity,
          }
        })
        report('header-probe', JSON.stringify({ chain: chain, siblings: siblings, points: points }))
      } catch (error) {
        report('header-probe-failed', String(error && error.message ? error.message : error))
      }
    }

    function probeStyles() {
      const info = {}
      for (const selector of ['.dide-edit-wrap', '.dide-code', '.dide-hl', '.dide-textarea']) {
        const node = document.querySelector(selector)
        if (!node) {
          info[selector] = 'absent'
          continue
        }
        const cs = window.getComputedStyle(node)
        const box = node.getBoundingClientRect()
        info[selector] = [
          node.tagName.toLowerCase(),
          cs.display,
          cs.position,
          Math.round(box.width) + 'x' + Math.round(box.height),
          cs.fontSize,
          cs.webkitTextFillColor || cs.color,
        ].join('|')
      }
      let rules = 0
      let hit = 0
      for (const sheet of Array.from(document.styleSheets || [])) {
        try {
          const list = Array.from(sheet.cssRules || [])
          rules += list.length
          for (const rule of list) {
            if (rule.selectorText && rule.selectorText.indexOf('.dide-code') >= 0) hit += 1
          }
        } catch {
          /* cross-origin sheet */
        }
      }
      report('probe', JSON.stringify({ theme: readTheme(), rules: rules, dideCodeRules: hit, info: info }))
    }

    function rectOf(selector) {
      const node = document.querySelector(selector)
      if (!node) return null
      const box = node.getBoundingClientRect()
      return [Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)]
    }

    // Numbers instead of a screenshot: the panes, the relocated conversation and
    // the highlight overlay are measured and posted to the host log.
    // Walks the moved transcript and reports every element that could own the
    // scroll position, so streaming-scroll bugs are diagnosed from numbers.
    function scrollerChain() {
      const chain = []
      const host = document.querySelector('[data-dsh-ide-moved="content"]')
      if (host) {
        const inner = Array.from(host.querySelectorAll('*')).slice(0, 160)
        for (const kid of inner) {
          const cs = window.getComputedStyle(kid)
          if (kid.scrollHeight > kid.clientHeight + 1 || cs.overflowY !== 'visible' || kid.getAttribute('data-conversation-scroll') !== null) {
            const cls = String(kid.className || '').split(/\s+/).filter(Boolean).slice(0, 2).join('.')
            chain.push(
              kid.tagName.toLowerCase() + (cls ? '.' + cls : '') +
              (kid.getAttribute('data-conversation-scroll') !== null ? '[scroll]' : '') +
              ' c' + Math.round(kid.clientHeight) + '/s' + Math.round(kid.scrollHeight) +
              ' ov' + cs.overflowY,
            )
          }
          if (chain.length >= 8) break
        }
      }
      let node = document.querySelector('[data-dsh-ide-moved="content"]')
      const pick = (el) => {
        const cs = window.getComputedStyle(el)
        const cls = String(el.className || '').split(/\s+/).filter(Boolean).slice(0, 2).join('.')
        return (
          el.tagName.toLowerCase() + (cls ? '.' + cls : '') +
          ' c' + Math.round(el.clientHeight) + '/s' + Math.round(el.scrollHeight) +
          ' top' + Math.round(el.scrollTop) +
          ' ov' + cs.overflowY + ' pb' + cs.paddingBottom + ' pos' + cs.position
        )
      }
      for (let depth = 0; node && depth < 4; depth += 1) {
        chain.push(pick(node))
        const child = Array.from(node.children || []).find((kid) => {
          const cs = window.getComputedStyle(kid)
          return kid.clientHeight > 0 && (cs.overflowY === 'auto' || cs.overflowY === 'scroll' || kid.getAttribute('data-conversation-scroll') !== null)
        })
        node = child || null
      }
      return chain
    }

    function boxOf(selector) {
      const el = document.querySelector(selector)
      if (!el) return null
      const box = el.getBoundingClientRect()
      const cs = window.getComputedStyle(el)
      return [
        Math.round(box.x),
        Math.round(box.y),
        Math.round(box.width),
        Math.round(box.height),
        cs.display + '/' + cs.flexWrap,
      ].join(',')
    }

    function measureLayout() {
      const out = {
        win: [window.innerWidth, window.innerHeight],
        root: rectOf('.dide-root'),
        left: rectOf('.dide-pane-left'),
        mid: rectOf('.dide-pane-mid'),
        right: rectOf('.dide-pane-right'),
        chat: rectOf('[data-dsh-ide-moved="content"]'),
        scroll: rectOf('[data-conversation-scroll]'),
        composer: rectOf('[data-composer-seat]'),
        hl: rectOf('.dide-hl'),
        hlline: rectOf('.dide-hl-line'),
        ta: rectOf('.dide-textarea'),
        gutter: rectOf('.dide-gutter'),
        status: rectOf('.dide-status'),
        toggle: rectOf('[data-dide-toggle]'),
        toggleBg: bgOf('[data-dide-toggle]'),
        chipBg: bgOf('[class*="headerActions"] > *'),
        moreBg: bgOf('[class*="headerMenuButton"]'),
        scrollers: scrollerChain(),
        tabs: boxOf('.dide-tabs'),
        actions: boxOf('.dide-tabs-actions'),
        find: boxOf('.dide-find'),
        findInput: boxOf('.dide-find-input'),
        minimap: boxOf('.dide-minimap'),
      }
      report('measure', JSON.stringify(out))
      return out
    }

    /* ---------------------------------------------------------------- chat pane */

    // A delivered file card is `<div data-presented-file>` wrapping a button whose
    // `title` is the path resolved against the session cwd. The app opens its own
    // preview from that click; in IDE mode the middle pane is the file viewer, so
    // the click is intercepted in the capture phase before the card's handler runs.
    const CHAT_CARD_SELECTOR = '[data-presented-file]'
    // The "N files changed" card is a different component: each row (and the header
    // of a single-file card) points at a hidden span through `aria-describedby`;
    // that span holds the resolved absolute path.
    const CHANGES_SELECTOR = '[data-changed-files]'
    const ABSOLUTE_PATH = /^(?:[A-Za-z]:[\\/]|\\\\|\/)/

    function chatCardPath(node) {
      if (!node) return ''
      const button = node.tagName === 'BUTTON' ? node : node.querySelector('button')
      const raw = String((button && button.getAttribute('title')) || node.getAttribute('title') || '').trim()
      if (!raw) return ''
      if (ABSOLUTE_PATH.test(raw)) return raw
      // Relative name: resolve against the workspace the IDE has open.
      const root = uiStore.get().root || ''
      if (!root) return raw
      const separator = root.includes('\\') ? '\\' : '/'
      const rest = raw.replace(/^(?:\.?[\\/])+/, '').replace(/[\\/]+/g, separator)
      return root.replace(/[\\/]+$/, '') + separator + rest
    }

    function changedFilePath(node) {
      if (!node || typeof document === 'undefined') return ''
      let element = node.nodeType === 1 ? node : null
      while (element && element !== document.body) {
        const id = element.getAttribute ? element.getAttribute('aria-describedby') : null
        if (id) {
          const holder = document.getElementById(id)
          const text = holder && holder.textContent ? holder.textContent.trim() : ''
          if (text) return text
        }
        if (element.hasAttribute && element.hasAttribute('data-changed-files')) break
        element = element.parentElement
      }
      // Fallback: the hidden path span lives next to the row inside its list item.
      const row = node.closest ? node.closest('li') : null
      const hidden = row ? row.querySelector('span[hidden]') : null
      return hidden && hidden.textContent ? hidden.textContent.trim() : ''
    }

    // The review panel (the app's own diff tab) lists files relative to the
    // session cwd, so a relative entry is resolved against the cwd the Host
    // reports for that session - not against whatever folder the IDE has open.
    // Cached per session, because the IDE can switch sessions without a reload.
    const reviewCwdCache = new Map()

    async function reviewCwdFor(sessionId) {
      const key = String(sessionId || '')
      if (reviewCwdCache.has(key)) return reviewCwdCache.get(key)
      let cwd = ''
      try {
        const info = await get('session', { sessionId: key })
        cwd = String((info && info.cwd) || '')
      } catch {
        cwd = ''
      }
      if (!cwd) cwd = uiStore.get().root || ''
      reviewCwdCache.set(key, cwd)
      return cwd
    }

    function resolveSessionRelativePath(raw, root) {
      if (!raw) return ''
      if (ABSOLUTE_PATH.test(raw)) return raw
      if (!root) return raw
      const separator = root.includes('\\') ? '\\' : '/'
      const rest = raw.replace(/^(?:\.?[\\/])+/, '').replace(/[\\/]+/g, separator)
      return root.replace(/[\\/]+$/, '') + separator + rest
    }

    async function reviewFilePath(node) {
      if (!node) return ''
      // The diff header keeps the current file on its selector button.
      const panel = node.closest ? node.closest('[data-changes-review]') : null
      const selector = (panel && panel.querySelector('[data-review-file]')) || (node.closest && node.closest('[data-review-file]'))
      const raw = selector ? selector.getAttribute('data-review-file') : ''
      if (!raw) return ''
      const cwd = await reviewCwdFor(uiStore.get().sessionId)
      return resolveSessionRelativePath(raw, cwd)
    }

    function ChatPane({ contentRef, composerRef }) {
      const paneRef = React.useRef(null)
      React.useEffect(() => {
        const node = paneRef.current
        if (!node) return undefined
        const onClick = (event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          const target = event.target
          if (!target || typeof target.closest !== 'function') return
          let path = ''
          const card = target.closest(CHAT_CARD_SELECTOR)
          if (card) path = chatCardPath(card)
          else if (target.closest(CHANGES_SELECTOR)) path = changedFilePath(target)
          if (!path) return
          event.preventDefault()
          event.stopPropagation()
          void openPathFromSession(path)
        }
        node.addEventListener('click', onClick, true)
        return () => node.removeEventListener('click', onClick, true)
      }, [])
      return h(
        'div',
        { className: 'dide-chat', ref: paneRef },
        h('div', { className: 'dide-chat-body', ref: contentRef }),
        h('div', { className: 'dide-chat-foot', ref: composerRef }),
      )
    }

    function Resizer({ side, onGrab }) {
      const cleanupRef = React.useRef(null)
      React.useEffect(
        () => () => {
          if (cleanupRef.current) cleanupRef.current()
        },
        [],
      )
      const readWidth = () => uiStore.get()[side]
      const write = (value) => {
        const next = clampWidth(side, value)
        if (uiStore.get()[side] === next) return
        uiStore.set({ [side]: next })
        persistLayout()
      }
      const onPointerDown = (event) => {
        if (event.button !== undefined && event.button !== 0) return
        event.preventDefault()
        if (onGrab) onGrab()
        const startX = event.clientX
        const start = readWidth()
        let value = start
        let lastX = startX
        let lastY = event.clientY
        let frame = 0
        let finished = false
        // Resize the pane directly while dragging. Writing the store here used
        // to re-render the whole shell (including the editor's line layers) for
        // every pointermove; the store only needs the committed width.
        const pane = typeof document !== 'undefined'
          ? document.querySelector(side === 'left' ? '.dide-pane-left' : '.dide-pane-right')
          : null
        // A number following the cursor says what the grip only hints at.
        const tip = document.createElement('div')
        tip.className = 'dide-drag-tip'
        tip.textContent = Math.round(start) + 'px'
        tip.style.transform = `translate(${event.clientX + 14}px, ${event.clientY + 16}px)`
        document.body.appendChild(tip)
        const paint = () => {
          frame = 0
          tip.style.transform = `translate(${lastX + 14}px, ${lastY + 16}px)`
          const delta = lastX - startX
          const next = clampWidth(side, side === 'left' ? start + delta : start - delta)
          if (next === value) return
          value = next
          if (pane) pane.style.width = value + 'px'
          tip.textContent = value + 'px'
        }
        const move = (moveEvent) => {
          lastX = moveEvent.clientX
          lastY = moveEvent.clientY
          if (!frame) frame = window.requestAnimationFrame(paint)
        }
        const up = () => {
          if (finished) return
          finished = true
          if (frame) {
            window.cancelAnimationFrame(frame)
            frame = 0
          }
          // Apply the last queued position before committing, so a quick click
          // or a pointerup between two animation frames cannot lose the drag.
          paint()
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          window.removeEventListener('pointercancel', up)
          window.removeEventListener('blur', up)
          if (cleanupRef.current === up) cleanupRef.current = null
          tip.remove()
          if (value !== start) {
            uiStore.set({ [side]: value })
            persistLayout()
          }
        }
        cleanupRef.current = up
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
        window.addEventListener('pointercancel', up)
        window.addEventListener('blur', up)
      }
      return h(
        'div',
        {
          className: 'dide-resizer dide-resizer-' + side,
          title: (side === 'left' ? t('resize.tree') : t('resize.chat')) + t('resize.suffix'),
          onPointerDown,
          onDoubleClick: () => write(side === 'left' ? DEFAULT_LEFT : DEFAULT_RIGHT),
        },
        h('span', { className: 'dide-resizer-grip' }),
      )
    }

    const LANG_NAMES = {
      js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', jsx: 'JavaScript',
      ts: 'TypeScript', tsx: 'TypeScript', json: 'JSON', md: 'Markdown',
      html: 'HTML', htm: 'HTML', css: 'CSS', scss: 'SCSS', less: 'Less',
      py: 'Python', sh: 'Shell', bash: 'Shell', ps1: 'PowerShell',
      yml: 'YAML', yaml: 'YAML', toml: 'TOML', rs: 'Rust', go: 'Go',
      java: 'Java', c: 'C', h: 'C', cpp: 'C++', cc: 'C++', hpp: 'C++',
      sql: 'SQL', xml: 'XML', svg: 'SVG', vue: 'Vue', txt: t('status.plain'),
    }

    function langName(filePath) {
      const ext = extOf(filePath || '')
      return LANG_NAMES[ext] || (ext ? ext.toUpperCase() : t('status.plain'))
    }

    // Caret position feeds the status bar and is refreshed on keyup/click/select.
    // Slicing and splitting the whole document for each of those three events was
    // the cost; the line index now comes out of the document's own line starts
    // (binary search, O(log n)). Only plainMode - where no offsets are built -
    // falls back to a character scan that resumes from the previous offset.
    let caretScan = { text: '', at: 0, line: 1, lastBreak: -1 }
    function updateCaret(node, tab) {
      if (!node) return
      const text = tab && typeof tab.text === 'string' ? tab.text : ''
      const at = typeof node.selectionStart === 'number' ? node.selectionStart : 0
      const doc = tab ? buildDocument(tab) : null
      let line
      let lastBreak
      if (doc && doc.starts && doc.starts.length) {
        const index = Math.max(0, Math.min(doc.starts.length - 1, lineIndexAt(doc.starts, at)))
        line = index + 1
        lastBreak = doc.starts[index] - 1
      } else {
        const cached = caretScan
        if (cached.text === text && cached.at <= at) {
          line = cached.line
          lastBreak = cached.lastBreak
          for (let index = cached.at; index < at; index += 1) {
            if (text.charCodeAt(index) === 10) {
              line += 1
              lastBreak = index
            }
          }
        } else {
          line = 1
          lastBreak = -1
          for (let index = 0; index < at; index += 1) {
            if (text.charCodeAt(index) === 10) {
              line += 1
              lastBreak = index
            }
          }
        }
        caretScan = { text, at, line, lastBreak }
      }
      const col = at - lastBreak
      const end = typeof node.selectionEnd === 'number' ? node.selectionEnd : at
      const sel = Math.abs(end - at)
      const prev = caretStore.get()
      if (prev.line !== line || prev.col !== col || prev.sel !== sel) caretStore.set({ line, col, sel })
    }

    /* A deliberately small markdown renderer: headings, fenced code, lists,
       quotes, rules, tables and the inline spans a note actually uses. */
    function renderInline(text, keyPrefix) {
      const nodes = []
      const pattern = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\)/g
      let cursor = 0
      let hit = pattern.exec(text)
      let index = 0
      const push = (node) => nodes.push(node)
      while (hit) {
        if (hit.index > cursor) push(text.slice(cursor, hit.index))
        const key = keyPrefix + '-' + index++
        if (hit[1] !== undefined) push(h('code', { key: key }, hit[1]))
        else if (hit[2] !== undefined) push(h('strong', { key: key }, hit[2]))
        else if (hit[3] !== undefined) push(h('em', { key: key }, hit[3]))
        else if (hit[4] !== undefined) push(h('a', { key: key, href: hit[5], target: '_blank', rel: 'noreferrer' }, hit[4]))
        cursor = hit.index + hit[0].length
        hit = pattern.exec(text)
      }
      if (cursor < text.length) push(text.slice(cursor))
      return nodes.length ? nodes : [text]
    }

    function renderMarkdown(text) {
      const lines = String(text || '').split('\n')
      const blocks = []
      let index = 0
      let key = 0
      const nextKey = () => 'md' + key++

      while (index < lines.length) {
        const line = lines[index]

        if (/^```/.test(line)) {
          const body = []
          index += 1
          while (index < lines.length && !/^```/.test(lines[index])) {
            body.push(lines[index])
            index += 1
          }
          index += 1
          blocks.push(h('pre', { key: nextKey() }, h('code', null, body.join('\n'))))
          continue
        }

        const heading = /^(#{1,6})\s+(.*)$/.exec(line)
        if (heading) {
          const level = Math.min(6, heading[1].length)
          blocks.push(h('h' + level, { key: nextKey() }, renderInline(heading[2], 'h' + key)))
          index += 1
          continue
        }

        if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
          blocks.push(h('hr', { key: nextKey() }))
          index += 1
          continue
        }

        if (/^\s*\|/.test(line) && index + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[index + 1])) {
          const header = line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim())
          index += 2
          const rows = []
          while (index < lines.length && /^\s*\|/.test(lines[index])) {
            rows.push(lines[index].trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim()))
            index += 1
          }
          blocks.push(
            h(
              'table',
              { key: nextKey() },
              h('thead', null, h('tr', null, header.map((cell, cellIndex) => h('th', { key: 'th' + cellIndex }, renderInline(cell, 'th' + key))))),
              h('tbody', null, rows.map((row, rowIndex) =>
                h('tr', { key: 'tr' + rowIndex }, row.map((cell, cellIndex) => h('td', { key: 'td' + cellIndex }, renderInline(cell, 'td' + key)))),
              )),
            ),
          )
          continue
        }

        if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
          const ordered = /^\s*\d+[.)]\s+/.test(line)
          const items = []
          while (index < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[index])) {
            const body = lines[index].replace(/^\s*([-*+]|\d+[.)])\s+/, '')
            items.push(h('li', { key: nextKey() }, renderInline(body, 'li' + key)))
            index += 1
          }
          blocks.push(h(ordered ? 'ol' : 'ul', { key: nextKey() }, items))
          continue
        }

        if (/^\s*>/.test(line)) {
          const body = []
          while (index < lines.length && /^\s*>/.test(lines[index])) {
            body.push(lines[index].replace(/^\s*>\s?/, ''))
            index += 1
          }
          blocks.push(h('blockquote', { key: nextKey() }, renderInline(body.join(' '), 'bq' + key)))
          continue
        }

        if (!line.trim()) {
          index += 1
          continue
        }

        const paragraph = []
        while (index < lines.length && lines[index].trim() && !/^(#{1,6}\s|```|\s*\||\s*>|\s*([-*+]|\d+[.)])\s+)/.test(lines[index])) {
          paragraph.push(lines[index])
          index += 1
        }
        if (!paragraph.length) paragraph.push(lines[index++])
        blocks.push(h('p', { key: nextKey() }, renderInline(paragraph.join(' '), 'p' + key)))
      }

      return blocks
    }

    // Line count without a second split per render: the active tab's document is
    // already built (and cached) by the editor, and its count is exact - including
    // plainMode, where the scan still counts the newlines.
    function lineTotalOf(tab) {
      if (!tab || !isTextTab(tab) || !tab.text) return 0
      return buildDocument(tab).lineCount
    }

    function StatusBar() {
      const message = useStore(uiStore, (s) => s.message)
      const busy = useStore(uiStore, (s) => s.busy)
      const editor = useStore(editorStore)
      const caret = useStore(caretStore)
      const build = useStore(revStore)
      const undo = useStore(undoStore)
      const draft = useStore(draftStore, (s) => (s.error ? 'error' : s.savedAt ? 'saved' : ''))
      const tab = editor.tabs.find((item) => item.path === editor.active) || null
      const text = tab ? tab.text || '' : ''
      const anyDirty = editor.tabs.some((item) => isDirty(item))
      // Only a text tab has a caret and a character count; a document tab
      // reports what it is and how big it is instead of "共 0 行".
      const info = !tab
        ? { left: [t('tab.noFile')], right: build.rev ? ['rev ' + build.rev] : [] }
        : isTextTab(tab)
          ? {
              left: [
                t('status.caret', { line: caret.line, col: caret.col }),
                t('status.lines', { count: lineTotalOf(tab) }),
                t('status.chars', { count: text.length }),
                caret.sel ? t('status.selected', { value: caret.sel }) : '',
              ].filter(Boolean),
              right: [
                langName(tab.path),
                String(tab.encoding || 'utf-8').toUpperCase(),
                t('status.indent'),
                draft === 'saved' && anyDirty ? t('status.draftSaved') : '',
                build.rev ? 'rev ' + build.rev : '',
              ].filter(Boolean),
            }
          : {
              left: [tab.name],
              right: [
                tab.kind === 'image'
                  ? t('status.image')
                  : tab.kind === 'pdf'
                    ? 'PDF'
                    : tab.kind === 'docx'
                      ? 'DOCX'
                      : tab.kind === 'sheet'
                        ? String(tab.ext || 'xlsx').toUpperCase()
                        : t('status.binary'),
                Math.round((tab.size || tab.bytes || 0) / 1024) + ' KB',
                build.rev ? 'rev ' + build.rev : '',
              ].filter(Boolean),
            }
      // State that matters at a glance, as coloured chips instead of faint text.
      const badges = tab
        ? [
            isDirty(tab) ? { text: t('tab.dirty'), kind: 'warn' } : null,
            tab.stale ? { text: t('tab.stale'), kind: 'warn' } : null,
            tab.truncated ? { text: t('tab.readOnly'), kind: 'error' } : null,
            tab.mode === 'preview' ? { text: t('tab.preview'), kind: 'muted' } : null,
            draft === 'error' ? { text: t('tab.draftFailed'), kind: 'error' } : null,
          ].filter(Boolean)
        : []
      const left = info.left
      const right = info.right
      const group = (items, keyPrefix, className) =>
        h(
          'div',
          { className: className || 'dide-status-group' },
          items.map((item, index) =>
            h(
              'span',
              { key: keyPrefix + index, className: 'dide-status-item' },
              index ? h('span', { className: 'dide-status-sep' }, '·') : null,
              h('span', null, item),
            ),
          ),
        )
      return h(
        'div',
        { className: 'dide-status' },
        group(left, 'l'),
        h('span', { className: 'dide-status-spacer' }),
        badges.length
          ? h(
              'div',
              { className: 'dide-status-badges' },
              badges.map((badge) =>
                h('span', { key: badge.text, className: 'dide-badge dide-badge-' + badge.kind }, badge.text),
              ),
            )
          : null,
        message ? h('span', { className: 'dide-status-msg' }, busy ? t('status.busy') : message) : null,
        undo.entry
          ? h(
              'button',
              {
                type: 'button',
                className: 'dide-undo',
                title: t('msg.undoHint'),
                onClick: () => void undoDelete(),
              },
              t('msg.undo'),
            )
          : null,
        group(right, 'r', 'dide-status-group dide-status-group-right'),
      )
    }

    /* ------------------------------------------------------------ topbar path */

    // The path in the bar is the workspace root, not the open file: click to
    // type a folder, or use the folder button to browse. Enter switches, Esc
    // cancels. A folder that is not a workspace yet becomes one on the host.
    function RootPath() {
      const root = useStore(uiStore, (s) => s.root)
      const [editing, setEditing] = React.useState(false)
      const [draft, setDraft] = React.useState('')
      if (editing) {
        return h('input', {
          className: 'dide-root-input',
          autoFocus: true,
          spellCheck: false,
          value: draft,
          onChange: (event) => setDraft(event.target.value),
          onKeyDown: (event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              setEditing(false)
              void applyRoot(draft)
            } else if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              setEditing(false)
            }
          },
          onBlur: () => setEditing(false),
        })
      }
      return h(
        'button',
        {
          type: 'button',
          className: 'dide-root-path',
          title: t('topbar.pathHint', { path: root || t('common.untitledRoot') }),
          onClick: () => {
            setDraft(root || '')
            setEditing(true)
          },
        },
        root || t('common.untitledRoot'),
      )
    }

    function FolderPicker() {
      const picker = useStore(pickerStore)
      if (!picker.open) return null
      const up = picker.path ? parentPath(picker.path) : ''
      return h(
        'div',
        { className: 'dide-picker-mask', onPointerDown: closePicker },
        h(
          'div',
          { className: 'dide-picker', onPointerDown: (event) => event.stopPropagation() },
          h('div', { className: 'dide-picker-head' }, t('picker.title')),
          h('input', {
            className: 'dide-picker-input',
            spellCheck: false,
            value: picker.path,
            onChange: (event) => pickerStore.set({ path: event.target.value }),
            onKeyDown: (event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void loadPickerDir(pickerStore.get().path)
              }
            },
          }),
          h(
            'div',
            { className: 'dide-picker-list' },
            up && up !== picker.path
              ? h('div', { key: 'up', className: 'dide-picker-row', onClick: () => void loadPickerDir(up) }, '..')
              : null,
            picker.loading
              ? h('div', { className: 'dide-picker-note' }, t('picker.loading'))
              : picker.error
                ? h('div', { className: 'dide-picker-note' }, picker.error)
                : picker.entries.length
                  ? picker.entries.map((entry) =>
                      h(
                        'div',
                        {
                          key: entry.path,
                          className: 'dide-picker-row',
                          title: entry.path,
                          onClick: () => void loadPickerDir(entry.path),
                        },
                        entry.name,
                      ),
                    )
                  : h('div', { className: 'dide-picker-note' }, t('picker.empty')),
          ),
          h(
            'div',
            { className: 'dide-picker-foot' },
            h('span', { className: 'dide-picker-current', title: picker.path }, picker.path),
            h('button', { type: 'button', className: 'dide-top-btn', onClick: closePicker }, t('common.cancel')),
            h(
              'button',
              {
                type: 'button',
                className: 'dide-top-btn dide-top-btn-primary',
                disabled: picker.busy,
                onClick: () => {
                  closePicker()
                  void applyRoot(picker.path)
                },
              },
              picker.busy ? t('picker.busy') : t('picker.use'),
            ),
          ),
        ),
      )
    }

    function WorkspaceMenu() {
      const menu = useStore(wsStore)
      const uiRoot = useStore(uiStore, (s) => s.root)
      const uiSessionId = useStore(uiStore, (s) => s.sessionId)
      // The snapshot is fed by a Host stream: follow it while the menu is open
      // so a workspace created in another window shows up without reopening.
      React.useEffect(() => {
        if (!menu.open) return undefined
        const service = clientCtx && typeof clientCtx.get === 'function' ? clientCtx.get('workspaces') : null
        const source = service && service.list
        if (!source || typeof source.subscribe !== 'function') return undefined
        const sync = () => wsStore.set({ items: readWorkspaceList() })
        sync()
        return source.subscribe(sync)
      }, [menu.open])
      if (!menu.open) return null
      return h(
        'div',
        { className: 'dide-picker-mask', onPointerDown: closeWorkspaceMenu },
        h(
          'div',
          { className: 'dide-picker', onPointerDown: (event) => event.stopPropagation() },
          h('div', { className: 'dide-picker-head' }, t('welcome.openWorkspace')),
          h(
            'div',
            { className: 'dide-picker-list' },
            menu.items.length
              ? menu.items.map((item) => {
                  const expanded = Boolean(menu.expanded[item.id])
                  return h(
                    'div',
                    { key: item.id, className: 'dide-ws' },
                    h(
                      'div',
                      { className: 'dide-ws-row' + (item.path === uiRoot ? ' dide-ws-row-current' : '') },
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'dide-ws-toggle' + (expanded ? ' is-open' : ''),
                          title: expanded ? t('picker.collapse') : t('picker.expand'),
                          onClick: () => toggleWorkspace(item.id),
                        },
                        h(Icon, { name: 'chevron' }),
                      ),
                      h(
                        'div',
                        {
                          className: 'dide-ws-main',
                          title: t('picker.workspaceRow', { path: item.path }),
                          onClick: () => void openWorkspaceItem(item),
                        },
                        h('span', { className: 'dide-ws-title' }, item.title),
                        h('span', { className: 'dide-ws-path' }, item.path),
                      ),
                      h('span', { className: 'dide-ws-count' }, String(item.sessions.length)),
                    ),
                    expanded
                      ? h(
                          'div',
                          { className: 'dide-ws-sessions' },
                          item.sessions.length
                            ? item.sessions.map((session) =>
                                h(
                                  'div',
                                  {
                                    key: session.id,
                                    className:
                                      'dide-ws-session' + (session.id === uiSessionId ? ' is-current' : ''),
                                    title: session.id,
                                    onClick: () => void openSessionItem(item, session),
                                  },
                                  h(
                                    'span',
                                    { className: 'dide-ws-session-title' },
                                    session.blank ? t('picker.newSession') : session.title,
                                  ),
                                  h('span', { className: 'dide-ws-session-time' }, shortTime(session.updatedAt)),
                                ),
                              )
                            : h('div', { className: 'dide-picker-note' }, t('picker.noSessions')),
                        )
                      : null,
                  )
                })
              : h('div', { className: 'dide-picker-note' }, t('picker.noWorkspaces')),
          ),
          h(
            'div',
            { className: 'dide-picker-foot' },
            h('span', { className: 'dide-picker-current' }, t('picker.workspaceCount', { count: menu.items.length })),
            h('button', { type: 'button', className: 'dide-top-btn', onClick: closeWorkspaceMenu }, t('common.close')),
          ),
        ),
      )
    }

    /* ------------------------------------------------------ popups & palette */

    function ContextMenu() {
      const menu = useStore(menuStore)
      if (!menu.open) return null
      return h(
        'div',
        {
          className: 'dide-menu-mask',
          onPointerDown: closeMenu,
          onContextMenu: (event) => {
            event.preventDefault()
            closeMenu()
          },
        },
        h(
          'div',
          { className: 'dide-menu', style: { left: menu.x + 'px', top: menu.y + 'px' }, onPointerDown: (event) => event.stopPropagation() },
          menu.items.map((item, index) =>
            h(
              'button',
              { key: item.label + index, type: 'button', className: 'dide-menu-item', onClick: () => { closeMenu(); item.run() } },
              item.label,
            ),
          ),
        ),
      )
    }

    // Arrow keys move the highlight; the list has to follow it. Kept as its own
    // component so the ref/effect live below QuickOpen's early return.
    function PaletteList(props) {
      const listRef = React.useRef(null)
      const active = props.active
      const ranked = props.ranked
      React.useEffect(() => {
        const list = listRef.current
        if (!list) return
        const row = list.querySelector('[data-index="' + active + '"]')
        if (!row) return
        const view = list.getBoundingClientRect()
        const box = row.getBoundingClientRect()
        if (box.top < view.top) list.scrollTop -= view.top - box.top + 4
        else if (box.bottom > view.bottom) list.scrollTop += box.bottom - view.bottom + 4
      }, [active, ranked.length])
      return h(
        'div',
        { className: 'dide-palette-list', ref: listRef },
        props.loading
          ? h('div', { className: 'dide-picker-note' }, t('picker.indexing'))
          : ranked.length
            ? ranked.map((item, index) =>
                h(
                  'div',
                  {
                    key: item.file,
                    'data-index': index,
                    className: 'dide-palette-row' + (props.active === index ? ' is-active' : ''),
                    title: item.file,
                    onMouseEnter: () => paletteStore.set({ active: index }),
                    onClick: () => chooseQuickFile(item.file),
                  },
                  item.file,
                ),
              )
            : h('div', { className: 'dide-picker-note' }, props.query ? t('picker.noMatch') : t('picker.openFirst')),
      )
    }

    function QuickOpen() {
      const palette = useStore(paletteStore)
      const open = palette.open
      // Keyboard navigation and hover only change `active`; ranking the whole
      // file index again on each of those made a large repository janky. Keep
      // the ranking tied to the query and file list only.
      const ranked = React.useMemo(() => {
        if (!open) return []
        const query = palette.query.trim()
        if (!query) return palette.files.slice(0, 40).map((file) => ({ file, score: 0 }))
        return palette.files
          .map((file) => ({ file, score: fuzzyRank(file, query) }))
          .filter((item) => item.score >= 0)
          .sort((left, right) => left.score - right.score)
          .slice(0, 40)
      }, [open, palette.query, palette.files])
      if (!open) return null
      const query = palette.query.trim()
      const active = Math.min(Math.max(palette.active, 0), Math.max(0, ranked.length - 1))
      return h(
        'div',
        { className: 'dide-picker-mask', onPointerDown: closePalette },
        h(
          'div',
          { className: 'dide-palette', onPointerDown: (event) => event.stopPropagation() },
          h('input', {
            className: 'dide-palette-input',
            autoFocus: true,
            spellCheck: false,
            placeholder: t('picker.pathPlaceholder'),
            value: palette.query,
            onChange: (event) => paletteStore.set({ query: event.target.value, active: 0 }),
            onKeyDown: (event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                paletteStore.set({ active: Math.min(active + 1, ranked.length - 1) })
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                paletteStore.set({ active: Math.max(active - 1, 0) })
              } else if (event.key === 'Enter') {
                event.preventDefault()
                const pick = ranked[active]
                if (pick) chooseQuickFile(pick.file)
              } else if (event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                closePalette()
              }
            },
          }),
          h(PaletteList, {
            ranked: ranked,
            active: active,
            loading: palette.loading,
            query: query,
          }),
          h(
            'div',
            { className: 'dide-picker-foot' },
            h(
              'span',
              { className: 'dide-picker-current' },
              t('picker.fileCount', { count: palette.files.length }) + (palette.truncated ? ' · ' + t('picker.truncated') : ''),
            ),
            h('button', { type: 'button', className: 'dide-top-btn', onClick: closePalette }, t('common.close')),
          ),
        ),
      )
    }

    // Slot row for a delivered file card (`contextMenu.content` keyed by 'file').
    function IdeFileContextAction(props) {
      const target = props && props.target
      const dismiss = props && props.dismiss
      const path = target && target.kind === 'file' && target.value ? target.value.path : null
      if (typeof path !== 'string' || !path) return null
      return h(
        'button',
        {
          type: 'button',
          className: 'dide-menu-item dide-menu-item-slot',
          onClick: () => {
            if (typeof dismiss === 'function') dismiss()
            void openPathFromSession(path)
          },
        },
        t('menu.openInIde'),
      )
    }

    async function openPathFromSession(path) {
      if (!uiStore.get().open) await openIde()
      const root = uiStore.get().root
      if (root && path.toLowerCase().startsWith(root.toLowerCase())) {
        await openFile(path)
        return
      }
      const workspace = readWorkspaceList().find((item) => path.toLowerCase().startsWith(item.path.toLowerCase()))
      if (workspace) {
        await openWorkspaceItem(workspace)
        await openFile(path)
        return
      }
      setMessage(t('msg.locateFailed', { path }))
    }

    function reloadClient() {
      const count = dirtyTabCount()
      if (count && !window.confirm(t('dialog.reloadDirty', { count }))) return false
      const backup = flushDraftBackups()
      if (backup.failed > 0 && !window.confirm(t('dialog.reloadDraftFailed', { count: backup.failed }))) return false
      saveIdeState()
      dirtyUnloadAllowed = true
      window.location.reload()
      return true
    }

    const MemoRootPath = React.memo(RootPath)
    const MemoChatPane = React.memo(ChatPane)
    const MemoFilePane = React.memo(FilePane)
    const MemoEditorPane = React.memo(EditorPane)
    const MemoTerminalDrawer = React.memo(TerminalDrawer)
    const MemoStatusBar = React.memo(StatusBar)
    const MemoTerminalToggleButton = React.memo(TerminalToggleButton)

    function IdeShell() {
      // Only the fields that actually shape the shell. A message/busy update or
      // a search-store write must not re-render every pane; each pane subscribes
      // to its own primitive slice.
      const open = useStore(uiStore, (s) => s.open)
      const sessionId = useStore(uiStore, (s) => s.sessionId)
      const storeLeft = useStore(uiStore, (s) => s.left)
      const storeRight = useStore(uiStore, (s) => s.right)
      const contentRef = React.useRef(null)
      const composerRef = React.useRef(null)
      const refsRef = React.useRef({})
      const mainRef = React.useRef(null)
      const [mainWidth, setMainWidth] = React.useState(0)
      // Enter the IDE in painted stages instead of mounting every heavy pane in
      // the click's first commit. 0 = shell, 1 = files, 2 = editor, 3 = chat,
      // 4 = terminal. Each step waits for two frames: the first lets the browser
      // paint what is already mounted, the second commits the next panel.
      const [stage, setStage] = React.useState(0)
      // Dragging a divider means the user picked widths on purpose; the automatic
      // rule steps back until the window itself is resized again.
      const [manual, setManual] = React.useState(false)
      const measuredRef = React.useRef(0)
      refsRef.current.content = contentRef
      refsRef.current.composer = composerRef
      useChatRelocation(open && stage >= 3, sessionId, refsRef)
      const [theme, setTheme] = React.useState(readTheme)

      currentTheme = theme

      React.useEffect(() => {
        if (!open) {
          if (stage !== 0) setStage(0)
          return undefined
        }
        if (stage >= 4) return undefined
        let cancelled = false
        let first = 0
        let second = 0
        const raf =
          typeof window.requestAnimationFrame === 'function'
            ? window.requestAnimationFrame.bind(window)
            : (fn) => window.setTimeout(fn, 16)
        const cancel =
          typeof window.cancelAnimationFrame === 'function'
            ? window.cancelAnimationFrame.bind(window)
            : window.clearTimeout.bind(window)
        first = raf(() => {
          if (cancelled) return
          second = raf(() => {
            if (!cancelled) setStage((value) => Math.min(4, value + 1))
          })
        })
        return () => {
          cancelled = true
          if (first) cancel(first)
          if (second) cancel(second)
        }
      }, [open, stage])

      React.useEffect(() => {
        if (!open) return undefined
        const node = mainRef.current
        if (!node) return undefined
        const apply = () => {
          const next = Math.round(node.clientWidth || node.getBoundingClientRect().width || 0)
          if (measuredRef.current && Math.abs(next - measuredRef.current) > 24) setManual(false)
          measuredRef.current = next
          setMainWidth((prev) => (prev === next ? prev : next))
        }
        apply()
        let observer = null
        if (typeof window.ResizeObserver === 'function') {
          observer = new window.ResizeObserver(apply)
          observer.observe(node)
        }
        window.addEventListener('resize', apply)
        return () => {
          if (observer) observer.disconnect()
          window.removeEventListener('resize', apply)
        }
      }, [open])

      const left = Number(storeLeft) || DEFAULT_LEFT
      const right = Number(storeRight) || DEFAULT_RIGHT
      const compact = !manual && wantsCompact(mainWidth, left, right)
      const sizes = compact ? compactWidths(mainWidth) : null
      const paneLeft = sizes ? sizes.left : left
      const paneRight = sizes ? sizes.right : right
      // Taking hold of a divider in compact mode starts the drag from what is on
      // screen, not from a pixel width the user cannot see any more.
      const grab = () => {
        if (sizes) {
          uiStore.set({ left: sizes.left, right: sizes.right })
          persistLayout()
        }
        setManual(true)
      }

      React.useEffect(() => {
        // readTheme() forces a computed-style read, so do it when the theme
        // actually changes (attributes on the document) and keep only a slow
        // fallback for CSS-variable-only theme switches.
        let last = theme
        const sync = () => {
          if (typeof document !== 'undefined' && document.hidden) return
          const next = readTheme()
          if (next === last) return
          last = next
          setTheme(next)
        }
        const timer = window.setInterval(sync, 15000)
        const onVisible = () => {
          if (typeof document !== 'undefined' && !document.hidden) sync()
        }
        document.addEventListener('visibilitychange', onVisible)
        let observer = null
        if (typeof MutationObserver === 'function' && document.documentElement) {
          observer = new MutationObserver(sync)
          const filter = ['class', 'style', 'data-theme', 'data-color-scheme', 'data-mode']
          observer.observe(document.documentElement, { attributes: true, attributeFilter: filter })
          if (document.body) observer.observe(document.body, { attributes: true, attributeFilter: filter })
        }
        return () => {
          window.clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
          if (observer) observer.disconnect()
        }
      }, [])

      // The diff tab lives outside our panes, so this one listens on the document.
      // Its file-name button must keep opening the switch menu; what is taken over
      // is the header's "open file" tool, plus Ctrl/Cmd+click on the name itself.
      React.useEffect(() => {
        if (!open) return undefined
        const onClick = (event) => {
          if (event.button !== 0) return
          const target = event.target
          if (!target || typeof target.closest !== 'function') return
          const tool = target.closest('[data-review-tool="open-file"]')
          const selector = target.closest('[data-review-file]')
          const modified = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey
          if (!tool && !(selector && modified)) return
          event.preventDefault()
          event.stopPropagation()
          void reviewFilePath(tool || selector).then((path) => {
            if (path) void openPathFromSession(path)
          })
        }
        document.addEventListener('click', onClick, true)
        return () => document.removeEventListener('click', onClick, true)
      }, [open])

      React.useEffect(() => {
        if (!open || !DEBUG) return undefined
        const timer = window.setTimeout(measureLayout, 1500)
        const probeTimer = window.setTimeout(probeStyles, 2200)
        return () => {
          window.clearTimeout(timer)
          window.clearTimeout(probeTimer)
        }
      }, [open])

      React.useEffect(() => {
        if (!open) return undefined
        const onKey = (event) => {
          // Ctrl+J opens a system terminal window in the workspace directory. Alt
          // is accepted as well because a browser tab spends Ctrl+J on its download
          // page (the desktop window does not).
          const combo = event.ctrlKey || event.metaKey
          if (combo && !event.shiftKey && event.key.toLowerCase() === 'j') {
            event.preventDefault()
            toggleTerminal()
            return
          }
          // Esc used to close the whole mode, which made an accidental keypress
          // look like the IDE "disappeared". Closing is now explicit only.
          if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
            if (event.altKey) {
              event.preventDefault()
              void saveAllTabs()
              return
            }
            const active = activeTab()
            if (active) {
              event.preventDefault()
              void saveTab(active.path)
            }
          }
          if ((event.ctrlKey || event.metaKey) && event.altKey && event.key.toLowerCase() === 'r') {
            event.preventDefault()
            reloadClient()
            return
          }
          if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
            // A PDF or a Word tab has no editable text to search.
            if (isTextTab(activeTab())) {
              event.preventDefault()
              findStore.set({ open: true })
            }
          }
          if (combo && !event.altKey && event.key.toLowerCase() === 'h') {
            const active = activeTab()
            if (active && isTextTab(active)) {
              event.preventDefault()
              findStore.set({ open: true, replaceOpen: true })
              window.requestAnimationFrame(() => {
                const selector = findStore.get().query ? '.dide-replace .dide-find-input' : '.dide-find-wrap .dide-find-input'
                const input = document.querySelector(selector)
                if (input && typeof input.focus === 'function') input.focus()
              })
            }
          }
          if (combo && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'g') {
            const active = activeTab()
            if (active && isTextTab(active)) {
              event.preventDefault()
              if (active.mode !== 'edit') patchTab(active.path, () => ({ mode: 'edit' }))
              const at = caretStore.get()
              gotoStore.set({ open: true, value: String(at.line || 1) + ':' + String(at.col || 1) })
            }
          }
          if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'e') {
            const active = activeTab()
            if (active) {
              event.preventDefault()
              void revealInTree(active.path)
            }
          }
          if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'p') {
            event.preventDefault()
            void openPalette()
          }
        }
        window.addEventListener('keydown', onKey, true)
        // Save both the view snapshot and unsaved drafts. A real browser
        // refresh/close with dirty tabs asks first; our explicit reload helper
        // has already asked and set dirtyUnloadAllowed.
        const onBeforeUnload = (event) => {
          saveIdeState()
          flushDraftBackups()
          if (dirtyTabCount() > 0 && !dirtyUnloadAllowed) {
            event.preventDefault()
            event.returnValue = ''
            return ''
          }
          return undefined
        }
        window.addEventListener('beforeunload', onBeforeUnload)
        return () => {
          window.removeEventListener('keydown', onKey, true)
          window.removeEventListener('beforeunload', onBeforeUnload)
        }
      }, [open])

      if (!open) return null
      const showFiles = stage >= 1
      const showEditor = stage >= 2
      const showChat = stage >= 3
      const showTerminal = stage >= 4

      return h(
        'div',
        { className: 'dide-root', 'data-dide-theme': theme },
        h(
          'div',
          { className: 'dide-topbar' },
          h('span', { className: 'dide-brand' }, 'IDE'),
          h(MemoRootPath),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-top-btn dide-top-btn-quiet',
              title: t('topbar.openFolderHint'),
              onClick: () => void chooseFolder(),
            },
            h(Icon, { name: 'folder' }),
            t('welcome.openFolder'),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-top-btn',
              title: t('topbar.openWorkspaceHint'),
              onClick: openWorkspaceMenu,
            },
            t('welcome.openWorkspace'),
          ),
          h(MemoTerminalToggleButton),
          h('span', { className: 'dide-topbar-spacer' }),
          h(
            'button',
            {
              type: 'button',
              className: 'dide-top-btn',
              title: t('topbar.reloadHint'),
              onClick: () => reloadClient(),
            },
            t('topbar.reload'),
          ),
          h(
            'button',
            { type: 'button', className: 'dide-top-btn dide-top-btn-close', onClick: () => closeIde() },
            t('toggle.exit'),
            h('kbd', { className: 'dide-kbd' }, 'Esc'),
          ),
        ),
        h(
          'div',
          { className: 'dide-main' + (compact ? ' dide-main-compact' : ''), ref: mainRef },
          h('div', { className: 'dide-pane dide-pane-left', style: { width: paneLeft + 'px' } }, showFiles ? h(MemoFilePane) : null),
          h(Resizer, { side: 'left', onGrab: grab }),
          h(
            'div',
            { className: 'dide-pane dide-pane-mid' },
            showEditor ? h(MemoEditorPane) : null,
            showTerminal ? h(MemoTerminalDrawer) : null,
            showEditor ? h(MemoStatusBar) : null,
          ),
          h(Resizer, { side: 'right', onGrab: grab }),
          h('div', { className: 'dide-pane dide-pane-right', style: { width: paneRight + 'px' } }, showChat ? h(MemoChatPane, { contentRef, composerRef }) : null),
        ),
        h(FolderPicker),
        h(WorkspaceMenu),
        h(ContextMenu),
        h(QuickOpen),
      )
    }

    /* ------------------------------------------------------------ terminal css */

    // The terminal drawer's stylesheet lives here, in its own file, and is injected
    // by its own call. It does **not** ride inside `CSS` in 28-css.js, and that is
    // deliberate: the two have nothing in common except the app's colour tokens.
    //
    // Why the split is load-bearing: appending these rules to the end of the big
    // sheet looked harmless and was not. The append anchor landed inside
    // `.dide-banner-btn{ … }`, so every `.dide-term*` rule became part of that
    // declaration list, the CSS parser swallowed the lot as one bad declaration,
    // and the drawer rendered as unstyled text with a zero-height body - which the
    // spawn gate then waited on forever ("正在启动终端…"). Text-grepping the bundle
    // for `.dide-term` still found every selector, so nothing caught it. Keeping
    // the rules in a file of their own removes the shared edit surface entirely.
    //
    // Every `var()` here carries a literal fallback: the editor sheet owns
    // `--dide-*`, and the terminal must still lay out (dark, quiet, correct size)
    // if that sheet is ever restored, renamed or reordered.
    const TERM_CSS = `
/* The drawer is a column: a 26px header that never shrinks, and a body that takes
   the rest. flex:none because the parent is the editor column's flex box; the
   height itself is set inline from the store so a drag updates one property. */
.dide-term{flex:none;display:flex;flex-direction:column;box-sizing:border-box;
  min-height:96px;position:relative;border-top:1px solid var(--dide-border,#2a2d33);
  background:transparent;font-family:inherit;color:var(--dide-label,#e8eaed)}
/* 7px of grab area straddling the border, so the divider itself is the handle. */
.dide-term-grip{position:absolute;left:0;right:0;top:-3px;height:7px;cursor:row-resize;z-index:2}
.dide-term-grip:hover{background:var(--dide-hover-2,rgba(127,127,127,.18))}
.dide-term-head{display:flex;align-items:center;gap:8px;height:26px;flex:none;box-sizing:border-box;
  padding:0 8px 0 12px;border-bottom:1px solid var(--dide-border,#2a2d33);
  background:var(--dide-surface-2,rgba(127,127,127,.08));font:inherit;font-size:11.5px;
  color:var(--dide-label-3,#9aa0aa);overflow:hidden;white-space:nowrap}
.dide-term-title{color:var(--dide-label-2,#b9bec7);font-weight:600;letter-spacing:.02em}
/* One chip per live terminal: click to switch, × ends that shell only. */
.dide-term-tabs{display:flex;align-items:center;gap:4px;min-width:0;overflow:hidden}
.dide-term-tab{display:flex;align-items:center;gap:2px;height:19px;padding:0 2px 0 7px;border-radius:5px;
  border:1px solid transparent;color:var(--dide-label-3,#9aa0aa);cursor:pointer;max-width:150px}
.dide-term-tab:hover{background:var(--dide-hover,rgba(127,127,127,.12))}
.dide-term-tab.is-active{border-color:var(--dide-border,#2a2d33);
  background:var(--dide-surface,#16181d);color:var(--dide-label,#e8eaed)}
.dide-term-tab-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dide-term-tab-close{flex:none;width:14px;height:14px;line-height:12px;padding:0;border:none;border-radius:4px;
  background:transparent;color:inherit;font:inherit;cursor:pointer;opacity:.65}
.dide-term-tab-close:hover{background:var(--dide-hover-2,rgba(127,127,127,.18));opacity:1}
.dide-term-note{min-width:0;overflow:hidden;text-overflow:ellipsis;color:var(--dide-label-3,#9aa0aa)}
/* Bytes received and the pty grid: a black window with "0K" here means nothing
   arrived, while "12K" means the renderer is the problem. */
.dide-term-diag{flex:none;color:var(--dide-label-3,#9aa0aa);opacity:.75;font-variant-numeric:tabular-nums}
.dide-term-spacer{margin-left:auto}
.dide-term-btn{flex:none;height:20px;padding:0 8px;border-radius:5px;border:1px solid transparent;
  background:transparent;color:var(--dide-label-2,#b9bec7);font:inherit;font-size:11.5px;cursor:pointer}
.dide-term-btn:hover{background:var(--dide-hover,rgba(127,127,127,.12));border-color:var(--dide-border,#2a2d33)}
/* xterm measures this box; padding here would make every fit one cell off. This
   is also the element the spawn gate waits on, so its height must never depend on
   its children: flex:1 off a fixed-height parent is the only source of size. */
.dide-term-body{flex:1 1 auto;min-height:0;overflow:hidden;position:relative;padding:4px 0 0 6px}
/* One host per live terminal, stacked: the inactive ones are display:none, so a
   hidden shell keeps its process without occupying the box. */
.dide-term-host{position:absolute;inset:4px 0 0 6px}
.dide-term-host .xterm{height:100%}
.dide-term-host .xterm-viewport{background:transparent!important;scrollbar-width:thin}
`

    // Same ownership rules as the main sheet: the styles service when the renderer
    // provides one, otherwise a single <style> tag this call owns and can remove.
    function injectTermCss(ctx) {
      return installStyle(ctx, TERM_CSS, 'dsh-ide-term-styles')
    }

    /* --------------------------------------------------------------- terminal */

    // A terminal **inside** the editor column: the drawer renders its own xterm and
    // talks to a pty this plugin's Host half owns (`pty-open` / `pty-input` /
    // `pty-resize` / `pty-close`, plus one event stream).
    //
    // This replaces borrowing the app's terminal tab body, which never became
    // reliable: that body lives inside a dockkit cell whose visibility latch and
    // whose controller-owned view both broke the moment the node was re-parented.
    // Here the pty belongs to this plugin and the emulator is vendored in
    // `vendor/xterm` (MIT), so there is no third state machine in between.

    const TERM_KEY = 'dsh-ide:terminal'
    const TERM_MIN = 96
    const TERM_DEFAULT = 220
    // While a terminal is active and visible its read request long-polls at this
    // host cap. Output (including the echo of what was just typed) wakes it at
    // once instead of waiting for the next polling tick.
    const TERM_POLL_WAIT_MS = 1500

    const TERM_SAVED = (() => {
      try {
        const raw = JSON.parse(window.localStorage.getItem(TERM_KEY) || 'null')
        if (!raw || typeof raw !== 'object') return { open: false, height: TERM_DEFAULT }
        return { open: raw.open === true, height: Number(raw.height) > 0 ? Number(raw.height) : TERM_DEFAULT }
      } catch {
        return { open: false, height: TERM_DEFAULT }
      }
    })()

    const termStore = createStore({
      open: TERM_SAVED.open,
      height: TERM_SAVED.height,
      // One entry per live terminal: { id, title, phase, detail }.
      sessions: [],
      activeId: null,
      // True when the drawer's body never got a box to render into. Not a terminal
      // failure and not something the pty can fix, so it is reported in words.
      noBox: false,
    })

    function persistTermState() {
      try {
        const state = termStore.get()
        window.localStorage.setItem(TERM_KEY, JSON.stringify({ open: state.open, height: state.height }))
      } catch {
        /* private mode: the drawer forgets its size */
      }
    }

    let terminalSeq = 0

    function patchSession(id, patch) {
      const current = termStore.get().sessions
      let changed = false
      const sessions = current.map((row) => {
        if (row.id !== id) return row
        const keys = Object.keys(patch)
        if (keys.every((key) => Object.is(row[key], patch[key]))) return row
        changed = true
        return { ...row, ...patch }
      })
      if (changed) termStore.set({ sessions })
    }

    // The vendored emulator loads once, on the first drawer open.
    let xtermLoading = null

    function assetUrl(file) {
      return API.replace(/\/fs$/, '/assets/' + file)
    }

    function loadXterm() {
      if (xtermLoading) return xtermLoading
      const withTimeout = (promise, label) =>
        Promise.race([
          promise,
          new Promise((_, reject) => window.setTimeout(() => reject(new Error('timeout: ' + label)), 15000)),
        ])
      const css = () => {
        if (document.getElementById('dsh-ide-xterm-css')) return Promise.resolve()
        return new Promise((resolve, reject) => {
          const link = document.createElement('link')
          link.id = 'dsh-ide-xterm-css'
          link.rel = 'stylesheet'
          link.href = assetUrl('xterm.css')
          link.onload = () => resolve()
          link.onerror = () => reject(new Error('xterm.css failed to load'))
          document.head.appendChild(link)
        })
      }
      const script = (id, file) => {
        if (document.getElementById(id)) return Promise.resolve()
        return new Promise((resolve, reject) => {
          const tag = document.createElement('script')
          tag.id = id
          tag.src = assetUrl(file)
          tag.onload = () => resolve()
          tag.onerror = () => reject(new Error(file + ' failed to load'))
          document.head.appendChild(tag)
        })
      }
      xtermLoading = withTimeout(
        css()
          .then(() => script('dsh-ide-xterm-js', 'xterm.js'))
          .then(() => script('dsh-ide-xterm-fit', 'addon-fit.js'))
          .then(() => {
            if (typeof window.Terminal !== 'function') throw new Error('xterm.js did not expose Terminal')
            return true
          }),
        'xterm assets',
      ).catch((error) => {
        xtermLoading = null
        throw error
      })
      return xtermLoading
    }

    // Colours come from the app, not from a palette of our own: the background and
    // text are the ones already painted under the drawer, and only the ANSI ramp is
    // left to xterm's defaults (the app's own terminal does the same - see
    // terminal-theme.ts, which takes background/foreground from the rendered
    // surface and nothing else).
    // Colours are resolved by the browser, not by string surgery: a token can be
    // declared as var(...) or color-mix(...), and xterm only parses real colours.
    // A throwaway element with the app token as its background/color gives us the
    // computed rgb() the renderer painted with.
    function resolveColor(node, template, property, fallback) {
      try {
        const probe = document.createElement('span')
        probe.style.cssText = 'position:absolute;left:-9999px;top:0;width:0;height:0;' + template
        node.appendChild(probe)
        const computed = window.getComputedStyle(probe)[property]
        node.removeChild(probe)
        if (computed && computed !== 'rgba(0, 0, 0, 0)' && computed !== 'transparent') return computed
      } catch {
        /* detached node, or the token is missing */
      }
      return fallback
    }

    function readTerminalPalette(node) {
      const host = node || document.body
      const background = resolveColor(host, 'background:var(--dsw-alias-bg-base, #101216)', 'backgroundColor', '#101216')
      const foreground = resolveColor(host, 'color:var(--dsw-alias-label-primary, #e8eaed)', 'color', '#e8eaed')
      const muted = resolveColor(host, 'color:var(--dsw-alias-label-secondary, #8b90a0)', 'color', '#8b90a0')
      const accent = resolveColor(host, 'background:var(--dsw-alias-brand-primary, #4c8dff)', 'backgroundColor', 'rgb(76, 141, 255)')
      // The ANSI ramp is ours on purpose. Windows PowerShell colours directory
      // listings with ANSI yellow, and that amber on a dark background is the
      // muddy tone this drawer kept showing. `yellow` is therefore a neutral light
      // grey - anything that asks for yellow reads as ordinary text - while the
      // rest of the ramp stays bright and saturated.
      return {
        background,
        foreground,
        // The caret takes the accent, so it is visible on its own instead of
        // blending into whatever colour the line happens to use.
        cursor: accent,
        cursorAccent: background,
        selectionBackground: accent.startsWith('rgb(') ? accent.replace('rgb(', 'rgba(').replace(')', ', 0.35)') : accent,
        black: '#22262e',
        red: '#ff7b72',
        green: '#7ee787',
        yellow: '#d9dde6',
        blue: '#82aaff',
        magenta: '#d2a8ff',
        cyan: '#79e0ea',
        white: '#e9ecf2',
        brightBlack: muted,
        brightRed: '#ffa198',
        brightGreen: '#a5f3b0',
        brightYellow: '#eef1f6',
        brightBlue: '#a9c4ff',
        brightMagenta: '#e2c4ff',
        brightCyan: '#a2edf4',
        brightWhite: '#ffffff',
      }
    }

    // Clicking `path:line[:col]` in terminal output opens the file in the editor
    // and puts the caret on that position. Absolute paths may live in another
    // registered workspace; relative paths resolve against the IDE workspace root.
    async function openTerminalLocation(hit) {
      const loc = hit && hit.path ? hit : parseTerminalLocation(hit && hit.text)
      if (!loc) return
      const target = resolveTerminalTarget(loc.path, uiStore.get().root || '')
      if (!target) return
      await openPathFromSession(target)
      const tabs = editorStore.get().tabs
      const tab = tabs.find((item) => item.path === target) || tabs.find((item) => item.path.toLowerCase() === target.toLowerCase())
      if (tab && isTextTab(tab)) requestLineReveal(tab.path, loc.line, loc.col)
    }

    // One live session: its own pty, its own xterm, its own host element. Hidden
    // sessions keep their process - only an explicit close ends one.
    function createTerminalSession(node, id, onState) {
      const term = new window.Terminal({
        fontFamily: "'Cascadia Mono', Consolas, 'Microsoft YaHei', monospace",
        fontSize: 13,
        lineHeight: 1.25,
        cursorBlink: true,
        // xterm will lift any colour that falls below this contrast against the
        // background: readability first, exact tokens second (this is why the text
        // is legible on both app themes without a second palette).
        minimumContrastRatio: 4.5,
        scrollback: 4000,
        theme: readTerminalPalette(node),
      })
      const fit = new window.FitAddon.FitAddon()
      term.loadAddon(fit)
      term.open(node)
      let linkProvider = null
      try {
        if (typeof term.registerLinkProvider === 'function') {
          linkProvider = term.registerLinkProvider(
            createTerminalLinkProvider(term, (hit) => {
              void openTerminalLocation(hit)
            }),
          )
        }
      } catch {
        /* links are an enhancement; the terminal still works without them */
      }
      const session = { id, term, fit, source: null, disposed: false, ptyId: null }
      session.kickPending = false
      session.kick = () => {}
      let refitFrame = 0
      let resizeTimer = 0
      let pendingResize = null
      let lastCols = 0
      let lastRows = 0

      const measure = () => {
        if (session.disposed || !node.isConnected) return
        // Never fit a terminal nobody is displaying: xterm measures its character
        // cell from the container, a hidden container measures 0, and a resize at
        // that moment leaves the viewport in an invalid state that survives being
        // shown again (xterm.js#494). Every visible layout pass still fits.
        if (!node.offsetWidth || !node.offsetHeight) return
        try {
          fit.fit()
        } catch {
          /* a transitional layout can still fail; the next pass fits */
        }
      }
      measure()

      const send = (op, payload) =>
        postTo(op, payload).catch((error) => {
          if (!session.disposed) onState('failed', error.message)
          return null
        })

      session.start = async (cwd) => {
        onState('starting', '')
        measure()
        const started = await send('pty-open', { cwd, cols: term.cols, rows: term.rows })
        if (!started || !started.id) return
        if (session.disposed) {
          // The drawer unmounted or the workspace changed while pty-open was in
          // flight: close the shell the Host just allocated instead of leaking it.
          void postTo('pty-close', { id: started.id }).catch(() => {})
          return
        }
        session.ptyId = started.id
        session.shell = started.shell || 'shell'
        // Capability flag from the Host. A newer client can briefly run against
        // the previous Host bundle (client HMR before app restart); that Host
        // ignores `wait`, so fall back to the old adaptive polling instead of
        // spinning at the 10ms long-poll re-arm delay.
        session.longPoll = started.longPoll === true
        lastCols = term.cols
        lastRows = term.rows
        onState('live', session.shell)
        // The active visible terminal keeps one bounded long-poll in flight, so
        // output arrives as soon as the Host receives it. Hidden sessions keep the
        // cheap low-frequency polling: the Host buffers their output anyway.
        let offset = 0
        let received = 0
        let polling = 0
        let inFlight = false
        let pollClosed = false
        const pollDelay = (hadData) => {
          // The Host keeps a bounded backlog, so a hidden page, closed drawer or
          // inactive chip needs no timer at all. Showing/activating it kicks the
          // session below and resumes immediately.
          if (typeof document !== 'undefined' && document.hidden) return -1
          const state = termStore.get()
          if (!state.open || state.activeId !== session.id) return -1
          if (!session.longPoll) return hadData ? 50 : 200
          return hadData ? 0 : 10
        }
        const schedulePoll = (delay) => {
          if (session.disposed || pollClosed) return
          if (polling) window.clearTimeout(polling)
          polling = window.setTimeout(() => {
            polling = 0
            void poll()
          }, delay)
        }
        const poll = async () => {
          if (session.disposed || !session.ptyId || inFlight) return
          const id = session.ptyId
          inFlight = true
          let hadData = false
          let stop = false
          try {
            const stateNow = termStore.get()
            const activeNow =
              (typeof document === 'undefined' || !document.hidden) &&
              stateNow.open &&
              stateNow.activeId === session.id
            const wait = activeNow && session.longPoll ? TERM_POLL_WAIT_MS : 0
            const data = await get('pty-read', { id, offset, wait })
            if (session.disposed || session.ptyId !== id) {
              stop = true
            } else if (data) {
              if (data.lost) offset = 0
              if (data.data) {
                const raw = atob(data.data)
                const bytes = new Uint8Array(raw.length)
                for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
                term.write(bytes)
                received += bytes.length
                session.received = received
                if (session.diag) session.diag(received, term.cols, term.rows)
                hadData = true
              }
              if (typeof data.offset === 'number') offset = data.offset
              if (data.closed) {
                pollClosed = true
                stop = true
                onState('exited', '')
              }
            }
          } catch (error) {
            stop = true
            onState('failed', error && error.message ? error.message : String(error))
          } finally {
            inFlight = false
            if (!stop && !session.disposed && session.ptyId && !pollClosed) {
              const immediate = session.kickPending
              session.kickPending = false
              const delay = pollDelay(hadData)
              if (delay >= 0) schedulePoll(immediate ? 0 : delay)
            }
          }
        }
        session.kick = () => {
          if (session.disposed || !session.ptyId || pollClosed) return
          session.kickPending = true
          if (inFlight) return
          schedulePoll(0)
        }
        session.stopPolling = () => {
          pollClosed = true
          if (polling) window.clearTimeout(polling)
          polling = 0
        }
        void poll()
        // Input is coalesced per frame: a held key should not cost one request per
        // character. Wake the pending read before sending (so an idle long-poll is
        // already waiting) and once more after the write as a race-proof follow-up.
        let pending = ''
        let scheduled = 0
        const flush = () => {
          scheduled = 0
          if (!pending || !session.ptyId) return
          const data = pending
          pending = ''
          session.kick()
          void send('pty-input', { id: session.ptyId, data }).then(() => {
            if (!session.disposed) session.kick()
          })
        }
        term.onData((data) => {
          pending += data
          if (!scheduled) scheduled = window.setTimeout(flush, 8)
        })
        term.onResize(({ cols, rows }) => {
          if (session.disposed) return
          if (session.diag) session.diag(session.received || 0, cols, rows)
          pendingResize = { cols, rows }
          if (!session.ptyId) return
          if (resizeTimer) window.clearTimeout(resizeTimer)
          resizeTimer = window.setTimeout(() => {
            resizeTimer = 0
            const size = pendingResize
            pendingResize = null
            if (!size || session.disposed || !session.ptyId) return
            if (size.cols === lastCols && size.rows === lastRows) return
            lastCols = size.cols
            lastRows = size.rows
            void send('pty-resize', { id: session.ptyId, cols: size.cols, rows: size.rows })
          }, 90)
        })
      }

      session.resize = measure
      // Showing a terminal again: fit, then repaint every row. The refresh is what
      // upstream recommends after a size change, and it is also the cheap way to
      // recover a viewport that was laid out while hidden.
      session.refit = () => {
        if (session.disposed || refitFrame) return
        refitFrame = window.requestAnimationFrame(() => {
          refitFrame = 0
          if (session.disposed) return
          measure()
          try {
            term.refresh(0, Math.max(0, term.rows - 1))
          } catch {
            /* disposed between the frame and the paint */
          }
        })
      }
      session.focus = () => term.focus()
      session.setPalette = (palette) => {
        if (session.disposed) return
        term.options.theme = palette
      }
      session.dispose = () => {
        if (session.disposed) return
        session.disposed = true
        session.kickPending = false
        if (session.stopPolling) session.stopPolling()
        if (resizeTimer) window.clearTimeout(resizeTimer)
        resizeTimer = 0
        pendingResize = null
        if (refitFrame) window.cancelAnimationFrame(refitFrame)
        refitFrame = 0
        if (session.ptyId) void postTo('pty-close', { id: session.ptyId }).catch(() => {})
        if (linkProvider && typeof linkProvider.dispose === 'function') {
          try {
            linkProvider.dispose()
          } catch {
            /* already released with the terminal */
          }
        }
        try {
          term.dispose()
        } catch {
          /* already gone */
        }
      }
      return session
    }

    function TerminalDrawer() {
      const term = useStore(termStore)
      const workspaceRoot = useStore(uiStore, (s) => s.root)
      const bodyRef = React.useRef(null)
      const termRef = React.useRef(null)
      const dragCleanupRef = React.useRef(null)
      // id -> { session, host } - DOM nodes are created imperatively because xterm
      // owns its host element once mounted.
      const liveRef = React.useRef(new Map())
      // Plain DOM text, updated from the poll loop: a byte counter in React state
      // would re-render the drawer sixteen times a second.
      const diagRef = React.useRef(null)
      // Invalidates a spawn that is still waiting for a laid-out drawer when the
      // workspace changes or the drawer unmounts before its rAF chain finishes.
      const spawnTokenRef = React.useRef(0)

      const activate = React.useCallback((id) => {
        termStore.set({ activeId: id })
        for (const [key, entry] of liveRef.current) {
          if (key === id) {
            entry.host.style.display = ''
            entry.session.refit()
            entry.session.focus()
          } else {
            entry.host.style.display = 'none'
          }
        }
      }, [])

      const spawn = React.useCallback(() => {
        const token = ++spawnTokenRef.current
        const cwd = uiStore.get().root || ''
        if (!cwd) {
          setMessage(t('msg.noSessionRoot'))
          return
        }
        // xterm measures its cell from the container when it opens; a box that has
        // no size yet would poison that measurement for good (xterm.js#494). Wait
        // for a laid-out drawer instead - but never forever: a box that stays empty
        // means something upstream ate the drawer's layout (a broken stylesheet did
        // exactly that once), and an eternal "正在启动终端…" would hide it. After a
        // second the drawer says what it is waiting for, and any later size change
        // retries on its own.
        const DEADLINE = 60
        const attempt = (frames) => {
          if (token !== spawnTokenRef.current) return
          const body = bodyRef.current
          if (!body) return
          if (!body.offsetWidth || !body.offsetHeight) {
            if (frames >= DEADLINE) {
              termStore.set({ noBox: true })
              return
            }
            window.requestAnimationFrame(() => attempt(frames + 1))
            return
          }
          if (termStore.get().noBox) termStore.set({ noBox: false })
          const id = 't' + (++terminalSeq).toString(36)
          const host = document.createElement('div')
          host.className = 'dide-term-host'
          host.setAttribute('data-terminal', id)
          body.appendChild(host)
          const session = createTerminalSession(host, id, (phase, detail) => {
            const patch = { phase, detail }
            // A user terminal's title is its shell's name, which is also what the
            // tab chip shows for the other sessions.
            if (phase === 'live' && detail) patch.title = detail
            patchSession(id, patch)
          })
          let diagFrame = 0
          let diagBytes = 0
          let diagCols = 0
          let diagRows = 0
          const paintDiag = () => {
            diagFrame = 0
            if (termStore.get().activeId !== id) return
            const node = diagRef.current
            if (node) node.textContent = Math.round((diagBytes / 1024) * 10) / 10 + 'K ' + diagCols + 'x' + diagRows
          }
          session.diag = (bytes, cols, rows) => {
            diagBytes = bytes
            diagCols = cols
            diagRows = rows
            if (session.disposed || diagFrame) return
            diagFrame = window.requestAnimationFrame(paintDiag)
          }
          liveRef.current.set(id, { session, host })
          termStore.set({ sessions: [...termStore.get().sessions, { id, title: '', phase: 'starting', detail: '' }] })
          activate(id)
          void session.start(cwd)
        }
        attempt(0)
      }, [activate])

      const closeOne = React.useCallback((id) => {
        const entry = liveRef.current.get(id)
        if (!entry) return
        entry.session.dispose()
        if (entry.host.parentNode) entry.host.parentNode.removeChild(entry.host)
        liveRef.current.delete(id)
        const sessions = termStore.get().sessions.filter((row) => row.id !== id)
        const activeId = termStore.get().activeId === id ? (sessions.length ? sessions[sessions.length - 1].id : null) : termStore.get().activeId
        termStore.set({ sessions, activeId })
        if (activeId) activate(activeId)
      }, [activate])

      // Load xterm only when the drawer is first opened, and dispose sessions only
      // when the IDE (and therefore this component) unmounts. Closing the drawer
      // hides it without tearing down live shells.
      const [ready, setReady] = React.useState(false)
      const paletteKeyRef = React.useRef('')
      React.useEffect(() => {
        if (!term.open) return undefined
        let cancelled = false
        let idleId = 0
        let timer = 0
        const begin = () => {
          idleId = 0
          timer = 0
          if (cancelled) return
          loadXterm()
            .then(() => {
              if (!cancelled) {
                setReady(true)
                if (termStore.get().loadError) termStore.set({ loadError: '' })
              }
            })
            .catch((error) => {
              if (!cancelled) termStore.set({ loadError: String(error && error.message ? error.message : error) })
            })
        }
        // Do not load xterm and spawn PowerShell in the same commit that mounts
        // the IDE shell. An already-open drawer catches up on the next idle slot.
        if (typeof window.requestIdleCallback === 'function') {
          idleId = window.requestIdleCallback(begin, { timeout: 350 })
        } else {
          timer = window.setTimeout(begin, 32)
        }
        return () => {
          cancelled = true
          if (idleId && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleId)
          if (timer) window.clearTimeout(timer)
        }
      }, [term.open])
      React.useEffect(() => () => {
        spawnTokenRef.current += 1
        if (dragCleanupRef.current) dragCleanupRef.current()
        for (const entry of liveRef.current.values()) entry.session.dispose()
        liveRef.current.clear()
        if (bodyRef.current) bodyRef.current.textContent = ''
        termStore.set({ sessions: [], activeId: null })
      }, [])

      // A shell belongs to the workspace it was opened in. Switching folders
      // disposes the old PTYs and, if the drawer is visible, starts a fresh shell
      // in the new root; when the drawer is closed the next open does the same.
      const previousRootRef = React.useRef(workspaceRoot)
      React.useEffect(() => {
        const previous = previousRootRef.current
        previousRootRef.current = workspaceRoot
        if (previous === workspaceRoot) return
        spawnTokenRef.current += 1
        for (const entry of liveRef.current.values()) entry.session.dispose()
        liveRef.current.clear()
        if (bodyRef.current) bodyRef.current.textContent = ''
        termStore.set({ sessions: [], activeId: null, noBox: false })
        // The mount/ready effect below depends on workspaceRoot too and will
        // schedule exactly one replacement shell when the drawer is visible.
      }, [workspaceRoot])

      React.useEffect(() => {
        if (!ready || !term.open || !workspaceRoot) return undefined
        if (!liveRef.current.size) spawn()
        return undefined
      }, [ready, term.open, workspaceRoot, spawn])

      // Follow the app theme: the palette is read off the rendered surface, so a
      // light theme or a themed accent shows up here without a reload.
      React.useEffect(() => {
        if (!term.open) return undefined
        const apply = () => {
          if (typeof document !== 'undefined' && document.hidden) return
          const palette = readTerminalPalette(bodyRef.current)
          const key = JSON.stringify(palette)
          // xterm's theme option triggers a full renderer refresh; only assign it
          // when the resolved surface colours actually moved.
          if (key === paletteKeyRef.current) return
          paletteKeyRef.current = key
          for (const entry of liveRef.current.values()) entry.session.setPalette(palette)
        }
        apply()
        const timer = window.setInterval(apply, 5000)
        const onVisible = () => {
          if (typeof document !== 'undefined' && !document.hidden) apply()
        }
        document.addEventListener('visibilitychange', onVisible)
        return () => {
          window.clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
        }
      }, [term.open])

      // Hiding the drawer must not resize anything; showing it must.
      React.useEffect(() => {
        const id = term.activeId
        if (!term.open || !id) return undefined
        const entry = liveRef.current.get(id)
        if (entry) {
          entry.session.refit()
          if (typeof entry.session.kick === 'function') entry.session.kick()
        }
        return undefined
      }, [term.open, term.activeId])

      React.useEffect(() => {
        const onVisible = () => {
          if (typeof document === 'undefined' || document.hidden) return
          // Catch up every live session (not only the active one) as soon as the
          // page is visible again; each kick is one immediate poll, then adaptive
          // timing resumes.
          for (const entry of liveRef.current.values()) {
            if (typeof entry.session.kick === 'function') entry.session.kick()
          }
        }
        document.addEventListener('visibilitychange', onVisible)
        return () => document.removeEventListener('visibilitychange', onVisible)
      }, [])

      React.useEffect(() => {
        const body = bodyRef.current
        if (!term.open || !body || typeof window.ResizeObserver !== 'function') return undefined
        let frame = 0
        const observer = new window.ResizeObserver(() => {
          if (frame) return
          frame = window.requestAnimationFrame(() => {
            frame = 0
            const entry = liveRef.current.get(termStore.get().activeId)
            if (entry) {
              entry.session.resize()
              return
            }
            // No session yet and the box just gained a size: the reason for waiting is
            // gone, so start the shell without another click.
            if (termStore.get().noBox && body.offsetWidth && body.offsetHeight) {
              termStore.set({ noBox: false })
              spawn()
            }
          })
        })
        observer.observe(body)
        return () => {
          observer.disconnect()
          if (frame) window.cancelAnimationFrame(frame)
        }
      }, [term.open, spawn])

      const active = term.sessions.find((row) => row.id === term.activeId)

      const startDrag = (event) => {
        if (event.button !== undefined && event.button !== 0) return
        event.preventDefault()
        const startY = event.clientY
        const startHeight = termStore.get().height
        const room = Math.max(TERM_MIN, window.innerHeight - 220)
        let lastY = startY
        let frame = 0
        let finished = false
        const heightAt = (clientY) =>
          Math.round(Math.min(Math.max(startHeight - (clientY - startY), TERM_MIN), room))
        const apply = () => {
          frame = 0
          const next = heightAt(lastY)
          // Like the column resizers: touch the DOM during the drag and commit
          // the store once on release. Store updates re-render the whole drawer.
          if (termRef.current) termRef.current.style.height = next + 'px'
        }
        const move = (moveEvent) => {
          lastY = moveEvent.clientY
          if (!frame) frame = window.requestAnimationFrame(apply)
        }
        const up = () => {
          if (finished) return
          finished = true
          if (frame) {
            window.cancelAnimationFrame(frame)
            frame = 0
          }
          const next = heightAt(lastY)
          if (termRef.current) termRef.current.style.height = next + 'px'
          if (termStore.get().height !== next) termStore.set({ height: next })
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          window.removeEventListener('pointercancel', up)
          window.removeEventListener('blur', up)
          if (dragCleanupRef.current === up) dragCleanupRef.current = null
          persistTermState()
          const entry = liveRef.current.get(termStore.get().activeId)
          if (entry) entry.session.resize()
        }
        dragCleanupRef.current = up
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
        window.addEventListener('pointercancel', up)
        window.addEventListener('blur', up)
      }

      const note = () => {
        if (term.loadError) return t('term.failed', { error: String(term.loadError) })
        if (term.noBox) return t('term.noBox')
        if (!active) return t('term.starting')
        if (active.phase === 'failed') return t('term.failed', { error: String(active.detail || '') })
        if (active.phase === 'exited') return t('term.exited')
        if (active.phase === 'live') return String(active.detail || active.title || '')
        return t('term.starting')
      }

      return h(
        'div',
        {
          className: 'dide-term',
          'data-dide-term': '1',
          ref: termRef,
          // Hidden rather than unmounted: the shells and their emulators stay alive
          // while the drawer is closed.
          style: { height: (Number(term.height) || TERM_DEFAULT) + 'px', display: term.open ? '' : 'none' },
        },
        h('div', { className: 'dide-term-grip', onPointerDown: startDrag, title: t('term.resizeHint') }),
        h(
          'div',
          { className: 'dide-term-head' },
          h('span', { className: 'dide-term-title' }, t('term.title')),
          h(
            'div',
            { className: 'dide-term-tabs' },
            term.sessions.map((row) =>
              h(
                'span',
                {
                  key: row.id,
                  className: 'dide-term-tab' + (row.id === term.activeId ? ' is-active' : ''),
                  title: row.title || t('term.untitled'),
                  onClick: () => activate(row.id),
                },
                h('span', { className: 'dide-term-tab-label' }, row.title || t('term.untitled')),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dide-term-tab-close',
                    title: t('term.closeOne'),
                    onClick: (event) => {
                      if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                      closeOne(row.id)
                    },
                  },
                  '×',
                ),
              ),
            ),
          ),
          h('span', { className: 'dide-term-note' }, note()),
          h('span', { className: 'dide-term-diag', ref: diagRef }),
          h('span', { className: 'dide-term-spacer' }),
          h(
            'button',
            { type: 'button', className: 'dide-term-btn', title: t('term.newHint'), onClick: () => spawn() },
            t('term.new'),
          ),
          h(
            'button',
            { type: 'button', className: 'dide-term-btn', title: t('term.closeHint'), onClick: () => toggleTerminal(false) },
            t('term.close'),
          ),
        ),
        h('div', { className: 'dide-term-body', ref: bodyRef }),
      )
    }

    function toggleTerminal(next) {
      const open = next === undefined ? !termStore.get().open : Boolean(next)
      termStore.set({ open })
      persistTermState()
      return open
    }

    function TerminalToggleButton() {
      const open = useStore(termStore, (s) => s.open)
      return h(
        'button',
        {
          type: 'button',
          className: 'dide-top-btn' + (open ? ' dide-top-btn-primary' : ''),
          title: t('term.hint'),
          onClick: () => void toggleTerminal(),
        },
        t('term.title'),
      )
    }

    /* -------------------------------------------------------------------- css */

    const CSS = `
/* Local palette layer: every value comes from a real app token (see the Theme
   inspect provider), with color-mix only where a derived shade is needed, so
   light and dark themes both work. */
.dide-root,.dide-toggle{
  --dide-accent:var(--dsw-alias-brand-primary,#4c8dff);
  --dide-label:var(--dsw-alias-label-primary,#e8eaed);
  --dide-label-2:var(--dsw-alias-label-secondary,#b9bec7);
  --dide-label-3:color-mix(in srgb,var(--dsw-alias-label-secondary,#b9bec7) 76%,transparent);
  --dide-ink-3:color-mix(in srgb,var(--dsw-alias-label-primary,#e8eaed) 28%,transparent);
  --dide-ink-4:color-mix(in srgb,var(--dsw-alias-label-primary,#e8eaed) 15%,transparent);
  --dide-plate:color-mix(in srgb,var(--dsw-alias-label-primary,#e8eaed) 4%,transparent);
  --dide-border:var(--dide-ink-4);
  --dide-border-2:var(--dide-ink-3);
  --dide-surface:var(--dsw-alias-bg-layer-1,#1a1d23);
  --dide-surface-2:var(--dsw-alias-bg-layer-2,#15181d);
  --dide-hover:color-mix(in srgb,var(--dsw-alias-label-primary,#e8eaed) 6%,transparent);
  --dide-hover-2:color-mix(in srgb,var(--dsw-alias-label-primary,#e8eaed) 11%,transparent)
}
.dide-root{--dide-check:rgba(127,127,127,.10);
  /* One shared palette for the right-hand chrome: the minimap strip, its
     viewport box and the custom scrollbar read the same values, and both strips
     stay transparent so the editor background shows through with no divider. */
  --dide-rail-line:var(--dide-ink-4);
  --dide-rail-fill:rgba(226,230,236,.10);--dide-rail-edge:rgba(226,230,236,.22);
  --dide-rail-fill-live:rgba(226,230,236,.18);--dide-rail-edge-live:rgba(226,230,236,.30);
  --dide-mono:'Cascadia Code','Cascadia Mono',Consolas,'Microsoft YaHei','Microsoft YaHei UI','PingFang SC',monospace;
  position:fixed;inset:var(--dsh-windows-titlebar-height,0px) 0 0 0;z-index:60;display:flex;flex-direction:column;
  background:var(--dsw-alias-bg-base,#101216);color:var(--dide-label);font-family:inherit;font-size:13px;line-height:1.5;
  -webkit-font-smoothing:antialiased}
.dide-topbar{display:flex;align-items:center;gap:9px;padding:0 10px 0 12px;height:34px;flex:none;
  border-bottom:1px solid var(--dide-border);background:var(--dide-surface-2)}
.dide-brand{font-weight:600;font-size:11.5px;letter-spacing:.6px;color:var(--dide-label);
  padding:2px 6px;border-radius:5px;background:var(--dide-hover)}
/* Same chip as .dide-top-btn (border, radius, padding, colour) so the path and
   the folder button read as one control row; it only differs by being wider and
   editable on click. Transparent fill - no white plate behind the path. */
.dide-root-path{display:inline-flex;align-items:center;flex:0 1 auto;min-width:0;max-width:50%;
  padding:3px 9px;border:1px solid var(--dide-border);border-radius:6px;background:transparent;
  color:var(--dide-label-2);font-family:inherit;font-size:12px;line-height:1.35;cursor:text;text-align:left;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.dide-root-path:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-root-input{flex:0 1 auto;max-width:62%;min-width:240px;padding:3px 8px;border-radius:6px;
  border:1px solid var(--dide-accent);background:var(--dide-surface-2);color:var(--dide-label);
  font-family:inherit;font-size:12px;line-height:1.35;outline:none}
.dide-topbar-spacer{flex:1}
.dide-top-btn{display:inline-flex;align-items:center;flex:none;gap:5px;background:transparent;border:1px solid var(--dide-border);
  color:var(--dide-label-2);border-radius:6px;padding:3px 9px;font-size:12px;font-family:inherit;cursor:pointer;line-height:1.35}
.dide-top-btn:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-top-btn-primary{border-color:var(--dide-accent);color:var(--dide-accent)}
.dide-top-btn-primary:hover{background:color-mix(in srgb,var(--dide-accent) 16%,transparent);color:var(--dide-accent)}
.dide-top-btn-quiet{gap:5px}
.dide-top-btn-close:hover{border-color:var(--dide-border-2)}
.dide-kbd{font:inherit;font-size:10.5px;line-height:1;padding:2px 4px;border-radius:4px;
  border:1px solid var(--dide-border);color:var(--dide-label-3)}
.dide-picker-mask{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;
  background:rgba(0,0,0,.30)}
.dide-picker{width:min(560px,86vw);max-height:72vh;display:flex;flex-direction:column;gap:9px;padding:14px;
  border-radius:10px;border:1px solid var(--dide-border-2);background:var(--dide-surface);
  box-shadow:0 20px 56px rgba(0,0,0,.38)}
.dide-picker-head{font-size:12.5px;font-weight:600;color:var(--dide-label)}
.dide-picker-input{width:100%;box-sizing:border-box;padding:5px 8px;border-radius:6px;border:1px solid var(--dide-border);
  background:var(--dide-surface-2);color:var(--dide-label);font-family:inherit;font-size:12px;outline:none}
.dide-picker-input:focus{border-color:var(--dide-accent)}
.dide-picker-list{flex:1;min-height:190px;max-height:46vh;overflow:auto;border:1px solid var(--dide-border);
  border-radius:6px;padding:4px}
.dide-picker-row{padding:5px 8px;border-radius:5px;font-size:12.5px;color:var(--dide-label-2);
  cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dide-picker-row:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-picker-note{padding:8px;font-size:12px;color:var(--dide-label-3)}
.dide-picker-foot{display:flex;align-items:center;gap:8px}
.dide-picker-current{flex:1;min-width:0;font-size:11.5px;color:var(--dide-label-3);overflow:hidden;
  text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums}
.dide-ws{display:flex;flex-direction:column}
.dide-ws-row{display:flex;align-items:center;gap:6px;padding:5px 6px;border-radius:5px}
.dide-ws-row:hover{background:var(--dide-hover)}
.dide-ws-row-current{background:color-mix(in srgb,var(--dide-accent) 10%,transparent)}
.dide-ws-toggle{display:inline-flex;align-items:center;justify-content:center;flex:none;width:18px;height:18px;padding:0;
  border:none;border-radius:4px;background:transparent;color:var(--dide-label-3);cursor:pointer;transition:transform .12s ease}
.dide-ws-toggle.is-open{transform:rotate(90deg);color:var(--dide-label-2)}
.dide-ws-toggle:hover{background:var(--dide-hover-2);color:var(--dide-label)}
.dide-ws-main{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1;cursor:pointer}
.dide-ws-title{font-size:12.5px;color:var(--dide-label);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dide-ws-path{font-size:11px;color:var(--dide-label-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  font-variant-numeric:tabular-nums}
.dide-ws-count{flex:none;font-size:11px;color:var(--dide-label-3);font-variant-numeric:tabular-nums}
.dide-ws-sessions{display:flex;flex-direction:column;gap:1px;padding:2px 0 6px 24px}
.dide-ws-session{display:flex;align-items:center;gap:8px;padding:4px 8px;border-radius:5px;cursor:pointer;
  font-size:12px;color:var(--dide-label-2)}
.dide-ws-session:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-ws-session.is-current{background:color-mix(in srgb,var(--dide-accent) 10%,transparent);color:var(--dide-label)}
.dide-ws-session-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dide-ws-session-time{flex:none;font-size:11px;color:var(--dide-label-3);font-variant-numeric:tabular-nums}
.dide-main{flex:1;display:flex;min-height:0}
/* Narrow window: the middle column must never fall under a third of the width.
   The widths themselves are computed in compactWidths(); the class only relaxes
   the panes so those numbers are what the browser lays out. */
.dide-main-compact .dide-pane{min-width:0}
.dide-pane{display:flex;flex-direction:column;min-height:0;min-width:0}
.dide-pane-left{flex:none;background:var(--dide-surface-2)}
.dide-pane-mid{flex:1;background:var(--dsw-alias-bg-base,#101216)}
.dide-pane-right{flex:none;background:var(--dsw-alias-bg-base,#101216)}
.dide-resizer{flex:none;width:7px;cursor:col-resize;background:transparent;position:relative;flex-shrink:0}
.dide-resizer-grip{display:block;width:1px;height:100%;margin:0 auto;border-radius:1px;
  background:var(--dide-border);transition:background .12s ease,width .12s ease}
.dide-resizer:hover .dide-resizer-grip,.dide-resizer:active .dide-resizer-grip{background:var(--dide-accent);width:2px}
.dide-find{display:flex;align-items:center;gap:8px;flex:none;width:100%;box-sizing:border-box;padding:5px 10px;
  border-bottom:1px solid var(--dide-border);background:var(--dide-surface-2)}
.dide-find-input{flex:1 1 240px;width:auto;min-width:80px;padding:4px 8px;border-radius:5px;font-size:12px;font-family:inherit;
  border:1px solid var(--dide-border);background:transparent;outline:none;color:var(--dide-label)}
.dide-find-input:focus{border-color:var(--dide-accent)}
.dide-find-input:disabled{opacity:.55}
.dide-find-wrap{display:flex;flex-direction:column;flex:none;width:100%;background:var(--dide-surface-2);
  border-bottom:1px solid var(--dide-border)}
.dide-find-wrap > .dide-find{border-bottom:none;background:transparent}
.dide-find-wrap > .dide-find + .dide-find{border-top:1px solid var(--dide-border)}
.dide-replace{padding-left:34px}
.dide-find-toggle{padding:3px 8px;border-radius:5px;border:1px solid transparent;background:transparent;
  color:var(--dide-label-3);font-family:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap}
.dide-find-toggle:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-find-toggle.is-on{color:var(--dide-accent);border-color:var(--dide-accent);
  background:color-mix(in srgb,var(--dide-accent) 14%,transparent)}
.dide-find-btn{padding:3px 9px;border-radius:5px;border:1px solid var(--dide-border);background:transparent;
  color:var(--dide-label-2);font-family:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap}
.dide-find-btn:hover:not(:disabled){background:var(--dide-hover);color:var(--dide-label)}
.dide-find-btn:disabled{opacity:.45;cursor:default}
.dide-goto-input{flex:1 1 260px;max-width:360px}
.dide-find-count{font-size:11.5px;color:var(--dide-label-3);min-width:46px;text-align:right;font-variant-numeric:tabular-nums}
.dide-find-case{display:inline-flex;align-items:center;gap:3px;font-size:11px;cursor:pointer;color:var(--dide-label-3)}
.dide-find-case input{margin:0}
.dide-mark{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#e6b450) 34%,transparent);color:inherit;border-radius:2px}
.dide-find-prev .dide-icon{transform:rotate(-90deg)}
.dide-find-next .dide-icon{transform:rotate(90deg)}
.dide-files{display:flex;flex-direction:column;min-height:0;flex:1;position:relative}
.dide-files-head{display:flex;align-items:center;gap:2px;padding:7px 8px 5px 10px}
.dide-files-title{font-weight:600;font-size:11.5px;letter-spacing:.3px;overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap;flex:1;color:var(--dide-label-2);text-transform:none}
.dide-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;border:none;border-radius:5px;
  background:transparent;color:var(--dide-label-3);cursor:pointer}
.dide-icon-btn:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-icon-btn-on{color:var(--dide-accent)}
.dide-icon-btn-strong{color:var(--dide-accent)}
.dide-search-box{display:flex;align-items:center;gap:6px;margin:0 8px;padding:4px 8px;border-radius:6px;
  border:1px solid var(--dide-border);color:var(--dide-label-3)}
.dide-search-box:focus-within{border-color:var(--dide-accent)}
.dide-search-input{flex:1;min-width:0;background:transparent;border:none;outline:none;color:var(--dide-label);font-size:12px;font-family:inherit}
.dide-search-input::placeholder{color:var(--dide-label-3)}
.dide-files-body{flex:1;min-height:0;display:flex;flex-direction:column}
.dide-tree-wrap{flex:1;min-height:0;display:flex;position:relative}
.dide-splitter{flex:none;height:7px;position:relative;cursor:row-resize;background:var(--dide-surface-2);touch-action:none}
.dide-splitter::after{content:'';position:absolute;left:0;right:0;top:3px;height:1px;background:var(--dide-border);
  transition:background .12s ease,height .12s ease,top .12s ease}
.dide-splitter:hover::after{background:var(--dide-accent);height:2px;top:2px}
.dide-results-pane{min-height:0;display:flex;overflow:hidden;background:var(--dide-surface-2)}
.dide-tree{flex:1;min-width:0;overflow:auto;padding:2px 6px 12px;scrollbar-width:none}
.dide-tree::-webkit-scrollbar{width:0;height:0}
.dide-row{display:flex;align-items:center;gap:4px;height:23px;border-radius:5px;cursor:pointer;white-space:nowrap;overflow:hidden}
.dide-row:hover{background:var(--dide-hover)}
.dide-row:focus-visible{outline:1px solid var(--dide-accent);outline-offset:-1px;background:var(--dide-hover)}
/* Reveal-in-tree flash: the row is scrolled into view and briefly tinted. */
.dide-row.is-flash{background:color-mix(in srgb,var(--dide-accent) 26%,transparent);transition:background .18s ease}
.dide-row-active{background:color-mix(in srgb,var(--dide-accent) 20%,transparent)}
.dide-row-active .dide-row-name{color:var(--dide-label)}
.dide-caret{display:inline-flex;transition:transform .12s ease;color:var(--dide-label-3)}
.dide-caret-open{transform:rotate(90deg)}
.dide-caret-hidden{visibility:hidden}
.dide-row-icon{display:inline-flex;color:var(--dide-label-3)}
.dide-row-name{overflow:hidden;text-overflow:ellipsis;font-size:12.5px;color:var(--dide-label-2)}
.dide-row-loading{color:var(--dide-label-3)}
.dide-results-inner{display:flex;flex-direction:column;flex:1;min-height:0}
.dide-results-scroll{flex:1;min-height:0;overflow:auto;padding:4px 6px 6px;
  scrollbar-width:thin;scrollbar-color:var(--dide-ink-4) transparent}
.dide-results-scroll::-webkit-scrollbar{width:8px}
.dide-results-scroll::-webkit-scrollbar-thumb{background:var(--dide-ink-4);border-radius:4px}
.dide-results-scroll::-webkit-scrollbar-track{background:transparent}
.dide-search-meta{flex:none;font-size:11px;color:var(--dide-label-3);padding:6px 4px;background:var(--dide-surface-2);
  border-bottom:1px solid var(--dide-border)}
.dide-hit{padding:4px 6px;border-radius:5px;cursor:pointer}
.dide-hit:hover{background:var(--dide-hover)}
.dide-hit-line{font-size:11px;color:var(--dide-label-3)}
.dide-hit-text{font-family:var(--dide-mono);font-size:11.5px;color:var(--dide-label-2);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dide-editor{display:flex;flex-direction:column;min-height:0;flex:1}
.dide-editor-body{flex:1;min-height:0;min-width:0;position:relative;display:flex;flex-direction:column;isolation:isolate}
.dide-view-layer{flex:1;min-height:0;min-width:0;display:flex;flex-direction:column;position:relative;z-index:2;
  background:var(--dsw-alias-bg-base,#101216)}
/* Open PDF viewers stay full-size underneath instead of display:none: Chromium's
   built-in viewer resets its internal scroll when its frame is hidden/remounted. */
.dide-pdf-layer{position:absolute;inset:0;z-index:1;display:flex;min-width:0;min-height:0;pointer-events:none;background:var(--dsw-alias-bg-base,#101216)}
.dide-pdf-layer.is-on{z-index:4;pointer-events:auto}
.dide-tabs-row{display:flex;align-items:center;flex:none;flex-wrap:nowrap;overflow:hidden;
  border-bottom:1px solid var(--dide-border)}
.dide-tabs{display:flex;align-items:center;gap:2px;min-height:34px;padding:0 6px;flex:1;min-width:0;
  overflow-x:auto;overflow-y:hidden;scrollbar-width:none}
.dide-tabs::-webkit-scrollbar{height:0}
.dide-tab{display:flex;align-items:center;gap:5px;padding:4px 6px 4px 8px;border-radius:6px 6px 0 0;cursor:pointer;
  color:var(--dide-label-2);font-size:12.5px;max-width:220px;border:1px solid transparent;border-bottom:none}
.dide-tab:hover{background:var(--dide-hover)}
.dide-tab-active{background:var(--dide-hover);color:var(--dide-label);border-color:var(--dide-border)}
.dide-tab-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dide-dirty-dot{width:6px;height:6px;border-radius:50%;background:var(--dide-accent);flex:none}
.dide-tab-close{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;padding:0;border:none;border-radius:4px;
  background:transparent;color:inherit;opacity:.55;cursor:pointer}
.dide-tab-close:hover{opacity:1;background:var(--dide-hover-2)}
.dide-tabs-actions{flex:0 0 auto;display:flex;align-items:center;gap:2px;padding:0 6px 0 8px;
  border-left:1px solid var(--dide-border);background:var(--dsw-alias-bg-base,transparent)}
.dide-edit-wrap{flex:1;display:flex;min-height:0;overflow:hidden}
.dide-gutter{flex:none;position:relative;overflow:hidden;padding:8px 8px 8px 12px;text-align:right;contain:layout paint style;
  font-family:var(--dide-mono);font-size:12.5px;line-height:20px;
  text-rendering:optimizeSpeed;font-variant-ligatures:none;
  color:var(--dide-label-3);user-select:none}
.dide-gutter-inner{will-change:transform}
.dide-gutter-line{height:20px}
.dide-code{flex:1;min-width:0;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);overflow:hidden;position:relative}
.dide-code > .dide-hl,.dide-code > .dide-textarea{grid-area:1/1;min-width:0;min-height:0;width:auto;height:auto;
  margin:0;padding:8px 12px;border:none;outline:none;resize:none;overflow:auto;background:transparent;
  font-family:var(--dide-mono);
  font-size:12.5px;line-height:20px;tab-size:2;white-space:pre;
  text-rendering:optimizeSpeed;font-variant-ligatures:none}
.dide-code > .dide-hl{overflow:hidden;padding:0}
.dide-hl{pointer-events:none;scrollbar-width:none;overflow:hidden;position:relative;contain:layout paint style}
.dide-hl::-webkit-scrollbar{width:0;height:0}
.dide-hl-move{width:max-content;min-width:100%;padding:8px 12px;box-sizing:border-box;white-space:pre;will-change:transform}
.dide-hl-line{height:20px;white-space:pre}
/* Reading surface: one native scroller. Only the visible band of rows is in
   the DOM and the content's vertical padding stands in for every row outside
   it, so the compositor scrolls already-painted rows without waiting for a
   scroll handler to move a second layer. Same font metrics as the textarea. */
.dide-read{grid-area:1/1;min-width:0;min-height:0;overflow:auto;position:relative;background:transparent;outline:none;
  font-family:var(--dide-mono);font-size:12.5px;line-height:20px;tab-size:2;white-space:pre;
  text-rendering:optimizeSpeed;font-variant-ligatures:none;color:var(--dide-label);
  contain:layout paint style;overscroll-behavior:contain}
.dide-read-content{width:max-content;box-sizing:border-box;padding:8px 12px;white-space:pre}
.dide-read-row{height:20px;white-space:pre}
.dide-read ::selection{background:color-mix(in srgb,var(--dide-accent) 34%,transparent);color:inherit}
.dide-textarea-hidden{display:none}
.dide-code > .dide-textarea.dide-textarea-visible{color:var(--dide-label);-webkit-text-fill-color:currentColor}
/* Go-to-definition landing: a translucent accent band over the target line
   that fades out, while the browser's own selection highlights the identifier
   itself (DOM Range in reading mode, textarea selection in editing mode). */
.dide-reveal-flash{position:absolute;left:0;right:10px;height:20px;pointer-events:none;
  border-radius:2px;background:color-mix(in srgb,var(--dide-accent) 24%,transparent);
  box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dide-accent) 38%,transparent);
  animation:dide-reveal-flash 1.5s ease-out forwards}
@keyframes dide-reveal-flash{0%{opacity:1}65%{opacity:1}100%{opacity:0}}
/* Editor scrollbars are the scrollers' own native bars: the browser paints and
   drags the thumb with the scroll offset, so it can never step or oscillate
   behind the content. They live in the 10px gutter the JS rail used to own
   (the rail is no longer rendered in the editor), are quiet until the pane is
   hovered or focused, and match the minimap's palette. */
.dide-read::-webkit-scrollbar,.dide-textarea::-webkit-scrollbar{width:10px;height:0}
.dide-read::-webkit-scrollbar-track,.dide-textarea::-webkit-scrollbar-track{background:transparent}
.dide-read::-webkit-scrollbar-corner,.dide-textarea::-webkit-scrollbar-corner{background:transparent}
.dide-read::-webkit-scrollbar-thumb,.dide-textarea::-webkit-scrollbar-thumb{
  background:transparent;border:2px solid transparent;border-radius:6px;background-clip:padding-box}
.dide-read:hover::-webkit-scrollbar-thumb,.dide-read:focus::-webkit-scrollbar-thumb,
.dide-textarea:hover::-webkit-scrollbar-thumb,.dide-textarea:focus::-webkit-scrollbar-thumb{
  background:var(--dide-rail-fill-live);border:2px solid transparent;background-clip:padding-box}
.dide-read::-webkit-scrollbar-thumb:hover,.dide-textarea::-webkit-scrollbar-thumb:hover{
  background:var(--dide-rail-edge-live)}
.dide-banner-quiet{color:var(--dide-label-3)}
.dide-textarea{color:transparent;-webkit-text-fill-color:transparent;caret-color:var(--dide-label)}
.dide-textarea::selection{background:color-mix(in srgb,var(--dide-accent) 34%,transparent)}
.dide-preview-wrap{flex:1;min-height:0;overflow:auto}
.dide-preview{margin:0;padding:8px 12px;font-family:var(--dide-mono);font-size:12.5px;line-height:20px}
.dide-line{display:flex;gap:12px}
.dide-ln{flex:none;width:38px;text-align:right;color:var(--dide-label-3);user-select:none}
.dide-lc{white-space:pre-wrap;word-break:break-word}
/* VSCode default palettes; the renderer reports which one is live. */
.dide-root[data-dide-theme="dark"]{
  --dide-tk-str:#ce9178;--dide-tk-com:#6a9955;--dide-tk-num:#b5cea8;--dide-tk-kw:#c586c0;
  --dide-tk-fn:#dcdcaa;--dide-tk-tag:#569cd6;--dide-tk-attr:#9cdcfe;--dide-tk-var:#9cdcfe;
  --dide-tk-type:#4ec9b0;--dide-tk-builtin:#4fc1ff;--dide-tk-const:#569cd6;--dide-tk-prop:#9cdcfe;
  --dide-tk-meta:#dcdcaa;
  --dide-rail-fill:rgba(226,230,236,.10);--dide-rail-edge:rgba(226,230,236,.22);
  --dide-rail-fill-live:rgba(226,230,236,.18);--dide-rail-edge-live:rgba(226,230,236,.30)
}
.dide-root[data-dide-theme="light"]{
  --dide-tk-str:#a31515;--dide-tk-com:#008000;--dide-tk-num:#098658;--dide-tk-kw:#af00db;
  --dide-tk-fn:#795e26;--dide-tk-tag:#800000;--dide-tk-attr:#e50000;--dide-tk-var:#0070c1;
  --dide-tk-type:#267f99;--dide-tk-builtin:#0070c1;--dide-tk-const:#0000ff;--dide-tk-prop:#001080;
  --dide-tk-meta:#795e26;
  --dide-rail-fill:rgba(60,66,78,.09);--dide-rail-edge:rgba(60,66,78,.22);
  --dide-rail-fill-live:rgba(60,66,78,.16);--dide-rail-edge-live:rgba(60,66,78,.30)
}
.dide-tk-str{color:var(--dide-tk-str)}.dide-tk-com{color:var(--dide-tk-com);font-style:italic}
.dide-tk-num{color:var(--dide-tk-num)}.dide-tk-kw{color:var(--dide-tk-kw)}
.dide-tk-fn{color:var(--dide-tk-fn)}.dide-tk-tag{color:var(--dide-tk-tag)}
.dide-tk-attr{color:var(--dide-tk-attr)}.dide-tk-var{color:var(--dide-tk-var)}
.dide-tk-type{color:var(--dide-tk-type)}.dide-tk-builtin{color:var(--dide-tk-builtin)}
.dide-tk-const{color:var(--dide-tk-const)}.dide-tk-prop{color:var(--dide-tk-prop)}
.dide-tk-meta{color:var(--dide-tk-meta)}
.dide-chat{display:flex;flex-direction:column;min-height:0;flex:1;position:relative}
.dide-chat-body{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;padding-top:2px}
.dide-chat-foot{flex:none;display:flex;flex-direction:column;min-height:0;
  border-top:1px solid var(--dide-border);background:var(--dsw-alias-bg-base,transparent)}
.dide-chat-foot:empty,.dide-chat-body:empty{display:none}
/* New-session state: the hero lives inside the composer seat, so the seat takes
   the whole pane and centres itself instead of splitting it with an empty body. */
.dide-chat-blank .dide-chat-body{display:none}
.dide-chat-blank .dide-chat-foot{flex:1;min-height:0;justify-content:safe center;border-top:none}
[data-dsh-ide-moved="content"]{position:relative!important;inset:auto!important;width:100%!important;max-width:100%!important;
  height:100%!important;max-height:none!important;flex:1 1 auto!important;min-height:0!important;margin:0!important;
  padding:0!important;border:none!important;border-radius:0!important;box-shadow:none!important;transform:none!important;
  overflow:hidden!important;background:transparent!important}
[data-dsh-ide-moved="content"] [data-conversation-scroll]{min-height:0!important;overflow-y:auto!important;overflow-x:hidden!important}
/* The native chat reserves its bottom arrow above an in-scrollport composer.
   This IDE moves the composer into its own footer below the transcript, so the
   scrollport already ends above the input card: adding --dsh-composer-height a
   second time left the arrow floating ~150px too high. DSH's CSS-module class
   carries a build hash (the stable suffix is _toBottomSlot). */
[data-dsh-ide-moved="content"] [class*="_toBottomSlot"]{bottom:12px!important}
[data-dsh-ide-moved="composer"]{position:static!important;inset:auto!important;width:100%!important;max-width:100%!important;
  height:auto!important;max-height:none!important;min-height:0!important;margin:0!important;border:none!important;
  box-shadow:none!important;transform:none!important;background:transparent!important;
  /* The app lays the composer out as a flow box; the seat kept its flex layout
     after the move, so the card shrank to fit-content (~380px). Force stacking
     and let children fill, capped so it still looks like the app's composer. */
  display:block!important}
[data-dsh-ide-moved="composer"] > *{width:100%!important;max-width:720px!important;
  margin-left:auto!important;margin-right:auto!important}
.dide-status{display:flex;align-items:center;gap:16px;height:26px;flex:none;padding:0 14px;font-size:11.5px;
  color:var(--dide-label-3);border-top:1px solid var(--dide-border);background:var(--dide-surface-2);
  font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden}
.dide-status-group{display:flex;align-items:center;gap:14px;overflow:hidden}
.dide-status-group-right{margin-left:auto}
.dide-status-item{color:var(--dide-label-3)}
.dide-status-spacer{flex:1}
.dide-status-sep{color:var(--dide-border-2);user-select:none}
.dide-status-strong{color:var(--dide-label-2)}
.dide-status-msg{color:var(--dide-label-3);overflow:hidden;text-overflow:ellipsis;max-width:220px}
.dide-undo{flex:none;height:18px;padding:0 7px;border:1px solid var(--dide-border,#3a3a3a);border-radius:5px;background:transparent;color:var(--dide-label-2);font-size:11px;cursor:pointer}
.dide-undo:hover{background:var(--dide-hover);color:var(--dide-label)}
/* Transparent on purpose: the minimap and the scrollbar share the editor's own
   background, so no plate tint and no divider between them - the two strips read
   as one continuous rail, and only their contents (glyphs, box, thumb) show. */
.dide-minimap{flex:none;width:56px;order:2;position:relative;overflow:hidden;cursor:pointer;touch-action:none;align-self:flex-start;
  border-left:1px solid var(--dide-rail-line);
  background:transparent;
  transition:border-color .2s ease,opacity .5s ease}
.dide-minimap.is-dim{opacity:.55}
.dide-minimap:hover{border-left-color:var(--dide-rail-edge)}
.dide-minimap-canvas{display:block;width:100%;height:100%;touch-action:none}
.dide-pane-mid,.dide-edit-wrap{min-width:0;overflow:hidden}
.dide-pane-mid{overflow:visible}
.dide-editor{position:relative;overflow:visible}
/* The scrollbar is a flex sibling of the code column, not an absolute overlay:
   it owns its 10px column, so the rail hugs the pane divider instead of drawing
   over it, and it reuses the minimap's palette down to the same pixels. */
.dide-vscroll{position:relative;flex:none;order:3;align-self:stretch;width:10px;
  background:transparent;border:none;cursor:pointer;touch-action:none;overflow:hidden;
  /* Quiet until the content actually moves: fade in on scroll, fade out 2.6s
     after the last tick so both panes behave the same way. */
  opacity:0;pointer-events:none;transition:opacity .45s ease}
.dide-vscroll.is-live{opacity:1;pointer-events:auto}
.dide-vscroll-thumb{position:absolute;left:1px;right:1px;border-radius:4px;
  background:var(--dide-rail-fill);border:1px solid var(--dide-rail-edge);
  transition:background .15s ease,border-color .15s ease,opacity .2s ease}
.dide-vscroll.is-live .dide-vscroll-thumb,.dide-vscroll:hover .dide-vscroll-thumb{
  background:var(--dide-rail-fill-live);border-color:var(--dide-rail-edge-live)}
/* The divider hairline sits on the mid pane's edge, so the scrollbar rail ends
   where the line begins instead of leaving a 3px gap. */
.dide-resizer-right .dide-resizer-grip{margin:0 auto 0 0}
.dide-image-wrap{flex:1;min-height:0;overflow:hidden;position:relative;display:flex;align-items:center;justify-content:center;
  background-image:
    linear-gradient(45deg,var(--dide-check) 25%,transparent 25%,transparent 75%,var(--dide-check) 75%),
    linear-gradient(45deg,var(--dide-check) 25%,transparent 25%,transparent 75%,var(--dide-check) 75%);
  background-size:22px 22px;
  background-position:var(--pan-x,0px) var(--pan-y,0px),calc(var(--pan-x,0px) + 11px) calc(var(--pan-y,0px) + 11px);
  background-color:var(--dsw-alias-bg-base,transparent)}
.dide-image{max-width:100%;max-height:100%;object-fit:contain;image-rendering:auto;user-select:none}
.dide-image-wrap-zoom{align-items:center;justify-content:center;cursor:grab}
.dide-image-wrap-zoom:active{cursor:grabbing}
.dide-zoom-bar{position:absolute;right:12px;bottom:12px;display:flex;align-items:center;gap:2px;padding:3px 4px;
  border-radius:8px;border:1px solid var(--dide-border);background:var(--dsw-alias-bg-layer-1);box-shadow:0 4px 14px rgba(0,0,0,.14)}
.dide-zoom-label{min-width:40px;text-align:center;font-size:11.5px;color:var(--dide-label-2);font-variant-numeric:tabular-nums}
.dide-zoom-fit{padding:2px 7px;border:none;border-radius:5px;background:transparent;color:var(--dide-label-2);
  font-family:inherit;font-size:11.5px;cursor:pointer}
.dide-zoom-fit:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-binary{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;
  color:var(--dide-label-3);background:var(--dsw-alias-bg-base,transparent)}
.dide-binary svg{width:26px;height:26px;opacity:.6}
.dide-binary-title{font-size:13px;color:var(--dide-label-2)}
.dide-binary-sub{font-size:11.5px;color:var(--dide-label-3)}
/* PDF: the renderer's own viewer fills the pane. The frame is absolutely
   positioned so nothing about the parent's layout can shrink it - the viewer
   measures its viewport from the CSS box at load time and keeps it. */
.dide-pdf{flex:1 1 auto;min-height:0;min-width:0;position:relative;display:block;background:var(--dide-surface-2)}
.dide-pdf-frame{position:absolute;inset:0;width:100%;height:100%;border:none;display:block;
  background:var(--dide-surface-2);color-scheme:light}
.dide-pdf-bar{z-index:3}
.dide-zoom-fit.is-on{background:var(--dide-hover);color:var(--dide-label);font-weight:600}
/* HTML preview: a real browser frame fills the pane, with its own document
   styles and scripts isolated inside the sandboxed origin. */
.dide-html{flex:1 1 auto;min-height:0;min-width:0;position:relative;display:block;
  background:#fff;overflow:hidden}
.dide-html-frame{position:absolute;inset:0;width:100%;height:100%;border:none;display:block;
  background:#fff;color-scheme:light}
/* The Aa toggle: same box as the icon buttons, text instead of a glyph. */
/* Word: read-only rendering of the blocks the Host extracted. */
.dide-docx{flex:1;min-height:0;overflow:auto;padding:20px 30px 60px;color:var(--dide-label)}
.dide-docx-page{max-width:820px;margin:0 auto;font-size:13.5px;line-height:1.78}
.dide-docx-block{margin:0 0 10px;white-space:pre-wrap;word-break:break-word}
.dide-docx-title{margin:0 0 14px;font-size:1.9em;font-weight:700;line-height:1.3}
.dide-docx-subtitle{margin:-6px 0 16px;font-size:1.05em;color:var(--dide-label-2)}
.dide-docx-h1{margin:24px 0 10px;font-size:1.55em;font-weight:650;line-height:1.35}
.dide-docx-h2{margin:20px 0 9px;font-size:1.32em;font-weight:650;line-height:1.35}
.dide-docx-h3{margin:18px 0 8px;font-size:1.16em;font-weight:650}
.dide-docx-h4{margin:16px 0 7px;font-size:1.04em;font-weight:650}
.dide-docx-h5,.dide-docx-h6{margin:14px 0 6px;font-size:1em;font-weight:650;color:var(--dide-label-2)}
.dide-docx-li{padding-left:18px;text-indent:-12px}
.dide-docx-bullet{margin-right:6px;color:var(--dide-label-3)}
.dide-docx-table{border-collapse:collapse;margin:12px 0;font-size:12.5px;line-height:1.6}
.dide-docx-table td{border:1px solid var(--dide-border);padding:5px 9px;vertical-align:top;min-width:56px}
.dide-docx-table td > .dide-docx-block:last-child{margin-bottom:0}
.dide-docx-note{margin:22px 0 0;padding-top:10px;border-top:1px solid var(--dide-border);
  font-size:11.5px;color:var(--dide-label-3)}
/* Spreadsheet: sticky row/column headers inside one scroll container, rows
   virtualised in the renderer. */
.dide-sheet{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base,transparent)}
.dide-sheet-tabs{flex:none;display:flex;align-items:center;gap:2px;padding:4px 8px;overflow-x:auto;
  border-bottom:1px solid var(--dide-border);scrollbar-width:none}
.dide-sheet-tabs::-webkit-scrollbar{height:0}
.dide-sheet-tab{flex:none;padding:3px 10px;border:1px solid transparent;border-radius:6px;background:transparent;
  color:var(--dide-label-2);font-family:inherit;font-size:12px;cursor:pointer;white-space:nowrap}
.dide-sheet-tab:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-sheet-tab.is-on{border-color:var(--dide-border);background:var(--dide-surface-2);color:var(--dide-label)}
.dide-sheet-wrap{flex:1;min-height:0;overflow:auto}
.dide-sheet-table{border-collapse:separate;border-spacing:0;table-layout:fixed;
  font-size:12.5px;line-height:1;color:var(--dide-label)}
.dide-sheet-table th,.dide-sheet-table td{height:24px;box-sizing:border-box;padding:0 8px;
  border-right:1px solid var(--dide-border);border-bottom:1px solid var(--dide-border);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dide-sheet-table thead th{position:sticky;top:0;z-index:2;height:26px;background:var(--dide-surface-2);
  color:var(--dide-label-3);font-weight:500;text-align:center}
.dide-sheet-table tbody th{position:sticky;left:0;z-index:1;background:var(--dide-surface-2);
  color:var(--dide-label-3);font-weight:400;text-align:right;font-variant-numeric:tabular-nums}
.dide-sheet-table .dide-sheet-corner{position:sticky;left:0;top:0;z-index:3;background:var(--dide-surface-2)}
.dide-sheet-num{font-variant-numeric:tabular-nums}
.dide-sheet-err{color:#e5484d}
.dide-sheet-note{flex:none;padding:6px 10px;border-top:1px solid var(--dide-border);
  font-size:11.5px;color:var(--dide-label-3)}
.dide-md{flex:1;min-height:0;overflow:auto;padding:10px 20px 40px;font-size:13px;line-height:1.72;color:var(--dide-label)}
.dide-md h1,.dide-md h2,.dide-md h3,.dide-md h4,.dide-md h5,.dide-md h6{margin:18px 0 8px;line-height:1.3;font-weight:600}
.dide-md h1{font-size:1.55em;border-bottom:1px solid var(--dide-border);padding-bottom:6px}
.dide-md h2{font-size:1.3em;border-bottom:1px solid var(--dide-border);padding-bottom:4px}
.dide-md h3{font-size:1.12em}.dide-md h4{font-size:1em}
.dide-md p{margin:8px 0}
.dide-md ul,.dide-md ol{margin:8px 0;padding-left:22px}
.dide-md li{margin:3px 0}
.dide-md blockquote{margin:10px 0;padding:2px 12px;border-left:3px solid var(--dide-border-2);color:var(--dide-label-2)}
.dide-md hr{border:none;border-top:1px solid var(--dide-border);margin:16px 0}
.dide-md code{padding:1px 5px;border-radius:4px;background:var(--dide-hover);
  font-family:var(--dide-mono);font-size:.92em}
.dide-md pre{margin:10px 0;padding:10px 12px;border-radius:6px;overflow:auto;background:var(--dide-surface-2);
  border:1px solid var(--dide-border);font-family:var(--dide-mono);
  font-size:11.5px;line-height:1.6;white-space:pre}
.dide-md pre code{padding:0;background:transparent;font-size:inherit}
.dide-md a{color:var(--dide-accent);text-decoration:none}
.dide-md a:hover{text-decoration:underline}
.dide-md table{border-collapse:collapse;margin:10px 0;font-size:12px}
.dide-md th,.dide-md td{border:1px solid var(--dide-border);padding:5px 10px;text-align:left}
.dide-md th{background:var(--dide-surface-2);font-weight:600}
.dide-empty{padding:12px;color:var(--dide-label-3);font-size:12px}
/* First screen of a workspace. */
.dide-welcome{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;justify-content:center;gap:16px;
  padding:36px 44px;color:var(--dide-label-2)}
.dide-welcome-head{display:flex;flex-direction:column;gap:3px}
.dide-welcome-title{font-size:19px;font-weight:600;color:var(--dide-label)}
.dide-welcome-path{font-size:12px;color:var(--dide-label-3);word-break:break-all;font-variant-numeric:tabular-nums}
.dide-welcome-lead{font-size:13px;line-height:1.7;max-width:62ch}
.dide-welcome-actions{display:flex;flex-wrap:wrap;gap:8px}
.dide-welcome-section{display:flex;flex-direction:column;gap:7px;padding-top:13px;border-top:1px solid var(--dide-border)}
.dide-welcome-label{font-size:11px;letter-spacing:.5px;color:var(--dide-label-3)}
.dide-welcome-chips{display:flex;flex-wrap:wrap;gap:6px}
.dide-chip{display:inline-flex;align-items:center;max-width:240px;padding:3px 9px;border-radius:6px;
  border:1px solid var(--dide-border);background:transparent;color:var(--dide-label-2);
  font-family:inherit;font-size:12px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dide-chip:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-welcome-keys{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px 18px;font-size:12px}
.dide-welcome-key{display:flex;align-items:center;gap:8px}
.dide-welcome-key kbd{font:inherit;font-size:10.5px;line-height:1;padding:3px 5px;border-radius:4px;
  border:1px solid var(--dide-border);color:var(--dide-label-3);white-space:nowrap}
.dide-welcome-tip{font-size:11.5px;line-height:1.6;color:var(--dide-label-3)}
.dide-banner{padding:4px 12px;font-size:11.5px;color:var(--dsw-alias-state-error-primary,#ff6b6b);
  border-top:1px solid var(--dide-border)}
/* Informational banners must not borrow the error colour: the two-class selector
   wins the cascade no matter where the base banner rule is declared. */
.dide-banner.dide-banner-quiet{color:var(--dide-label-3);background:var(--dide-surface-2);
  border-top-color:var(--dide-border)}
.dide-toggle{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px 0 8px;
  border-radius:var(--dsw-radius-sm,8px);border:0;background:transparent;
  color:var(--dsw-alias-label-secondary,var(--dide-label-2));
  cursor:pointer;font-family:inherit;font-size:12px;font-weight:500;letter-spacing:.2px;line-height:18px;white-space:nowrap;
  transition:background .15s ease,color .15s ease,box-shadow .15s ease,transform .06s ease}
.dide-toggle:hover{background:var(--dsw-alias-interactive-bg-hover,var(--dide-hover));
  color:var(--dsw-alias-label-primary,var(--dide-label))}
.dide-toggle:active{background:var(--dsw-alias-interactive-bg-active,var(--dide-hover-2));transform:translateY(.5px)}
.dide-toggle:focus-visible{outline:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--dide-accent) 45%,transparent)}
.dide-toggle-on{color:var(--dsw-alias-label-primary,var(--dide-label));
  background:var(--dsw-alias-interactive-bg-hover,var(--dide-hover))}
.dide-toggle-on:hover{background:var(--dsw-alias-interactive-bg-active,var(--dide-hover-2))}
.dide-glyph{flex:0 0 auto;display:block}
.dide-toggle-label{font-weight:500}
.dide-node{display:block}
.dide-children{display:block}
.dide-live-dot{width:5px;height:5px;border-radius:50%;background:currentColor;flex:none}
.dide-toggle-float{position:fixed;top:9px;right:14px;z-index:46;height:28px;padding:0 12px 0 10px;border-radius:9px;
  -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);
  background:var(--dsw-alias-bg-overlay,#1a1d23);border:1px solid var(--dide-border-2);
  box-shadow:0 6px 20px color-mix(in srgb,#000 30%,transparent)}

/* ---- tabs: active underline + overflow fade ---- */
.dide-tab{position:relative}
.dide-tab-active::after{content:'';position:absolute;left:8px;right:8px;bottom:0;height:2px;border-radius:2px;background:var(--dide-accent)}
.dide-tabs.is-overflow{-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 28px),transparent);
  mask-image:linear-gradient(to right,#000 calc(100% - 28px),transparent)}

/* ---- tree: file dots + indent guides ---- */
.dide-file-dot{display:inline-block;width:7px;height:7px;border-radius:50%;opacity:.85}
.dide-row{position:relative}
.dide-row::before{content:'';position:absolute;left:9px;top:2px;bottom:2px;width:calc(var(--dide-depth,0) * 12px);
  background-image:repeating-linear-gradient(to right,var(--dide-ink-4) 0 1px,transparent 1px 12px);
  pointer-events:none}

/* ---- status badges ---- */
.dide-status-badges{display:flex;align-items:center;gap:6px;flex:none}
.dide-badge{padding:1px 7px;border-radius:999px;font-size:10.5px;line-height:1.55;border:1px solid transparent;
  white-space:nowrap}
.dide-badge-warn{color:var(--dsw-alias-state-warn-primary,#e6b450);
  background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#e6b450) 16%,transparent);
  border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#e6b450) 34%,transparent)}
.dide-badge-error{color:var(--dsw-alias-state-error-primary,#ff6b6b);
  background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#ff6b6b) 14%,transparent);
  border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#ff6b6b) 32%,transparent)}
.dide-badge-muted{color:var(--dide-label-3);background:var(--dide-plate);border-color:var(--dide-border)}

/* ---- resizer readout ---- */
.dide-drag-tip{position:fixed;left:0;top:0;z-index:130;padding:2px 7px;border-radius:5px;background:var(--dide-surface);
  border:1px solid var(--dide-border-2);color:var(--dide-label-2);font-size:11.5px;pointer-events:none;
  font-variant-numeric:tabular-nums;box-shadow:0 4px 14px rgba(0,0,0,.2)}

/* ---- popup menu ---- */
.dide-menu-mask{position:fixed;inset:0;z-index:95}
.dide-menu{position:fixed;min-width:170px;padding:4px;border-radius:8px;border:1px solid var(--dide-border-2);
  background:var(--dide-surface);box-shadow:0 14px 36px rgba(0,0,0,.32)}
.dide-menu-item{display:block;width:100%;text-align:left;padding:6px 9px;border:none;border-radius:5px;
  background:transparent;color:var(--dide-label-2);font-family:inherit;font-size:12.5px;cursor:pointer}
.dide-menu-item:hover{background:var(--dide-hover);color:var(--dide-label)}
.dide-menu-item-slot{color:var(--dide-label)}
.dide-menu-item-slot::before{content:'⌘ ';color:var(--dide-label-3)}

/* ---- Ctrl+P palette ---- */
.dide-palette{width:min(680px,86vw);max-height:70vh;display:flex;flex-direction:column;gap:8px;padding:12px;
  border-radius:10px;border:1px solid var(--dide-border-2);background:var(--dide-surface);
  box-shadow:0 20px 56px rgba(0,0,0,.38)}
.dide-palette-input{width:100%;box-sizing:border-box;padding:7px 10px;border-radius:7px;border:1px solid var(--dide-border);
  background:var(--dide-surface-2);color:var(--dide-label);font-family:inherit;font-size:13px;outline:none}
.dide-palette-input:focus{border-color:var(--dide-accent)}
.dide-palette-list{flex:1;min-height:200px;max-height:48vh;overflow:auto;border:1px solid var(--dide-border);
  border-radius:6px;padding:4px}
.dide-palette-row{padding:5px 8px;border-radius:5px;font-size:12.5px;color:var(--dide-label-2);cursor:pointer;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.dide-palette-row.is-active{background:color-mix(in srgb,var(--dide-accent) 16%,transparent);color:var(--dide-label)}

/* ---- search filters + grouped hits ---- */
.dide-search-filters{display:flex;gap:6px;margin:0 8px}
.dide-search-bottom{display:flex;flex-direction:column;gap:6px;padding:8px 0 9px;flex:none;
  border-top:1px solid var(--dide-border);background:var(--dide-surface-2)}
.dide-chip-toggle{padding:2px 7px;border-radius:5px;border:1px solid var(--dide-border);background:transparent;
  color:var(--dide-label-3);font-family:inherit;font-size:11px;cursor:pointer}
.dide-chip-toggle.is-on{color:var(--dide-accent);border-color:var(--dide-accent);
  background:color-mix(in srgb,var(--dide-accent) 14%,transparent)}
.dide-hit-group{display:flex;align-items:center;gap:8px;padding:6px 6px 2px;margin-top:4px;
  border-top:1px solid var(--dide-border);font-size:11.5px;color:var(--dide-label-3)}
.dide-hit-group:first-child{border-top:none;margin-top:0}
.dide-hit-group-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dide-accent)}
.dide-hit-count{flex:none;font-variant-numeric:tabular-nums}
.dide-file-hit{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:5px;cursor:pointer}
.dide-file-hit:hover{background:var(--dide-hover)}
.dide-file-hit-name{font-size:12.5px;color:var(--dide-label);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dide-file-hit-dir{margin-left:auto;min-width:0;font-size:11px;color:var(--dide-label-3);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;direction:rtl;text-align:left}

/* ---- banners with actions ---- */
.dide-banner-warn{display:flex;align-items:center;gap:8px;color:var(--dsw-alias-state-warn-primary,#e6b450)}
.dide-banner-btn{padding:2px 8px;border-radius:5px;border:1px solid var(--dide-border);background:transparent;
  color:inherit;font-family:inherit;font-size:11.5px;cursor:pointer}
.dide-banner-btn:hover{background:var(--dide-hover)}
`

    // Returns a disposer for whatever it installed. A plain <style> tag has to be
    // removable: HMR re-applies the module, and a tag nobody owns survives the
    // unload. The styles service, when present, owns its own lifetime.
    function injectCss(ctx) {
      return installStyle(ctx, CSS, 'dsh-ide-styles')
    }

    /* ------------------------------------------------------------------ apply */

    return {
      name: 'dsh-ide',
      // Only `slots` is a real client service; `styles` is not provided in the
      // renderer (injecting it would leave the fiber pending forever), so the
      // stylesheet goes in through a plain <style> tag unless `styles` shows up.
      inject: ['slots'],
      apply(ctx) {
        try {
          clientCtx = ctx
          report('apply-enter')
          const disposeCss = injectCss(ctx)
          if (typeof disposeCss === 'function') ctx.effect(() => disposeCss)
          report('css-ok')

          // The terminal drawer ships its own sheet from 27a-term-css: editor fixes
          // and terminal fixes never edit the same file again. A throw here must not
          // take the whole IDE down with it, and the failure has to be visible in the
          // probe log, so the stage name is one `report` always keeps.
          try {
            const disposeTermCss = injectTermCss(ctx)
            if (typeof disposeTermCss === 'function') ctx.effect(() => disposeTermCss)
            report('term-css-ok')
          } catch (error) {
            report('term-css-failed', error)
          }

          ctx.slots.inject('shell.overlay', () =>
            ctx.slots.register({ name: 'shell.overlay', id: 'dsh-ide-shell', order: 20 }, guard(IdeShell)),
          )
          report('slot-shell-ok')

          // Fallback pill in the top-right corner, shown only while the header
          // seat has not rendered its own button.
          ctx.slots.inject('shell.overlay', () =>
            ctx.slots.register({ name: 'shell.overlay', id: 'dsh-ide-launcher', order: 21 }, guard(IdeLauncher)),
          )
          report('slot-launcher-ok')

          // Shipped Session utilities start with the "显示会话面板" toggle
          // (order -10). Registering before it makes IDE the leftmost utility,
          // directly to the left of that toggle.
          ctx.slots.inject('conversation.session.header.utilities', () =>
            ctx.slots.register(
              { name: 'conversation.session.header.utilities', id: 'dsh-ide-toggle', order: -100 },
              guard(IdeToggle),
            ),
          )
          report('slot-toggle-ok')

          // Right-click on a delivered file card in the conversation: one more
          // way into the editor, next to the app's own open/reveal entries.
          ctx.slots.inject('contextMenu.content', () =>
            ctx.slots.register({ name: 'contextMenu.content', key: 'file' }, guard(IdeFileContextAction)),
          )
          report('slot-file-action-ok')

          // Watch open tabs for on-disk changes (agent edits) while the IDE runs.
          startFileWatch()
          ctx.effect(() => () => stopFileWatch())

          // Debounced localStorage draft backup. Every edit schedules one flush;
          // saves, reverts and confirmed tab closes remove their entries.
          const stopDraftBackup = editorStore.subscribe(scheduleDraftBackup)
          ctx.effect(() => () => {
            stopDraftBackup()
            cancelDraftBackup()
          })

          // Console escape hatch, so the IDE is reachable even if a host build
          // renames the header seat.
          if (typeof window !== 'undefined') {
            const handle = {
              open: (sessionId) => openIde(sessionId),
              close: () => closeIde(),
              state: () => uiStore.get(),
              measure: () => measureLayout(),
            }
            window.__dshIde = handle
            // Leave the console clean once the plugin is unloaded again.
            ctx.effect(() => () => {
              if (window.__dshIde === handle) delete window.__dshIde
            })
          }

          const onKey = (event) => {
            if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'i') {
              event.preventDefault()
              if (uiStore.get().open) closeIde()
              else void openIde()
            }
          }
          if (typeof window !== 'undefined') {
            window.addEventListener('keydown', onKey, true)
            ctx.effect(() => () => window.removeEventListener('keydown', onKey, true))
          }
          // Build watcher: the status bar must say which bundle this page really
          // loaded, and a newer build on disk is announced instead of applied.
          // Auto-reloading here threw away every unsaved tab, so it is gone: the
          // top-bar t('topbar.reload') button is the only way to swap builds.
          if (typeof window !== 'undefined' && typeof performance !== 'undefined') {
            let loadedRev = null
            try {
              for (const entry of performance.getEntriesByType('resource')) {
                const name = String((entry && entry.name) || '')
                if (!name.includes('dsh-ide/client.js')) continue
                const match = /[?&]rev=([^&,]+)/.exec(name)
                if (match) {
                  loadedRev = match[1]
                  break
                }
              }
            } catch {
              loadedRev = null
            }
            {
              // The boot manifest may batch this bundle into
              // plugins/??a.js,b.js&rev=…, so the URL cannot be trusted to
              // carry our revision: fall back to the first revision observed.
              let seen = null
              const check = () => {
                fetch('/dsh-ide/fs/rev', { cache: 'no-store' })
                  .then((response) => (response.ok ? response.json() : null))
                  .then((data) => {
                    const rev = data && data.rev
                    if (!rev) return
                    const short = rev.slice(0, 8)
                    if (seen === null) {
                      seen = short
                      revStore.set({ rev: String(loadedRev || short).slice(0, 8) })
                      return
                    }
                    if (short === seen) return
                    seen = short
                    if (uiStore.get().open) uiStore.set({ message: t('msg.buildNewer', { rev: short }) })
                  })
                  .catch(() => {})
              }
              // A build only changes while someone is working: check on focus and
              // on a slow tick, never in a hidden tab.
              const timer = window.setInterval(() => {
                if (typeof document === 'undefined' || !document.hidden) check()
              }, 20000)
              const onFocus = () => check()
              window.addEventListener('focus', onFocus)
              ctx.effect(() => () => {
                window.clearInterval(timer)
                window.removeEventListener('focus', onFocus)
              })
              check()
            }
          }

          report('apply-done')
          if (DEBUG) window.setTimeout(probeHeader, 2500)
        } catch (error) {
          report('apply-failed', error)
          throw error
        }
      },
    }
  },
})
