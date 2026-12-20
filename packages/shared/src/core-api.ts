/**
 * VeriFeed core: tamper-evident decision log.
 *
 * - Entries are committed with SHA-256 over canonical JSON (sorted keys).
 * - Entries are chained (prev_hash = previous entry's commitment).
 * - Commitments are leaves of an RFC 9162 (Certificate Transparency v2)
 *   Merkle tree: leaf = H(0x00 || data), node = H(0x01 || left || right).
 * - Signed checkpoints commit to (origin, tree_size, root_hash) with Ed25519.
 * - Receipts bundle an entry + inclusion proof + signed checkpoint, so anyone
 *   holding the log's public key can verify them offline.
 */
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
  type KeyObject,
} from "node:crypto";

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

export enum ActionType {
  AIModeration = "AIModeration",
  AIDecision = "AIDecision",
  AgentAction = "AgentAction",
  AdminRemovePost = "AdminRemovePost",
  AdminMarkFalse = "AdminMarkFalse",
  AdminIssueWarning = "AdminIssueWarning",
  AdminIssueMute = "AdminIssueMute",
  AdminSuspend = "AdminSuspend",
  HumanOverride = "HumanOverride",
  PostCreated = "PostCreated",
  PostCorrected = "PostCorrected",
  SourceVote = "SourceVote",
}

export enum ActorType {
  AI = "AI",
  Agent = "Agent",
  AdminPanel = "AdminPanel",
  Human = "Human",
}

export const ACTION_TYPES: readonly string[] = Object.values(ActionType);
export const ACTOR_TYPES: readonly string[] = Object.values(ActorType);

export interface LogEntry {
  entry_id: string;
  timestamp: string;
  action_type: ActionType | string;
  actor_type: ActorType | string;
  policy_reason: string | null;
  model_version: string | null;
  /** Optional opaque reference to the subject (e.g. a salted hash of a post id). Never raw personal data. */
  subject_ref: string | null;
  prev_hash: string;
  content_commitment: string;
}

export type UnsignedEntry = Omit<LogEntry, "content_commitment" | "prev_hash">;

export interface SignedCheckpoint {
  origin: string;
  tree_size: number;
  root_hash: string;
  key_id: string;
  public_key: string; // base64, raw 32-byte Ed25519
  signature: string; // base64, 64 bytes
}

export interface Receipt {
  version: "verifeed.receipt.v1";
  entry: LogEntry;
  leaf_index: number;
  inclusion_proof: string[];
  checkpoint: SignedCheckpoint;
}

export class VeriFeedError extends Error {
  constructor(
    readonly code: "InvalidInput" | "InvalidSignature" | "MerkleError",
    message: string
  ) {
    super(message);
    this.name = "VeriFeedError";
  }
}

// ---------------------------------------------------------------------------
// Hashing helpers
// ---------------------------------------------------------------------------

export const GENESIS_HASH = "0".repeat(64);
const HEX64 = /^[0-9a-f]{64}$/;

function sha256(...parts: Buffer[]): Buffer {
  const h = createHash("sha256");
  for (const p of parts) h.update(p);
  return h.digest();
}

/** Canonical JSON: object keys sorted recursively, no whitespace. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new VeriFeedError("InvalidInput", "Non-finite number");
    }
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(",")}}`;
}

/** Commitment over every field except content_commitment itself. */
export function computeCommitment(entry: Omit<LogEntry, "content_commitment">): string {
  const body = {
    entry_id: entry.entry_id,
    timestamp: entry.timestamp,
    action_type: entry.action_type,
    actor_type: entry.actor_type,
    policy_reason: entry.policy_reason ?? null,
    model_version: entry.model_version ?? null,
    subject_ref: entry.subject_ref ?? null,
    prev_hash: entry.prev_hash,
  };
  return sha256(Buffer.from(canonicalJson(body), "utf8")).toString("hex");
}

export function leafHash(commitmentHex: string): string {
  return sha256(Buffer.from([0x00]), Buffer.from(commitmentHex, "hex")).toString("hex");
}

function nodeHash(leftHex: string, rightHex: string): string {
  return sha256(Buffer.from([0x01]), Buffer.from(leftHex, "hex"), Buffer.from(rightHex, "hex")).toString("hex");
}

/** Largest power of two strictly less than n (n >= 2). */
function splitPoint(n: number): number {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
}

// ---------------------------------------------------------------------------
// RFC 9162 Merkle tree over leaf hashes
// ---------------------------------------------------------------------------

/** Merkle Tree Hash over already-hashed leaves. */
export function merkleRoot(leafHashes: readonly string[]): string {
  const n = leafHashes.length;
  if (n === 0) return sha256().toString("hex");
  if (n === 1) return leafHashes[0];
  const k = splitPoint(n);
  return nodeHash(merkleRoot(leafHashes.slice(0, k)), merkleRoot(leafHashes.slice(k)));
}

export function inclusionProof(index: number, leafHashes: readonly string[]): string[] {
  const n = leafHashes.length;
  if (!Number.isInteger(index) || index < 0 || index >= n) {
    throw new VeriFeedError("MerkleError", `Leaf index ${index} out of range for tree size ${n}`);
  }
  if (n === 1) return [];
  const k = splitPoint(n);
  return index < k
    ? [...inclusionProof(index, leafHashes.slice(0, k)), merkleRoot(leafHashes.slice(k))]
    : [...inclusionProof(index - k, leafHashes.slice(k)), merkleRoot(leafHashes.slice(0, k))];
}

/** RFC 9162 §2.1.3.2 */
export function verifyInclusion(
  leaf: string,
  index: number,
  treeSize: number,
  proof: readonly string[],
  root: string
): boolean {
  if (!Number.isInteger(index) || !Number.isInteger(treeSize) || index < 0 || index >= treeSize) return false;
  if (!Array.isArray(proof) || !proof.every((p) => typeof p === "string" && HEX64.test(p))) return false;
  let fn = index;
  let sn = treeSize - 1;
  let r = leaf;
  for (const p of proof) {
    if (sn === 0) return false;
    if (fn % 2 === 1 || fn === sn) {
      r = nodeHash(p, r);
      while (fn % 2 === 0 && fn !== 0) {
        fn = Math.floor(fn / 2);
        sn = Math.floor(sn / 2);
      }
    } else {
      r = nodeHash(r, p);
    }
    fn = Math.floor(fn / 2);
    sn = Math.floor(sn / 2);
  }
  return sn === 0 && r === root;
}

function subproof(m: number, leaves: readonly string[], complete: boolean): string[] {
  const n = leaves.length;
  if (m === n) return complete ? [] : [merkleRoot(leaves)];
  const k = splitPoint(n);
  return m <= k
    ? [...subproof(m, leaves.slice(0, k), complete), merkleRoot(leaves.slice(k))]
    : [...subproof(m - k, leaves.slice(k), false), merkleRoot(leaves.slice(0, k))];
}

/** Proof that the tree of size m is a prefix of the tree of size leafHashes.length. */
export function consistencyProof(m: number, leafHashes: readonly string[]): string[] {
  const n = leafHashes.length;
  if (!Number.isInteger(m) || m < 1 || m > n) {
    throw new VeriFeedError("MerkleError", `Invalid consistency range ${m}..${n}`);
  }
  return m === n ? [] : subproof(m, leafHashes, true);
}

/** RFC 9162 §2.1.4.2 */
export function verifyConsistency(
  firstSize: number,
  secondSize: number,
  firstRoot: string,
  secondRoot: string,
  proof: readonly string[]
): boolean {
  if (!Number.isInteger(firstSize) || !Number.isInteger(secondSize)) return false;
  if (firstSize < 1 || firstSize > secondSize) return false;
  if (firstSize === secondSize) return proof.length === 0 && firstRoot === secondRoot;
  if (proof.length === 0 || !proof.every((p) => typeof p === "string" && HEX64.test(p))) return false;

  const path = [...proof];
  if ((firstSize & (firstSize - 1)) === 0) path.unshift(firstRoot);

  let fn = firstSize - 1;
  let sn = secondSize - 1;
  while (fn % 2 === 1) {
    fn = Math.floor(fn / 2);
    sn = Math.floor(sn / 2);
  }
  let fr = path[0];
  let sr = path[0];
  for (const c of path.slice(1)) {
    if (sn === 0) return false;
    if (fn % 2 === 1 || fn === sn) {
      fr = nodeHash(c, fr);
      sr = nodeHash(c, sr);
      while (fn % 2 === 0 && fn !== 0) {
        fn = Math.floor(fn / 2);
        sn = Math.floor(sn / 2);
      }
    } else {
      sr = nodeHash(sr, c);
    }
    fn = Math.floor(fn / 2);
    sn = Math.floor(sn / 2);
  }
  return sn === 0 && fr === firstRoot && sr === secondRoot;
}

// ---------------------------------------------------------------------------
// Checkpoint signing (Ed25519)
// ---------------------------------------------------------------------------

const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const ED25519_PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");

export function checkpointMessage(origin: string, treeSize: number, rootHash: string): Buffer {
  return Buffer.from(`verifeed.checkpoint.v1\n${origin}\n${treeSize}\n${rootHash}\n`, "utf8");
}

export function keyIdFor(publicKeyB64: string): string {
  return sha256(Buffer.from(publicKeyB64, "base64")).subarray(0, 8).toString("hex");
}

export class CheckpointSigner {
  private readonly privateKey: KeyObject;
  readonly publicKey: string;
  readonly keyId: string;

  /** seed: 32 raw bytes. Omit only in tests (random throwaway key). */
  constructor(seed?: Uint8Array) {
    if (seed) {
      if (seed.length !== 32) throw new VeriFeedError("InvalidInput", "Ed25519 seed must be 32 bytes");
      this.privateKey = createPrivateKey({
        key: Buffer.concat([ED25519_PKCS8_PREFIX, Buffer.from(seed)]),
        format: "der",
        type: "pkcs8",
      });
    } else {
      this.privateKey = generateKeyPairSync("ed25519").privateKey;
    }
    const spki = createPublicKey(this.privateKey).export({ format: "der", type: "spki" });
    this.publicKey = Buffer.from(spki.subarray(-32)).toString("base64");
    this.keyId = keyIdFor(this.publicKey);
  }

  signCheckpoint(origin: string, treeSize: number, rootHash: string): SignedCheckpoint {
    const signature = sign(null, checkpointMessage(origin, treeSize, rootHash), this.privateKey);
    return {
      origin,
      tree_size: treeSize,
      root_hash: rootHash,
      key_id: this.keyId,
      public_key: this.publicKey,
      signature: signature.toString("base64"),
    };
  }
}

/**
 * Verifies a checkpoint signature AND that it was made by a trusted key.
 * A valid signature from an unknown key is rejected.
 */
export function verifyCheckpoint(cp: SignedCheckpoint, trustedPublicKeys: readonly string[]): boolean {
  try {
    if (!cp || typeof cp.public_key !== "string" || typeof cp.signature !== "string") return false;
    if (typeof cp.origin !== "string" || typeof cp.root_hash !== "string") return false;
    if (!trustedPublicKeys.includes(cp.public_key)) return false;
    if (!Number.isInteger(cp.tree_size) || cp.tree_size < 0 || !HEX64.test(cp.root_hash)) return false;
    const pk = Buffer.from(cp.public_key, "base64");
    const sig = Buffer.from(cp.signature, "base64");
    if (pk.length !== 32 || sig.length !== 64) return false;
    const key = createPublicKey({ key: Buffer.concat([ED25519_SPKI_PREFIX, pk]), format: "der", type: "spki" });
    return verify(null, checkpointMessage(cp.origin, cp.tree_size, cp.root_hash), key, sig);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Receipts
// ---------------------------------------------------------------------------

export interface ReceiptCheck {
  verified: boolean;
  checks: {
    commitment_valid: boolean;
    inclusion_valid: boolean;
    checkpoint_signature_valid: boolean;
  };
  recomputed_commitment: string | null;
}

/** Fully offline verification of a receipt against trusted log keys. */
export function verifyReceipt(receipt: Receipt, trustedPublicKeys: readonly string[]): ReceiptCheck {
  let recomputed: string | null = null;
  let commitmentValid = false;
  let inclusionValid = false;
  try {
    recomputed = computeCommitment(receipt.entry);
    commitmentValid = recomputed === receipt.entry.content_commitment;
    inclusionValid = verifyInclusion(
      leafHash(receipt.entry.content_commitment),
      receipt.leaf_index,
      receipt.checkpoint.tree_size,
      receipt.inclusion_proof ?? [],
      receipt.checkpoint.root_hash
    );
  } catch {
    // malformed receipt -> checks stay false
  }
  const sigValid = verifyCheckpoint(receipt?.checkpoint, trustedPublicKeys);
  return {
    verified: commitmentValid && inclusionValid && sigValid,
    checks: {
      commitment_valid: commitmentValid,
      inclusion_valid: inclusionValid,
      checkpoint_signature_valid: sigValid,
    },
    recomputed_commitment: recomputed,
  };
}

// ---------------------------------------------------------------------------
// In-memory log (used by tests and by the server after loading entries)
// ---------------------------------------------------------------------------

export class TransparencyLog {
  private readonly entries: LogEntry[] = [];
  private readonly leaves: string[] = [];

  constructor(existing: readonly LogEntry[] = []) {
    for (const e of existing) this.load(e);
  }

  /** Re-add a stored entry, checking chain and commitment integrity. */
  load(entry: LogEntry): void {
    if (entry.prev_hash !== this.lastCommitment()) {
      throw new VeriFeedError("MerkleError", `Chain broken at ${entry.entry_id}`);
    }
    if (computeCommitment(entry) !== entry.content_commitment) {
      throw new VeriFeedError("MerkleError", `Commitment mismatch at ${entry.entry_id}`);
    }
    this.entries.push(entry);
    this.leaves.push(leafHash(entry.content_commitment));
  }

  /** Create and append a new entry; returns it with prev_hash and commitment filled in. */
  append(input: UnsignedEntry): LogEntry {
    const base = {
      entry_id: input.entry_id,
      timestamp: input.timestamp,
      action_type: input.action_type,
      actor_type: input.actor_type,
      policy_reason: input.policy_reason ?? null,
      model_version: input.model_version ?? null,
      subject_ref: input.subject_ref ?? null,
      prev_hash: this.lastCommitment(),
    };
    const entry: LogEntry = { ...base, content_commitment: computeCommitment(base) };
    this.entries.push(entry);
    this.leaves.push(leafHash(entry.content_commitment));
    return entry;
  }

  lastCommitment(): string {
    return this.entries.length ? this.entries[this.entries.length - 1].content_commitment : GENESIS_HASH;
  }

  size(): number {
    return this.entries.length;
  }

  root(size = this.leaves.length): string {
    return merkleRoot(this.leaves.slice(0, size));
  }

  getEntries(): readonly LogEntry[] {
    return this.entries;
  }

  inclusionProof(index: number, size = this.leaves.length): string[] {
    return inclusionProof(index, this.leaves.slice(0, size));
  }

  consistencyProof(fromSize: number, toSize = this.leaves.length): string[] {
    return consistencyProof(fromSize, this.leaves.slice(0, toSize));
  }
}

// ---------------------------------------------------------------------------
// Compact range ("frontier"): O(log n) appends without loading the whole log
// ---------------------------------------------------------------------------

/** Roots of the perfect subtrees covering the log, left to right (sizes strictly decreasing powers of two). */
export type Frontier = { size: number; hash: string }[];

/** Root of the tree described by a frontier (equals merkleRoot over all leaves). */
export function frontierRoot(frontier: Frontier): string {
  if (frontier.length === 0) return sha256().toString("hex");
  let r = frontier[frontier.length - 1].hash;
  for (let i = frontier.length - 2; i >= 0; i--) r = nodeHash(frontier[i].hash, r);
  return r;
}

export function frontierSize(frontier: Frontier): number {
  return frontier.reduce((n, f) => n + f.size, 0);
}

/**
 * Append one leaf. Returns the new frontier and the inclusion proof of the
 * new (last) leaf in the new tree, identical to inclusionProof(n - 1, leaves).
 */
export function frontierAppend(frontier: Frontier, leaf: string): { frontier: Frontier; proof: string[] } {
  const next: Frontier = frontier.map((f) => ({ ...f }));
  const proof: string[] = [];
  let node = { size: 1, hash: leaf };
  while (next.length && next[next.length - 1].size === node.size) {
    const left = next.pop()!;
    proof.push(left.hash);
    node = { size: node.size * 2, hash: nodeHash(left.hash, node.hash) };
  }
  for (let i = next.length - 1; i >= 0; i--) proof.push(next[i].hash);
  next.push(node);
  return { frontier: next, proof };
}

/** Frontier for a list of leaf hashes (used once to initialise state for an existing log). */
export function buildFrontier(leafHashes: readonly string[]): Frontier {
  let f: Frontier = [];
  for (const l of leafHashes) f = frontierAppend(f, l).frontier;
  return f;
}
