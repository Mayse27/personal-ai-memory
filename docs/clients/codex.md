# Codex 连接模板

> 本机已按此形态接入并验证：独立 `codex` token 能连上正式库、读到共享记忆，且不会注入 DSH 专属的召回层。Codex 不会像 DSH 插件那样自动注入召回；由模型在需要时调用 `get_profile`、`search_memory`、`get_context_pack` 或 `propose_memory_update`。

1. 先按[主 README](../../README.md) 构建 Core、初始化库，并给 Codex 单独注册一个代理：

```powershell
& "$env:LOCALAPPDATA\PersonalAI\personalai-core.exe" add-agent "$env:LOCALAPPDATA\PersonalAI\vault" codex work,personal
```

2. 把输出的一次性 token 只填进本机的 Codex 配置（通常是 `%USERPROFILE%\.codex\config.toml`），不要提交到仓库：

```toml
[mcp_servers.personal-ai-memory]
command = "C:/Users/<you>/AppData/Local/PersonalAI/personalai-core.exe"
args = ["serve", "C:/Users/<you>/AppData/Local/PersonalAI/vault"]
env = { PAI_AGENT_TOKEN = "<codex-agent-token>" }
```

3. 重启 Codex。MCP 子命令是 `serve <vault>`，认证来自环境变量 `PAI_AGENT_TOKEN`。如果客户端不继承环境变量，就把 `env` 明确写进它的 MCP 配置。

只在 `config.toml` 里应看到占位符替换后的本机路径；不要把真实 token 写进任何公开文件。要暂停这个代理的访问，在 PowerShell 运行 `personalai-core.exe revoke-agent <vault> codex`，该代理的旧 token 立即失效，其他代理不受影响。要保留代理但更换泄露的 token，运行 `personalai-core.exe rotate-agent-token <vault> codex`，把只显示一次的新 token 更新到 `config.toml` 并重启 Codex；旧 token 随即失效，旧值不要留在其他配置或日志里。

**怎么用：**Codex 界面里看到的是 MCP 工具，不是独立面板；敲 `/mcp` 可看连接状态和工具清单。想看记忆就在对话里说「小本本里关于我的都有啥」，模型会调工具直接答你。明确说「记住……」时，模型用 `remember_memory` 按指令代写进正式库，标记 `owner_directed`，立刻可查；没有被明确要求时自主记的工作线索标为 `unverified`。要修改、删除或遗忘已有记忆，仍由模型提提案，回 DSH 小本本由主人确认。
