use personalai::core::{ProposalIn, RecordInput, Vault};
use personalai::crypto::{self, MasterKey};
use personalai::dpapi;
use std::collections::HashSet;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

fn unlock(dir: &Path) -> Result<MasterKey, String> {
    if let Ok(h) = std::env::var("PAI_MASTER_KEY") { return MasterKey::from_hex(&h); }
    if let Ok(r) = std::env::var("PAI_RECOVERY_KEY") { return crypto::decode_recovery_key(&r); }
    let kf = dir.join("key.dpapi");
    if kf.exists() {
        let blob = fs::read(&kf).map_err(|x| format!("read key.dpapi: {x}"))?;
        let raw = dpapi::unprotect(&blob)?;
        let k = MasterKey::from_hex(&hex::encode(raw))?;
        return Ok(k);
    }
    Err("vault is locked: no usable PAI_MASTER_KEY / key.dpapi. Use owner DC or PAI_RECOVERY_KEY on a machine where DPAPI is unavailable.".into())
}
fn open(dir: &str) -> Result<Vault, String> { let k = unlock(Path::new(dir))?; Vault::open(Path::new(dir), &k) }
fn token_from(args: &[String]) -> Result<String, String> {
    if let Ok(t) = std::env::var("PAI_AGENT_TOKEN") { return Ok(t); }
    for i in 0..args.len() { if args[i] == "--token" { return args.get(i + 1).cloned().ok_or("--token needs a value".into()); } }
    Err("agent token required (--token or PAI_AGENT_TOKEN)".into())
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let cmd = args.first().map(|s| s.as_str()).unwrap_or("help");
    let res: Result<(), String> = match cmd {
        "init" => (|| {
            let dir = args.get(1).ok_or("usage: personalai init <dir>")?;
            let key = match std::env::var("PAI_MASTER_KEY") { Ok(h) => MasterKey::from_hex(&h)?, Err(_) => MasterKey::generate() };
            let (v, recovery) = Vault::create(Path::new(dir), Some(key.clone()))?;
            let blob = dpapi::protect(&key.0)?;
            fs::write(Path::new(dir).join("key.dpapi"), blob).map_err(|x| format!("write key.dpapi: {x}"))?;
            println!("vault created: {}", v.dir.join("vault.db").display());
            println!("vault_id: {}", v.vault_id);
            println!("DPAPI key protector: key.dpapi (CurrentUser). This is per-user at-rest protection, not isolation from malware running as this user.");
            // The recovery key is the ONLY way back in if this Windows account,
            // its DPAPI key or the machine itself is lost. Show it once, here,
            // so the owner can write it down by hand; never persist it next to
            // the vault or in logs.
            println!("recovery_key: {recovery}");
            println!("请立即把这串恢复密钥手抄到离线的地方或密码管理器里，只显示这一次。Windows 账号损坏、重装系统或换电脑后，vault.db 和 key.dpapi 都解不开，只有它能重新打开记忆库；谁拿到它都能解密记忆库，别存在这台电脑上，也别发给任何人。");
            Ok(())
        })(),
        "add-agent" => (|| {
            let dir = args.get(1).ok_or("usage: personalai add-agent <dir> <id> <work|personal,...>")?;
            let id = args.get(2).ok_or("agent id missing")?;
            let allowed: Vec<String> = args.get(3).map(|s| s.split(',').map(|x| x.to_string()).collect()).unwrap_or_default();
            if allowed.is_empty() { return Err("grant one or more of: work,personal".into()); }
            let mut v = open(dir)?;
            let token = v.add_agent(id, &allowed)?;
            println!("agent {id} registered; allowed={allowed:?}");
            println!("AGENT TOKEN (shown once, give only to that agent via its config):\n{token}");
            Ok(())
        })(),
        "list-agents" => (|| {
            let dir = args.get(1).ok_or("usage: personalai list-agents <dir>")?;
            let v = open(dir)?;
            println!("{}", serde_json::to_string_pretty(&v.list_agents()?).map_err(|x| x.to_string())?);
            Ok(())
        })(),
        "recovery-key" => (|| {
            // Owner-only: derives the same PAI1 key from the master key that
            // key.dpapi unlocks for this Windows account. Used once by the
            // plugin to remind owners whose vault predates the first-run notice.
            let dir = args.get(1).ok_or("usage: personalai recovery-key <dir>")?;
            let key = unlock(Path::new(dir))?;
            let _ = Vault::open(Path::new(dir), &key)?;
            println!("recovery_key: {}", crypto::encode_recovery_key(&key));
            Ok(())
        })(),
        "revoke-agent" => (|| {
            let dir = args.get(1).ok_or("usage: personalai revoke-agent <dir> <agent_id>")?;
            let id = args.get(2).ok_or("agent id missing")?;
            let mut v = open(dir)?;
            v.revoke_agent(id)?;
            println!("agent {id} revoked; its token no longer works.");
            Ok(())
        })(),
        "rotate-agent-token" => (|| {
            let dir = args.get(1).ok_or("usage: personalai rotate-agent-token <dir> <agent_id>")?;
            let id = args.get(2).ok_or("agent id missing")?;
            let mut v = open(dir)?;
            let token = v.rotate_agent_token(id)?;
            println!("agent {id} rotated; the previous token no longer works.");
            println!("AGENT TOKEN (shown once, give only to that agent via its config):\n{token}");
            Ok(())
        })(),
        "serve" => (|| {
            let dir = args.get(1).cloned().or_else(|| std::env::var("PAI_VAULT").ok()).ok_or("usage: personalai serve <dir> [--token T]")?;
            let token = token_from(&args)?;
            let _ = &token;
            let mut v = open(&dir)?;
            let _ = v.authenticate(&token)?;
            personalai::mcp::serve(&mut v, &token)
        })(),
        "propose" => (|| {
            let dir = args.get(1).ok_or("usage: personalai propose <dir> --token T  (ProposalIn JSON on stdin or '<json>')")?;
            let token = token_from(&args)?;
            let input: ProposalIn = if let Some(j) = args.iter().skip(2).find(|a| a.trim_start().starts_with('{')) {
                serde_json::from_str(j).map_err(|x| x.to_string())?
            } else {
                let mut raw = String::new();
                std::io::stdin().read_to_string(&mut raw).map_err(|x| x.to_string())?;
                serde_json::from_str(&raw).map_err(|x| x.to_string())?
            };
            let mut v = open(dir)?;
            let agent = v.authenticate(&token)?;
            println!("{}", v.propose(&agent, &input)?);
            Ok(())
        })(),
        "remember" => (|| {
            // Background auto-extraction uses this same authenticated, guarded
            // unverified path as remember_working_memory. Input is RecordInput
            // JSON on stdin so note bodies never appear on a process command line.
            let dir = args.get(1).ok_or("usage: personalai remember <dir> --token T  (RecordInput JSON on stdin)")?;
            let token = token_from(&args)?;
            let mut raw = String::new();
            std::io::stdin().read_to_string(&mut raw).map_err(|x| x.to_string())?;
            let input: RecordInput = serde_json::from_str(&raw).map_err(|x| x.to_string())?;
            let mut v = open(dir)?;
            let agent = v.authenticate(&token)?;
            println!("{}", v.remember(&agent, &input)?);
            Ok(())
        })(),
        "remember-confirmed" => (|| {
            // Explicit owner command path: writes straight into the confirmed
            // layer after the same authenticated, scoped validation. Input is
            // RecordInput JSON on stdin so memory bodies never appear in argv.
            let dir = args.get(1).ok_or("usage: personalai remember-confirmed <dir> --token T  (RecordInput JSON on stdin)")?;
            let token = token_from(&args)?;
            let mut raw = String::new();
            std::io::stdin().read_to_string(&mut raw).map_err(|x| x.to_string())?;
            let input: RecordInput = serde_json::from_str(&raw).map_err(|x| x.to_string())?;
            let mut v = open(dir)?;
            let agent = v.authenticate(&token)?;
            println!("{}", v.remember_confirmed(&agent, &input)?);
            Ok(())
        })(),
        "pending" => (|| {
            let dir = args.get(1).ok_or("usage: personalai pending <dir>")?;
            let mut v = open(dir)?;
            println!("{}", serde_json::to_string_pretty(&v.pending_proposals(None)?).map_err(|x| x.to_string())?);
            Ok(())
        })(),
        "approve" | "reject" => (|| {
            let dir = args.get(1).ok_or("usage: personalai approve|reject <dir> <proposal_id>")?;
            let id = args.get(2).ok_or("proposal id missing")?;
            let mut v = open(dir)?;
            let r = v.decide(id, cmd == "approve")?;
            println!("{}", serde_json::to_string_pretty(&r).unwrap_or_default());
            Ok(())
        })(),
        "search" => (|| {
            let dir = args.get(1).ok_or("usage: personalai search <dir> --token T <query>")?;
            let token = token_from(&args)?;
            let q = args.iter().skip(2).filter(|a| a.as_str() != "--token" && a.as_str() != token.as_str() && a.as_str() != dir).cloned().collect::<Vec<String>>().join(" ");
            let mut v = open(dir)?;
            let agent = v.authenticate(&token)?;
            let r = v.search(&agent, &q, 10)?;
            println!("{}", serde_json::to_string_pretty(&r).map_err(|x| x.to_string())?);
            Ok(())
        })(),
        "recall" => (|| {
            let dir = args.get(1).ok_or("usage: personalai recall <dir> --token T --query <text> [--budget N] [--project P] [--category C]")?;
            let token = token_from(&args)?;
            let mut query: Option<String> = None;
            let mut budget: usize = 2000;
            let mut project: Option<String> = None;
            let mut category: Option<String> = None;
            let mut muted_ids: HashSet<String> = HashSet::new();
            let mut i = 2usize;
            while i < args.len() {
                match args[i].as_str() {
                    "--token" => { i += 2; }
                    "--query" => { query = Some(args.get(i + 1).cloned().ok_or("--query needs a value")?); i += 2; }
                    "--budget" => { budget = args.get(i + 1).ok_or("--budget needs a value")?.parse::<usize>().map_err(|_| "--budget must be an integer")?; i += 2; }
                    "--project" => { project = Some(args.get(i + 1).cloned().ok_or("--project needs a value")?); i += 2; }
                    "--category" => { category = Some(args.get(i + 1).cloned().ok_or("--category needs a value")?); i += 2; }
                    "--exclude" => {
                        let raw = args.get(i + 1).ok_or("--exclude needs a value")?;
                        for id in raw.split(',') { let id = id.trim(); if !id.is_empty() && id.len() <= 80 { muted_ids.insert(id.to_string()); } }
                        i += 2;
                    }
                    other if query.is_none() && !other.starts_with("--") => { query = Some(other.to_string()); i += 1; }
                    _ => { i += 1; }
                }
            }
            let query = query.unwrap_or_default();
            let mut v = open(dir)?;
            let agent = v.authenticate(&token)?;
            let r = v.recall_excluding(&agent, &query, budget, project.as_deref(), category.as_deref(), &muted_ids)?;
            println!("{}", serde_json::to_string(&r).map_err(|x| x.to_string())?);
            Ok(())
        })(),
        "epoch" => (|| {
            let dir = args.get(1).ok_or("usage: personalai epoch <dir> --token T")?;
            let token = token_from(&args)?;
            let mut v = open(dir)?;
            let _agent = v.authenticate(&token)?;
            println!("{}", v.state_epoch()?);
            Ok(())
        })(),
        "verify" => (|| {
            let dir = args.get(1).ok_or("usage: personalai verify <dir>")?;
            let mut v = open(dir)?;
            println!("{}", serde_json::to_string_pretty(&v.verify()?).map_err(|x| x.to_string())?);
            Ok(())
        })(),
        "ui-overview" => (|| {
            let dir = args.get(1).ok_or("usage: personalai ui-overview <dir>")?;
            let mut v = open(dir)?;
            let quick = args.iter().skip(2).any(|a| a == "--quick");
            let overview = if quick { v.ui_overview_quick()? } else { v.ui_overview()? };
            println!("{}", serde_json::to_string(&overview).map_err(|x| x.to_string())?);
            Ok(())
        })(),
        "ui-decide" => (|| {
            let dir = args.get(1).ok_or("usage: personalai ui-decide <dir> <approve|reject> <proposal_id>")?;
            let choice = args.get(2).map(|s| s.as_str()).unwrap_or("");
            if choice != "approve" && choice != "reject" { return Err("decision must be approve or reject".into()); }
            let id = args.get(3).ok_or("proposal id missing")?;
            let mut v = open(dir)?;
            let r = v.decide(id, choice == "approve")?;
            println!("{}", serde_json::to_string(&r).map_err(|x| x.to_string())?);
            Ok(())
        })(),
        "owner-add" => (|| {
            let dir = args.get(1).ok_or("usage: personalai owner-add <dir>  (RecordInput JSON on stdin)")?;
            let mut raw = String::new();
            std::io::stdin().read_to_string(&mut raw).map_err(|x| x.to_string())?;
            let input: RecordInput = serde_json::from_str(&raw).map_err(|x| x.to_string())?;
            let mut v = open(dir)?;
            println!("{}", serde_json::to_string(&v.owner_add(&input)?).map_err(|x| x.to_string())?);
            Ok(())
        })(),
        "owner-update" => (|| {
            let dir = args.get(1).ok_or("usage: personalai owner-update <dir> <record_id> <expected_version|->  (RecordInput JSON on stdin)")?;
            let id = args.get(2).ok_or("record id missing")?;
            let expected = match args.get(3).map(|s| s.as_str()) {
                Some("-") | None => None,
                Some(s) => Some(s.parse::<u64>().map_err(|_| "expected_version must be an integer or -")?),
            };
            let mut raw = String::new();
            std::io::stdin().read_to_string(&mut raw).map_err(|x| x.to_string())?;
            let input: RecordInput = serde_json::from_str(&raw).map_err(|x| x.to_string())?;
            let mut v = open(dir)?;
            println!("{}", serde_json::to_string(&v.owner_update(id, expected, &input)?).map_err(|x| x.to_string())?);
            Ok(())
        })(),
        "owner-trash" | "owner-restore" | "owner-purge" => (|| {
            let dir = args.get(1).ok_or("usage: personalai owner-trash|owner-restore|owner-purge <dir> <record_id>")?;
            let id = args.get(2).ok_or("record id missing")?;
            let mut v = open(dir)?;
            let r = match cmd {
                "owner-trash" => v.owner_trash(id)?,
                "owner-restore" => v.owner_restore(id)?,
                _ => v.owner_purge(id)?,
            };
            println!("{}", serde_json::to_string(&r).map_err(|x| x.to_string())?);
            Ok(())
        })(),
        "export" => (|| {
            let dir = args.get(1).ok_or("usage: personalai export <dir> <out-dir>")?;
            let out = args.get(2).ok_or("output dir missing")?;
            let mut v = open(dir)?;
            eprintln!("WARNING: 导出的是明文 Markdown。请只放到你信任的、加密或受保护的目录；旧导出不会跟随 forget 自动删除。");
            let n = v.export(Path::new(out))?;
            println!("exported {n} active records (PLAINTEXT) to {out}");
            Ok(())
        })(),
        _ => { eprintln!("Personal AI M0 prototype\ncommands: init <dir> | add-agent <dir> <id> <work,personal> | serve <dir> | propose <dir> --token T <json> | remember <dir> --token T (stdin JSON) | remember-confirmed <dir> --token T (stdin JSON) | pending <dir> | approve|reject <dir> <id> | search <dir> --token T <q> | verify <dir> | export <dir> <out> | ui-overview <dir> | ui-decide <dir> approve|reject <proposal_id> | owner-add <dir> (stdin JSON) | owner-update <dir> <id> <version|-> (stdin JSON) | owner-trash|owner-restore|owner-purge <dir> <id>"); Ok(()) }
    };
    if let Err(e) = res { eprintln!("error: {e}"); std::process::exit(1); }
}
