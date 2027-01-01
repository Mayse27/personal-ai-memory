# Claude Code 连接模板

> 本机已按此形态接入并验证：独立 `claude-code` token 能连上正式库、读到共享记忆，且不会注入 DSH 专属的召回层。Claude Code 不会自动收到 DSH 插件的召回层；它通过下面的 MCP 工具按需读取授权记忆和提交提议。

1. 按[主 README](../../README.md) 构建 Core、初始化库，并给 Claude Code 注册独立代理：

```powershell
& "$env:LOCALAPPDATA\PersonalAI\personalai-core.exe" add-agent "$env:LOCALAPPDATA\PersonalAI\vault" claude-code work,personal
```

2. 在该项目根目录创建或合并 `.mcp.json`（只在本机使用，不要提交真实 token）：

```json
{
  "mcpServers": {
    "personal-ai-memory": {
      "command": "C:/Users/<you>/AppData/Local/PersonalAI/personalai-core.exe",
      "args": ["serve", "C:/Users/<you>/AppData/Local/PersonalAI/vault"],
      "env": {
        "PAI_AGENT_TOKEN": "<claude-code-agent-token>"
      }
    }
  }
}
```

3. 重新启动 Claude Code，确认它发现了 `personal-ai-memory` MCP 服务；首次调用可以先试 `get_profile`。

子命令是 `serve <vault>`，token 只走子进程环境变量 `PAI_AGENT_TOKEN`。不同 Claude Code 版本的 MCP 配置作用域可能不同，以你本机版本的文档为准。要暂停这个代理的访问，在 PowerShell 运行 `personalai-core.exe revoke-agent <vault> claude-code`，该代理的旧 token 立即失效，其他代理不受影响。要保留代理但轮换 token，运行 `personalai-core.exe rotate-agent-token <vault> claude-code`，把只显示一次的新 token 更新到 `.mcp.json` 并重启 Claude Code；旧 token 随即失效。

**怎么用：**Claude Code 界面里看到的是 MCP 工具，不是独立面板；敲 `/mcp` 可看连接状态和工具清单。想看记忆就在对话里说「小本本里关于我的都有啥」，模型会调工具直接答你。明确说「记住……」时，模型用 `remember_memory` 按指令代写进正式库，标记 `owner_directed`，立刻可查；没有被明确要求时自主记的工作线索标为 `unverified`。要修改、删除或遗忘已有记忆，仍由模型提提案，回 DSH 小本本由主人确认。
