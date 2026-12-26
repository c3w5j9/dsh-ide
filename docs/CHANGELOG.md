# 版本变更

## 未发布本地整合 · 2026-12-26（基于 0.29.1）

将原先基于 0.24.0 的本地 0.28.0 工作合入远端 0.29.1，保留 0.25.0–0.29.1 的全部上游改动，同时合入以下本地功能：

- 目录树默认折叠：进入/切换工作区只加载根目录，子目录按需展开；支持 Enter/空格、`aria-expanded` / `aria-level`，忽略双击的第二次 `click`，状态快照 `treeVersion: 2` 不恢复旧版自动展开层级。合入远端树窗口虚拟化（`flattenTreeEntries` / `treeWindowFor`）。
- HTML 预览：`.html` / `.htm` 默认在沙箱 iframe 中渲染当前内存文本，可经眼睛/编辑按钮切回源码；Host 提供 `GET /preview` 与签名只读资源路由 `/dsh-ide/preview/<token>/...`，保留真实路径围栏、CSP sandbox 与 `nosniff` / `no-referrer` / `no-store`。
- 每文件浏览位置：新增 `viewMemory`（最多 200 个路径、数值校验、LRU 淘汰）、`03b-scroll-memory` hook 与重命名迁移；覆盖纯文本/Markdown/HTML 预览、CSV/XLSX 工作表、Word、图片缩放平移及常驻 PDF 层。源码编辑滚动位置沿用远端 0.29.1 的 `editorScroll` 恢复路径（阅读态与编辑态共用）。
- 右栏会话布局：「回到底部」箭头贴近独立的 composer footer，外层裁掉嵌套滚动，只保留内部纵向滚动。
- 头部入口排序：`IDE` 按钮在 `conversation.session.header.utilities` 槽位中的 `order` 从 `999` 改为 `-100`，排在原生「显示会话面板」按钮（`order: -10`）左边，成为会话头部工具区最左端的按钮。
- 头部按钮外观：移除会把标题区 chip 实色背景内联进来的 `readChipStyle` / `useChipStyle` 镜像逻辑；`IDE` 按钮改用 DSH 原生 ghost 按钮的透明静止底、`--dsw-alias-interactive-bg-hover` 悬停底、`--dsw-alias-interactive-bg-active` 按压底与 `--dsw-radius-sm` 圆角。打开时沿用原生会话面板展开态的高亮底与主文字色，不再使用独立的灰色填充或强调色描边。
- 存储订阅：`useStore` 保留 `useSyncExternalStore` 实现，避免分帧挂载时 render 与订阅之间漏掉 root 切换；与远端 0.29.0 的竞态修复并存。
- 验证：整合后 `npm run build` / `build --check`、smoke、feature 249 passed、Host 233 passed。

## 0.29.1 · 2026-12-23

继续优化 EditorPane 与词法 Worker 热路径（不改变对外界面与编辑语义）。

| 项目 | 改动与实测 |
| --- | --- |
| 紧凑词法 Worker 协议 | [language-worker.js](language-worker.js) 不再回传整份 `lines` token 对象数组和 `idents` 对象数组，改为回传预计算 `lineHtml` 字符串、紧凑 `Int32Array/Uint16Array/Uint8Array` token 表、行起点和定义索引，并通过 Transferable 零拷贝转移；定义对象只在首次跳转时按需恢复。Node Worker 实测：290k 字符主线程结构化克隆 106.5ms → 5.4ms，900k 字符 419ms → 14.8ms；总往返时间主要剩余 Worker 内分词（随机器负载波动），主线程不再承担反序列化整棵对象树的百毫秒级停顿。 |
| 主线程模型恢复 | 紧凑模型 hydration 实测 290k/700k/900k 为 1.8/1.5/3.2ms；首次跳到定义约 3.9/5.2/13.2ms。渲染直接使用 Worker 预生成的转义 HTML，不再在主线程逐行 `hlPartsToHtml`。 |
| 编辑热路径 | 输入态整篇模型构建防抖从 260ms 调到 700ms，降低连续输入产生过期 Worker 任务的概率；Worker 内模型缓存由 6 槽收紧为 2 槽，减少大文件全局 GC 压力。 |
| 滚动与绘制 | 阅读态行号列改为与正文同步的增量增删（不再每次换窗用 `replaceChildren` 搬动整窗节点）；`editorScroll` 复用已存对象，不再每帧分配 `{top,left}`。 |
| 验证 | 客户端 feature 206 passed（新增紧凑模型结构、懒定义、PowerShell `$count` 符号名等检查），Host 219 passed，`npm run build`/`build --check` 与 smoke 全绿。 |

## 0.29.0 · 2026-12-23

全量审查修复：发布阻断、数据一致性、异步竞态、卡顿热路径、冗余清理与行为回归。

| 领域 | 改动 |
| --- | --- |
| 发布与构建 | `package.json` 的 `files` 补上 `vendor/xterm/**`、`language-worker.js`、`office-worker.js`；`npm pack` 后终端与两个 Worker 资源齐全。`scripts/build.mjs` 同时生成并校验 `client.js` 与 `language-worker.js`，核对 `src/*.js` 与 manifest 一一对应；manifest 去掉过期行数/字节元数据。 |
| 数据一致性 | Host 写/建/改名/回收站/撤销/清理按规范化路径串行加锁，`write` 在锁内复核 version，并发同版本保存只有一个成功；回收站先持久化索引再移动 payload；读/写前复核 realpath 围栏；客户端外部改动自动重载在回包后复核未脏与版本。 |
| 编辑正确性 | 文本缓冲统一为 LF 并记录原始 EOL，保存还原原换行，修复 Windows CRLF 文件选区错位与首次编辑被改成 LF；阅读态键盘输入受 `isWritable` 保护，不再改写截断/非 UTF-8 只读缓冲；支持拖选/复制文本而不触发单击跳转或编辑。 |
| 异步竞态 | `openIde`/关闭带代际 token，旧 session 回包不会覆盖新工作区或恢复已关闭的 IDE；工作区/会话切换、目录选择器增加最新请求校验，切换前异步预检后再确认脏标签（并用 `editEpoch` 捕获等待期间的新编辑）；`stopFileWatch` 卸载时 abort 在途统计；跨文件跳转在 model/openFile/reveal 前检查取消序号与文档一致性。 |
| 跳转与语言 | `export default`、`export { x as default }` 与 `ns.member` 命名空间成员可解析到目标声明；HTML 多脚本/样式关闭标签查找只整篇小写化一次；移除未使用的旧关键字表、PowerShell 常量与两个未引用 helper。 |
| 卡顿优化（Client） | 整篇词法模型改由独立 `language-worker.js` 构建（空闲触发 260ms 防抖 + 滚动让路），主线程按文档 WeakMap 复用模型，单击跳转/F12 按需请求 Worker，资产不可用时回退同步；`plainMode` 单行输入按 `beforeinput` 可信选区增量维护行起点（本地基准 1.9MB 约 0.15ms vs 全量扫描约 10ms；无选区/跨行时回退原生校验或全量重建），预览只按需切片前 4000 行；修复编辑态滚动后 `offset=1` 导致每键重建全窗高亮层的遗留缺陷；草稿备份一轮只枚举/解析一次并按索引裁剪；终端抽屉高度拖拽只改 DOM、松手一次提交，隐藏/关闭/非激活终端暂停轮询，恢复显示立即唤醒；表格行/表头 memo；文件树按展开态扁平化并只挂可见窗口；聊天区隐藏标签页不再扫描 DOM；minimap 缓存键含 DPR。 |
| 卡顿优化（Host） | docx/xlsx 的 ZIP 解压、XML 词法、表格模型构建全部迁入可终止 `office-worker.js`，响应字段与预算不变；文件名/内容（普通与正则）搜索统一进 `search-worker.js`，客户端断开可终止 Worker；PTY `pty-read` 单次最多 64KB 按 offset 连续拉取，自然退出在尾部读尽后清理（60 秒无人读兜底），断开请求立即移除 waiter，插件卸载终止并清空全部 PTY；`walkFiles` 的 4000 文件/8 层截断在 `/files` 与 `/search` 用 `truncated`/`reason` 透传；xlsx 第 201 列起截断会标记 `truncated`。 |
| 代码与样式 | 两份重复的样式注入函数收敛为 `installStyle`；Host 内重复 XML token/标签正则合并，删除无用常量/空分支；移除未引用 CSS 变量与 `.dide-hl-plain` 规则；整理内联 Markdown 渲染器未用参数；README / DETAIL 同步会话滚动、终端轮询、Worker 与端点表。 |
| 验证 | `npm test`：客户端 feature 205 passed（新增 25 条行为/接线检查：EOL、增量文档/可信选区、预览切片、树窗口、草稿 EOL、默认导出、语言 Worker 往返、竞态与只读守卫等），Host 219 passed（新增 54 条：并发写、回收站失败注入、PTY 分块/清理/dispose、搜索截断/取消/编码、Office Worker 心跳、xlsx 201 列、资产路由）。`npm pack --dry-run` 核对 56 个文件含 xterm、两个 worker。 |

## 0.28.0 · 2026-12-23

阅读态单击函数/变量即跳到定义并高亮落点（VSCode 风格）。

| 改动 | 说明 |
| --- | --- |
| 需求与旧行为 | 之前只有 `Ctrl/Cmd + 点击` 或 `F12` 能跳转，落点只是折叠光标，没有明显高亮；普通单击只会进入编辑态。 |
| 阅读态单击跳转 | `onReaderMouseDown` 把普通左键交给 `onReaderClick`：落点在函数/变量/参数/类型/属性标识符上且存在可解析定义（同文件作用域或 JS/TS/Python 本地 `import`/`require`）时，调用 `jumpToDefinitionAt(offset, { surface: 'read', quiet: true, allowSelf: false })`，**停留在阅读态**把目标行滚到视口中央并高亮；点击声明自身、关键字、无定义的符号或空白仍 `beginEditAt(hit)` 进入编辑并落光标。异步解析本地导入期间用 `readerClickSeqRef` 点击序号 + 文档文本校验，过期请求不会偷偷切入编辑态。 |
| 高亮落点 | 阅读态：`selectReaderText(rowEl, startCol, endCol)` 用 `TreeWalker` 找文本节点、`Range + window.getSelection()` 选中定义标识符；编辑态：`setSelectionRange(offset, endOffset)` 选中同一范围。两态都在 `.dide-code` 里渲染一条 `.dide-reveal-flash` 强调色行闪带（`top = 8 + 行号×20 - scrollTop`，1.5s `ease-out` 淡出，`animationend` 清除；切换标签/进出编辑时清空）。`Ctrl/Cmd+点击`、`F12` 随之也高亮落点。 |
| 请求结构 | `revealStore` 增加 `endCol`（定义标识符长度推得的结束列）与 `surface`（`edit`/`read`）；`requestLineReveal(path, line, col, endCol, surface)` 兼容旧的三参调用（编辑态、折叠光标）。新的 `read` effect 只在阅读态落点：若请求到达时在编辑态则先 `setEditPath(null)` 回阅读态；不触碰 textarea，可连续点击下一个符号继续跳。 |
| 其他 | `editor.readHint` 提示更新为「点击函数、变量跳到定义并高亮；点击其他文本进入编辑」；`jumpToDefinitionAt` 对跨文件导入同样把目标标识符列范围传给 `requestLineReveal`。 |
| 验证 | `feature-test` 180 passed（新增 3 条守卫）；无头 Edge 真实 `EditorPane` DOM 集成（405 行合成 JS）：阅读态单击 `computeTotal` 使用处 → 仍为 `dide-read`、`window.getSelection()` 为 `computeTotal`、窗口行覆盖定义行 400、闪带在目标行；再单击 `total` 使用处 → 选中 `total`；单击声明自身/空白 → 进入编辑；编辑态对使用处按 F12 → 选中 `computeTotal`（offset 5510..5522）、停在编辑态、闪带在目标行；原有滚动/编辑/查找/定位流程回归通过，控制台零错误。 |

## 0.27.2 · 2026-12-22

滚动条改回浏览器原生滚动条（仅样式化），彻底移除 JS 同步滑块与 CSS 滚动时间线两种自绘方案。

| 改动 | 说明 |
| --- | --- |
| 为什么撤掉 0.27.1 的滚动时间线 | 0.27.1 用 `animation-timeline: --dide-scroll` 让合成器驱动 `.dide-vscroll-thumb`，在无头/桌面 Edge 的合成测试里位置误差为 0，但真实 Electron 里滑块会随滚动上下抖动（自绘滑块要么靠主线程 scroll 事件写 transform → 落后/跳步，要么靠滚动时间线 → 与实际滚动 offset 不同源时来回抖，二者都不如把位置交给浏览器）。 |
| 原生滚动条 | 编辑器不再渲染 `.dide-vscroll`；`.dide-read` 与 `.dide-textarea` 上的 `::-webkit-scrollbar` 被样式化为 10px 宽、圆角 6px 的灰条（`border:2px solid transparent;background-clip:padding-box`，可见填充宽度与旧滑块相同），取代旧 rail 让出的 10px 列，文字宽度与原来一致。滑块默认透明，`:hover` / `:focus` 时显现、`:hover` 加深（与 minimap 同一套 `--dide-rail-*` 配色）。滑块的位置、拖动、与内容同步全部由浏览器原生滚动条实现，不再有 `.dide-vscroll-thumb` 的 JS 写入或 CSS 动画。 |
| 清理 | 删除 `timeline-scope` / `scroll-timeline-name` / `dide-vscroll-follow` 关键帧 / `SCROLL_TIMELINE_OK` 与 `--dide-thumb-travel`；`VScroll` 组件只保留给左侧文件树（维持原 rAF translateY 逻辑，并保留文档变化时重新测量几何的刷新）。 |
| 验证 | feature-test 177 passed（守卫改为检查原生滚动条样式、无时间线/无自绘滑块、编辑器不渲染 VScroll）。无头 Edge 真实 `EditorPane` DOM：阅读态 `.dide-read` 的 `offsetWidth - clientWidth = 10`、`scrollbar-width: auto`、`clientWidth 1276`，滚动 160 次滚轮 0 帧 >25ms（p90 8.4ms、max 12.5ms）；点击进编辑态后 `textarea` 同样保留 10px 原生滚动条并可通过在右侧拖动原生滑块滚动（scrollTop 0 → 128144）；输入、选区、失焦回阅读态均无异常。 |

## 0.27.1 · 2026-12-22

右侧灰色滚动条滑块改为合成器逐帧跟随，不再在平滑滚动手势里一格一格地跳。

| 改动 | 说明 |
| --- | --- |
| 问题 | 0.27.0 的阅读态由浏览器原生平滑滚动驱动，但 `.dide-vscroll-thumb` 的位置仍由主线程在 `scroll` 事件后的 rAF 里写 `translateY(scrollTop / max * travel)`。`scroll` 事件按主线程帧率派发/合并，与合成器的平滑滚动动画不同频，于是内容在连续下滚时，滑块看起来是一步一步跳着走。 |
| 滚动时间线 | `.dide-edit-wrap` 声明 `timeline-scope: --dide-scroll`；阅读态 `.dide-read` 与编辑态 `.dide-textarea`（textarea 本身也是滚动容器）都声明 `scroll-timeline-name: --dide-scroll; scroll-timeline-axis: block`；`.dide-vscroll-thumb` 改为 `animation: dide-vscroll-follow linear both; animation-timeline: --dide-scroll`，关键帧在 `translateY(0px)` 与 `translateY(var(--dide-thumb-travel, 0px))` 之间线性插值。滑块 transform 由合成器按滚动进度驱动，与内容同一帧，滚动过程中主线程零 transform 写入。 |
| 几何量 | VScroll 的 rAF paint 仍负责显隐（`is-live` + 2.6s 淡出）、thumb 高度和 `--dide-thumb-travel = clientHeight - thumbHeight`，仅在尺寸/文档变化时更新；`props.version` 变化时重新测量并按需刷新高度（打字导致行数变化时滑块长度保持正确）。拖拽 seek 仍改 `node.scrollTop`，滑块由时间线跟随。 |
| 兜底 | 动画规则包裹在 `@supports (animation-timeline: --dide-scroll) and (timeline-scope: --dide-scroll)` 中；运行时 `SCROLL_TIMELINE_OK` 为假时继续走原来的 rAF `translateY`，不影响旧引擎。 |
| 验证 | feature-test 177 passed（新增时间线守卫）。无头 Edge 真实 `EditorPane` DOM 集成（870KB 高亮文件）：滑块计算样式 `animation-name: dide-vscroll-follow`、`animation-timeline: --dide-scroll`、`--dide-thumb-travel: 837px`；模拟逐帧平滑滚动 20 帧，滑块位置与 `scrollTop / max * travel` 最大误差 0.000px；阅读态 div 与编辑态 textarea 两种滚动源均正确驱动；滚轮后淡出、失焦切回阅读态等原有行为不变。 |

## 0.27.0 · 2026-12-22

打开文件默认进入「单滚动层」阅读态，把滚动交还给浏览器；编辑态保留原生 textarea，但窗口只在边缘重排。解决打开文件后（尤其是大文件或右侧会话正在输出时）滚动掉帧、两层错位的问题。

| 改动 | 说明 |
| --- | --- |
| 根因 | 0.26.x 的编辑态把整篇文件交给透明 textarea 当滚动容器，再用 JS 在 `scroll` 回调里同步高亮层/行号层的 `transform` 与窗口 DOM。只要主线程一忙（会话流式输出、逐行着色、布局），透明 textarea 就已经滚走，高亮层却还没跟上，表现为滚动发涩、错位；每帧增删合成层内的行还会触发重新栅格化。纯文本模式更重：textarea 上再叠一层全文 `<pre>` 并每帧写它的 `scrollTop`，等于两份全文排版 + 双滚动层同步（无头 Edge 基准，1.74MB/3.8 万行纯文本：平均帧 Interval 14.4ms、p90 29.2ms、157/405 帧 >25ms；只用可见 textarea 时 5.1ms、27/837 帧）。 |
| 阅读态（打开即进入） | 新增 `.dide-read` 单滚动层：只挂可见行及上下各 64 行，窗口外由 `.dide-read-content` 的上下 padding 占位，全文滚动高度恒等于 `行数 × 20 + 16`；滚动回调只更新行号列的一次 `translate3d` 并记录位置，用纯函数 `readerWindowFor` 判断是否逼近窗口边缘（24 行滞后）；换窗在下一帧 rAF 中做，按 64 行 overscan 重算，只在边缘增删行；文档上下边界自带松弛，不会每帧重建。普通滚轮在窗口内不产生任何行 DOM 变更，合成器直接滚已画好的内容，主线程被右侧会话占用也不会让两层脱节。 |
| 编辑态切换 | 点击文本按 `caretRangeFromPoint` 映射到精确行:列后切到编辑态；`Ctrl/Cmd+点击` 仍在阅读态直接跳到定义；`Ctrl+F` 首次命中、`Ctrl+G`、终端链接、左侧内容搜索命中都会进入编辑态并把选区居中（查找命中不抢查找框焦点）。textarea 始终挂载、阅读态用 `display:none` 隐藏，所以原生撤销栈、IME、括号配对与未保存内容都不受影响；失焦回阅读态，两态共用 `editorScroll` 记住的位置。`editRequestStore` 取代了左侧搜索原先对 `.dide-textarea` 的 DOM 轮询。 |
| 编辑态窗口 | 仍用 `.dide-hl-move` / `.dide-gutter-inner` 的 transform 虚拟视口与 `slideLayerWindow` 增量轮转，但窗口策略从「每条 scroll 事件按 32 行居中、每帧增删」改为「64 行 overscan + 24 行滞后」：可见区靠近边缘才重排一次，约每 40 行一次而不是每帧一次；预取仍只在静止 140ms 后用 6ms 空闲片进行；纯文本编辑态不再渲染高亮 `<pre>`，由 textarea 直接显示文字。 |
| 纯文本模式 | 删掉第二层全文 `<pre>`（`.dide-hl-plain` 不再出现在渲染树）；`buildDocument` 在 plainMode 也保留行起点（不拆字符串），阅读态按需 `docLineText` 切片虚拟化，编辑态 textarea 可见。 |
| 打开与输入延迟 | 整篇词法模型不再在 `useMemo` 渲染期同步构建（原来 8–13 万字符 JS 要 40–100ms，打开和每次键入都要付一次），改为首屏绘制后 `requestIdleCallback` 构建、滚动进行中让路；首屏行先用逐行词法着色，模型就绪后只重绘可见窗口。F12 仍按需同步构建。 |
| 对照 | CodeMirror 6 的 viewport 渲染（只挂可见行、用 padding 占位全文高度、单一原生滚动容器）与 Monaco 的 viewLines；DSH 自身的源码/文本预览正是 CodeMirror 6；DSH 会话滚动也依赖原生滚动 + ResizeObserver + 跟随意图，而非在滚动回调里重建大层。 |
| 验证 | `feature-test` 176 passed（新增 `readerWindowFor` / `docLineText` 单测与架构守卫）；`smoke`、Host 回归 165 passed。无头 Edge 真实 DOM 集成（挂载本插件的 `EditorPane`，经 CDP 发真实滚轮/鼠标/键入事件）：133KB、260KB、870KB 高亮文件与 1.74MB 纯文本文件，打开 55–72ms（含两帧 rAF），阅读态滚动 0 帧 >25ms（240Hz 帧预算下 p90 8.4ms、max 12.6–12.7ms），点击编辑/输入/失焦返回、选区请求、Ctrl+F、跳底部、切标签、行号 reveal 全部通过且控制台无错误。渲染基准对比：870KB/1.9 万行高亮文件旧编辑态 30/524 帧 >25ms（p90 25ms），新阅读态 0/713 帧（p90 8.4ms）。 |

## 0.26.2 · 2026-12-22

消除抽动后的整体滚动卡顿：降低常驻 DOM 规模，并停止在滚动期间做后台 DOM 构建。

| 改动 | 说明 |
| --- | --- |
| 为什么 0.26.1 变钝 | 每帧小步轮转消除了周期性抽动，但带来两个持续成本：① 窗口 overscan 仍是 96 行，常驻约 230 个着色行，实际滚动时整个合成层带着大量视口外 span 参与样式/栅格化；② 预取在滚动期间仍每 ~5ms 用 1.5ms 小片构建后续行，持续抢走帧预算，而且每次小步滑动还可能把走完的预取重新排一遍。 |
| 缩小常驻窗口 | `EDITOR_WINDOW_OVERSCAN` 96 → **32**。现在是每帧增量跟随，不再需要 96 行缓冲来避免整批重定位；常驻着色行从约 230 降到约 100（可见约 35 行 + 上下各 32 行），合成层面积、样式计算与栅格化工作量大幅下降。快跳仍由整窗重建兜底。 |
| 滚动期间不再后台构建 | 手势期间的预取小片取消；轮转窗口需要的新行进页时按本帧增量同步构建（通常滚轮每事件几行，且命中预取缓存的直接复用）。停下 140ms 后才恢复 `requestIdleCallback` 6ms 片的定向预取（前进 320 / 反向 96），已建节点继续保留。这样滚动帧只做「变换 + 回收几行」，没有定时器反复抢占主线程。 |
| 保留 | 无 spacer 的 translate3d 虚拟视口、整行 HTML 缓存、每帧增量窗口、预取方向/stale 判定、minimap hover-only 重画。 |
| 测试 | feature-test 162 条通过：守卫改为 overscan=32、手势期预取等待 `EDITOR_SCROLL_QUIET_MS - sinceScroll` 后再续、仍无 `nearEdge` 迟滞；Host 回归 165 passed。 |

## 0.26.1 · 2026-12-22

把窗口更新从「到边再整批换」改成「每帧按滚动增量小步轮转」，消除每几十行一次的抽动。

| 改动 | 说明 |
| --- | --- |
| 根因 | 0.26.0 的高亮层虽已改为 transform 虚拟视口，但窗口策略仍是旧的迟滞重定位：只有视口快碰到窗口边缘（约 90 行）才触发一次，然后一次性移除约 90 个顶部行节点、插入约 90 个底部行节点。即使节点已预取，这仍会在某一帧里同时删除/挂载上百个带大量 span 的 DOM 行，触发样式、布局与合成层更新，形成每几十行一次的周期性抽动。 |
| 每帧居中轮转 | `paintLayers` 去掉 `covered`/`nearEdge` 迟滞判断，每个滚动帧都按 `first=firstVisible-overscan`、`last=lastVisible+overscan` 计算目标窗口。向下滚 5 行就只移除顶部 5 行、追加底部 5 行；向上同理。DOM 变更量从一个约 90 行的大突发摊平成跟随滚轮增量的小步，单帧开销与移动距离成正比且平滑。 |
| 预取不随每帧重启 | `prefetchRef.active/dir/afterEnd/beforeStart` 记录正在工作的预取带。窗口小步移动时不取消正在构建的任务；只有用户反向、窗口跑出已调度范围或构建完成时才重新定位。预取游标不再被每帧的小滑动重置，前进 320 / 尾部 96 的缓存带能持续跟在窗口前方。 |
| 保留 | 纯 `translate3d` 虚拟视口、整行 HTML 缓存、无 spacer、行/行号节点复用、minimap hover-only 重画均保持。 |
| 测试 | `feature-test` 162 条通过：新增守卫要求每帧居中公式存在、`nearEdge` 迟滞已删除、预取 persisting-active/stale 逻辑存在；离线 DOM 的 400 次小步混合方向切换仍验证窗口序列与节点复用。Host 回归 165 passed。 |

## 0.26.0 · 2026-12-22

按 CodeMirror / Monaco 的虚拟视口思路重构编辑态滚动层，解决剩余抽动感。

| 改动 | 说明 |
| --- | --- |
| 思路来源 | 参考 [CodeMirror 6 的 viewport 渲染](https://github.com/codemirror/view/blob/main/src/editorview.ts)（只为可见区及周边边距挂 DOM）与 [Monaco 的 viewLines/GPU 渲染说明](https://github.com/microsoft/vscode/blob/main/src/vs/editor/browser/viewParts/editorViewGpu/README.md)（内容带用合成器位移，不重建可见文本），核心不是继续加缓存，而是消除多个滚动容器之间的逐帧同步。 |
| 根因 | 之前高亮层/行号层是巨大的可滚动层：每帧在 textarea 的原生 `scroll` 回调里分别写 `highlight.scrollTop` 与 `gutter.scrollTop`，同时高亮层里塞了覆盖全文高度的 spacer。三层由不同渲染路径滚动，原生 textarea 与两个 JS 同步层的惯性/滚动事件时机不一致，即使 DOM 不重建也会有抽动感；spacer 还让一个只显示两百行的层拥有全文高度。 |
| 虚拟视口 | 高亮容器与行号容器现在只装窗口 `[first,last)` 的行，不再创建任何 top/bottom spacer（`makeGap` 删除）。全文高度由原生 textarea 自己维护；视觉层用 `translate3d(0, first*20 - scrollTop, 0)` 把当前行带摆到正确位置，高亮层同时带水平 `-scrollLeft`。每帧最多写两个 `transform`，不再写任何 overlay 的 `scrollTop`/`scrollLeft`，不产生大层滚动重排。 |
| 合成器友好 | `.dide-hl-move` 与新增的 `.dide-gutter-inner` 设 `will-change: transform`；gutter 的 padding/裁剪留在外层 `.dide-gutter`，行带在内层整体位移。高亮层与行号层同一公式、同一帧更新，不再各自滚动。 |
| 滑动逻辑精简 | `slideLayerWindow` 不再处理 gap 元素及其高度：同文档单向滚动只删除滑出窗口的首/尾行、插入新行；非连续/双向变化回退整窗重建。之前为 spacer 写的大量分支被删除，`first/last` 只服务于窗口与位移。 |
| 保留的优化 | 整行 HTML 缓存一次 `innerHTML`、上下行缓存、连续滚动的 1.5ms 定向预取（前进 320 / 尾部 96）、静止后 6ms idle 片、minimap 仅在悬浮/拖拽时重画均保留。 |
| 测试 | `feature-test` 更新为 162 条：最小 DOM 驱动真实 `slideLayerWindow` 校验向上/向下/首尾夹紧的精确行序列、400 次混合滚动、非连续/双向扩张不改 DOM、节点复用，并新增守卫确认 `paintLayers` 内不再出现 `highlight.scrollTop = top`、窗口不含 spacer、两层都走 `translate3d`、CSS 具备 `will-change:transform`；Host 回归保持 165 passed。 |

## 0.25.3 · 2026-12-22

消除连续滚动时的周期性抽动。

| 改动 | 说明 |
| --- | --- |
| 剩余卡顿根因 | 0.25.2 的增量滑动只移动进出窗口的行，但在滚动期间暂停了预取。打开文件时预取的 160 行前进带很快耗尽；此后每约 90 行滑动一次窗口，就有约 95 个新行不在缓存里，必须在滚轮事件里同步做 `hlRowHtml` + `innerHTML`，于是表现为「滚一会抽一下」。 |
| 滚动期间持续、定向预取 | 预取不再在滚轮期间停摆，而是改用约 **1.5ms** 的 `setTimeout(0)` 小片与滚轮交替执行；停下 140ms 后恢复 `requestIdleCallback` 6ms 片。根据 `scrollDirRef` 记录的实际方向，优先预取行进方向 **320 行**，反方向只保留 96 行尾部缓冲；缓存保留边距同步扩到 ±384 行。每次滑动后从新窗口重新定位，但已建行仍按 (text, hits, parts) 命中缓存。 |
| 极小片预算 | 每片至少推进一行，片数与顺序由 `phases`/`nextIndex` 统一驱动；预取、全量构建、增量滑动共用 `ensureHighlightRow`/`ensureGutterNode`，没有第二套行创建逻辑。 |
| minimap 去冗余 | 滚动时只有 minimap 悬浮/拖拽才需要重画视口框；glyph 层在未编辑时是静止的。`syncMinimap` 在无 hover/drag 时直接返回，不再每个滚动事件都排一次 rAF；窗口 resize 显式 `force` 重画，避免尺寸变化后 glyph 层为空。 |
| 测试 | feature-test 增至 161 条：新增方向带常量、手势期间 1.5ms 预算、滚动方向推断、minimap 跳过空闲滚动重绘的接线守卫；共 161 passed，Host 回归保持 165 passed。 |

## 0.25.2 · 2026-12-22

继续优化滚动帧稳定性，并精简高亮层的窗口逻辑。

| 改动 | 说明 |
| --- | --- |
| 增量滑动窗口 | 0.25.1 虽已缓存行节点，但滚动跨过预取边界时仍会对高亮层与行号层各做一次 `replaceChildren`，整窗约 200 行每约 90 行重新挂载一次，造成周期性抖动。新增纯函数 `slideLayerWindow`：同文档/模型/匹配行下的单向滚动只移除滑出视口的行、插入新露出的行并改写上下 spacer 高度；高亮层与行号层各自维护同一窗口。首尾夹紧、向上/向下与短文件全窗口都有分支，非连续跳转或双向扩张返回 false 回退整窗重建。 |
| 空闲预取让路 | 预取任务在检测到最近 140ms 内发生过滚动时只延迟重试，不与滚轮争主线程；停止滚动后才继续按 6ms 切片构建视口上下各 160 行。滑动成功后按新窗口重新定位预取，已构建节点直接命中缓存。 |
| 去掉重复逻辑 | 抽出行缓存访问器 `ensureHighlightRow` / `ensureGutterNode`、缓存裁剪 `pruneRowCache` 与纯窗口滑动 `slideLayerWindow`（带离线 DOM 测试标记）；键盘/查找的局部替换路径复用同一套缓存比较，不再各写一遍 text/hits/parts 判定；删除语言引擎中未使用的 JS `markPattern` 与 Python `lastId` 死代码。 |
| 测试 | `feature-test` 新增最小 DOM 渲染器驱动真实 `slideLayerWindow`：向上/向下/首尾夹紧顺序与 spacer 高度、400 次混合方向滚动不变量、非连续/双向扩张不修改 DOM、行节点身份复用、接线守卫；共 160 passed，Host 回归保持 165 passed。 |

## 0.25.1 · 2026-12-22

修复打开文件后滚动卡顿。

| 改动 | 说明 |
| --- | --- |
| 根因 | 0.25.0 的语义着色给几乎每个标识符都加了独立 `<span>`（函数、变量、属性、类型、内建各有颜色），同一行 DOM 节点数明显增加。滚动接近窗口边缘时 `paintLayers` 会在滚轮事件里同步重建整个可见+overscan 窗口（约 200 行），逐 token 调用 `createElement/appendChild` 创建成百上千个节点；每次滚动约 90 行就触发一次，表现为周期性掉帧和滚轮发涩。 |
| 行 HTML 缓存 | `src/06b-language.js` 新增 `hlPartsToHtml` / `hlRowHtml`：已分词的行序列化一次（转义 `& < >`、类名白名单），结果挂在行 parts 数组上；`buildHighlightRow` 无查找命中时改为一次 `row.innerHTML = hlRowHtml(...)`，不再逐节点创建 span。查找命中需要 `<mark>` 的行仍走原 DOM 路径。 |
| 空闲预构建 | `src/21-editorpane.js` 新增行预取：完整重建窗口后，在 `requestIdleCallback` 的空闲切片（每片最多约 6ms，至少推进一行；不支持时用 24ms 定时器兜底）里预构建视口上下各 160 行的 DOM 与行号节点。滚轮进入邻近窗口时直接复用缓存节点；每次重建/编辑都会 `cancelRowPrefetch` 提升 epoch，过期任务不会把旧模型写回缓存。 |
| 测试 | `feature-test` 新增 3 条：行 HTML 转义与主题类、行 HTML 缓存复用、滚动热路径使用 innerHTML 与 idle 预取的接线守卫；共 155 passed，Host 回归保持 165 passed。 |

## 0.25.0 · 2026-12-22

编辑器获得语言感知的语法高亮，以及跳到函数 / 变量定义的能力。

| 改动 | 说明 |
| --- | --- |
| 多语言词法 | 新增 `src/06b-language.js`（独立分段，约 3000 行）。按文件扩展名识别 JS/TS/JSX、Python、Java、Kotlin、C/C++/C#、Go、Rust、PHP、Ruby、Lua、Swift、Dart、HTML/XML/Vue/Svelte、CSS/SCSS/LESS、JSON/JSONC、YAML/TOML/INI、Shell、PowerShell、SQL；纯文本/Markdown 源码继续走通用逐行高亮。 |
| 整篇状态 | 词法分析覆盖整篇文档：块注释、三引号/模板字符串、多行字符串、raw string、SQL 双写引号、Python 字符串前缀、Rust 生命周期、Shell/PowerShell `# 版本变更

 变量、JS 正则字面量都能跨行/跨 token 保持正确边界，不再逐行各自猜测。 |
| 语义着色 | 标识符按语言分类为关键字、常量、类型、内建、函数（声明/调用/方法）、变量、参数、属性、装饰器/预处理；新增 `type / builtin / const / prop / meta` 五组主题 token，深浅色各一套。JS/TS 支持 `const` 解构、箭头函数、类字段与方法、对象键、`this.x` 属性写入；Python 支持 `def/class/lambda/for/as/import/赋值/self.attr`；C 系/Java/C#/Go/Rust 等各有声明识别器。 |
| 跳到定义 | 编辑区 `Ctrl/Cmd + 点击` 或 `F12`：光标落在函数/变量/参数/属性/类型等标识符上时跳到声明位置（复用行:列 reveal，自动居中并更新光标）；状态栏给出结果提示，找不到时提示名称。读取只读文件时同样可用。 |
| 作用域感知 | 参数和局部变量记住所属 `{…}` 块范围，解析时不会把构造函数参数当成其他方法的字段；属性引用优先匹配属性/方法定义，调用优先匹配函数，类型引用优先匹配类型；同名声明取当前位置之前最近的一个，否则取之后最近的一个；Python 以缩进语言的方式按最近声明解析。 |
| 跨文件 | JS/TS 的 `import ... from './x'`、`import * as`、`require`（含解构）与 Python 的 `from .mod import name [as alias]`、`from . import mod`、`import pkg.sub as alias` 会先尝试在本地相对/工作区模块中找真实导出；打开目标文件并定位。裸包名（node_modules/site-packages）不追踪；找不到外部文件时回退到 import 行（Python）或报告无定义。 |
| 编辑器接入 | 预览与编辑两套渲染管线都改用整篇 model：编辑态窗口化行缓存以 (text, hits, line-parts) 为键，语言状态变化导致后续行变色时不会复用旧 DOM；预览缓存按行索引而非仅按文本。超过约 30 万字符的大文件自动退回逐行高亮以保住输入延迟，按 F12 时仍按需构建语义模型。 |
| 文案/文档 | 新增中英文 `keys.gotoDef`、`editor.gotoDefHint`、`msg.noDefinition`、`msg.noDefinitionHere`、`msg.foundDefinition`；欢迎页快捷键加入 F12；README 的边界说明同步为词法+启发式语义，不再声称纯正则。 |
| 测试 | `feature-test` 从 81 增至 152 条：JS/Python/Go/Rust/Java/C++、HTML、CSS、JSON/YAML、Shell、PowerShell、SQL 的分类/往返/跳转，跨行状态、作用域遮蔽、import 绑定与候选路径、1200 行性能预算与缓存；Host 回归保持 165 passed。 |

## 0.24.1 · 2026-12-22

修复每个会话第一次进 IDE 时左栏停在「未绑定工作目录 / 打开一个会话后再进入 IDE」，必须退出重进才显示文件树的问题。

| 改动 | 说明 |
| --- | --- |
| 根因 | `useStore` 在 `useEffect` 里订阅 store，却在订阅前用 `snapshotRef.current = read()` 静默刷新了快照。0.24.0 的分帧挂载让左栏 `FilePane` 先以 `root: null` 渲染；会话请求返回、`root` 写入时若恰好落在本次渲染与它的 effect 之间，effect 会把快照同步成新 root 却不触发重渲染，左栏便一直显示未绑定。文件树条目先于 `TreeRows` 订阅到达时同理，会停在加载态。退出后重进时 root 已在 store 里，左栏首次渲染即正确，所以表现为「第二次才显示」。 |
| 修复 | `src/02-store.js`：快照改为记录**本次渲染实际产出的值**；effect 先订阅，再立即 `sync()` 一次，若 store 已在渲染之后变化则强制重渲染。后续更新、无关字段写入（选择器相等时不重渲染）与卸载清理保持原行为。构建产物 `client.js` 已同步。 |
| 测试 | `scripts/feature-test.cjs` 新增 7 条 store 订阅时序断言（渲染→写入→effect 落定、后续更新、无关字段、卸载、无选择器订阅），共 81 passed；Host 回归保持 165 passed。 |

## 0.24.0 · 2026-12-18

优化点击 IDE 切入时的响应：先给出可见壳层，把重渲染、强制布局与后台 IO 从首帧关键路径移走。

| 改动 | 说明 |
| --- | --- |
| 分帧挂载 | `IdeShell` 新增 0–4 阶段：0 只画顶栏/空壳 → 1 文件树 → 2 编辑器与状态栏 → 3 会话面板并启用 `useChatRelocation` → 4 终端抽屉。每阶段用双 `rAF`，先让浏览器画上一帧再提交下一块 |
| 文件树缓存 | `openIde` 不再在请求 session 前无条件清空 `treeStore`；同一工作区重入直接用已加载行，空闲 600ms 内静默刷新。`refreshTree(..., {silent:true})` 保留旧条目，待新列表到达后原位替换。首次进入的 `expandFirstLevel` 改由 `requestIdleCallback(timeout:300)` 延迟执行，退出 IDE 或切换根目录会放弃过期任务 |
| 对话滚动 | `useChatRelocation` 搬入节点时不再于 effect 内同步 `scrollHeight/clientHeight` 强制布局；首轮底部对齐交给 `rAF`，退出时仍立即回到底部。`layoutBlank` 仍优先读 session summary 避免几何查询 |
| 终端启动 | `TerminalDrawer` 挂载后不立刻加载 xterm 脚本/spawn：`loadXterm` 改排到 `requestIdleCallback(timeout:350)`（不支持时 32ms 兜底）；若此前抽屉就是打开状态，也能先完成 IDE 首帧绘制 |
| 测试 | `feature-test` 新增 4 条入口平滑性接线守卫，共 74 passed；Host 回归保持 165 passed |

## 0.23.0 · 2026-12-18

终端目录跟随工作区，输入回显改走有界长轮询。

| 改动 | 说明 |
| --- | --- |
| 终端目录 | `TerminalDrawer` 订阅 `uiStore.root`，未拿到根目录前不启动；工作区切换时释放所有旧 PTY/宿主节点并清空会话，抽屉可见则立即在新根目录 spawn，隐藏则下次打开时启动。`pty-open` 在途时会话已释放则补发 `pty-close`，避免旧 shell 泄漏 |
| 输入延迟 | Host `pty-read` 新增 `wait`（上限 2000ms）有界长轮询：新输出、进程退出、`pty-close` 都会立即唤醒 waiter；`pty-open` 返回 `longPoll: true` 能力标记。客户端激活且可见的终端保持一条长轮询并按输出立即续上，隐藏终端/页面仍低频轮询；旧 Host 无能力标记时回退 50/200ms 自适应轮询 |
| 输入唤醒 | `term.onData` 合帧 16ms → 8ms；每次 flush 在发送 `pty-input` 前与写入完成后各 `kick()` 一次，确保空闲长轮询已在等待并覆盖输出早于写响应的竞态 |
| 测试 | Host 新增 6 条：无 cwd 回退工作区根、回退终端正常关闭、long-poll 空闲等待/输出唤醒/超时上限/close 立即唤醒；`feature-test` 增至 70 条并覆盖长轮询、目录切换与在途 pty 清理；Host 回归 165 passed |

## 0.22.1 · 2026-12-18

修复文件内查找抢焦点：在查找框输入第一个字母后，匹配高亮 effect 里的 `node.focus()` 会把焦点拉回编辑器，导致后续按键写进文件而不是查找框。现在高亮/跳转会更新 textarea 的选区与滚动，但不再主动聚焦；只有关闭查找（Esc/关闭按钮）时才显式把焦点还给编辑器。替换输入框同样保持焦点，可连续按 Enter 替换下一处。

## 0.22.0 · 2026-12-18

未保存保护与编辑导航增强。

| 改动 | 说明 |
| --- | --- |
| 未保存保护 | `beforeunload` 在有脏标签时拦截刷新/关闭；顶栏「重载」与 `Ctrl+Alt+R` 先确认并刷新草稿；新增 `saveAllTabs`（`Ctrl+Alt+S`）与 `revertTab`（标签操作区「还原」按钮） |
| 草稿备份 | 新增 `05b-drafts.js`：脏文本 450ms 防抖写入 `localStorage`，单条 2M 字符 / 总量约 4M / 最多 30 条，按时间淘汰；保存、还原、确认关闭或切换工作区时清理；打开文件时优先恢复草稿并保留脏状态，磁盘版本已变则复用 stale 横幅；状态栏显示备份状态 |
| 查找替换 | 查找栏可展开替换行（`Ctrl+H`），支持替换当前并跳到下一个、全部替换；字面量替换，忽略大小写跟随查找开关；`findMatches` 支持无限命中供全部替换使用，预览态替换后自动切回编辑 |
| 跳转行 | 新增 `06a-edit-tools.js` 的 `parseGotoSpec` / `lineColumnToOffset`；`Ctrl+G` 顶部内联输入行[:列]，通过 `revealStore` 聚焦并滚动到目标位置；越界行列安全收敛 |
| 终端链接 | xterm 注册自定义 LinkProvider，识别 `路径:行[:列]`、Windows 盘符、`file://` URL 与引号内带空格路径；按单元格列映射处理中文宽字符；相对路径按工作区根解析并规整 `.`/`..`，点击后在编辑器打开并定位 |
| 测试 | 新增 `scripts/feature-test.cjs`（66 条离线断言），覆盖替换、跳转、路径解析、终端链接、草稿存储与功能接线；Host 回归保持 159 passed |

## 0.21.0 · 2026-12-18

性能版本：编辑器改为窗口化渲染，并清理交互与 Host/IO 热路径（提交 `fcdea29`）。

| 改动 | 说明 |
| --- | --- |
| 编辑器 | 编辑态着色层与行号层只挂可见行窗口（含少量 overscan），用等高 spacer 保持滚动高度；单行编辑仅替换变化行，minimap 只画可见行，滚动层只写变化值 |
| 壳层 | 拖动合帧且不再逐帧写全局 store，重组件 `memo`，文件树/终端/主题轮询去抖，会话搬运定向滚动 |
| Host/IO | 正则搜索迁入 `search-worker.js` 并设硬超时；DOCX/XLSX 增加解析预算与惰性解析；`/raw` 改流式并支持 Range/ETag；目录/文件索引增加短期缓存与并发首开去重 |
| 测试与文档 | 新增性能回归守卫与 Host 用例（Host 回归 159 passed, 0 failed）；README 分段数 29 → 33，DETAIL 同步大文件与预览渲染说明 |

## 0.20.0 · 2026-12-12

把**终端样式表从编辑器的样式表里拆出来**，两边的改动再也不可能互相吃掉。

上一版收尾时出了个很典型的样式事故：0.19.5 把终端那 14 条 `.dide-term*` 规则**追加**到 `28-css.js` 末尾，追加锚点却落在 `.dide-banner-btn{ … }` 的声明列表中间。结果这些规则全被当成**一条非法声明**吞掉，浏览器一条都没生效 —— 抽屉变成一行没样式的文字、`body` 高度为 0，而抽屉启动前的「等盒子有尺寸」这道门就会永远等下去，界面停在「正在启动终端…」。

更麻烦的是这个故障**骗过了自检**：对产物做 `.dide-term` 文本检索，21 处选择器一个不少。文本在，规则不在。

| 改动 | 说明 |
| --- | --- |
| 新文件 `src/27a-term-css.js` | 终端样式表 `TERM_CSS` 与它的注入器 `injectTermCss` 独立成节；`28-css.js` 回到与 0.16.3 基线**逐字节相同**（`git diff 53818b5 -- src/28-css.js` 为空） |
| 各自注入 | `29-apply.js` 依次装两张表，各自 `ctx.effect` 持有各自的 disposer（`styles` 服务缺失时用两个不同的 `<style>` id）。编辑器的样式修复不再需要碰终端的文件，反之亦然 |
| 断掉「零高度 = 永远等待」 | `spawn()` 的尺寸门限设上限（约 1 秒 60 帧）：盒子始终没有尺寸就落到 `term.noBox`，抽屉用文字说明原因，不再假装「正在启动」；`ResizeObserver` 发现盒子后来有尺寸会自动重试，不必再点一次 |
| 样式自带兜底 | `TERM_CSS` 里每个 `var(--dide-*)` 都带字面色值，`--dide-*` 由编辑器样式表提供；即使那张表被还原、改名、换序，抽屉仍按深色安静地正确排版，`min-height:96px` 保证盒子存在 |
| `smoke` 增加结构校验 | 不再只查选择器是否存在，而是**按 CSS 语法走一遍**两张表：字符串/注释不透明、括号配平、声明列表里再出现 `{` 即判失败（正是这次的形态）；同时钉住编辑器的 9 个关键类名、断言两张表互不越界 |
| `term.noBox` 词条 | zh/en 同步 |

`npm test`：`139 passed, 0 failed`、`lang cases = 4 ok`、`term wiring = 5 ok`、`css structure = 2 sheets ok`、`i18n keys = 194 used = 191`。

## 0.17.0 · 2026-12-12

新功能：**编辑器下面的终端抽屉**。IDE 模式以前把宿主的右栏整个盖住，终端（还有智能体自己开的终端标签）都在 overlay 后面，看不见也点不到。现在终端搬进中间栏底部，宽度跟编辑器一致、高度可拖 —— 和 VS Code 的 panel 一样，而不是铺满整屏。

| 决定 | 理由 |
| --- | --- |
| **借用**宿主右栏那个终端 tab 的 DOM，不重建 | 宿主已经把 pty、xterm、主题、重连、以及「哪个终端不被 tab 持有就回收」的保活规则全做好了。重建等于自己打包 xterm、自己接 `webTerminals`，还得绕开 `retainTabs` 的回收 —— 而且智能体开的终端将不再出现在抽屉里 |
| 搬 `[data-sidebar-right-tab]`（tab body），不搬 `[data-sidebar-terminal]` | xterm 的 `ResizeObserver` 观察的是 body 内部的盒子；只搬屏幕节点，抽屉的宽度传不进去 |
| 搬之前先让右栏 `expanded` | 宿主的 `tab.visible = active && (float \|\| (expanded && …))`，`TerminalBody` 的 `measure()` 在 `visible` 为假时直接 return —— 不 fit、不聚焦。右栏展在 overlay 后面，用户看不见，所以这一步没有视觉代价 |
| 挪走后收到 `[data-dide-term]` 里，Ctrl+J 开合 | Ctrl+` 是宿主的 `terminal.new`（desktop 上快捷键层有 priority，抢不过，也不该抢）；抽屉自己用 Ctrl+J，与 VS Code 的「切换面板」一致 |
| 终端获得焦点时，IDE 的全局快捷键让路 | 那些监听是 capture 阶段的 `window` 监听，Ctrl+P / Ctrl+E / Ctrl+F 在 shell 里是 readline 的常用键，被 IDE 吞掉终端就没法用了 |
| 找不到就降级，不假装成功 | 8 秒内没等到 tab body → 抽屉里给提示 + 重试；`/dsh-ide/fs/log` 记一条 `terminal-missing`，宿主日志里能查 |

- 新增 `src/27b-terminal.js`（`termStore`、`requestTerminalTab`、`useTerminalRelocation`、`TerminalDrawer`）：attach/detach 复用 15-relayout 的 placeholder 手法，另外区分「换 tab（搬回原位）」与「宿主重建了同一个 body（丢弃旧节点）」——判据是占位符还在不在活文档里。
- 顶栏新增「终端」按钮（打开时高亮）；欢迎页快捷键表补 Ctrl+J；`term.*` 共 12 条词条（zh/en 同步）。
- `src/28-css.js`：抽屉、拖拽把手、头部与两段 flex 填充（宿主 tab body → terminal section → screen）。
- 抽屉**跟随宿主的当前终端 tab**：点抽屉的「新建」、按宿主的 Ctrl+`、或智能体自己开一个终端，抽屉都会跟过去（`sidebarRight.active()`）；换 tab 时旧 body 搬回原位，只有宿主重建了同一个 body 才丢弃。
- 顶栏按钮是独立的订阅者：拖高度时只有它和抽屉重渲染，不会带着编辑器一起刷（`useStore(termStore)` 放在 `TerminalToggleButton` 里，不放在 `IdeShell`）。
- MutationObserver 加 150ms 抖动：对话在流式输出，逐条 mutation 都做全文档查询会把开销压到每一帧上。
- 浏览器标签页里 Ctrl+J 会被下载页抢走，所以 **Ctrl+Alt+J** 同样是开关（桌面窗口里 Ctrl+J 正常）。
- `scripts/smoke.cjs` 新增 4 条节点选择用例：把 `terminalBody()` 从产物里抽出来喂假节点，钉住两条规则 —— 记录过的 tab id 优先；无记录的兜底查找**不许搬不含终端的 body**（否则会把文件/指南 tab 停到编辑器下面）。
- `package.json` 版本 `0.16.4` → `0.17.0`。

## 0.19.4 · 2026-12-12

终端能用了，但读起来发暗、还带着一层黄色。黄色的来源是 Windows PowerShell 的目录着色（`dir`/`ls` 用 ANSI yellow），不是我们自己的前景色 —— 之前把 ANSI 十六色全交给 xterm 默认值，`yellow` 就是那个刺眼的琥珀。

| 改动 | 说明 |
| --- | --- |
| ANSI 色板自带一套 | `yellow` 改成**中性浅灰** `#d9dde6`：任何「要黄色」的输出都变成普通文字（`brightYellow` 同样处理），其余颜色用明亮饱和的一套（红 `#ff7b72`、绿 `#7ee787`、蓝 `#82aaff`、青 `#79e0ea`…） |
| 光标用强调色 | `cursor` 从「前景色」改成应用 brand 色（蓝），块状光标不再和文字颜色混在一起 |
| `minimumContrastRatio: 4.5` | 交给 xterm 自己抬对比度：任何低于 4.5 的颜色都会被提亮，浅色/深色主题都不用再维护两套色板 |
| 字号 12.5 → 13，行高 1.2 → 1.25 | 同样的行数下更清楚 |

## 0.19.3 · 2026-12-12

抬头读数 `0.1K 81x10` —— **数据已经到了**（0.1K 正好是 ConPTY 的初始化序列 + `PS ...>` 提示符），pty 也还活着，但屏幕上什么都没有。这说明问题在渲染，不在传输。

按上游的已知缺陷对症：

- xterm.js **#494**：*"Resizing a terminal that is not being displayed will break … the terminal container is being hidden which causes CharMeasure to return 0 which puts the viewport into an invalid state."* —— 隐藏时（`display:none`）容器尺寸为 0，此时 `fit()` 会把字符测量污染成 0，之后再显示也回不来。
- 这正是本插件的默认状态：抽屉可以隐藏，非活动的终端也是 `display:none`。

| 改动 | 说明 |
| --- | --- |
| 隐藏时绝不 fit | `measure()` 先看 `node.offsetWidth/offsetHeight`，为 0 直接返回，不调用 `fit.fit()` |
| 创建前等尺寸 | `spawn()` 在抽屉还没布局时用 rAF 重试，避免 `term.open()` 进一个 0 尺寸的盒子（同样的污染路径） |
| 显示后重绘 | `refit()` = rAF → `fit()` → `term.refresh(0, rows-1)`，这是上游建议的「改尺寸后重画」 |
| 抽屉背景 | 去掉写死的 `#0f1115`，改成 `transparent`，让终端自己的主题色（现在取自应用 token）露出 |

参考实现也确认了整体形状没问题：每个会话一个自己的 DOM 元素、主题/输入/尺寸协议集中在一处（见 [awslabs/cli-agent-orchestrator 的 xtermSession.ts](https://github.com/awslabs/cli-agent-orchestrator/blob/main/web/src/components/terminal/xtermSession.ts)），以及 xterm + node-pty 的标准接法（[xterm.js](https://github.com/xtermjs/xterm.js)、[一篇实现笔记](https://munderdiffl.in/blog/building-a-terminal-ui-xterm-node-pty/)）。

## 0.19.2 · 2026-12-12

界面上是「有 pty、有 chip、屏幕全黑、打不了字」。两个独立原因，都换掉了：

| 问题 | 真因 | 处理 |
| --- | --- | --- |
| 屏幕全黑 | 输出走的是 SSE（一条不结束的响应）。抽屉能拿到 `pty-open` 的返回，说明 HTTP 本身通，但那条流始终没把字节送到页面 —— 而「永不结束的响应」正是最容易被中间的服务器层吞掉的东西 | 改成**轮询**：`pty-read?id&offset` 是普通请求，返回该偏移之后的新数据（base64）+ 新偏移 + `closed`。客户端 60ms 一次，隐藏抽屉时停。宿主侧按字节计偏移，超过 4MB 才丢最旧的窗口 |
| 还是纯黑，不跟主题 | `getPropertyValue('--dsw-alias-…')` 返回的是**未解析的声明值**（可能是 `var(...)` / `color-mix(...)`），xterm 只认真正的颜色，解析失败就退回自己的黑色 | 改成用一次性的探针元素把 token 当 `background`/`color` 写进去，让浏览器算好，再读 `computedStyle` 的 `rgb()`。拿不到就用兜底色 |
| 打不了字 | 屏幕没内容时无法判断是「pty 没输出」还是「焦点丢了」 | 抽屉抬头右侧新增读数：`12.3K 96x32`（收到字节 · pty 行列）。`0K` = 数据没来，`有数字但黑屏` = 渲染或焦点问题，一眼分开 |

- `pty-stream` 整条链路删除（Host 路由、客户端的 EventSource、测试、探针模式全部换掉）。
- 测试 138 → **139**：`pty-read` 的两条（偏移之内有数据、偏移之后为空且 offset 不前进）+ 未知 id 仍是 404。

## 0.19.1 · 2026-12-12

两条：**配色跟界面统一**，以及**「新建」不再杀掉旧的终端**。

| 改动 | 做法 |
| --- | --- |
| 配色 | 不再写死一套深色。`readTerminalPalette()` 从抽屉所在的真实节点读 `--dsw-alias-bg-base` / `--dsw-alias-label-primary` / `--dsw-alias-brand-primary`（插件 `:root` 层会把它们映射成 `--dide-*`），背景、前景、光标、选区、`brightBlack` 全部跟着应用主题走；ANSI 十六色仍交给 xterm 默认值 —— 宿主自己的终端也是这么做的（`terminal-theme.ts` 只从渲染表面取背景/前景）。主题切换有 2.5s 轮询，不用重新打开抽屉 |
| 多终端 | 抽屉支持**多个终端并存**：「新建」追加一个（旧的原样继续跑），头部出现 chips，点 chip 切换、chip 上的 `×` 只关那一个；「隐藏」只是把抽屉藏起来，pty 全部保活；只有退出 IDE 才统一结束 |

- 每个终端有自己的宿主 div（xterm 一旦 `open()` 就拥有那个节点），非活动的 `display:none`；切换时 `display:''` 再 refit 一次，隐藏的终端不占位也不丢进程。
- 第一个终端改为**首次打开抽屉时**才创建：xterm 必须 open 进一个有尺寸的盒子，隐藏抽屉没有尺寸。
- 关闭态不再卸载组件，只 `display:none` —— 这样「隐藏 → 再显示」不会重开 shell。
- 词条 `term.new` / `term.untitled` / `term.exited` / `term.closeOne` 等 zh/en 成对补齐（`i18n keys = 193 used = 190`）。

## 0.19.0 · 2026-12-12

**终端回到编辑器下面，这次是自己实现的。** 0.18.0 的「系统终端窗口」被替换掉（`wt.exe` 那套删了，Host 侧不再起独立窗口）。

架构三条腿，都归这个插件：

| 部分 | 做法 |
| --- | --- |
| pty | `ctx.get('subprocess').spawnTerminal({ argv, cwd, cols, rows, terminalType, graceMs })` —— 用 DSH 自己的 subprocess 服务（它内部就是 node-pty）。每个抽屉一个 pty，退出即 `terminate()` |
| 传输 | 四个小 POST（`pty-open` / `pty-input` / `pty-resize` / `pty-close`）+ 一条 SSE（`pty-stream`，base64 块）。输出在订阅前先入 backlog，慢一帧也不丢开头 |
| 渲染 | vendored xterm 5.5（`vendor/xterm/`，MIT，含 `addon-fit`），由 Host 从 `/dsh-ide/assets/*` 直接服务；客户端按需加载一次，`FitAddon` 负责行列，`term.onResize` 回传 pty |

- 布局与 VS Code 的 panel 一致：中间栏 `[编辑器][抽屉][状态栏]`，高度可拖、记忆在 `localStorage`；`Ctrl+J` 开合。
- 输入按 16ms 合并：按住一个键不会变成「每字符一个请求」。
- 关闭抽屉 / 退出 IDE 会 `pty-close`，也就是**结束这个 shell**（不是隐藏）。想保留历史需要另做「保活」，这版没做。
- 宿主侧安全边界不变：`pty-open` 只收 POST、`resolveScope` 定根、`canonicalTarget` + `within` 限界；`pty-input/resize/close/stream` 只认已登记的 pty id（未知 id 一律 404）。
- 测试从 132 涨到 **138**：新增的 6 条用假 `spawnTerminal` 把整条链路跑一遍（分配 → backlog 重放 → 输入 → 改尺寸 → 关闭 → 关闭后再用报 404），不在这台机器上起真实 shell。

## 0.18.0 · 2026-12-12

**放弃「借用宿主终端」，改成打开系统终端窗口。** 前面 0.17.x 的抽屉、停靠右侧、pwsh 偏好、快照还原全部移除（`client.js` 从 344KB 降到 292KB）。

原因是那条路本身不成立，不是缺一个补丁：

| 依赖 | 事实 |
| --- | --- |
| tab body 的挂载 | dockkit 只给「至少可见过一次」的 tab 挂 body（`everShown`）；body 一旦被搬出列，`tab.visible` 的判定就与它无关了 |
| body 里的 model | `TerminalBody` 的 `mount()` 卡在 `await remote.environment(...)`，或拿到已被 abort 的 view（abort 后 `mount()` 直接 return，phase 永远停在 `loading`）—— 两种都表现为「正在读取终端环境…」 |
| 模型接口 | `webTerminals.view()` 是 get-or-create，读一个不存在的 view 会凭空造一个（0.17.5 就是这样把整列打掉的） |

两条独立的状态机（dock 的可见性、controller 的 view 生命周期）叠加，任何一边修好都会被另一边推翻。**这不是再补一版能解决的事**。

现在的做法：`终端` 按钮 / `Ctrl+J` → 客户端 `POST /dsh-ide/fs/terminal {cwd}` → 宿主用系统自己的窗口打开终端：

1. 有 Windows Terminal → `wt.exe -d <工作区目录>`；
2. 否则 → `cmd /c start "" powershell -NoLogo -NoExit -Command "Set-Location -LiteralPath '<目录>'"`（命令行字符串，不受执行策略限制）；
3. 再不行 → `cmd /k cd /d <目录>`。

- 宿主侧只做「起进程然后放手」：`detached + stdio: ignore + unref`，没有 pty、没有屏幕模拟、没有需要照看的子进程。
- 安全检查照旧：`POST` only（链接/`<img>` 触发不了）、`fence` 同源、`resolveScope` 解析根目录、`canonicalTarget` + `within` 保证不出工作区。
- 实测：`wt.exe -d C:\Users\38600\dsh-plugins` 直接弹出 Windows Terminal 并停在该目录（这台机器上 `wt.exe` 在 `%LOCALAPPDATA%\Microsoft\WindowsApps`）。
- 代价说清楚：终端是**独立窗口**，不再嵌在编辑器下面。这是拿「位置」换「能用」——前面十轮的结论就是：要嵌入，就得自己实现 pty + 终端渲染，那是另一个项目，不该塞进这个插件。

## 0.17.8 · 2026-12-12

重启 DSH 之后 `新建` 仍然卡在「正在读取终端环境…」，说明不是上次那个幽灵登记留下的脏状态：

```
02:19:38 terminal-attach body=1055x191 xterm=1039x167 textarea=yes inert=true  status=no
02:19:44 terminal-attach body=1055x191 xterm=none     textarea=no  status=正在读取终端环境…
```

第一行是重启后第一次接管成功的终端；第二行是随后新建的那个 —— body 在、状态行在，`xterm` 没建。`idle` 与 `loading` 在 `TerminalBody` 里是同一句文案，所以它至少没有走到 `creating`：model 的 `mount()` 卡在 `await remote.environment(...)`，或者拿到的 view 已被 abort（`mount()` 在 abort 后直接 return，phase 就永远停在 `loading`）。

这一版不再赌「搬 DOM 一定成功」，加了一条**完全不搬节点**的路：

| 模式 | 做法 |
| --- | --- |
| 抽屉（默认） | 借用宿主 tab body，和以前一样 |
| **停靠右侧**（新增） | IDE 根节点让出右侧一列（`--dide-dock-right`），把它交给宿主自己画：宿主展开、宿主渲染、宿主的 xterm 和焦点。我们一个节点都不搬，也不碰 model |

- 抽屉头部的「停靠右侧」切换；`Ctrl+J` 关闭；退出 IDE 时 `--dide-dock-right` 清掉、右栏按快照收回。
- 让出的宽度每次根据 `[data-sidebar-right-panel]` 的实测宽度重算（窗口 resize / 每 1.5s 兜底），不做 React 重渲染 —— 只写一个 CSS 变量。
- `term.dockRight` / `term.dockHint` 两条词条（zh/en）。

判断依据说清楚：如果**停靠右侧**里终端能跑，而抽屉里不行，那就证明问题出在「搬过来的 body 的 model」，与宿主终端服务无关；如果停靠右侧同样是空白，那就是宿主终端服务本身在这台机器上不工作，得看 DSH 控制台。

## 0.17.7 · 2026-12-12

抽屉里的终端停在「正在读取终端环境…」不动。探针把两个不同的失败分开了：

```
02:16:23 terminal-attach body=1055x191 xterm=1039x167 textarea=yes inert=true  writable=true phase=connected
02:16:29 terminal-attach body=1055x191 xterm=none   textarea=no  inert=false status=yes writable=false phase=loading
```

第二行就是那个冻住的：body 在、状态行在，但 **model 一直停在 `loading`**（`TerminalBody` 把 `idle|loading` 都渲染成「正在读取终端环境…」）。`loading` 是 `mount()` 里 `await remote.environment(...)` 那一段，说明宿主侧的终端 RPC 没有回来 —— 属于 Host 进程里的状态，页面重载清不掉。

| 改动 | 原因 |
| --- | --- |
| 删掉自动「把 5.1 换成 pwsh」 | 它靠再开一个终端实现；遇到半创建的终端就是现在这种冻结画面。`新建` 才是换 shell 的显式入口 |
| 删掉 `terminalModelState()` 与探针里的 model 读取 | 那是最后一处 `webTerminals.view()`（get-or-create）。删完代码里不再有任何会创建 view 的调用 |
| `新建` 允许等一次 `launchShells` | 手势可以等，抽屉的自动打开路径不能等（0.17.5 那次就是这么把列弄没的）。这样点 `新建` 一定拿到 pwsh 路径 |
| 探针改为只读 DOM | `status=` 改为输出状态行文本（`正在读取终端环境…` 这类），比一个 `yes/no` 有用 |

**这次需要重启 DSH，不是重载**：卡在 `loading` 的终端属于 Host 进程，只有重启能清掉。重启后那些终端已经不存在，抽屉里会显示「缺少终端」，点一次 `新建` 就是 PowerShell 7。

## 0.17.6 · 2026-12-12

0.17.5 把抽屉弄回了「没找到宿主的右侧终端」。census 一看就明白：

```
expanded=true tabs=guide:tab4,terminal:tab14,terminal:tab15 active=terminal:tab15
               wanted=tab15 bodies=0 terms=0 panels=0 sessions=1 floats=0
```

`sessions=1` 但在 `panels=0` —— 宿主的右栏**面板本身没渲染**（seat 的 `surface === undefined` 时直接 `return null`），所以根本没有可借的 tab body；而每个失败轮次还各开了一个终端（tab14→15→16→17）。

| 上一版做错的两件事 | 现在 |
| --- | --- |
| 为了判断「已有终端是不是 5.1」，对任意 tab 调 `webTerminals.view(sessionId, tabId, '')`。`view()` 在缓存 miss 时**会创建**：contentId 传的是空串，等于在宿主侧凭空登记了一个没有内容的终端，随后整个 session 的 sidebar surface 就没了 | 不碰 model。判据改成** tab 标题**：用户终端的 `info.title = shell.name`（`index.ts` 的 user 分支），所以标题 chip 上写的就是 shell 名（`powershell.exe` / `pwsh.exe`），只读 DOM |
| 打开终端前 `await launchShells` 再开 | 打开路径同步执行（回到 0.17.4 的形态），`launchShells` 改到后台解析；解析完再决定要不要把 5.1 换成 pwsh |
| 等不到 body 时会「再开一个」 | 加 `no-panel` 档：`[data-sidebar-right-panel]` 数量为 0 时**不再开新终端**，只报现场（`terminal-missing no-panel …`）。之前那四个 tab 就是这么来的 |

- `upgradeDrawerShell()` 现在无参：读 `termStore.tabId` 对应的标题 chip，命中 `powershell` 才按 pwsh 开一个新的，`drawerShellUpgraded` 保证一页只做一次。
- 注：0.17.5 造成的多余终端 tab（tab14–17）需要你在右栏手动关掉，代码不去动别人的 tab。

## 0.17.5 · 2026-12-12

抽屉里的终端一直是 **Windows PowerShell 5.1**，不是 pwsh 7。原因在宿主选 shell 的顺序：

```ts
path = shells.find(s => s.path === preferredShell())?.path ?? shells[0]?.path
```

`shells[0]` 是宿主环境的默认 shell，这台机器上是 5.1；`pwsh` 虽然已经在 `shellCandidates` 里，但没人选它。

| 做法 | 说明 |
| --- | --- |
| 抽屉自己挑 pwsh | 每次开抽屉前问一次宿主 `launchShells`（`webTerminals`），从菜单里挑 `pwsh`（不看位置，宿主把默认项排第一），记在模块里，之后 `openTabIn(…, { params: { shellPath } })` 用它开终端 |
| 已有的 5.1 终端升级一次 | 打开抽屉时若当前终端是 `powershell`（`state.info.shell` 判断），就按 pwsh 开一个新的并跟过去；旧 tab 留在栏里不动。只升一次，避免刷 tab |
| **不动** 正常模式的选择 | 没有写 `localStorage['dsh.terminal.shell']`（那是宿主 guide 的 shell 菜单用的）。普通模式里想换 shell 仍然在菜单里点，两个模式互不影响 |

- `pickDrawerShell()` 抽成纯函数便于测试；`shell cases = 5` 钉住「宿主列表里 5.1 在前也不许选它」「大小写 / `.EXE` / POSIX 路径」「没有 pwsh 就退回宿主默认」。
- 之前那条「新建时用哪个 shell」的隐式行为现在显式了：`openFreshTerminalTab(shellPath)`。
- 已知取舍：第一次打开抽屉时，如果栏里已经有一个 5.1 的终端 tab，会多出一个 pwsh 的 tab（旧的留着，因为你可能在正常模式里还要用它）。

## 0.17.4 · 2026-12-12

0.17.3 号称「退出即还原」，但用户实测没变化。日志一行说明原因：

```
terminal-restore  was=true/tab13  did=none
```

快照本身就是被污染的状态 —— 早期没还原的版本把右栏展开在终端上，宿主把这份布局**持久化**了，之后「还原到快照」等于忠实地还原了那份污染。所以「还原」这个思路对历史状态无效。

| 问题 | 处理 |
| --- | --- |
| 退出 IDE 后右栏仍展开在终端上 | 还原规则从「恢复快照」加一条：「**只要这里会露出的 tab 是终端，就收起**」。顺序也改了：先回填原来的 tab（若它还在且不是当前 tab），再看此刻露出的是什么 —— 如果回填成了 Files/Guide，列保持展开不动；如果只剩终端，收起 |
| 只在 IDE 里开过抽屉、原本收着 | 保留原规则：`saved.expanded === false` → 收起 |

- `terminal-restore` 的 `did` 现在是步骤列表：`refocus` / `collapsed` / `collapsed-terminal`，例如 `did=collapsed-terminal`。
- `scripts/smoke.cjs` 新增 5 条 `restoreSidebar` 用例（`restore cases = 5`）：把函数从产物里切出来，喂假 service，钉住三条不变量 —— 露出终端就收起、本来收着就收起、能靠回填 tab 让终端不在前台时列不许动。反向验证过：把条件换回 0.17.3 的单条规则，第一条用例立刻变红（`''` vs `toggle`）。
- 取舍：如果用户在正常模式里本来就展开着右栏、且停在终端上，退出 IDE 后会变成收起 —— 这正是这次要的效果；想保持展开，把右栏切到别的 tab 再进出一次即可。

## 0.17.3 · 2026-12-12

终端抽屉能用了，但**退出 IDE 后宿主的右栏停在被 IDE 打开的状态**（终端展开着）。要求是两边互不影响。

| 问题 | 根因 | 处理 |
| --- | --- | --- |
| 退出 IDE 后右栏还是展开的、还停在终端 tab | 还原原本挂在两个副作用清理里：抽屉关闭时（`open=false`）会跑，**退出 IDE 时不会** —— 那时 `open` 仍是 `true`，卸载清理里那条 `if (!termStore.open) restoreSidebar()` 直接跳过，只能靠另一个「卸载时还原」的 effect，而它和 detach 的先后没有保证 | 退出走 `closeIde()`：先 `leaveTerminalArea()`（同步 detach → 再还原），**再**撤 overlay。顺序反过来会踩坑：先折叠会让宿主卸载 tab body，而 React 会去删一个已经不在自己父节点里的子元素 |
| —— | 还原要还原两样东西 | `expanded`（原来是收着就重新收起）+ `activeTabId`（原来是哪个 tab 就回到哪个，前提是它还开着） |

- `terminalDetach` 由 relocation effect 发布，`closeIde` 拿到它同步归还 body；卸载路径仍保留同样的顺序（detach → restore）作为兜底。
- 新增 `terminal-restore` 探针：`was=<expanded>/<tabId> did=collapsed|none|…+refocus`，退出时往日志写一行，便于确认到底还原了什么。
- 预期行为：进入 IDE 前右栏是收着的 → 退出后还是收着；原来是展开在别的 tab → 退出后还在那个 tab。终端 tab 本身保留（它是真实 pty，关掉等于杀进程）。

## 0.17.2 · 2026-12-12

探针日志（`terminal-attach`）写得很清楚：

```
body=1055x189 xterm=none textarea=no inert=false status=no writable=true phase=connected
```

`writable=true phase=connected` 说明终端**是活的**，但搬进抽屉的那个节点里 `xterm=none textarea=no` —— 搬错了东西。原因：`data-sidebar-right-tab` 这个属性**同时挂在 tab 的标题 chip 和 body 上**，而标题 chip 在文档里排在前面，`querySelector` 先命中它。抽屉里那行 `>` + `powershell` 就是 chip 的内容，真正的终端留在宿主自己弹出的**浮动面板**里（截图里中间那个白框）。

| 问题 | 根因 | 处理 |
| --- | --- | --- |
| 抽屉里是「powershell」这几个字，不是终端 | 0.17.1 为了让懒加载的 chunk 先搬后等，去掉了「body 里必须有终端」的检查 —— 于是标题 chip 被当成 body 搬走了 | 选择器收严成 `div[data-sidebar-right-tab="…"]`（chip 是 `span`）**且**必须已经含 `[data-sidebar-terminal]`；`adopt()` 搬之前再复查一次 |
| 编辑器上多出一个白色浮动终端窗口 | 列处于折叠状态时 `openTabIn` 不会 dock，宿主的 placement 把它放进浮动面板 —— 而浮动层在 overlay 之上。这是 0.17.1 那句「等不到就再开一个」的副作用 | 不再盲目开新终端：等不到就先 **`dock(paneId)` 把浮动面板收回栏内**；只有确认列已展开时才允许再开一次（`canRevealByOpening()`），否则只报现场，不制造新窗口 |
| 打开抽屉时浮动终端仍浮着 | 打开流程里 `focus()` 只会把浮窗抬起来 | `requestTerminalTab()` 里先 `dockFloatingTerminal()`，再 focus |

- 浮动面板的 pane id 取自 `[data-dockkit-float]` 属性，`dock` 走的是宿主自己的 `sidebarRight.dock(paneId)`。
- `scripts/smoke.cjs` 第二条用例改回「不含终端的 body 永远不许搬」，注释里记下这次的踩点（标题 chip 也带同一个属性）。

## 0.17.1 · 2026-12-12

点「终端」后的三连：先是**报「没找到宿主的右侧终端」**，接上之后**打不了字**，而且**打开抽屉会改掉正常模式的右栏状态**。

| 问题 | 根因 | 处理 |
| --- | --- | --- |
| 点了「终端」显示「没找到宿主的右侧终端」 | 右栏里那个终端 tab 早就存在（宿主的 `active()` 能报出 `tab3`），但 **dockkit 只给「至少可见过一次」的 tab 挂 body**（`LJ` 里的 `everShown`），这个 tab 从没被 reveal 过 → 页面上根本没有可搬的节点。光把列展开也变不出来 | 第一次等不到 body 就**自己再开一个终端**（`openTabIn` 是宿主唯一「同一步里展开列 + reveal tab」的动作），再等一轮；仍失败才落提示，并把现场打进日志 |
| 终端显示出来了，键盘没反应 | 三层都可能：① xterm 的输入走它自己的 helper textarea，搬完 DOM 后没人给它焦点；② `write()` 在 `!state.writable` 时直接 return —— 终端若被别的控制方持有（智能体开的）就是只读；③ xterm 只在自己的 ResizeObserver 里 fit，而 `measure()` 在宿主认为 tab 不可见时提前返回 | ① 开抽屉/点「新建」时显式 `focus()` 那个 textarea，抽屉上再挂一层 pointerdown 兜底；② 用 `webTerminals.view(sessionId, tabId, …)` 拿到**同一个** model（控制器按 tab id 缓存视图），`writable===false` 时调 `model.connect()` —— 就是宿主 UI 上那个「接管」；③ 搬完给抽屉高度做一次 1px 抖动，逼 ResizeObserver 再跑一次 |
| 关掉 IDE 后右栏是展开的、还停在我没选的 tab 上 | 借用终端必须先展开列并 reveal tab，这两步改的是宿主的布局状态 | 打开抽屉前快照 `{expanded, activeTabId}`；关抽屉或退出 IDE 时**先把 body 搬回原处，再恢复快照**（顺序写在 cleanup 里；`attempt` 变化不算关闭） |

- 放宽一条规则：**记录过的 tab id 允许先搬、后等终端段落渲染**（`LazyTerminalBody` 的 509KB chunk 有时还没到）。id 的来源只有终端服务与「已经含终端的 body」，所以它一定是终端 tab；要求 body 里必须已有终端的那条，只留给无记录时的兜底查找。
- `terminal-missing` 现在带 census：`expanded / tabs / active / wanted / bodies / terms / panels / sessions / floats`。
- 新增 `terminal-attach` 探针（每次接管写一行）：`body= xterm= textarea= inert= status= writable= phase=`，把「xterm 没拿到盒子」「焦点在别处」「终端是只读」三种情况分开。
- `package.json` 版本 `0.17.0` → `0.17.1`。
- 已知取舍：抽屉会复用/新建一个真实终端 tab，所以关掉 IDE 后右栏里会留着它（收着），但展开状态与选中的 tab 会恢复原样。

## 0.16.4 · 2026-12-12

一条：整页刷新（冷启动、顶栏「重载」、HMR 之外的任何 reload）之后，IDE 的界面语言变成英文，而应用本身还是中文。根因是语言在**错误的时刻**取了一次快照，不是词条缺失。

| 问题 | 根因 | 处理 |
| --- | --- | --- |
| 刷新后 IDE 全变英文 | `const LANG` 在 `client.js` 求值那一刻读 `document.documentElement.lang` 并定死；而本包是 `dsh.client.immediately`，进的是 boot 的 **bootstrap 批次**，按 `dsh-client-modules` 的 `bootInjections` 跑在 Vite shell 之前——那时 `<html lang="en">` 还是 `index.html` 里写死的静态值，真正把它改成 `zh-CN` 的 locale 插件属于 application 批次，还没 apply | 语言改为**用的时候再解析**（`activeLang()`）：先问 `ctx.get('locale').getSnapshot().active`，取不到才回退 `<html lang>` / `navigator.language` |
| 顺带：改语言要重开页面才生效 | 同上，快照只取一次 | 惰性解析 + 500ms 缓存，切语言后下一次渲染就是新语言，不用 reload |
| 顶栏「重载」等于把 IDE 打回英文 | 「重载」调的是 `window.location.reload()`，走的正是上面那条冷启动路径 | 随第一条一起修好；「重载」现在只换代码，不换语言 |

- `src/01-i18n.js` 的 `// @needs` 补上 `clientCtx`（构建的依赖检查会拦）。
- `scripts/smoke.cjs` 新增 4 条语言解析用例：把 `activeLang()` 从产物里抽出来，喂假 world 跑。其中「locale=zh + `<html lang>="en"` → 必须 `zh`」就是这次的回归点；旧代码在同样输入下返回 `en`，用例是红的。另外改掉表头锚点（`const LANG` → `let langCache`），否则词条对齐检查找不到表尾。
- `package.json` 版本 `0.16.3` → `0.16.4`：`/ping` 读的是它，用来确认 Host 半已经加载新产物。

## 0.16.3 · 2026-12-12

一轮完整审查后的修复。四条会真的咬人：重命名静默覆盖、大文件预览空白、切换工作区时「取消」被忽略、`rename`/`trash` 的边界泄漏。`npm test` 从 116 条涨到 126 条，新增用例先对着旧代码跑过一遍——8 条全红，改完才绿。

### 数据安全（Host）

| 问题 | 处理 |
| --- | --- |
| `rename` 直接 `fs.rename`，目标同名文件被静默替换且不进回收站 | 目标存在时返回 409 `目标已存在`；源与目标同名返回 400 |
| `trash` 只拦了 `.dsh-ide-trash` 自身，传工作区根目录会走到底层并回 `EPERM: … rename 'C:\…'`（带绝对路径） | 根目录直接 400 `不能删除工作区根目录`；`moveToTrash` 的 rename 失败改为只回错误码 |
| `writeAtomic` 只把 rename 包在 try 里，写临时文件失败会留下 `*.dsh-ide-*.tmp` | 两步一起包，失败一律清理临时文件 |
| `trimTrash` 用字符串排序判断新旧 | 解析 id 里的时间戳排序（格式变化时不会删错） |
| `/log` 把序列化后的 JSON 直接 `slice(0, 8KB)`，截断后是半截 JSON，整个日志文件不可解析 | 先裁剪字段再序列化，单行始终是合法 JSON |
| 已知根集合缓存 1 秒：刚建好的工作区在缓存窗口内会拿到 403 | 未命中时强刷一次注册表再拒绝 |

### 逻辑（Client）

| 问题 | 处理 |
| --- | --- |
| 大文件（plainMode）切到预览是**空白**——预览只用 `doc.rows`，而 plainMode 不切行 | 预览自己派生行数组（`previewRows`），并对 >4000 行显示提示 |
| 切换工作区/会话时先弹「切换吗」，`closeIde` 再弹一次「退出吗」；第二次点取消被忽略，照旧切走并清空标签 | `closeIde(skipConfirm)` 返回布尔：调用方已确认过就不再问，`reopenAround` 尊重返回值 |
| 会话解析失败时把 `process.cwd()`（profile 目录）当工作区，后续全部 403 | 检查 `/session` 的 `resolved`；拿不到就不绑定根，并提示用「打开文件夹」 |
| 中文输入法按 Enter 选词时插入换行 + 缩进 | `isComposingEvent()` 统一挡掉 IME 的 keydown（编辑区与查找框） |
| 只读标签（截断 / GBK）仍能被 Enter/Tab/括号配对改写，还会亮「未保存」 | 编辑器 keydown 先看 `isWritable(tab)` |
| 缩略图缓存 key 用 `text.length`，等长替换后不重绘 | 改用文档序号（`docId`，WeakMap 计数） |
| 外部改动监听一次最多 64 个路径，多出的标签永远不检测；文件被删时判成「没变化」 | `stats` 按 60 分批；`null` 版本号标 `stale` |
| 目录重命名后，`editorScroll` 与搜索结果仍指向旧路径 | 与标签一起做前缀重映射 |
| 状态栏每次按键全量 `split` 数行；光标行列每次从 0 扫到光标 | 行数取自已缓存文档；行列改用文档行首偏移二分（plainMode 保留增量扫描） |
| Ctrl+S 打在图片/PDF 标签上毫无反馈 | 提示「不是文本文件，没有可保存的内容」 |
| 8MB 文件经 JSON 转义后可能超过 9MB 写入上限，只回一句 `body too large` | 保存前预检序列化长度，给明确提示 |
| 快速打开里子序列命中与精确命中混排 | 精确命中永远排在子序列命中之前 |
| `layoutBlank` 无视 `DEBUG` 每次进 IDE 都写一条 `chat-layout` 日志 | 与其它探针一起收进 `DEBUG` |

### 安全与生命周期

- `/raw` 现在一律带 `x-content-type-options: nosniff`；`image/svg+xml` 额外带 `content-security-policy: … sandbox` 与 `content-disposition: attachment`——同源直出可执行文档等于把整套文件 API 交出去，图片与 PDF 的内联查看不受影响（`tests: raw keeps a scriptable document inert`）。
- 注入的 `<style>` 与 `window.__dshIde` 都随 `ctx.effect` 销毁，HMR 反复 apply 不再残留。

### 仍按原样保留（有意为之）

- `.xlsx` 里 `FFFFFF` 的实心填充仍当作「无填充」：暗色主题下白底单元格成块是更大的视觉问题。
- 编辑器「预览 ↔ 编辑」切换仍会回到顶部：与 0.15.3 修过的「打开跳到末尾」同源，但改变它需要重做滚动恢复，单独排期。
- `buildDocument` 在打字时仍会整份重切：高亮层要立刻显示新文本，这一份成本是「透明 textarea + 着色层」结构的固有代价，等虚拟滚动回来再动。

### 配套

- `package.json` 版本从 `0.11.0` 提到 `0.16.3`：`/ping` 读的就是它，之前和 git 里的 0.16.2 已经脱节。
- `docs/DETAIL.md` 修正两处过期说明（删除可撤销、会话滚动策略）。
- `scripts/host-test.cjs` +10 条：重命名不覆盖、工作区根不可删、`/raw` 头、日志可解析、新建工作区立即可用。

## 0.16.2 · 2026-12-12

- 缩略图的视口高亮改为「鼠标在轨道上才绘制」，移出即消失（此前常显，看起来像一块灰斑）。

## 0.16.1 · 2026-12-12

- 切到编辑模式时缩略图立刻出现：挂载后补一次测量 + 绘制，不再等到下一次滚动或 280ms 防抖。

## 0.16.0 · 2026-12-12

- 撤回行虚拟化与「全部层结构」改造，回到朴素渲染：虚拟化那版在真实设备上对位良好，但切换/滚动时出现整屏错位与卡顿，收益不抵风险。
- 保留上一轮profile 得出的有效优化（高亮元素缓存、命中按行分桶、minimap 节流、文档按路径缓存）。

## 0.15.3 · 2026-12-12

- 修「打开大文件总跳到末尾」：先 focus 再恢复滚动，等 React 改完 value 再定位。
- 修「切回编辑模式 minimap 消失」：模式变化触发一次重测与重绘。

## 0.15.2 · 2026-12-12

- 回退到「滚动同步」的着色层，修好编辑模式滚不动（transform 平移那版在编辑态与实际滚动脱钩）。

## 0.15.1 · 2026-12-12

- 从大文件切到小文件时窗口越界导致渲染崩溃：可见行窗口按新文档重新夹取。

## 0.15.0 · 2026-12-12

回到「大文件也高亮」，并撤掉为排查加入的手动开关。

- 阈值恢复原样：只有超过 2MB、或超过 2 万行、或单行超长且文件超 400KB 时才转纯文本；几千行的文件正常着色。
- 移除标签栏的 `Aa` 按钮与右键里的「切换为纯文本」：它是为这轮排查加的，既然结论是「卡就卡」，就不该在界面上留一个实验性按钮。小眼睛（编辑/预览切换）是老功能，保留。
- 滚动度量改为默认关闭，需要时用 `localStorage['dsh-ide:perf'] = '1'` 打开，避免平时往日志里写东西。

### 这一轮排查的落点

| 观测 | 数据 |
| --- | --- |
| 每帧我们的 JS（算窗口） | 0.1ms |
| 逐行层渲染（Profiler） | 0ms |
| 着色滚动 | 平均帧间隔 12–20ms，偶发 92–290ms 长任务，约每 300ms 一次 |
| 纯文本滚动 | 无长任务，顺 |
| 会话完全静止 | 无卡顿（无 idle-frames），说明长任务由滚动引出 |
| 长任务离最近一次窗口步进 | 多数 1–4ms（`taskToWindowMs`） |

保留的改动（对位均量到 0.000px）：虚拟滚动、高亮层与行号槽改用 transform 平移、行位置用 transform、画布 layout containment、minimap 不再每帧重绘、文档按路径缓存、关闭查找后不再全量扫描。
撤回的改动：运行期切换渲染路径（先闪屏、后直接滚不动）。

剩下的 ~90ms 长任务发生在浏览器内部（绘制/光栅）；本机 Chromium 不支持 `long-animation-frame`，无法再往下拆。它只在「着色 + 几千行」时出现，纯文本路径没有——这是「透明 textarea 承载文本 + 另起图层着色」这一结构的固有代价，换掉文本承载方式才能根治，不在本轮范围。

## 0.14.2 · 2026-12-12

撤掉运行期降级，改为「大文件默认纯文本」——该默认在 0.15.0 又被推翻，见上。

## 0.14.1 · 2026-12-12

滚动降级改为「隐藏彩色层 + 显示 textarea 文字」：高亮模式在该版本下会直接滚不动，已撤回。

## 0.14.0 · 2026-12-12

滚动时自动降级为纯文本、停手补色：切换时闪屏并卡顿，已撤回。

## 0.13.x · 2026-12-12

- 0.13.0：高亮层与行号槽不再滚动，改用 transform 平移视口大小的窗口（对位 0.000px 复测）。
- 0.13.1：增加静止帧采样（`idle-frames`），确认静止时不卡。
- 0.13.2：修 `buildDocument` 的 memo 漏依赖导致开关无效。
- 0.13.3：修纯文本模式下滚动目标走错分支、文字不跟随的问题。

## 0.11.0 · 2026-12-12

编辑区虚拟滚动。两万行文件不再一次性建 4 万个行容器。

### 结构

- 新增 `src/21b-codelayers.js`：`lineWindowFor()` 从一个 `scrollTop` 与视口高度算出要挂载的行区间（上下各留 14 行余量），`useLineWindow()` 跟随 textarea 的滚动盒、用 `requestAnimationFrame` 合并成每帧一次更新。
- 高亮层与行号槽都改成「一个高度等于全文的容器 + 绝对定位的可见行」：**textarea 仍然是唯一的滚动者**，`scrollTop`/`scrollLeft` 照旧同步给两层，`scrollHeight` 与 textarea 一致（3000 行实测两边都是 60016px）。
- `buildDocument()` 现在测得**准确的最长行**（原来只量前 4000 行），用它给高亮层的画布 `min-width`，横向滚动时高亮不会提前截断。

### 对位验证

不是「看起来对」，是量出来的：临时页面里并排放两个同样的编辑框，一个逐行完整渲染（对照组），一个用真实 `lineWindowFor()` 虚拟化，滚动到同一位置后逐行比较相对各自层顶的坐标。

```
window 47…98 / 3000 — 51 rows mounted
scrollTop ref=1234 virt=1234 · scrollHeight ref=60016 virt=60016
canvas height=60000px expected=60000px
max |Δtop| text  = 0.000px · |Δleft| = 0.000px · |Δheight| = 0.000px
max |Δtop| gutter= 0.000px
sweep 0:0.000  1234:0.000  7777:0.000  59990:0.000
RESULT: ALIGNED
```

四个滚动位置（含落在行中间的 1234、接近末尾的 59990）偏差全部 0.000px，行号槽同样 0.000px。

### 边界

- `plainMode`（>2MB / >2 万行）仍然直出全文、不虚拟化，也不再切分文本。
- 预览模式（眼睛按钮）仍是静态渲染最多 4000 行，没跟着改。

## 0.10.1 · 2026-12-12

继续处理热路径。

- **关闭查找条后仍在扫全文**：命中列表的 memo 只依赖文本、查询与大小写，查找条关掉后残留的 query 依旧让编辑器每按一次键就 `indexOf` 扫一遍全文件。加 `find.open` 守卫并纳入依赖。
- **切换标签重复切分文档**：行数组与行首偏移按「路径 + 文本」缓存（12 条，文本值相等才命中），切回没改过的标签不再重新 `split`。实测 280KB / 6390 行切一次 0.6 ms，命中缓存 0.000 ms。
- **超大文件不再切分**：plain 模式本来就直出原文，却仍然把 2MB 文本拆成几万个字符串。现在先用一次不分配的单遍扫描算出「行数 + 最长行」再决定 plain；plain 时跳过切分（2.2MB / 51113 行的文件直接省掉 5 万个字符串和 5 万元素数组）。
- **minimap 窗口缩放后被拉伸**：画布尺寸取自 CSS 盒子，窗口大小变了要等下一次滚动才重算。补了 resize 监听（rAF 合并）。
- **表格单元格加 `title`**：列宽裁掉的内容可以悬停看全，长文本不再只能靠拉宽列。

验证：`npm test` 116 项全过；另用脚本核对 `buildDocument` 的六种输入（普通、空文本、缓存命中、编辑后失效、2.2MB、25k 行、长行小文件保住高亮）。

## 0.10.0 · 2026-12-12

渲染路径上两处明显的浪费，加三个可见性小毛病。纯前端，重载即可。

### 少渲染

- **文件树不再随每个字符重渲染**：每行原来都 `useStore(editorStore)` 订阅整个编辑器状态，打字时每次 `set` 都让整棵树重渲一遍。改成 `TreeRow` 由 `FilePane` 传入 `tree` 快照与预先算好的 `active` 布尔（连同 `activePath` 一起下传），并用 `React.memo` 包住——现在只有「失去高亮」和「获得高亮」那两行会重渲染。
- **编辑区不再订阅 `uiStore`**：`EditorPane` 里那个 `ui` 变量根本没被用到，却在每次保存、每条状态栏消息、busy 切换时把整个编辑器（含 2 万行容器）重渲一次。删掉。

### 少手动找

- **活动标签自动可见**：从树里打开的文件如果落在标签条可视区外，标签条会自己滚过去（不是 `scrollIntoView`，避免连带滚动别的容器）。
- **`Ctrl+P` 面板跟随高亮**：方向键移动选中项时列表跟着滚，不再出现「选中项在视口外，按回车打开的是看不见的那个」。
- **新增「在文件树中定位」**：标签右键菜单第一项，或 `Ctrl+Shift+E`。逐级展开父目录（懒加载，按需 `loadDir`），把行滚到中间并闪一下高亮。

### 验证

- 假 DOM 验过：行的活动态正确落在嵌套文件上；`ancestorDirs()` 在 Windows 反斜杠、带尾斜杠、大小写不同、POSIX 路径、跨盘路径（返回空）五种输入下结果正确。
- `npm test`：build --check、smoke（补了 `React.memo` 桩）、host 116 项全过。

## 0.9.7 · 2026-12-12

把这几天的新改动整体过一遍，修掉复查时发现的四处问题。

- **表格滚动时的重复计算**：`sheetWidths()` 每次渲染都会扫前 400 行算列宽，而滚动是按动画帧触发重渲染的——2000×200 的表等于每帧 40 万次遍历。改成 `useMemo`，只在切换工作表/内容变化时算一次；`CsvView` 里内联的 sheet 对象也改为一并记忆，否则网格的 memo 永远失效。
- **diff 面板的 cwd 缓存会串会话**：`reviewCwd` 是单值缓存，IDE 换会话后仍用旧会话的 cwd 拼相对路径。改成按 sessionId 的 Map。
- **截断读取会把 UTF-8 误判成 GBK**：超过 8MB 的文件只读头部，切点可能落在一个 3 字节汉字中间，严格解码失败后就落到 GB18030 分支，正文变成另一种乱码。现在截断读取允许从尾部退 1–3 字节再试，完整读取不变。
- **UTF-16BE 奇数长度会抛异常**：`swap16()` 对奇数字节抛错，一个被截断的 BE 文件会让请求 500；补上长度判断。
- 另外把此前误提交进仓库的空测试文件 `新建 DOCX 文档.docx` 删除。

Host 回归 114 → 116 项，新增「8MB 切点落在汉字中间仍按 UTF-8 解码」与「截断标记正确」。

## 0.9.6 · 2026-12-12

diff 面板（应用自己的改动视图）也能把文件送进中间编辑区，同时不拆掉它的文件下拉。

- 面板里的文件名按钮（`data-review-file`）**普通点击仍然展开切换菜单**——那是它唯一的作用，抢掉就废了。
- 新增两个入口：
  1. 标题栏那个「打开文件」工具按钮（`data-review-tool="open-file"`）：原本调 `openResource()` 打开应用自己的查看器，现在改开中间编辑区。
  2. `Ctrl/Cmd + 点击`文件名按钮：同样开在中间，并且因为 `preventDefault` 菜单不会弹出。
- 路径来自选择器按钮的 `data-review-file`，可能是相对路径；相对路径按**会话 cwd**（Host `/session` 返回）拼，不是按 IDE 当前打开的目录——两者可以不同。绝对路径原样使用，第一次解析后缓存。
- 监听挂在 `document` 上（面板在我们的三栏之外），只在 IDE 模式下生效；IDE 关闭时原行为不受影响。
- 假 DOM 验过：相对路径按会话 cwd 解析、绝对路径原样、无文件的面板返回空（不拦截）。

## 0.9.5 · 2026-12-12

上一版只认「交付文件卡片」，漏了消息里最常见的「已编辑 N 个文件」卡片——那是另一个组件（`data-changed-files`），点行按钮时应用会打开自己的 diff 面板，文件并不会进中间编辑区。

- 新增 `changedFilePath()`：从点击处的 `aria-describedby` 取出 id，用 `document.getElementById` 找到同一行里那个隐藏的路径 span；单文件卡片的标题按钮用同一条通路。找不到时回退到 `li` 内的 `span[hidden]`。
- 多文件卡片的标题（展开「全部 N 个文件」那一行）没有路径信息，保持原行为，继续展开列表。
- 两条通路共用同一个 click 拦截：命中后 `preventDefault` + `stopPropagation`，再走 `openPathFromSession()`。
- 用假 DOM 验过四种情形：行按钮、行内路径 span、单文件标题、无路径的分组标题（必须返回空，不能拦掉应用的展开动作）。

## 0.9.4 · 2026-12-12

点会话里的文件卡片，文件直接开在中间的编辑区。

- 卡片结构是 `<div data-presented-file>` 包着一个按钮，按钮的 `title` 是**按会话 cwd 解析好的绝对路径**（`resolveWorkspacePath` 的结果）。IDE 在右栏上以捕获阶段监听 click，命中卡片后取这个路径、`preventDefault` + `stopPropagation`，再交给 `openPathFromSession()`——它会在需要时先切到文件所属的工作区，然后在中间打开。
- 卡片标题（文件名那一行）也会被识别：取祖先卡片里的按钮路径，所以点名字同样有效。
- 相对路径（少数场景 title 给的是相对名）会拼到当前工作区根上，分隔符按根的风格统一。
- 右键菜单里的「在 IDE 中打开」保持不变；应用自带的预览在 IDE 模式下不再弹出。

## 0.9.3 · 2026-12-12

压缩布局不再用固定比例——1:5:4 在 1300px 窗口下把文件树压到 133px，文件名全被截成「Auto…」「downloadl…」。改成按可用宽度算出来的三档：

- 文件树：`clamp(16%, 200, 260)` px，保证放得下常见的文件名
- 会话：剩余空间的 42%，夹在 `[300, 45%]` 之间
- 编辑器：拿剩下的（1323px 窗口下约 48%；1900px 以上约 50%）

| 窗口宽 | 文件树 | 编辑器 | 会话 |
| --- | --- | --- | --- |
| 1000px | 200 | 456 | 330 |
| 1200px | 200 | 572 | 414 |
| 1323px | 209 | 638 | 462 |
| 1600px | 254 | 773 | 559 |
| 2000px | 260 | 1001 | 725 |

- 触发条件不变（左右两栏会让中栏低于 1/3 时进入）。
- 像素宽度直接下发到 DOM，`dide-main-compact` 只负责 `min-width:0`；拖分隔条时从画面上的宽度开始拖，之后的宽度归你，窗口再变才交回自动。
- 改动涉及 `compactWidths()`（03-layout）、`IdeShell`（27-popups）与 CSS。

## 0.9.2 · 2026-12-12

压缩布局的比例从 2:4:4 改成 **1 : 5 : 4**（文件树 10% / 编辑器 50% / 会话 40%）。

- 只改份额：`COMPACT_SHARES = [1, 5, 4]`，CSS 里左栏 `flex: 1 1 0`、中栏 `flex: 5 1 0`、右栏 `flex: 4 1 0`。
- 触发条件、拖拽接管、窗口变化后交回自动的规则都不变。
- 实测 1200px 宽：左 120 / 中 600 / 右 480。

## 0.9.1 · 2026-12-12

压缩布局的比例从「三等分」改成 **2 : 4 : 4**（文件树 20% / 编辑器 40% / 会话 40%）。

- 触发条件不变：左右两栏的宽度会让中栏落到总宽的 1/3 以下时才进入压缩模式。
- 实现换成三个份额：`.dide-main-compact` 下左栏 `flex: 2 1 0`、中栏与右栏各 `flex: 4 1 0`；类名与函数名从 `thirds` 改为 `compact`，免得再名不副实。
- 压缩模式下拖分隔条，写回状态的初始值也改成 2:4:4 的等效像素，手感与画面一致。
- 实测 1200px 宽：左 240 / 中 480 / 右 480（两个 7px 分隔条摊掉 14px）。

## 0.9.0 · 2026-12-12

窄窗口下三栏自动三等分。纯前端，重载即可。

### 规则

- 判断依据不是「窗口小于某个断点」，而是**中栏会不会被挤到总宽的 1/3 以下**：`left + right > width × 2/3` 时三栏各占 1/3。这样在 1600px 窗口里如果把右栏拖得很宽（中栏只剩 400px）也会触发，而在 1200px 但左右都窄时仍保留手动宽度。
- 三等分时两栏的像素宽度不再下发给 DOM，改由 `flex: 1 1 0` 均分（实测 1200px → 400 / 398 / 402，两个 7px 分隔条占差）。
- 宽度来源换成分栏容器自身的 `ResizeObserver`（不是 `window.innerWidth`），IDE 面板被别的布局挤压时也算数。

### 交互

- 三等分状态下拖分隔条不会「拖不动」：先把可见的三等分宽度写进状态再开始拖，手感连续。
- 拖过之后按你拖的来（`manual`），直到窗口尺寸变化超过 24px 再把决定权交回自动规则。
- 双击分隔条复位默认宽度，行为不变。

### 验证

用真实布局引擎量过：1200px 宽下 `dide-main-thirds` 得到 400 / 398 / 402，普通模式得到 268 / 457 / 468。

## 0.8.2 · 2026-12-11

把「编码说明」从错误提示改成中性提示。

- **红色的来源**：横幅只有基础类 `.dide-banner`（颜色写死为 `state-error`）和 `.dide-banner-quiet`（只加 `color`），而 quiet 的声明在文件更早的位置，同权重下后者被基础类覆盖——于是「只读说明」和「大文件已关高亮」这两条一直显示成错误色。
- 改成 `.dide-banner.dide-banner-quiet`（双类选择器）胜出，颜色取次要文字色，底色取卡片色；`plainMode` 横幅同时变正常。
- 去掉打开 GBK 文件时那条状态栏提示：横幅和状态栏右侧已经各说了一次，再弹一条只会像报错。
- 只读被真的触发时（`Ctrl+S`）仍用红字提示，那是需要用户注意的动作。

## 0.8.1 · 2026-12-11

修乱码：支付宝/微信/银行导出的 CSV 是 GBK，此前一律按 UTF-8 解码，正文成了替换字符。**Host 与客户端都改了，需要重启 DSH。**

### 编码识别

- 宿主 `decodeText()` 依次判断：UTF-8 BOM → UTF-16LE/BE BOM → 无 BOM 的 UTF-16LE（按「奇数位全是 0」判定）→ 严格 UTF-8 → 严格 GB18030 → 认作二进制。
- 解码结果带上 `encoding` 字段返回，编辑器据此知道自己在看什么。
- 搜索走同一个解码器：GBK 文件现在能按中文命中，不再因为读成乱码而漏搜。

### 非 UTF-8 只读

- 写回只会是 UTF-8，等于偷偷改掉文件编码（下游工具可能只认 GBK）。所以非 UTF-8 标签一律只读：隐藏保存按钮、输入框 `readOnly`、`Ctrl+S` 给提示而不是写盘。
- 顶部出现一条说明横幅（「GB18030 编码：已按该编码解码显示；写回会改变文件编码，因此本标签只读」），状态栏右侧显示真实编码而不是写死的 UTF-8。
- 打开时状态栏给一句「检测到 {encoding} 编码，已按该编码解码显示（只读）」。

### 测试

- Host 回归 107 → 114 项：GBK 正文解码、GBK 编码上报、UTF-8 BOM 剥离、无 BOM UTF-16LE 识别、真二进制仍报 binary、GBK 文件中文可搜。
- 用用户那份真实支付宝导出（GBK、13.9KB）验证：`encoding=gb18030`、正文中文正常、替换字符 0 个。

## 0.8.0 · 2026-12-11

表格文件可预览。**Host 新增 `/sheet` 端点，需要重启 DSH**；客户端部分重载即可。

### Excel（`.xlsx` / `.xlsm`，只读）

- 宿主 `GET /sheet` 复用 `.docx` 那套 ZIP 读取，再解析 `xl/workbook.xml`、`xl/sharedStrings.xml`、`xl/styles.xml` 与各 `xl/worksheets/sheetN.xml`（路径经 `workbook.xml.rels` 解析）。
- 值：共享字符串（含多 run 拼接、跳过 `rPh` 注音）、内联字符串、公式字符串、布尔、错误值；数字按单元格样式格式化——日期（内置 14–22/27–36/45–47/50–58 与含 `y`/`d` 的自定义格式）转成 `YYYY-MM-DD[ HH:mm]`，百分比转 `42%`，`#,##0` 加千分位。
- 样式：字体粗/斜、实心填充底色、水平对齐。
- 结构：合并区域展开成 `cs`/`rs`（被覆盖的单元格丢弃，避免整行错位）、按引用定位（空行不占位）、末尾成片空行裁掉。
- 没写缓存值的公式回退显示 `=SUM(B2:B3)`，而不是留一个空格子。
- 上限：文件 32MB、XML 24MB、12 个工作表、单表 2000 行 / 200 列、合计 6 万个单元格、单元格文本 2000 字符；超出标记 `truncated`。行虚拟化，2000 行也只挂载可见窗口。

### CSV / TSV / TAB

- 仍是文本标签：预览模式渲染表格，眼睛按钮切源码编辑，保存走原来的写入通路。
- 解析处理引号包裹、`""` 转义、CRLF；上限 5000 行 / 120 列。

### 顺带

- 标签图标新增表格图标，`.xlsx/.xlsm/.xls/.csv/.tsv` 在文件树里有独立配色。
- 状态栏对表格标签显示 `XLSX · 大小`。
- 外部改动监听扩到表格：版本变化后重新拉取模型。
- `.xls` 仍是二进制提示，文案点明只有 `.xlsx` 可预览；旧宿主（无 `/sheet`）提示「重启 DSH」。

### 测试

- Host 回归 89 → 107 项：工作簿顺序与表名、共享字符串（含多 run 合并）、日期序列号、百分比、粗体+填充、居中、内联字符串、公式回退、合并锚点跨度与被覆盖单元格、内部空行保留、空工作表、非 ZIP 的 `.xlsx`、越界路径。
- 另用 openpyxl 生成的真实工作簿（3 张表、日期/百分比/合并/公式/中日文）跑通端到端，并用假 React 把 `SpreadsheetGrid` 渲染成 DOM 树核对（含 `colspan`）。

## 0.7.0 · 2026-12-11

新增两类文档预览。**Host 半新增 `/docx` 端点，需要重启 DSH 才生效**；客户端改完点「重载」即可。

### PDF（内联查看）

- `.pdf` 走 `/raw`（`application/pdf`，上限 24MB），用 `<iframe>` 交给浏览器自带阅读器：翻页、缩放、缩略图、文档内搜索都是它的，插件不解析 PDF 字节。
- 标签用独立的 PDF 图标；状态栏显示 `文件名 · PDF · 大小`。
- URL 带版本号并作为 iframe 的 key，磁盘上改动后重新打开会自动换新内容，而不是留着旧字节。

### Word（`.docx` 只读预览）

- 宿主新增 `GET /docx`：手写 ZIP 目录遍历（只接受 stored / deflate，inflate 带 `maxOutputLength` 兜住 zip bomb），取出 `word/document.xml` 后交给一个无依赖的流式解析器，返回块模型给前端。
- 解析覆盖：段落、`Title`/`Subtitle`/`Heading1-9`、`w:jc` 对齐、`w:numPr` 与 `List Bullet`/`List Number` 样式、粗体/斜体/下划线/删除线/上下标、`w:tab`/`w:br`、表格（含 `gridSpan` 合并列）、单元格内嵌套表格、图片计数。
- 客户端 `DocxView` 只读渲染；图片只计数不显示、超长文档截断时，文末会给出说明。
- `.doc`/`.rtf`/`.odt` 仍是二进制提示，文案点明只有 `.docx` 可预览。
- 上限：docx 文件 32MB、解压出的 XML 24MB、最多 4000 个块 / 2MB 文本，超出标记 `truncated`。

### 标签与状态栏

- 标签图标按类型区分（图片 / Markdown / PDF / Word / 文本）。
- 非文本标签只留「关闭」：编辑/预览切换、文件内查找、保存按钮在这些标签上隐藏（此前的条件放过了 `binary`，会在空标签上渲染一个空白编辑器）。
- 状态栏对非文本标签显示「文件名 · 类型 · 大小」，不再出现「共 0 行」。
- 外部改动监听扩到 PDF / Word：版本变了就重取（PDF 换 URL，Word 重解析），有未保存内容的提示逻辑不变。

### 测试

- Host 回归 75 → 89 项：真实 ZIP 结构、deflate 文档、Title/Heading 映射、加粗/对齐/列表、表格行列、非 ZIP 的 `.docx`、越界路径拒绝、`/raw` 的 `application/pdf` 与 octet-stream 回退。
- 用 python-docx 生成的真实文档做过端到端核对（标题、样式、加粗斜体下划线、两种列表、3×3 表格、居中、图片计数）。

## 0.6.0 · 2026-12-10

处理 0.5.0 留下的四条结构性欠账。**Host 半有协议变更（`/remove` 下线），需要重启 DSH**；`client.js` 现在是构建产物。

### 拆文件 + 构建层

- `client.js`（5159 行单文件）拆成 `src/` 下 29 个分段，按 `src/manifest.json` 定序，`scripts/build.mjs` 拼回单文件——DSH 仍然只加载 `client.js`，HMR 行为不变。
- 每个分段头声明 `// @section` 与 `// @needs`：后者列出它从前序分段读到的 `const/let/class` 绑定。构建时逐段校验「少写 / 多写 / 还没声明就读」，所以分段不能再悄悄依赖下面 20 个文件之外的东西。函数声明不计入——它们在同一 factory 作用域里被提升。
- 拆分是机械的：切分后立即重建，产物与拆分前的 `client.js` **逐行比对 0 差异**，确认没有搬运损耗。
- `npm test` 先跑 `build.mjs --check`，产物过期就失败，避免「改了 src 忘了 build」。

### 编辑器渲染性能（C8/C9/C10）

- 从文件文本派生的东西（行数组、行首偏移、最长行、plain 模式判定）改为一次 `useMemo`，不再每次按键重算。
- 命中高亮从「每行 filter 全部命中」改为「先按行分桶一次」：2000 命中 × 20000 行曾经是每次按键 4000 万次比较，现在是线性一次。
- 渲染出的行元素按行文本缓存（上限 3 万条）：改一行只有那一行重建，其余行交回同一批元素引用，React 直接跳过这些子树。
- caret 行列用字符码扫描、无中间字符串；文本未变时从上次偏移续扫（keyup/click/select 三个事件常对应同一次编辑）。
- minimap 重绘从「每次按键」改为 280 ms 停顿后一次，避免每个字符都重排最多 8000 个字形。

### 会话搬迁加固

- 轮询从 400 ms 改为「MutationObserver（childList，120 ms 防抖）+ 1 s 兜底」，流式输出时不再是「最多 400 ms 的空白或错位」。
- 新增重挂识别：DSH 重新挂载对话节点后，我们面板里那份是陈旧副本，现在会被丢弃并接收新节点，而不是留着旧的、永远不接新的。

### 删除可撤销

- `POST /remove` 下线，改为 `POST /trash`：条目被移动到工作区内的 `.dsh-ide-trash/<id>/payload`（同卷 rename，保留原始字节与 inode），`meta.json` 记录原路径。
- `POST /restore` 按 id 放回原位（原位置已有同名项时 409），`POST /purge` 彻底清掉条目；回收站保留最近 200 项，连接的是 id 白名单正则，`../../etc/passwd` 这类 id 直接 400。
- 客户端：删除后状态栏出现「撤销」按钮（30 秒），确认框文案改为说明可撤销。
- 树与搜索从不列出 `.dsh-ide-trash`（`hidden=1` 也不列）；`node_modules` 等同理，即使显示隐藏文件也不会被这些目录淹没。

### 测试与文档

- Host 回归 75 项：新增回收站（文件/目录/非空目录/二次还原/陌生 id/穿越 id/purge）、`.dsh-ide-trash` 不可见、`/remove` 已下线。
- README 增加「分段约定」与构建流程，DETAIL 端点表与限制同步，本文件记录四条欠账的落地方式。

## 0.5.0 · 2026-12-10

全面修复与整理。协议有破坏性变更（`root` 不再由客户端决定），Host 半与 Client 半需一起更新：**Host 改动要重启 DSH 才生效**，只刷新页面会跑到「新前端 + 旧后端」的组合上。

### 安全

- **作用域收紧**：请求的作用域由 Host 解析——`wsid`（工作区 id）优先，其次是 `root`（必须 realpath 后等于某个已登记工作区或活跃会话 cwd），最后是 `sid`（会话 cwd）。不再接受任意路径，也不再回落到 `process.cwd()` 或「无 root 即放行」。改动前 `/stat?path=C:\Windows\win.ini` 直接 200，现在 403。
- **符号链接穿墙修复**：根与目标都过 `fs.realpath` 再比前缀。改动前工作区里放一个指向 `C:\Windows` 的 junction，带合法 `root` 也能读到外面；现在 403。
- **删除诊断端点**：`/debug`（回 `clientModules` 图）与 `/logs`（回宿主临时目录路径）下线，请求它们得到 404。
- **`/stat` 补上围栏**：它此前完全跳过作用域检查。
- **`isLoopbackHost` 端口 bug**：`127.0.0.1:57559` 会被判成非环回，导致应用跑在非默认端口时同源请求被自己拒掉；同时补上 `::ffff:127.0.0.1`。

### 正确性

- **原子写**：`writeFile` 直写改成「同目录临时文件 → rename」，中途失败不再留下截断文件；rename 失败会清理临时文件并回 409。
- **冲突检测加固**：版本号从 `mtime:size` 变成 `mtime:size:inode`，同毫秒同长度的两次改写也能发现。
- **正则护栏**：模式长度 ≤ 200，拒绝嵌套量词（`(a+)+`、`(x*)*` 这类灾难性回溯），单行参与匹配的长度截到 4KB，整次扫描 3 秒上限并在结果里标 `timedOut`。
- **`listDir` 并发 stat**：每条目录项一次 `stat` 改成 64 个一批，大目录不再串行几百次线程池往返。
- **`log` 有界**：单行截断到 8KB，文件超过 512KB 自动清空，不再无限增长。

### 客户端

- **图片走流式**：`/blob` 返回 base64（+33% 内存、24MB 图能顶爆渲染进程）改为 `/raw` 二进制，图片用 `<img src>` 直接加载，并带版本号做缓存键。
- **版本探测批量化**：外部改动监听从「每个标签一次 `stat`、每 3 秒」改成「一次 `stats` 请求、每 4 秒」，标签再多也是常数次请求。
- **常驻定时器收敛**：镜像头部样式的 1s 轮询 → 2.5s 且页面隐藏时跳过；构建 rev 轮询 5s → 20s 且隐藏时跳过（focus 仍会立即检查）。
- **选择器去文案依赖**：`[aria-label^="IDE 模式"]` 改 `[data-dide-toggle]`，`button[title^="上一个"]` 改 `.dide-find-prev`；改文案不会再让布局测量和图标旋转静默失效。
- **目录选择器改用 `/browse`**：只列目录，不再为了浏览文件夹而调用能读文件的 `tree`；没有工作区时先用 `/session` 拿到起始目录。

### 整理

- **i18n**：151 条界面文案从 JSX 里抽到 `client.js` 内的 `STRINGS.zh / STRINGS.en`，`t(key, vars)` 支持 `{name}` 占位；跟随文档语言（`<html lang>` / `navigator.language`），未知语言回落中文。`scripts/smoke.cjs` 会校验「代码里用到的键都存在」「zh/en 键对齐」「没有多余键」。
- **测试**：新增 `scripts/host-test.cjs`，63 个用例覆盖作用域解析、越界读写、junction 穿墙、原子写与冲突、批量 stat、搜索护栏、已下线端点、同源围栏；`npm test` 串起客户端冒烟与 Host 回归。
- **文档**：README 增加安全模型与端点说明，`docs/DETAIL.md` 的端点表与限制同步更新，[CODE-ANALYSIS.md](CODE-ANALYSIS.md) 增加 §17 修复对照。

## 0.4.0 · 2026-12-06

收尾审计、死代码清理与文档更新。修掉 C1–C5（滚动链死循环、minimap 双 handler、截断文件可保存、2 万行不可见、rev 轮询自动 reload），搜索加防抖，读写上限对齐。

## 0.3.5 · 2026-12-06

会话滚动位置总被重置到开头。

## 0.3.0 · 2026-12-06

功能补齐与界面细化：新建/重命名/删除、`Ctrl+P`、标签菜单、状态徽标。

## 0.2.0 · 2026-12-06

IDE 状态记忆：工作区、标签、树展开、滚动位置。

## 0.1.5 – 0.1.8 · 2026-12-06

`打开工作区` 菜单与会话子列表、打开文件夹复用历史会话、工作区引导页、新会话底栏占位修复。
