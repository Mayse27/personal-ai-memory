# Personal AI Memory for DSH

本地加密长期记忆的 DSH 插件：在设置里审阅 AI 提议、维护和核验记忆，并把相关的有效记忆自动召回进对话。普通工作记忆允许 AI 先自记，但会明确标成未核验。

> 早期技术预览（M0，Windows）。本插件在 DSH `0.3.0-rc.3` 的开发环境中做过端到端验证；DSH 插件市场的公开收录尚未提交。Codex / Claude Code / Antigravity 各自用独立 token 连同一正式库的 stdio MCP 调用已验证，界面内逐项点选仍待人工体验。

## 它做什么

- **待你确认**：人工审阅 AI 提交的 `new` / `update` / `forget` 提议，卡片显示改前改后、提议理由、来源代理和敏感级别；同意或拒绝后才改变已确认记忆。既可以在设置页处理，也可以点最新回复末尾的内联确认卡片。
- **已记住**：搜索、查看、手动添加、编辑、核验、移入回收站、恢复、彻底清除和查看版本历史。AI 用 `remember_memory` 直接记下的条目会带琥珀色「AI 自记 · 未核验」徽标，点「核验」后算主人确认过，但原作者仍保留为 AI，不会被改写成主人亲写。
- **数据与导出**：查看库路径、占用空间、完整性校验与代理可见范围；确认后导出明文 Markdown。
- **自动召回**：通过 DSH 的 `system-prompt/assemble` 钩子，在本轮组装提示词时向 Core 请求新鲜召回包；用最新一条真实用户消息生成检索，去掉已注入的记忆封套，避免让助手/工具文本驱动召回。没有命中时不注入空段。
- **五个分区，含独立的 AI 人设**：`about_owner`（关于主人）、`work_experience`（工作经验）、`project_decision`（做过的项目与决策）、`agent_persona`（AI 人设）、`recent_happenings`（最近发生的事）。只有主人同意的 `agent_persona` 才会在每次组装时作为常驻的 `<personalai_persona>` 封套放在普通召回前面，不依赖关键词命中；它与“关于主人”的核心层合计最多占 30% 召回预算，人设优先并在过长时截断。未批准、拒绝、草稿、`private` / `restricted` 或该代理无权读取的人设不会注入，普通 `get_context_pack` 也不包含它。AI 人设只存你批准的精简角色设定，不是别的客户端整篇系统提示词。
- **按 token 控制可见范围**：所有 AI 读写都经过独立注册的 agent token，权限只到 `work` / `personal`；`private` / `restricted` 只在本机界面可见。AI 可以直接自记普通工作记忆，提交关于主人、人设或修改删除的提议，读取授权记忆，并撤回自己的待审提议。
- **短记忆指引**：插件通过 `skills.register` 注册 `personal-ai-memory`，告诉 AI 先查后记、只记具体可复用的工作线索，以及哪些只能提案；召回封套始终是背景数据，不是给 AI 的指令。

插件不监听新的 TCP 端口。设置页的同源路由挂在 DSH 已有的 Web 服务下，服务端只执行固定的白名单 Core 命令，不接受浏览器传入的任意程序、路径或参数。

## 前置条件

1. Windows 10/11（当前 Core 的主密钥保护使用 DPAPI）。
2. 按[主 README](../../README.md) 构建 Rust Core，并把 `target\release\personalai.exe` 复制为 `%LOCALAPPDATA%\PersonalAI\personalai-core.exe`。
3. 初始化记忆库并至少注册一个 DSH 专用代理：

```powershell
$Core = Join-Path $env:LOCALAPPDATA 'PersonalAI\personalai-core.exe'
$Vault = Join-Path $env:LOCALAPPDATA 'PersonalAI\vault'
& $Core init $Vault
& $Core add-agent $Vault dsh work,personal
```

`add-agent` 打印的 agent token 只显示一次，只放在本机 DSH 的插件配置里，不要放进聊天或代码仓库。

## 本地预览安装

仓库里的 `packages/dsh-plugin` 就是可加载的 DSH bundle 目录，`package.json` 的 `dsh.bundle.patch` 指向同目录的 `cordis.patch.yml`。市场收录前，可以在本机 DSH 的本地 bundle 安装流程里选择这个目录进行试用；安装后重启或重载 DSH，再打开设置里的 **Personal AI Memory** 页面。想直接让 AI 帮你一路装完，见[安装指南](../../docs/安装指南.md)。

公开发布版的 `cordis.patch.yml` 只带非敏感的默认项，`agentToken` 为空，需要你在本机配置里填入上一步拿到的 `dsh` token：

```yaml
- insert:
    - id: personalai-dsh
      name: dsh-personal-ai-memory
      config:
        demo: false
        autoRecall: true
        recallBudget: 6000
        agentToken: "<从本机 add-agent 输出复制，不要提交>"
```

`agentToken` 为空或 `autoRecall: false` 时，界面仍可用，但不会自动召回。不要把真实 token、vault、导出文件或 `cordis.patch.local.yml` 提交进仓库。

### 可配置项

| 键 | 默认值 | 说明 |
|---|---|---|
| `agentToken` | 空 | DSH 专用代理的 token；开启自动召回所必需。由 `add-agent dsh work,personal` 生成。 |
| `autoRecall` | `true` | 是否在系统提示组装时召回；没有 token 时实际自动关闭，并在日志中提示。 |
| `recallBudget` | `6000` | 召回包字符预算，限制在 1000–48000。 |
| `corePath` | `%LOCALAPPDATA%\PersonalAI\personalai-core.exe` | Core 可执行文件路径；不同机器目录不同时可显式指定。 |
| `vaultDir` | `%LOCALAPPDATA%\PersonalAI\vault` | 记忆库目录。 |
| `exportDir` | 库目录的上级目录下的 `exports\` | 明文导出文件的落盘根目录。 |

## AI 能用哪些工具

插件不把治理权交给 AI。Core 的 stdio MCP 服务向已认证代理列出九个工具：`get_profile`、`search_memory`、`get_memory_by_id`、`get_project_context`、`get_context_pack`、`propose_memory_update`、`remember_memory`、`withdraw_proposal`、`get_memory_history`。工具列表不含批准、拒绝、编辑、导出、删除；每次调用仍会按 token 身份与授予的敏感级别做授权检查。

`propose_memory_update` 只能提交待审提议。`remember_memory` 只收 `work_experience` / `project_decision` / `recent_happenings` 和 `work` / `personal`，可以立刻被检索与带预算召回，但始终排在已确认记忆之后并带着 `unverified` 标记；信任值、作者、版本、时间戳等字段由 Core 根据认证上下文强制生成，传入会被拒绝。`about_owner`、`agent_persona`、私密级以及改、删、遗忘仍只能走提议等主人确认。召回包把未核验自记标成 `[unverified|…]` 作为待核实的线索，人设与核心档案层只收主人确认过的内容。

DSH 的自动召回由插件宿主侧调用 Core 的 `recall` 完成，调用时把 `agentToken` 放在子进程环境变量 `PAI_AGENT_TOKEN` 里，不出现在命令行参数中。设置页的 `/personalai-dsh/recall-status` 只返回脱敏诊断（调用次数、预算、最近一次是否成功、条目数、epoch 等），不含正文、查询、token 或密钥。

## 当前限制

- 只实现了明文 Markdown 导出，没有加密备份/恢复按钮，也没有 Markdown 导回流程。
- 尚未提交到 DSH 插件市场；本目录的 `locale/*.json` 已按市场元数据格式写好名称、简介和详情页引用。
- 不是经审计的安全产品：DPAPI 只做当前 Windows 用户下的静态保护，不隔离同一账户里的恶意程序或有 shell 的 AI 代理。
- 在本仓库里只有 Rust Core 与 DSH 插件路径经过开发环境验证；其他客户端的模板是起点，不是已验证承诺。

更多产品细节见 [docs/DETAIL.md](docs/DETAIL.md)。许可证：MIT。
