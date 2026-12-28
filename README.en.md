<p align="center"><strong>English</strong> · <a href="README.md">简体中文</a></p>

<p align="center">
  <img src="assets/icon-180.png" width="112" alt="Personal AI Memory icon">
</p>

<h1 align="center">Personal AI Memory · 多维记忆</h1>

<p align="center"><strong>Local-first encrypted long-term memory for AI clients.</strong><br>
Personal profile, practical experience, project decisions, and recent events — kept on your machine and shared only when you approve.</p>

> **Status:** early technical preview (M0, Windows first). The Rust stdio MCP core and the DSH plugin are usable; the DSH marketplace listing is pending. Client templates for Codex, Claude Code, and Antigravity are included below, but only the DSH plugin integration has been verified end-to-end so far.

## Screenshots

Real headless-browser captures of the published plugin frontend and host route talking to the Rust core, using a disposable **synthetic demo vault** (`演示库 · 合成数据`). No personal vault data is shown.

| Awaiting your review | Remembered memories | Data & export |
|---|---|---|
| ![Pending review cards in Personal AI Memory](docs/screenshots/01-pending.png) | ![Confirmed memories in Personal AI Memory](docs/screenshots/02-records.png) | ![Data and export settings in Personal AI Memory](docs/screenshots/03-data.png) |

The explicit plaintext-export confirmation dialog is in [`docs/screenshots/04-export-confirm.png`](docs/screenshots/04-export-confirm.png).

## What it remembers

Personal AI Memory is not another document folder or knowledge-base crawler. It remembers the **small number of things worth carrying into the next conversation**:

| Category | What belongs here | Example |
|---|---|---|
| `about_owner` | Stable facts and preferences about you | "Prefers direct answers and concrete examples." |
| `work_experience` | Reusable lessons from work | "On this machine, cargo's Schannel backend fails; a local HTTP mirror works." |
| `project_decision` | Decisions and their reasons | "Vault uses one encrypted SQLite store as the only commit point." |
| `recent_happenings` | Recent events and follow-ups | "Waiting for the plugin marketplace listing to age past 24 hours." |

Each item also has a sensitivity level: `work`, `personal`, `private`, or `restricted`.

- `work` / `personal` can be read by an authorized AI agent within the levels you granted it.
- `private` / `restricted` stay owner-only: they are visible to you in the local notebook UI, but are excluded from agent-facing reads and automatic recall. An AI may raise `work` to `personal`, but cannot mark a proposal `private` / `restricted` or lower sensitivity.
- AI agents only **propose** changes. They cannot approve them, edit confirmed memories, export, or delete. Confirmed memories change only by an explicit owner action in the local notebook UI or owner CLI.

## How it works

```text
AI client (DSH / Codex / Claude Code / Antigravity)
        │  MCP over stdio, per-agent token in PAI_AGENT_TOKEN
        ▼
personalai-core.exe  ──Rust core──  encrypted SQLite commit store
        ▲                               + in-memory FTS5 CJK index
        │  local settings / review UI / auto recall
DSH plugin (packages/dsh-plugin)      or the experimental Windows tray app
```

- **One store, one transaction boundary.** Records, versions, proposals, audit metadata, and settings live in the same encrypted SQLite database. A change commits in a single transaction; there are no scattered Markdown truth files or cross-file rename dances. SQLite WAL handles crash recovery.
- **Content encryption.** Memory fields are sealed with XChaCha20-Poly1305 before being written. Associated data binds ciphertext to `vault | record | version | purpose`, so ciphertext cannot be swapped between records or versions. Requires the current Windows DPAPI user context to unwrap the stored key, or an explicitly supplied `PAI_MASTER_KEY` / `PAI_RECOVERY_KEY` for development and recovery.
- **Key protection.** On Windows the vault master key is wrapped with DPAPI (`CurrentUser`) in `key.dpapi`. Vault creation prints a printable recovery key once; store it offline, never paste it into an AI chat. There is no in-app reveal/rotate command in this preview — save it at creation time.
- **Search without plaintext spill.** The FTS5 full-text index lives in an in-memory SQLite database built from decrypted active records after unlock, and refreshed before reads when another process committed to the vault. If the incremental in-memory update fails after a commit, Core rebuilds the index from the decrypted records. No term-level index is written to disk. Search uses Unicode tokenization plus CJK bigrams so short Chinese queries work. Ranking is deterministic BM25; there are no embeddings or network calls.
- **Soft delete first.** Deleting a record moves it to the recycle bin; purging removes the record and its versions, and drops it from the in-memory index. Existing plaintext exports are outside the vault's reach and are called out in the UI.
- **Metadata-only audit trail.** Audit entries carry event metadata and keyed fingerprints, never memory text. Fingerprints use a vault-derived HMAC key rather than an unkeyed hash of low-entropy content.
- **Portable formats are not the database.** Plaintext Markdown export exists for portability and manual archiving, with a clear warning. Encrypted backup/restore and Markdown round-trip import remain roadmap items and are not part of this preview.

### Honest security boundary

DPAPI protects vault files at rest against other OS accounts and offline disk access. It does **not** isolate the process from software or an AI agent already running as the same Windows user with shell access. Unlocked memory is in that process's RAM; pagefiles, crash dumps, screen capture, clipboard, or an owner-approved plaintext export are outside what this prototype prevents. `private` / `restricted` handling is enforced in the core and omitted from agent-facing output. Treat this as a carefully designed early prototype, not an audited security product.

## Repository layout

```text
src/                 Rust core, crypto, stdio MCP server, owner CLI, DPAPI wrapper, experimental tray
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

# Create the vault. Save the recovery key shown at the end somewhere offline.
& (Join-Path $App 'personalai-core.exe') init $Vault

# Register one agent identity per client. Copy each token into that client's
# local MCP configuration; tokens are shown once and never go in this repo.
& (Join-Path $App 'personalai-core.exe') add-agent $Vault dsh work,personal
```

Then point your client at the core. Full templates: [DSH plugin](packages/dsh-plugin/README.md) · [Codex](docs/clients/codex.md) · [Claude Code](docs/clients/claude-code.md) · [Antigravity](docs/clients/antigravity.md). All three non-DSH templates use a standard stdio MCP command and have not been verified live yet. The MCP subcommand is `serve <vault>`; authentication comes from `PAI_AGENT_TOKEN` in the child environment, never from a token passed as an argument.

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

The core exposes eight agent-facing MCP tools over newline-delimited JSON-RPC 2.0 on stdio:

| Tool | Purpose |
|---|---|
| `get_profile` | Show the vault identity, trust rules, visible scopes, and counts (no sensitive bodies) |
| `search_memory` | Search confirmed memories visible to this agent, optionally by category |
| `get_memory_by_id` | Fetch one visible active memory |
| `get_memory_history` | Version history for a visible memory |
| `get_project_context` | Assemble a budgeted context pack for a named project |
| `get_context_pack` | Return a budgeted pack of confirmed memories visible to this agent |
| `propose_memory_update` | Propose a new memory, an update, or a forget request |
| `withdraw_proposal` | Withdraw a pending proposal owned by this agent before the owner reviews it |

Agent-facing tools never include approve, reject, edit, export, delete, or purge. The server identifies the caller by the per-agent token from `PAI_AGENT_TOKEN` (never by an agent name supplied in tool arguments). All eight read/propose tools are listed to an authenticated agent; every call enforces the token identity's granted sensitivity levels and ownership (an agent can withdraw only its own pending proposal). New proposals enter the notebook's **待你确认** tab for an explicit owner decision.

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
- Stdio MCP handshake, tool listing, propose → owner review → approve/reject flow, read tools, withdraw.
- DSH plugin: settings notebook UI, automatic recall, pending review decisions, confirmed-memory editor, plaintext export, and local diagnostics.
- Experimental Windows tray app (`src/bin/personalai_tray.rs`, separate from the core quick-start): tray menu plus a native notebook window built with `--bin personalai-tray`. Run it from the repo root with `cargo run --release --bin personalai-tray -- --vault "$env:LOCALAPPDATA\PersonalAI\vault"` so it can find `assets/`; the tray is not part of the verified MCP/plugin path and its icons/copy are still being polished.

**Useful next steps**

- M1 polish: installer-style setup, easier manual setup for DSH, submit the public marketplace entry after the new-repository age requirement is met.
- Verify Codex, Claude Code, and Antigravity templates end-to-end (not yet tested).
- Encrypted backup/restore and Markdown round-trip import.
- Encrypted cross-device sync with conflict review; never expose plaintext indexes.
- Optional embeddings **in memory only**, configurable and off by default, for semantic recall.
- More automated acceptance tests in the repository; signed releases and reproducible builds.

## License

[MIT](LICENSE) © 2026 Mayse27
