# 输入框预测（Composer Predictions）

DSH Desktop 插件 `@zhaofushuang/dsh-composer-predictions@0.1.2`，兼容 DeepSeek Harness Desktop 0.4.0-rc.1。在 Assistant 正常完成一轮回复后，于空输入框内以灰显 Ghost Text 预测用户接下来可能发送的一条完整消息。

## 使用

- 设置路径：**设置 → 通用设置 → 交互与快捷键 → 显示输入预测**，默认开启。
- 建议出现后按 `Tab` 转为真正的可编辑草稿，光标在末尾；**不会自动发送或执行**。
- 继续输入、粘贴、添加附件或打开候选菜单时只临时隐藏本轮建议；在未发送的情况下重新清空输入框，原建议会恢复。发送消息后丢弃。`Esc` / 点击 / `Enter` 不专门用于接受。
- 同一会话切走再回来仍能看到该建议；刷新页面或重启应用后建议消失。
- 建议最多 100 个 Unicode 字符，超出或模型返回 `[[NO_PREDICTION]]` 时不显示；最多等待约 20 秒。
- 建议不写入会话记录，不进入上下文，不阻塞正常输入或发送。

## 实现结构

- `index.js`（Host）：
  - 监听 `session/event` 的 `turn/start` / `turn/end`，只把最近一次 `turn/end.reason.kind === 'completed'` 的会话标为可预测。
  - Connection RPC `/composer-predictions`：`predict({sessionId})`。
  - 校验：会话存在、Agent 非 running、最近为 completed、inbox 没有 queued 消息、最后一条可见对话为 assistant。
  - 上下文：`session.deriveMessages()` 里的可见对话文本（直接用户消息 + assistant 文本块），最多 24 条、约 6000 token 预算，不含工具原始结果 / system prompt。
  - 模型：使用 session 的 `modelSelection`（next → lastUsed）或 profile 默认；`ctx.llm.prepareCall` 一次请求，`maxTokens: 512`，20 秒超时，`finish.kind !== 'stop'` 或空结果均丢弃。
  - 该 RPC 不保存任何建议；状态完全在 Client 的内存中。
- `client.js`：
  - 订阅 `ctx.sessions.list` 的 `running` 变化：`false → true` 清掉该会话建议，`true → false` 且该会话是当前会话 / 有可见 composer 时请求预测；输入阶段进入 `sending` / `submitting` 时也会清掉建议。
  - 按会话保存 `{text, pending}` 状态，切换会话不删；状态只在当前页面内存中，刷新 / 重启自然清空。
  - 在 `conversation.input.overlay` 注册 Ghost Text；通过 `:has(.dsh-cp-ghost)` 隐藏默认 placeholder；用 14px / 24px 行高与 placeholder 同样的 `--dsw-alias-label-caption` 颜色和左侧 14px 起点。`ResizeObserver` 会为换行后的建议临时增加输入区域最小高度，消失时恢复。
  - `Tab` 用捕获阶段的 `keydown` 监听：仅当焦点在 `[data-composer-input]`、草稿为空、无附件、无 `@` / `/` 候选菜单时，`preventDefault()` 后调用 composer facade 的 `setDraft(text)`；不调用提交。
  - 在 `settings.general.group.interaction.item` 注册独立开关（原生 `role="switch"`）。设置存于浏览器 `localStorage` 的 `dsh.composer-predictions.enabled`（缺失 = 默认开启），关闭时立即中止所有 pending 并清空已显示建议。
- `cordis.patch.yml`：`insert` 入口 `composer-predictions`。

## 验证记录（2026-12-20）

- 真实对话：发送消息 → Assistant 完成 → 输入框内出现上一轮同样样式的灰显建议（如「测试结束，谢谢。」）；未改输入框 placeholder 样式或文字位置。
- `Tab`：建议消失，文本进入可编辑草稿；轮次计数不变，确认没有自动发送；修改后正常发送可形成下一轮。
- 输入与清空：建议出现后键入 `x`，Ghost 立即隐藏且建议文本仍保存在内存；清空草稿后原 Ghost 恢复。发送 `x` 后建议立即清空，不会在发送 / 新一轮中复用。
- 门控：`draft` 非空、有附件或候选菜单打开时只隐藏显示，不丢建议；Chat 设置关闭后，回复完成不出现建议；设置改回开启后恢复。
- 中断：发送需要流式生成的长回复后点击「停止生成」，`turn/end.reason.kind === 'aborted'`，不会调用预测；手动 RPC 也返回 null。
- 切换：建议可见时切到另一会话（无建议），切回仍可见同一建议；刷新页面后状态清空。
- 设置：设置 → 通用设置 → 交互与快捷键中有「显示输入预测」开关；默认 checked=true；关闭后 DOM `aria-checked=false` 且状态清除；重开恢复 true。
- 2026-12-26 rc.5 复验：`请只回复四个字：收到测试。` 完成后出现「请只回复三个字：测试完。」；键入 `x` 后 Ghost 隐藏但状态仍保存，清空草稿后同一 Ghost 恢复；再次输入 `x` 并发送，建议立即清空，随后新回复完成才生成新建议。

## 已知边界

- 上下文按需求限制为当前会话的可见对话文本，不主动读取工作区文件 / git / 其他会话 / 记忆 / 连接应用，也不把 system prompt 或工具原始输出传给预测。上下文有 24 条 / 约 6000 token 预算。
- 预测复用当前会话模型，会实际消耗 provider token；无法沿用 Codex 的“预测免费”规则。
- 不是每轮都有建议；模型可以返回 `[[NO_PREDICTION]]`，超时或网络失败时静默不显示。
- 设置是浏览器本地 `localStorage` 偏好，不通过 Host settings document 跨设备同步。
- 该功能靠 Client 观察 `running` 变化触发；应用启动前已经完成、之后未产生新状态变化的历史会话不会被回放触发（打开历史会话也不触发）；只有插件加载后发生的正常完成才可能预测。
- 建议只在当前页面内存中保持；刷新 / 重启就没了。接受后的草稿由 DSH 原本的草稿持久化机制接管。
