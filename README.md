# DSH plugins by ccyCoder01

Do not install this repository root directly; each of the subdirectories is a separate DeepSeek Harness (DSH) bundle.

面向 DeepSeek Harness Desktop 的四个插件。每个子目录都是一个独立的 DSH bundle（带 `cordis.patch.yml`、Host 入口和可选 Client 插件）；已发布的前三个可从 npm 安装。

| npm 包 | 目录 | 用途 |
|---|---|---|
| `@zhaofushuang/dsh-prompt-enhancer` | [`prompt-enhancer/`](prompt-enhancer/) | 在输入框里增强 coding 提示词；使用当前会话模型做一次辅助调用。 |
| `@zhaofushuang/dsh-session-delete` | [`session-delete/`](session-delete/) | 在会话「更多」菜单中永久删除会话及其有记录的后代，并清理派生数据。 |
| `@zhaofushuang/dsh-composer-predictions` | [`composer-predictions/`](composer-predictions/) | Assistant 完成回复后，在空输入框中灰显预测下一条用户消息；`Tab` 接受为可编辑草稿。 |
| `@zhaofushuang/dsh-message-edit`（尚未发布 npm） | [`message-edit/`](message-edit/) | 在已发送的纯文本用户消息下「编辑消息」：从该消息之前重开并自动重发编辑稿，归档原会话。 |

## 兼容性

当前针对 **DeepSeek Harness Desktop 0.4.0-rc.1** 验证；四个包的 `engines.dsh` 都是 `^0.4.0-rc.1`。四个 Host 插件都会注入 `webServer`，以满足 Connection RPC 通道要求。DSH 再次升级后如果版本要求不匹配，请按运行版本更新 `engines.dsh`。

## 安装（npm，推荐）

在 DSH Desktop 中打开「插件」→「添加插件」→「安装第三方插件」，按需输入下面的包名，每个包单独安装并启用：

- `@zhaofushuang/dsh-prompt-enhancer`
- `@zhaofushuang/dsh-session-delete`
- `@zhaofushuang/dsh-composer-predictions`

`@zhaofushuang/dsh-message-edit` 尚未发布到 npm，请先按「从源码安装」加载这个新插件。

以后有新版本时，打开「插件」页会检查已安装的 registry bundle；出现蓝色更新提示后，在插件详情里点 **Update to x.y.z** 即可，不需要再 `git pull` 或重装。如果之前已经从本地目录安装过 `@local/...` 旧包，请先在「插件」页移除旧 bundle，再安装 npm 包，避免两者并存。

## 从源码安装（开发）

1. Clone 这个仓库：

   ```bash
   git clone https://github.com/ccyCoder01/dsh-plugins.git
   ```

2. 打开 DSH Desktop 的「插件」页 → 「添加插件」→ 「安装第三方插件」。
3. 分别选择下面四个目录的绝对路径（每个都是独立 bundle），安装后启用：
   - `dsh-plugins/prompt-enhancer`
   - `dsh-plugins/session-delete`
   - `dsh-plugins/composer-predictions`
   - `dsh-plugins/message-edit`
4. 刷新页面或按 DSH 提示重新加载。四个插件各自带有 README，包含具体行为和验证记录。

> 这个 GitHub 仓库是 monorepo（四个 bundle 在同一仓库），仓库根目录没有 `cordis.patch.yml`，不能把 repo URL 当成单个 DSH bundle 安装。请 clone 后按上面的四个本地目录分别安装。

## 各插件说明

### Prompt Enhancer

输入框右侧的「增强提示词」按钮，会用当前会话模型把草稿改写成更清晰的 coding 提示词。上下文主要包括当前草稿、当前会话可见对话、工作区路径、Git 分支和未提交文件名；不会读取仓库文件正文和附件正文。详见 [`prompt-enhancer/README.md`](prompt-enhancer/README.md)。

### Session Delete

会话行「更多」菜单 →「删除会话」：确认后递归删除有 `parentSession` 关系的后代会话，清理会话日志、投影缓存、workspace / 归档 / 置顶关系和搜索索引（若已启用），并删除安全可删的 DSH 管理 worktree。永久删除，无撤销。不可删时菜单项禁用。详见 [`session-delete/README.md`](session-delete/README.md)。

### Composer Predictions

Assistant 正常完成一轮回复后，如果输入框为空，会显示一条最多 100 字、灰显的下一步用户消息。按 `Tab` 转为可编辑草稿，不会自动发送。输入时建议只临时隐藏，清空输入框后恢复；发送消息后丢弃。可在「设置 → 通用设置 → 交互与快捷键 → 显示输入预测」关闭，默认开启。详见 [`composer-predictions/README.md`](composer-predictions/README.md)。

### Message Edit

在已发送的纯文本用户消息操作区提供「编辑消息」。确认后从该消息所在 Turn 之前的已完成历史 fork 一个 `origin: rewind` 的新会话，自动发送编辑后的文本并重新生成，归档原会话；第一轮消息则新建同工作区会话。Assistant/系统/工具消息、带附件消息和运行中的会话不提供编辑。详见 [`message-edit/README.md`](message-edit/README.md)。

## 数据与费用

- 四个插件都使用你当前 DSH 的模型 provider 配置；不会附带任何 API key 或账号凭据。
- Prompt Enhancer 和 Composer Predictions 会额外调用一次当前会话模型，正常消耗 provider token。
- Session Delete 只在本机执行；删除的会话日志不可恢复，使用前请自行确认。
- Composer Predictions 的开关存在浏览器本地 `localStorage`，不会跨设备同步。

## 开发

没有构建步骤：插件文件是纯 ESM JavaScript。安装后修改 Client 文件刷新页面生效；Host 侧改动需要在插件页重新启用 bundle / 重新加载。

## License

MIT — 见 [`LICENSE`](LICENSE)。

## 发布（维护者）

前三个包已发布到 npm；message-edit 已配置好发布元数据，尚未发布。四个包都配置了 `publishConfig.access = "public"`、`license`、`repository` 和各自的 `LICENSE` 副本。发版前先更新目标包的 `version`，然后确认 npm 已登录：

```bash
npm login
npm pack --dry-run        # 在每个插件目录内先检查发布内容
cd prompt-enhancer && npm publish
cd ../session-delete && npm publish
cd ../composer-predictions && npm publish
cd ../message-edit && npm publish
```
