# dsh-ide

DeepSeek Harness 的 IDE 模式插件：把会话页切成**文件树 / 编辑器 / 会话**三栏，会话本身保持原生行为。

- 左栏：会话工作目录的文件树，懒加载，可搜索文件内容，进 IDE 时根目录与一级子目录默认展开
- 中栏：多标签编辑器，语法着色预览 + 纯文本编辑、minimap（视口高亮只在悬浮时出现）、文件内查找、图片查看、Markdown 渲染；没有打开文件时显示工作区引导页
- 右栏：原生会话（消息流与输入框整块搬入）
- 顶栏：当前工作目录可直接编辑，或用「打开文件夹」调用系统目录选择器——已有工作区就切换，没有就新建一个；「打开工作区」列出工作区并展开其会话，点会话一步直达
- 文件操作：新建文件/文件夹、重命名、删除；`Ctrl+P` 按文件名跳转；标签支持中键关闭、拖拽排序、关闭其他/全部
- 外部改动：打开中的文件被磁盘改动时自动重载（脏标签改为提示「磁盘已变」）
- 对话里的文件卡片右键可在 IDE 中打开
- 状态记忆：退出 IDE 或整页重载后再进来，工作区、标签、文件树展开层级、各文件滚动位置、会话滚动位置都会恢复

入口：会话头部 `IDE` 按钮、`Ctrl+Shift+I`，或右上角浮动胶囊。详见 [docs/DETAIL.md](docs/DETAIL.md)。

## 安装

以本地 bundle 形式装进当前 profile（Plugin Manager 的“添加本地目录”，或 `plugin_manager install_bundle` 指向本目录）。装好后插件页显示标题「IDE 模式 / IDE mode」，详情页读 `docs/DETAIL.md`。

## 结构

```
package.json        清单：bundle patch + client 入口 + locale/icon 导出
cordis.patch.yml    Loader 插入行（id: dsh-ide）
index.js            Host 半：/dsh-ide/fs 路由，11 个 op 的本地文件服务
client.js           Client 半：状态、三栏 UI、编辑器、搜索、Markdown、CSS、槽位注册
icon.svg            插件图标
locale/             展示元数据（zh / en）
docs/DETAIL.md      插件详情页文档
docs/CODE-ANALYSIS.md  代码分析报告（结构、缺陷、性能、规范对照）
docs/preview/       入口按钮视觉稿（开发期留档，不参与运行）
scripts/smoke.cjs   离线冒烟测试：加载 client.js 并跑 apply()
```

## 开发

没有构建步骤：`client.js` 就是浏览器拿到的文件，改完由 DSH 的 HMR 换新 rev；状态栏显示的 `rev` 是**本页实际加载**的版本，发现磁盘上有新构建时只提示、不自动刷新（避免冲掉未保存的标签），点顶栏「重载」生效。

```bash
npm test          # 离线跑 apply()，断言三个槽位都注册成功
node --check client.js
```

## 边界

- 只有只读的文件树：新建、重命名、删除未实现。
- 文本上限 8MB（只读打开），写入请求体上限 9MB；超限隐藏保存入口。
- 高亮是正则着色，不是语法分析；编辑态无补全、无 LSP。
- 右侧会话靠搬 DOM 实现，DSH 侧重挂时会自动重挂，属 v1 妥协。
- 路由的 `root` 参数由调用方给出，是防手滑的产品约束，不是安全边界。

## 许可

私有本地包（`"private": true`），未发布到 npm。
