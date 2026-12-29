# Antigravity 连接模板

> 本机已按此形态接入并验证：独立 `antigravity` token 能连上正式库、读到共享记忆，且不会注入 DSH 专属的召回层。配置文件名和位置仍可能随 Antigravity 版本变化，以你安装的版本为准。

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

**怎么用：**界面里看到的是 MCP 工具，不是独立面板；在 MCP 设置页可看连接状态和工具清单。想看记忆就在对话里说「小本本里关于我的都有啥」，模型会调工具直接答你。要让 AI 记住，说「记住……」即可，提议进 DSH 小本本的「待你确认」后由主人点头生效。真实 token 不要提交。
