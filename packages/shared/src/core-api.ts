import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify, type KeyObject } from "node:crypto";

export enum ActionType {
  AIModeration = "AIModeration",
  AdminRemovePost = "AdminRemovePost",
  AdminMarkFalse = "AdminMarkFalse",
  AdminIssueWarning = "AdminIssueWarning",
  AdminIssueMute = "AdminIssueMute",
  AdminSuspend = "AdminSuspend",
  PostCreated = "PostCreated",
  PostCorrected = "PostCorrected",
  SourceVote = "SourceVote",
}

export enum ActorType {
  AI = "AI",
  AdminPanel = "AdminPanel",
}

export interface AdminSignature {
  admin_id: string;
  signature_hex: string;
}

export interface CheckpointSignature {
  ed25519_public_key: string;
  ed25519_sig: string;
  mldsa44_sig: string;
}

export interface LogEntry {
  entry_id: string;
  timestamp: string;
  action_type: ActionType | string;
  content_commitment: string;
  policy_reason?: string | null;
  actor_type: ActorType | string;
  model_version?: string | null;
  admin_signatures: AdminSignature[];
  prev_hash: string;
}

export type TransparencyLogErrorCode =
  | "InvalidSignature"
  | "MerkleError"
  | "SerdeError";

export class TransparencyLogError extends Error {
  readonly code: TransparencyLogErrorCode;

  constructor(code: TransparencyLogErrorCode, message?: string) {
    super(message ?? code);
    this.name = "TransparencyLogError";
    this.code = code;
  }
}

export function genesis_hash(): string {
  return "0".repeat(64);
}

function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

export function compute_content_commitment(entry: LogEntry): string {
  return sha256Hex(JSON.stringify(entry));
}

export class TransparencyLog {
  private entries: LogEntry[] = [];
  private merkleRootCache: string | null = null;
  private treeSizeCache: number | null = null;

  append(entry: LogEntry): string {
    const prevHash =
      this.entries.length === 0
        ? genesis_hash()
        : this.entries[this.entries.length - 1].content_commitment;

    const normalized: LogEntry = {
      entry_id: entry.entry_id,
      timestamp: entry.timestamp,
      action_type: entry.action_type,
      content_commitment: entry.content_commitment || "",
      policy_reason: entry.policy_reason ?? null,
      actor_type: entry.actor_type,
      model_version: entry.model_version ?? null,
      admin_signatures: entry.admin_signatures ?? [],
      prev_hash: prevHash,
    };

    const commitment = compute_content_commitment(normalized);
    normalized.content_commitment = commitment;

    this.entries.push(normalized);
    this.merkleRootCache = null;
    this.treeSizeCache = null;

    return commitment;
  }

  rebuild_merkle_root(): string {
    if (this.entries.length === 0) {
      return genesis_hash();
    }

    let layer = this.entries.map((entry) => entry.content_commitment);

    while (layer.length > 1) {
      if (layer.length % 2 === 1) {
        layer.push(layer[layer.length - 1]);
      }
      const nextLayer: string[] = [];
      for (let i = 0; i < layer.length; i += 2) {
        nextLayer.push(sha256Hex(layer[i] + layer[i + 1]));
      }
      layer = nextLayer;
    }

    const root = layer[0];
    this.merkleRootCache = root;
    this.treeSizeCache = this.entries.length;
    return root;
  }

  merkle_root(): string {
    return this.merkleRootCache ?? this.rebuild_merkle_root();
  }

  tree_size(): number {
    return this.treeSizeCache ?? this.entries.length;
  }

  get_entries(): readonly LogEntry[] {
    return this.entries;
  }

  inclusion_proof(index: number): string[] {
    const size = this.tree_size();
    if (index < 0 || index >= size) {
      return [];
    }

    const proof: string[] = [];
    let layer = this.entries.map((entry) => entry.content_commitment);

    let targetSize = 1;
    while (targetSize < layer.length) {
      targetSize <<= 1;
    }
    if (layer.length < targetSize) {
      layer.push(layer[layer.length - 1]);
    }

    let idx = index;
    while (layer.length > 1) {
      const siblingIdx = idx % 2 === 0 ? idx + 1 : idx - 1;
      if (siblingIdx < layer.length) {
        proof.push(layer[siblingIdx]);
      }
      idx = Math.floor(idx / 2);

      const nextLayer: string[] = [];
      for (let i = 0; i < layer.length; i += 2) {
        const left = layer[i];
        const right = layer[i + 1] ?? layer[i];
        nextLayer.push(sha256Hex(left + right));
      }
      layer = nextLayer;
    }

    return proof;
  }

  verify_inclusion_proof(
    index: number,
    proof: string[],
    expected_root: string
  ): boolean {
    if (proof.length === 0 && this.tree_size() <= 1) {
      return this.tree_size() === 1 && index === 0;
    }

    let currentHash = this.entries[index]?.content_commitment ?? "";
    let idx = index;
    let size = this.tree_size();
    let proofIndex = 0;

    while (size > 1) {
      const siblingHash = proof[proofIndex] ?? currentHash;
      proofIndex += 1;

      const left = idx % 2 === 0 ? currentHash : siblingHash;
      const right = idx % 2 === 0 ? siblingHash : currentHash;
      currentHash = sha256Hex(left + right);

      idx = Math.floor(idx / 2);
      size = Math.floor((size + 1) / 2);
    }

    return currentHash === expected_root;
  }
}

const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const ED25519_PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");

export class CheckpointSigner {
  private readonly privateKey: KeyObject;
  private readonly publicKeyRaw: Buffer;

  constructor(seed?: Uint8Array) {
    if (seed) {
      if (seed.length !== 32) {
        throw new TransparencyLogError(
          "InvalidSignature",
          "Ed25519 seed must be 32 bytes"
        );
      }
      const pkcs8 = Buffer.concat([ED25519_PKCS8_PREFIX, Buffer.from(seed)]);
      this.privateKey = createPrivateKey({
        key: pkcs8,
        format: "der",
        type: "pkcs8",
      });
      const publicKey = createPublicKey(this.privateKey);
      const spki = publicKey.export({ format: "der", type: "spki" });
      this.publicKeyRaw = Buffer.from(spki.subarray(-32));
      return;
    }

    const { publicKey, privateKey } = generateKeyPairSync("ed25519");
    this.privateKey = privateKey;
    const spki = publicKey.export({ format: "der", type: "spki" });
    this.publicKeyRaw = Buffer.from(spki.subarray(-32));
  }

  sign_checkpoint(merkle_root: string): CheckpointSignature {
    const signature = sign(null, Buffer.from(merkle_root, "utf8"), this.privateKey);
    return {
      ed25519_public_key: this.publicKeyRaw.toString("base64"),
      ed25519_sig: signature.toString("base64"),
      mldsa44_sig: "",
    };
  }

  static verify_checkpoint_sig(
    merkle_root: string,
    sig: CheckpointSignature
  ): boolean {
    try {
      const pkBytes = Buffer.from(sig.ed25519_public_key, "base64");
      const sigBytes = Buffer.from(sig.ed25519_sig, "base64");
      if (pkBytes.length !== 32 || sigBytes.length !== 64) {
        return false;
      }

      const spki = Buffer.concat([ED25519_SPKI_PREFIX, pkBytes]);
      const publicKey = createPublicKey({
        key: spki,
        format: "der",
        type: "spki",
      });

      return verify(
        null,
        Buffer.from(merkle_root, "utf8"),
        publicKey,
        sigBytes
      );
    } catch {
      return false;
    }
  }
}

export function verify_checkpoint_sig(
  merkle_root: string,
  sig: CheckpointSignature
): boolean {
  return CheckpointSigner.verify_checkpoint_sig(merkle_root, sig);
}

export function verify_entry_checkpoint(
  log: TransparencyLog,
  _entry_index: number,
  checkpoint_root: string,
  checkpoint_sig: CheckpointSignature
): void {
  const root = log.merkle_root();
  if (root !== checkpoint_root) {
    throw new TransparencyLogError(
      "MerkleError",
      `Merkle root mismatch: expected ${checkpoint_root}, got ${root}`
    );
  }

  if (!CheckpointSigner.verify_checkpoint_sig(checkpoint_root, checkpoint_sig)) {
    throw new TransparencyLogError("InvalidSignature", "Invalid signature");
  }
}
