# 编辑已发送消息 · Edit Sent Message

DSH Desktop 插件 `@zhaofushuang/dsh-message-edit@0.1.1`，兼容 DeepSeek Harness Desktop 0.4.0-rc.1。

在已发送的**纯文本用户消息**操作区增加「编辑消息」按钮。确认后，从该消息所在回合之前的已完成历史重开一个新会话，自动发送编辑后的文本并重新生成回答；原会话会被归档，原始记录仍可从归档中恢复。

## 行为

- 只有已经落盘、属于普通主会话、且内容全部为文本的用户消息才会出现「编辑消息」。
- 带图片、文件、附件或非文本内容的消息不显示入口；assistant、system、developer、工具消息和运行中的 steering 消息不可编辑。
- 当该会话正在生成回复时，按钮禁用；Host 也会拒绝编辑请求。
- 点击按钮后，这条用户消息原位切换为内联编辑框（无居中弹窗、遮罩或额外说明文案，只保留输入框与「取消 / 发送」）；点击「发送」或 `⌘/Ctrl+Enter` 会：
  1. 以这条用户消息的 Turns 之前已完成的历史为切点创建一个新会话（`origin: 'rewind'`，`parentSession` 为原会话）。
  2. 清掉子会话继承的待处理输入队列，复制原会话标题与工作区。
  3. 将编辑后的文本作为新的用户消息自动发送并重新生成。
  4. 归档原会话（`stopActivity: true`）；原会话及其后的对话仍可从归档中恢复。
  5. 客户端等待子会话出现在列表后打开它。
- 若这是第一轮消息（之前没有可继承的 completed Turn），则新建一个同工作区的会话，自动发送编辑后的文本，再归档原会话。
- 只修改会话上下文；工作区文件、终端、后台任务和其他外部副作用**不会回滚**。
- 点击「取消」或 `Esc` 退出内联编辑，不创建会话、不改动数据。

## 实现

- `index.js`（Host，Connection RPC `/message-edit`）：
  - `inspect({ sessionId, messageId })`：从 `sessionQuery.observeSession()` 的持久事件中找到纯文本用户消息并判断是否可编辑；返回原文和是否第一轮。
  - `edit({ sessionId, messageId, text })`：
    - 重新校验消息、来源（拒绝 subagent / side）、纯文本和运行状态。
    - 使用 `sessionController.forkSession(sessionId, plan)`，`cut: { kind: 'message-before', messageId }`、`origin: 'rewind'`、`parentSession`；`beforePresetMount` 中清空继承的 inbox，避免旧输入再次执行。
    - 第一轮或 fork 无法取得已完成前缀时，使用 `sessionController.create()` 在来源会话的工作区/目录内新建会话。
    - 通过 `sessionController.rename()` 复制原会话标题，通过 `sessionController.prompt()` 自动发送编辑后的文本。
    - 用 `workspaceRegistry.archiveSession(sessionId, { stopActivity: true })` 归档原会话。
    - 每个来源会话同时最多一个编辑请求，避免重复归档/重开。
- `client.js`：
  - 在 `conversation.chat.user-actions` 注册 `message-edit` 操作（该槽位提供 `{ messageId }`，和内置复制/分支操作并列）。
  - 每个操作通过 `inspect` 判断是否显示；用 `useSessions` 订阅 `origin` 与 `running`。
  - 编辑时仍在 `conversation.chat.user-actions` 槽位内渲染原地 `textarea`；通过 `:has()` 临时隐藏该条消息的原文气泡和复制操作，取消后恢复。`shell.overlay` 只用于注入样式，不再渲染弹窗或遮罩。
  - 成功后等待 `ctx.sessions.list` 出现子会话，再 `ctx.uiWorkspace.openSession(childId)` 打开；若源会话归档失败会尝试从客户端再归档一次。

## 与已有插件的关系

- 入口必须用 `conversation.chat.user-actions`；现有 `prompt-enhancer` 的 `conversation.input.right` 和 `composer-predictions` 的 `conversation.input.overlay` 都只作用于输入框草稿，不能用于编辑历史消息。
- `prompt-enhancer` 展示了同类的「Client slot + Host RPC + React 局部状态」写法，但其 `facade.setDraft()` 只适合预填当前草稿，并不是历史编辑。
- `composer-predictions` 的 `sessions.list` 订阅与内存状态管理可参考，但它的 Ghost Text overlay 与此无关。
- 设计参考 DSH 0.3.0-alpha.1 被移除的实验插件 `@deepseek-ai/dsh-client-ui-rewind`：同样在用户消息下注册动作，从消息所在 Turn 之前的已完成前缀 fork。该包已被移除且依赖旧 DSH，本项目按当前 0.4 API 重写，不依赖或安装旧包。

## 验证（2026-12-29，DSH 0.4.0-rc.1）

- 插件 Host 为 active；`conversation.chat.user-actions` 槽位注册了 `message-edit`，`shell.overlay` 只注入样式，不再渲染编辑弹窗或遮罩。
- 两轮纯文本测试会话：`inspect` 对第一条返回 `eligible: true, firstTurn: true`，对第二条返回 `eligible: true, firstTurn: false`。
- 编辑第二条消息后，Host 返回 `mode: 'rewind'`、`sourceArchived: true`；新会话 `origin: 'rewind'`、`parentSession` 指向来源会话，只继承第一轮历史；新用户消息为编辑后的文本，且自动生成了对应回答。
- 第一轮消息的编辑返回 `mode: 'new-session'`、`sourceArchived: true`；新建同工作区会话，自动发送编辑文本并生成回答。原会话归档。
- 真实 DSH Web UI 中，用户消息操作栏出现「编辑消息」；点击后原文消息气泡在原位被替换为内联输入框，仅显示「取消 / 发送」按钮，无弹窗或遮罩；「取消」和 `Esc` 可恢复原文。将第二条消息改为「请只回复：原地编辑成功。」并点击「发送」后，页面自动切到新会话，只保留第一轮并显示编辑后的用户消息和生成回复；UI 产生的会话日志验证了 `origin: 'rewind'`、`parentSession` 和消息内容。移除说明文案后再次确认内联编辑器只显示输入框与「取消 / 发送」。
- 验证用测试会话（包括归档链和空白占位）已全部通过 session-delete 清理；临时认证/seed 代码已从插件移除。

## 已知边界

- 编辑不是原地改历史：它创建新会话并归档旧会话，原会话 ID 不会继续用作新对话 ID。
- 仅支持纯文本、已完成的普通用户消息。图片/文件、steering、排队消息、工具/系统/开发者消息和 assistant 消息不可编辑。
- 多轮会话中编辑较早消息会丢弃该消息所在 Turn 及其后的全部上下文（在新会话中）；原会话仍可在归档中查看。
- 只回退会话上下文，不回退文件、终端、后台任务或外部副作用。
- 文本里的引用/命令按普通文本重新发送，不保证重建原来的结构化 chip；没有针对这类消息的 UI 验收。
- 如果 fork 成功后自动发送失败，可能留下一个未使用的子会话；没有跨存储事务做清理。若归档失败，`sourceArchived` 为 false，客户端会重试一次归档，但新会话仍会打开。
