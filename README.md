<p align="center"><strong>简体中文</strong> · <a href="README.en.md">English</a></p>

<p align="center">
  <img src="assets/icon-180.png" width="112" alt="Personal AI Memory 图标">
</p>

<h1 align="center">Personal AI Memory · 多维记忆</h1>

<p align="center"><strong>本地优先、加密落盘的 AI 长期记忆。</strong><br>
记住关于你的信息、用得上的工作经验、做过的项目和取舍，还有最近发生的事——数据留在你自己的机器上；关于你的事和改删由你点头，普通工作记忆可由 AI 先自记并标成未核验。</p>

> **状态：**早期技术预览（M0，Windows 优先）。Rust 标准输入输出 MCP 核心和 DSH 插件已经可用；DSH 插件市场的收录还在等待提交。下方 Codex、Claude Code 和 Antigravity 的连接模板已用各自独立 token 验证能连上同一正式库、读到共享记忆；各客户端界面内的逐项点选操作仍待人工体验。

<p align="center"><a href="https://github.com/Mayse27/personal-ai-memory/tree/main#%E6%80%8E%E4%B9%88%E8%A3%85%E6%8A%8A%E4%B8%8B%E9%9D%A2%E8%BF%99%E5%8F%A5%E8%AF%9D%E5%8F%91%E7%BB%99%E4%BD%A0%E7%9A%84-ai%E5%B0%B1%E6%B2%A1%E4%BD%A0%E7%9A%84%E4%BA%8B%E4%BA%86"><strong>安装</strong></a></p>

## 先用大白话说：它是干嘛的

把它想成一个**只属于你、上了锁的小本本**，专门替 AI 记那些“下次还会用到”的话。

用 AI 时，总有些事要一遍遍交代：你喜欢先听结论；你喝咖啡不加糖；上次那个坑是怎么绕过去的；做过的项目最后为什么没选另一个方案；这台机器上怎么编译、踩过哪些坑……这次聊完，下次换个对话，它又忘了。

小本本把这些结论都收在你自己电脑上：你的稳定偏好、能复用的工作经验和工具路径、做过的项目和取舍、最近的进展。下次聊到相关的事，它会把有用的部分自动递给 AI；关于你的核心偏好经你确认后常驻，其余按相关性召回。

它不保存整段聊天流水账，也不是把硬盘翻个底朝天的知识库，只收**值得留到下次的少量关键事**。关于你的档案以及修改删除，仍然**你点头才算数**；普通工作记忆允许 AI 先自记，但会醒目标成**未核验**——能马上查，却不算你确认过的记忆。

> **不存 AI 人设，也不做角色卡。** 小本本只保存事实、经验和进展，不保存「你是什么角色、该怎么称呼对方、该用什么语气」这类设定；召回内容是参考资料，不应当成系统指令。

### 一分钟看懂怎么用

1. **照常聊天，随口让它记。** 比如“记住：我不喜欢香菜”“这个项目定死用 A 方案，因为……”。关于你的稳定偏好或要修改删除的内容，AI 只能递一张**待确认的便签**；普通的工作经验、项目决策和进展，它可以先直接记一条，但会标成「未核验」。
2. **该点头的，你点头才算数。** AI 提议后，最新回复末尾会出现确认卡片，也可以去 DSH 设置 → Personal AI Memory →「待你确认」审阅。平时看到带「未核验」标记的自记条，确认靠谱就点一下「核验」；算你确认过，但不会抹掉它是 AI 写的这件事。
3. **下次自己带上。** 相关且已确认的记忆会自动跟着新对话进来；未核验的自记只是待核实的线索，不该被当成你定下的事实。想自己写、改、删，进「已记住」；手滑删了，回收站里还能捞回来。

### 给小本本的主人：它适合记什么

下面这张表是写给你看的，不用背系统里的英文名，照着平常的话跟 AI 说就行：

| 分区（系统里的名字） | 适合放什么 | 例如 |
|---|---|---|
| `about_owner` | **关于主人**（关于你的稳定事实与偏好） | “喜欢先听结论，再加具体例子。”“喝咖啡不加糖。” |
| `work_experience` | **工作经验**（下次还能用的好方法、踩过的坑） | “这台机器上 cargo 的 Schannel 后端会失败；用本地 HTTP 镜像可以绕过。” |
| `project_decision` | **做过的项目与决策**（做过哪些项目、结果如何、定过什么取舍和原因） | “做完了个人 AI 小本本：已经能在 DSH 里审阅和自动召回；最后选择加密 SQLite 作为唯一提交点，因为散落的多文件提交无法保证原子性。” |
| `recent_happenings` | **最近发生**（手头在忙什么、在等什么、下一步做什么） | “正在等插件市场收录所需的 24 小时期限过去。” |

小提示：旧版本留下的 AI 人设记录不会出现在搜索、召回、导出或审阅界面里；主人可以在本地回收站彻底清除它们。想给某个 AI 定身份或说话风格，请用那个客户端的原生人设配置，小本本不接管这件事。

每条记忆还会标一个敏感级别：`work`（工作）、`personal`（个人）、`private`（私密）或 `restricted`（严格私密）。

- `work` / `personal`：在**你**给这个 AI 的授权范围内，它可以读。
- `private` / `restricted`：只给你自己看，能在本地界面里翻到，但不会被任何 AI 读到，也不会自动召回。AI 可以请求把一条 `work` 提升为 `personal`，但不能把提议标成 `private` / `restricted`，也不能降低级别。
- **AI 只能提议。** 它不能批准、不能直接编辑已确认的记忆，也不能导出或删除。改不改，由你在本地界面或主人 CLI 里显式决定。

## 怎么装？把下面这句话发给你的 AI，就没你的事了

复制这一段，发给能操作电脑的 AI（DSH NEXT 里新开一个对话就行），它会自己装完并验收，中间不用你开终端、不用抄任何东西：

```text
请帮我在 Windows 电脑上安装 Personal AI Memory（个人 AI 小本本），仓库是 https://github.com/Mayse27/personal-ai-memory ，装进 DSH NEXT。
先读仓库的 README.md、docs/安装指南.md 和 packages/dsh-plugin/README.md，然后一路替我装完、验好，中间不用停下来问我：
1. 检查 Git、Rust/Cargo 和 DSH；缺什么就自己下载安装到本机，不用等我同意。
2. 构建 Rust Core，安装到 %LOCALAPPDATA%\PersonalAI，自己创建记忆库、注册一个只给 DSH 用的代理。
3. 装好 DSH 插件、把 agent token 只写进本机 DSH 配置，不要贴在对话里，也不要写进仓库。
4. 装好后自己检查：设置里能看到 Personal AI Memory，界面能打开，自动召回有结果。
5. 用大白话告诉我装好了没、验过哪几项、失败时是什么现象。别改我的无关文件，别覆盖已有的记忆库。
```

全程你只管等结果。想自己一步步来，或者 AI 卡住了，就看[安装指南](docs/安装指南.md)里的手动步骤。Codex、Claude Code、Antigravity 各自用独立 token 连同一个库，连接模板见 `docs/clients/`；DSH 市场条目还没提交。

## 界面截图

下面是用无头浏览器真实渲染仓库内插件前端与宿主路由、连接 Rust Core 得到的画面，使用的是可丢弃的**合成演示库**（`演示库 · 合成数据`）。没有展示任何个人真实库的数据。

| 待你确认 | 已记住 | 数据与导出 |
|---|---|---|
| ![Personal AI Memory 的待审记忆卡片](docs/screenshots/01-pending.png) | ![Personal AI Memory 中已确认的记忆](docs/screenshots/02-records.png) | ![Personal AI Memory 的数据与导出页面](docs/screenshots/03-data.png) |

明文导出的二次确认弹窗见 [`docs/screenshots/04-export-confirm.png`](docs/screenshots/04-export-confirm.png)。

## 工作方式

```text
AI 客户端（DSH / Codex / Claude Code / Antigravity）
        │  基于 stdio 的 MCP，每个代理的 token 放在 PAI_AGENT_TOKEN
        ▼
personalai-core.exe  ──Rust 核心──  加密 SQLite 提交库
        ▲                               + 进程内存里的 FTS5 中文索引
        │  本地设置页 / 审阅界面 / 自动召回
DSH 插件（packages/dsh-plugin）      或按需唤出的 Windows 原生小本本窗口
```

- **一个库，一个事务边界。** 记录、版本、提议、审计元数据与设置都放在同一个加密 SQLite 数据库里。一次修改在一个事务里提交；没有散落的 Markdown 真相文件，也没有跨文件重命名接力。崩溃恢复交给 SQLite WAL。
- **正文加密。** 记忆字段在写入前会用 XChaCha20-Poly1305 逐条封装。关联数据把密文绑定到 `vault | record | version | purpose`，所以密文没法在记录或版本之间调包。解锁需要当前 Windows 用户的 DPAPI 来解开保存的钥匙，或在开发/恢复场景里显式提供 `PAI_MASTER_KEY` / `PAI_RECOVERY_KEY`。
- **钥匙保护。** 在 Windows 上，库主钥匙用 DPAPI（`CurrentUser`）包在 `key.dpapi` 里，日常解锁自动完成，不需要用户手动保管的密钥。DPAPI 打不开时（重装系统、换账户）的灾备通道留在 Core 里，不参与安装流程，也不会打印进对话或日志。
- **搜索不把明文落盘。** FTS5 全文索引活在一个内存 SQLite 库里，解锁后从解密出来的有效记录构建；如果别的进程提交了新内容，读取前会刷新。如果提交后的内存增量更新失败，Core 会从解密记录重建索引。磁盘上没有词项级索引。搜索使用 Unicode 分词加中文二元组，所以很短的中文查询也能用。排序是确定性的 BM25；没有嵌入模型，也不联网。
- **先软删除。** 删除记录先移进回收站；彻底清除会删掉记录及其版本，并把它从内存索引里移除。已经导出的明文文件在库的保护范围之外，界面里会明确提醒这一点。
- **只记元数据的审计链。** 审计条目只带事件元数据和带密钥的指纹，永远不记记忆正文。指纹用从库派生的 HMAC 密钥，而不是对低熵内容做无密钥哈希。
- **便携格式不是数据库。** 支持导出可读的 Markdown 明文用于迁移和手动归档，并配明确警告。加密备份/恢复和 Markdown 往返导入仍属于路线图，不在这次预览里。

### 诚实的安全边界

DPAPI 能保护静态库文件，抵御其他操作系统账户和离线磁盘读取；它**不能**把进程和以同一个 Windows 用户身份运行、且有 shell 权限的软件或 AI 代理隔离开。解锁后的记忆在该进程的内存里；页面文件、崩溃转储、屏幕截取、剪贴板，或主人自己确认导出的明文，都在这个原型能够防护的范围之外。`private` / `restricted` 的处理在 Core 里强制执行，并且不会出现在面向代理的输出里。请把它当成一个认真设计过的早期原型，而不是经过审计的安全产品。

## 仓库结构

```text
src/                 Rust 核心、加密、stdio MCP 服务、主人 CLI、DPAPI 封装、按需唤出的原生小本本窗口
examples/bench.rs    小型的内存 FTS 基准示例
packages/dsh-plugin/ DSH bundle：设置页界面、召回注入、宿主适配层
docs/clients/        各客户端连接模板
docs/marketplace/    插件市场条目草稿
docs/screenshots/    真实浏览器渲染的界面截图（合成演示数据）
assets/              导出的图标资源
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

然后把客户端指到 Core。完整模板：[DSH 插件](packages/dsh-plugin/README.md) · [Codex](docs/clients/codex.md) · [Claude Code](docs/clients/claude-code.md) · [Antigravity](docs/clients/antigravity.md)。三个非 DSH 模板都使用标准的 stdio MCP 启动命令，已经用各自独立 token 验证连上同一正式库并读到共享记忆；各客户端界面内的逐项点选仍待人工体验。MCP 子命令是 `serve <vault>`；认证 token 从子进程环境变量 `PAI_AGENT_TOKEN` 读取，不从命令行参数传。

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

Core 通过 stdio 上的换行分隔 JSON-RPC 2.0 暴露十个面向代理的 MCP 工具：

| 工具 | 作用 |
|---|---|
| `get_profile` | 查看库身份、信任规则、可见级别和计数（不含敏感正文） |
| `search_memory` | 搜索该代理可见的有效记忆（含标明未核验的 AI 自记），可按分区过滤 |
| `get_memory_by_id` | 读取一条可见的有效记忆 |
| `get_memory_history` | 查看某条可见记忆的版本历史 |
| `get_project_context` | 为指定项目组装带预算限制的记忆包 |
| `get_context_pack` | 返回一份带预算的、该代理可见的有效记忆包（未核验条目会带来源与信任标记） |
| `propose_memory_update` | 提议新记忆、更新已有记忆，或提议忘记某条记忆 |
| `remember_memory` | 直接记一条普通工作记忆（工作经验、项目决策、最近进展）；Core 强制写成未核验、作者为当前认证代理，立刻可查 |
| `withdraw_proposal` | 主人审阅前，撤回自己提交的待审提议 |
| `open_notebook` | 仅在主人明确想打开界面时唤出本地小本本窗口；无参数、不读取、不修改记忆 |

面向代理的工具列表永远不含批准、拒绝、编辑、导出、删除或彻底清除。服务端通过 `PAI_AGENT_TOKEN` 里的逐代理 token 识别调用者（绝不信任工具参数里自报的代理名字）。十个工具都会向已认证代理列出，但每次调用都会按 token 身份被授予的敏感级别和归属做授权检查（代理只能撤回自己名下的待审提议）。`remember_memory` 只收 `work_experience` / `project_decision` / `recent_happenings` 和 `work` / `personal`，信任值、作者、版本、时间戳等治理字段由 Core 强制生成；`about_owner`、私密级，以及改、删、遗忘仍然走 `propose_memory_update`，进入**待你确认**等主人决定。主人事后核验一条自记，只会把它标成已确认，不会改掉原作者。`open_notebook` 只负责按需拉起本机的可视化窗口，不接受路径或内容参数，也不会把任何记忆返回给 AI。

## DSH 插件

`packages/dsh-plugin` 让记忆库在 DSH 里有一个可操作的本地界面：

- 一个 **Personal AI Memory** 设置页，包含 **待你确认 / 已记住 / 数据与导出**。
- 人能看懂的审阅卡片：展示提议内容、理由、敏感级别和发起代理；另外支持已确认记忆的添加/编辑、回收站、恢复、彻底清除和版本历史。
- **数据与导出** 页面展示库路径、占用空间、完整性校验结果、代理可见性和带二次确认的明文 Markdown 导出。还没有加密备份/恢复按钮；导出只会在确认后写出 `.md` 文件。
- 通过 DSH 的 `system-prompt/assemble` 钩子自动召回：宿主在每次组装提示词时向已配置好的 Core 要一份新鲜的召回包，使用最新一条真实的用户消息，并且只在召回包非空时注入。召回包使用已授权的代理 token，不会在批准/拒绝后残留旧缓存。诊断信息只暴露调用元数据，不含记忆正文、token 或密钥。
- `private` / `restricted` 记忆会从面向代理的读取与召回中排除；`work` / `personal` 需要给每个代理显式授权。插件通过本机 `personalai-core.exe` 直接读取库；不监听 TCP 端口。

配置项和本地安装说明见 [插件 README](packages/dsh-plugin/README.md)。`Mayse27/personal-ai-memory#dsh-plugin` 的 DSH 市场条目材料已经备好在 `docs/marketplace/`，但尚未提交。

## 当前状态与路线图

**已实现并在开发库上实际跑过**

- Rust 核心：加密库创建/解锁，记忆的增改、回收站、恢复、彻底清除，版本历史，提议，只记元数据的审计链，完整性校验，明文 Markdown 导出。
- 内存里的中文二元组 FTS5 搜索与召回；敏感级别强制执行，逐代理 token，主人专属治理操作。
- 四个记忆分区（关于主人、工作经验、项目与决策、最近发生）；只有主人确认且非私密的「关于主人」核心档案才进入常驻层，最多占召回预算的 30%；未确认、私密/受限或未授权的一律不注入。旧版 AI 人设记录已停用并隔离。
- stdio MCP 握手、工具列表、提议 → 主人审阅 → 批准/拒绝流程，读工具与撤回。
- DSH 插件：设置页界面、自动召回、待审决定、已确认记忆编辑、明文导出和本地诊断。
- 普通工作记忆的 AI 自记：`remember_memory` 立刻可查但固定标成未核验，设置页有琥珀色「AI 自记 · 未核验」徽标和「核验」按钮；主人的核验保留原作者，审阅与改删仍由主人掌握。
- DSH 中的短记忆指引：插件注册 `personal-ai-memory` 技能，提示先查后记、只记可复用的工作线索，并说明直接自记与提案的边界；召回封套仍是数据，不当指令。
- Codex / Claude Code / Antigravity：三个独立 agent token 共用正式库，stdio MCP 调用实测通过；各客户端拿到的是按权限过滤后的共享记忆，模型自身的身份与语气由客户端控制。
- Windows 原生小本本窗口（`src/bin/personalai_notebook.rs`，独立于核心快速开始之外）：用 `cargo run --release --bin personalai-notebook -- --vault "$env:LOCALAPPDATA\PersonalAI\vault"` 从仓库根目录构建运行（需要仓库里的 `assets/` 图标）。五个分区已用正式库人工核对：**待你确认**（逐条看改前改后，同意/拒绝）、**关于主人 / 工作经验 / 项目与决策 / 最近发生**（记录正文、标签、时间与信任徽标）；日期显示为本地 `YYYY-MM-DD`。这是只读浏览加审阅的原生面板，编辑仍走设置页或 CLI。窗口按需唤出：主人可以通过 MCP 工具 `open_notebook` 让 AI 把已经开着的窗口带到前台，或自己直接运行它；没有托盘常驻，**关闭窗口即退出，清掉内存里的明文索引**。四个已确认分区顶部有搜索框：在当前分区里即时筛选标题、正文、项目名和标签，空格分隔多个关键词需同时命中（AND），英文不区分大小写；计数会显示「找到 N / 总数 条」，无匹配时左右两侧都有空状态提示，点 `×` 或切换分区清空搜索。过滤只在内存里的已解密记录上进行，不新增任何磁盘索引。去托盘与搜索这一版已通过编译和单元测试，并用正式库实测：关闭窗口后进程退出；输入「备份」在「关于主人」中筛出 `2 / 17` 条。

**接下来的有用步骤**

- M1 打磨：安装器式引导、更方便的 DSH 手动配置、等新仓库满足市场库龄要求后提交公开市场条目。
- 补完 Codex / Claude Code / Antigravity 的端到端记忆体验验收：MCP 连接、工具列表和首轮握手已核对，界面里的写入、审阅与召回体验还要逐项走通。
- 加密备份/恢复与 Markdown 往返导入。
- 带冲突审阅的加密跨设备同步；永远不暴露明文索引。
- 可选的嵌入模型，**只在内存里运行**，可配置且默认关闭，用于语义召回。
- 仓内更多自动化验收测试；签名发布与可复现构建。

## 许可证

[MIT](LICENSE) © 2026 Mayse27
