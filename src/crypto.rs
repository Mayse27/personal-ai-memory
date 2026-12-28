//! Cryptography helpers for Personal AI M0.
//!
//! - Master key: 32 random bytes. Never written to disk in clear by the Core.
//! - Payload encryption: XChaCha20-Poly1305, 256-bit key, 192-bit random nonce.
//! - AAD binds vault_id | object id | version | purpose so ciphertext cannot be
//!   swapped between records, versions, or proposals.
//! - Audit fingerprints use HMAC-SHA256 under a derived key, never raw content.
use chacha20poly1305::aead::{Aead, Payload};
use chacha20poly1305::{KeyInit, XChaCha20Poly1305, XNonce};
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};
use zeroize::{Zeroize, ZeroizeOnDrop};

type HmacSha256 = Hmac<Sha256>;

#[derive(Clone, Zeroize, ZeroizeOnDrop)]
pub struct MasterKey(pub [u8; 32]);

pub fn random_bytes(n: usize) -> Vec<u8> {
    let mut b = vec![0u8; n];
    getrandom::getrandom(&mut b).expect("OS CSPRNG unavailable");
    b
}

pub fn random_array<const N: usize>() -> [u8; N] {
    let mut b = [0u8; N];
    getrandom::getrandom(&mut b).expect("OS CSPRNG unavailable");
    b
}

impl MasterKey {
    pub fn generate() -> Self {
        MasterKey(random_array::<32>())
    }

    /// 64 hex chars for display-free storage wrappers only; never log this.
    pub fn hex(&self) -> String {
        hex::encode(self.0)
    }

    pub fn from_hex(s: &str) -> Result<Self, String> {
        let v = hex::decode(s.trim()).map_err(|_| "bad hex key".to_string())?;
        if v.len() != 32 {
            return Err("master key must be 32 bytes".into());
        }
        let mut k = [0u8; 32];
        k.copy_from_slice(&v);
        Ok(MasterKey(k))
    }

    pub fn sha256(&self) -> [u8; 32] {
        Sha256::digest(self.0).into()
    }

    fn subkey(&self, label: &[u8]) -> [u8; 32] {
        let mut mac = <HmacSha256 as Mac>::new_from_slice(&self.0).expect("hmac key");
        mac.update(label);
        mac.finalize().into_bytes().into()
    }

    pub fn key_check(&self) -> String {
        hex::encode(self.subkey(b"pai-key-check-v1"))
    }

    pub fn fingerprint(&self, canonical_payload: &[u8]) -> String {
        let k = self.subkey(b"pai-audit-fingerprint-v1");
        let mut mac = <HmacSha256 as Mac>::new_from_slice(&k).expect("hmac key");
        mac.update(canonical_payload);
        hex::encode(mac.finalize().into_bytes())
    }

    pub fn token_hash(&self, token: &[u8]) -> String {
        let k = self.subkey(b"pai-agent-token-v1");
        let mut mac = <HmacSha256 as Mac>::new_from_slice(&k).expect("hmac key");
        mac.update(token);
        hex::encode(mac.finalize().into_bytes())
    }
}

pub struct Sealed {
    pub nonce: [u8; 24],
    pub ciphertext: Vec<u8>,
}

fn aad(vault_id: &str, object_id: &str, version: u64, purpose: &str) -> Vec<u8> {
    format!("pai-v1|{vault_id}|{object_id}|{version}|{purpose}").into_bytes()
}

pub fn seal(
    key: &MasterKey,
    vault_id: &str,
    object_id: &str,
    version: u64,
    purpose: &str,
    plaintext: &[u8],
) -> Result<Sealed, String> {
    let cipher = XChaCha20Poly1305::new_from_slice(&key.0).map_err(|e| e.to_string())?;
    let nonce_bytes: [u8; 24] = random_array::<24>();
    let nonce = XNonce::from_slice(&nonce_bytes);
    let aad = aad(vault_id, object_id, version, purpose);
    let ciphertext = cipher
        .encrypt(nonce, Payload { msg: plaintext, aad: &aad })
        .map_err(|_| "AEAD seal failed".to_string())?;
    Ok(Sealed { nonce: nonce_bytes, ciphertext })
}

pub fn open(
    key: &MasterKey,
    vault_id: &str,
    object_id: &str,
    version: u64,
    purpose: &str,
    nonce: &[u8],
    ciphertext: &[u8],
) -> Result<Vec<u8>, String> {
    if nonce.len() != 24 {
        return Err("bad nonce length".into());
    }
    let cipher = XChaCha20Poly1305::new_from_slice(&key.0).map_err(|e| e.to_string())?;
    let aad = aad(vault_id, object_id, version, purpose);
    cipher
        .decrypt(XNonce::from_slice(nonce), Payload { msg: ciphertext, aad: &aad })
        .map_err(|_| "AEAD open failed (wrong key or tampered ciphertext/AAD)".to_string())
}

// ---- Human-transcribable recovery key (raw master key + checksum, Crockford base32) ----

const ALPHABET: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";

fn b32_encode(data: &[u8]) -> String {
    let mut out = String::new();
    let mut bits: u32 = 0;
    let mut nbits: u32 = 0;
    for &b in data {
        bits = (bits << 8) | b as u32;
        nbits += 8;
        while nbits >= 5 {
            nbits -= 5;
            out.push(ALPHABET[((bits >> nbits) & 31) as usize] as char);
        }
    }
    if nbits > 0 {
        out.push(ALPHABET[((bits << (5 - nbits)) & 31) as usize] as char);
    }
    out
}

fn b32_decode(s: &str) -> Result<Vec<u8>, String> {
    let mut bits: u32 = 0;
    let mut nbits: u32 = 0;
    let mut out = Vec::new();
    for c in s.chars() {
        let c = c.to_ascii_uppercase();
        let v = ALPHABET
            .iter()
            .position(|&x| x as char == c)
            .ok_or_else(|| format!("invalid recovery-key character: {c}"))? as u32;
        bits = (bits << 5) | v;
        nbits += 5;
        if nbits >= 8 {
            nbits -= 8;
            out.push(((bits >> nbits) & 0xFF) as u8);
        }
    }
    Ok(out)
}

/// Format: PAI1-XXXXX-XXXXX-... (52 chars key + 4 chars checksum).
pub fn encode_recovery_key(key: &MasterKey) -> String {
    let raw = b32_encode(&key.0);
    let digest = Sha256::digest(key.0);
    let check = &b32_encode(&digest[..3])[..4];
    let full = format!("{raw}{check}");
    let mut groups = Vec::new();
    for chunk in full.as_bytes().chunks(5) {
        groups.push(std::str::from_utf8(chunk).unwrap());
    }
    format!("PAI1-{}", groups.join("-"))
}

pub fn decode_recovery_key(s: &str) -> Result<MasterKey, String> {
    let compact: String = s
        .trim()
        .chars()
        .filter(|c| *c != '-' && !c.is_whitespace())
        .collect::<String>()
        .to_ascii_uppercase();
    let compact = compact.strip_prefix("PAI1").unwrap_or(&compact).to_string();
    if compact.len() != 56 {
        return Err(format!("recovery key must be 56 base32 chars, got {}", compact.len()));
    }
    let raw = b32_decode(&compact[..52])?;
    let check = &compact[52..];
    if raw.len() != 32 {
        return Err("recovery key decoded to wrong length".into());
    }
    let mut k = [0u8; 32];
    k.copy_from_slice(&raw);
    let key = MasterKey(k);
    let expect = &b32_encode(&Sha256::digest(key.0)[..3])[..4];
    if check != expect {
        return Err("recovery key checksum mismatch".into());
    }
    Ok(key)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seal_open_roundtrip_and_aad_binding() {
        let k = MasterKey::generate();
        let s = seal(&k, "v1", "rec1", 1, "record", "hello 世界".as_bytes()).unwrap();
        assert_eq!(open(&k, "v1", "rec1", 1, "record", &s.nonce, &s.ciphertext).unwrap(), b"hello \xe4\xb8\x96\xe7\x95\x8c");
        assert!(open(&k, "v1", "rec1", 2, "record", &s.nonce, &s.ciphertext).is_err());
        assert!(open(&k, "v1", "rec2", 1, "record", &s.nonce, &s.ciphertext).is_err());
        assert!(open(&k, "v1", "rec1", 1, "record_version", &s.nonce, &s.ciphertext).is_err());
        let k2 = MasterKey::generate();
        assert!(open(&k2, "v1", "rec1", 1, "record", &s.nonce, &s.ciphertext).is_err());
    }

    #[test]
    fn recovery_key_roundtrip_and_typo_rejected() {
        let k = MasterKey::generate();
        let s = encode_recovery_key(&k);
        assert!(s.starts_with("PAI1-"));
        let back = decode_recovery_key(&s).unwrap();
        assert_eq!(back.0, k.0);
        let lower_no_dash = s.to_ascii_lowercase().replace('-', " ");
        assert_eq!(decode_recovery_key(&lower_no_dash).unwrap().0, k.0);
        let wrong = s[..s.len() - 1].to_string() + if s.ends_with('0') { "1" } else { "0" };
        assert!(decode_recovery_key(&wrong).is_err());
    }
}
