# Personal AI 开发与发版速查

给后续修改本仓库的 agent 和协作者。先读这份，再按任务看 `src/`，别每次从架构猜起。项目以当前源码、测试和 GitHub Release 为准。

## 先守边界

- 仓库：`D:\DSH\工作区\personal-ai-memory`，远端 `Mayse27/personal-ai-memory`，主分支 `main`。
- 改已有文件、配置或正式记忆库前先备份。备份放 `backups/` 或 `target/` 的新目录，保留旧备份，删除前先问主人。正式库备份优先用 SQLite online backup API，别在插件运行时直接拷 `vault.db`。
- 不打印、不提交 `.dsh-agent.token`、恢复密钥、GitHub token。凭据从本机本地存储读取，只在进程内使用。
- 主人的正式库在 `%LOCALAPPDATA%\PersonalAI\vault`。修改插件源码、测试独立样本和给主人正式库写记录是三件事；只有主人明确说“记住 / 记一下”或明确要求改库时才动正式库。
- 主人已验收的版本、`target/` 下旧构建和 `backups/` 都别清。本地可以另开输出目录重建同版本做验证，但那份只能留在本地，不能再发布或替换线上资产。

## 代码地图

| 位置 | 管什么 |
| --- | --- |
| `src/core.rs` | Rust 核心 `Vault`：加密记录、记忆可信层、提案、审计、搜索召回、上下文包。改写入契约先看这里。 |
| `src/mcp.rs` | MCP `tool_defs()` 与 `call_tool()`。工具 schema、描述、初始化 instructions 和路由都在这里；增删工具后同步测试。 |
| `src/main.rs` | CLI 入口：`init`、`add-agent`、`remember`、`remember-confirmed`、`propose`、`search`、`recall`、`verify`、`serve` 等。 |
| `src/bin/personalai_notebook.rs` | Windows 原生小本本（`personalai-notebook.exe`）。 |
| `packages/personalai-dsh/index.js` | DSH 插件后端、本地 agent 令牌供给、`MEMORY_SKILL_CONTENT` 技能说明、工具注册与 HTTP 设置接口。 |
| `packages/personalai-dsh/client.js` | DSH 设置页 / 小本本界面。 |
| `packages/personalai-dsh/bin/personalai-core.exe` | 插件打包携带的核心二进制，Git 跟踪。核心改动后必须重新构建并复制到这里，否则插件包还在带旧内核。 |
| `installer/PersonalAISetup.cs` | Windows 一键安装包，读取内嵌 `core.gz`、`notebook.gz`、`personalai.ico`。版本号在源码里。 |
| `docs/marketplace/personalai-dsh-entry.yml` | 插件目录条目，版本 / 包地址跟随 Release。 |
| `docs/安装指南.md`、根 `README.md`、`README.en.md`、包内 `README.md`、`docs/DETAIL.md` | 写入契约、工具名或版本变化时逐个查旧口径，别只改代码注释。 |

Rust 版本在根 `Cargo.toml` 与 `Cargo.lock`，插件版本在 `packages/personalai-dsh/package.json` 和 `package-lock.json`（若有），安装器版本在 `installer/PersonalAISetup.cs`。发版先 `grep` 核对这些位置，不能只看一个文件。

## 当前工具契约（v1.2.0 后的信任拆分）

| 入口 | Core 调用 | 可信层 | 受理范围 |
| --- | --- | --- | --- |
| 主人界面新增/导入、逐一批准，或主人调用 `owner_add` / `owner_update` | `Vault::owner_*` / `Vault::decide` | `trust=owner_confirmed`，仅这些路径代表主人亲手确认或批准 | 四类 |
| MCP `remember_memory`（仅本轮主人明确说「记住/记一下」） | `Vault::remember_confirmed` | `trust=owner_directed`，`status=active`，`version=1`，立即检索/召回，无提案、无审批卡；是主人指令代写，**不等于界面逐条确认或 Core 独立验证授权** | `about_owner`、`work_experience`、`project_decision`、`recent_happenings` |
| MCP `remember_working_memory` | `Vault::remember` | `unverified` | 只收 `work_experience`、`project_decision`、`recent_happenings`，拒绝 `about_owner` |
| CLI `remember-confirmed` | `Vault::remember_confirmed` | `owner_directed` | stdin 传 `RecordInput` JSON，与 MCP 明确指令入口一致 |
| CLI `remember` | `Vault::remember` | `unverified` | 自主工作笔记，旧脚本兼容入口 |

旧版 `user_confirmed` 原值保留、仍算可信记忆，但来源无法区分，不能补写成新的 `owner_confirmed`。自动召回、`get_context_pack` 与 `get_project_context` 只使用可信记录（`owner_confirmed`、`owner_directed` 和兼容的旧 `user_confirmed`）；`unverified` 只允许在显式 `search_memory` / `get_memory_by_id` 查看。代理写入口由 Core 强制 `sensitivity` 只能是 `work` / `personal`，并通过代理 scope；`private` / `restricted`、`trust` / `version` / `status` / `proposed_by` 等治理字段不接受调用方伪造。修改、删除、遗忘仍走 `propose_memory_update` 等主人确认。MCP 描述与技能文案只允许在「本轮主人明确要求记住」时调用 `remember_memory`，不能因为聊天里出现主人信息就自行当作档案。`undo_memory` 只能把本代理 10 分钟内、未经主人确认或批准、未改动的 v1 `owner_directed` / `unverified` 记录移到回收站；不能撤 `owner_confirmed` 或旧 `user_confirmed`。`supersedes` 在 `RecordInput` 与 `ProposalStored` 中是 `Option<Vec<String>>`：`None`（JSON 省略字段）在 `owner_update` 和提案 `update` 里表示沿用原记录的替代关系，`Some([])`（传空数组 `[]`）表示清空替代关系，`Some(ids)` 表示替换为新列表；MCP `propose_memory_update` schema 已暴露 `supersedes`，改这层语义要同步 `src/core.rs`、`src/mcp.rs` 和对应测试。改这张表时同步 `src/mcp.rs`、`src/main.rs`、`index.js` 的技能正文和上述文档。

## 界面的计数与显示（标签精简后）

- 「待你确认」只数 `data.pending`（真正等待决定的提案）；「已记住」数 `data.records` 里的活跃记录，包括主人直接写入的和 AI 自记的。两者是不同集合，不能用 `records` 按 `trust` 相减得出待审数量。
- 界面不把内部信任类型做成给用户背的标签。正常使用的可信记录（`owner_confirmed`、`owner_directed`、旧 `user_confirmed`）一律不挂来源徽标、不显示确认按钮；只有 `unverified` 标「尚未确认」，并提供「确认采用」按钮。确认后信任层改为 `owner_confirmed`，保留 AI 原作者，文案只说「确认采用，以后相关时会自动带入对话」，不展开内部字段名。API、MCP、存储、导出哈希与兼容逻辑仍保留完整信任值；设计与迁移细节收在 [小本本说明](packages/personalai-dsh/docs/DETAIL.md)。`TRUST_META` / `trustMeta` 负责这套显示映射。
- `packages/personalai-dsh/client.js` 里的 `summarizeNotebook(data)` 是界面计数和展示用数组的唯一入口；App、导出确认和回收站都从这里取值，别再各自读预计算的 `counts`。后端 `overview` 的 `counts.records / counts.pending` 仍保留自己的契约。未确认线索计入「已记住」（可显式搜索和手动管理），但不自动带回对话；导出时单独提醒其中有多少条尚未确认。
- 改前端显示或统计后先跑 `node --test tests/personalai-dsh-ui-contract.test.mjs`：它加载真正的 `client.js` 渲染「已记住 / 待你确认 / 数据与导出」三个视图，故意塞给合成库错误的 `counts`，防止界面又拿预计算合计代替实际记录。再跑 `cargo test --lib --release overview -- --nocapture`，确认核心的活跃记录计数和待审提案计数没有混在一起。数据夹具里同时放「AI 自记、0 待审」和「真提案、2 待审」两类，不要只测全零待审。

## 默认体验与设置迁移（v1.2.0 起）

- 新装默认 `autoRecall: true`、`autoExtract: true`、`autoExtractInChat: true`、`semanticEnabled: false`。自动召回、后台提炼和对话内待审提醒开箱即用；离线语义模型仍按需下载。后台提炼是每轮一次额外模型请求，只提交「待你确认」的新提案，不直接写入，也不阻塞回复。别把它改回旧的全关默认而不改契约。
- `dsh-plugin-settings.json` 由 `DEFAULT_PLUGIN_SETTINGS`、`PLUGIN_SETTINGS_VERSION` 管。保存过的每个开关值都原样保留，不做 v1 `false` 到 `true` 的迁移；保存时写 `settingsVersion: 2`。`cordis.patch.yml` / `config` 显式写的 `false` 始终优先，`true` 只作新装初值，不能盖掉已保存为关闭的开关。关总开关 `autoExtract` 时，`autoExtractInChat` 也关。
- `tests/personalai-defaults-contract.test.mjs` 是默认体验的守门测试：新装真触发一次 mock 模型提取、旧存档关闭值原样保留、保存后关闭重启仍关闭、显式 `config: false` 优先、配置 `true` 不覆盖已保存的关闭选择，以及运行快照带最近一次失败。`tests/personalai-dsh-ui-contract.test.mjs` 覆盖新手指引可收起且可重新打开、与待审提案共存，设置页说明默认值、关闭、不可用状态、本次启动计数、最近一次提炼结果和费用边界。改默认值、设置保存或界面文案时一并跑 `node --test tests/*.test.mjs`，并同步中英文 README、插件 README、DETAIL、安装指南、locale、包描述和市场条目；别只改一个地方留下互相矛盾的说明。

## 常用命令

Cargo 不在默认 PATH。在 Git Bash 里：

```bash
cd "/d/DSH/工作区/personal-ai-memory"
. /d/DSH/工作区/personal-ai/tools/env.sh
cargo test --lib --release
cargo build --release --bins
node --check packages/personalai-dsh/index.js
cp -f target/release/personalai.exe packages/personalai-dsh/bin/personalai-core.exe
```

- 只改文档不用重编。改了 Rust 核心就跑相关单元测试、构建两个 bin，并更新插件携带的 core。改了 `index.js` / `client.js` 至少 `node --check`，能用独立临时库做插件加载/接口 smoke 更稳。
- `target/smoke-explicit-confirmed.mjs` 和 `target/v101-plugin-smoke.mjs` 是当前机器上的本地临时验收脚本（`target/` 被忽略，可能被清理）。前者用 exe + 临时 root 起独立库，验 MCP、令牌、确认层/未核验边界、CLI 搜索；后者加载插件 `index.js`，验 recovery/settings API、重启保留 token、跨源拒绝。可参考或重建，别拿它们指向正式库。真实写入验收用全新临时库，脚本里也别打印初始恢复密钥和令牌。
- 本地已装 DSH 插件并不随仓库复制自动更新：发布包 ≠ 运行中进程。需要更新主人当前安装时先征得同意，备份后同步正确安装位置，再按 `plugin_manager` / 宿主支持的方式重载或让主人重启。

## 打包与校验

1. **插件 tarball**：在仓库根用绝对目标路径，避开 ops workdir / 相对路径混用：
   ```bash
   ( cd packages/personalai-dsh && npm pack --pack-destination "D:/DSH/工作区/personal-ai-memory/target/<发布目录>" )
   ```
   解包检查 `package/package.json` 版本，以及 `package/bin/personalai-core.exe` 的 SHA-256 与刚构建的核心相同。另复制 `personalai-dsh-<版本>.tgz` 为 `personalai-dsh.tgz` 作为发布资产名。
2. **安装包载荷**：把 `target/release/personalai.exe` gzip 成 `<发布目录>/build/core.gz`，`personalai-notebook.exe` 成 `notebook.gz`。可设 gzip 文件名空、`mtime=0`、level 9。安装器只嵌 core、notebook、icon；别把 tray 当成安装包必需组件。
3. **编译安装器**：用 `C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`，让 Python `subprocess.run(args_list)` 传独立参数，避免 Git Bash 路径转换。参考参数：
   ```text
   /nologo /target:winexe /optimize+ /platform:anycpu
   /out:<发布目录>\PersonalAI-Setup-<版本>.exe
   /r:System.dll /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll
   /win32icon:<仓库>\assets\personalai.ico
   /win32manifest:<仓库>\installer\app.manifest
   /resource:<build>\core.gz,core.gz
   /resource:<build>\notebook.gz,notebook.gz
   /resource:<仓库>\assets\personalai.ico,personalai.ico
   <仓库>\installer\PersonalAISetup.cs
   ```
4. **隔离安装验收**：新安装器用 `--silent --app-dir=<临时>\app --home-dir=<临时>\home --desktop-dir=<临时>\desktop --start-menu-dir=<临时>\start --no-clients --no-shortcuts` 跑在 `target/` 的全新 sandbox，检查退出码、`app/install-result.json` 的 `ok` 与 `version`，再把装出来的 `personalai-core.exe`、`personalai-notebook.exe` SHA-256 对回 `target/release`。不要装到主人正在用的 `%LOCALAPPDATA%\PersonalAI` 做测试。
5. **清单与说明**：给 `personalai-dsh.tgz`、`PersonalAI-Setup-<版本>.exe` 生成对应 `.sha256` 和 `SHA256SUMS.txt`（SHA-256 小写、两空格、文件名）。同一目录写 `RELEASE_NOTES.md`。旧备份不覆写。

## 发版：版本与资产只增不改

2026-12-31 踩过的坑：profile 里 `personalai-dsh` 的依赖是 `releases/latest/download/personalai-dsh.tgz`，v1.0.2 上线后这个 URL 的字节变了，锁里却还是 v1.0.1 的 sha512。之后更新任何插件，pnpm 校验整份依赖都会报 `ERR_PNPM_TARBALL_INTEGRITY` 并整轮回滚，任务列表里的报错就全都指向我们的仓库。根子是把可变的 `/latest/` 当已安装依赖的版本，再叠加了线上资产被重新上传。

- **版本和资产只增不改。** 已上传或公开过的 tag、Release、任何资产（含 `.sha256` 和版本无关的 `personalai-dsh.tgz`）都不删除、不重传、不覆盖；不改指已有 tag，不对 tag 做 force push。改一行文档或换一个二进制，也要升新版本号、建新 tag、开新 Release。历史里的同版本重建做法停止使用，旧记录只当历史看。
- **发版前先查远端同名版本。** 先看 `git ls-remote origin main refs/tags/<tag>` 和 GitHub API 的 `releases/tags/<tag>`；版本或 Release 已存在，就停下来升版本，不走“删旧资产再上传”。发布脚本只能新建当前版本，不能包含删除或覆盖已有 Release 资产的步骤。
- **新版本走正常发布路径。** 核对 Cargo、插件、安装器、市场条目的版本号一致且比线上新，完成构建和校验后提交、push `main`、在新提交上建 tag、push tag、创建新 Release 并上传完整资产。发布后核对 API `digest`、`size`，公开 URL 下载回来的包必须与本地产物同哈希。现有 Release 的说明和资产不原地重做；发现包有问题就修代码、升下一版。
- **安装固定到不可变版本 URL。** 本机和已部署 profile 的依赖写 `https://github.com/Mayse27/personal-ai-memory/releases/download/v<版本>/personalai-dsh.tgz`，锁里的 integrity 对应这个具体版本，不把 `/latest/` 当已安装依赖。升级我们的插件是显式把依赖换到新版本 URL 并更新锁，不靠宿主重解 `/latest/`。市场新装同样固定到具体版本；`/releases/latest` 只供人打开页面手动挑选，不用于任何包安装地址。
- **改本机 profile 前先备份。** 至少备份 `package.json`、`pnpm-lock.yaml`、`node_modules/.pnpm/lock.yaml`、`node_modules/.modules.yaml` 和已装插件目录。改完核对根锁与虚拟存储锁一致、公开包的实际 sha512 与锁一致；再在隔离副本里用同版本 pnpm 走一次别的插件升级（`--config.autoInstallPeers=false --config.excludeLinksFromLockfile=false`，可加 `--lockfile-only`），退出 0 才算过。别为了验证在正在用的 profile 里实际升级无关插件。
- 先读状态和凭据检查点：`git status --short`、`git diff --stat`、`git fetch origin main --tags`、`git ls-remote origin main refs/tags/<tag>`。只 add 本次跟踪的源码/文档/二进制；`.bak-*`、临时 `CON`、`target/`、`backups/` 不入库。
- GitHub API 令牌在本机 `~/.git-credentials` 的 URL **password** 里，不在 username；URL 解码后作 `Authorization: Bearer <token>`，绝不回显。GitHub Release 资产五件套：两个主文件、两个单独 `.sha256`、`SHA256SUMS.txt`。
- 新 Release 上传前确认本地新产物已过校验；向 `upload_url` 的模板（去掉 `{?name,label}`）`?name=<URL 编码文件名>` POST。上传后以 API `digest`、`size` 核对，并实际 GET 公开 `browser_download_url` 重新算哈希。不要重复 POST 已成功的上传；遇到中途失败先查远端已有资产，只补缺失的文件，绝不删除或覆盖已上传的资产。
- Release API JSON 用 `draft`、`prerelease`、`uploaded`、`digest` 等字段判断，不要假设有 `state`。历史资产名和 Release ID 随版本变，以 API 返回为准。
- **插件市场与 GitHub 同步**：市场的 `tarball` 必须钉到该版本不可变的 `https://github.com/Mayse27/personal-ai-memory/releases/download/v<版本>/personalai-dsh.tgz`，不得写 `/releases/latest/`；条目版本随当前 Release 版本更新（不要残留旧版本号）。版本无关的 `personalai-dsh.tgz` 只留作历史兼容，不再作为市场或已安装依赖的地址。每次 GitHub 稳定发版都要把 `docs/marketplace/personalai-dsh-entry.yml` 改到新版本 URL，并与 awesome-dsh-plugin 的 `data/plugins/Mayse27__personal-ai-memory--packages-personalai-dsh.yml` 保持同源，提 PR 跟进合并。上游合并后站点与目录需重建，不能把本仓库改了或 PR 开了当成市场已生效；发版验收要实际检查线上条目是具体版本 URL、下载包版本与 SHA-256 和该版本 Release 一致。改条目或升级版本后运行 `node --test tests/marketplace-entry-contract.test.mjs`，确保 `tarball` 是不可变版本 URL 且与插件版本一致。
- **发版默认三处一起交付（2026-12-31 主人定的）**：稳定发版默认同时完成 GitHub（提交推送、tag、Release 与资产）、npm 和 DSH 插件市场同步，不再逐项请示。GitHub 公开资产与哈希验收通过后，在 `packages/personalai-dsh` 发布同版本的 `personalai-dsh@<版本>` 到 npm 公共仓库（`npm publish --access public`；先查该版本号未被占用，发布凭据只在本机进程内使用）；再更新市场条目并跟进上游合并和线上可见。npm 发布需一次性授权或验证码时先请主人确认，拿到授权后继续，不要把验证码写进回复或日志。三处任一未完成或外部审核待定，终报里逐项写清，不能把本地打包当成已发布。
- **npm 长期免 token 发版（OIDC Trusted Publishing）**：workflow 在 `.github/workflows/publish-npm.yml`，文件名与 npm 包设置里 Trusted Publisher 绑定的文件名保持一致（改名会导致 OIDC 校验失败）。推 `v*` tag（且与 `package.json` 版本一致）自动执行 `npm publish --access public --provenance`；版本已在 npm 上时跳过发布，也支持 Actions 页面 `workflow_dispatch` 手动触发。前提是主人已在 npm 包设置的 Trusted Publisher 中绑定 `Mayse27` / `personal-ai-memory` / `publish-npm.yml` 并允许 `npm publish`。日常发版优先走它，不依赖本机 90 天过期的 npm token；本机手动发布只作应急。
- **发版后三处核对脚本**：`node scripts/check-release.mjs --version <版本>` 一次检查 GitHub Release 五资产与哈希、npm `latest` 与包内核心是否和 GitHub `personalai-dsh.tgz` 内核心一致、市场本地/上游条目 tarball 与上游 PR 状态；加 `--json` 输出 JSON，加 `--strict` 在三处未全同步时返回退出码 1（未带 `--strict` 时外部审核挂起仍返回 0 便于查看进度）。市场还在审核时 `market.ok=false` 属于外部待办，不能报成三处全完成。

- v1.0.1 重建版和 v1.0.2 的同版本重传都是历史记录，只用于追溯，不照着再做。

## 给本机正式库写一条已确认工作笔记

主人明确说“记一下”时，在确认是给正式库后：先用 SQLite online backup 备份 `%LOCALAPPDATA%\PersonalAI\vault\vault.db` 到 `%LOCALAPPDATA%\PersonalAI\backups\pre-<用途>-<时间>\vault.db` 并做 `PRAGMA integrity_check`，再以仓库最新版 `personalai.exe remember-confirmed <vault>` 从本机 `.dsh-agent.token` 读令牌交给子进程，记录 JSON 只从 stdin 传，不让令牌 / 正文进日志或命令行输出。写完用 `search <vault> --token ... <关键词>`、`verify <vault>` 核对 `trust=owner_directed`、`version=1`、没有新提案。旧插件进程仍可能内置旧 `remember_memory` 语义，不能只看工具描述就认定它已是新版；必要时直接调用已验证的新核心 CLI。代理权限用 `revoke-agent <vault> <agent_id>` 立即吊销，或 `rotate-agent-token <vault> <agent_id>` 轮换；旧 token 随即失效，需把新 token 只更新到对应客户端配置。

要记的是可复用事实或约定，不是一次性流水账。项目专属实现细节留在这份文档；Personal AI 里只放简短索引与关键契约，别把整篇笔记抄进记忆库。
