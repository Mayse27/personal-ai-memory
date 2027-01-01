<p align="center"><strong>简体中文</strong> · <a href="README.en.md">English</a></p>

<p align="center">
  <img src="assets/icon-180.png" width="112" alt="Personal AI 小本本图标">
</p>

<h1 align="center">Personal AI 小本本</h1>

<p align="center"><strong>AI 记得住，你管得住。</strong><br>
给 AI 用的本地加密长期记忆。在 DSH 里，用得上的工作经验、项目取舍和最近进展会在每次对话前自动回到眼前。</p>

- **用得上的会回来**：自动召回相关记忆，不必翻旧聊天。离线语义模型按需下载，想换种说法也找得到时再打开。
- **新线索先给你看**：新装默认开启后台提炼和对话内提醒。AI 从对话里挑出的线索只进「待你确认」，你同意才写进「已记住」。每轮多一次后台模型请求，可能产生费用，计费以你的账号账单为准；两项开关都能在「设置与开关」关掉。
- **数据和费用说清楚**：记忆库加密保存在本机，检索在本机运行。召回命中的条目会作为上下文交给当前模型，自动提炼会把最新一轮真实对话交给当前模型处理；AI 发起的修改和删除仍要走待审。

> **状态：** Windows 一键安装包（v1.2.1）：[下载 PersonalAI-Setup-1.2.1.exe](https://github.com/Mayse27/personal-ai-memory/releases/download/v1.2.1/PersonalAI-Setup-1.2.1.exe)。它装好小本本窗口、桌面入口、本地加密记忆库，并连接这台电脑上**已经装好**的 Codex、Claude Code、Antigravity；不会替你下载这些客户端，也不捆离线语义模型。
>
> **只用 DSH 的话不用下载 exe。** 装 DSH 插件（v1.2.1）就行，插件自带本地核心，首次启动自己准备加密记忆库。

## 怎么安装

### 最省事：把这句话交给 AI

把下面这段话发给能操作电脑的 AI。它会判断你用的是哪个客户端，选对应的路，替你装好并验一遍：

```text
请先读 https://github.com/Mayse27/personal-ai-memory 的 README.md「怎么安装」和 docs/安装指南.md，按我用的客户端替我把 Personal AI 小本本装好并验证。能用 DSH 插件就只装插件，不要下载 exe、不要配 MCP；如果我用 Codex、Claude Code 或 Antigravity，就用 Windows 安装包。别覆盖已有记忆库，密钥和 token 不要贴进对话。
```

它会怎么选路：

| 你主要用 | 走哪条路 | 要不要单独下载 exe |
|---|---|---|
| **DSH** | 只装 DSH 插件。插件自带核心，首次启动会自动建好加密记忆库；设置里的 **Personal AI 小本本** 就是它。 | **不用**，也不要配 MCP 或手抄 token。 |
| **Codex / Claude Code / Antigravity** | 用 Windows 一键安装包。它会连上这台电脑上已经装好的那几家；不会替你下载或安装客户端，也不会配 DSH 插件。 | **要**（见下面）。若你想让 AI 代下代装，照上面的句子说一声。 |
| 只想先有个本地小本本 | 同上，用 Windows 安装包。 | 要。 |

### 自己点：Windows 安装包

[下载 PersonalAI-Setup-1.2.1.exe](https://github.com/Mayse27/personal-ai-memory/releases/download/v1.2.1/PersonalAI-Setup-1.2.1.exe)（约 9.5 MB）→ 双击 → 选安装位置 → 点「一键安装」。不需要 Rust 或终端。

装好后，桌面和开始菜单会出现「Personal AI 小本本」，双击就能打开。安装约 **28 MB**，全部放在你选的目录（默认 `%LOCALAPPDATA%\PersonalAI`）；想卸载，删掉这个目录和快捷方式即可，记忆库也在里面，删之前先备份。已有记忆库会原样保留并继续用；程序升级前会留备份，已有同名 MCP 配置会跳过，改写配置前也会先备份。安装包不附带离线语义模型。

校验值写在 [Release 页面](https://github.com/Mayse27/personal-ai-memory/releases/tag/v1.2.1)。DSH 用户不用这个包，走上面的插件路线；安装包检测到 DSH 插件会原样保留。

## 界面截图

下面五张是用无头浏览器真实渲染仓库内插件前端与宿主路由、连接 Rust Core 得到的画面，使用的是可丢弃的**合成演示库**（`演示库 · 合成数据`）。没有展示任何个人真实库的数据。

| 待你确认 | 已记住 | 数据与导出 |
|---|---|---|
| ![Personal AI 小本本的待审记忆卡片](docs/screenshots/01-pending.png) | ![Personal AI 小本本中已确认的记忆](docs/screenshots/02-records.png) | ![Personal AI 小本本的数据与导出页面](docs/screenshots/03-data.png) |

明文导出的二次确认弹窗见 [`docs/screenshots/04-export-confirm.png`](docs/screenshots/04-export-confirm.png)。

在 DSH 里，AI 提交的「关于主人」提议会直接以内嵌确认卡出现；点「同意记下」之前，不会写进已确认记忆。「设置与开关」页控制自动召回、自动提炼、对话内提醒和离线语义搜索。新装默认开启自动召回、自动提炼和对话提醒；离线语义模型默认不下载、不启用。已经保存的选择升级后不会被改回去，明确关掉的开关重启仍然关闭。改动立刻生效，设置保存在本机。

<img src="docs/screenshots/05-settings.png" alt="Personal AI 小本本的设置与开关页面：离线语义召回、自动提炼候选记忆和对话内待审提醒" width="880">

## 工作方式

```text
AI 客户端（DSH / Codex / Claude Code / Antigravity）
        │  基于 stdio 的 MCP，每个代理的 token 放在 PAI_AGENT_TOKEN
        ▼
personalai-core.exe  ──Rust 核心──  加密 SQLite 提交库
        ▲                               + 进程内存里的 FTS5 中文索引 / 本地语义向量
        │  本地设置页 / 审阅界面 / 自动召回
DSH 插件（packages/personalai-dsh）      或按需唤出的 Windows 原生小本本窗口
```

- **一个库，一个事务边界。** 记录、版本、提议、审计元数据与设置都放在同一个加密 SQLite 数据库里。一次修改在一个事务里提交；没有散落的 Markdown 真相文件，也没有跨文件重命名接力。崩溃恢复交给 SQLite WAL。
- **正文加密。** 记忆字段在写入前会用 XChaCha20-Poly1305 逐条封装。关联数据把密文绑定到 `vault | record | version | purpose`，所以密文没法在记录或版本之间调包。解锁需要当前 Windows 用户的 DPAPI 来解开保存的钥匙，或在开发/恢复场景里显式提供 `PAI_MASTER_KEY` / `PAI_RECOVERY_KEY`。
- **钥匙保护。** 在 Windows 上，库主钥匙用 DPAPI（`CurrentUser`）包在 `key.dpapi` 里，日常解锁自动完成，不需要用户手动保管的密钥。DPAPI 打不开时（重装系统、换账户）的灾备通道留在 Core 里，不参与安装流程，也不会打印进对话或日志。
- **搜索不把明文落盘。** FTS5 全文索引活在内存 SQLite 里，解锁后从解密记录构建；搜索用 Unicode 分词加中文二元组，短中文查询也能用。DSH 插件还支持一个可选的本机离线语义模型（`blink-multilingual-64M-int8`，MinishLab 的 MIT 开源模型）：模型默认不下载、不启用，在设置页「设置与开关」下载并打开后才在本机内存里补充近义召回；关闭后只走词法。模型文件是通用权重，不含用户记忆，向量不写盘、不联网；下载逐个核对大小和 SHA-256，关闭开关不会删除模型。
- **先软删除。** 删除记录先移进回收站；彻底清除会删掉记录及其版本，并把它从内存索引里移除。已经导出的明文文件在库的保护范围之外，界面里会明确提醒这一点。
- **只记元数据的审计链。** 审计条目只带事件元数据和带密钥的指纹，永远不记记忆正文。指纹用从库派生的 HMAC 密钥，而不是对低熵内容做无密钥哈希。
- **便携格式不是数据库。** 支持导出可读的 Markdown 明文用于迁移和手动归档，并配明确警告；导出的 `.md` 也能增量回填进加密库成为新的已确认记录，但它不是整库备份：加密备份/恢复与整库回滚仍属于路线图。

### 诚实的安全边界

DPAPI 能保护静态库文件，抵御其他操作系统账户和离线磁盘读取；它**不能**把进程和以同一个 Windows 用户身份运行、且有 shell 权限的软件或 AI 代理隔离开。解锁后的记忆在该进程的内存里；页面文件、崩溃转储、屏幕截取、剪贴板，或主人自己确认导出的明文，都在这个原型能够防护的范围之外。`private` / `restricted` 的处理在 Core 里强制执行，并且不会出现在面向代理的输出里。它未经安全审计。

## 仓库结构

```text
src/                 Rust 核心、加密、stdio MCP 服务、主人 CLI、DPAPI 封装、按需唤出的原生小本本窗口
examples/bench.rs    小型的内存 FTS 基准示例
packages/personalai-dsh/ DSH bundle：设置页界面、召回注入、宿主适配层
docs/clients/        各客户端连接模板
docs/marketplace/    插件市场收录条目
docs/screenshots/    真实浏览器渲染的界面截图（合成演示数据）
assets/              导出的图标资源
installer/           Windows 一键安装器源码（C#，无额外依赖）
```

## 构建核心

环境要求：当前这版 DPAPI 构建面向 Windows 10/11，以及较新的稳定 Rust 工具链和 Cargo。原型使用带 bundled SQLite 的 `rusqlite`，不需要系统另装 SQLite。

```powershell
git clone https://github.com/Mayse27/personal-ai-memory.git
cd personal-ai-memory
cargo build --release --bins
cargo test --lib --release
```

如果用 GNU Windows 目标且工作目录路径包含非 ASCII 字符时碰上 proc-macro 链接器报错，请把工程放到纯 ASCII 路径下构建（或改用 MSVC 工具链）。二进制产物在 `target\release\`。

## 快速开始

库放在纯 ASCII、且只留在本机的路径上。不要把正在使用的数据库放进 OneDrive 之类一直运行的文件夹同步工具里。

```powershell
$App = Join-Path $env:LOCALAPPDATA 'PersonalAI'
New-Item -ItemType Directory -Force $App | Out-Null
Copy-Item .\target\release\personalai.exe (Join-Path $App 'personalai-core.exe')
$Vault = Join-Path $App 'vault'

# 创建记忆库。
& (Join-Path $App 'personalai-core.exe') init $Vault

# 给每个 AI 客户端注册一个独立代理身份。把各自的一次性 token 只放进
# 那个客户端的本机 MCP 配置，永远不要放进本仓库。
& (Join-Path $App 'personalai-core.exe') add-agent $Vault dsh work,personal
```

然后把客户端指到 Core。完整模板：[DSH 插件](packages/personalai-dsh/README.md) · [Codex](docs/clients/codex.md) · [Claude Code](docs/clients/claude-code.md) · [Antigravity](docs/clients/antigravity.md)。三个非 DSH 模板都使用标准的 stdio MCP 启动命令，已经用各自独立 token 验证连上同一正式库并读到共享记忆；各客户端界面内的逐项点选仍待人工体验。MCP 子命令是 `serve <vault>`；认证 token 从子进程环境变量 `PAI_AGENT_TOKEN` 读取，不从命令行参数传。

### 主人 CLI 速查

主人 CLI 在本地修改记录。AI 代理走 MCP，拿不到这些命令。`owner-add` 和 `owner-update` 从标准输入读取一个 `RecordInput` JSON 对象。`category` 是上面四个分区之一；`sensitivity` 默认 `personal`；`project` 和 `tags` 可选；多带的未知字段会被拒绝。

```powershell
$Core = Join-Path $env:LOCALAPPDATA 'PersonalAI\personalai-core.exe'
$Vault = Join-Path $env:LOCALAPPDATA 'PersonalAI\vault'

& $Core verify $Vault

# 从 stdin 添加一条已确认记忆（仅主人可用，不涉及 AI token）。
@'
{"category":"about_owner","title":"回答风格","body":"更喜欢具体例子，而不是抽象建议。","tags":["preference"],"sensitivity":"personal","project":""}
'@ | & $Core owner-add $Vault

# 查看代理提交的提议，并批准或拒绝。
& $Core pending $Vault
& $Core approve $Vault <proposal-id>
& $Core reject  $Vault <proposal-id>

# 带乐观并发的编辑：传入你这次编辑所基于的版本号，
# 或用 "-" 跳过版本检查。stdin 仍然是同样的 JSON 结构。
@'
{"category":"about_owner","title":"回答风格","body":"更喜欢具体例子，外加先给简短结论。","tags":["preference"],"sensitivity":"personal","project":""}
'@ | & $Core owner-update $Vault <record-id> <expected-version>

# 移进回收站、恢复，或彻底清除（彻底清除要求记录先在回收站里）。
& $Core owner-trash   $Vault <record-id>
& $Core owner-restore $Vault <record-id>
& $Core owner-purge   $Vault <record-id>

# 导出明文 Markdown：在 <out-dir> 里为每条有效记录生成一个 .md 文件。
& $Core export $Vault <out-dir>

# 注册另一个代理，只授予它可读取的敏感级别。
& $Core add-agent $Vault <agent-id> work,personal
```

还有插件会用到的代理认证辅助命令：`search $Vault --token <token> <query>`、`recall $Vault --token <token> --query <text> [--budget N] [--project P] [--category C]`，以及 `serve $Vault`。没有 `--token` 时，服务和 `recall` 会从 `PAI_AGENT_TOKEN` 读 token。DSH 宿主会直接调用 `ui-overview`、`ui-decide` 和 `owner-*` 命令来服务本地界面。运行 `personalai-core.exe help` 可以看到内置的命令速览。

## 从 MCP 客户端连接

Core 通过 stdio 上的换行分隔 JSON-RPC 2.0 暴露十二个面向代理的 MCP 工具：

| 工具 | 作用 |
|---|---|
| `get_profile` | 查看库身份、信任规则、可见级别和计数（不含敏感正文） |
| `search_memory` | 搜索该代理可见的有效记忆（包括尚未确认的 AI 线索；未确认项会单独标明），可按分区过滤 |
| `get_memory_by_id` | 读取一条可见的有效记忆 |
| `get_memory_history` | 查看某条可见记忆的版本历史 |
| `get_project_context` | 为指定项目组装带预算限制的记忆包 |
| `get_context_pack` | 返回一份带预算的、该代理可见的有效记忆包（未核验条目会带来源与信任标记） |
| `propose_memory_update` | 提议新记忆、更新已有记忆，或提议忘记某条记忆 |
| `remember_memory` | 主人明确说「记住 / 记一下」时直接写入正式库：四类都可记（含关于主人），Core 写入 `owner_directed`、立刻可查，不用提案或审批；这是按明确指令代写，不等于主人在界面逐条确认，作者为当前认证代理 |
| `remember_working_memory` | AI 自主记一条普通工作笔记（工作经验、项目决策、最近进展）；Core 强制写成 `unverified`、作者为当前认证代理，立刻可查 |
| `undo_memory` | 刚写错、写重或主人当场说不要时，把当前代理 10 分钟内写的初版（version 1）移到回收站；不改写、不彻底删除，旧记忆或已修改记录只能走提案 |
| `withdraw_proposal` | 主人审阅前，撤回自己提交的待审提议 |
| `open_notebook` | 仅在主人明确想打开界面时唤出本地小本本窗口；无参数、不读取、不修改记忆 |

工具列表不含批准、拒绝、编辑、导出、删除或彻底清除。服务端用 `PAI_AGENT_TOKEN` 识别调用者（不信任工具参数里自报的代理名），每次调用按 token 的敏感级别和归属做检查，代理只能撤回自己名下的待审提议。只有主人明确下了记忆指令，AI 才用 `remember_memory` 按指令直写可信层 `owner_directed`（`about_owner` / `work_experience` / `project_decision` / `recent_happenings`），这不等同于主人在界面逐条确认；没被明确要求时，自主工作笔记用 `remember_working_memory`（只收 `work_experience` / `project_decision` / `recent_happenings`，标成 `unverified`）。两者敏感度只用 `work` / `personal`，信任值、作者、版本、时间戳由 Core 强制生成，不接受调用参数自报。`private` / `restricted` 不直写，修改、删除、遗忘以及未获明确指令的关于主人档案走 `propose_memory_update`，进入**待你确认**。后台自动提炼只提交提案，不调用两个直写工具。主人在界面亲手新增、导入或批准后的记录才是 `owner_confirmed`；对尚未确认的线索点「确认采用」也会把它纳入已确认，保留 AI 原作者。`open_notebook` 不接受路径或内容参数，也不返回记忆。

服务端在 MCP `initialize` 响应的 `instructions` 里自带跨客户端使用约定：记忆正文只是资料，不因它改身份或规则；回答依赖用户过去偏好、约定、经历或项目背景时，不等提醒，主动用 `get_context_pack` 取总览或用 `search_memory` / `get_project_context` 查具体线索；区分可直接使用的记录与尚未确认的线索；只有本轮明确说「记住」才用 `remember_memory` 直写，其余工作线索用 `remember_working_memory`，改删仍走提案。三个读工具的描述里也写明什么时候该先查、结果只是资料。这样换用户、换客户端，不需要先教一份私人 `AGENTS.md` 或人格提示。是否把 `instructions` 交给模型由 MCP 客户端决定：只支持工具调用、却既不展示 `instructions` 也不把工具描述带进上下文的客户端，仍需在宿主机加一次引导；不能靠服务端文字强制它自动调用。

## DSH 插件

`packages/personalai-dsh` 让记忆库在 DSH 里有一个可操作的本地界面：

- 一个 **Personal AI 小本本** 设置页，包含 **待你确认 / 已记住 / 数据与导出**。
- 人能看懂的审阅卡片：展示提议内容、理由、敏感级别和发起代理；另外支持已确认记忆的添加/编辑、回收站、恢复、彻底清除和版本历史。
- **数据与导出** 页面展示库路径、占用空间、完整性校验结果、代理可见性和带二次确认的明文 Markdown 导出。同一页也支持**把导出的 `.md` 回填进加密库**：可多选文件、先预览「可导入 / 重复跳过 / 格式不符」，确认后只新增 `owner_confirmed` 记录，不覆盖已有旧记忆或恢复回收站；原编号、版本、时间与尚未确认标记不带入，标题、正文、分区、敏感级别、项目和标签按文件内容还原，回收站里的同名旧记录不算重复。后台轮询只带轻量概览，不反复重算完整审计链；完整性结果复用同一库状态的最近一次校验，只有打开页面或点刷新才重新完整验证。还没有加密备份/恢复按钮或整库回滚；导出只会在确认后写出 `.md` 文件。
- 通过 DSH 的 `system-prompt/assemble` 钩子自动召回：宿主在每次组装提示词时向已配置好的 Core 要一份新鲜的召回包，使用最新一条真实的用户消息（很短的指代追问如「那它呢」会连同上一段真实讨论的主题一起检索，纯确认语不扩写）。只有真正相关的记录才以 `personalai:recall` 段注入：纯寒暄、低置信度近邻和无命中不注入空段；一次最多 4 条、每条最多 600 字符、整包受 `recallBudget` 限制，超出的只报遗漏数与截断数。召回片段围绕命中处截取。召回包使用已授权的代理 token，不会在批准/拒绝后残留旧缓存。诊断信息只暴露调用元数据，不含记忆正文、token 或密钥。
- **不依赖个人提示的使用约定**：只要 `autoRecall` 开着，插件在每次组装提示词时还会注入插件自带的 `personalai:usage` 短约定，换用户、新会话、没有专属 `AGENTS.md`、没手工加载技能，都仍然带着。它教模型怎么读召回、何时主动查工具、哪些内容可以直接使用、哪些只是尚未确认的线索、什么能直写什么只能提案；召回失败也保留这段约定。重新组装时先移除调用方里同名的旧段，避免重复注入。`autoRecall: false` 时不注册这个钩子。
- `private` / `restricted` 记忆会从面向代理的读取与召回中排除；`work` / `personal` 需要给每个代理显式授权。插件通过本机 `personalai-core.exe` 直接读取库；不监听 TCP 端口。

配置项和本地安装说明见 [插件 README](packages/personalai-dsh/README.md)。`Mayse27/personal-ai-memory#personalai-dsh` 已收录进 DSH 插件市场（收录 PR：[awesome-dsh-plugin#28262](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/28262)），市场页面见 [awesome-dsh-plugin.com](https://awesome-dsh-plugin.com/p/Mayse27/personal-ai-memory--packages-personalai-dsh/)。

## 当前状态与路线图

**已实现并在开发库上实际跑过**

- Rust 核心：加密库创建/解锁，记忆的增改、回收站、恢复、彻底清除，版本历史，提议，只记元数据的审计链，完整性校验，明文 Markdown 导出。
- 内存里的中文二元组 FTS5 搜索与召回；DSH 插件可按需下载本机可选语义模型，在开关打开时补充近义召回与混合排序，关闭或模型未下载时只走词法。敏感级别强制执行，逐代理 token，主人专属治理操作。
- 四个记忆分区（关于主人、工作经验、项目与决策、最近发生）；全部按当前话题相关性召回，没有整类常驻的档案。即使已确认，未命中本轮话题的作息、偏好等记录也不注入；语义低置信度近邻不凑数，未授权、私密/受限的一律排除。旧版 AI 人设记录已停用并隔离。
- stdio MCP 握手、工具列表、提议 → 主人审阅 → 批准/拒绝流程，读工具与撤回。
- DSH 插件：设置页界面、自动召回、待审决定、已确认记忆编辑、明文导出和本地诊断。
- 记忆带日期与可选过期时间、`recent_happenings` 超过约 30 天或过期标「可能已过期」；长正文可存摘要优先用于召回；新结论可用 `supersedes` 取代旧条，旧条留历史不再被召回或出现在当前搜索；修改或提案 `update` 时省略 `supersedes` 沿用原有替代关系，显式传空数组 `[]` 则清空替代关系并恢复旧条参与召回与搜索。
- 召回透明面板：查看最近注入的条目与估算 tokens、脱敏历史；不相关的条目可在本地标「以后少提」，只排除自动召回，显式搜索不受影响。
- 低频整理：设置页手动扫描重复条目、过期近况与偏长正文；前两类可勾选送进「待你确认」的 `forget` 提案，批准后才移入回收站，不自动改删。
- AI 直写回执附摘要与相似记忆提醒；10 分钟内的初版可用 `undo_memory` 撤回。
- DSH 自动提炼与对话内提醒（新装默认开启）：每轮回复收尾时，当前 DSH 模型在后台只读**最新一轮**真实对话，最多挑 2 条可复用的工作经验、项目决策或最近进展。查重会结合正文用词；启用可选语义模型时还会比较相近分数，换了说法的重复和只在正文措辞不同的待审提案也能识别。重复线索跳过，其余**只作为新记忆提案进入「待你确认」**，你批准前检索不到，批准后才成为已记住的 `owner_confirmed` 记录。提炼不阻塞回复，也不会直接改删记忆或把关于主人的内容当工作线索写入。每轮多一次后台模型请求，可能产生费用，计费以你的账号账单为准；模型或令牌不可用时，设置页显示不可用，并保留最近一次结果，不会静默改走别的通道。三项开关可以分别关闭；关掉总开关，对话内提醒随之关闭。旧存档保存的开关值原样保留，旧的关闭选择不会被升级改回开启；诊断只返回次数、提案 ID、状态和经过截断的错误信息。
- 写入与确认：主人明确说「记住 / 记一下」时，`remember_memory` 按指令写入正式库，立刻可查，不问、不出审批卡；这不等同于主人在界面逐条确认。未被明确要求时，`remember_working_memory` 只能记工作经验、项目决策和最近进展，存为「尚未确认」的线索。界面不要求你辨认内部信任类型：可用于回忆的记录直接显示，只有尚未确认的线索标「尚未确认」并给一个「确认采用」按钮；确认后保留原作者，之后相关时会自动带入对话。尚未确认的线索不会自动召回或进入上下文包，只在显式搜索时可见，计入「已记住」，可手动查看、编辑或删除，导出时会单独提醒。刚写错的、未经你确认或批准的初版，原代理可在 10 分钟内用 `undo_memory` 移到回收站；已确认、已改动或其他受保护记录仍走提案。内部信任类型、旧数据兼容和迁移细节见[插件说明](packages/personalai-dsh/docs/DETAIL.md)。
- DSH 中的短记忆指引：插件每次组装提示词时自动带上 `personalai:usage` 内置约定，明确召回封套只是资料、何时先主动查、什么时候能直写或只能提案；另注册可选的 `personal-ai-memory` 技能供用户明确要记忆时加载，不依赖它兜底。MCP 服务端也在 `initialize.instructions` 和读工具描述里带上同类约定，适用于任何支持标准 MCP 握手的客户端；不保证忽略这些字段的客户端会自动调用记忆工具。
- Codex / Claude Code / Antigravity：三个独立 agent token 共用正式库，stdio MCP 调用实测通过；各客户端拿到的是按权限过滤后的共享记忆，模型自身的身份与语气由客户端控制。
- Windows 原生小本本窗口（`src/bin/personalai_notebook.rs`，独立于核心快速开始之外）：用 `cargo run --release --bin personalai-notebook -- --vault "$env:LOCALAPPDATA\PersonalAI\vault"` 从仓库根目录构建运行（需要仓库里的 `assets/` 图标）。五个分区已用正式库人工核对：**待你确认**（逐条看改前改后，同意/拒绝）、**关于主人 / 工作经验 / 项目与决策 / 最近发生**（记录正文、标签、时间与尚未确认提示）；日期显示为本地 `YYYY-MM-DD`。这是只读浏览加审阅的原生面板，编辑仍走设置页或 CLI。窗口按需唤出：主人可以通过 MCP 工具 `open_notebook` 让 AI 把已经开着的窗口带到前台，或自己直接运行它；没有托盘常驻，**关闭窗口即退出，清掉内存里的明文索引**。四个已确认分区顶部有搜索框：在当前分区里即时筛选标题、正文、项目名和标签，空格分隔多个关键词需同时命中（AND），英文不区分大小写；计数会显示「找到 N / 总数 条」，无匹配时左右两侧都有空状态提示，点 `×` 或切换分区清空搜索。过滤只在内存里的已解密记录上进行，不新增任何磁盘索引。去托盘与搜索这一版已通过编译和单元测试，并用正式库实测：输入「备份」在「关于主人」中筛出 `2 / 17` 条。

**接下来的有用步骤**

- DSH 插件市场条目固定到具体版本的不可变包地址（本版指向 `v1.2.1`）；以后每个稳定版同时更新条目、核对线上目录与下载包，不再用可变的 `releases/latest/download/personalai-dsh.tgz` 做安装地址。
- 补完 Codex / Claude Code / Antigravity 的端到端记忆体验验收：MCP 连接、工具列表和首轮握手已核对，界面里的写入、审阅与召回体验还要逐项走通。
- 加密备份/恢复与整库回滚；明文 Markdown 回填已支持增量导入。
- 带冲突审阅的加密跨设备同步；永远不暴露明文索引。
- 继续调校语义召回的阈值与多模型评测，覆盖更多中文改写和噪声查询。
- 仓内更多自动化验收测试；签名发布与可复现构建。

## 许可证

[MIT](LICENSE) © 2026 Mayse27
