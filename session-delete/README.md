# 删除会话（DSH Desktop 本地插件）

会话行「更多」菜单中的删除入口：一次删除一条会话及其 DSH 有记录的递归后代会话。确认后彻底删除，无回收站。

兼容：DeepSeek Harness Desktop 0.4.0-rc.1。

## 使用

1. 在会话行点击「…」。
2. 选择带红色垃圾桶图标的「删除会话」；不能删除时该项为禁用态，理由不显示。
   图标复用同菜单的 `contextMenu.icon` 注册：`workspace.delete` → `IconTrashOutlineRegular`（不是新建图形）。
3. 确认框显示会话标题、不可恢复警告，以及「将同时删除 N 个后代会话。」（N > 0 时）。
4. 确认后删除当前会话及其后代、清理派生数据；若删的是当前查看的会话，界面回到空白的「新会话」。
5. 其他会话里通过 `@` 引用过被删会话的位置，行内提及会显示「已删除」。

## 删除行为

- 资格检查在 Host 完成：被选会话或任一有记录后代有运行中的 Agent（`status === 'running'`）时不删。turn 已结束、队列里尚有消息不算运行中。
- 后代按 DSH 持久化的 `SessionHeader.parentSession` 递归：subagent、side、rewind 子会话都有这条链接。
- 逐条释放 live 会话（调用 `agentLoop.lifecycle(<id>)` 的 Cordis effect disposer，触发完整 teardown、`session/disposed` 和 `api-session/removed`）、删除会话 JSONL 目录、删除 `sessionProjectionCache` 对应记录。
- 从 `workspaceRegistry` 的 `archivedSessionIds`、`pinnedSessionIds` 以及各 workspace 的 `sessionIds` 中移除关系；不删除会话附件。
- 若配置中启用了 session-query SQLite，会调用一次 `sessionQuery.searchSessions` 触发 reconcile，删除 FTS/索引行；本机 profile 把搜索索引配成 `openAt: "never"`，该 RPC 会抛 `SESSION_QUERY_SEARCH_DISABLED`，代码记一条 warning 后跳过（不存在需要清理的索引）。
- 删除记录追加到 `~/.dsh/storages/session-delete/deleted-sessions.json`（`version: 1`，含被删 id 与标签）。Client 用它把仍存在于旧消息里的 `@` 会话引用渲染为「已删除」。
- 附件、普通工作区文件、普通 git 改动不动。

### DSH 管理的 worktree

当前 Desktop profile 没有启用 worktree bundle，因此本机端到端验证没有覆盖这条路径；代码在 `worktrees` 服务存在时生效：

- 只处理会话自己创建（`owned: true`）的 worktree。
- 若其它未被删除的会话仍引用该 worktree（同路径、或工作目录在其下）：
  - 那个会话仍在运行 → 阻断；
  - 否则只保留 worktree，会话照删。
- 准备删除的 worktree 用 `git status --porcelain=v1 -z --untracked-files=all --ignore-submodules=none` 检查未提交/未跟踪改动，用 `git rev-list --count HEAD --not --remotes` 检查未推送 commit；任一非零即阻断。
- 安全时执行非强制 `git worktree remove -- <path>`；分支与 commits 留在仓库里。

## 已知边界

- **普通 fork 没有持久化父链。** DSH 的 `SessionHeader` 文档写明「Ordinary forks omit `parentSession`」，`sessionController.fork` 也只有 `origin: 'side'` 才写 `parentSession`。因此本插件只能自动递归有 `parentSession` 关系的 subagent / side / rewind；普通「分叉会话」在 DSH 数据模型里是独立会话，无法可靠识别出它来自哪条会话，不会随源会话一起删。要覆盖它需要在 DSH 上游让普通 fork 留存来源关系。
- 「引用会话 · 标签」这行上下文摘要和正文的引用气泡（`@` 行内 mention）走不同数据来源：inline mention 的 `SessionReference` 渲染已被替换并可显示「已删除」；摘要行来自已经持久化的 `referenceLabels` 文本，本次未改动，仍显示原标签。
- 搜索索引在本机 profile 中禁用；启用时的清理路径只做了代码级接入，未在启用状态的 profile 中做端到端验证。
- 整个删除跨 JSONL、投影缓存、workspace registry 与内存 live 状态，没有跨存储事务；中途崩溃可能留下部分清理状态，未有恢复 UI。

## 开发与安装

- 包名：`@zhaofushuang/dsh-session-delete@0.1.1`。
- 目录：`session-delete/`；Host 在 `index.js`，Client 在 `client.js`，组合补丁在 `cordis.patch.yml`。
- 安装（已执行）：`plugin_manager install_bundle`，目标为这个目录的绝对路径。之后用
  `plugin_manager set_plugin target=include:session-delete enabled=true` 重新加载 Host 侧改动；Client 侧改动刷新页面即可。
- Host RPC channel：`/session-delete`，endpoint：`can-delete`、`delete`、`list-deleted`。

## 验证记录（2026-12-20）

- 创建带 side 后代的普通 fork 测试会话，菜单可开；确认框显示「将同时删除 1 个后代会话。」；确认后两代会话的 JSONL 目录、projection-cache 文件、workspace 关系、归档/置顶引用均被清掉，侧栏不刷新页面即消失；当前查看的会话被删后回到新的空白会话。
- 运行中的会话（`提示词增强功能设计讨论`）菜单里的「删除会话」是原生 `disabled`，不会打开确认框。
- 在另一个测试会话里用 canonical `@[label](dsh-session:...)` 引用测试目标，目标删除后行内引用渲染为「已删除」（`data-session-deleted="true"`）。
- 一次用测试 session 的 RPC 直接删除后，列表曾残留旧行直到刷新；后续按 UI 路径重复多次均立刻消失，未再复现。
- 「搜索索引」「worktree」在本机 profile 中均未启用；见上面已知边界。
- 菜单图标复验：正常态与其它条目同为 14×14、图标左边缘 24px、gap 6px、文字左边缘 44px；`danger` 使图标与文字同为 error 色（`rgb(242, 90, 90)`）。禁用态沿用原生 `disabled` 行的 `opacity: .4`，与同菜单禁用项一致。关闭菜单后重新打开、再切换普通/运行中会话打开，均无异常；点删除仍打开原确认框，取消后可正常关闭菜单。
