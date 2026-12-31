//! Local, optional semantic index for Personal AI Memory.
//!
//! The embedding model is a small Model2Vec static model loaded from disk. It
//! never downloads anything and never writes vectors to the vault: vectors are
//! derived from already-decrypted active records and live in process memory
//! only, exactly like the FTS5 projection. When a model is not installed the
//! caller keeps the lexical index and receives an explicit warning instead of
//! a silent fallback.

use crate::core::MemoryRecord;
use model2vec_rs::model::StaticModel;
use std::collections::HashMap;
use std::path::{Path, PathBuf};

pub const MODEL_DIR_NAME: &str = "blink-multilingual-64M-int8";
const MAX_DOC_CHARS: usize = 4000;
const MAX_QUERY_CHARS: usize = 500;

pub struct SemanticIndex {
    dir: Option<PathBuf>,
    model: Option<StaticModel>,
    attempted: bool,
    load_error: Option<String>,
    /// record id -> (version, updated_at, L2-normalised vector)
    vectors: HashMap<String, (u64, String, Vec<f32>)>,
}

impl SemanticIndex {
    pub fn new() -> Self {
        Self {
            dir: discover_model_dir(),
            model: None,
            attempted: false,
            load_error: None,
            vectors: HashMap::new(),
        }
    }

    /// Explicit model directory for tests, development probes or a custom
    /// installation. Passing None disables semantic search for this vault.
    pub fn set_dir(&mut self, dir: Option<PathBuf>) {
        self.dir = dir;
        self.model = None;
        self.attempted = false;
        self.load_error = None;
        self.vectors.clear();
    }

    fn ensure_loaded(&mut self) -> Result<(), String> {
        if self.model.is_some() {
            return Ok(());
        }
        if self.attempted {
            return Err(self.load_error.clone().unwrap_or_else(|| "语义模型不可用".into()));
        }
        self.attempted = true;
        let Some(dir) = self.dir.as_ref() else {
            let msg = "未找到本地语义模型；本次仅使用词法检索".to_string();
            self.load_error = Some(msg.clone());
            return Err(msg);
        };
        if !dir.is_dir() {
            let msg = format!("语义模型目录不存在（{}）；本次仅使用词法检索", dir.display());
            self.load_error = Some(msg.clone());
            return Err(msg);
        }
        match StaticModel::from_pretrained(dir, None, None, None) {
            Ok(model) => {
                self.model = Some(model);
                Ok(())
            }
            Err(error) => {
                let msg = format!("本地语义模型加载失败（{}）；本次仅使用词法检索", error);
                self.load_error = Some(msg.clone());
                Err(msg)
            }
        }
    }

    /// Synchronise the in-memory vectors with the decrypted active records.
    /// Any edit or deletion changes the key, so stale vectors are dropped.
    fn sync(&mut self, docs: &HashMap<String, MemoryRecord>) -> Result<(), String> {
        self.ensure_loaded()?;
        self.vectors
            .retain(|id, (version, updated_at, _)| docs
                .get(id)
                .is_some_and(|d| d.version == *version && d.updated_at == *updated_at));
        let pending: Vec<(String, u64, String, String)> = docs
            .iter()
            .filter_map(|(id, d)| {
                let fresh = self.vectors.get(id).is_some_and(|(v, u, _)| {
                    *v == d.version && u == &d.updated_at
                });
                if fresh {
                    None
                } else {
                    Some((id.clone(), d.version, d.updated_at.clone(), document_text(d)))
                }
            })
            .collect();
        for (id, version, updated_at, text) in pending {
            let vector = normalize(self.model.as_ref().expect("loaded").encode_single(&text));
            self.vectors.insert(id, (version, updated_at, vector));
        }
        Ok(())
    }

    fn query_vector(&self, query: &str) -> Result<Vec<f32>, String> {
        let text: String = query.trim().chars().take(MAX_QUERY_CHARS).collect();
        if text.is_empty() {
            return Err("empty query".into());
        }
        // Encode the query as typed. The old instruction-style prefix made
        // generic architecture notes look similar to casual chatter; raw
        // queries on the installed static model separate those cases cleanly.
        Ok(normalize(
            self.model.as_ref().expect("loaded").encode_single(&text),
        ))
    }

    /// Return every readable vector's cosine similarity, highest first. The
    /// caller owns authorization and category/project filtering.
    pub fn similarities(
        &mut self,
        query: &str,
        docs: &HashMap<String, MemoryRecord>,
    ) -> Result<Vec<(String, f32)>, String> {
        self.ensure_loaded()?;
        self.sync(docs)?;
        let q = self.query_vector(query)?;
        let mut scored: Vec<(String, f32)> = docs
            .keys()
            .filter_map(|id| {
                self.vectors
                    .get(id)
                    .map(|(_, _, v)| (id.clone(), cosine(&q, v)))
            })
            .filter(|(_, score)| score.is_finite())
            .collect();
        scored.sort_by(|a, b| {
            b.1.partial_cmp(&a.1)
                .unwrap_or(std::cmp::Ordering::Equal)
                .then_with(|| a.0.cmp(&b.0))
        });
        Ok(scored)
    }

    /// Warning to surface beside lexical results if the optional model is not
    /// available. Never called before a search/verify attempt has been made.
    pub fn warning(&self) -> Option<String> {
        if self.model.is_some() {
            None
        } else {
            self.load_error.clone()
        }
    }

    pub fn status_json(&mut self, docs: &HashMap<String, MemoryRecord>) -> serde_json::Value {
        let ok = self.sync(docs).is_ok();
        serde_json::json!({
            "available": ok,
            "model": MODEL_DIR_NAME,
            "model_dir": self.dir.as_ref().map(|p| p.to_string_lossy().to_string()),
            "dimensions": self.model.as_ref().map(|m| m.dim()),
            "indexed_vectors": self.vectors.len(),
            "warning": self.warning(),
        })
    }
}

fn document_text(d: &MemoryRecord) -> String {
    let mut text = format!("{}\n{}", d.title, d.body);
    if !d.project.trim().is_empty() {
        text.push_str("\n项目：");
        text.push_str(&d.project);
    }
    if !d.tags.is_empty() {
        text.push_str("\n标签：");
        text.push_str(&d.tags.join("、"));
    }
    text.chars().take(MAX_DOC_CHARS).collect()
}

fn normalize(mut v: Vec<f32>) -> Vec<f32> {
    let norm = v.iter().map(|x| x * x).sum::<f32>().sqrt();
    if norm > 0.0 && norm.is_finite() {
        for x in &mut v {
            *x /= norm;
        }
    }
    v
}

fn cosine(a: &[f32], b: &[f32]) -> f32 {
    if a.len() != b.len() || a.is_empty() {
        return 0.0;
    }
    a.iter().zip(b).map(|(x, y)| x * y).sum()
}

fn valid_model_dir(path: &Path) -> bool {
    path.join("config.json").is_file()
        && path.join("model.safetensors").is_file()
        && path.join("tokenizer.json").is_file()
}

/// Resolve the bundled model relative to the executable. The installer puts
/// it at `<app>/models/blink-multilingual-64M-int8`; a source build can use
/// `<repo>/target/model/blink-multilingual-64M-int8`.
fn discover_model_dir() -> Option<PathBuf> {
    if std::env::var_os("PERSONALAI_DISABLE_SEMANTIC").is_some() {
        return None;
    }
    if let Some(explicit) = std::env::var_os("PERSONALAI_SEMANTIC_MODEL") {
        let path = PathBuf::from(explicit);
        return valid_model_dir(&path).then_some(path);
    }
    // Unit tests must stay deterministic and fast; they opt in explicitly.
    if cfg!(test) {
        return None;
    }
    let exe = std::env::current_exe().ok()?;
    for ancestor in exe.ancestors().skip(1).take(5) {
        for candidate in [
            ancestor.join("models").join(MODEL_DIR_NAME),
            ancestor.join("model").join(MODEL_DIR_NAME),
        ] {
            if valid_model_dir(&candidate) {
                return Some(candidate);
            }
        }
    }
    None
}
