# dsh-ide

DeepSeek Harness 的 IDE 模式插件：把会话页切成**文件树 / 编辑器 / 会话**三栏，会话本身保持原生行为。

- 左栏：会话工作目录的文件树，懒加载，可搜索文件内容，进 IDE 时根目录与一级子目录默认展开
- 中栏：多标签编辑器，语法着色预览 + 纯文本编辑、minimap（视口高亮只在悬浮时出现）、文件内查找、图片查看、Markdown 渲染、PDF 内联查看、Word（`.docx`）只读预览、Excel（`.xlsx`）表格预览、CSV/TSV 表格预览（预览看表格、编辑看源码）；没有打开文件时显示工作区引导页
- 右栏：原生会话（消息流与输入框整块搬入）
- 窗口变窄时自动压缩布局：只要左右两栏的宽度会让中栏落到总宽的 1/3 以下，就改用算出来的宽度——文件树 200–260px、会话约 35%、编辑器吃掉剩下的（≈45–50%）；拖过分隔条则按你拖的来，直到窗口尺寸再变
- 顶栏：当前工作目录可直接编辑，或用「打开文件夹」调用系统目录选择器——已有工作区就切换，没有就新建一个；「打开工作区」列出工作区并展开其会话，点会话一步直达
- 文件操作：新建文件/文件夹、重命名、删除；`Ctrl+P` 按文件名跳转；`Ctrl+Shift+E` 或在标签右键里「在文件树中定位」，会逐级展开并闪烁定位；标签支持中键关闭、拖拽排序、关闭其他/全部
- 外部改动：打开中的文件被磁盘改动时自动重载（脏标签改为提示「磁盘已变」）
- 对话里的文件卡片右键可在 IDE 中打开
- 点对话里的文件卡片（含卡片标题）直接开在中间编辑区：路径取自卡片按钮的 `title`，落在别的目录会先切工作区；不再打开应用自带的预览
- 「已编辑 N 个文件」这类改动卡片同样可点：路径在行按钮 `aria-describedby` 指向的隐藏 span 里，点行或单文件卡片的标题都会开在中间
- diff 面板（应用自己的改动视图）里：点标题栏那个「打开文件」图标直接开在中间；文件名按钮保留切换文件的下拉，`Ctrl/Cmd + 点击`文件名才开在中间
- 状态记忆：退出 IDE 或整页重载后再进来，工作区、标签、文件树展开层级、各文件滚动位置、会话滚动位置都会恢复
- 界面文案走 `client.js` 内的 zh/en 词表（跟随文档语言），不再硬编码在 JSX 里

入口：会话头部 `IDE` 按钮、`Ctrl+Shift+I`，或右上角浮动胶囊。详见 [docs/DETAIL.md](docs/DETAIL.md)，版本变更见 [docs/CHANGELOG.md](docs/CHANGELOG.md)。

## 安装

以本地 bundle 形式装进当前 profile（Plugin Manager 的“添加本地目录”，或 `plugin_manager install_bundle` 指向本目录）。装好后插件页显示标题「IDE 模式 / IDE mode」，详情页读 `docs/DETAIL.md`。

`index.js`（Host 半）在 DSH 启动时加载，改完需要重启应用；`client.js`（Client 半）由 HMR 换新 rev，刷新页面即可。

## 结构

```
package.json        清单：bundle patch + client 入口 + locale/icon 导出
cordis.patch.yml    Loader 插入行（id: dsh-ide）
index.js            Host 半：/dsh-ide/fs 路由，作用域解析 + 受限本地文件服务（含回收站）
src/                Client 半的源码：29 个分段文件 + manifest.json 定序
client.js           Client 半的**产物**：由 scripts/build.mjs 拼成，不要直接改
icon.svg            插件图标
locale/             展示元数据（zh / en）
docs/DETAIL.md      插件详情页文档
docs/CHANGELOG.md   版本变更
docs/CODE-ANALYSIS.md  代码分析报告（0.1.1 基线 + 修复对照）
scripts/build.mjs   构建：拼接 src/、校验分段声明的依赖、写 client.js
scripts/smoke.cjs   离线冒烟：加载产物跑 apply()，校验槽位与 i18n 词表
scripts/host-test.cjs  离线回归：假 Cordis 上下文驱动 Host 端点，含越界/写入/回收站用例
```

### 分段约定

`src/` 里每个文件是同一 factory 作用域的一段，文件头两行是它的身份证：

```js
// @section 21-editorpane
// @needs KEYWORDS MINIMAP_FONT PAIRS React currentTheme editorScroll editorStore findStore h tabDragPath uiStore
```

`@needs` 列出它从**前序分段**读到的 `const/let/class` 绑定。构建时逐个校验：少写、多写、或某个绑定其实还没被声明，都会让构建失败。函数声明不在此列——它们在 factory 作用域里被提升，位置无关。

顺序由 `src/manifest.json` 决定，新增分段要同时改 manifest。

## 安全模型

Host 半是唯一有权碰文件系统的地方，它的规则只有一条：**调用方不能自己指定根目录**。

| 作用域来源 | 说明 |
| --- | --- |
| `wsid` | 工作区 id，由 Host 从 `workspaceRegistry` 解析出目录 |
| `root` | 字面路径，但必须 `realpath` 后等于某个已登记工作区或活跃会话的 cwd，否则 403 |
| `sid` | 会话 id，由 Host 从 `sessions` 读出 `header.cwd` |

解析出的根与每个目标路径都过 `fs.realpath`，因此工作区内的符号链接 / NTFS junction 无法把读写引到外面（`scripts/host-test.cjs` 里有对应用例）。`/browse` 是唯一的例外：它只列目录名，用于「打开文件夹」选择器，不返回文件内容与大小。

写入走「同目录临时文件 → rename」，半途失败不会留下截断的源文件；冲突检测用 `mtime 毫秒 + size + inode`，比单纯 mtime 更难漏。

删除走 `/trash`：条目被移动到工作区内的 `.dsh-ide-trash`（同卷 rename，保留原始字节），状态栏给 30 秒撤销窗口，`/restore` 把它放回原位。没有「立即 unlink」端点。

## 开发

`client.js` 是构建产物，改的是 `src/`：

```bash
npm run build      # 拼接 src/ → client.js，并校验 @needs
npm test           # 先校验产物是最新的，再跑客户端冒烟 + Host 回归
npm run test:host  # 只跑 Host 回归
node --check index.js
```

DSH 的 HMR 会按 `client.js` 的 rev 换新代码；状态栏显示的 `rev` 是**本页实际加载**的版本，发现磁盘上有新构建时只提示、不自动刷新（避免冲掉未保存的标签），点顶栏「重载」生效。`index.js` 是 Host 半，改完要重启应用。

## 边界

- 删除进回收站（工作区内 `.dsh-ide-trash`），30 秒内可撤销，回收站保留最近 200 项。
- 文本上限 8MB（只读打开），写入请求体上限 9MB；超限隐藏保存入口。
- 高亮是正则着色，不是语法分析；编辑态无补全、无 LSP。编辑区的着色层与行号层只挂可见行窗口（含少量 overscan），用等高 spacer 保持与 textarea 一致的滚动高度；行元素、行号和高亮层按行/文档缓存，单行编辑只重建该行，minimap 只画可见行。超过 2MB 或 2 万行转为纯文本模式。
- 滚动数千行的着色文件时不再重绘整篇高亮层；大文件的输入延迟仍受浏览器原生 textarea 的排版成本约束，编辑器已关闭连字/字距优化以压低这项开销。
- 搜索会跳过 `node_modules`/`.git` 等目录，最多 4000 个文件、3 秒；正则拒绝嵌套量词这类灾难性回溯写法，超时会在结果里标注。
- 右侧会话靠搬 DOM 实现：DSH 重挂会话时会被识别并重贴，但仍是妥协方案。
- 图片以 `<img src>` 走 `/raw` 流式加载，上限 24MB。
- PDF 用浏览器自带阅读器渲染（`/raw` 以 `application/pdf` 直出，上限 24MB），缩放与分页是 Chromium 的，不是插件的。
- `.docx` 只读：宿主解开 ZIP 取 `word/document.xml`，渲染段落、标题、加粗/斜体/下划线、上下标、项目符号与编号、表格。样式表与 `numbering.xml` 不参与，字体、字号、分页、页眉页脚、批注、修订痕迹都不还原；图片只计数不显示；`.doc`/`.rtf`/`.odt` 仍是二进制提示。上限 32MB。
- `.xlsx` 只读：同样由宿主解包，读 `workbook.xml`、`sharedStrings.xml`、`styles.xml` 与各 `worksheets/*.xml`，还原单元格文本、日期、百分比、千分位、粗斜体、填充色、对齐与合并区域。不计算公式（有缓存值就用缓存值，没有就显示 `=公式`），不做图表、条件格式、冻结窗格、数据透视；`.xls` 是旧二进制格式，仍是提示。上限 32MB / 单表 2000 行 / 200 列 / 6 万个单元格。
- `CSV`/`TSV`/`TAB` 是文本标签：预览模式显示表格，眼睛按钮切回源码编辑，改完照常保存。
- 编码：UTF-8、UTF-8 BOM、UTF-16LE/BE、GB18030 自动识别。非 UTF-8 的文件只读（写回会把文件改成 UTF-8，下游工具可能不认），标签顶部有说明、状态栏显示真实编码。
- 界面文案有 zh/en 两份，但运行期拼出来的诊断消息跟随词表，词表之外的第三方文案（工作区标题等）保持原样。

## 许可

私有本地包（`"private": true`），未发布到 npm。
