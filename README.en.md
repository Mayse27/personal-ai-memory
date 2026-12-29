<p align="center"><strong>English</strong> · <a href="README.md">简体中文</a></p>

<p align="center">
  <img src="assets/icon-180.png" width="112" alt="Personal AI Memory icon">
</p>

<h1 align="center">Personal AI Memory · 多维记忆</h1>

<p align="center"><strong>Local-first encrypted long-term memory for AI clients.</strong><br>
Your profile, reusable work experience, projects and the trade-offs behind them, and recent events — kept on your machine and shared only when you approve.</p>

> **Status:** early technical preview (M0, Windows first). The Rust stdio MCP core and the DSH plugin are usable; the DSH marketplace listing is pending. Client templates for Codex, Claude Code, and Antigravity are included below, but only the DSH plugin integration has been verified end-to-end so far.

## In plain English

Think of it as a **small locked notebook that belongs only to you**, there to help AI remember the few things worth carrying into the next chat.

Some things you end up repeating to every AI: you want the conclusion first; you don't want coffee sweetened; how you got past that nasty build failure last time; why the last project dropped another option; and how to build on this particular machine. This notebook keeps those things on your own computer. Your stable preferences, reusable work experience, projects and trade-offs, and recent progress are carried forward into another conversation: relevant memories surface when they matter, and confirmed owner-profile essentials stay resident without waiting for a keyword match.

It does not archive whole conversations or crawl your disk — only a small set of useful things. **Owner facts, edits and deletions still require your approval.** Ordinary work memory can be recorded directly by an AI, but it is marked **unverified**: immediately searchable, yet not treated as something you confirmed.

> **No AI persona storage and no character cards.** The notebook stores facts, experience and progress — not instructions about what role an AI should play, how it should address someone, or what tone to use. Recalled text is reference material, not a system instruction.

1. **Chat normally, ask it to remember.** Facts about you, or edits and deletions, can only be submitted as a **pending note**. Ordinary work experience, project decisions, and recent progress belong to the direct `remember_memory` path: the AI may record them immediately, but they are labeled `unverified`.
2. **Approvals still belong to you.** Pending proposals show up at the end of the latest reply and in DSH settings → Personal AI Memory → **Awaiting your review**. Unverified self-records get an amber badge and a one-click **核验 (Verify)** button; verifying marks the content as confirmed without pretending the AI was never the author.
3. **Next time it comes along automatically.** Relevant memories are recalled into new conversations. Confirmed memories rank first; unverified ones are returned as clearly marked leads, not owner-established facts. Add, edit, or delete them yourself under **Remembered**; accidental deletes can be recovered from the recycle bin.

### For the notebook's owner: what belongs in it

This table is for you, not a manual for the AI. You can simply talk normally and ask it to remember.

| Category (internal name) | What goes here | Example |
|---|---|---|
| `about_owner` | **About the owner** (stable facts and preferences about you) | "Give me the conclusion first, with concrete examples." "I take my coffee without sugar." |
| `work_experience` | **Work experience** (reusable methods and lessons learned) | "On this machine, cargo's Schannel backend fails; a local HTTP mirror works." |
| `project_decision` | **Projects and decisions** (what you built, how it turned out, and the trade-offs you chose) | "Built the Personal AI notebook: DSH review and auto-recall work; chose one encrypted SQLite store as the only commit point because multi-file commits could not be atomic." |
| `recent_happenings` | **Recently happening** (what is in progress, pending, or next) | "Waiting for the plugin marketplace listing to age past 24 hours." |

Old AI-persona records left by earlier builds are hidden from search, recall, export and review; the owner can permanently purge them through the local recycle bin. For identity or speaking style, use each client's native configuration — this notebook does not manage it.

Sensitivity: `work` / `personal` may be read by AI agents only within the levels you granted; `private` / `restricted` are owner-only and never recalled or returned to an AI. AI can only raise sensitivity from `work` to `personal` in a proposal — it cannot mark something `private` / `restricted` or lower a level. **AI proposes; you decide.** It can never approve, edit confirmed memories, export, or delete.

## Install it by sending one message to your AI

Copy the line below into a chat with an AI that can operate your computer (a fresh DSH NEXT chat works). It installs everything and verifies it on its own — no terminal, no manual steps for you:

```text
Please install Personal AI Memory (my personal AI notebook) on this Windows PC into DSH NEXT. The repository is https://github.com/Mayse27/personal-ai-memory .
Read README.md, docs/安装指南.md, and packages/dsh-plugin/README.md first, then finish the install and verification without stopping to ask me:
1. Check Git, Rust/Cargo, and DSH; install whatever is missing locally without waiting for approval.
2. Build the Rust core, install it under %LOCALAPPDATA%\PersonalAI, create the vault, and register an agent identity for DSH only.
3. Install the DSH plugin and put the agent token only into the local DSH configuration; never paste it into chat or the repository.
4. Verify that DSH settings shows Personal AI Memory, the page opens, and auto-recall works.
5. Tell me in plain language whether it worked, what you verified, and any raw error if it failed. Don't change unrelated files or overwrite an existing vault.
```

The step-by-step Chinese guide for humans and AI assistants is [`docs/安装指南.md`](docs/安装指南.md). Codex, Claude Code, and Antigravity connect to the same vault with their own tokens; templates are in `docs/clients/`. The DSH marketplace listing is not submitted yet.

## Screenshots

Real headless-browser captures of the published plugin frontend and host route talking to the Rust core, using a disposable **synthetic demo vault** (`演示库 · 合成数据`). No personal vault data is shown.

| Awaiting your review | Remembered memories | Data & export |
|---|---|---|
| ![Pending review cards in Personal AI Memory](docs/screenshots/01-pending.png) | ![Confirmed memories in Personal AI Memory](docs/screenshots/02-records.png) | ![Data and export settings in Personal AI Memory](docs/screenshots/03-data.png) |

The explicit plaintext-export confirmation dialog is in [`docs/screenshots/04-export-confirm.png`](docs/screenshots/04-export-confirm.png).

## How it works

```text
AI client (DSH / Codex / Claude Code / Antigravity)
        │  MCP over stdio, per-agent token in PAI_AGENT_TOKEN
        ▼
personalai-core.exe  ──Rust core──  encrypted SQLite commit store
        ▲                               + in-memory FTS5 CJK index
        │  local settings / review UI / auto recall
DSH plugin (packages/dsh-plugin)      or the on-demand native Windows notebook window
```

- **One store, one transaction boundary.** Records, versions, proposals, audit metadata, and settings live in the same encrypted SQLite database. A change commits in a single transaction; there are no scattered Markdown truth files or cross-file rename dances. SQLite WAL handles crash recovery.
- **Content encryption.** Memory fields are sealed with XChaCha20-Poly1305 before being written. Associated data binds ciphertext to `vault | record | version | purpose`, so ciphertext cannot be swapped between records or versions. Requires the current Windows DPAPI user context to unwrap the stored key, or an explicitly supplied `PAI_MASTER_KEY` / `PAI_RECOVERY_KEY` for development and recovery.
- **Key protection.** On Windows the vault master key is wrapped with DPAPI (`CurrentUser`) in `key.dpapi`, so daily unlocking is automatic and needs no key from the user. A disaster-recovery channel for when DPAPI cannot open `key.dpapi` stays in the core; it is not part of installation and is never printed into chat or logs.
- **Search without plaintext spill.** The FTS5 full-text index lives in an in-memory SQLite database built from decrypted active records after unlock, and refreshed before reads when another process committed to the vault. If the incremental in-memory update fails after a commit, Core rebuilds the index from the decrypted records. No term-level index is written to disk. Search uses Unicode tokenization plus CJK bigrams so short Chinese queries work. Ranking is deterministic BM25; there are no embeddings or network calls.
- **Soft delete first.** Deleting a record moves it to the recycle bin; purging removes the record and its versions, and drops it from the in-memory index. Existing plaintext exports are outside the vault's reach and are called out in the UI.
- **Metadata-only audit trail.** Audit entries carry event metadata and keyed fingerprints, never memory text. Fingerprints use a vault-derived HMAC key rather than an unkeyed hash of low-entropy content.
- **Portable formats are not the database.** Plaintext Markdown export exists for portability and manual archiving, with a clear warning. Encrypted backup/restore and Markdown round-trip import remain roadmap items and are not part of this preview.

### Honest security boundary

DPAPI protects vault files at rest against other OS accounts and offline disk access. It does **not** isolate the process from software or an AI agent already running as the same Windows user with shell access. Unlocked memory is in that process's RAM; pagefiles, crash dumps, screen capture, clipboard, or an owner-approved plaintext export are outside what this prototype prevents. `private` / `restricted` handling is enforced in the core and omitted from agent-facing output. Treat this as a carefully designed early prototype, not an audited security product.

## Repository layout

```text
src/                 Rust core, crypto, stdio MCP server, owner CLI, DPAPI wrapper, on-demand native notebook window
examples/bench.rs    small in-memory FTS benchmark example
packages/dsh-plugin/ DSH bundle: settings notebook UI, recall injection, host adapter
docs/clients/        connection templates
docs/marketplace/    marketplace metadata draft
docs/screenshots/    real browser-rendered UI screenshots (synthetic demo data)
assets/              rendered icon assets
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

Then point your client at the core. Full templates: [DSH plugin](packages/dsh-plugin/README.md) · [Codex](docs/clients/codex.md) · [Claude Code](docs/clients/claude-code.md) · [Antigravity](docs/clients/antigravity.md). All three non-DSH templates use a standard stdio MCP command and were verified with their own tokens against the same vault, reading shared memories without the DSH-only persona; per-client UI clicking is still pending manual review. The MCP subcommand is `serve <vault>`; authentication comes from `PAI_AGENT_TOKEN` in the child environment, never from a token passed as an argument.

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

The core exposes ten agent-facing MCP tools over newline-delimited JSON-RPC 2.0 on stdio:

| Tool | Purpose |
|---|---|
| `get_profile` | Show the vault identity, trust rules, visible scopes, and counts (no sensitive bodies) |
| `search_memory` | Search active memories visible to this agent (including labeled unverified self-records), optionally by category |
| `get_memory_by_id` | Fetch one visible active memory |
| `get_memory_history` | Version history for a visible memory |
| `get_project_context` | Assemble a budgeted context pack for a named project |
| `get_context_pack` | Return a budgeted pack of active memories visible to this agent, with trust labels |
| `propose_memory_update` | Propose a new memory, an update, or a forget request |
| `remember_memory` | Record an ordinary work memory directly; Core forces `unverified` trust and the authenticated agent as author, and it is immediately searchable |
| `withdraw_proposal` | Withdraw a pending proposal owned by this agent before the owner reviews it |
| `open_notebook` | Bring up the local notebook window only when the owner explicitly asks to see it; takes no arguments and neither reads nor changes memories |

Agent-facing tools never include approve, reject, edit, export, delete, or purge. The server identifies the caller by the per-agent token from `PAI_AGENT_TOKEN` (never by an agent name supplied in tool arguments). All ten tools are listed to an authenticated agent; every call enforces the token identity's granted sensitivity levels and ownership. `remember_memory` accepts only `work_experience` / `project_decision` / `recent_happenings` and `work` / `personal`; Core force-writes trust, author, version and timestamps. `about_owner`, private tiers, and all edits, deletions and forget requests still go through `propose_memory_update` and the owner's decision. The owner can later verify a self-record; that sets confirmed trust but preserves its AI author. `open_notebook` only launches the local visual window on demand: it accepts no path or content arguments and returns no memories to the AI.

## DSH plugin

`packages/dsh-plugin` turns the vault into a DSH notebook experience:

- A **Personal AI Memory** settings page with **待你确认 / 已记住 / 数据与导出**.
- Human-readable review cards showing proposed content, reasoning, sensitivity, and the owning agent; plus confirmed-memory add/edit, trash, restore, permanent purge, and version history.
- A **数据与导出** view showing vault location, size, integrity verification result, agent visibility, and explicit plaintext Markdown export. There is no encrypted backup/restore button yet; export only writes `.md` files after confirmation.
- Automatic recall through DSH's `system-prompt/assemble` hook: the host asks the owner-configured Core for a fresh recall pack on each assembly, using the latest genuine owner message, and injects it only when non-empty. Packs use the authorized agent token and are never cached across approval/rejection. Diagnostics expose call metadata only, never memory bodies, tokens, or keys.
- `private` / `restricted` memories are excluded from agent-facing reads and recall; `work` / `personal` require explicit per-agent grants. The plugin reads the vault directly through the local `personalai-core.exe`; there is no listening TCP port.

See the [plugin README](packages/dsh-plugin/README.md) for configuration and local-install notes. The DSH marketplace listing for `Mayse27/personal-ai-memory#dsh-plugin` is prepared in `docs/marketplace/` but not yet submitted.

## Current status and roadmap

**Implemented and exercised on a development vault**

- Rust core: encrypted vault create/unlock, record add/edit/trash/restore/purge, version history, proposals, metadata-only audit chain, verification, and plaintext Markdown export.
- Memory recall/search with CJK bigram FTS5 in memory; sensitivity enforcement, per-agent tokens, owner-only governance.
- Four memory categories: about the owner, work experience, projects and decisions, and recent happenings. Only confirmed, non-private owner-profile records enter the resident core layer, capped at 30% of the recall budget. Unconfirmed, private / restricted, or ungranted records are never injected. Legacy AI-persona records are retired and quarantined.
- Stdio MCP handshake, tool listing, propose → owner review → approve/reject flow, read tools, withdraw.
- DSH plugin: settings notebook UI, automatic recall, pending review decisions, confirmed-memory editor, plaintext export, and local diagnostics.
- Direct AI work-memory notes: `remember_memory` is immediately searchable but stays `unverified`; the settings page shows an amber "AI 自记 · 未核验" badge and a **核验** button. Owner verification preserves the original AI author.
- Native Windows notebook window (`src/bin/personalai_notebook.rs`, separate from the core quick-start): run from the repo root with `cargo run --release --bin personalai-notebook -- --vault "$env:LOCALAPPDATA\PersonalAI\vault"` (it needs the bundled `assets/` icons). Its five notebooks were manually checked against the production vault: **Pending review** (before/after diff with approve/reject), and **About you / Work experience / Projects & decisions / Recent happenings** (record text, tags, local dates, and trust badges). It is a native read-and-review surface; editing stays in the settings page or CLI. The window is on demand: the owner can ask an AI to call the `open_notebook` MCP tool (which brings an existing window to the front), or launch it directly. There is no tray residency; **closing the window exits it and clears the in-memory plaintext index**. The four confirmed notebooks have a search box at the top: it filters the current notebook as you type across title, body, project name and tags. Space-separated terms must all match (AND); Latin text is case-insensitive. The count shows "找到 N / 总数 条" (matches / total); both panes show empty states when nothing matches, and clicking `×` or switching notebooks clears the query. Filtering runs only over decrypted records in memory and adds no on-disk index. This tray-free, search-enabled revision compiles, passes unit tests, and was exercised against the production vault: closing the window exits the process, and typing `备份` in About you returns `2 / 17`.

**Useful next steps**

- M1 polish: installer-style setup, easier manual setup for DSH, submit the public marketplace entry after the new-repository age requirement is met.
- Complete end-to-end memory acceptance in Codex / Claude Code / Antigravity: MCP connections, tool listings, and the initial handshake were checked, while the in-app write, review, and recall flows still need to be walked through one by one.
- Encrypted backup/restore and Markdown round-trip import.
- Encrypted cross-device sync with conflict review; never expose plaintext indexes.
- Optional embeddings **in memory only**, configurable and off by default, for semantic recall.
- More automated acceptance tests in the repository; signed releases and reproducible builds.

## License

[MIT](LICENSE) © 2026 Mayse27
