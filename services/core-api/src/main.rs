use sha2::{Sha256, Digest};
use ed25519_dalek::{Signature, VerifyingKey, SigningKey, Verifier, Signer};
use chrono::{Utc, DateTime};
use rand::Rng;
use base64::{encode, decode};

// ---------------------------------------------------------------------------
// Simple error type
// ---------------------------------------------------------------------------

#[derive(Clone, Debug)]
pub enum TransparencyLogError {
    InvalidSignature,
    MerkleError(String),
    SerdeError(String),
}

impl std::fmt::Display for TransparencyLogError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            TransparencyLogError::InvalidSignature => write!(f, "Invalid signature"),
            TransparencyLogError::MerkleError(msg) => write!(f, "Merkle tree error: {msg}"),
            TransparencyLogError::SerdeError(msg) => write!(f, "Serialization error: {msg}"),
        }
    }
}

impl std::error::Error for TransparencyLogError {}

// ---------------------------------------------------------------------------
// Canonical data types
// ---------------------------------------------------------------------------

#[derive(Clone, Debug, serde::Serialize, serde::Deserialize, PartialEq)]
pub enum ActionType {
    AIModeration,
    AdminRemovePost,
    AdminMarkFalse,
    AdminIssueWarning,
    AdminIssueMute,
    AdminSuspend,
    PostCreated,
    PostCorrected,
    SourceVote,
}

#[derive(Clone, Debug, serde::Serialize, serde::Deserialize, PartialEq)]
pub enum ActorType {
    AI,
    AdminPanel,
}

#[derive(Clone, Debug, serde::Serialize, serde::Deserialize)]
pub struct AdminSignature {
    pub admin_id: String,
    pub signature_hex: String,
}

#[derive(Clone, Debug, serde::Serialize, serde::Deserialize)]
pub struct CheckpointSignature {
    pub ed25519_public_key: String,
    pub ed25519_sig: String,
    pub mldsa44_sig: String,
}

#[derive(Clone, Debug, serde::Serialize, serde::Deserialize)]
pub struct LogEntry {
    pub entry_id: String,
    pub timestamp: String,
    pub action_type: ActionType,
    pub content_commitment: String,
    pub policy_reason: Option<String>,
    pub actor_type: ActorType,
    pub model_version: Option<String>,
    pub admin_signatures: Vec<AdminSignature>,
    pub prev_hash: String,
}

// ---------------------------------------------------------------------------
// Append-only Merkle tree transparency log
// ---------------------------------------------------------------------------

pub struct TransparencyLog {
    entries: Vec<LogEntry>,
    merkle_root_cache: Option<String>,
    tree_size_cache: Option<usize>,
}

impl TransparencyLog {
    pub fn new() -> Self {
        TransparencyLog {
            entries: Vec::new(),
            merkle_root_cache: None,
            tree_size_cache: None,
        }
    }

    pub fn append(&mut self, mut entry: LogEntry) -> String {
        let prev_hash = if self.entries.is_empty() {
            Self::genesis_hash()
        } else {
            let last = &self.entries[self.entries.len() - 1];
            last.content_commitment.clone()
        };
        let prev_with_hash = format!("{}", prev_hash);
        entry.prev_hash = prev_with_hash;

        let commitment = Self::compute_content_commitment(&entry);
        entry.content_commitment = commitment.clone();

        self.entries.push(entry);

        self.merkle_root_cache = None;
        self.tree_size_cache = None;

        commitment
    }

    fn genesis_hash() -> String {
        "0".repeat(64)
    }

    fn compute_content_commitment(entry: &LogEntry) -> String {
        let json = serde_json::to_string(entry).unwrap();
        let mut hasher = Sha256::new();
        hasher.update(json.as_bytes());
        hex::encode(hasher.finalize())
    }

    pub fn rebuild_merkle_root(&mut self) -> String {
        if self.entries.is_empty() {
            return Self::genesis_hash();
        }

        let mut layer: Vec<String> = self
            .entries
            .iter()
            .map(|e| e.content_commitment.clone())
            .collect();

        while layer.len() > 1 {
            if layer.len() % 2 == 1 {
                layer.push(layer.last().unwrap().clone());
            }
            let mut next_layer = Vec::new();
            for chunk in layer.chunks(2) {
                let combined = chunk[0].to_string() + &chunk[1].to_string();
                let mut hasher = Sha256::new();
                hasher.update(combined.as_bytes());
                next_layer.push(hex::encode(hasher.finalize()));
            }
            layer = next_layer;
        }

        let root = layer.first().unwrap().clone();
        self.merkle_root_cache = Some(root.clone());
        self.tree_size_cache = Some(self.entries.len());
        root
    }

    pub fn merkle_root(&mut self) -> String {
        self.merkle_root_cache
            .clone()
            .unwrap_or_else(|| self.rebuild_merkle_root())
    }

    pub fn tree_size(&self) -> usize {
        self.tree_size_cache.unwrap_or(self.entries.len())
    }

    pub fn inclusion_proof(&self, index: usize) -> Vec<String> {
        let size = self.tree_size();
        if index >= size {
            return Vec::new();
        }

        let mut proof = Vec::new();
        let mut nodes: Vec<String> = self
            .entries
            .iter()
            .map(|e| e.content_commitment.clone())
            .collect();

        let mut layer = nodes.clone();
        let mut target_size = 1;
        while target_size < layer.len() {
            target_size <<= 1;
        }
        if layer.len() < target_size {
            layer.push(layer.last().unwrap().clone());
        }

        let mut idx = index;
        let mut layer_size = layer.len();

        while layer_size > 1 {
            let sibling_idx = if idx % 2 == 0 { idx + 1 } else { idx - 1 };
            if sibling_idx < layer.len() {
                proof.push(layer[sibling_idx].clone());
            }
            idx /= 2;
            let mut next_layer = Vec::new();
            for chunk in layer.chunks(2) {
                let combined = chunk[0].to_string() + &chunk[1].to_string();
                let mut hasher = Sha256::new();
                hasher.update(combined.as_bytes());
                next_layer.push(hex::encode(hasher.finalize()));
            }
            layer = next_layer;
            layer_size = layer.len();
        }
        proof
    }

    pub fn verify_inclusion_proof(&self, index: usize, proof: &[String], expected_root: String) -> bool {
        if proof.is_empty() && self.tree_size() <= 1 {
            return self.tree_size() == 1 && index == 0;
        }

        let mut current_hash = self
            .entries
            .get(index)
            .map(|e| &e.content_commitment)
            .unwrap_or(&String::from(""))
            .clone();

        let mut idx = index;
        let mut size = self.tree_size();
        let mut pi_idx = 0;

        while size > 1 {
            let sibling_hash = proof.get(pi_idx).cloned().unwrap_or(current_hash.clone());
            pi_idx += 1;

            let left = if idx % 2 == 0 {
                current_hash.clone()
            } else {
                sibling_hash.clone()
            };
            let right = if idx % 2 == 0 {
                sibling_hash.clone()
            } else {
                current_hash.clone()
            };
            let combined = left + &right;
            let mut hasher = Sha256::new();
            hasher.update(combined.as_bytes());
            current_hash = hex::encode(hasher.finalize());
            idx /= 2;
            size = (size + 1) / 2;
        }
        current_hash == expected_root
    }
}

// ---------------------------------------------------------------------------
// Checkpoint signing: Ed25519 only (ML-DSA-44 placeholder for v1)
// ---------------------------------------------------------------------------

pub struct CheckpointSigner {
    ed_signing_key: SigningKey,
}

impl CheckpointSigner {
    pub fn new() -> Self {
        let mut rng = rand::thread_rng();
        let mut seed: [u8; 32] = [0u8; 32];
        rng.fill(&mut seed);
        let ed_sk = SigningKey::from_bytes(&seed);
        CheckpointSigner { ed_signing_key: ed_sk }
    }

    pub fn sign_checkpoint(&self, merkle_root: &str) -> CheckpointSignature {
        let sig = self.ed_signing_key.sign(merkle_root.as_bytes());
        let sig_bytes = sig.to_bytes();
        let pk_bytes = self.ed_signing_key.verifying_key().to_bytes();
        let sig_b64 = encode(sig_bytes);
        let pk_b64 = encode(pk_bytes);

        CheckpointSignature {
            ed25519_public_key: pk_b64,
            ed25519_sig: sig_b64,
            mldsa44_sig: String::new(),
        }
    }

    pub fn verify_checkpoint_sig(merkle_root: &str, sig: &CheckpointSignature) -> bool {
        let pk_bytes = match decode(&sig.ed25519_public_key) {
            Ok(b) => b,
            Err(_) => return false,
        };
        if pk_bytes.len() != 32 {
            return false;
        }
        let pk_array: [u8; 32] = pk_bytes[..32].try_into().unwrap_or([0u8; 32]);

        let sig_bytes = match decode(&sig.ed25519_sig) {
            Ok(b) => b,
            Err(_) => return false,
        };
        if sig_bytes.len() != 64 {
            return false;
        }

        let vk = match VerifyingKey::from_bytes(&pk_array) {
            Ok(v) => v,
            Err(_) => return false,
        };
        let signature = match Signature::from_slice(&sig_bytes) {
            Ok(s) => s,
            Err(_) => return false,
        };

        vk.verify(merkle_root.as_bytes(), &signature).is_ok()
    }
}

// ---------------------------------------------------------------------------
// Checkpoint verification
// ---------------------------------------------------------------------------

pub fn verify_entry_checkpoint(
    log: &mut TransparencyLog,
    entry_index: usize,
    checkpoint_root: &str,
    checkpoint_sig: &CheckpointSignature,
) -> Result<(), TransparencyLogError> {
    let root = log.merkle_root();

    let root_str = root.to_string();
    let checkpoint_str = checkpoint_root.to_string();
    if root_str != checkpoint_str {
        return Err(TransparencyLogError::MerkleError(
            format!("Merkle root mismatch: expected {:?}, got {:?}",
                checkpoint_root, root)
        ));
    }

    if !CheckpointSigner::verify_checkpoint_sig(checkpoint_root, checkpoint_sig) {
        return Err(TransparencyLogError::InvalidSignature);
    }

    Ok(())
}

// ---------------------------------------------------------------------------
// Unit tests (Phase 1)
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_genesis_hash() {
        let hash = TransparencyLog::genesis_hash();
        assert_eq!(hash, "0".repeat(64));
    }

    #[test]
    fn test_append_and_merkle() {
        let mut log = TransparencyLog::new();

        let entry = LogEntry {
            entry_id: "1".to_string(),
            timestamp: Utc::now().to_rfc3339(),
            action_type: ActionType::PostCreated,
            content_commitment: String::new(),
            policy_reason: None,
            actor_type: ActorType::AI,
            model_version: None,
            admin_signatures: Vec::new(),
            prev_hash: String::new(),
        };

        let commitment = log.append(entry);
        assert!(!commitment.is_empty());
        assert_eq!(log.tree_size(), 1);
    }

    #[test]
    fn test_multi_entry_merkle() {
        let mut log = TransparencyLog::new();

        for i in 0..5 {
            let entry = LogEntry {
                entry_id: format!("{}", i),
                timestamp: Utc::now().to_rfc3339(),
                action_type: ActionType::PostCreated,
                content_commitment: String::new(),
                policy_reason: None,
                actor_type: ActorType::AI,
                model_version: None,
                admin_signatures: Vec::new(),
                prev_hash: String::new(),
            };
            log.append(entry);
        }

        let root = log.rebuild_merkle_root();
        assert!(!root.is_empty());
        assert_eq!(log.tree_size(), 5);
    }

    #[test]
    fn test_inclusion_proof_seven_entries() {
        let mut log = TransparencyLog::new();

        for i in 0..7 {
            let entry = LogEntry {
                entry_id: format!("{}", i),
                timestamp: Utc::now().to_rfc3339(),
                action_type: ActionType::PostCreated,
                content_commitment: format!("leaf_{}", i),
                policy_reason: None,
                actor_type: ActorType::AI,
                model_version: None,
                admin_signatures: Vec::new(),
                prev_hash: String::new(),
            };
            log.append(entry);
        }

        let root = log.rebuild_merkle_root();

        let proof = log.inclusion_proof(3);
        assert!(
            log.verify_inclusion_proof(3, &proof, root.clone()),
            "Inclusion proof valid for index 3"
        );

        let proof_0 = log.inclusion_proof(0);
        assert!(
            log.verify_inclusion_proof(0, &proof_0, root.clone()),
            "Inclusion proof valid for index 0"
        );
    }

    #[test]
    fn test_hybrid_checkpoint_signing() {
        let signer = CheckpointSigner::new();

        let root = "test_merkle_root_hash_for_signing_demo";
        let sig = signer.sign_checkpoint(root);

        let valid = CheckpointSigner::verify_checkpoint_sig(root, &sig);
        assert!(
            valid,
            "Checkpoint signature should be valid for same-key sign/verify"
        );

        assert!(
            sig.mldsa44_sig.is_empty(),
            "ML-DSA-44 sig should be empty in v1"
        );
    }

    #[test]
    fn test_checkpoint_verification_integration() {
        let mut log = TransparencyLog::new();

        for i in 0..3 {
            let entry = LogEntry {
                entry_id: format!("{}", i),
                timestamp: Utc::now().to_rfc3339(),
                action_type: ActionType::PostCreated,
                content_commitment: format!("leaf_{}", i),
                policy_reason: None,
                actor_type: ActorType::AI,
                model_version: None,
                admin_signatures: Vec::new(),
                prev_hash: String::new(),
            };
            log.append(entry);
        }

        let root = log.rebuild_merkle_root();
        let signer = CheckpointSigner::new();
        let sig = signer.sign_checkpoint(&root);

        let result = verify_entry_checkpoint(&mut log, 1, &root, &sig);
        assert!(
            result.is_ok(),
            "Integration verification should pass for entry index 1"
        );
    }
}