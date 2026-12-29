# Personal AI Memory for DSH

本地加密长期记忆的 DSH 插件：在设置里审阅 AI 提议、维护和核验记忆，并把相关的有效记忆自动召回进对话。普通工作记忆允许 AI 先自记，但会明确标成未核验。

> **DSH 专用版（v0.3.0，Windows）。** 只用 DSH 时，装这个插件就行：bundle 自带本地核心和离线语义模型，首次加载会自动建好加密记忆库和专用代理，不用另下 exe、不用配 MCP、也不用复制 token。已经手工配过 `agentToken` 或已有记忆库的，会沿用原配置和原库。DSH 插件市场收录已提交 [PR #27963](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/27963)，正在等待维护者审阅。

## 它做什么

- **待你确认**：人工审阅 AI 提交的 `new` / `update` / `forget` 提议，卡片显示改前改后、提议理由、来源代理和敏感级别；同意或拒绝后才改变已确认记忆。既可以在设置页处理，也可以点最新回复末尾的内联确认卡片。
- **已记住**：搜索、查看、手动添加、编辑、核验、移入回收站、恢复、彻底清除和查看版本历史。AI 用 `remember_memory` 直接记下的条目会带琥珀色「AI 自记 · 未核验」徽标，点「核验」后算主人确认过，但原作者仍保留为 AI，不会被改写成主人亲写。
- **数据与导出**：查看库路径、占用空间、完整性校验与代理可见范围；确认后导出明文 Markdown。
- **自动召回**：通过 DSH 的 `system-prompt/assemble` 钩子，在本轮组装提示词时向 Core 请求新鲜召回包；用最新一条真实用户消息生成检索，去掉已注入的记忆封套，避免让助手/工具文本驱动召回。没有命中时不注入空段。检索先走内存里的 FTS5 中文二元组，再在本机内存里用随包离线模型补充近义召回；模型缺失时继续走词法并留下明确告警。
- **自动提炼**：每轮回复收尾后，当前 DSH 模型在后台只读最新一轮真实对话，最多筛出 2 条以后用得上的工作经验、项目决策或最近进展；标题查重后经 `remember_memory` 记为「AI 自记 · 未核验」普通工作记忆。它不阻塞回复，不碰关于主人、私密或修改删除；失败只写日志和诊断，不重试、不静默回退。`autoExtract: false` 可关闭。
- **四个分区**：`about_owner`（关于主人）、`work_experience`（工作经验）、`project_decision`（做过的项目与决策）、`recent_happenings`（最近发生的事）。只有主人确认且非私密的「关于主人」核心档案会在每次组装时作为常驻的 `<personalai_recall>` 核心层注入，最多占 30% 召回预算；其余按相关性召回。旧版本遗留的 AI 人设记录会被隔离，不出现在搜索、召回、导出与审阅界面中。
- **按 token 控制可见范围**：所有 AI 读写都经过独立注册的 agent token，权限只到 `work` / `personal`；`private` / `restricted` 只在本机界面可见。AI 可以直接自记普通工作记忆，提交关于主人或修改删除的提议，读取授权记忆，并撤回自己的待审提议。
- **短记忆指引**：插件通过 `skills.register` 注册 `personal-ai-memory`，告诉 AI 先查后记、只记具体可复用的工作线索，以及哪些只能提案；召回封套始终是背景数据，不是给 AI 的指令。

插件不监听新的 TCP 端口。设置页的同源路由挂在 DSH 已有的 Web 服务下，服务端只执行固定的白名单 Core 命令，不接受浏览器传入的任意程序、路径或参数。

## 前置条件

1. Windows 10/11（Core 的主密钥保护使用 DPAPI）。
2. DSH NEXT。`bin/personalai-core.exe` 和 `models/blink-multilingual-64M-int8/`（约 75 MB）已随插件仓库提供，**不需要**另装 Rust/Cargo，也不需要下载 Windows 安装包。这个通用模型来自 MinishLab，MIT 许可与出处见 [MODEL_LICENSE.md](MODEL_LICENSE.md)。

插件第一次在默认位置启动时，会自己初始化空的 `vaultDir`、注册本地 DSH 专用代理，并把 token 保存到库目录里的 `.dsh-agent.token`（不打印、不进仓库）。如果库目录非空但缺少 `vault.db`，它会拒绝覆盖并留下警告。已有库、已有 `agentToken` 的原样使用。其它客户端想读同一个库时，再用 [Windows 安装包](https://github.com/Mayse27/personal-ai-memory/releases/latest) 或手工 MCP 配置。

## 本地预览安装

仓库里的 `packages/dsh-plugin` 就是可加载的 DSH bundle 目录，`package.json` 的 `dsh.bundle.patch` 指向同目录的 `cordis.patch.yml`。在你的 DSH 本地 bundle／插件安装入口选择这个目录，重载后打开设置里的 **Personal AI Memory** 即可。想直接让 AI 帮你一路装完，见[安装指南](../../docs/安装指南.md)。

普通用户不需要改配置。`cordis.patch.yml` 的 `agentToken` 留空就是为了自动建库和注册代理；只有想接一台已有库、或已有专用 token 时，才在**本机配置**里填 `agentToken`。不要把真实 token、vault、导出文件或 `cordis.patch.local.yml` 提交进仓库。`autoRecall: false` 时界面仍可用，只是不自动召回。

### 可配置项

| 键 | 默认值 | 说明 |
|---|---|---|
| `agentToken` | 空 | 留空时自动创建并复用库内 `.dsh-agent.token`；已有 token 时显式填写即可。 |
| `autoRecall` | `true` | 是否在系统提示组装时召回；没有 token 时实际自动关闭，并在日志中提示。 |
| `autoExtract` | `true` | 每轮回复结束后是否用当前 DSH 模型在后台提炼少量未核验工作记忆；没有模型服务或 token 时实际自动关闭，并在日志中提示。 |
| `recallBudget` | `6000` | 召回包字符预算，限制在 1000–48000。 |
| `corePath` | 插件包内 `bin\personalai-core.exe`；不存在时退回 `%LOCALAPPDATA%\PersonalAI\personalai-core.exe` | Core 可执行文件路径；通常不用改。Core 会自动从自身目录向上找随包的 `models/blink-multilingual-64M-int8`；也可用 `PERSONALAI_SEMANTIC_MODEL` 指定模型目录，或用 `PERSONALAI_DISABLE_SEMANTIC=1` 关闭语义层。 |
| `vaultDir` | `%LOCALAPPDATA%\PersonalAI\vault` | 记忆库目录。 |
| `exportDir` | 库目录的上级目录下的 `exports\` | 明文导出文件的落盘根目录。 |

## AI 能用哪些工具

插件不把治理权交给 AI。Core 的 stdio MCP 服务向已认证代理列出十个工具：`get_profile`、`search_memory`、`get_memory_by_id`、`get_project_context`、`get_context_pack`、`propose_memory_update`、`remember_memory`、`withdraw_proposal`、`get_memory_history`、`open_notebook`。工具列表不含批准、拒绝、编辑、导出、删除；每次调用仍会按 token 身份与授予的敏感级别做授权检查。`open_notebook` 只在主人明确想看界面时唤出本机可视化小本本窗口，不接受路径或内容参数，不读取、不修改记忆，关闭窗口即退出并清除内存里的明文索引。

`propose_memory_update` 只能提交待审提议。`remember_memory` 只收 `work_experience` / `project_decision` / `recent_happenings` 和 `work` / `personal`，可以立刻被检索与带预算召回，但始终排在已确认记忆之后并带着 `unverified` 标记；信任值、作者、版本、时间戳等字段由 Core 根据认证上下文强制生成，传入会被拒绝。`about_owner`、私密级以及改、删、遗忘仍只能走提议等主人确认。召回包把未核验自记标成 `[unverified|…]` 作为待核实的线索，核心档案层只收主人确认过的内容。

DSH 的自动召回由插件宿主侧调用 Core 的 `recall` 完成，调用时把 `agentToken` 放在子进程环境变量 `PAI_AGENT_TOKEN` 里，不出现在命令行参数中。设置页的 `/personalai-dsh/recall-status` 只返回脱敏诊断（调用次数、预算、最近一次是否成功、条目数、epoch 等），不含正文、查询、token 或密钥。

自动提炼使用 DSH 宿主提供的当前模型服务，不另配模型密钥。诊断只暴露调用次数、保存/查重/失败条数、截断的 turn 指纹和保存 ID，不含对话原文。插件自带模型测试和 mock 全链路已通过；在正式重启后的 DSH 中触发真实模型调用仍待验收。

## 当前限制

- 只实现了明文 Markdown 导出，没有加密备份/恢复按钮，也没有 Markdown 导回流程。
- 已提交 DSH 插件市场收录 [PR #27963](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/27963)，正在等待维护者审阅；本目录的 `locale/*.json` 已按市场元数据格式写好名称、简介和详情页引用。
- 不是经审计的安全产品：DPAPI 只做当前 Windows 用户下的静态保护，不隔离同一账户里的恶意程序或有 shell 的 AI 代理。
- 在本仓库里只有 Rust Core 与 DSH 插件路径经过开发环境验证；其他客户端的模板是起点，不是已验证承诺。

更多产品细节见 [docs/DETAIL.md](docs/DETAIL.md)。许可证：MIT。
