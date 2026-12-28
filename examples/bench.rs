//! M0 benchmark harness: real encrypted vault, real per-record transactions.
//! Run: cargo run --offline --example bench -- [N] [dir]
use personalai::core::{ProposalIn, Vault};
use personalai::crypto::MasterKey;
use std::fs;
use std::path::PathBuf;
use std::time::Instant;

fn dir_size(p: &PathBuf) -> u64 {
    fs::read_dir(p).map(|rd| rd.filter_map(|e| e.ok()).filter_map(|e| e.metadata().ok()).filter(|m| m.is_file()).map(|m| m.len()).sum()).unwrap_or(0)
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let n: usize = args.get(1).and_then(|x| x.parse().ok()).unwrap_or(5000);
    let dir = PathBuf::from(args.get(2).cloned().unwrap_or_else(|| format!("m0-bench-{n}")));
    if dir.exists() { fs::remove_dir_all(&dir).unwrap(); }
    let key = MasterKey::generate();
    let (mut v, _recovery) = Vault::create(&dir, Some(key.clone())).unwrap();
    let token = v.add_agent("bench-agent", &["work".into(), "personal".into()]).unwrap();
    let agent = v.authenticate(&token).unwrap();
    println!("seed_records={n}");
    let t = Instant::now();
    for i in 0..n {
        let p = ProposalIn {
            kind: "new".into(),
            category: Some("recent_happenings".into()),
            title: Some(format!("项目记录 {i} 的秘密标记 SECRET_CANARY_BENCH")),
            body: Some(format!("这是第 {i} 条本地记忆正文，包含项目进度、会议结论和一些只给主人看的细节。主题编号 {}，常用检索词：项目进度 会议结论 个人偏好 旅行计划。", i % 37)),
            project: Some(["work", "life", "study", "ideas"][i % 4].to_string()),
            tags: Some(vec!["bench".into(), format!("tag{}", i % 11)]),
            sensitivity: Some(if i % 3 == 0 { "personal".into() } else { "work".into() }),
            target_id: None, base_version: None,
            reason: Some("benchmark seed proposal".into()),
        };
        let pid = v.propose(&agent, &p).unwrap();
        v.decide(&pid, true).unwrap();
    }
    let seed_elapsed = t.elapsed();
    let bytes = dir_size(&dir);
    println!("seed_seconds={:.3} per_record_ms={:.3} dir_bytes={}", seed_elapsed.as_secs_f64(), seed_elapsed.as_secs_f64() * 1000.0 / n as f64, bytes);
    drop(v);

    // Wrong key must fail before indexing.
    if Vault::open(&dir, &MasterKey::generate()).is_ok() { panic!("wrong key unexpectedly opened vault"); }
    let mut unlock = Vec::new();
    for _ in 0..3 {
        let t = Instant::now();
        let v = Vault::open(&dir, &key).unwrap();
        unlock.push(t.elapsed().as_secs_f64() * 1000.0);
        drop(v);
    }
    unlock.sort_by(|a, b| a.partial_cmp(b).unwrap());
    println!("unlock_rebuild_ms_runs={:?} median={:.1}", unlock.iter().map(|x| (*x * 10.0).round() / 10.0).collect::<Vec<_>>(), unlock[1]);

    let mut v = Vault::open(&dir, &key).unwrap();
    let agent = v.authenticate(&token).unwrap();
    for q in ["项目进度", "会议结论", "旅行计划", "主题编号 36", "bench"] {
        let t = Instant::now();
        let r = v.search(&agent, q, 10).unwrap();
        let ms = t.elapsed().as_secs_f64() * 1000.0;
        println!("search query={q:?} ms={ms:.1} engine={} hits={} first={}", r.engine, r.hits.len(), r.hits.first().map(|h| h.id.as_str()).unwrap_or("-"));
    }
    let t = Instant::now();
    let pack = v.context_pack(&agent, 12000, None).unwrap();
    println!("context_pack budget=12000 ms={:.1} chars={} (refreshes index each call)", t.elapsed().as_secs_f64() * 1000.0, pack.chars().count());
    println!("context_pack_has_truncation_notice={}", pack.contains("预算") || pack.contains("truncated") || pack.contains("截断"));

    // Raw-byte scan: canary and known plaintext words must not exist on disk in any file.
    let needles: Vec<&[u8]> = vec![b"SECRET_CANARY_BENCH", "项目进度".as_bytes(), "会议结论".as_bytes()];
    let mut hits = 0usize;
    for ent in fs::read_dir(&dir).unwrap() {
        let ent = ent.unwrap(); if !ent.path().is_file() { continue; }
        let data = fs::read(ent.path()).unwrap();
        for needle in &needles {
            let c = data.windows(needle.len()).filter(|w| *w == *needle).count();
            if c > 0 { println!("RAW_PLAINTEXT_HIT file={:?} needle={:?} count={c}", ent.file_name(), String::from_utf8_lossy(needle)); hits += 1; }
        }
    }
    println!("raw_plaintext_scan_hits={hits}");
    println!("final_dir_bytes={}", dir_size(&dir));
    if hits != 0 { std::process::exit(2); }
}
