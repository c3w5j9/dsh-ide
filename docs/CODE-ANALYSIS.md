# dsh-ide 插件代码分析报告

| 项 | 内容 |
| --- | --- |
| 分析对象 | `@local/dsh-ide` v0.1.1（`C:\Users\38600\dsh-plugins\dsh-ide`） |
| 插件类型 | DSH Bundle + Web Client 双半插件（Host 提供路由，Client 提供 UI） |
| 代码规模 | Host 418 行 / Client 2601 行 / 内联 CSS 约 258 行 / 备份与脚手架约 1.5 MB |
| 分析方法 | 全量源码静态阅读 + 运行时端点实测（插件当前已加载，`/dsh-ide/fs/ping` 返回 200）+ DSH 插件规范对照（`dsh-doc`） |
| 结论一句话 | 功能完成度高、工程手感好，但**诊断脚手架与实验代码直接长在产品代码里**，且**宿主侧路径围栏由客户端自证**，属于"能跑、能演示、不宜长期维护"的形态 |

标注约定：**[实测]** 表示本次实际发起请求/观察到的运行结果；**[静态]** 表示仅由读代码得出；**[推断]** 表示由代码结构推理、未实测。

---

## 0. 一页速览

### 0.1 这个插件做什么

把 DSH 的会话页面整体切换成一个三栏工作台：

- **左栏**：当前会话工作目录的文件树（懒加载、可折叠、隐藏文件开关、内容搜索）
- **中栏**：多标签编辑器（语法着色预览 / 纯文本编辑、未保存圆点、Ctrl+S、文件内查找、minimap、图片查看器、Markdown 渲染）
- **右栏**：把 DSH 原生的会话消息区与输入框 **整块 DOM 搬进来**，功能保持不变

入口三处：会话头部 `IDE` 按钮、`Ctrl+Shift+I`、右上角浮动兜底胶囊。

### 0.2 结构判读

```
cordis.patch.yml ──insert──▶ @local/dsh-ide
                              │
                ┌─────────────┴─────────────┐
          Host 半 index.js            Client 半 client.js
     export inject=['webServer']   window.__ModuleLoader__.load(factory)
     apply(ctx) ─ register          └─ 返回 { name, inject:['slots'], apply(ctx) }
     /dsh-ide/fs/* 前缀路由              ├─ injectCss()
     11 个 op，JSON over HTTP            ├─ slots.inject ×3
                                        │    shell.overlay            → IdeShell
                                        │    shell.overlay            → IdeLauncher
                                        │    conversation.session.header.utilities → IdeToggle
                                        └─ 全局键盘 / rev 轮询 / 诊断探针
```

一句话概括数据通路：**Client 是唯一的"业务大脑"，Host 只是一个受限的本地文件 RPC**；没有数据库、没有 Host 侧 Config、没有持久化状态（布局存 localStorage）。

### 0.3 评分（主观，供排期参考）

| 维度 | 评价 | 说明 |
| --- | --- | --- |
| 功能完整度 | B+ | 树/编辑/搜索/图片/Markdown/查找/minimap 齐备；无新建、重命名、删除 |
| 架构清晰度 | B | 双半职责干净，但 2601 行单文件、无模块边界 |
| 实现质量 | B- | 多处巧思（canvas minimap、自愈重挂、版本冲突），也有明显回归缺陷 |
| 安全性 | C+ | 有同源围栏与大小上限，但路径围栏可被客户端一句话绕过 |
| 性能 | C+ | 每次按键重排 2 万行、搜索无防抖、6 个常驻定时器 |
| 可维护性 | C | 无构建、靠 23 个一次性字符串补丁脚本改代码、17 份备份混在包内 |
| 规范符合度 | B- | 清单/槽位/主题 token 合规；**界面文案全硬编码，未走 locale 服务** |

### 0.4 最该先修的 5 件事

1. **删诊断脚手架**：`probeHeader` / `probeStyles` / `measureLayout` / `report` / rev 自动重载 —— 目前每次打开 IDE 都往日志里灌测量 JSON，日志已 **460 KB 且无轮转**。
2. **搜索防抖**：搜索框每敲一个字符就在 Host 上串行扫最多 4000 个文件 **[静态]**。
3. **修 minimap 拖拽**：`onPointerMove` 属性写了两遍，后者覆盖前者，拖动条已失效。
4. **修 `scrollerChain()` 死循环体**：`let node = null` 导致后半段永远不执行，是死代码。
5. **对齐读写上限**：读 8 MB、写 4 MB，4–8 MB 的文件能打开却存不回去。

---

## 1. 包与元数据

### 1.1 `package.json`

| 字段 | 值 | 判读 |
| --- | --- | --- |
| `name` | `@local/dsh-ide` | 本地包名，符合 bundle 命名 |
| `version` | `0.1.1` | 但 `/ping` 里硬编码 `0.1.0`（`index.js:256`）→ 版本号已漂移 |
| `type` | `module` | ESM，与 `import` 语法一致 |
| `exports` | `.` / `./client` / `./package.json` / `./locale/*.json` / `./icon` | 齐全：运行时入口、Client 入口、locale、图标 |
| `dsh.bundle.patch` | `./cordis.patch.yml` | 正确声明 |
| `dsh.client` | `{ platform: 'web', immediately: true }` | `immediately` 让 UI 在页面首帧即加载，符合本插件"入口按钮必须在头部"的需求 |
| `files` | `index.js` / `client.js` / `cordis.patch.yml` / `package.json` / `locale/*.json` / `docs` / `icon.svg` | 打包正确；但 **目录链接安装时 `files` 不过滤**，备份与 `dev-*.cjs` 会一起进 profile |

### 1.2 `cordis.patch.yml`

```yaml
- insert:
    - id: dsh-ide
      name: '@local/dsh-ide'
```

最小可用写法，符合 Loader patch 方言；未带 `config`（插件本身也没有 `export const Config`，一致）。

### 1.3 展示资源

- `locale/zh.json`、`locale/en.json`：只声明了 `meta.title` / `meta.description` / `meta.detail`，文案质量合格。
- `icon.svg`：672 B，64×64 线框 + 三栏示意，颜色写死 `#4c8dff` / `#8b9099`（图标允许自带配色）。
- `docs/DETAIL.md`：33 行，含入口、数据通路表、已知限制。**内容已落后于实现**（见 §8 H6）。

---

## 2. 文件清单与仓库卫生

### 2.1 生产文件

| 文件 | 行/字节 | 职责 |
| --- | --- | --- |
| `index.js` | 418 行 / 12.7 KB | Host 半：`/dsh-ide/fs` 前缀路由、11 个 op、同源围栏与路径围栏 |
| `client.js` | 2601 行 / 110 KB | Client 半：状态、三栏 UI、编辑器、搜索、Markdown、诊断、CSS 模板串、槽位注册 |
| `cordis.patch.yml` | 3 行 | Loader 插入行 |
| `package.json` | 32 行 | 清单 |
| `locale/{zh,en}.json` | 7 行 | 展示元数据 |
| `icon.svg` | 672 B | 图标 |
| `docs/DETAIL.md` | 33 行 | 详情页文档 |
| `preview/button-preview.{html,png}` | 138 行 / 36 KB | 入口按钮视觉稿 |

### 2.2 开发脚手架（23 个文件）

`dev-v4.cjs` → `dev-v21.cjs`（含 `v7b`、`v15b`）、`dev-check.cjs`、`dev-probe.cjs`、`dev-rewrite-css.cjs`、`dev-switch-column.cjs`、`scan-mask.cjs`、`crop-gen.cjs`。

这些不是构建脚本，而是**一次性源码改写器**：以字符串锚点定位，断言"锚点必须恰好出现 1 次"，然后 `String.replace` 把新实现塞进 `client.js`。例如：

```js
function sub(name, from, to) {
  const hits = text.split(from).length - 1
  if (hits !== 1) throw new Error(`${name}: expected 1 anchor, got ${hits}`)
  text = text.replace(from, to)
}
```

它解释了代码为什么会长成这样：**没有构建步骤，客户端代码是"手写 + 脚本外科手术"混合产物**。优点是改一行能立刻生效；代价是版本演进完全依赖文件名里的 v4…v21，且脚本本身会过期（现在再跑 `dev-v10.cjs` 大概率锚点失配）。

`dev-probe.cjs` 值得一提：它在 Node 里搭了一个 Cordis-like 严格代理（未声明属性访问即抛错）来离线跑 `apply()`，是这套工具里最像"测试"的东西。

### 2.3 备份与快照（18 个文件，约 1.5 MB）

`client.js.bak` `bak2`…`bak15`、`client.js.pre-v4`、`client.js.column`、`index.js.bak3`。

其中 `client.js.column`（1345 行 / 54 KB）是**另一条实现路线**：它不做 DOM 搬迁，而是给会话列打 `data-dsh-ide-column` 标记后改布局。当前 `client.js` 走的是"搬迁 + 占位注释"路线，`client.js.column` 属于被放弃的分支，建议归档而不是留在包目录。

### 2.4 卫生结论

- 包目录里 **41 个文件只有 8 个是产品文件**，信噪比约 1:5。
- 若以"本地目录链接"方式安装（当前就是这种形态），这些文件全部落在 profile 的包目录内。
- 建议：`dev-*.cjs` 与 `*.bak*` 迁到仓库级 `history/` 或直接删；`preview/` 迁到 `docs/`；保留 `client.js.column` 只在 Git 历史里。

---

## 3. 运行机制与生命周期

### 3.1 Host 半

```
Loader 读 patch → import('@local/dsh-ide') → 读到 export const inject = ['webServer']
  → webServer 就绪 → apply(ctx)
      → ctx.inject(['webServer'], inner => { … })     // 冗余：外层 inject 已保证
          → webServer.register({ kind:'prefix', path:'/dsh-ide/fs', handler })
          → inner.effect(() => () => disposers.forEach(d => d()))
```

`apply` 只做一件事：挂路由。所有业务逻辑在 `handle()` 里。路由用 `prefix` 类型 + 自己解析 pathname，等于**在 DSH 的 HTTP 服务上开了一个小 API 网关**。

### 3.2 Client 半

```js
window.__ModuleLoader__.load({
  id: '@local/dsh-ide',
  factory(require) { /* 2601 行闭包 */ return { name, inject: ['slots'], apply(ctx) {…} } },
})
```

- `require('react')` 从浏览器模块表取 React，不重复打包 —— 符合规范。
- `factory` 里除了 `report('factory-enter')` 外基本无副作用，符合"factory 保持纯净"的要求（那一条 `report` 严格说也是副作用，但它只发一个 fetch）。
- 三个槽位注册均为 `ctx.slots.inject(slot, () => ctx.slots.register({...}, guard(Component)))`，与 `dsh-doc` 模板一致。
- 生命周期资源：`ctx.effect` 只包了 `Ctrl+Shift+I` 监听与 rev 轮询定时器；`window.__dshIde`、`probeHeader` 的 2.5 s 定时器、注入的 `<style>` 都没有随 dispose 回收。

### 3.3 槽位选择是否合理

| 槽位 | 用途 | 评价 |
| --- | --- | --- |
| `shell.overlay`（list，root） | 全屏三栏覆盖层 | 合理：该槽位就在所有列之上、不受滚动容器裁剪 |
| `shell.overlay`（list，root，order 21） | 浮动兜底入口 | 与上一条同槽位，靠 `order` 排序；两处都渲染到 overlay 里，属于"自己给自己兜底" |
| `conversation.session.header.utilities`（list，session，order -100） | 头部 `IDE` 按钮 | 合理：官方说明就是"右对齐的会话工具"；原生「显示会话面板」按钮是最靠左的内置工具（`order:-10`），`order:-100` 让 `IDE` 排在它左边、成为工具区最左端 |

`cordis_inspect_query` 实测确认这两个槽位存在且接受 `{ id, order }` 注册 **[实测]**。

一个隐患：`IdeToggle` 只在 session 作用域渲染；无会话时头部没有按钮，此时只能靠 `shell.overlay` 的浮动胶囊。而浮动胶囊的显示条件是 `!ui.open && !headerStore.mounted`，`headerStore.mounted` 由 `IdeToggle` 的挂载写入 —— 无会话时它永远是 `false`，胶囊常显。这与"兜底"的意图一致，但用户会看到两个入口同时存在（有会话时按钮已渲染，胶囊会隐藏）。

---

## 4. Host 端（`index.js`）解剖

### 4.1 常量表

| 常量 | 值 | 作用 |
| --- | --- | --- |
| `LOG_PATH` | `%TEMP%\dsh-ide-client.log` | 客户端诊断日志落盘位置 |
| `MAX_READ_BYTES` | 8 MB | 文本读取上限，超出只读头部 |
| `MAX_BLOB_BYTES` | 24 MB | 图片/base64 上限 |
| `MAX_WRITE_BYTES` | 4 MB | 请求体上限（**与读上限不一致**） |
| `MAX_SCAN_FILES` | 4000 | 搜索扫描文件数上限 |
| `SKIP_DIRS` | node_modules/.git/.hg/.svn/dist/build/\_\_pycache\_\_/.venv/.next | 列目录与搜索时跳过 |

### 4.2 端点表（11 个 op）

| op | 方法 | 入参 | 返回 | 说明 |
| --- | --- | --- | --- | --- |
| `ping` | 任意 | — | `{version:'0.1.0'}` | 存活探测；也是空 path 的默认分支 |
| `rev` | GET | — | `{rev}` | 从 `clientModules.graph()` 里找含 `dsh-ide` 的条目 |
| `session` | GET | `sessionId` | `{cwd, sessionId}` | 取会话头 `cwd`，失败回退 `process.cwd()` |
| `tree` | GET | `root,path,hidden` | `{entries[]}` | 目录列表 |
| `file` | GET | `root,path` | `{text,version,truncated,binary,bytes}` | 文本读取 |
| `blob` | GET | `root,path` | `{mime,base64,size}` | 图片读取 |
| `write` | POST | `{root,path,text,version}` | `{version}` / 409 | 写入 + 乐观锁 |
| `search` | GET | `root,q,limit` | `{results[],scanned}` | 内容搜索 |
| `log` | POST | 任意 JSON | `{ok}` | 客户端上报一条日志 |
| `logs` | GET | — | `{path,lines[]}` | 读最近 100 条日志 |
| `debug` | GET | — | `{hasRegistry,graph}` | 暴露 `clientModules` 图（开发残留） |

### 4.3 处理管线

```js
handle(ctx, req, res)
  → fenced(req)                    // 跨站直接 403
  → new URL(req.url, 'http://127.0.0.1')
  → op = pathname.replace(/^\/dsh-ide\/fs\/?/, '') || 'ping'
  → if/else 链分发
  → send(res, status, payload)     // JSON + no-store + 精确 content-length
  → catch → 400 { ok:false, error }
```

没有中间件、没有 body schema 校验库、没有路由表——11 个 `if` 串成一条链。对 400 行文件是可读的；如果 op 涨到 20 个以上就该换表驱动了。

### 4.4 安全模型（四道闸）

| 闸门 | 实现 | 实测结果 |
| --- | --- | --- |
| 同源围栏 | `fenced()`：`sec-fetch-site` 非 same-origin/same-site/none 即拒；`Origin` 非环回或与 `Host` 不一致即拒 | `Origin: https://evil.example` → **403 cross-site request rejected** **[实测]** |
| 路径围栏 | `inside(root, target)`：`path.relative` 后不得以 `..` 开头 | `root=…\dsh-plugins` + `path=C:\Windows` → **403 outside workspace** **[实测]** |
| 大小闸 | 读 8 MB / 图 24 MB / 写 4 MB | — |
| 写方法闸 | `write` 必须 POST；`version` 不匹配返回 409 | 旧版本号写入 → **409 file changed on disk** **[实测]** |

**但路径围栏是可选的。** `root` 来自查询参数，客户端不传就没有围栏：

```js
// index.js:290
const root = params.get('root') ? abs(params.get('root')) : null
const dir = abs(params.get('path') ?? root ?? process.cwd())
if (root && !inside(root, dir)) { … 403 … }
```

实测 `GET /dsh-ide/fs/file?path=C:\Windows\win.ini`（不带 `root`）**返回 200，并回传了完整文件内容** **[实测]**。同一路径在 Web UI 的 JS 里是 `credentials:'same-origin'` 的同源请求，所以浏览器侧完全放行。

这不是"漏洞"级别的远程利用（需要同源执行上下文：XSS、被投毒的第三方 bundle、或本机进程），但它意味着**"工作目录围栏"只是 UI 的礼貌，不是安全边界**。真正需要边界时，应该由 Host 自己从 `session.cwd` 推导 root，而不是信任客户端。

### 4.5 关键函数逐评

| 函数 | 行 | 评述 |
| --- | --- | --- |
| `listDir` | 102 | 跟随符号链接 `stat`，断链 `continue`；按 目录优先 + `localeCompare('zh-Hans-CN')` 排序，中文文件名排序正确但大目录（数千项）会慢 |
| `readFile` | 134 | >8 MB 只读前 8 MB 并置 `truncated`；用前 4096 字节是否含 NUL 判二进制 —— 廉价且够用，但 UTF-16 文本会被误判为二进制 |
| `walkFiles` | 169 | 递归 + 深度 8 + 4000 上限 + 单文件 512 KB 过滤；**串行 `await stat`**，每个文件一次系统调用 |
| `searchIn` | 196 | 全量 `readFile(…, 'utf8')` + `split('\n')` + 逐行 `toLowerCase().includes()`；无并发、无取消、无超时 |
| `readBody` | 86 | 流式累加，超 4 MB 抛错；空体返回 `{}` |
| `versionOf` | 98 | `round(mtimeMs):size` —— 同一毫秒内等长写入无法识别（罕见但存在） |
| `abs` | 79 | `resolve` 后必为绝对路径，`isAbsolute` 检查是死校验 |
| `isLoopbackHost` | 50 | 把 `0.0.0.0` 也算作环回（对 Origin 判断无实义，但会放行） |

### 4.6 Host 侧缺陷

| ID | 级别 | 位置 | 现象 | 建议 |
| --- | --- | --- | --- | --- |
| H1 | P1 | `290/303/329/345` | `root` 由客户端声明，不传即任意绝对路径读写 **[实测]** | 以 `session.cwd` 为唯一 root，客户端只能传相对路径 |
| H2 | P1 | `9` vs `33` | 读 8 MB / 写 4 MB 不对称：4–8 MB 文件能打开、保存必失败 `body too large` | 统一上限，或超限时禁止进入编辑态 |
| H3 | P1 | `196-218` | 搜索串行读最多 4000 文件、单请求最长无上限；客户端每次按键发一次 | 加防抖 + 并发池 + 中止信号 |
| H4 | P2 | `235` | 日志 `appendFile` 无轮转，实测已 460 KB **[实测]** | 按大小轮转或只在 dev 构建启用 |
| H5 | P2 | `281-288` | 会话取不到时静默回退 `process.cwd()`，实测返回 `C:\Users\38600\.dsh\profiles\desktop` **[实测]**，用户会看到"工作目录"变成程序目录 | 返回 404，让前端提示"未绑定工作目录" |
| H6 | P2 | `docs/DETAIL.md` | 文档写" >2 MB 截断"，代码是 8 MB；端点表缺 `blob/rev/log/logs/debug/ping` | 以代码为准更新文档 |
| H7 | P3 | `256` | `ping` 返回 `0.1.0`，`package.json` 是 `0.1.1` | 从 manifest 读版本或删除该字段 |
| H8 | P3 | `406` | `ctx.logger?.warn?.()` 访问未在 `inject` 声明的服务；严格代理下这里可能二次抛错 | 改用 `console.warn` 或声明注入 |
| H9 | P3 | `260` | `debug` 端点把 `clientModules` 图整块吐给前端（含其他插件的 id/rev/batches） | 删除或加 dev 开关 |
| H10 | P3 | `102-132` | `hidden=1` 时连 `node_modules` 一起展开，树会瞬间上万节点 | `hidden` 只控制点文件，`SKIP_DIRS` 始终生效 |

---

## 5. Client 端（`client.js`）解剖

### 5.1 顶层结构（按行号）

| 区段 | 行 | 内容 |
| --- | --- | --- |
| 诊断入口 | 6-17 | `report(stage, detail)` → POST `/log` |
| 依赖 | 19-30 | `require('react')`、`h`、`KEYWORDS` 关键字表（约 60 个） |
| store | 32-79 | `createStore` / `useStore` + 8 个 store |
| layout | 81-166 | 宽度约束、持久化、启动恢复（重新进入 IDE） |
| api | 168-196 | `get()` / `post()` 封装 |
| tree | 198-242 | `loadDir` / `toggleDir` / `refreshTree` |
| editor | 244-374 | 打开/关闭/改/存 |
| search | 376-396 | `runSearch` + 竞态 token |
| open | 398-434 | `resolveSessionId` / `openIde` / `closeIde` |
| relayout | 436-528 | **DOM 搬迁**（会话内容 + 输入框） |
| components | 530-2187 | 20 个组件 + 探针 + Markdown 渲染器 |
| css | 2189-2446 | 258 行 CSS 模板串 |
| apply | 2448-2599 | 注入样式、注册槽位、全局键、rev 轮询 |

### 5.2 状态层

| store | 字段 | 写入方 |
| --- | --- | --- |
| `revStore` | `rev` | rev 轮询 |
| `uiStore` | `open, sessionId, root, left, right, message, busy` | 打开/关闭、拖拽、状态提示 |
| `treeStore` | `entries{}, loading{}, expanded{}, hidden` | 文件树加载 |
| `editorStore` | `tabs[], active` | 标签、编辑、保存 |
| `searchStore` | `query, results[], scanning, scanned` | 内容搜索 |
| `findStore` | `open, query, index, caseSensitive` | 文件内查找 |
| `caretStore` | `line, col, sel` | 光标状态栏 |
| `headerStore` | `mounted` | 头部槽位是否渲染 |

`useStore` 的实现是"全量订阅 + `useReducer` 强制重渲染"：

```js
function useStore(store) {
  const [, force] = React.useReducer((x) => x + 1, 0)
  React.useEffect(() => store.subscribe(force), [store])
  return store.get()
}
```

没有 selector、没有 `useSyncExternalStore`、没有浅比较。后果：

- 任意 `treeStore.set()` 会让**每一个** `TreeRow` 重渲染（`TreeRow` 在 858 行订阅整棵 treeStore，而文件树是递归组件）。
- 每敲一个字符 `patchTab` 都重建 `tabs` 数组，整个 `EditorPane`（约 500 行渲染逻辑）重跑。
- `setMessage` 会连带重渲染状态栏 + 所有订阅 `uiStore` 的组件（`FilePane`、`EditorPane`、`IdeButton`）。

对中等文件可接受；对 2000 行文件 + 大树会明显掉帧。

### 5.3 布局

- `left` 默认 268，`right` 默认 468，最小 180 / 320 / 中栏 320，`clampWidth()` 按视口实时收口。
- 拖拽用 `pointerdown` + window 级 `pointermove/pointerup`，结束时 `persistLayout()` 写 localStorage；双击复位。
- `restoreLayout()` **不做 clamp**：在小窗口上恢复 468 px 右栏可能挤爆中栏（中栏 `flex:1` 会被压到 0，虽有 `min-width:0` 但不防挤压）。
- 用 `position:fixed; inset: var(--dsh-windows-titlebar-height,0px) 0 0 0; z-index:60` 覆盖整个应用窗口——这是"覆盖层"而非"替换根节点"，符合规范。

### 5.4 文件树

- 懒加载：`entries[dir]` 有值即认为已加载；`refreshTree()` 清空后重拉根目录。
- 递归渲染 `TreeRow`，`paddingLeft = 6 + depth*12`。
- 隐藏文件开关会清空 `entries` 并重拉根。
- 搜索结果是**绝对定位覆盖层**（`inset:0; top:68px`），`top:68px` 是硬编码，一旦头部高度变化就会错位。

### 5.5 编辑器（复杂度中心，约 500 行）

**叠层方案**：`<pre class="dide-hl">` 画着色文本，`<textarea>` 叠在同一网格单元里且文字透明，只留光标：

```css
.dide-code{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
.dide-code > .dide-hl,.dide-code > .dide-textarea{grid-area:1/1; … overflow:auto}
.dide-textarea{color:transparent;-webkit-text-fill-color:transparent;caret-color:var(--dide-label)}
```

滚动时双向同步 `scrollTop/scrollLeft` 到 gutter 与 hl 层。这是 CodeMirror 之前的标准做法，缺点也标准：**hl 层少画一行，那一行就看不见**（见 §7 C4）。

**着色**：`highlightLine()` 用一条大正则切 字符串/注释/数字/标识符，再按 `KEYWORDS` 判关键字、按后一个字符是否 `(` 判函数名。够用，但不是语法分析：

- 模板字符串里的 `${}`、正则字面量、C 风格块注释跨行、Python 三引号都会着色错。
- 每行一次正则 + 每个 token 一个 `<span>`，2 万行 ≈ 十几万个 React 元素。

**性能护栏**：

```js
const plainMode = tab.text.length > 2_000_000 || (longestLine > 8000 && tab.text.length > 400_000)
const lines.slice(0, 20000)   // 编辑层
const lines.slice(0, 4000)    // 预览层
```

阈值是拍出来的（注释里也承认 6 MB jsonl 卡死过），但没有虚拟滚动兜底。

**minimap**：canvas 上每行画 2 px 文本条，离线层按 `width x height | path | text.length | dark | sx` 缓存，滚动只 blit。思路正确，但缓存 key 含 `text.length`，**每敲一个字符整层失效并重排最多 8000 行**。

**查找**：`findMatches`（上限 2000 条）+ 在编辑态用 `setSelectionRange` 定位，并计算 `lineIndex * 20 - clientHeight/2` 粗略居中（行高 20 硬编码）。

**VScroll**：自绘滚动条，`scroll` 事件 + 一个 rAF 写 `transform`，空闲 2.6 s 自动淡出；另有 600 ms 心跳定时器持续重算。

### 5.6 图片 / 二进制 / Markdown

- 图片：Host `blob` → data URL → `ImageView`（滚轮 `pow(1.0015, -deltaY)` 缩放、指针平移、双击复位、棋盘格背景随平移）。
- 二进制：前 4096 字节含 NUL 即标记 `kind:'binary'`，只显示"不可见"卡片，**保存入口被禁用**（`kind !== 'text' && !== 'markdown'` 直接 return）——这个判断挡住了"把图片写回成 0 字节"的经典事故。
- Markdown：手写 80 行渲染器，支持标题/围栏代码/表格/列表/引用/分隔线 + 行内 `code/**bold**/*em*/[link]()`。没有 HTML 直通，`target="_blank" rel="noreferrer"`，XSS 面很小。
  - 小瑕疵：`renderInline(text, keyPrefix, blocks)` 的 `blocks` 参数从未使用；`renderMarkdown` 里 `'h' + key` 用的是自增后的计数器，key 前缀语义混乱。

### 5.7 会话搬迁（最脆弱的一环）

```
attach(target):
  node = document.querySelector('[data-conversation-content][data-conversation-session]')
  placeholder = document.createComment('dsh-ide-content')
  parent.insertBefore(placeholder, node)
  node.setAttribute('data-dsh-ide-moved', 'content')
  slot.appendChild(node)              // 搬进右栏的 div

detach(target): 搬回 placeholder 之前，删除占位注释
sweep(): 每 400 ms —— 已搬的若被 React 摘走就 detach，没搬的就 attach
```

设计考虑是周到的：搬"区域节点"而不是消息列表节点（避免破坏 sticky 输入框）；用注释占位保留原位；`sweep` 处理 DSH 重新挂载会话的情况；CSS 用 `!important` 强改被搬节点的定位/高度。

但本质是**和 React 抢 DOM 所有权**：

- 任何一次父级重渲染都可能把节点摘掉，`sweep` 有 400 ms 窗口期的空档。
- `detach` 时若 placeholder 的 parent 已被移除，节点会被插到一个游离节点里，会话"消失"直到下次重挂。
- 多会话同时在 DOM 中时 `querySelector` 只取第一个，可能搬错。
- 右栏里搬来的节点仍属于原 React 树，事件冒泡、portal、焦点管理都不在插件控制内。

这是 `docs/DETAIL.md` 自己承认的 v1 限制，属于**架构性妥协**而非实现疏忽。长期正确做法是等 DSH 提供"会话内容 slot"或用官方 composable 视图，而不是搬 DOM。

### 5.8 入口按钮

- 早期版本用 `readChipStyle()` / `useChipStyle` 读标题区「标准模式」chip 的 computed style 并把实色背景内联到 IDE 按钮，导致它与旁边透明的 ghost 图标按钮背景不一致；0.29.1 本地整合已移除这套镜像逻辑与轮询。
- 现在 `.dide-toggle` 直接继承原生 ghost 按钮的表面（透明静止底、`--dsw-alias-interactive-bg-hover` 悬停底、`--dsw-alias-interactive-bg-active` 按压底、`--dsw-radius-sm` 圆角）；打开态与会话面板展开态使用同一组表面变量，不再加独立强调色描边。
- 浮动兜底 `.dide-toggle-float` 用 `position:fixed; top:9px; right:14px`，与标题栏高度无关联。
- `describeEl` / `probeHeader` 会去探测按钮四周的兄弟节点与 `elementFromPoint`，属于为了定位一个"暗色污渍"而写的运行时取证代码 **[静态]**，日志里能看到完整输出 **[实测]**。

### 5.9 主题

- 全部颜色走 `--dsw-alias-*` 真 token（实测 Theme 服务确实提供这一组 **[实测]**），派生色用 `color-mix`。
- `readTheme()` 读 `document.body` 背景算亮度，1.5 s 轮询一次，结果写进 `data-dide-theme` 并切换 VSCode 明/暗两套 token。
- canvas 里字体必须内联（`MINIMAP_FONT`），处理正确。
- `currentTheme` 是模块级变量，在 `IdeShell` 渲染期间被赋值（`currentTheme = theme`），`drawMinimap` 读它——渲染期副作用，多实例下会互相干扰。

### 5.10 诊断与自愈（同时也是最大的技术债）

| 机制 | 位置 | 现状 |
| --- | --- | --- |
| `report()` 全链路埋点 | 6-17 | 每次 apply 至少 6 条 POST；`measure` 一条就 1–2 KB **[实测]** |
| `probeHeader` | 1648 | 打开 2.5 s 后抓 3 层祖先 + 兄弟 + 6 个点的 `elementFromPoint` |
| `probeStyles` | 1709 | 数 `document.styleSheets` 共 7187 条规则 **[实测]**，检查 `.dide-code` 是否生效 |
| `measureLayout` | 1810 | 每次打开 1.5 s 后上报全部面板矩形 |
| `scrollerChain` | 1755 | 想沿着滚动链找容器，**后半段是死代码**（见 C1） |
| rev 轮询自刷新 | 2533-2589 | 每 2 s 拉 `/rev`，一旦变化就 `location.reload()` |
| `window.__dshIde` | 2511 | 控制台逃生口：`open/close/state/measure` |

这套东西对开发期是**神来之笔**（没有它，作者不可能在看不到 DevTools 的桌面壳里定位滚动与样式问题），对生产是**纯负债**：日志无限增长、轮询耗电、`reload` 会**丢掉所有未保存标签**。

---

## 6. 数据流

### 6.1 进入 IDE

```
点击 IDE / Ctrl+Shift+I
  → 解析 sessionId：props → DOM 属性 [data-conversation-session] → store
  → uiStore.open = true，localStorage['dsh-ide:open']='1'
  → GET /session?sessionId → cwd
  → treeStore 清空 → GET /tree?path=cwd&root=cwd
  → useChatRelocation 的 effect 启动 → sweep ×2（content、composer）→ 400 ms 轮询
```

### 6.2 打开文件

```
TreeRow onClick → GET /file?path&root
  ├─ binary(NUL) → kind='binary'，禁用保存
  ├─ IMAGE_EXTS   → GET /blob → data URL → kind='image'
  └─ 文本         → kind='markdown'|'text'，mode='preview'|'edit'，记 version
```

### 6.3 编辑与保存

```
keystroke → patchTab(text) → tabs 新数组 → EditorPane 全量重渲染
Ctrl+S    → POST /write {path, text, version}
             ├─ 200 → saved=text, version=新版本 → 圆点消失
             └─ 409 → version=null，提示"磁盘已改动，再次保存将覆盖"
```

### 6.4 搜索

```
input.onChange → runSearch(query)  ← 无防抖，每字符一次
  → token = ++searchToken
  → GET /search?root&q&limit=80
  → Host: walkFiles(≤4000, 深度≤8) → 逐个 readFile → 逐行 includes
  → 返回后 token 不匹配则丢弃（只防结果错乱，不取消请求）
```

### 6.5 热重载

```
apply → setInterval(2000, check) → GET /rev
  首次：adopt（记 seen，不重载）
  后续：rev 变化 → 提示 → 800 ms 后 location.reload()
```

---

## 7. 缺陷总表

### P0（会造成数据丢失或功能不可用）

| ID | 位置 | 现象 | 成因 | 修复 |
| --- | --- | --- | --- | --- |
| C1 | `client.js:1774` | `scrollerChain()` 的后半段永不执行，滚动链诊断完全失效 | `let node = null` 后 `for (; node && …)` | `let node = document.querySelector('[data-dsh-ide-moved="content"]')` |
| C2 | `client.js:1505` + `1518` | minimap **拖动**失效，只能点一下就跳 | 同一个 `<canvas>` 上写了两个 `onPointerMove`，JSX 后者覆盖前者 | 合并为单 handler：先判 `event.buttons===1` 就 `jumpMinimap`，再做过期淡出 |
| C3 | `client.js:353-374` | 截断文件仍可编辑并保存，理论上会把 8 MB 之后的内容写没 | `saveTab` 只看 `kind`，不看 `tab.truncated`；但 UI 已经写了"只读预览" | `if (tab.truncated) return setMessage('文件过大，已截断，禁止保存')` |
| C4 | `client.js:1540` | 编辑 >20000 行的文件时，**第 20001 行往后在编辑区完全不可见**（textarea 文字透明，hl 层不再画） | `lines.slice(0,20000)` 没有 fallback，也没进 `plainMode` | 超 20000 行强制 `plainMode`，或改虚拟滚动 |
| C5 | `client.js:2533-2589` | 2 s 轮询到 rev 变化就整页 `reload`，**未保存的标签全部丢失** | 开发期自刷新留在了产品代码里 | 删除轮询；改由"重载"按钮手动触发并先做 dirty 检查 |

### P1（明显影响可用性/性能）

| ID | 位置 | 现象 | 建议 |
| --- | --- | --- | --- |
| C6 | `client.js:963` | 搜索框每输入一个字符触发一次全树扫描（最多 4000 文件） | 300 ms 防抖 + `AbortController` 取消上一次 |
| C7 | `client.js:415-416` | `openIde()` 无条件 `tabs: []`，关闭再打开 IDE 会静默丢弃所有未保存改动 | 关闭前检查 dirty，或保留 tabs |
| C8 | `client.js:1098-1604` | 编辑器每次渲染做 4 次 O(n) 全量扫描（`split`、`lineStarts`、`findMatches`、逐行 `matches.filter`） | `useMemo` 缓存；匹配改行级索引 |
| C9 | `client.js:1147` | minimap 缓存 key 含 `text.length`，打字时每键重排 8000 行 | key 去掉长度，改为节流 300 ms 重绘 |
| C10 | `client.js:1901-1910` | `updateCaret` 每次 keyup/click/select 都 `text.slice(0,at).split('\n')` | 用增量行号统计或 `value.slice` 仅取末 200 字符 |
| C11 | `client.js:797-810` | 历史问题：`useChipStyle` 每 1 s 读 computed style，IDE 关闭时仍然跑 | 已修（0.29.1 本地整合）：移除 `readChipStyle` / `useChipStyle`，改由原生 ghost 按钮主题变量控制背景 |
| C12 | `client.js:154` | 重新进入 IDE 的恢复逻辑最多重试 14×700 ms；`sessionStorage` 分支从未被写过 | 写入方补 sessionStorage，或删除该分支 |
| C13 | `client.js:280` | `blob` 把 24 MB 图 base64（+33%）塞进 data URL，大图会顶爆渲染进程 | 改用 `URL.createObjectURL` 或 `<img src>` 直连带 token 的 blob 路由 |
| C14 | `client.js:1466` | 预览模式静默只渲染前 4000 行 | 底部加"仅显示前 4000 行"提示（已有 banner 组件，直接复用） |

### P2 / P3（体验、规范、卫生）

| ID | 位置 | 问题 |
| --- | --- | --- |
| C15 | 全文 59 行 / 368 个汉字 | 界面文案全部硬编码中文，未走 Client locale 服务；`en.json` 只有 meta，切英文界面仍是中文 |
| C16 | `2198-2199` | `--dide-label-2` 重复声明两次 |
| C17 | `2440` | 空规则 `.dide-icon-btn-down{}` |
| C18 | `2248-2249` | 用 `button[title^="上一个"]` 这种中文 title 前缀选择器做图标旋转，改文案即失效 |
| C19 | `2099` | `currentTheme = theme` 在渲染期改模块变量 |
| C20 | `1672-1683` | `String(child.className)` 在 SVG 元素上是 `SVGAnimatedString`，日志里真的输出了 `svg.[object.SVGAnimatedString]` **[实测]** |
| C21 | `1825` | `measureLayout` 里的 `toggle` 选择器是 `[aria-label^="IDE 模式"]`，同样依赖中文文案 |
| C22 | `2593` | `probeHeader` 的定时器未随 dispose 清理；缩进也与周围不一致 |
| C23 | `2511` | `window.__dshIde` 挂上后不摘除 |
| C24 | `2448-2470` | `injectCss` 注入的 `<style>` 不随 dispose 移除（有 id 去重，不叠加，但会残留） |
| C25 | 树组件 | 无新建/重命名/删除/拖拽，离"IDE"还差一层文件操作 |
| C26 | `openFile` | SVG 被当图片打开，无法编辑源码 |

---

## 8. 性能

### 8.1 定时器与轮询（打开 IDE 时同时在跑）

| 周期 | 来源 | 作用 | 关闭 IDE 后是否停止 |
| --- | --- | --- | --- |
| 400 ms | `useChatRelocation` sweep | 检查/重挂会话节点 | 是（effect cleanup） |
| 600 ms | `VScroll` tick | 重算滚动条 | 是 |
| 1.5 s | `readTheme` | 读 body 背景色 | 是 |
| 2 s | rev 轮询 | 变更即 reload | **否** |
| 2.6 s / 1.5 s | minimap 淡出 / 滚动条淡出 | UI 收尾 | 是 |

也就是说：**页面开着就有两个常驻 1–2 s 级定时器（chip 样式、rev 轮询）**，与 IDE 是否打开无关。

### 8.2 渲染成本估算（[推断]，未做 profiling）

| 场景 | 估算 |
| --- | --- |
| 2000 行文件，每次按键 | 2000 个 `<div>` + ≈1.5 万个 token `<span>` 全量重建 |
| 20000 行文件（未触发 plainMode） | 20 万个元素，单键数百毫秒 |
| 搜索结果 2000 条 × 20000 行 | `matches.filter` 20000 次 × 2000 项 = 4000 万次比较/渲染 |
| minimap 重排 | 8000 行 `fillText`（缓存失效时） |

### 8.3 IO

- 打开一棵 10 层的目录：每个目录一次 HTTP + Host 一次 `readdir` + 每项一次 `stat`（`listDir` 对每个文件都 `stat` 拿 size）。
- 一次搜索：最多 4000 次 `readFile` + 4000 次 `stat`。
- 每次 `report`：一次 POST + 一次 `appendFile`。

结论：**Host 端的 IO 模型是"同步顺序的批量文件读"**，没有缓存（除了前端 `entries` 缓存）。这在本地 SSD 上够用，但一次误触搜索就会让主进程忙上几秒。

---

## 9. 安全与隐私

### 9.1 威胁模型

| 攻击者 | 能做到什么 | 现状 |
| --- | --- | --- |
| 恶意网页（跨站） | 想借浏览器打本地 API | 被 `fenced()` 挡住：`sec-fetch-site` + Origin 双检 **[实测 403]** |
| 同一 DSH 页面上的其他脚本（XSS / 被投毒 bundle） | 同源 fetch，绕不过任何东西 | **完全失守**：可任意读写磁盘任意绝对路径（不带 `root` 即可） **[实测]** |
| 本机其他进程 | 直接读文件系统 | 与本插件无关 |
| DNS rebinding 页面 | Origin 会变成攻击者域名 | 被 Origin 校验挡住 |
| 会话内容里的提示注入 | 诱导模型调用 `write` | 属于 DSH 权限模型，不是本插件问题 |

### 9.2 具体结论

1. **"工作目录围栏"不是安全边界**，是防手滑的产品约束。`root` 参数由调用方给出，不传即全盘可读写。
2. 跨站防护做到了浏览器能做的上限（无 CSRF token，但 JSON + 自定义头 + `Sec-Fetch-Site` 已足够）。
3. 日志端点 `/logs` 会把宿主临时目录路径和诊断内容回给前端；`/debug` 会回 `clientModules` 图。两者都只对同源开放，属低危但应删除。
4. 没有把凭据、token 写入 localStorage；只存了布局和开关。
5. 写文件采用 `utf8` 文本，天然拒绝二进制写入 —— 这是有意的安全设计（注释写了"会把文件截断成 0 字节"）。

### 9.3 建议

- Host 端以 `sessionId → session.header.cwd` 作为唯一 root，拒绝客户端传入的 `root`；
- 对 `write` 增加"目标必须存在于会话工作目录"的二次校验（`realpath` + 前缀）；
- 删除 `debug` / `logs`，或仅在 `process.env.NODE_ENV !== 'production'` 时挂载。

---

## 10. DSH 插件规范符合度

| 规范要求（`dsh-doc`） | 现状 | 判定 |
| --- | --- | --- |
| bundle 声明 `dsh.bundle.patch` | 有 | ✅ |
| patch 用 `insert` 插入唯一行 | 有，`id: dsh-ide` | ✅ |
| Host 导出 `apply` + 可选 `inject` | 有，且 `inject=['webServer']` | ✅ |
| 资源在 `apply` 内用 `ctx.effect` 注册并清理 | 路由/监听器有；`window.__dshIde`、probe 定时器、`<style>` 无 | ⚠️ |
| Client 清单 `dsh.client.platform/immediately` | 有 | ✅ |
| Client 工厂 id = 包名 | `@local/dsh-ide` | ✅ |
| `inject: ['slots']` + `slots.inject/register` | 三处均合规 | ✅ |
| 不替换应用根、不向 body 追加第二个应用 | 用 `shell.overlay` + fixed 覆盖层 | ✅ |
| 不读其他插件的 DOM/样式来猜位置 | 此前读了 `readChipStyle`、`probeHeader`、`measureLayout`；0.29.1 本地整合已移除 `readChipStyle`，`probeHeader` / `measureLayout` 的探测仍在 | ❌ |
| 继承宿主主题、用 token | 全套 `--dsw-alias-*` + `color-mix` | ✅ |
| 可见文案走 Client locale 服务 | 硬编码中文 59 行 | ❌ |
| `meta.title/description/detail` + icon | 齐全，双语 | ✅ |
| `files` 覆盖运行所需文件 | 覆盖产品文件；本地链接安装时不过滤 | ⚠️ |

两条 ❌ 都是"为了在看不到源码的宿主里对齐视觉"而付出的代价 —— 规范明确禁止的做法，恰恰是它能长得像原生 UI 的原因。取舍需要显式记录（文档里目前没写）。

---

## 11. 可维护性

**做得好的地方**

- 注释质量高，且写的是"为什么"而不是"是什么"：为什么只搬区域节点、为什么 wheel 用 `pow`、为什么 revision 轮询不能比较持久化值（v13→v14 的踩坑记录直接留在注释里）。
- 命名一致（`dide-` 前缀贯穿 CSS/DOM/日志）。
- 错误处理几乎每个 `await` 都有 catch，`report()` 自身也包了 try，不会因为诊断挂掉插件。
- `IdeBoundary` 错误边界把渲染异常收在插件内，不会白屏整个窗口——这一点比很多官方插件都稳。

**做得不好的地方**

- 2601 行单文件、20 个组件、8 个 store、6 个探针、258 行 CSS 全在一个闭包里；无模块、无类型、无测试。
- 修改方式靠 `dev-vNN.cjs` 字符串补丁，锚点一漂移脚本即废；现在这些脚本已经是**只读历史**，但仍在包目录里冒充构建脚本。
- `client.js.bak*` 17 份 + `pre-v4` + `column`，无法从文件名判断哪份是"上一个可用版本"。
- 诊断代码与业务代码零隔离：想删日志就得改 30 处。
- 没有 lint 配置：重复 props（C2）、未使用参数（`renderInline` 的 `blocks`）、重复 CSS 变量（C16）、失败的空规则（C17）、渲染期副作用（C19）都能被 ESLint 直接抓出来。

---

## 12. 改进路线

### 12.1 立即（P0，半天量级）

1. **删/收诊断**：给 `report` 加 `const DEBUG = false` 总开关；`probeHeader`/`probeStyles`/`measureLayout`/`scrollerChain` 整体删掉或移到 `dev-only` 分支；`/logs`、`/debug` 下线。
2. **关掉 rev 自动重载**（C5），保留顶部"重载"按钮。
3. **修 C1、C2**（各 2 行）：

```js
// C2：合并成一个 handler
onPointerMove: (event) => {
  if (event.buttons === 1) jumpMinimap(event)      // 拖动
  const box = event.currentTarget.parentElement   // 悬浮唤醒
  if (box && box.classList.contains('is-dim')) { … }
}
```

4. **保存前三连校验**（C3 + H2）：

```js
async function saveTab(path) {
  const tab = editorStore.get().tabs.find((t) => t.path === path)
  if (!tab) return
  if (tab.kind !== 'text' && tab.kind !== 'markdown') return
  if (tab.truncated) { setMessage(`${tab.name} 过大已截断，禁止写回`); return }
  if (tab.text.length > 4 * 1024 * 1024) { setMessage('超过 4MB，Host 会拒收'); return }
  …
}
```

### 12.2 近期（P1，1–2 天）

5. 搜索 300 ms 防抖 + `AbortController`；Host 侧加并发池（`limit 4`）与每请求 5 s 预算（C6、H3）。
6. `openIde` 前做 dirty 检查；关闭时把 tabs 暂存到 `sessionStorage`，重进时恢复（C7、C12）。
7. 编辑器 `useMemo` 化四段 O(n) 计算；`renderLine` 改为"行号 → 命中区间"的预索引（C8）。
8. minimap 缓存 key 去长度、重绘节流（C9）；`updateCaret` 改增量（C10）。
9. `>20000` 行强制 plainMode（C4）；预览截断加提示（C14）。
10. 图片改 object URL（C13）。

### 12.3 中期（结构性，建议排一个专门的重构窗口）

11. **拆文件**：`store.js` / `api.js` / `tree.js` / `editor.js` / `markdown.js` / `styles.js` / `apply.js`，用 esbuild 打成现在的 `window.__ModuleLoader__.load` 形态（`dsh-doc` 明确说"编译产物用部署自带的 Client 构建工具"）。
12. **虚拟滚动**：只渲染可视区 ±40 行，彻底解决 C4/C8 与 2 万行上限。
13. **搜索搬到 Worker 或 Host 异步任务**：`POST /search` 返回 jobId + 轮询/SSE 增量，替代现在的同步阻塞。
14. **locale 化**：把 59 行中文抽进 `locale/zh.json` / `en.json`，用 Client locale 服务取词（规范硬要求）。
15. **去掉 DOM 搬迁**：向 DSH 提"会话内容 slot"需求；在此之前至少把 `sweep` 从 400 ms 轮询改为 `MutationObserver`。
16. **root 收敛**：Host 用 `session.cwd` 作唯一根，`write` 前 `realpath` 校验。

---

## 13. 复现与验证命令

以下命令针对当前运行实例（`http://127.0.0.1:59386`），全部只读，不会改文件。

```powershell
$b = 'http://127.0.0.1:59386/dsh-ide/fs'

# 存活与版本
Invoke-RestMethod "$b/ping"                      # {ok:true, version:'0.1.0'}
Invoke-RestMethod "$b/rev"                       # {ok:true, rev:'733f904609b9'}

# 会话绑定
Invoke-RestMethod "$b/session?sessionId="        # cwd = 当前 profile 目录（会话缺失时的回退）

# 路径围栏：带 root 被拒
Invoke-WebRequest "$b/tree?root=C%3A%5CUsers%5C38600%5Cdsh-plugins&path=C%3A%5CWindows"
# → 403 outside workspace

# 路径围栏：不带 root 直接读盘（H1 的证据）
Invoke-RestMethod "$b/file?path=C%3A%5CWindows%5Cwin.ini"

# 同源围栏
Invoke-WebRequest "$b/ping" -Headers @{ Origin = 'https://evil.example' }
# → 403 cross-site request rejected

# 诊断日志（H4 的证据）
Invoke-RestMethod "$b/logs" | ForEach-Object { $_.lines[-1] }
(Get-Item "$env:TEMP\dsh-ide-client.log").Length
```

写冲突（会创建并删除一个临时文件）：

```powershell
$p = Join-Path (Get-Location) 'tmp-probe.txt'
$w1 = Invoke-RestMethod "$b/write" -Method POST -ContentType 'application/json' `
      -Body (@{ path = $p; text = 'hello' } | ConvertTo-Json)
Invoke-RestMethod "$b/write" -Method POST -ContentType 'application/json' `
      -Body (@{ path = $p; text = 'second'; version = '999:1' } | ConvertTo-Json)
# → 400/409 file changed on disk，携带当前 version
Remove-Item $p
```

---

## 14. 延伸分析清单（给下一轮用）

按"投入产出比"排序，每项都标了入口：

1. **DOM 搬迁的稳定性压测**：连开连关 20 次 IDE、期间触发流式回答与工具调用，看占位注释是否泄漏、会话是否会掉进游离节点。入口：`client.js:464` `useChatRelocation`。
2. **大文件行为矩阵**：1 KB / 1 MB / 4 MB / 8 MB / 20 MB × {txt, jsonl 单行超长, minified html, 二进制} → 记录可打开性、是否 plainMode、能否保存。入口：`openFile`/`saveTab`/`plainMode` 三个阈值。
3. **搜索风暴实测**：在含 `node_modules` 的目录逐字输入 8 个字符，量 Host 进程 CPU 与请求数。入口：`client.js:963` + `index.js:196`。
4. **主题矩阵**：亮/暗 × 缩放到 125%/150% × 窄窗口，验证 clamp 与 `.dide-search-results` 的 `top:68px`。入口：CSS §2189、`restoreLayout`。
5. **`clientModules.graph()` 契约**：确认 `entries[].id` 与 `rev` 的稳定字段（`rev` 端点目前靠 `id.includes('dsh-ide')` 模糊匹配，改包名即失效）。入口：`index.js:13`。
6. **`client.js.column` 分支考古**：若未来要走"不搬 DOM 的列布局"，那份 1345 行的快照是现成起点。入口：`client.js.column:363` `COLUMN_ATTR`。

---

## 15. 附录

### A. 符号索引（`client.js`）

| 符号 | 行 | 符号 | 行 |
| --- | --- | --- | --- |
| `report` | 6 | `IdeBoundary` | 535 |
| `createStore` / `useStore` | 34 / 50 | `ImageView` | 561 |
| `clampWidth` | 96 | `Icon` / `IdeGlyph` | 684 / 710 |
| `findMatches` | 126 | `IdeToggle` | 840 |
| `get` / `post` | 170 / 181 | `IdeButton` / `IdeToggle` / `IdeLauncher` | 812 / 840 / 851 |
| `loadDir` / `refreshTree` | 204 / 237 | `TreeRow` | 858 |
| `openFile` / `saveTab` | 268 / 353 | `FilePane` | 925 |
| `runSearch` | 379 | `highlightLine` | 977 |
| `resolveSessionId` / `openIde` | 400 / 405 | `VScroll` | 1011 |
| `useChatRelocation` | 464 | `EditorPane` | 1098 |
| `probeHeader` / `probeStyles` | 1648 / 1709 | `measureLayout` | 1810 |
| `scrollerChain` | 1755 | `ChatPane` / `Resizer` | 1840 / 1849 |
| `renderMarkdown` | 1936 | `StatusBar` | 2037 |
| `IdeShell` | 2087 | `injectCss` | 2448 |

### B. 快捷键

| 键 | 作用 | 注册处 |
| --- | --- | --- |
| `Ctrl+Shift+I` | 开关 IDE | `apply`（window capture） |
| `Ctrl+S` | 保存当前标签 | `IdeShell`（仅 IDE 打开时） |
| `Ctrl+F` | 文件内查找 | `IdeShell` |
| `Ctrl+Alt+R` | 整页重载 | `IdeShell` |
| `Esc` | 关闭文件内查找（**不再退出 IDE**） | `findBar` 输入框 |
| `Enter` / `Shift+Enter` | 查找下一个 / 上一个 | `findBar` |
| `Tab` | 插入 2 空格 | textarea |

注：`docs/DETAIL.md` 第 13 行仍写"`Esc` 退出"，与实现不符（代码注释明确说"Esc 关闭整个模式会让用户以为 IDE 消失了，现在只能显式关闭"）。

### C. 实测记录（2026-12-06）

| 请求 | 结果 |
| --- | --- |
| `GET /ping` | 200 `{"ok":true,"version":"0.1.0"}` |
| `GET /rev` | 200 `{"ok":true,"rev":"733f904609b9"}` |
| `GET /session?sessionId=` | 200 `cwd=C:\Users\38600\.dsh\profiles\desktop` |
| `GET /file?path=C:\Windows\win.ini`（无 root） | **200，回传完整内容** |
| `GET /tree?root=…\dsh-plugins&path=C:\Windows` | 403 `outside workspace` |
| `GET /ping` + `Origin: https://evil.example` | 403 `cross-site request rejected` |
| `POST /write` 新文件 | 200，`version=1796560987154:5` |
| `POST /write` 带过期 `version` | 409 `file changed on disk` |
| `GET /logs` | 200，末条为 `probe`（`theme:light, rules:7187, .dide-code:absent`） |
| 日志文件大小 | 460,051 B |

`probe` 里 `.dide-code:absent` 属正常：测量发生在未打开任何文件时，编辑器 DOM 还不存在。这也说明**探针的时机依赖于用户操作，诊断结论容易被误读**——又一个该删的理由。

---

*报告完。所有行号基于当前 `client.js`（2601 行 / 110,412 B）与 `index.js`（418 行 / 12,751 B）。*

---

## 16. 修订记录

### 16.1 2026-12-06 20:50 · 右侧栏视觉统一（按截图反馈）

**问题**：缩略图（minimap）底色、其中的视口高亮、右侧滚动条三套灰度互不相同；滚动条是 `right:-7px` 的绝对定位浮层，正好压在会话分界线上。

**根因**（修订前）：

| 元素 | 颜色来源 |
| --- | --- |
| minimap 底色 | `--dide-plate`（label 4%） |
| minimap 视口高亮 | canvas 内硬编码 `rgba(226,230,236,.055)` / `rgba(60,66,78,.04)` |
| 滚动条滑块 | `--dide-ink-4`（label 15%）→ hover `--dide-ink-3`（28%） |
| 滚动条位置 | `.dide-vscroll{position:absolute;right:-7px}`，压住 7px 分隔槽 |

**改动**（`client.js`）：

1. 新增一组 rail token，三处共用：
   `--dide-rail-bg`、`--dide-rail-line`、`--dide-rail-fill`、`--dide-rail-edge`、`--dide-rail-fill-live`、`--dide-rail-edge-live`（`:2244-2251`，明暗主题各覆盖一次 `:2360-2372`）。
2. minimap 底色/描边改用 rail token（`:2401`）。
3. canvas 视口高亮不再硬编码，改为 `railInk()` 从 `--dide-rail-fill/--dide-rail-edge` 读回并**按主题缓存**（`:1626-1643`、`:1183`）——canvas 无法解析 `var()`，所以这两个 token 用字面 `rgba()` 定义，读写同源。
4. 滚动条从绝对定位浮层改为 `.dide-edit-wrap` 内的第 4 个 flex 列（`order:3`、`width:10px`，`:2415-2424`），随代码区高度走，不再覆盖 tab 行与分界线；滑块用 `--dide-rail-fill` 填充 + `--dide-rail-edge` 描边，与视口高亮同款。
5. 不足一屏时滑块 `opacity:0`（`:1030` 附近），避免留下一个"假滑块"。
6. 右侧分隔线贴到中栏边缘：`.dide-resizer-right .dide-resizer-grip{margin:0 auto 0 0}`，与轨道零间距。

**交互变化**：滚动条改为常显（原先滚动时才浮现），hover 只提亮滑块、轨道底色保持与 minimap 完全一致；minimap 的 `is-dim` 透明度由 `.3` 提到 `.55`，暗态下不再看起来像换了颜色。

**实测**（headless Chromium 载入真实样式表，`getComputedStyle` + `getBoundingClientRect`）：

| 断言 | 结果 |
| --- | --- |
| 轨道底色 == minimap 底色 | `color(srgb .1098 .1176 .1333 / .04)` == 同值 ✅ |
| 滑块底色 == 视口高亮填充 | `rgba(60,66,78,.09)` == `rgba(60,66,78,.09)` ✅ |
| 滑块描边 == 视口高亮描边 | `rgba(60,66,78,.22)` == 同值 ✅ |
| 轨道右缘 == 分界线 x | 993 == 993，间距 0 ✅ |

**行号漂移**：`client.js` 2601 → **2651 行**（113,335 B）。§7 缺陷表与 §15 符号索引仍以修订前为基准，定位请优先看符号名；受影响的新锚点：`StatusBar:2068`、`IdeShell:2118`、CSS 段 `2220`、`injectCss:2498`、`railInk:1627`。

**本次未处理**（仍开放）：C1（`scrollerChain` 死代码）、C2（minimap 重复 `onPointerMove`，拖动仍失效）、C3–C6 及 Host 侧 H1–H3。

### 16.2 2026-12-06 21:0x · 0.1.2：去底色、合并轨道、修拖动 + 一批缺陷

**反馈驱动的视觉修正**

| 反馈 | 处理 |
| --- | --- |
| 缩略图与滚动条之间不要分割线 | 去掉 `.dide-vscroll` 的 `border-left`，两条轨道并成一条；minimap 左侧那根 1px 线保留，用作与代码区的边界 |
| 默认背景要白，不要淡灰 | `--dide-rail-bg` 删除，两个轨道都改 `background: transparent`；minimap hover 不再加底色，只改边框色 |
| 按住高亮块拖动无效，只能滚页面 | C2 修复：canvas 上两个同名 `onPointerMove` 合并成一个（React 只保留后一个监听，前一个拖动逻辑被静默吃掉） |

拖动链路的完整闭环现在是：`pointerdown` 捕获指针并定位 → `pointermove`（`buttons === 1`）持续调 `jumpMinimap` → `scrollTop` 改变触发 textarea 的 `scroll` → `syncMinimap` 单帧重绘视口块。指针捕获保证拖出 canvas 后仍然跟随。

**顺带修复的缺陷**

| 编号 | 处理 |
| --- | --- |
| C1 | `scrollerChain` 的 `let node = null` 改为从已搬迁节点起步，诊断函数不再空转 |
| C3 | 截断文件置 `readOnly`、隐藏保存按钮、`saveTab` 直接拒绝写回（此前只是嘴上说"只读预览"） |
| C4 | `plainMode` 增加 `lines.length > 20000` 条件——高亮层有 20000 行上限，超过后 textarea 的透明文字会画在空白上，看起来整个文件是空的 |
| C5 | 删除 rev 自动重载；只更新状态栏与提示，换构建必须手动「重载」，不再丢未保存标签 |
| C6 | 搜索加 220ms 防抖，一次停顿只扫一遍树（此前每敲一个字符就整树扫描一次） |
| C7 | 重新进入 IDE 只在**工作目录变化**时清空标签页，关掉再开不会再丢未保存内容 |
| H2 | 写入上限 4MB → 9MB（读取 8MB + JSON 封装余量），消除"能打开、存不回去" |
| H4 | `report()` 加 `DEBUG` 总开关：正常使用不再写诊断日志，`probeHeader`/`probeStyles`/`measureLayout` 只在 DEBUG 下运行 |
| H7 | `/ping` 的版本号改为读 `package.json`，不再与清单脱节 |
| — | `drawMinimap` 不再每帧 `tab.text.split('\n')`（改用组件里已有的 `lines`），滚动大文件不再反复分配整份行数组 |
| — | 删除重复的 `--dide-label-2` 声明与空的 `.dide-icon-btn-down{}` 规则；`VScroll` 补 `onPointerCancel` |

**仓库整理（0.1.2 同时是一次仓库初始化）**

- 删除 44 个文件：`client.js.bak` / `bak2`–`bak15` / `pre-v4` / `.column`、`index.js.bak3`、21 个 `dev-v*.cjs` 一次性补丁脚本、`dev-check` / `dev-rewrite-css` / `dev-switch-column`、`scan-mask.cjs`、`crop-gen.cjs`。
- `dev-probe.cjs` 保留并升级为 `scripts/smoke.cjs`（`npm test`），断言 `apply()` 注册的三个槽位与预期一致。
- `preview/` → `docs/preview/`（设计留档，不参与运行）。
- 新增 `README.md`、`.gitignore`、`npm test`；`docs/DETAIL.md` 重写为与实现一致的端点/上限/快捷键说明。

包内文件从 55 个降到 13 个：运行时 8 个（`package.json`、`cordis.patch.yml`、`index.js`、`client.js`、`icon.svg`、`locale/*.json` ×2、`docs/DETAIL.md`），仓库文档 5 个（`README.md`、`.gitignore`、`.gitattributes`、`docs/CODE-ANALYSIS.md`、`scripts/smoke.cjs`）。打包安装时 `files` 只带运行时那 8 个。

**当前行号基准**：`client.js` 2677 行 / 114,839 B，`index.js` 434 行 / 13,372 B。

**仍开放**：H1（`root` 由客户端声明，需改为服务端以 `session.cwd` 收敛）、C8/C10（编辑器 O(n) 渲染与光标统计）、C15（界面文案未走 locale 服务）、C22–C24（探针定时器与 `window.__dshIde` 的清理）。

### 16.3 2026-12-06 21:2x · 0.1.3：顶栏可编辑路径 + 工作区联动 + minimap 高亮按需

| 需求 | 实现 |
| --- | --- |
| 顶栏路径可编辑、可自己选文件夹 | 顶栏从"当前文件面包屑"改成 **工作目录**：点击变输入框（`Enter` 提交 / `Esc` 取消），旁边「打开文件夹」优先走壳的 `__DSH_DIRECTORY_PICKER__.pick()`，取不到就退到内置的目录浏览器（复用手写的 `tree` 接口，逐级浏览 + 父目录 + 直接输入路径） |
| 不是工作区就新建，是工作区就切过去 | 直接调**客户端工作区服务** `ctx.workspaces.create({ path })`：它先 `workspaceRegistry.resolveByPath` 命中已有工作区就返回 `{ created: false }`，否则创建并返回 `{ created: true }`（见 `dsh-api-workspace-controller` 的 `create`）。因此天然是"有则切换、无则新建"，且不会产生重复条目 |
| 树状文件栏默认展开 | `expandFirstLevel()`：打开工作区后把根目录下的一级子目录自动展开（最多 12 个，避免大仓库一次性扇出），切换工作区后同样生效 |
| minimap 高亮默认隐藏 | 视口块改由 `minimapHoverRef` / `minimapDragRef` 控制：不在轨道上时不绘制（每次重绘先清屏再贴字形层，所以移出即消失），悬浮或拖动时才出现 |

**设计取舍**：切换工作区只换 IDE 的文件树根，不改会话自身的 `cwd`（`workingDirectory.set` 会把正在跑的 agent 挪走，副作用太大），这也是"在下面切换到这个路径下"的字面意思。宿主侧本来加过一个 `/bind` 端点做同样的事，发现客户端服务已经完整覆盖后删掉了——少一个需要重启才生效的路径。

**宿主侧无改动**：本轮只动客户端，因此不需要重启 DSH。

**当前行号基准**：`client.js` 约 3000 行，`index.js` 434 行。

### 16.4 2026-12-06 21:1x · 0.1.4：工作区切换没生效的根因

- **现象**：树切到了新目录、工作区也登记成功，右栏会话纹丝不动，状态栏只显示"已切换到工作区：X"，没有成功也没有失败提示。
- **根因**：`WorkspaceView` 的标识字段是 **`workspaceId`**（`dsh-api-workspace-controller` 的 `workspaceView()`：`{ workspaceId, path, title, sessionIds, ... }`），代码却写成 `registered.workspace.id`。该表达式恒为 `undefined`，于是 `if (id) followWorkspace(...)` 被静默跳过——连 `catch` 都没进，所以只有前半句提示。
- **修复**：改读 `view.workspaceId || view.id`；拿不到 id 时明确提示"会话未切换"；`uiWorkspace` 缺失时同样明说，不再有静默分支。
- **教训**：跨包读字段必须以对方的投影定义为准，不能按直觉猜 `id`；`if (x.y) doSomething()` 这种守卫会把"没执行"伪装成"执行了但没效果"，排查成本极高。守卫分支应当有可见的出口。

### 16.5 2026-12-06 21:3x · 0.1.5：新增「打开工作区」

- **入口**：顶栏 `打开文件夹` 右侧新增 `打开工作区`，弹出工作区列表（标题 + 路径，当前所在的整行高亮），点击即切换；列表在弹窗打开期间订阅 `workspaces.list` 的 `subscribe`，别处新建的工作区会实时出现。
- **数据来源**：客户端工作区服务本身就带快照源——`IWorkspaces.list: WorkspaceSource`，`getSnapshot().items` 即 `WorkspaceView[]`（`workspaceId / path / title / sessionIds`）。因此**不需要新增宿主路由**，避免又落进"host 改动要重启才生效"的坑。
- **打开流程**：先 `GET /tree?path=` 探活（目录被移动/删除的工作区直接拒绝并提示），再切树、展开一级目录，最后复用 `followWorkspace()` 把会话切过去。
- **取舍**：菜单只做"打开现有工作区"，新建仍走「打开文件夹」（输入或目录选择器）；两者共用同一套切换路径，行为一致。

### 16.6 2026-12-06 21:4x · 0.1.6：工作区菜单加会话子列表

- **问题**：只切工作区会落到该工作区的空白会话（`openWorkspace()` 走 `connectBlank`），历史对话要再去侧边栏找，等于没"一步到位"。
- **改法**：菜单变成两级——工作区行（箭头展开 / 点名字打开最近会话）+ 会话行。会话数据来自 `ctx.sessions.list.getSnapshot().byId`（`displayTitle / blank / updatedAt`），成员关系来自 `WorkspaceView.sessionIds`；排序是「非空白优先，再按更新时间倒序」，空白会话显示为「（新会话）」。
- **打开会话**：`uiWorkspace.openSession(sessionId)`（`SessionTarget` 就是 session id），同样先退出 IDE 归还会话 DOM，再切、再重挂。打开逻辑抽成 `reopenAround(action, label, path)`，工作区与会话共用。
- **细节**：点工作区名优先打开它最近的非空白会话，只有真的没有会话时才回到空白分支；重复点当前会话会直接提示"已在该会话"，不再白等一轮。

### 16.7 2026-12-06 21:5x · 0.1.7：打开文件夹复用历史会话 + 工作区引导页

- **打开文件夹也落到空白页**：`applyRoot()` 之前一律走 `followWorkspace()`（`openWorkspace` → `connectBlank`），所以即便目录早已是带历史的工作区，也会开一个空白草稿。现在先 `sessionsOf(view)` 取该工作区会话，有非空白会话就 `followSession(最近一条)`，只有真的没有历史才回落到空白。
- **引导页**：编辑器空态从一行"从左侧选择文件开始编辑"换成 `WelcomePane`——工作区名 + 完整路径、下一步提示（空目录会明说"在右侧输入第一条消息"）、「打开文件夹 / 打开工作区」按钮、根目录前 10 个文件的一键打开、Ctrl+Shift+I / Ctrl+S / Ctrl+F / Ctrl+Alt+R 等快捷键。切换工作区后标签被清空，所以打开新目录默认看到的就是这页。
- **数据复用**：`sessionsOf(view)` 抽出来同时服务菜单与 `applyRoot`，避免两处排序/取标题逻辑漂移。

### 16.8 2026-12-06 22:0x · 0.1.8：新会话时右栏被"半个底栏"占满

- **现象**：新建/打开文件夹后，右栏只有下半部分显示"探索未至之境 + 输入框"，上方是一条被压扁的空对话带，中间还有一条横线。
- **根因**：应用的**空会话英雄区是渲染在 `[data-composer-seat]` 内部**的。IDE 把 composer 座位搬进右栏底栏（`.dide-chat-foot{flex:none}`），于是底栏高度 = 英雄区 + 输入框 ≈ 面板的 60%，正文对话区被挤成一条，底栏的 `border-top` 就是那条横线。
- **修复（第一版，未奏效）**：曾按"座位高度 > 面板 45%"判断，结果真实布局里座位只有约 20% 高——英雄区虽在座位内，却不高，空白全在正文区。该阈值不成立。
- **修复（0.1.9）**：改按**会话是否为空**判断——`resolveSessionId()` + `sessions.list.byId[sid].blank`（列表尚未收录时退回几何判断），为空且对话区高度 < 55% 时给 `.dide-chat` 加 `dide-chat-blank`：隐藏空正文、底栏 `flex:1` 并垂直居中、去掉边框。消息一出现 `blank` 翻假，类自动摘除。
- **诊断**：打开 IDE 时向 `/dsh-ide/fs/log` 写一条一次性 `chat-layout` 记录（viewport/chat/body/foot/content/seat 的矩形 + blank 判定），用于在无法登录 HTTP 端的情况下核对真实几何。
- **验证限制**：HTTP 端有签名 Cookie 鉴权（`dsh web authentication required`），无头浏览器无法登录，所以这一条只能靠截图几何推断 + 本地样式稿验证，未做真实 DOM 实测。

### 16.9 2026-12-06 22:2x · 0.2.0：IDE 状态记忆

- **需求**：切回普通界面 / 再进 IDE / 整页重载之后，工作区、标签页、树展开、各处滚动位置都不能丢。
- **实现**：`saveIdeState()` 在 `closeIde()` 与 `beforeunload` 时抓一份快照写 `sessionStorage['dsh-ide:state']`：`{ sessionId, root, expanded, treeScroll, active, tabs[{path,mode}] }`；`openIde()` 读取后按 `root` 匹配决定是否恢复。
- **标签**：只存路径不存正文（`tabs.slice(0,12)`），恢复时用 `openFile()` 重新读盘，再恢复 `mode` 与活动标签；未保存内容不落存储，避免"以为保存了"。
- **树**：`refreshTree(keepExpanded)` 改为保留展开集合（此前每次刷新都塌回根目录），恢复时按快照展开并重新加载这些目录；滚动位置在渲染后 160 ms 写回。
- **编辑器**：`editorScroll: Map<path,{top,left}>`，`onScroll` 记录、切标签时回填（以前是强制归零）。
- **会话**：`chatScroll: Map<node,{top,inner[]}>`，`detach()` 记录、`attach()` 回填，且以**节点本身**为键——换会话后是新节点，不会继承上一条对话的位置。
- **已知边界**：状态只有一个槽位（按 `root` 校验），在两个工作区之间来回切时只保留最后关闭的那个；`sessionStorage` 关窗即弃。

### 16.10 2026-12-06 22:5x · 0.3.0：功能补齐与界面细化

**宿主新增接口**（需要重启 DSH 生效）：`stat`、`files`（快速打开索引）、`mkdir` / `create` / `rename` / `remove`（文件树写操作），以及 `search` 的 `mode=name`、`case=1`、`regex=1` 参数。写操作沿用读写相同的 `root` 围栏，`create` 用 `wx` 打开以免覆盖已有文件，`remove` 对目录只用 `rmdir`（非空就失败）。

**功能**：

| 项 | 实现 |
| --- | --- |
| 从对话打开文件 | 注册 `contextMenu.content` key `file`（宿主 `renderSlot('contextMenu.content', {target, dismiss}, {entryKey: target.kind})`），右键交付文件卡片出现「在 IDE 中打开」；跨工作区时先 `openWorkspaceItem` 再 `openFile` |
| Ctrl+P | `GET /files` 建索引（30 秒缓存，`walkFiles` 上限 4000），客户端子序列打分排序，↑↓/Enter 操作 |
| 写操作 | 树头部「＋」与行右键菜单；`prompt` 收名字，成功后就地刷新目录、打开新文件、清掉被删/改名文件的标签 |
| 外部改动 | 3 秒轮询 `GET /stat`：干净的标签 `reloadTab`，脏标签打 `stale` 标记并显示带「重新载入 / 保留」按钮的横幅 |
| 标签操作 | 中键关闭、HTML5 拖拽重排、右键「关闭 / 关闭其他 / 全部关闭」，退出 IDE 前对脏标签二次确认 |
| 编辑器 | Enter 继承缩进（遇 `{([` 多缩两格）、`PAIRS` 括号引号配对（有选区时包裹）、`Ctrl+/` 按扩展名选注释符并整块切换 |
| 搜索 | 三个开关（文件名 / Aa / .\*），结果按文件分组并显示命中数，最近 8 条搜索存 `localStorage` |

**美化**：标签活动态改为主色下划线 + 溢出时右侧 `mask-image` 渐隐；文件树加按扩展名着色的圆点与 `--dide-depth` 缩进引导线；状态栏把「未保存 / 磁盘已变 / 只读 / 预览」做成彩色徽标；拖动分栏时显示跟随光标的宽度数字；引导页补「最近打开」（取自状态快照）。

**注意**：宿主半不热更，`/files`、`/stat` 与写操作在 DSH 重启前会返回 404，客户端已按"失败只提示不崩"处理。

### 16.11 2026-12-06 23:2x · 0.3.5：会话滚动位置总被重置到开头

- **现象**：进出 IDE、切工作区再回来，右栏会话总是回到顶部。
- **根因**：`detach()` 里现场读取 `scrollTop` 并存档，而这一刻节点往往已被 React 重新挂载/清空，读到的是 `0`；`attach()` 又把这个 `0` 写回去，于是"恢复"成了"滚到顶"。
- **修复**：位置只在**真实滚动事件**时采样（`scroll` 捕获阶段监听，覆盖内层滚动容器），`detach` 不再采样；首次挂载前先记录 App 自己的位置再搬；写回时只写非零值，并在 0/rAF/120 ms/420 ms 重放四次，抵消挂载后的布局重置。快照以**节点本身**为键，换会话不会串位。
- **再修正（0.3.6）**：按"恢复上次位置"的思路仍然是错的——用户要的是**进出 IDE 都停在最新一条消息**。于是彻底删掉位置快照，改为 `scrollToBottom(node)`：搬入与搬出后都把会话里所有可滚动容器的 `scrollTop` 置为 `scrollHeight`，并在 0/rAF/120/420 ms 重放，抵消挂载后的布局重置。副作用是"翻历史时切模式会跳到底部"，这是用户明确要的行为。

### 16.12 2026-12-06 23:5x · 0.4.0：收尾审计、清理与打包

**修掉的缺陷**

| 缺陷 | 处理 |
| --- | --- |
| 目录重命名后，目录下的标签与缓存仍指向旧路径 | `renameEntry` 对 `entries/expanded/tabs/active` 做前缀重映射 |
| 删除目录只清掉顶层标签与缓存 | `deleteEntry` 按前缀清除标签、`entries`、`expanded` |
| 右键菜单在窗口底部越界 | `openMenu` 按窗口边界夹取坐标 |
| 切换工作区后重载会回到旧目录 | `openIde` 结束时写回状态快照（root/session 与实际显示同步） |
| `scrollToBottom` 会把写了一半的草稿输入框也滚到底 | 跳过 `[data-composer-seat]` 子树 |

**清理**

- 删除搜索历史功能（界面已不展示，只剩 localStorage 读写）：`SEARCH_KEY`、`readSearchHistory`、`rememberSearch`、`store.history`；
- 删除上一版遗留的会话滚动快照 `chatScroll`/`readScroll`/`writeScroll`；
- 删除未使用的 `inputRef` 与 5 条无用 CSS（`.dide-empty-center`、`.dide-hit-path`、`.dide-search-history-inline`、`.dide-search-history-label`、`.dide-search-tags`）；
- 删除 `docs/preview/`（入口按钮视觉稿 HTML + PNG，属于开发期截图/稿），仓库文件 15 → 13。

**打包核对**：`npm pack --dry-run` → 9 个文件、59.4 kB（`README.md`、`client.js`、`cordis.patch.yml`、`docs/DETAIL.md`、`icon.svg`、`index.js`、`locale/en.json`、`locale/zh.json`、`package.json`），`files` 字段与实际内容一致。











## 17. 0.5.0 修复对照（2026-12-10）

本节是 0.1.1 基线审计在 0.5.0 之后的状态。第 7 章的表格保留作历史记录，**以本节为准**。

### 17.1 缺陷表状态

| ID | 位置 | 0.4.0 | 0.5.0 处理 |
| --- | --- | --- | --- |
| C1 | `scrollerChain()` 死循环 | 已修 | — |
| C2 | minimap 双 `onPointerMove` | 已修 | — |
| C3 | 截断文件可保存 | 已修 | 另补：`saveTab` 在写回前检查 `truncated`，提示文案走词表 |
| C4 | 超 2 万行不可见 | 已修（`plainMode`） | — |
| C5 | rev 轮询自动 reload | 已修 | 轮询降频 5s → 20s，且隐藏页跳过 |
| C6 | 搜索无防抖 | 已修（220 ms） | 另加：Host 侧 3 秒时间预算 + `timedOut` 反馈 |
| C7 | `openIde` 清空标签 | 保留（同工作区不再清） | — |
| C8 | 每次渲染 4 次 O(n) 扫描 | 未动 | 结构性重构，见 §17.4 |
| C9 | minimap 缓存 key 含长度 | 未动 | 同上 |
| C10 | `updateCaret` 全量 split | 未动 | 同上 |
| C11 | chip 样式 1s 常驻轮询 | 未动 | 2.5s + `document.hidden` 跳过 |
| C12 | 恢复逻辑 14×700ms 重试 | 保留（恢复路径本身有效） | — |
| C13 | 24MB 图 base64 塞进 data URL | 未动 | `/blob` → `/raw`，`<img src>` 直连，带版本号做缓存键 |
| C14 | 预览静默截断 4000 行 | 未动 | 保留，已在 DETAIL 的限制里写明 |
| C15 | 文案硬编码、`en.json` 只有 meta | 未动 | **已修**：151 条文案进 `STRINGS.zh/en`，`t()` 支持占位，冒烟测试校验键对齐 |
| C16 | `--dide-label-2` 重复声明 | 保留 | — |
| C17 | 空规则 `.dide-icon-btn-down{}` | 保留 | 该 class 现在承载 `dide-find-next` 语义，规则可后续补 |
| C18 | `button[title^="上一个"]` 依赖中文 | 未动 | **已修**：改用 `.dide-find-prev/.dide-find-next` |
| C19 | 渲染期改模块变量 `currentTheme` | 保留 | — |
| C20 | `String(child.className)` 在 SVG 上是 `SVGAnimatedString` | 保留 | — |
| C21 | `measureLayout` 的 `[aria-label^="IDE 模式"]` | 未动 | **已修**：按钮加 `data-dide-toggle`，选择器改为属性 hook |
| C22 | `probeHeader` 定时器未随 dispose 清理 | 保留（仅 DEBUG 生效） | — |
| C23 | `window.__dshIde` 挂上不摘除 | 保留 | — |
| C24 | 注入的 `<style>` 不随 dispose 移除 | 保留（有 id 去重） | — |
| C25 | 树无新建/重命名/删除 | 0.3.0 已补 | — |
| C26 | SVG 当图片打开，无法编辑源码 | 保留 | — |

### 17.2 安全模型：从「客户端自证」到「Host 解析」

0.1.1 审计的结论是「路径围栏由客户端自证，属于能跑、能演示、不宜长期维护」。0.5.0 换成 Host 侧解析：

| 项 | 0.4.0 | 0.5.0 |
| --- | --- | --- |
| 作用域来源 | 客户端 `root` 参数，不传即全盘 | `wsid` → `root`（须等于已登记工作区 / 会话 cwd）→ `sid` |
| 不带作用域的请求 | 回落到 `process.cwd()` 并放行 | 403 `workspace scope required` |
| 符号链接 / junction | 只比字符串前缀，链接可穿墙 | 根与目标都 `realpath` 后比较 |
| `/stat` | 无任何围栏 | 与其他读操作同一套 `guardPath` |
| `/debug` `/logs` | 对外暴露 clientModules 图与宿主临时路径 | 删除（404） |
| `write` | 直接 `writeFile`，中断即截断 | 临时文件 + rename，失败清理 |
| 版本检测 | `mtime:size` | `mtime:size:inode` |
| 正则搜索 | 直接 `new RegExp(query)` 逐行 test | 长度 ≤200、拒绝嵌套量词、单行 4KB、总预算 3s |
| `isLoopbackHost` | `127.0.0.1:57579` 判为非环回 | 正确剥离端口，含 `::ffff:127.0.0.1` |

证据方式：`scripts/host-test.cjs` 用真实临时目录 + junction 复现，63 个用例全绿；0.5.0 前的手工验证记录见第 13 章。

### 17.3 数据通路变更

| 端点 | 变更 |
| --- | --- |
| `/browse` | 新增。目录选择器专用，只列目录，不返回内容与大小 |
| `/raw` | 新增。二进制直出，替代 `/blob` 的 base64 包装 |
| `/stats` | 新增。批量版本探测（≤64 路径），替代逐标签 `/stat` |
| `/blob` | 删除 |
| `/debug` `/logs` | 删除 |
| `/log` | 保留，单行 8KB、文件 512KB 轮转 |

### 17.4 结构性欠账（0.5.0 时的状态，已在 0.6.0 处理，见 §18）

这四条 0.5.0 时仍未动，0.6.0 全部落地：

1. **`client.js` 单文件**（4700 行）→ 拆成 `src/` 29 段 + 构建层。
2. **编辑器渲染成本**（C8/C9/C10）→ 派生值 memo 化、命中按行分桶、行元素缓存、caret 增量、minimap 节流。
3. **右侧会话靠搬 DOM** → 重挂识别 + MutationObserver 驱动。
4. **删除不可撤销** → 工作区内回收站 + 30 秒撤销。

### 17.5 验证命令

```bash
npm run build       # 拼接 src/ → client.js，并校验分段 @needs
npm test            # build --check + 客户端冒烟（槽位/i18n）+ Host 回归（围栏/原子写/回收站/搜索）
node --check index.js
```

`npm test` 的输出里，Host 回归会打印 `63 passed, 0 failed`，客户端冒烟会打印 `i18n keys = 151 used = 148` 与 `i18n OK; unused keys = none`。

## 18. 0.6.0：四条结构性欠账的落地（2026-12-10）

### 18.1 拆文件与构建层

`client.js` 从 5159 行拆成 `src/` 29 段，`scripts/build.mjs` 按 `src/manifest.json` 拼回单文件。构建层不是打包器：没有 import/export，段与段仍在同一个 factory 作用域里，产物就是 DSH 唯一加载的那个文件。

它换来的是**可校验的依赖声明**：每段头部的 `// @needs` 列出它从前序段读到的 `const/let/class` 绑定，构建时逐段核对——

- 段里读了某个绑定却没写进 @needs → 失败；
- @needs 写了但段里没读 → 失败；
- 读到的绑定其实还没被任何前序段声明（真正的 TDZ 崩溃） → 失败。

函数声明不计入：同一 factory 作用域内它们被提升，位置无关（原代码本来就依赖这一点，例如 `scopeFields` 调用后面才声明的 `resolveSessionId`）。判断「是否在 factory 顶层」用缩进：4 空格且非注释才算，函数体内的引用不算——那里读后声明的 const 不会崩，因为函数体在全量求值之后才跑。

拆分本身是机械的：切分完成后立即重建，产物与拆分前**逐行比对 0 差异**，证明没有搬运损耗。

| 分段 | 行数（拆分时） |
| --- | --- |
| 01-i18n | 346 |
| 21-editorpane | 830 |
| 28-css | 476 |
| 20-treeview | 373 |
| 10-workspaces | 285 |
| 27-popups | 273 |
| 25-status / 23-minimap | 259 / 253 |
| 其余 21 段 | 5–224 |

### 18.2 编辑器渲染（C8/C9/C10）

| 项 | 之前 | 现在 |
| --- | --- | --- |
| 行数组 / 行首偏移 / 最长行 / plain 判定 | 每次渲染重算 | 一次 `useMemo`（依赖 text） |
| 命中高亮 | 每渲染一行 `matches.filter` 全量 → O(行×命中) | 先按行分桶一次，再按行取桶 |
| 行元素 | 每键全量重建 | 按行文本缓存元素数组（上限 3 万） |
| caret 行列 | `text.slice(0,at).split('\n')`，每次 keyup/click/select | 字符码扫描、无分配，文本不变时从上次偏移续扫 |
| minimap | 每键重排最多 8000 行 | 280 ms 停顿后一次 |
| 命中计算 | 每键全量扫描（即使 find 关闭） | `useMemo`，query 为空直接跳过 |

行缓存的关键副作用：改一行时其余行返回**同一批元素引用**，React 对这些子树直接 bail out，不再重建 1.5 万个 token span。

未做（明确记录）：虚拟滚动。20000 行仍会创建 20000 个行容器，只是不再每键重建。真正的上限要等虚拟化。

### 18.3 会话搬迁

| 项 | 之前 | 现在 |
| --- | --- | --- |
| 触发 | 400 ms 轮询 | MutationObserver（childList，120 ms 防抖）+ 1 s 兜底 |
| DSH 重挂后 | 旧节点留在面板里，`slot.contains(node)` 仍为真 → 不 detach 也不 attach，面板里是陈旧副本 | 检测到 `querySelector(selector) !== entry.node` 即判定重挂，丢弃旧节点并接收新节点 |
| 副作用控制 | — | observer 只看 childList；sweep 幂等，搬完即无变更，不会自激 |

### 18.4 删除可撤销

| 项 | 之前 | 现在 |
| --- | --- | --- |
| 端点 | `POST /remove`（rmdir/unlink） | 下线；`/trash` `/restore` `/purge` |
| 实现 | 直接删 | 移到 `<root>/.dsh-ide-trash/<id>/payload`，同卷 rename，保留字节与 inode；`meta.json` 记原路径 |
| 撤销 | 无 | 状态栏 30 秒撤销按钮 → `/restore`（原位置已占用则 409） |
| 边界 | 只能删空目录 | 文件与目录都可以；回收站保留最近 200 项 |
| id 校验 | — | 正则白名单 `^\d{8}-\d{6}-[a-z0-9]{4}$`，穿越型 id 直接 400 |
| 可见性 | — | `.dsh-ide-trash` 从不进树、不进搜索（`hidden=1` 也不列） |

顺带修正：`hidden=1` 以前会连 `node_modules`/`.git` 一起列出来，现在「跳过目录」与「隐藏文件」分开——前者永远跳过，后者按开关走。

### 18.5 仍然开放

1. **`21-editorpane.js` 仍是 830 行单函数**（`EditorPane`）。继续拆需要先把它内部的 minimap/find/status 子逻辑提成独立组件，属于行为重构，不适合和本轮的性能改动混在一起。
2. **没有虚拟滚动**：2 万行文件的首次渲染仍要建 2 万个行容器；每键重建的问题已解决，首屏成本没有。
3. **仍是隐式共享作用域**：分段 + `@needs` 校验只保证声明顺序，不是真正的模块隔离；要真隔离得引入 ESM 打包器，`client.js` 仍可以是产物。
4. **右侧会话仍是搬 DOM**：重挂识别让它不再留陈旧副本，但「把节点搬到另一个容器」这个手段本身没变。

## 19. 文档预览（0.7.0）

中栏此前只认三样东西：文本/代码、Markdown、图片；其余一律落到「二进制文件不可见」。PDF 与 Word 现在各有自己的通路。

### 19.1 两条通路

| | PDF | Word（`.docx`） |
| --- | --- | --- |
| 解析位置 | 不解析 | 宿主 `GET /docx` |
| 传输 | `/raw` + `application/pdf` | JSON 块模型 |
| 渲染 | `<iframe>` + 浏览器自带阅读器 | 客户端 `DocxView` |
| 上限 | 24MB | 文件 32MB / XML 24MB / 4000 块 / 2MB 文本 |
| 外部改动 | 版本号进 URL 并作为 key | 重新请求 `/docx` |

PDF 之所以能「零解析」：MIME 表里早就有 `.pdf`，`/raw` 已按类型直出，缺的只是客户端一个分支。

### 19.2 docx 读取

- ZIP：手写中央目录遍历，只接受 stored(0) / deflate(8)；`inflateRawSync` 带 `maxOutputLength`，先按目录里声明的解压后大小拦一道，再按实际输出拦一道。
- XML：不用 DOM，也不引第三方解析器——一个「标签 / 文本」token 流加显式状态机（段落、run、段落属性、表格行/单元格栈、容器栈）。
- 样式映射：`Title`/`Subtitle`/`Heading1-9` → 标题级别；`w:jc` → 对齐；`w:numPr` 与 `List Bullet`/`List Number` 样式 → 列表（序号在客户端按连续块计数，`numbering.xml` 不参与）；`w:b/i/u/strike/vertAlign` → run 样式；`w:gridSpan` → 列合并。
- 图片只计数（`w:drawing`/`w:pict`/`w:object`），不导出媒体：那需要把 `word/media/*` 也搬出来，属于下一轮。

### 19.3 顺带修掉的两处

1. **非文本标签会渲染一个空白编辑器**：正文分支的条件是 `kind !== 'image'`，`binary` 标签既画提示又画编辑区。现在统一用 `isTextTab(tab)`（`text`/`markdown`），编辑/预览切换、查找、保存、`Ctrl+F` 也都挂在同一个判断上。
2. **状态栏对非文本标签显示「共 0 行 / 0 字符」**：改为「文件名 · 类型 · 大小」。

## 20. 表格预览（0.8.0）

### 20.1 分工

| | .xlsx | .csv/.tsv |
| --- | --- | --- |
| 解析位置 | 宿主 `GET /sheet` | 渲染进程 |
| 传输 | 网格模型 JSON | 原文本（已加载的标签内容） |
| 标签类型 | `sheet`（只读） | `text` + 表格预览模式 |
| 编辑 | 不支持 | 编辑模式就是源码，保存走原通路 |

### 20.2 xlsx 读取

包层与 `.docx` 共用：中央目录遍历 + `inflateRawSync(maxOutputLength)`。之上再加三件事：

1. **定位**：`workbook.xml` 给出表名与 `r:id`，`_rels/workbook.xml.rels` 把 `r:id` 换成 `worksheets/sheetN.xml`。相对路径补 `xl/` 前缀，绝对路径去掉前导斜杠。
2. **样式**：`styles.xml` 里 `fonts`（粗/斜）、`fills`（`fgColor rgb` 实心色）、`cellXfs`（`numFmtId`/`fontId`/`fillId`/`alignment`）与自定义 `numFmt`。取色只认字面 RGB，主题色与索引色需要 `theme1.xml`，本轮不做。
3. **值**：按 `t` 分派——`s` 查共享字符串，`inlineStr` 读 `<is><t>`，`str` 直接取，`b` 转 TRUE/FALSE，`e` 标错误；默认按数字处理，用样式判断日期/百分比/千分位后格式化成字符串。**格式在宿主完成**，渲染层只画文本。

单元格在 XML 里是稀疏的（只有写过的才出现），所以先按 `r="C7"` 定位到 (row, col)，行结束再压实成数组；合并区域把跨度写进锚点、其余位置标记为「被覆盖」，渲染时跳过——否则一行会少空位、整张表错位。

### 20.3 渲染

`SpreadsheetGrid` 一个组件同时服务 xlsx 与 CSV：表头用 `position:sticky` 分别钉住顶部与左侧，行按固定 24px 高度做窗口化（滚到哪渲染到哪，上下补占位行）。列宽由前 400 行内容估算（ASCII 7px / 中日韩 12px，夹在 56–380px）。

### 20.4 当时的取舍

1. **不计算公式**：没有公式引擎，有缓存值用缓存值，没有就显示 `=公式`。做计算需要一套表达式解析 + 依赖图，与「预览」的定位不符。
2. **不做冻结窗格**：`pane` 节点不解析，滚动时列头行号是钉住的，工作表的自定义冻结区域不还原。
3. **图表/条件格式/数据透视不还原**：这些是绘图部件（`drawing*.xml`、`chart*.xml`）与规则，不在本轮范围。

## 21. 窄窗口布局与「从会话打开文件」（0.9.x）

### 21.1 压缩布局

分栏的像素宽度一直是用户拖出来的（`ui.left` / `ui.right`，持久化在 localStorage）。窗口变窄时这组宽度不会自动收缩，中栏被挤到几百像素——截图里的「中栏 400px、右栏 875px」就是这么来的。

- 判定不是断点，而是不变量：`left + right > width × 2/3` 时进入压缩模式（`wantsCompact`）。这样 1600px 窗口里把右栏拖宽同样会触发。
- 宽度来源是分栏容器自身的 `ResizeObserver`，不是 `window.innerWidth`——IDE 面板可能被别的布局挤压。
- 压缩模式的宽度不是固定比例（试过 1:1:1、2:4:4、1:5:4，1300px 下文件树只有 133px，文件名全被截断），而是 `compactWidths()`：文件树 `clamp(16%, 200, 260)`、会话取剩余 42%（夹在 300–45%）、编辑器吃剩下的。
- 拖分隔条接管：压缩模式下先把她面上的宽度写回状态再开始拖，之后按手动值；窗口尺寸变化超过 24px 才交回自动。

### 21.2 从会话打开文件

三种入口，路径来源各不相同：

| 入口 | 路径来源 |
| --- | --- |
| 交付文件卡片（`data-presented-file`） | 卡片按钮的 `title`（已按 cwd 解析） |
| 「已编辑 N 个文件」卡片（`data-changed-files`） | 行按钮 `aria-describedby` → 同行隐藏 span 的文本 |
| diff 面板（`data-review-tool="open-file"`） | 选择器按钮的 `data-review-file`，相对路径按**会话 cwd** 补全 |

- 前两者在右栏容器上做捕获阶段拦截（`preventDefault` + `stopPropagation`），否则应用会打开自己的预览/diff。
- diff 面板在三栏之外，只能挂 `document`，并且只在 IDE 模式开启时注册。
- 面板的文件名按钮（`data-review-file`）**不拦截普通点击**——那是切换文件的下拉；改成 `Ctrl/Cmd + 点击` 才开进编辑器。
- 相对路径按会话 cwd 解析，不按 IDE 当前目录：两者可以不同（用户可以手动切工作区）。cwd 按 sessionId 缓存。

## 22. 编辑区虚拟滚动（0.11.0）

### 22.1 为什么难

编辑器的编辑态是「透明 textarea 叠在高亮层上」：textarea 负责光标、选区、滚动与输入，高亮层负责显示颜色。两层必须逐像素对齐——所以高亮层一直是每行一个 div，天然与 textarea 的行高对齐。

两万行的文件因此要建两万个高亮行 + 两万个行号节点，首屏成本全在这一步。虚拟化的风险就在对位上：任何 1px 的偏差都会让文字与光标错开。

### 22.2 做法

- textarea 不动，仍然是唯一的滚动者，scrollHeight 由它决定。
- 高亮层与行号槽各有一个高度等于全文的容器（`height = lineCount × 20`），可见行用 `position: absolute` 放在 `top = index × 20`。
- 窗口由 `lineWindowFor(scrollTop, viewport, lineCount)` 计算，上下各留 14 行余量；`useLineWindow()` 监听 textarea 的 scroll 与 ResizeObserver，用 rAF 合并成每帧一次 setState。
- 横向：画布的 `min-width` 取全文最长行的字符数（`buildDocument` 现在测全部行，原来只量前 4000 行），否则横向滚动时高亮会提前截断。

### 22.3 对位验证

并排放两个同样的编辑框：一个逐行完整渲染（对照组），一个用真实的 `lineWindowFor()` 虚拟化。滚到同一位置后，逐行比较「相对各自层顶」的坐标差：

```
window 47…98 / 3000 — 51 rows mounted
scrollHeight ref=60016 virt=60016 · canvas 60000px
max |Δtop| text 0.000px · |Δleft| 0.000px · |Δheight| 0.000px
max |Δtop| gutter 0.000px
sweep 0:0.000  1234:0.000  7777:0.000  59990:0.000
```

四个位置（含行中间的 1234 与接近末尾的 59990）偏差都是 0.000px——不是「看起来对」，是量出来的。

### 22.4 仍然没做的

1. 预览模式（眼睛按钮）仍是静态渲染最多 4000 行，它的滚动容器与编辑态不同，没跟着虚拟化。
2. plain 模式（>2MB 或 >2 万行）直出全文，不虚拟化也不切分——那段路径本来就没有逐行节点。
3. 没有做「按需切分」：`buildDocument` 仍然把整份文本 split 成行数组（280KB 约 0.6ms，且有按文件缓存），真正的瓶颈已经从切分转到渲染，而渲染已经被这一轮压掉了。

## 23. 0.16.3：第三方审查修复（2026-12-12）

对 0.16.2 产物做了一次完整审查（Host 1686 行 + Client 31 段约 6.2k 行，静态通读 + 假 Cordis 上下文实测），修掉 4 个会咬人的缺陷与一批边界问题。缺陷本身、根因与复现方式见 `docs/CHANGELOG.md` 的 0.16.3 段。

### 23.1 四条主要的

| 缺陷 | 根因 | 修复锚点 |
| --- | --- | --- |
| `rename` 静默覆盖同名文件（无回收站副本） | `fs.rename` 在 POSIX/Windows 上都是替换语义，代码没有存在性检查 | `index.js` rename 分支：`stat(next)` → 409 |
| plainMode 文件切到预览是空白 | 预览只读 `doc.rows`，而 plainMode 刻意不切行 | `21-editorpane` 新增 `previewRows` 派生 |
| 切工作区时第二次「取消」被忽略，标签照旧被清空 | `reopenAround` 不检查 `closeIde()` 的返回值，且 dirty 被问两遍 | `closeIde(skipConfirm)` 返回布尔 |
| 会话解析失败 → 把 `process.cwd()` 当工作区 → 后续请求全 403 | 客户端从不读 `/session` 的 `resolved` | `08-open` 只用 `resolved:true` 的 cwd |

### 23.2 测试策略的调整

新增的 10 条 Host 用例先对着**未修复**的 `index.js` 跑过一遍：8 条红（含 `EPERM … rename 'C:\…'` 这条带绝对路径的旧错误），改完全绿。这条流程值得固定下来——审查结论落成测试之前，没人知道测试是否真的在测那个 bug。

### 23.3 仍然开放

1. 编辑器预览↔编辑切换的滚动恢复（换容器导致，需重做恢复策略）。
2. 打字时 `buildDocument` 仍整份重切（结构代价，等虚拟滚动回来一起处理）。
3. `.xlsx` 白色实心填充在暗色主题下仍按「无填充」处理（视觉取舍）。

## 24. 0.16.4：IDE 语言跟着 `<html lang>` 的快照变英文（2026-12-12）

现象：应用界面是中文，IDE 那层却是英文（顶栏 `Open folder` / `Open workspace` / `Reload`、欢迎页 `Shortcuts`、状态栏 `No file open`）。只有整页刷新之后出现；会话内 HMR 重载 bundle 时反而是中文。因为「刷新一次就变」看起来像设置问题，容易先怀疑 locale 配置，实际配置一直是对的。

### 24.1 根因链

1. `src/01-i18n.js` 原本是 `const LANG = (() => { … document.documentElement.lang … })()`：**模块求值那一刻**取一次，之后不再变。
2. 本包在 `package.json` 里声明 `"dsh.client": { "immediately": true }`。`dsh-client-modules` 的 `bootInjections()` 把启动拆成内联注册队列 → application 批次预载 → **阻塞 bootstrap 批次** → graph 全局，`immediately` 的包进 blocking bootstrap，也就是跑在 Vite shell 之前。
3. `dsh-web-frontend/dist/index.html` 里写死 `<html lang="en">`；把它改成 `zh-CN` 的是 `dsh-client-locale` apply 里的 `syncDocumentLanguage(snapshot)`——那是 application 批次的插件，在 bootstrap 之后才 apply。
4. 于是 `client.js` 求值时读到的永远是静态的 `"en"` → `STARTS_WITH('en')` → `STARTS_WITH` 成立 → 整张表选 `en`。HMR 重载为什么是中文：那时页面早已跑起来，`<html lang>` 已经是 `zh-CN`。

也就是说：不是「语言读错了」，是**在 locale 还没落地时读了一个还没被写的全局**。

### 24.2 修复锚点

`activeLang()` 取代常量，解析顺序：`ctx.get('locale').getSnapshot().active` → `<html lang>` → `navigator.language` → `zh`，结果缓存 500ms（一次渲染要走几十个 key，不必每次都问服务）。`t()` 每次调用都问 `activeLang()`，所以切语言后下一次渲染就换，不再需要 reload。

考虑过但没选的两条：

- 去掉 `immediately`：头部的 IDE 按钮会晚到 application 批次，入口出现时间变差，而且这是拿「加载时序」去绕「读早了」，下一个 immediate 包还会踩同一个坑。
- 在 `apply()` 里 `locale.subscribe` 后重算：顺序问题解决了，但只解决一次——`apply` 仍然可能早于 locale 落地，还得再加一个轮询兜底。惰性解析没有这个第二段。

### 24.3 测试

`scripts/smoke.cjs` 把 `activeLang()` 连同缓存从**产物**里切出来，用 `new Function` 注入假 world（假 `ctx.get('locale')` + 假 `document`）跑 4 条：

| 输入 | 期望 | 说明 |
| --- | --- | --- |
| locale `zh` + `<html lang>` `en` | `zh` | 这次的回归点，旧代码在这里返回 `en` |
| locale `en` + `<html lang>` `zh-CN` | `en` | 反向也要跟 |
| 无 locale + `<html lang>` `en` | `en` | 服务没挂上时文档说了算 |
| 无 locale + `<html lang>` `zh-CN` | `zh` | 中文文档 |

用例从产物切函数而不是从 `src` 切，是为了让「构建有没有把这个改动带进 client.js」也一起被测到。同一段里词条表尾的锚点跟着从 `const LANG` 改成 `let langCache`，否则 zh/en 对齐检查会找不到表尾整段跳过。

### 24.4 仍然开放的

1. 已经渲染出来的文本不会在切语言瞬间重排：`t()` 是被动解析，靠组件下一次渲染生效。要即时全量刷新得订阅 `locale` 并 bump 一个 store，属于可选增强。
2. 语言只有 `zh` / `en` 两张表，`ja` / `es` / `fr` / `de` / `ru` / `pt` 一律落回 `zh`。这是既有取舍（表是按界面文案手写的），没有跟着这次改。

## 25. 0.17.0：把宿主的终端搬进编辑器下面（2026-12-12）

需求很具体：编辑器区域要有一个终端，宽度跟编辑器一致，不像宿主那样独占右栏。结论是**借用**而不是重建 —— 宿主早就有一个能用的终端，只是被 IDE 的全屏 overlay 盖住了。

### 25.1 为什么是搬 DOM

宿主侧事实（读的是安装目录里的源码，不是猜的）：

1. `sidebar.right.pane.tab` 这个 slot 的 occupant 里有 `@deepseek-ai/dsh-client-ui-sidebar-terminal`，`active: true` —— 终端 UI 一直在挂着，它的快捷键 `terminal.new`（Ctrl+`）在 desktop 上有 priority，**在 IDE 里按也真的会开出来**，只是开在看不见的右栏。
2. 终端屏幕节点带 `data-sidebar-terminal`，外面那层 tab body 带 `data-sidebar-right-tab` —— 后者才是要搬的单位：xterm 的 `ResizeObserver` 观察的是 body 内部的盒子。
3. `TerminalBody` 的 `measure()` 第一行是 `if (!visible || !writable || clientWidth === 0) return`，而 `visible` 来自 `tab-info.ts` 的 `active && (float || (expanded && …))`。所以搬完之后宿主必须仍认为这一列是 `expanded`，否则不 fit、不聚焦。
4. 保活是 `retainTabs(openTabs.filter(kind==='terminal'))` 驱动的：终端属于某个 Sidebar tab，tab 关掉它才会被回收。自己接 `webTerminals` 造一个「无 tab 的终端」，下一次 sync 就会被收走。

第 3 条本来是最强的反对理由，直到注意到：**右栏展开在 overlay 后面，用户看不见**。于是「先展开、再搬走」成立，`visible` 恒为真，fit 与聚焦都正常。这是整个方案能成立的关键一步。

### 25.2 与 15-relayout 的差别

chat 的 reparent 只有一个方向：宿主重渲染 → 旧节点丢弃。终端多一种情况：**用户/智能体换了个终端 tab**，此时旧 body 是活的，应该搬回原位而不是丢掉。判据是占位符还在不在活文档里：

- 占位符 `parentNode` 仍在文档中 → 这是「换 tab」→ `detach()` 搬回；
- 占位符已经脱离（宿主把整个 tab body 重建了）→ 这是「同一个 tab 的新节点」→ `forget()` 丢弃旧的，下一轮 attach 新的。

搞混的后果不对称：误 detach 会把一个死屏幕放回右栏，误 forget 会丢掉一个活终端的 DOM（React 之后可能对着脱离的节点做 insertBefore）。

第三件事是**跟随**：宿主的 `sidebarRight.active()` 才是「现在哪个终端算数」的答案，抽屉的「新建」、宿主的 Ctrl+`、智能体自己开的终端都会改它。每轮 sweep 先读一次，和记录不一致就把 tabId 换掉；换的过程中旧 body 按上面那条判据搬回或丢弃。没有这一步，抽屉会永远停在第一次打开时那个终端上。

### 25.6 0.17.1：为什么第一次点开是「没找到」

现场：`terminal-missing` 日志里 `wanted=tab3`，而页面上没有任何 `[data-sidebar-terminal]`。也就是说宿主的布局里有这个终端 tab（`active()` 都把它报成当前 tab 了），但**没有它的 DOM**。

查 dockkit 的 tab cell（壳里的 `LJ`）：

```js
const visible = active && (host==='float' || pane.activeTabId === tab.id) && (host==='float' || layout.expanded)
const [everShown, setEverShown] = useState(visible)
if (visible && !everShown) setEverShown(true)
```

body 是挂在 `everShown` 之后的 —— **一个从没被 reveal 过的 tab 不会渲染 body**，光把列展开也不会有。而 `focus()` 只改 `activeTabId`，`toggleExpanded()` 只改 `expanded`；如果这个 tab 是在别的会话/别的时刻开出来的、随后列又被折叠，两个条件虽然能被我们补齐，`everShown` 却在那个 tab `active` 为假的那些帧里一直没被点亮……

真正可靠的动作是「再开一次」：`openTabIn` 走宿主的 placeTab，它**在同一步里展开列并 reveal tab**，`everShown` 一定被点亮。所以 sweep 现在分两段：第一段 2.5s 等记录过的 tab，等不到就自己开一个新的（只开一次，避免刷 tab），再等 2.5s；仍失败才落 `missing`，并连同现场一起写日志。

另外把「记录过的 id」那条放宽了：id 的来源只有终端服务与「已经含终端的 body」，所以它一定是终端 tab，body 里的段落还在加载（`LazyTerminalBody` 的 chunk）时**先把 body 搬走**才是对的 —— chunk 到货后会渲染在抽屉里。要求 body 里必须有终端的那条，只保留给无记录时的兜底查找，那才是会把文件/指南 tab 停错地方的风险点。

### 25.3 键盘要让路

IDE 的全局快捷键是 capture 阶段的 `window` 监听的。终端一拿到焦点，Ctrl+P / Ctrl+E / Ctrl+F 就会被 IDE 吞掉 —— 这三个在 bash/pwsh 的 readline 里分别是历史、行尾、前移。所以加 `isTerminalTarget(target)`，命中 `[data-dide-term]` 或 `[data-sidebar-terminal]` 就直接放行，只保留 Ctrl+J 这一个抽屉开合。

### 25.4 测试

`scripts/smoke.cjs` 把 `terminalBody()` 从产物里切出来，喂四种假文档：

| 场景 | 期望 |
| --- | --- |
| 记录过的 tab id，且 body 里真有终端 | 搬它 |
| 记录过的 id 指向一个不含终端的 body | 不搬，退回「页面上任意终端」 |
| 没有记录的 id | 退回「页面上任意终端」 |
| 页面上没有终端 | `null`（抽屉显示降级提示） |

第二条是真正的护栏：少了那个 `querySelector('[data-sidebar-terminal]')` 判断，用户切到 Files/Guide tab 时，那个 tab body 会被停到编辑器下面。

### 25.5 仍然开放的

1. 抽屉只显示**一个**终端（当前 tab）。多 tab 的切换条没做 —— 宿主的多终端靠右栏自己的 tab 条，而它在 overlay 后面。
2. 拖拽调整高度时每次都触发 xterm 的 ResizeObserver → 一次会话里会有很多次 `resize` 上报；没做节流，量级上可接受但不算优雅。
3. 右侧栏如果被用户折叠且宿主不重建 tab body，抽屉要自己 `toggleExpanded()` 展开 —— 这是对宿主布局状态的一次副作用，用户关掉 IDE 后右栏会是展开的。

### 25.7 0.17.1：能看见却打不了字，以及「别动我的右栏」

**打不了字**是三个独立缺陷叠在一起，靠同一个现象出现：

1. **焦点**。xterm 的键盘入口是它自己塞进去的 `.xterm-helper-textarea`。搬 DOM 之前宿主在 tab 变可见时会 `focus()` 它（`useEffect([visible, state.writable])`），搬完这些都不再发生。⇒ 接管成功后显式 focus 一次，并且只在「用户刚打开抽屉/点新建」的那次接管里做（`focusPending`），否则每次 sweep 都会跟编辑器抢焦点。抽屉本体再挂一层 pointerdown 兜底。
2. **只读**。`TerminalView.write()` 的第一行就是 `if (!state.writable) return` —— 不是「没反应」，是**被静默丢弃**。智能体开的终端默认由智能体持有控制权，人类侧是只读。宿主的 UI 为此提供「接管」按钮，对应的实现就是 `model.connect()`。控制器按 `(sessionId, key)` 缓存视图，而 key 就是 tab id，所以在抽屉里 `webTerminals.view(sessionId, tabId, …)` 拿到的**是同一个 model**（`contentId` 只在创建时读，这次是缓存命中），调 `connect()` 即可，不需要第二个 pty、也不会产生第二个 mount。
3. **尺寸**。xterm 只从自己的 ResizeObserver 里 fit，而 `measure()` 在 `visible` 为假时提前 return。所以「把 body 搬进抽屉」不保证 fit 会跑：宿主那边的 `tab.visible` 可能还是假。⇒ 搬完后给抽屉高度做一次 1px 的来回抖动，逼观察器再跑一次；宽度对不对由 `xterm=` 那行探针确认。

**右栏状态**是借用方案必然的副作用：要 `expanded`（fit 与 pointer 事件的前提）、要 reveal 那个 tab（dockkit 的 `everShown` 才会点亮）。这两步改的是宿主的布局，而用户离开 IDE 时看到的是「右栏自己展开了」。⇒ 打开抽屉前快照 `{expanded, activeTabId}`，关闭时按「先 detach、再 restore」的顺序还原。顺序不能反：先折叠会让宿主卸载 tab body，那时搬回去就没有家可回了。`attempt` 变化（新建/重试）不算关闭，快照保留。

探针是这次唯一新增的可观测性：`terminal-attach` 每次接管写一行 `body= WxH xterm= WxH textarea= yes/no inert= status= writable= phase=`。有这行，「xterm 没盒子」「盒子里没焦点」「终端是只读」「宿主那边还认为它不可见（inert）」四种情况不必再猜。

### 25.8 0.17.2：搬错节点 —— 标题 chip 与 tab body 同属性

0.17.1 的探针一行就结案：

```
body=1055x189 xterm=none textarea=no inert=false status=no writable=true phase=connected
```

`writable=true phase=connected` 说明终端活着、model 也接上了；`xterm=none textarea=no` 说明搬进抽屉的那个节点里根本没有终端。两者同时成立只能是「搬错了节点」。

查 `SidebarRight.tsx` 的 `TabSlot`：同一个 `data-sidebar-right-tab` 属性被写了两遍——

```tsx
seat === 'sidebar.right.pane.tab.title'
  ? <span data-sidebar-right-tab={tab.id} …>{content}</span>     // 标题 chip
  : <div  data-sidebar-right-tab={tab.id} …>{content}</div>      // body
```

chip 在 tab 条里，文档序在前；`document.querySelector('[data-sidebar-right-tab="tab3"]')` 命中的就是它。0.17.1 为了让「懒加载 chunk 还没到」的情况先搬后等，把「body 里必须已经含终端」这道检查去掉了 —— 于是 chip 通过检查，被停进抽屉，看起来就是 `>` 加一行 `powershell`。

修法是两道：选择器收严成 `div[data-sidebar-right-tab]`（chip 是 span），并且恢复「必须已含 `[data-sidebar-terminal]`」；`adopt()` 里再复查一次，防止两者之间又有重建。

同一条日志还解释了那个白色浮动窗口：列折叠时 `openTabIn` 的 placement 会把新 tab 放进浮动面板，而浮动层（`--dsh-dockkit-float-layer` 默认 60）与 `.dide-root` 同层，DOM 靠后就能盖住 IDE。0.17.1 的「等不到就再开一个」于是每次都可能再弹一个窗。现在改成先 `dock(paneId)` 收编浮动面板，只有在列确实展开时才允许再开一次。

教训：这类「借宿主 DOM」的代码，选择器必须绑到**结构**（元素类型 + 内容），不能只绑一个共享属性；而探针那一行必须把「有 model」和「有 DOM」分开报 —— 只报「连上了」会把搬错节点误判成连接问题。

### 25.9 0.17.3：退出 IDE 要还原宿主右栏

副作用清单很短：为了让 tab 渲染，我们改了两样宿主状态——`expanded` 和它所在 pane 的 `activeTabId`。这两样必须在离开 IDE 时还回去，而且**还的时机**比还什么更麻烦。

原来的还原挂在两处副作用清理里，都不可靠：

- 抽屉关闭时（`open` 变 false）会跑，但**退出 IDE 时 `open` 还是 true**，那条 `if (!termStore.open) restoreSidebar()` 直接跳过；
- 「卸载时还原」的 effect 会跑，但和 detach 的先后只靠声明顺序保证，而先折叠会让宿主卸载 tab body —— React 随后会去删一个已经不在其父节点里的子元素（`NotFoundError`），整个右栏可能整棵树崩掉。

改成由 `closeIde()` 驱动：`leaveTerminalArea()` 先同步 detach（归还 body），再 `restoreSidebar()`（收起列、回到原 tab），最后才 `uiStore.set({open:false})` 撤 overlay。卸载路径保留同样的顺序做兜底，两条路径都还原一次也无害（`sidebarRestore` 用过即置 null）。

`terminal-restore` 探针写 `was=<expanded>/<tabId> did=…`，用来回答「到底还原了什么」——这种跨系统的状态还原，没有一行现场记录就只能靠肉眼比对布局。

### 25.10 0.17.4：快照本身可能是污染过的

0.17.3 的还原逻辑是对的，但没有效果，日志一行就看得出来：

```
terminal-restore  was=true/tab13  did=none
```

`was=` 是打开抽屉那一刻的宿主状态。它已经是「展开 + 停在终端 tab」——早期没还原的版本留下的，而宿主把布局持久化了。于是「还原到快照」忠实地还原了污染：什么都不做，看起来就像没修。

结论：**对可持久化的宿主状态，"还原快照" 只在快照干净时成立**。这里真正想要的不变量不是「回到之前」，而是「不留下终端面板」。所以规则改成两条并加了一条顺序：

1. 先把 tab 回填到快照那个（如果它还活着且不是当前 tab）；
2. 再看此刻列里露出的是什么：只要露出的是终端，就收起；此前我们展开的（`was=false`）也收起；
3. 回填成了 Files/Guide 时列保持展开不动 —— 这种情况下用户看不出差别，也就不该动他。

顺序不能倒：先收起会让「回填 tab」失去意义（收起的列没有可见 tab），而先回填正好能让「终端不在前台」这一条件成立，从而避免多余的折叠。

`did` 现在输出步骤列表（`refocus+collapsed-terminal` 等）。这类跨系统还原没有现场记录就只能靠肉眼比对布局，日志字段必须能直接回答「改了哪一步、为什么」。

### 25.11 0.17.5：抽屉里的终端是 5.1，不是 7

宿主选 shell 的顺序是显式的：

```ts
let path = this.shellPath                                   // ① tab 参数里给的
if (path === undefined) {
  const shells = await remote.shells(sessionId)
  path = shells.find(s => s.path === preferredShell())?.path ?? shells[0]?.path
}
```

`shells[0]` 是「环境默认外壳」排在第一位的那个 —— Windows 上就是 `powershell.exe`（5.1）。`pwsh` 在 `shellCandidates` 默认列表里（`['zsh','bash','fish','pwsh','powershell','cmd']`），所以它出现在菜单里，但**新终端不会自动用它**。

抽屉的需求很具体：它自己开的终端要是 7，且**不能**改浏览器级的 `dsh.terminal.shell`（那是正常模式 guide 里 shell 菜单的选择，改了就是跨模式影响，和 0.17.x 这条主线的"互不影响"冲突）。所以走的是 ①：`launchShells` 拿一次菜单，挑 `pwsh`，然后 `openTabIn(sessionId,'terminal',{ params: { shellPath } })`。

两个细节值得记下来：

1. **不能取第一项**。宿主把默认 shell 排在最前面，取 `shells[0]` 正是 5.1 的来源；`pickDrawerShell()` 按 `path` 的 basename 找 `pwsh`，与位置、大小写、`.exe` 无关（`shell cases` 五条钉住这点）。
2. **升级只做一次**。栏里可能已经躺着一个 5.1 的 tab（之前的会话留下的）。`state.info.shell` 能读出它的外壳，判断为 `powershell` 就按 pwsh 开一个新的并让抽屉跟过去；`drawerShellUpgraded` 保证不刷 tab。旧 tab 不动 —— 它可能是用户正常模式里在用的那个。

### 25.12 0.17.6：为了读一个字段，把整列打掉了

0.17.5 想让「已经开着的 5.1 终端」升级成 pwsh，判断依据是 `state.info.shell`，于是对任意 tab 调了：

```js
webTerminals.view(sessionId, tabId, '')     // 想拿 model.state.info.shell
```

`view()` 的语义是「拿这个 tab 的 model，没有就创建」——而创建需要 `contentId`，我传的是空串。于是宿主侧凭空多了一个 `contentId === ''` 的终端登记，随后这个 session 的右栏 surface 消失：seat 里 `surface === undefined` 就 `return null`，`[data-sidebar-right-panel]` 从 DOM 里整个没了。census 里 `sessions=1 panels=0 bodies=0` 就是这个状态。

同一轮还有第二个错误：把 `launchShells` 放在打开终端之前 await，等于让「打开」等一次宿主往返 —— 那个窗口期里列可能还没有 surface。

教训两条：

1. **只读的意图不能用会写入的 API**。`view()` 名字像查询，实际是「get-or-create」；查一个 tab 的外壳，只能走不创建的路径（这里是标题 chip：`info.title` 对用户终端就是 `shell.name`）。
2. **失败路径不能有副作用**。「等不到 body 就再开一个」在没有 panel 的页面上会连开四个终端；补一道 `hostPanelMounted()` 判断，没有面板就只报现场。

`terminal-missing` 的三个前缀现在能区分三种失败：`no-panel`（列没渲染）、`no-body`（列在但没 body，通常要 dock 浮窗）、`open-failed`（连 open 都被拒）。

### 25.13 0.17.7：卡在 loading 的终端，与最后一处 get-or-create

现象：抽屉里显示「正在读取终端环境…」，一直不动。探针一行说明它和上一个故障不是同一件事：

```
body=1055x191 xterm=none textarea=no status=yes writable=false phase=loading
```

`status=yes` 是 `TerminalBody` 的状态行（`idle | loading` 都渲染成「正在读取终端环境…」），`xterm=none` 说明屏幕还没建。`phase=loading` 属于 `mount()` 里的那一段：

```ts
this.patch({ phase: 'loading' })
const [environment, available] = await Promise.all([this.remote.environment(...), ...])
```

也就是说宿主的终端 RPC 没回来。这属于 **Host 进程内**的状态，浏览器重载清不掉 —— 只能重启 DSH。上一版 0.17.5 那个「用空 contentId 创建 view」的幽灵登记，是把它推进这个状态的嫌疑。

代码侧这一轮只做减法：

1. **删掉自动升级（5.1 → pwsh）**。它靠「再开一个终端」实现，一旦新终端半创建，用户看到的就是冻结画面。换 shell 改成显式动作（`新建`）。
2. **删掉 `terminalModelState()` 和探针里的 model 读取** —— 工程里最后一处 `webTerminals.view()`。`view()` 是 get-or-create，只要还有一处传错 key 的地方，就可能再种一个幽灵。删完之后，代码里没有任何创建 view 的调用，探针纯 DMA 只读。
3. `新建` 允许 `await launchShells`：手势可以等一次往返，抽屉的自动打开路径不能等（0.17.5 的教训）。

教训：**探针只能读 DOM**。为了在日志里多打一个 `writable`，去调一个 get-or-create 的 API，等于用一个副作用换一个观测值 —— 而这个副作用能打断用户正在用的东西。

## 26. 0.18.0：终端改为系统窗口，放弃借用宿主

### 26.1 为什么停手

0.17.0 到 0.17.8 是同一个思路的九次尝试：把宿主右栏那个终端 tab 的 DOM 搬进 IDE。每次都修好了当时的症状，下一次又冒出新的：

| 版本 | 症状 | 真因 |
| --- | --- | --- |
| 0.17.0 | 只在会话内 HMR 时中文、整页刷新变英文 | （同批的 i18n bug，见 §24） |
| 0.17.1 | 「没找到宿主的右侧终端」 | `everShown`：从没可见过的 tab 不挂 body |
| 0.17.2 | 抽屉里是标题文字、旁边多出一个白色浮动窗 | `data-sidebar-right-tab` 同时挂在标题 chip 与 body 上；列折叠时 `openTabIn` 会浮窗 |
| 0.17.3 | 退出 IDE 后右栏仍展开 | 还原挂在「抽屉关闭」上，退出 IDE 时 `open` 还是 true |
| 0.17.4 | 还原了但没用 | 快照本身是污染状态（`was=true/tab13`） |
| 0.17.5 | 整列消失（`panels=0`） | 用空 contentId 调 `view()`，凭空创建 view |
| 0.17.6 | 同上 | 同一处调用的另一条路径 |
| 0.17.7 | 卡在「正在读取终端环境…」 | `mount()` 卡在 `remote.environment`，或 view 已被 abort |
| 0.17.8 | 布局被压扁 | 让出右列后宿主的呈现逻辑与 overlay 打架 |

九次里有七次是「宿主内部状态机」而不是我们的逻辑错误。**结论：这个 borrow 方式没有稳定的契约**——它依赖 dock 的 `everShown`、`tab.visible`、`inert`、浮窗摆放、controller 的 view 生命周期，全部是内部实现。

### 26.2 换成什么

`终端` 按钮 / `Ctrl+J` → `POST /dsh-ide/fs/terminal { cwd }` → 宿主 `openSystemTerminal()`：

```js
wt.exe -d <dir>                                   // 有 Windows Terminal
cmd /c start "" pwsh|powershell -NoExit -Command "Set-Location -LiteralPath '<dir>'"
cmd /k cd /d <dir>                                // 兜底
```

- 只 `spawn` 一次然后 `unref()`，没有 pty、没有 screen emulation、没有子进程生命周期要管。
- 安全边界沿用原有那套：`POST` only、`fenced()` 同源、`resolveScope()` 定根、`canonicalTarget()` + `within()` 限界。测试只跑守卫（GET→405、工作区外→403），因为一条通过的请求会真的在测试机上弹一个窗口。

### 26.3 代价与边界

终端是独立窗口，不再嵌在编辑器下面。想「嵌进去」只有一条正路：自己实现 pty（ConPTY/`node-pty`）+ 终端渲染（xterm），并把 Host 侧的会话、尺寸、重连都做一遍。那是独立项目的体量，不该长在这个插件里 —— 这也是这次停手的判断依据：**能借就借，借不到就换形态，不要靠猜宿主内部状态去拼**。

## 27. 0.19.0：自己的 pty + vendored xterm，终端回到编辑器下面

### 27.1 三个部件，一个都不借

| 部件 | 来源 | 为什么 |
| --- | --- | --- |
| pty | `ctx.get("subprocess").spawnTerminal(spec)` | DSH 已经有 node-pty 封装（`dsh-subprocess-local`），连 ConPTY 的 .node 预编译都在。用它比自己 require node-pty 更对：环境清洗、`graceMs`、整会话退出都按同一套规则走 |
| 传输 | 4 个 POST + 1 条 SSE | 插件只拿到 HTTP 路由，没有 WebSocket。SSE 单向推字节正好够用；base64 保证二进制安全 |
| 渲染 | vendored xterm 5.5 + addon-fit | 应用把 xterm 打进自己的 chunk，没有可复用的静态模块表项；`vendor/xterm/` 一份 UMD（MIT）最省事，Host 从 `/dsh-ide/assets/*` 直接回文件 |

### 27.2 三个容易踩的点

1. **订阅前要有 backlog。** `pty-open` 返回后客户端才连 SSE，中间这段输出（shell banner、第一个提示符）必须留住，否则抽屉打开是空屏。实现上 `output.on('data')` 直接进 `entry.backlog`，流一建立先重放再等新数据。
2. **`FitAddon` 是行列的唯一来源。** 客户端不自己算格子：`fit.fit()` 之后读 `term.cols/rows` 开局，之后 `term.onResize` 把新格子上报给 `pty-resize`。抽屉拖动时不重开 pty，只发 resize。
3. **输入要合并。** 一个按键走一次 POST，按住方向键会把 Host 打满；16ms 一次 flush 之后，每帧最多一个请求。

### 27.3 关抽屉 = 杀 shell

`pty-close` 走 `handle.terminate()`，这是有意的：抽屉关掉后没人能再看到那个 shell，留着只是占一个进程。代价是历史不保留；要保留得另做「后台保活 + 重连回放」，不在这一版范围内。

### 27.4 测试

Host 侧新增 6 条，用假的 `spawnTerminal` 把整条链路跑通：分配（`cwd` 来自 scope、`cols/rows` 生效、`argv` 里是 pwsh）→ backlog 重放成 base64 事件 → 输入落到 `write` → 改尺寸落到 `resize` → 关闭落 `terminate` → 关闭后再用是 404。**不在测试机上起真实 shell**，所以 CI 里也能跑。

前端侧 `term wiring = 5`：五个 op 名字必须和 Host 对得上（`pty-open` / `pty-input` / `pty-resize` / `pty-close` / `pty-stream`）。名字对不上时抽屉只会静默空屏，这条静态检查比肉眼快。

### 27.5 0.19.1：配色跟主题走，以及「新建」不杀旧终端

**配色。** 0.19.0 里 xterm 的主题是写死的深色十六色，和界面（跟着 `--dsw-alias-*` 走的浅/深两套）对不上。改法是读**渲染表面**上的 token，而不是再维护一份调色板：

```js
background = token('--dsw-alias-bg-base') || token('--dide-surface') || styles.backgroundColor
foreground = token('--dsw-alias-label-primary') || token('--dide-label') || styles.color
```

宿主自己的终端也只这么做（`terminal-theme.ts` 的 `update(background, foreground)`），ANSI 十六色交回 xterm 默认值 —— 多维护一份色板等于多一处会漂移的状态。主题切换由 2.5s 轮询兜住（应用本身也是轮询 `readTheme`，没有主题变更事件）。

**多终端。** 关键约束是「xterm 一旦 `open()` 就拥有那个宿主节点」，所以每个会话一个专用 div，非活动的 `display:none`：

- 「新建」= 追加会话，旧会话的 pty 与 xterm 原样保留；
- 切 chip = 把目标 `display:''`、其余 `display:none`，然后 refit（隐藏时 `fit.fit()` 会抛，因为盒子没有尺寸）；
- chip 上的 `×` = 只结束那一个（`pty-close` + dispose + 移除节点）；
- 「隐藏」= 整个抽屉 `display:none`，组件不卸载，pty 全部保活；
- 退出 IDE = 组件卸载 → cleanup 里统一 dispose。

顺带一个顺序问题：第一个终端不能在组件挂载时就 spawn —— 那时抽屉是隐藏的（`display:none`），盒子尺寸为 0，xterm 的字符测量会失败。改成「xterm 资产加载完成 + 抽屉第一次打开」才创建。

### 27.6 0.19.2：SSE 换成轮询，颜色交给浏览器解析

**黑屏。** `pty-open` 是普通 POST，它的返回能到抽屉（否则 chip 不会出现），但 SSE 那条流一个字节都没到。这不能再用「代码写错了」解释：`res.write('data: …')` 的语法没问题，问题在于**一条永不结束的响应**要穿过中间层（网关、压缩、超时）才能到浏览器，而这是整条链路里最脆的一环。

换成 `pty-read?id&offset`：普通请求、立刻返回、有明确的 JSON 形状（`{ data, offset, closed }`）。宿主按字节维护一个窗口（`chunks[] + base + offset`），客户端 60ms 拉一次。代价是往返频率，收益是**整条链路上没有任何特殊语义**。这类「看不见的对端」问题上，先去掉不确定的机制，再谈优化。

**颜色。** `getPropertyValue('--token')` 返回的是**声明值**，不是计算值：如果 token 写的是 `var(--other)` 或 `color-mix(...)`，拿到的就是那串文本。xterm 的解析器只认 `#rgb` / `rgb()` / 具名色，其它一律忽略 —— 于是背景回退成它自己的黑。正确做法是让浏览器算：插入一个探针元素，把 token 写成它的 `background` / `color`，读 `getComputedStyle` 的 `backgroundColor` / `color`，再删掉探针。这就是浏览器里唯一可靠的「解析一个 token 的颜色」的办法。

**诊断。** 抬头加了一个纯 DOM 的读数（不走 React，避免 16 次/秒的重渲染）：`12.3K 96x32`。`0K` 与「有数字但黑屏」把「数据没来」和「渲染/焦点坏了」分开 —— 这次两个原因同时存在，没有这个读数就只能靠猜。

### 27.7 0.19.3：按上游的已知缺陷修渲染

读数 `0.1K 81x10` 把范围缩小了：ConPTY 的初始化序列加上 `PS ...>` 提示符正好约 100 字节，所以数据到了、pty 活着、格子也算对了 —— 唯独画不出来。

xterm.js 有一条对口的已知缺陷（[#494](https://github.com/xtermjs/xterm.js/issues/494)）：**对一个没在显示的终端做 resize，会把 CharMeasure 污染成 0，viewport 进入无效状态**，之后再显示也恢复不了。而本插件的默认形态正好踩它：抽屉可以隐藏，非活动终端也是 `display:none`，隐藏时的 ResizeObserver 回调会拿着 0 尺寸去 `fit()`。

三处收口：

1. `measure()` 先看 `offsetWidth/offsetHeight`，为 0 直接返回 —— **隐藏时不 fit**；
2. `spawn()` 在抽屉尚未布局时用 rAF 等待，保证 `term.open()` 进的是有尺寸的盒子（同一条污染路径的入口）；
3. 显示时 `refit()` = rAF → `fit()` → `term.refresh(0, rows-1)`，上游建议的「改尺寸后重画」。

顺带把抽屉写死的 `#0f1115` 去掉，改成 `transparent`：终端的背景已经由主题（应用 token）给出，外层再压一层颜色只会掩盖它 —— 这也是「颜色跟界面统一」上一版没做到的原因之一。

参考：每个会话独立的 DOM 元素 + 集中的主题/输入/尺寸协议（[awslabs/cli-agent-orchestrator](https://github.com/awslabs/cli-agent-orchestrator/blob/main/web/src/components/terminal/xtermSession.ts)），以及 xterm + node-pty 的标准接法（[xterm.js](https://github.com/xtermjs/xterm.js)、[实现笔记](https://munderdiffl.in/blog/building-a-terminal-ui-xterm-node-pty/)）。整体形状没问题，栽在「隐藏时 fit」这一条上。

### 27.8 0.19.4：那层黄色不是我们的前景色

现象是「终端读起来发暗、带黄」。先分清来源：我们只设了 `background` / `foreground` / `cursor` / `brightBlack`，其余的 ANSI 十六色在 0.19.2 之后仍是 **xterm 的默认值**；而 Windows PowerShell 的 FileSystem provider 给目录用的就是 ANSI `yellow`（琥珀色）。也就是说，黄色来自**输出内容**，不是主题。

处理方式是明确接管整套色板，而不是继续只覆盖几个键：

- `yellow` → `#d9dde6`（中性浅灰），`brightYellow` → `#eef1f6`。任何「要黄色」的输出读起来就是普通文字 —— 这是用户要的「不要黄色」最直接的做法，也不用去改 PowerShell 的 provider 配色。
- 其余颜色给一套明亮饱和的值（红 `#ff7b72`、绿 `#7ee787`、蓝 `#82aaff`、青 `#79e0ea`、品红 `#d2a8ff`），保证在深色背景上对比够。
- `cursor` 从「跟随前景色」改成应用 brand 色：块状光标本身就是一块底色，和文字同色时几乎看不出来。
- `minimumContrastRatio: 4.5`：xterm 会把低于该比值的颜色自动提亮到可读。这比维护「深色/浅色两套板」省事，也更贴近「清晰明亮」这个诉求本来的意思。

### 27.9 0.20.0：终端样式表独立成节，以及「文本在、规则不在」这类事故

0.19.5 修完编辑器空白之后，终端反而起不来了：抽屉只剩一行没样式的文字，读数永远停在 `正在启动终端…`。三个现象串起来看是一条链，而起点是一个**追加锚点**。

**故障链**

1. 0.19.5 把 14 条 `.dide-term*` 规则追加到 `28-css.js` 末尾，锚点是一段 `.dide-banner-btn{ … }` 的**中途**。于是排版成：

   ```css
   .dide-banner-btn{padding:2px 8px;…;background:transparent;

   /* ---- terminal drawer ---- */
   .dide-term{flex:none;…}
   .dide-term-grip{…}
   …
     color:inherit;font-family:inherit;font-size:11.5px;cursor:pointer}
   ```

2. 按 CSS 语法（css-syntax「consume a declaration」），声明列表里遇到 `{` 属于非法声明，解析器会**把后续的组件值一路吃到一个顶层 `;` 或块结束的 `}`**。这段文本里所有顶层 `;` 都在大括号内部，直到原规则尾巴的 `color:inherit;` 才出现第一个 —— 所以**整块终端规则被当成一条非法声明丢弃**，`.dide-banner-btn` 也在那里闭合。
3. 结果：`.dide-term` 的 `display:flex` 没了 → `body`（空内容）高度为 0；`spawn()` 里「等盒子有尺寸再 `term.open()`」（27.7 为绕开 xterm#494 加的）因此永远等下去 → `sessions` 是空的 → `note()` 落到 `t('term.starting')`。

**为什么自检没抓住**：当时的核对是「类集合差集」——对产物做 `.dide-term` 文本检索，21 处选择器全在。文本在，规则不在。**对 CSS 做存在性检索，等于没检。**

**这次的收口**

| 层面 | 做法 |
| --- | --- |
| 结构 | 样式表按**所有关系**切分：编辑器的 `CSS` 留在 28，终端的 `TERM_CSS` 独立成 `27a-term-css`。`28-css.js` 回到 0.16.3 基线逐字节相同，两张表由两次 `injectXxxCss` 分别安装、分别持有 disposer |
| 语义 | 抽屉的尺寸来源只有一处：`.dide-term` 的**行内** height（来自 store）+ 父级 flex 列。`body` 的 `flex:1` 与 `min-height:0` 由终端自己的表保证，`min-height:96px` 保证盒子存在。任何一条编辑器的布局规则都影响不到它 |
| 降级 | 每个 `var(--dide-*)` 带字面兜底：`--dide-*` 是编辑器表定义的，若那张表被还原/改名，终端仍按深色正确排版，而不是全部退回浏览器默认 |
| 自愈 | 尺寸门限**有界**（60 帧 ≈ 1s）；仍无尺寸则 `term.noBox` → 抽屉用文字说明「容器没有高度，点新建重试」；`ResizeObserver` 观察到尺寸出现时自动重来 |
| 检测 | `scripts/smoke.cjs` 的 `css structure` 用例改成**语法级**：注释与字符串不透明、括号配平、**声明列表内再出现 `{` 即失败**（正是本次形态），并断言两张表互不越界、编辑器 9 个关键类仍在。负向验证过一次：故意插一条嵌套规则，用例报 `a block opens inside the declaration list of …` 并退出 1 |

顺带记下两条与本次无关、但同一类问题的结论：

- 往模板字符串里塞 CSS 时，**注释里也不要写反引号** —— 它会提前结束模板，报的是 `SyntaxError: Unexpected identifier`，与样式无关却同样难认。
- 「等一个盒子有尺寸」这类门限，**永远要配一个上限和一句人话**。没有上限的等待会把上游的布局故障伪装成「正在加载」。
