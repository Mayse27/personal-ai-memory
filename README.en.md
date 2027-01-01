<p align="center"><strong>English</strong> · <a href="README.md">简体中文</a></p>

<p align="center">
  <img src="assets/icon-180.png" width="112" alt="Personal AI Notebook icon">
</p>

<h1 align="center">Personal AI Notebook</h1>

<p align="center"><strong>Your AI remembers. You stay in control.</strong><br>
Local, encrypted long-term memory for AI. In DSH, relevant work experience, project decisions and recent progress come back automatically before each reply.</p>

- **What matters comes back.** Relevant memories are recalled automatically, without digging through old chats. The optional offline semantic model stays off until you download it in settings; turn it on when you want recall that survives rewording.
- **New notes wait for you.** Fresh installs turn on background extraction and the in-chat reminder. The AI can only propose up to two clues in **Waiting for you**; they enter **Remembered** after you approve. Each reply makes one extra background model request and may incur charges, billed by your model provider. Both extraction and the in-chat reminder can be turned off in **Settings & switches**.
- **Know where the data goes.** The encrypted vault and search index stay on this computer. Recalled entries are sent to the current model as conversation context, and extraction sends the latest genuine exchange to the current DSH model. AI-initiated edits and deletes still need your approval.

> **Status:** Windows installer **v1.2.0**: [download PersonalAI-Setup-1.2.0.exe](https://github.com/Mayse27/personal-ai-memory/releases/download/v1.2.0/PersonalAI-Setup-1.2.0.exe). It installs the notebook, desktop shortcut and encrypted local vault, and connects Codex, Claude Code and Antigravity clients that are **already installed**. It does not install those clients or bundle the semantic model.
>
> **Using DSH only? You do not need the exe.** Install the DSH plugin (v1.2.0). It carries its own local core and prepares the encrypted vault on first start.

## How to install

**Easiest: ask an AI to do it.** Send this to an AI that can operate your computer:

```text
Read the "怎么安装" section and docs/安装指南.md in https://github.com/Mayse27/personal-ai-memory, then install Personal AI Notebook for the client I use and verify it. If DSH is enough, install only the plugin, with no exe and no MCP setup. If I use Codex, Claude Code or Antigravity, use the Windows installer. Keep any existing vault, and never print keys or tokens in chat.
```

| You mainly use | Route | Separate exe download? |
|---|---|---|
| **DSH** | Install only the DSH plugin. It bundles the core and creates the encrypted vault on first start. | **No**, and no MCP setup or token copying. |
| **Codex / Claude Code / Antigravity** | The Windows one-click installer connects to clients already installed on the PC. It does not install those clients or configure the DSH plugin. | **Yes** (below). You can also let an AI download and run it for you with the sentence above. |
| Just want the local notebook first | The same Windows installer. | Yes. |

### Do it yourself: Windows installer

[Download PersonalAI-Setup-1.2.0.exe](https://github.com/Mayse27/personal-ai-memory/releases/download/v1.2.0/PersonalAI-Setup-1.2.0.exe) (about 9.5 MB) → double-click → choose an install location → click **一键安装 (Install)**. No Rust toolchain or terminal.

It creates **Personal AI 小本本** on the Desktop and Start menu, uses about **28 MB** in the chosen folder (default `%LOCALAPPDATA%\PersonalAI`), and connects Codex, Claude Code and Antigravity only when they are already present. Existing vaults are kept. Program upgrades leave a backup; an existing same-name MCP entry is skipped, and changed config files are backed up first. To uninstall, remove that folder and the shortcuts. Back up the vault inside first. The installer does not include the optional semantic model.

Checksums are on the [v1.2.0 Release page](https://github.com/Mayse27/personal-ai-memory/releases/tag/v1.2.0). DSH users do not need this package; use the plugin route above. The installer leaves any existing DSH plugin untouched.

## Screenshots

All five screenshots are real headless-browser captures of the published plugin frontend and host route talking to the Rust core, using a disposable **synthetic demo vault** (`演示库 · 合成数据`). No personal vault data is shown.

| Awaiting your review | Remembered memories | Data & export |
|---|---|---|
| ![Pending review cards in Personal AI Notebook](docs/screenshots/01-pending.png) | ![Confirmed memories in Personal AI Notebook](docs/screenshots/02-records.png) | ![Data and export settings in Personal AI Notebook](docs/screenshots/03-data.png) |

The explicit plaintext-export confirmation dialog is in [`docs/screenshots/04-export-confirm.png`](docs/screenshots/04-export-confirm.png).

In DSH, a proposed `about_owner` memory appears directly as an inline confirmation card. Nothing is written to confirmed memory until you click **同意记下**. **Settings & switches** controls automatic recall, automatic extraction, the in-chat pending reminder, and offline semantic search. Fresh installs enable recall, extraction and in-chat reminders by default. The semantic model stays off and is not downloaded until you choose it. Existing saved choices are not rewritten by an upgrade, and switches you turn off stay off across restarts. Changes take effect immediately and the settings stay on this machine.

<img src="docs/screenshots/05-settings.png" alt="Personal AI Notebook Settings & switches page: offline semantic recall, automatic note extraction and in-chat pending reminders" width="880">

## How it works

```text
AI client (DSH / Codex / Claude Code / Antigravity)
        │  MCP over stdio, per-agent token in PAI_AGENT_TOKEN
        ▼
personalai-core.exe  ──Rust core──  encrypted SQLite commit store
        ▲                               + in-memory FTS5 CJK index / local semantic vectors
        │  local settings / review UI / auto recall
DSH plugin (packages/personalai-dsh)      or the on-demand native Windows notebook window
```

- **One store, one transaction boundary.** Records, versions, proposals, audit metadata, and settings live in the same encrypted SQLite database. A change commits in a single transaction; there are no scattered Markdown truth files or cross-file rename dances. SQLite WAL handles crash recovery.
- **Content encryption.** Memory fields are sealed with XChaCha20-Poly1305 before being written. Associated data binds ciphertext to `vault | record | version | purpose`, so ciphertext cannot be swapped between records or versions. Requires the current Windows DPAPI user context to unwrap the stored key, or an explicitly supplied `PAI_MASTER_KEY` / `PAI_RECOVERY_KEY` for development and recovery.
- **Key protection.** On Windows the vault master key is wrapped with DPAPI (`CurrentUser`) in `key.dpapi`, so daily unlocking is automatic and needs no key from the user. A disaster-recovery channel for when DPAPI cannot open `key.dpapi` stays in the core; it is not part of installation and is never printed into chat or logs.
- **Search without plaintext spill.** The FTS5 full-text index lives in an in-memory SQLite database built from decrypted active records after unlock. Search uses Unicode tokenization plus CJK bigrams so short Chinese queries work. The DSH plugin also offers an optional local offline quantized model (`blink-multilingual-64M-int8`, MinishLab's MIT-licensed model): it is not downloaded or enabled by default. Download and switch it on in **Settings & switches** to add paraphrase recall from in-process memory; switch it off to use lexical search only. The weights contain no user memories, and vectors are never written to disk or sent over the network. Downloads check the size and SHA-256 of every file; turning the switch off does not delete the model. `PERSONALAI_DISABLE_SEMANTIC=1` turns the semantic layer off; `PERSONALAI_SEMANTIC_MODEL` points to another model directory.
- **Soft delete first.** Deleting a record moves it to the recycle bin; purging removes the record and its versions, and drops it from the in-memory index. Existing plaintext exports are outside the vault's reach and are called out in the UI.
- **Metadata-only audit trail.** Audit entries carry event metadata and keyed fingerprints, never memory text. Fingerprints use a vault-derived HMAC key rather than an unkeyed hash of low-entropy content.
- **Portable formats are not the database.** Plaintext Markdown export exists for portability and manual archiving, with a clear warning. Exported `.md` files can be incrementally imported back into the encrypted vault as fresh records, but they are not a full backup: encrypted backup/restore and whole-vault rollback remain roadmap items.

### Honest security boundary

DPAPI protects vault files at rest against other OS accounts and offline disk access. It does **not** isolate the process from software or an AI agent already running as the same Windows user with shell access. Unlocked memory is in that process's RAM; pagefiles, crash dumps, screen capture, clipboard, or an owner-approved plaintext export are outside what this prototype prevents. `private` / `restricted` handling is enforced in the core and omitted from agent-facing output. It has not been security audited.

## Repository layout

```text
src/                 Rust core, crypto, stdio MCP server, owner CLI, DPAPI wrapper, on-demand native notebook window
examples/bench.rs    small in-memory FTS benchmark example
packages/personalai-dsh/ DSH bundle: settings notebook UI, recall injection, host adapter
docs/clients/        connection templates
docs/marketplace/    marketplace submission metadata
docs/screenshots/    real browser-rendered UI screenshots (synthetic demo data)
assets/              rendered icon assets
installer/           Windows one-click installer source (C#, no extra dependencies)
```

## Build the core

Requirements: Windows 10/11 for the current DPAPI build, and a recent stable Rust toolchain with Cargo. The prototype uses `rusqlite` with bundled SQLite, so no system SQLite installation is needed.

```powershell
git clone https://github.com/Mayse27/personal-ai-memory.git
cd personal-ai-memory
cargo build --release --bins
cargo test --lib --release
```

If you build with the GNU Windows target and hit proc-macro linker errors under a non-ASCII working-directory path, build from an ASCII-only path (or use the MSVC toolchain). Binaries land in `target\release\`.

## Quick start

Use an ASCII, local-only path for the vault. Avoid syncing the live database through OneDrive or another always-on folder sync tool.

```powershell
$App = Join-Path $env:LOCALAPPDATA 'PersonalAI'
New-Item -ItemType Directory -Force $App | Out-Null
Copy-Item .\target\release\personalai.exe (Join-Path $App 'personalai-core.exe')
$Vault = Join-Path $App 'vault'

# Create the vault.
& (Join-Path $App 'personalai-core.exe') init $Vault

# Register one agent identity per client. Copy each token into that client's
# local MCP configuration; tokens are shown once and never go in this repo.
& (Join-Path $App 'personalai-core.exe') add-agent $Vault dsh work,personal
```

Then point your client at the core. Full templates: [DSH plugin](packages/personalai-dsh/README.md) · [Codex](docs/clients/codex.md) · [Claude Code](docs/clients/claude-code.md) · [Antigravity](docs/clients/antigravity.md). All three non-DSH templates use a standard stdio MCP command and were verified with their own tokens against the same vault, reading shared memories without the DSH-only persona; per-client UI clicking is still pending manual review. The MCP subcommand is `serve <vault>`; authentication comes from `PAI_AGENT_TOKEN` in the child environment, never from a token passed as an argument.

### Owner CLI cheat sheet

The owner CLI edits records locally. AI agents use MCP; they do not receive these commands. `owner-add` and `owner-update` read one `RecordInput` JSON object from stdin. `category` is one of the four categories above; `sensitivity` defaults to `personal`; `project` and `tags` are optional. Unknown fields are rejected.

```powershell
$Core = Join-Path $env:LOCALAPPDATA 'PersonalAI\personalai-core.exe'
$Vault = Join-Path $env:LOCALAPPDATA 'PersonalAI\vault'

& $Core verify $Vault

# Add one confirmed memory from stdin (owner-only; no AI token involved).
@'
{"category":"about_owner","title":"Answer style","body":"Prefers concrete examples over abstract advice.","tags":["preference"],"sensitivity":"personal","project":""}
'@ | & $Core owner-add $Vault

# Review proposals submitted by agents.
& $Core pending $Vault
& $Core approve $Vault <proposal-id>
& $Core reject  $Vault <proposal-id>

# Edit with optimistic concurrency: pass the version you based the edit on,
# or "-" to skip the version check. The same JSON shape goes on stdin.
@'
{"category":"about_owner","title":"Answer style","body":"Prefers concrete examples and short conclusions.","tags":["preference"],"sensitivity":"personal","project":""}
'@ | & $Core owner-update $Vault <record-id> <expected-version>

# Move to recycle bin, restore from it, or permanently purge (purge requires trash first).
& $Core owner-trash   $Vault <record-id>
& $Core owner-restore $Vault <record-id>
& $Core owner-purge   $Vault <record-id>

# Plaintext Markdown export: creates one .md file per active record in <out-dir>.
& $Core export $Vault <out-dir>

# Register another agent and grant only the sensitivity levels it may read.
& $Core add-agent $Vault <agent-id> work,personal
```

Agent-authenticated helpers used by the plugin are also available: `search $Vault --token <token> <query>`, `recall $Vault --token <token> --query <text> [--budget N] [--project P] [--category C]`, and `serve $Vault`. The server and `recall` read the token from `PAI_AGENT_TOKEN` when `--token` is absent. The DSH host calls `ui-overview`, `ui-decide`, and the `owner-*` commands directly for its notebook UI. Run `personalai-core.exe help` for the built-in synopsis.

## Connect from MCP clients

The core exposes twelve agent-facing MCP tools over newline-delimited JSON-RPC 2.0 on stdio:

| Tool | Purpose |
|---|---|
| `get_profile` | Show the vault identity, trust rules, visible scopes, and counts (no sensitive bodies) |
| `search_memory` | Search active memories visible to this agent (including unconfirmed AI leads, labeled in the results), optionally by category |
| `get_memory_by_id` | Fetch one visible active memory |
| `get_memory_history` | Version history for a visible memory |
| `get_project_context` | Assemble a budgeted context pack for a named project |
| `get_context_pack` | Return a budgeted pack of active memories visible to this agent, with trust labels |
| `propose_memory_update` | Propose a new memory, an update, or a forget request |
| `remember_memory` | For an explicit owner command ("remember this"), write directly into the vault: all four categories including about-you, `owner_directed`, immediately searchable, no proposal or approval prompt. This is a directed write by the agent, not a per-item UI confirmation; author is the authenticated agent |
| `remember_working_memory` | Record an autonomous ordinary work note (work experience, project decision, recent happening); Core forces `unverified` trust and the authenticated agent as author, and it is immediately searchable |
| `undo_memory` | If a just-written note was wrong or duplicated, move this agent's own untouched initial write (version 1, within 10 minutes) to trash; older or edited memories still need a proposal |
| `withdraw_proposal` | Withdraw a pending proposal owned by this agent before the owner reviews it |
| `open_notebook` | Bring up the local notebook window only when the owner explicitly asks to see it; takes no arguments and neither reads nor changes memories |

Agent-facing tools never include approve, reject, edit, export, delete, or purge. The server identifies the caller by the per-agent token from `PAI_AGENT_TOKEN`, never by an agent name supplied in tool arguments, and enforces the token's granted sensitivity levels and ownership on every call. Only an explicit owner command routes to `remember_memory`, which writes straight into the confirmed layer for `about_owner` / `work_experience` / `project_decision` / `recent_happenings`; without such a command, autonomous work notes use `remember_working_memory` (only `work_experience` / `project_decision` / `recent_happenings`, marked `unverified`). Both accept only `work` / `personal` sensitivity; Core force-writes trust, author, version, and timestamps and ignores any caller-claimed governance values. `private` / `restricted`, edits, deletions, forget requests, and about-you records without an explicit memory command go through `propose_memory_update` and the owner's decision. Background auto-extraction submits proposals only and never calls either direct-write tool. Confirming a lead later changes its trust to `owner_confirmed` while preserving its AI author. `open_notebook` accepts no path or content arguments and returns no memories.

## DSH plugin

`packages/personalai-dsh` turns the vault into a DSH notebook experience:

- A **Personal AI Notebook** settings page with **待你确认 / 已记住 / 数据与导出**.
- Human-readable review cards showing proposed content, reasoning, sensitivity, and the owning agent; plus confirmed-memory add/edit, trash, restore, permanent purge, and version history.
- The **数据与导出** view shows vault location, size, integrity verification result, agent visibility, and explicit plaintext Markdown export. The same page can also **import exported `.md` files back into the encrypted vault**: pick several files, preview which are ready, duplicates, or malformed, then confirm. Import only adds fresh `owner_confirmed` records; it never overwrites existing memories or restores the recycle bin. Original ids, versions, timestamps, and unconfirmed markers are not carried over, while title, body, category, sensitivity, project, and tags come from the file. A trashed old record with the same content does not count as a duplicate. Background polling uses a lightweight overview rather than rechecking the full audit chain; the integrity result is reused for an unchanged vault, and opening the view or pressing Refresh performs a full verification. There is no encrypted backup/restore or whole-vault rollback yet; export only writes `.md` files after confirmation.
- Automatic recall through DSH's `system-prompt/assemble` hook: the host asks the owner-configured Core for a fresh recall pack on each assembly, using the latest genuine owner message (a very short follow-up such as "what about that one?" also carries the topic of the previous genuine exchange; bare acknowledgements do not expand). Only genuinely relevant records are injected as `personalai:recall`: pure chatter, low-confidence semantic neighbours, and misses produce no empty section. A pack carries at most 4 records of at most 600 characters each within `recallBudget`; only omission and truncation counts are reported for the rest. Recall snippets center on the matching passage rather than always showing the start of the body. Packs use the authorized agent token and are never cached across approval/rejection. Diagnostics expose call metadata only, never memory bodies, tokens, or keys.
- `private` / `restricted` memories are excluded from agent-facing reads and recall; `work` / `personal` require explicit per-agent grants. The plugin reads the vault directly through the local `personalai-core.exe`; there is no listening TCP port.

See the [plugin README](packages/personalai-dsh/README.md) for configuration and local-install notes. `Mayse27/personal-ai-memory#personalai-dsh` is listed in the DSH plugin marketplace (submission PR: [awesome-dsh-plugin#28262](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/28262)), listing page at [awesome-dsh-plugin.com](https://awesome-dsh-plugin.com/p/Mayse27/personal-ai-memory--packages-personalai-dsh/).

## Current status and roadmap

**Implemented and exercised on a development vault**

- Rust core: encrypted vault create/unlock, record add/edit/trash/restore/purge, version history, proposals, metadata-only audit chain, verification, and plaintext Markdown export.
- In-memory CJK bigram FTS5 recall/search; the DSH plugin can download an optional local semantic model on demand and adds paraphrase recall and hybrid ranking only while its switch is on (lexical only when off or not downloaded). Sensitivity enforcement, per-agent tokens, owner-only governance.
- Four memory categories: about the owner, work experience, projects and decisions, and recent happenings. All four follow the same relevance gate; there is no resident profile layer. Confirmed schedules, preferences, and other records that do not match the current topic are not injected; low-confidence semantic neighbours are not used as padding, and ungranted, private / restricted records are excluded. Legacy AI-persona records are retired and quarantined.
- Stdio MCP handshake, tool listing, propose → owner review → approve/reject flow, read tools, withdraw.
- DSH plugin: settings notebook UI, automatic recall, pending review decisions, confirmed-memory editor, plaintext export, and local diagnostics.
- DSH automatic extraction and in-chat reminders (both enabled on fresh installs): after each reply, the current DSH model reads only the latest genuine exchange in the background and keeps at most 2 reusable work-experience, project-decision or recent-happening notes. Duplicate checks compare titles and body wording; with the optional semantic model enabled they also compare similarity scores to catch remembered records and pending proposals phrased differently. Duplicates are skipped; everything else becomes **only a new proposal in Waiting for you**. Proposals are not searchable until you approve them, after which they become remembered `owner_confirmed` memories. Extraction never blocks the reply and never directly edits or deletes memories or writes owner-profile content as work notes. Each reply makes one extra background model request and may incur charges, billed by your model provider. If the model or token is unavailable, settings report it and keep the latest result rather than falling back silently. Recall, extraction and in-chat reminders can be turned off; turning off the extraction master switch also turns off the in-chat reminder. Existing saved switch values are preserved, so an older choice to leave extraction off is not changed back to on. Diagnostics expose counts, proposal IDs, status and truncated error messages only.
- Writing and confirmation: when the owner says "remember this" / "记一下", `remember_memory` writes directly on command. The memory is immediately usable, with no approval card; this is not the same as the owner approving every item in the UI. Without that command, `remember_working_memory` only records work experience, project decisions and recent progress as unconfirmed leads. You do not need to learn internal trust types: usable memories are shown directly, while AI-written leads you have not confirmed yet carry a single “尚未确认” label and a “确认采用” button. Confirming keeps the original author and makes the memory available to later automatic recall. Unconfirmed leads never enter automatic recall or context packs; they appear only in explicit search, still count as remembered and can be viewed, edited, trashed or purged manually. Export warns separately about them. An untouched initial write that has not been confirmed or approved can be moved to the recycle bin by its writing agent within 10 minutes with `undo_memory`; confirmed, edited or otherwise protected records still require a proposal. Internal trust types, legacy compatibility and migration details are documented in the [plugin notes](packages/personalai-dsh/docs/DETAIL.md).
- Native Windows notebook window (`src/bin/personalai_notebook.rs`, separate from the core quick-start): run from the repo root with `cargo run --release --bin personalai-notebook -- --vault "$env:LOCALAPPDATA\PersonalAI\vault"` (it needs the bundled `assets/` icons). Its five notebooks were manually checked against the production vault: **Pending review** (before/after diff with approve/reject), and **About you / Work experience / Projects & decisions / Recent happenings** (record text, tags, local dates, and unconfirmed hints). It is a native read-and-review surface; editing stays in the settings page or CLI. The window is on demand: the owner can ask an AI to call the `open_notebook` MCP tool (which brings an existing window to the front), or launch it directly. There is no tray residency; **closing the window exits it and clears the in-memory plaintext index**. The four confirmed notebooks have a search box at the top: it filters the current notebook as you type across title, body, project name and tags. Space-separated terms must all match (AND); Latin text is case-insensitive. The count shows "找到 N / 总数 条" (matches / total); both panes show empty states when nothing matches, and clicking `×` or switching notebooks clears the query. Filtering runs only over decrypted records in memory and adds no on-disk index. This tray-free, search-enabled revision compiles, passes unit tests, and was exercised against the production vault: typing `备份` in About you returns `2 / 17`.

**Useful next steps**

- Pin the DSH marketplace entry to an immutable, version-specific tarball URL (this release uses `v1.2.0`). On every stable release, update the entry and verify the live catalog and downloaded package instead of reusing the mutable `releases/latest/download/personalai-dsh.tgz` as an install address.
- Complete end-to-end memory acceptance in Codex / Claude Code / Antigravity: MCP connections, tool listings, and the initial handshake were checked, while the in-app write, review, and recall flows still need to be walked through one by one.
- Encrypted backup/restore and whole-vault rollback; incremental plaintext Markdown import is supported.
- Encrypted cross-device sync with conflict review; never expose plaintext indexes.
- Further semantic-recall threshold tuning and multilingual evaluation.
- More automated acceptance tests in the repository; signed releases and reproducible builds.

## License

[MIT](LICENSE) © 2026 Mayse27
