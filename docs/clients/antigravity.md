# Antigravity 连接模板

> 本机已按此形态接入并验证：独立 `antigravity` token 能连上正式库、读到共享记忆，且不会注入 DSH 专属的召回层。配置文件名和位置仍可能随 Antigravity 版本变化，以你安装的版本为准。

1. 按[主 README](../../README.md) 构建 Core、初始化库，并注册 Antigravity 专用代理：

```powershell
& "$env:LOCALAPPDATA\PersonalAI\personalai-core.exe" add-agent "$env:LOCALAPPDATA\PersonalAI\vault" antigravity work,personal
```

2. 在 Antigravity 当前版本的全局 MCP 配置加入。本机安装与安装器使用 `%USERPROFILE%\.gemini\config\mcp_config.json`；部分旧版或旧教程写 `%USERPROFILE%\.gemini\antigravity\mcp_config.json`。先看客户端设置里实际打开的是哪一份，别在两个位置重复放不同 token。一键安装器（新版）在两份配置都已存在时会同时写入并复用同一个 agent token，只有旧版 `antigravity` 目录存在时只写旧版路径；如果配置里已有 `personal-ai-memory` 条目且 `command` 已指向当前核心，安装器会保留原条目和原 token 不动：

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

**怎么用：**界面里看到的是 MCP 工具，不是独立面板；在 MCP 设置页可看连接状态和工具清单。想看记忆就在对话里说「小本本里关于我的都有啥」，模型会调工具直接答你。明确说「记住……」时，模型用 `remember_memory` 按指令代写进正式库，标记 `owner_directed`，立刻可查；没有被明确要求时自主记的工作线索标为 `unverified`。要修改、删除或遗忘已有记忆，仍由模型提提案，回 DSH 小本本由主人确认。要暂停该代理的访问，运行 `personalai-core.exe revoke-agent <vault> antigravity`；只想换 token，用 `personalai-core.exe rotate-agent-token <vault> antigravity`，把新 token 更新到实际使用的配置文件并重载客户端。真实 token 不要提交。
