<p align="center"><strong>简体中文</strong> · <a href="README.en.md">English</a></p>

<p align="center">
  <img src="assets/icon-180.png" width="112" alt="Personal AI Memory 图标">
</p>

<h1 align="center">Personal AI Memory · 多维记忆</h1>

<p align="center"><strong>本地优先、加密落盘的 AI 长期记忆。</strong><br>
记住关于你的画像、用得上的工作经验、项目里的决定和最近发生的事——数据留在你自己的机器上，只有在你点头后才交给 AI。</p>

> **状态：**早期技术预览（M0，Windows 优先）。Rust 标准输入输出 MCP 核心和 DSH 插件已经可用；DSH 插件市场的收录还在等待提交。下面附带了 Codex、Claude Code 和 Antigravity 的连接模板，但目前只有 DSH 插件做了端到端验证。

## 界面截图

下面是用无头浏览器真实渲染仓库内插件前端与宿主路由、连接 Rust Core 得到的画面，使用的是可丢弃的**合成演示库**（`演示库 · 合成数据`）。没有展示任何个人真实库的数据。

| 待你确认 | 已记住 | 数据与导出 |
|---|---|---|
| ![Personal AI Memory 的待审记忆卡片](docs/screenshots/01-pending.png) | ![Personal AI Memory 中已确认的记忆](docs/screenshots/02-records.png) | ![Personal AI Memory 的数据与导出页面](docs/screenshots/03-data.png) |

明文导出的二次确认弹窗见 [`docs/screenshots/04-export-confirm.png`](docs/screenshots/04-export-confirm.png)。

## 它记住什么

Personal AI Memory 不是另一个文档文件夹，也不是把整个知识库爬一遍的工具。它记住的是那些**值得带进下一场对话的少量关键事**：

| 分区 | 适合放什么 | 示例 |
|---|---|---|
| `about_owner` | 关于你的稳定事实与偏好 | “喜欢直接给结论，外加具体例子。” |
| `work_experience` | 可以复用的工作经验 | “这台机器上 cargo 的 Schannel 后端会失败；用本地 HTTP 镜像可以绕过。” |
| `project_decision` | 项目里的决定和原因 | “记忆库用一个加密 SQLite 作为唯一提交点。” |
| `recent_happenings` | 最近发生的事和后续待办 | “正在等插件市场收录所需的 24 小时期限过去。” |

每条记忆还有一个敏感级别：`work`、`personal`、`private` 或 `restricted`。

- `work` / `personal`：在主人授予的级别范围内，可由已授权的 AI 代理读取。
- `private` / `restricted`：只属于你，能在本地界面看到，但不会出现在任何面向代理的读取结果或自动召回里。AI 可以把 `work` 提议提升为 `personal`，但不能把提议标成 `private` / `restricted`，也不能降低敏感级别。
- AI 代理只能**提议**修改，不能批准、不能直接编辑已确认记忆，也不能导出或删除。已确认的记忆只能由你本人在本地界面或主人 CLI 里显式操作来改变。

## 工作方式

```text
AI 客户端（DSH / Codex / Claude Code / Antigravity）
        │  基于 stdio 的 MCP，每个代理的 token 放在 PAI_AGENT_TOKEN
        ▼
personalai-core.exe  ──Rust 核心──  加密 SQLite 提交库
        ▲                               + 进程内存里的 FTS5 中文索引
        │  本地设置页 / 审阅界面 / 自动召回
DSH 插件（packages/dsh-plugin）      或实验性的 Windows 托盘程序
```

- **一个库，一个事务边界。** 记录、版本、提议、审计元数据与设置都放在同一个加密 SQLite 数据库里。一次修改在一个事务里提交；没有散落的 Markdown 真相文件，也没有跨文件重命名接力。崩溃恢复交给 SQLite WAL。
- **正文加密。** 记忆字段在写入前会用 XChaCha20-Poly1305 逐条封装。关联数据把密文绑定到 `vault | record | version | purpose`，所以密文没法在记录或版本之间调包。解锁需要当前 Windows 用户的 DPAPI 来解开保存的钥匙，或在开发/恢复场景里显式提供 `PAI_MASTER_KEY` / `PAI_RECOVERY_KEY`。
- **钥匙保护。** 在 Windows 上，库主钥匙用 DPAPI（`CurrentUser`）包在 `key.dpapi` 里。创建库时只打印一次可抄写的恢复密钥；请离线保存，别把它贴进 AI 聊天。当前预览没有应用内重新查看或轮换恢复密钥的命令——创建时记得存好。
- **搜索不把明文落盘。** FTS5 全文索引活在一个内存 SQLite 库里，解锁后从解密出来的有效记录构建；如果别的进程提交了新内容，读取前会刷新。如果提交后的内存增量更新失败，Core 会从解密记录重建索引。磁盘上没有词项级索引。搜索使用 Unicode 分词加中文二元组，所以很短的中文查询也能用。排序是确定性的 BM25；没有嵌入模型，也不联网。
- **先软删除。** 删除记录先移进回收站；彻底清除会删掉记录及其版本，并把它从内存索引里移除。已经导出的明文文件在库的保护范围之外，界面里会明确提醒这一点。
- **只记元数据的审计链。** 审计条目只带事件元数据和带密钥的指纹，永远不记记忆正文。指纹用从库派生的 HMAC 密钥，而不是对低熵内容做无密钥哈希。
- **便携格式不是数据库。** 支持导出可读的 Markdown 明文用于迁移和手动归档，并配明确警告。加密备份/恢复和 Markdown 往返导入仍属于路线图，不在这次预览里。

### 诚实的安全边界

DPAPI 能保护静态库文件，抵御其他操作系统账户和离线磁盘读取；它**不能**把进程和以同一个 Windows 用户身份运行、且有 shell 权限的软件或 AI 代理隔离开。解锁后的记忆在该进程的内存里；页面文件、崩溃转储、屏幕截取、剪贴板，或主人自己确认导出的明文，都在这个原型能够防护的范围之外。`private` / `restricted` 的处理在 Core 里强制执行，并且不会出现在面向代理的输出里。请把它当成一个认真设计过的早期原型，而不是经过审计的安全产品。

## 仓库结构

```text
src/                 Rust 核心、加密、stdio MCP 服务、主人 CLI、DPAPI 封装、实验性托盘程序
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

# 创建记忆库。把最后打印的恢复密钥保存到离线的地方。
& (Join-Path $App 'personalai-core.exe') init $Vault

# 给每个 AI 客户端注册一个独立代理身份。把各自的一次性 token 只放进
# 那个客户端的本机 MCP 配置，永远不要放进本仓库。
& (Join-Path $App 'personalai-core.exe') add-agent $Vault dsh work,personal
```

然后把客户端指到 Core。完整模板：[DSH 插件](packages/dsh-plugin/README.md) · [Codex](docs/clients/codex.md) · [Claude Code](docs/clients/claude-code.md) · [Antigravity](docs/clients/antigravity.md)。三个非 DSH 模板都使用标准的 stdio MCP 启动命令，尚未经过真实客户端验证。MCP 子命令是 `serve <vault>`；认证 token 从子进程环境变量 `PAI_AGENT_TOKEN` 读取，不从命令行参数传。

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

Core 通过 stdio 上的换行分隔 JSON-RPC 2.0 暴露八个面向代理的 MCP 工具：

| 工具 | 作用 |
|---|---|
| `get_profile` | 查看库身份、信任规则、可见级别和计数（不含敏感正文） |
| `search_memory` | 搜索该代理可见的已确认记忆，可按分区过滤 |
| `get_memory_by_id` | 读取一条可见的有效记忆 |
| `get_memory_history` | 查看某条可见记忆的版本历史 |
| `get_project_context` | 为指定项目组装带预算限制的记忆包 |
| `get_context_pack` | 返回一份带预算的、该代理可见的已确认记忆包 |
| `propose_memory_update` | 提议新记忆、更新已有记忆，或提议忘记某条记忆 |
| `withdraw_proposal` | 主人审阅前，撤回自己提交的待审提议 |

面向代理的工具列表永远不含批准、拒绝、编辑、导出、删除或彻底清除。服务端通过 `PAI_AGENT_TOKEN` 里的逐代理 token 识别调用者（绝不信任工具参数里自报的代理名字）。八个读/提议工具都会向已认证代理列出，但每次调用都会按 token 身份被授予的敏感级别和归属做授权检查（代理只能撤回自己名下的待审提议）。新提议进入记忆界面的**待你确认**页签，等主人显式决定。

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
- stdio MCP 握手、工具列表、提议 → 主人审阅 → 批准/拒绝流程，读工具与撤回。
- DSH 插件：设置页界面、自动召回、待审决定、已确认记忆编辑、明文导出和本地诊断。
- 实验性的 Windows 托盘程序（`src/bin/personalai_tray.rs`，独立于核心快速开始之外）：系统托盘菜单加原生记忆窗口，用 `--bin personalai-tray` 构建。从仓库根目录运行 `cargo run --release --bin personalai-tray -- --vault "$env:LOCALAPPDATA\PersonalAI\vault"`，这样它才能找到 `assets/`；托盘不在已验证的 MCP/插件路径里，图标和文案还在打磨。

**接下来的有用步骤**

- M1 打磨：安装器式引导、更方便的 DSH 手动配置、等新仓库满足市场库龄要求后提交公开市场条目。
- 对 Codex、Claude Code 和 Antigravity 模板做端到端验证（目前尚未实测）。
- 加密备份/恢复与 Markdown 往返导入。
- 带冲突审阅的加密跨设备同步；永远不暴露明文索引。
- 可选的嵌入模型，**只在内存里运行**，可配置且默认关闭，用于语义召回。
- 仓内更多自动化验收测试；签名发布与可复现构建。

## 许可证

[MIT](LICENSE) © 2026 Mayse27
