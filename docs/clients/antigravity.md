# Antigravity 连接模板（尚未实测）

> 当前预览尚未在 Antigravity 客户端里实测。以下是标准 `mcpServers` 形态的起点；配置文件名和位置可能随 Antigravity 版本变化，以你安装的版本为准。

1. 按[主 README](../../README.md) 构建 Core、初始化库，并注册 Antigravity 专用代理：

```powershell
& "$env:LOCALAPPDATA\PersonalAI\personalai-core.exe" add-agent "$env:LOCALAPPDATA\PersonalAI\vault" antigravity work,personal
```

2. 在 Antigravity 的 MCP 配置（常见位置是 `%USERPROFILE%\.gemini\antigravity\mcp_config.json`）里加入：

```json
{
  "mcpServers": {
    "personal-ai-memory": {
      "command": "C:/Users/<you>/AppData/Local/PersonalAI/personalai-core.exe",
      "args": ["serve", "C:/Users/<you>/AppData/Local/PersonalAI/vault"],
      "env": {
        "PAI_AGENT_TOKEN": "<antigravity-agent-token>"
      }
    }
  }
}
```

3. 重载或重启 Antigravity，在 MCP 工具列表里确认有 `get_profile`、`search_memory` 等工具。如果客户端不读取 `env`，请用其支持的本地环境变量方式只在该机器上注入 `PAI_AGENT_TOKEN`。

和 Codex / Claude Code 模板一样，这只是可用的连接起点，不是已经过实测的承诺；真实 token 不要提交。
