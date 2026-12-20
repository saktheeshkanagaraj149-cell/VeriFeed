import type { PoolClient } from "pg";
import {
  ACTION_TYPES,
  ACTOR_TYPES,
  TransparencyLog,
  verifyCheckpoint,
  verifyConsistency,
  verifyReceipt,
  type LogEntry,
  type Receipt,
  type SignedCheckpoint,
} from "@verifeed/core-api";
import { getSigner, trustedPublicKeys } from "@/lib/config";
import { query, withTransaction } from "@/lib/db";
import { InputError } from "@/lib/errors";
import { getTenantByOrigin, originFor, type Tenant } from "@/lib/tenants";

export { InputError };

type EntryRow = {
  seq: string;
  entry_id: string;
  timestamp_iso: string;
  action_type: string;
  actor_type: string;
  policy_reason: string | null;
  model_version: string | null;
  subject_ref: string | null;
  prev_hash: string;
  content_commitment: string;
};

type CheckpointRow = {
  tree_size: string;
  origin: string;
  root_hash: string;
  key_id: string;
  public_key: string;
  signature: string;
};

const ENTRY_COLS =
  "seq, entry_id, timestamp_iso, action_type, actor_type, policy_reason, model_version, subject_ref, prev_hash, content_commitment";

function toEntry(r: EntryRow): LogEntry {
  return {
    entry_id: r.entry_id,
    timestamp: r.timestamp_iso,
    action_type: r.action_type,
    actor_type: r.actor_type,
    policy_reason: r.policy_reason,
    model_version: r.model_version,
    subject_ref: r.subject_ref,
    prev_hash: r.prev_hash,
    content_commitment: r.content_commitment,
  };
}

function toCheckpoint(r: CheckpointRow): SignedCheckpoint {
  return {
    origin: r.origin,
    tree_size: Number(r.tree_size),
    root_hash: r.root_hash,
    key_id: r.key_id,
    public_key: r.public_key,
    signature: r.signature,
  };
}

type Runner = Pick<PoolClient, "query">;

async function loadLog(tenantId: string, db?: Runner): Promise<TransparencyLog> {
  const sql = `select ${ENTRY_COLS} from public.vf_log_entries where tenant_id = $1 order by seq asc`;
  const res = db ? await db.query<EntryRow>(sql, [tenantId]) : await query<EntryRow>(sql, [tenantId]);
  res.rows.forEach((r, i) => {
    if (Number(r.seq) !== i) throw new Error(`Log has a gap at leaf ${i}`);
  });
  // Re-verifies every commitment and the hash chain while loading.
  return new TransparencyLog(res.rows.map(toEntry));
}

async function getCheckpoint(tenantId: string, treeSize: number): Promise<SignedCheckpoint | null> {
  const res = await query<CheckpointRow>(
    "select tree_size, origin, root_hash, key_id, public_key, signature from public.vf_checkpoints where tenant_id = $1 and tree_size = $2",
    [tenantId, treeSize]
  );
  return res.rows[0] ? toCheckpoint(res.rows[0]) : null;
}

export async function latestCheckpoint(tenantId: string): Promise<SignedCheckpoint | null> {
  const res = await query<CheckpointRow>(
    "select tree_size, origin, root_hash, key_id, public_key, signature from public.vf_checkpoints where tenant_id = $1 order by tree_size desc limit 1",
    [tenantId]
  );
  return res.rows[0] ? toCheckpoint(res.rows[0]) : null;
}

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------

function optionalText(value: unknown, field: string, max: number): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new InputError(`${field} must be a string`);
  const v = value.trim();
  if (v.length > max) throw new InputError(`${field} must be at most ${max} characters`);
  return v || null;
}

export interface AppendInput {
  entry_id?: unknown;
  action_type?: unknown;
  actor_type?: unknown;
  policy_reason?: unknown;
  model_version?: unknown;
  subject_ref?: unknown;
}

function validate(input: AppendInput) {
  const action_type = optionalText(input.action_type, "action_type", 64) ?? "AIDecision";
  const actor_type = optionalText(input.actor_type, "actor_type", 64) ?? "AI";
  if (!ACTION_TYPES.includes(action_type)) {
    throw new InputError(`action_type must be one of: ${ACTION_TYPES.join(", ")}`);
  }
  if (!ACTOR_TYPES.includes(actor_type)) {
    throw new InputError(`actor_type must be one of: ${ACTOR_TYPES.join(", ")}`);
  }
  const entry_id = optionalText(input.entry_id, "entry_id", 128) ?? crypto.randomUUID();
  if (!/^[A-Za-z0-9._:-]+$/.test(entry_id)) {
    throw new InputError("entry_id may only contain letters, digits, '.', '_', ':' and '-'");
  }
  return {
    entry_id,
    action_type,
    actor_type,
    policy_reason: optionalText(input.policy_reason, "policy_reason", 2000),
    model_version: optionalText(input.model_version, "model_version", 200),
    subject_ref: optionalText(input.subject_ref, "subject_ref", 200),
  };
}

// ---------------------------------------------------------------------------
// Public operations
// ---------------------------------------------------------------------------

/** Append one entry atomically and return its signed receipt. */
export async function appendEntry(tenant: Tenant, input: AppendInput, submittedBy: string | null): Promise<Receipt> {
  const fields = validate(input);
  const signer = getSigner();
  const origin = originFor(tenant);

  return withTransaction(async (client) => {
    // Serialise appends: one writer at a time across all server instances.
    await client.query("select pg_advisory_xact_lock(hashtext('vf_log_append:' || $1))", [tenant.id]);

    const dup = await client.query("select 1 from public.vf_log_entries where tenant_id = $1 and entry_id = $2", [
      tenant.id,
      fields.entry_id,
    ]);
    if (dup.rowCount) throw new InputError(`entry_id ${fields.entry_id} already exists`, 409);

    const log = await loadLog(tenant.id, client);
    const entry = log.append({ ...fields, timestamp: new Date().toISOString() });
    const index = log.size() - 1;
    const checkpoint = signer.signCheckpoint(origin, log.size(), log.root());

    await client.query(
      `insert into public.vf_log_entries (tenant_id, seq, entry_id, timestamp_iso, action_type, actor_type,
         policy_reason, model_version, subject_ref, prev_hash, content_commitment, submitted_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        tenant.id,
        index,
        entry.entry_id,
        entry.timestamp,
        entry.action_type,
        entry.actor_type,
        entry.policy_reason,
        entry.model_version,
        entry.subject_ref,
        entry.prev_hash,
        entry.content_commitment,
        submittedBy,
      ]
    );
    await client.query(
      `insert into public.vf_checkpoints (tenant_id, tree_size, origin, root_hash, key_id, public_key, signature)
       values ($1,$2,$3,$4,$5,$6,$7)`,
      [tenant.id, checkpoint.tree_size, checkpoint.origin, checkpoint.root_hash, checkpoint.key_id, checkpoint.public_key, checkpoint.signature]
    );

    return {
      version: "verifeed.receipt.v1",
      entry,
      leaf_index: index,
      inclusion_proof: log.inclusionProof(index),
      checkpoint,
    } satisfies Receipt;
  });
}

export async function getLogSnapshot(tenant: Tenant, filters: {
  action_type?: string | null;
  actor_type?: string | null;
  q?: string | null;
  limit?: number;
}) {
  const log = await loadLog(tenant.id);
  const latest = await latestCheckpoint(tenant.id);
  const entries = log.getEntries();

  const action = filters.action_type?.trim() || "";
  const actor = filters.actor_type?.trim() || "";
  const search = filters.q?.trim().toLowerCase() || "";
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);

  const matching = entries
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => !action || entry.action_type === action)
    .filter(({ entry }) => !actor || entry.actor_type === actor)
    .filter(({ entry }) =>
      !search
        ? true
        : [entry.entry_id, entry.action_type, entry.actor_type, entry.policy_reason ?? "", entry.model_version ?? "", entry.content_commitment]
            .join(" ")
            .toLowerCase()
            .includes(search)
    );

  return {
    log: tenant.slug,
    origin: originFor(tenant),
    tree_size: log.size(),
    merkle_root: log.root(),
    checkpoint: latest,
    public_key: getSigner().publicKey,
    total_matching: matching.length,
    records: matching
      .reverse()
      .slice(0, limit)
      .map(({ entry, index }) => ({ entry, merkle_index: index })),
  };
}

/** Receipt for an entry plus proof that the log has only grown since. */
export async function getEntryProof(tenant: Tenant, entryId: string) {
  const log = await loadLog(tenant.id);
  const index = log.getEntries().findIndex((e) => e.entry_id === entryId);
  if (index === -1) return null;

  const size = index + 1;
  const checkpoint = await getCheckpoint(tenant.id, size);
  if (!checkpoint) throw new Error(`Missing checkpoint for tree size ${size}`);
  const latest = await latestCheckpoint(tenant.id);

  const receipt: Receipt = {
    version: "verifeed.receipt.v1",
    entry: log.getEntries()[index],
    leaf_index: index,
    inclusion_proof: log.inclusionProof(index, size),
    checkpoint,
  };
  return { receipt, ...(await checkAgainstLog(receipt, log, latest)) };
}

/** Verify a receipt offline (trusted keys) and against the live log. */
export async function verifyReceiptJson(receipt: Receipt) {
  // The checkpoint origin says which log the receipt belongs to.
  const tenant = typeof receipt?.checkpoint?.origin === "string" ? await getTenantByOrigin(receipt.checkpoint.origin) : null;
  if (!tenant) {
    const offline = verifyReceipt(receipt, trustedPublicKeys());
    return {
      receipt,
      verified: false,
      checks: {
        commitment_valid: offline.checks.commitment_valid,
        inclusion_valid: offline.checks.inclusion_valid,
        checkpoint_sig_valid: offline.checks.checkpoint_signature_valid,
        found_in_live_log: false,
        consistent_with_latest: false,
      },
      error: "Unknown log origin on this receipt.",
    };
  }
  const log = await loadLog(tenant.id);
  const latest = await latestCheckpoint(tenant.id);
  return { receipt, log: tenant.slug, ...(await checkAgainstLog(receipt, log, latest)) };
}

async function checkAgainstLog(receipt: Receipt, log: TransparencyLog, latest: SignedCheckpoint | null) {
  const keys = trustedPublicKeys();
  const offline = verifyReceipt(receipt, keys);

  const stored = log.getEntries()[receipt.leaf_index];
  const foundInLiveLog =
    !!stored &&
    stored.entry_id === receipt.entry?.entry_id &&
    stored.content_commitment === receipt.entry?.content_commitment;

  // Consistency: the receipt's checkpoint must be a prefix of the latest signed checkpoint.
  let consistent = false;
  let consistencyProof: string[] = [];
  if (offline.checks.checkpoint_signature_valid && latest && verifyCheckpoint(latest, keys)) {
    const from = receipt.checkpoint.tree_size;
    if (from >= 1 && from <= latest.tree_size && latest.tree_size === log.size()) {
      consistencyProof = log.consistencyProof(from, latest.tree_size);
      consistent = verifyConsistency(from, latest.tree_size, receipt.checkpoint.root_hash, latest.root_hash, consistencyProof);
    }
  }

  return {
    verified: offline.verified && foundInLiveLog && consistent,
    checks: {
      commitment_valid: offline.checks.commitment_valid,
      inclusion_valid: offline.checks.inclusion_valid,
      checkpoint_sig_valid: offline.checks.checkpoint_signature_valid,
      found_in_live_log: foundInLiveLog,
      consistent_with_latest: consistent,
    },
    entry: receipt.entry,
    merkle_index: receipt.leaf_index,
    entry_tree_size: receipt.checkpoint?.tree_size,
    entry_merkle_root: receipt.checkpoint?.root_hash,
    inclusion_proof: receipt.inclusion_proof,
    current_tree_size: latest?.tree_size ?? 0,
    current_merkle_root: latest?.root_hash ?? null,
    latest_checkpoint: latest,
    consistency_proof: consistencyProof,
  };
}

export async function addLead(lead: {
  lead_id: string;
  name: string;
  email: string;
  company: string;
  plan_tier: string;
  monthly_volume: string;
  use_case: string | null;
}) {
  await query(
    `insert into public.vf_sales_leads (lead_id, name, email, company, plan_tier, monthly_volume, use_case)
     values ($1,$2,$3,$4,$5,$6,$7)`,
    [lead.lead_id, lead.name, lead.email, lead.company, lead.plan_tier, lead.monthly_volume, lead.use_case]
  );
}

/** Consistency proof from an earlier tree size to the latest signed checkpoint. */
export async function getConsistency(tenant: Tenant, fromSize: number) {
  const log = await loadLog(tenant.id);
  const latest = await latestCheckpoint(tenant.id);
  if (!latest || latest.tree_size !== log.size()) throw new Error("Latest checkpoint does not match the log");
  if (fromSize > latest.tree_size) throw new InputError(`from (${fromSize}) is larger than the log (${latest.tree_size}).`);
  const from = await getCheckpoint(tenant.id, fromSize);
  return {
    from_checkpoint: from,
    to_checkpoint: latest,
    proof: log.consistencyProof(fromSize, latest.tree_size),
  };
}
