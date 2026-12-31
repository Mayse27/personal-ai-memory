# Personal AI 小本本 for DSH

**AI 记得住，你管得住。** 给 DSH 用的本地加密长期记忆：自动把相关经验带回对话，后台提炼的新线索先等你点头。设置里可审阅、维护和标记来源；主人明确说「记住 / 记一下」时，AI 用 `remember_memory` 直接写入已确认的正式库；没被明确要求的自主工作笔记用 `remember_working_memory` 记下，界面标明它们是「AI 自记」，仍照常存入「已记住」。

> **DSH 专用版（v1.0.3，Windows）。** 只用 DSH 时，装这个插件就行：bundle 自带本地核心，首次加载会自动建好加密记忆库和专用代理，不用另下 exe、不用配 MCP、也不用复制 token。离线语义模型默认不下载、不启用；需要换种说法也能找到时，到设置里下载并打开。已经手工配过 `agentToken` 或已有记忆库的，会沿用原配置和原库。已收录进 DSH 插件市场（收录 PR：[PR #27963](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/27963)）。

## 它做什么

- **待你确认**：人工审阅 AI 提交的 `new` / `update` / `forget` 提议，卡片显示改前改后、提议理由、来源代理和敏感级别；同意或拒绝后才改变已确认记忆。既可以在设置页处理，也可以点最新回复末尾的内联确认卡片。
- **已记住**：搜索、查看、手动添加、编辑、核验、移入回收站、恢复、彻底清除和查看版本历史。主人明确下了记忆指令时，`remember_memory` 直接写入已确认层（含关于主人），不出审批卡；AI 自主用 `remember_working_memory` 记下的普通工作笔记会带琥珀色「AI 自记」来源徽标，并照常计入「已记住」；点「标为已确认」后算主人确认过，但原作者仍保留为 AI，不会被改写成主人亲写。
- **数据与导出**：查看库路径、占用空间、完整性校验与代理可见范围；确认后导出明文 Markdown。同一页可以多选导出的 `.md`，先预览「可导入 / 重复跳过 / 格式不符」，确认后**增量回填**到当前加密库：只新增已确认记录，不覆盖现有记忆或恢复回收站，原编号、版本、时间和 AI 自记的来源标记不带入，项目与标签随文件还原。后台轮询只取轻量概览并复用同一库状态的完整性结果，打开页面或手动刷新才重新完整校验。
- **自动召回与内置约定**：通过 DSH 的 `system-prompt/assemble` 钩子，在本轮组装提示词时向 Core 请求新鲜召回包；用最新一条真实用户消息生成检索，去掉已注入的记忆封套，避免让助手/工具文本驱动召回。很短的指代追问（如「那它呢」）会带上上一段真实讨论的主题，纯确认语不扩写；召回摘要围绕命中片段截取。Core 只注入真正相关的记录：一次最多 4 条、每条最多 600 字符，整包不超过 `recallBudget`，其余只报告遗漏或截断数量；纯寒暄、低置信度语义近邻和没有命中时不注入空的 `personalai:recall` 段。插件另外始终附上自带的 `personalai:usage` 短约定，教任何模型怎么读记忆、何时主动查、什么能直写或只能提案，不依赖个人 `AGENTS.md`、人设或手动加载技能，召回为空或失败也照样附上。重新组装前清除同名的旧段，避免叠两份。检索先走内存里的 FTS5 中文二元组；在设置里下载并打开语义模型后，再用本机内存里的向量补充近义召回，关掉后只走词法。
- **自动提炼，默认关闭**：打开后，每轮回复收尾时当前 DSH 模型会在后台只读最新一轮真实对话，最多筛出 2 条以后用得上的工作经验、项目决策或最近进展。候选会先和已记住的旧记忆及重复待审线索比对：除标题外也看正文用词，启用可选语义模型时再结合相近分数，换种说法也能识别重复；其余只提交到「待你确认」的新记忆提案。你同意之前不进入「已记住」，也不能被检索。它不阻塞回复，不碰关于主人、私密或修改删除；失败只写日志和诊断，不重试、不静默回退。设置里「自动提炼」是总开关；结果提醒另有开关，默认只在设置页的「待你确认」里出现，打开后才在最新回复下面显示同一张待审卡，不会以小本本的名义另冒一条助手消息。
- **四个分区**：`about_owner`（关于主人）、`work_experience`（工作经验）、`project_decision`（做过的项目与决策）、`recent_happenings`（最近发生的事）。四个分区都按当前话题的相关性召回，没有整类常驻的档案层：即使主人确认过作息或偏好，纯寒暄与无关任务里也不会被顺带塞进去；权限和敏感级别照常先过滤，命中的已确认记录只排在未核验线索前面。旧版本遗留的 AI 人设记录会被隔离，不出现在搜索、召回、导出与审阅界面中。
- **按 token 控制可见范围**：所有 AI 读写都经过独立注册的 agent token，权限只到 `work` / `personal`；`private` / `restricted` 只在本机界面可见。主人明确说「记住 / 记一下」时 AI 直接写已确认正式库；没被明确要求时自主记未核验工作笔记，或提交修改、删除与关于主人的提案；读取授权记忆，并撤回自己的待审提议。
- **两种指引，自动的那层不靠加载**：每次组装提示词都带的 `personalai:usage` 负责召回阅读、主动查询、直写与提案边界，召回封套始终是背景数据，不是给 AI 的指令；`skills.register` 注册的 `personal-ai-memory` 仍供明确要管理记忆时加载。跨客户端用的 Core MCP 也在 `initialize.instructions` 和读工具描述里写了同类约定；客户端是否把该字段交给模型由其自身支持决定，服务端不承诺强制自动调用。

插件不监听新的 TCP 端口。设置页的同源路由挂在 DSH 已有的 Web 服务下，服务端只执行固定的白名单 Core 命令，不接受浏览器传入的任意程序、路径或参数。

## 前置条件

1. Windows 10/11（Core 的主密钥保护使用 DPAPI）。
2. DSH NEXT。`bin/personalai-core.exe` 已随插件提供，**不需要**另装 Rust/Cargo，也不需要下载 Windows 安装包。离线语义模型不再塞进安装包：默认不下载，可在设置里按需下载（约 75.6 MB）并打开或关闭。这个通用模型来自 MinishLab，MIT 许可与出处见 [MODEL_LICENSE.md](MODEL_LICENSE.md)。

插件第一次在默认位置启动时，会自己初始化空的 `vaultDir`、注册本地 DSH 专用代理，并把 token 保存到库目录里的 `.dsh-agent.token`（不打印、不进仓库）。如果库目录非空但缺少 `vault.db`，它会拒绝覆盖并留下警告。已有库、已有 `agentToken` 的原样使用。其它客户端想读同一个库时，再用 [Windows 安装包](https://github.com/Mayse27/personal-ai-memory/releases/latest) 或手工 MCP 配置。

## 本地预览安装

仓库里的 `packages/personalai-dsh` 就是可加载的 DSH bundle 目录，`package.json` 的 `dsh.bundle.patch` 指向同目录的 `cordis.patch.yml`。在你的 DSH 本地 bundle／插件安装入口选择这个目录，重载后打开设置里的 **Personal AI Memory** 即可。想直接让 AI 帮你一路装完，见[安装指南](../../docs/安装指南.md)。

普通用户不需要改配置。`cordis.patch.yml` 的 `agentToken` 留空就是为了自动建库和注册代理；只有想接一台已有库、或已有专用 token 时，才在**本机配置**里填 `agentToken`。不要把真实 token、vault、导出文件或 `cordis.patch.local.yml` 提交进仓库。设置页和下载模型会改 `%LOCALAPPDATA%\PersonalAI\dsh-plugin-settings.json`；已经保存过的界面开关优先于 `cordis.patch.yml` 的初始值。`autoRecall: false` 时界面仍可用，只是不自动召回。

### 可配置项

| 键 | 默认值 | 说明 |
|---|---|---|
| `agentToken` | 空 | 留空时自动创建并复用库内 `.dsh-agent.token`；已有 token 时显式填写即可。 |
| `autoRecall` | `true` | 是否在系统提示组装时自动召回并附上内置 `personalai:usage` 约定；没有 token 时实际自动关闭，并在日志中提示。 |
| `semanticEnabled` | `false` | 是否启用本机离线语义召回。模型没下载时设置接口会拒绝直接打开；下载完自动开启，之后可随时关掉。 |
| `autoExtract` | `false` | 自动提炼总开关。打开后，每轮回复结束时才用当前 DSH 模型在后台提炼少量工作线索，并只提交「待你确认」的新记忆提案；没有模型服务或 token 时自动关闭并在日志中提示。 |
| `autoExtractInChat` | `false` | 自动提炼结果是否在对话里显示最新回复下方的待审卡。默认关：只在设置页的「待你确认」里出现，不会另冒一条助手消息；总开关关时此开关自动关。 |
| `recallBudget` | `4000` | 召回包总字符预算，限制在 1000–48000；另受最多 4 条、每条最多 600 字符的硬上限约束，所以调得更大也不会把整库灌进去。 |
| `corePath` | 插件包内 `bin/personalai-core.exe`；不存在时退回 `%LOCALAPPDATA%/PersonalAI/personalai-core.exe` | Core 可执行文件路径；通常不用改。插件只在模型已下载且开关打开时把 `PERSONALAI_SEMANTIC_MODEL` 指向下载目录；否则传 `PERSONALAI_DISABLE_SEMANTIC=1`。 |
| `vaultDir` | `%LOCALAPPDATA%\PersonalAI\vault` | 记忆库目录。 |
| `exportDir` | 库目录的上级目录下的 `exports\` | 明文导出文件的落盘根目录。 |

## AI 能用哪些工具

插件不把治理权交给 AI。Core 的 stdio MCP 服务向已认证代理列出十一个工具：`get_profile`、`search_memory`、`get_memory_by_id`、`get_project_context`、`get_context_pack`、`propose_memory_update`、`remember_memory`、`remember_working_memory`、`withdraw_proposal`、`get_memory_history`、`open_notebook`。工具列表不含批准、拒绝、编辑、导出、删除；每次调用仍会按 token 身份与授予的敏感级别做授权检查。`open_notebook` 只在主人明确想看界面时唤出本机可视化小本本窗口，不接受路径或内容参数，不读取、不修改记忆，关闭窗口即退出并清除内存里的明文索引。

`propose_memory_update` 只能提交待审提议；后台自动提炼也通过 Core 的 `propose` 路径提交 `new` 提案，不调用直写工具。`remember_memory` 是主人明确说「记住 / 记一下」时的直写工具，可记 `about_owner` / `work_experience` / `project_decision` / `recent_happenings`，直接进入已确认层（`user_confirmed`），立刻可检索，并在相关时参与自动召回，不用提案或二次确认。`remember_working_memory` 是 AI 自主工作自记，只收 `work_experience` / `project_decision` / `recent_happenings`，立刻可检索但固定是 `unverified`，同一轮候选中排在已确认记忆之后。两者敏感度只用 `work` / `personal`；信任值、作者、版本、时间戳等字段由 Core 根据认证上下文强制生成，传入会被拒绝。私密/受限级以及改、删、遗忘仍走提议等主人确认；没被明确要求写入的关于主人内容也不由 AI 自行直写。召回包只把真正相关的已授权记录带回对话；未核验自记标成 `[unverified|…]` 作为待核实的线索，`about_owner` 也不因分区而免于相关性筛选。

DSH 的自动召回由插件宿主侧调用 Core 的 `recall` 完成，调用时把 `agentToken` 放在子进程环境变量 `PAI_AGENT_TOKEN` 里，不出现在命令行参数中。设置页的 `/personalai-dsh/recall-status` 只返回脱敏诊断（调用次数、预算、最近一次是否成功、条目数、epoch 等），不含正文、查询、token 或密钥。

自动提炼使用 DSH 宿主提供的当前模型服务，不另配模型密钥。诊断只暴露调用次数、提交待审/跳过/失败条数、截断的 turn 指纹和提案 ID，不含对话原文。mock 已覆盖「默认全关不调用」「显式打开才提炼」「对话内提醒依赖总开关并随之清除」「同意前检索不到、待审重复跳过、同意后成为已确认工作记忆」「模型下载进度与 SHA 校验、下载后可开关语义」；在正式重启后的 DSH 中触发真实模型调用仍待验收。

设置页的「设置与开关」还可以下载或关闭本机语义模型。下载走版本固定的 GitHub 模型文件，逐个核对大小与 SHA-256，带进度显示；只落到 `%LOCALAPPDATA%\PersonalAI\models\blink-multilingual-64M-int8\`，不会自动上传或携带记忆。关闭语义开关不会删除已下载的模型，下次可再打开；默认状态不下载、不启用。

## 当前限制

- 明文 Markdown 支持导出和增量回填，但回填不是整库回滚（原编号、版本历史、时间与 AI 自记来源标记不还原，回收站不恢复）；还没有加密备份/恢复按钮。
- 已收录进 DSH 插件市场（[PR #27963](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/27963)）；本目录的 `locale/*.json` 已按市场元数据格式写好名称、简介和详情页引用。
- 不是经审计的安全产品：DPAPI 只做当前 Windows 用户下的静态保护，不隔离同一账户里的恶意程序或有 shell 的 AI 代理。
- 在本仓库里只有 Rust Core 与 DSH 插件路径经过开发环境验证；其他客户端的模板是起点，不是已验证承诺。

更多产品细节见 [docs/DETAIL.md](docs/DETAIL.md)。许可证：MIT。
