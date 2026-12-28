# Codex 连接模板（尚未实测）

> 这是按标准 stdio MCP 服务的配置格式准备的起点，当前预览尚未在 Codex 客户端里做端到端验证。Codex 不会像 DSH 插件那样自动注入召回；由模型在需要时调用 `get_profile`、`search_memory`、`get_context_pack` 或 `propose_memory_update`。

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

只在 `config.toml` 里应看到占位符替换后的本机路径；不要把真实 token 写进任何公开文件。若要撤销这个代理的访问，当前预览可删除库目录后用新库重建或仅在受控环境更换 token（尚无独立吊销命令）。
