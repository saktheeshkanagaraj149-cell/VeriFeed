import { createHash } from "node:crypto";
import {
  ActionType,
  ActorType,
  CheckpointSigner,
  type CheckpointSignature,
  type LogEntry,
  TransparencyLog,
  compute_content_commitment,
  verify_checkpoint_sig,
} from "@verifeed/core-api";
import { withDb } from "@/lib/db";

export interface StoredReceiptRecord {
  entry: LogEntry;
  merkle_index: number;
  tree_size: number;
  merkle_root: string;
  checkpoint_sig: CheckpointSignature;
  user_email: string | null;
}

const globalForMemory = globalThis as unknown as {
  __verifeedMemoryRecords?: StoredReceiptRecord[];
  __verifeedSigner?: CheckpointSigner;
};

export function getCheckpointSigner(): CheckpointSigner {
  if (!globalForMemory.__verifeedSigner) {
    const rawSecret =
      process.env.CHECKPOINT_SIGNING_SEED ||
      process.env.BETTER_AUTH_SECRET ||
      process.env.AUTH_SECRET ||
      "verifeed-dev-checkpoint-seed";
    const seed = createHash("sha256").update(rawSecret, "utf8").digest();
    globalForMemory.__verifeedSigner = new CheckpointSigner(seed);
  }
  return globalForMemory.__verifeedSigner;
}

export function getSignerPublicKey(): string {
  const signer = getCheckpointSigner();
  return signer.sign_checkpoint("key-probe").ed25519_public_key;
}

function getMemoryRecords(): StoredReceiptRecord[] {
  if (!globalForMemory.__verifeedMemoryRecords) {
    globalForMemory.__verifeedMemoryRecords = [];
  }
  return globalForMemory.__verifeedMemoryRecords;
}

function buildLogFromRecords(records: StoredReceiptRecord[]): TransparencyLog {
  const log = new TransparencyLog();
  for (const record of records) {
    log.append({
      entry_id: record.entry.entry_id,
      timestamp: record.entry.timestamp,
      action_type: record.entry.action_type,
      content_commitment: "",
      policy_reason: record.entry.policy_reason ?? null,
      actor_type: record.entry.actor_type,
      model_version: record.entry.model_version ?? null,
      admin_signatures: record.entry.admin_signatures ?? [],
      prev_hash: "",
    });
  }
  return log;
}

async function loadAllRecords(): Promise<{
  records: StoredReceiptRecord[];
  persistence: "postgres" | "memory";
}> {
  const dbRes = await withDb(async (pool) => {
    const result = await pool.query<{
      entry_id: string;
      merkle_index: number;
      tree_size: number;
      timestamp_iso: string;
      action_type: string;
      actor_type: string;
      policy_reason: string | null;
      model_version: string | null;
      content_commitment: string;
      prev_hash: string;
      merkle_root: string;
      admin_signatures: LogEntry["admin_signatures"];
      checkpoint_sig: CheckpointSignature;
      user_email: string | null;
    }>(`
      select
        entry_id,
        merkle_index,
        tree_size,
        timestamp_iso,
        action_type,
        actor_type,
        policy_reason,
        model_version,
        content_commitment,
        prev_hash,
        merkle_root,
        admin_signatures,
        checkpoint_sig,
        user_email
      from public.modreceipt_entries
      order by merkle_index asc, id asc
    `);

    return result.rows.map((row) => ({
      entry: {
        entry_id: row.entry_id,
        timestamp: row.timestamp_iso,
        action_type: row.action_type,
        content_commitment: row.content_commitment,
        policy_reason: row.policy_reason,
        actor_type: row.actor_type,
        model_version: row.model_version,
        admin_signatures: Array.isArray(row.admin_signatures)
          ? row.admin_signatures
          : [],
        prev_hash: row.prev_hash,
      },
      merkle_index: row.merkle_index,
      tree_size: row.tree_size,
      merkle_root: row.merkle_root,
      checkpoint_sig: row.checkpoint_sig,
      user_email: row.user_email,
    }));
  });

  if (dbRes.ok) {
    return { records: dbRes.data, persistence: "postgres" };
  }

  return { records: [...getMemoryRecords()], persistence: "memory" };
}

export async function getLogSnapshot(filters?: {
  action_type?: string | null;
  actor_type?: string | null;
  q?: string | null;
  limit?: number;
}) {
  const { records, persistence } = await loadAllRecords();
  const log = buildLogFromRecords(records);
  const merkleRoot = log.merkle_root();
  const treeSize = log.tree_size();

  const actionFilter = filters?.action_type?.trim() || "";
  const actorFilter = filters?.actor_type?.trim() || "";
  const search = filters?.q?.trim().toLowerCase() || "";
  const limit = Math.min(Math.max(filters?.limit ?? 50, 1), 200);

  let filtered = records;
  if (actionFilter) {
    filtered = filtered.filter((r) => r.entry.action_type === actionFilter);
  }
  if (actorFilter) {
    filtered = filtered.filter((r) => r.entry.actor_type === actorFilter);
  }
  if (search) {
    filtered = filtered.filter((r) => {
      const haystack = [
        r.entry.entry_id,
        r.entry.action_type,
        r.entry.actor_type,
        r.entry.policy_reason || "",
        r.entry.model_version || "",
        r.user_email || "",
        r.entry.content_commitment,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(search);
    });
  }

  const sliced = [...filtered].reverse().slice(0, limit);

  return {
    persistence,
    tree_size: treeSize,
    merkle_root: merkleRoot,
    public_key: getSignerPublicKey(),
    total_matching: filtered.length,
    records: sliced,
    entries: sliced.map((r) => r.entry),
  };
}

export async function appendLogEntry(
  input: {
    entry_id?: string;
    action_type?: string;
    actor_type?: string;
    policy_reason?: string | null;
    model_version?: string | null;
    admin_signatures?: LogEntry["admin_signatures"];
  },
  userEmail: string | null
): Promise<{
  record: StoredReceiptRecord;
  persistence: "postgres" | "memory";
}> {
  const { records, persistence } = await loadAllRecords();
  const log = buildLogFromRecords(records);
  const signer = getCheckpointSigner();

  const entry: LogEntry = {
    entry_id: input.entry_id?.trim() || crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    action_type: input.action_type?.trim() || ActionType.PostCreated,
    content_commitment: "",
    policy_reason: input.policy_reason?.trim() ? input.policy_reason.trim() : null,
    actor_type: input.actor_type?.trim() || ActorType.AdminPanel,
    model_version: input.model_version?.trim() ? input.model_version.trim() : null,
    admin_signatures: Array.isArray(input.admin_signatures)
      ? input.admin_signatures
      : [],
    prev_hash: "",
  };

  const commitment = log.append(entry);
  const allEntries = log.get_entries();
  const appended = allEntries[allEntries.length - 1];
  const merkleIndex = allEntries.length - 1;
  const treeSize = log.tree_size();
  const merkleRoot = log.merkle_root();
  const checkpointSig = signer.sign_checkpoint(merkleRoot);

  const record: StoredReceiptRecord = {
    entry: appended,
    merkle_index: merkleIndex,
    tree_size: treeSize,
    merkle_root: merkleRoot,
    checkpoint_sig: checkpointSig,
    user_email: userEmail,
  };

  if (persistence === "postgres") {
    const insertRes = await withDb(async (pool) => {
      await pool.query(
        `
        insert into public.modreceipt_entries (
          entry_id,
          merkle_index,
          tree_size,
          timestamp_iso,
          action_type,
          actor_type,
          policy_reason,
          model_version,
          content_commitment,
          prev_hash,
          merkle_root,
          admin_signatures,
          checkpoint_sig,
          user_email
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14)
        `,
        [
          appended.entry_id,
          merkleIndex,
          treeSize,
          appended.timestamp,
          appended.action_type,
          appended.actor_type,
          appended.policy_reason ?? null,
          appended.model_version ?? null,
          commitment,
          appended.prev_hash,
          merkleRoot,
          JSON.stringify(appended.admin_signatures),
          JSON.stringify(checkpointSig),
          userEmail,
        ]
      );
    });

    if (insertRes.ok) {
      return { record, persistence: "postgres" };
    }
  }

  getMemoryRecords().push(record);
  return { record, persistence: "memory" };
}

export async function getEntryProof(entryId: string) {
  const { records, persistence } = await loadAllRecords();
  const idx = records.findIndex((r) => r.entry.entry_id === entryId);
  if (idx === -1) {
    return null;
  }

  const log = buildLogFromRecords(records);
  const record = records[idx];
  const currentRoot = log.merkle_root();
  const currentSize = log.tree_size();
  const proof = log.inclusion_proof(idx);
  const inclusionValid = log.verify_inclusion_proof(idx, proof, currentRoot);
  const checkpointValid = verify_checkpoint_sig(
    record.merkle_root,
    record.checkpoint_sig
  );

  const recomputedCommitment = compute_content_commitment({
    entry_id: record.entry.entry_id,
    timestamp: record.entry.timestamp,
    action_type: record.entry.action_type,
    content_commitment: "",
    policy_reason: record.entry.policy_reason ?? null,
    actor_type: record.entry.actor_type,
    model_version: record.entry.model_version ?? null,
    admin_signatures: record.entry.admin_signatures ?? [],
    prev_hash: record.entry.prev_hash,
  });

  const commitmentValid = recomputedCommitment === record.entry.content_commitment;

  return {
    persistence,
    verified: inclusionValid && checkpointValid && commitmentValid,
    checks: {
      commitment_valid: commitmentValid,
      inclusion_valid: inclusionValid,
      checkpoint_sig_valid: checkpointValid,
    },
    entry: record.entry,
    user_email: record.user_email,
    merkle_index: idx,
    entry_tree_size: record.tree_size,
    entry_merkle_root: record.merkle_root,
    current_tree_size: currentSize,
    current_merkle_root: currentRoot,
    inclusion_proof: proof,
    checkpoint_sig: record.checkpoint_sig,
  };
}

export async function verifyExternalReceipt(payload: {
  entry: LogEntry;
  merkle_root: string;
  checkpoint_sig: CheckpointSignature;
}) {
  const recomputedCommitment = compute_content_commitment({
    entry_id: payload.entry.entry_id,
    timestamp: payload.entry.timestamp,
    action_type: payload.entry.action_type,
    content_commitment: "",
    policy_reason: payload.entry.policy_reason ?? null,
    actor_type: payload.entry.actor_type,
    model_version: payload.entry.model_version ?? null,
    admin_signatures: payload.entry.admin_signatures ?? [],
    prev_hash: payload.entry.prev_hash ?? "",
  });

  const commitmentValid =
    recomputedCommitment === payload.entry.content_commitment;
  const sigValid = verify_checkpoint_sig(
    payload.merkle_root,
    payload.checkpoint_sig
  );
  const proofInLiveLog = await getEntryProof(payload.entry.entry_id);

  return {
    verified: commitmentValid && sigValid,
    checks: {
      commitment_valid: commitmentValid,
      checkpoint_sig_valid: sigValid,
      found_in_live_log: Boolean(proofInLiveLog),
      live_inclusion_valid: proofInLiveLog?.checks.inclusion_valid ?? false,
    },
    recomputed_commitment: recomputedCommitment,
    live_proof: proofInLiveLog,
  };
}
