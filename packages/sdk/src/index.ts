/**
 * VeriFeed SDK: record AI decisions and verify their receipts.
 *
 *   const vf = new VeriFeed({ apiKey: process.env.VERIFEED_API_KEY! });
 *   const receipt = await vf.record({ action_type: "AIDecision", model_version: "credit-v3", policy_reason: "DTI > 45%" });
 *   await vf.verifyOffline(receipt); // no trust in the server needed beyond its public key
 */
import {
  verifyCheckpoint,
  verifyConsistency,
  verifyReceipt,
  type LogEntry,
  type Receipt,
  type ReceiptCheck,
  type SignedCheckpoint,
} from "../../shared/src/core-api.ts";

export type { LogEntry, Receipt, ReceiptCheck, SignedCheckpoint };

export interface RecordInput {
  action_type: string;
  actor_type?: string;
  policy_reason?: string;
  model_version?: string;
  /** Opaque reference to what was decided on. Pass a salted hash, never raw personal data. */
  subject_ref?: string;
  /** Your own idempotency id. Recording the same id twice fails with 409. */
  entry_id?: string;
}

export interface VeriFeedOptions {
  apiKey: string;
  baseUrl?: string;
  /** Pin the log public keys you trust. If omitted they are fetched once from the server. */
  trustedPublicKeys?: string[];
  fetch?: typeof fetch;
  /** Retries on HTTP 429, waiting for Retry-After. Default 2. */
  maxRetries?: number;
}

export interface Usage {
  plan: string;
  period: string;
  used: number;
  included: number | null;
  remaining: number | null;
  overage: number;
}

export class VeriFeedApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly retryAfterSeconds: number | null = null
  ) {
    super(`VeriFeed API ${status}: ${message}`);
    this.name = "VeriFeedApiError";
  }
  /** Monthly plan allowance used up (HTTP 402). */
  get isQuotaExceeded(): boolean {
    return this.status === 402;
  }
  get isRateLimited(): boolean {
    return this.status === 429;
  }
}

export class VeriFeed {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private pinnedKeys: string[] | undefined;
  private readonly maxRetries: number;
  /** Usage reported with the most recent record() call. */
  lastUsage: Usage | null = null;

  constructor(options: VeriFeedOptions) {
    if (!options.apiKey?.startsWith("vf_live_")) throw new Error("apiKey must start with vf_live_");
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? "http://localhost:3000").replace(/\/+$/, "");
    this.fetchImpl = options.fetch ?? fetch;
    this.pinnedKeys = options.trustedPublicKeys;
    this.maxRetries = options.maxRetries ?? 2;
  }

  private async request<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const res = await this.fetchImpl(this.baseUrl + path, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(auth ? { Authorization: `Bearer ${this.apiKey}` } : {}),
          ...(init.headers ?? {}),
        },
      });
      const body = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (res.ok && body.success !== false) return body as T;

      const retryAfter = Number(res.headers.get("retry-after")) || null;
      if (res.status === 429 && attempt < this.maxRetries) {
        await new Promise((r) => setTimeout(r, Math.min(retryAfter ?? 1, 60) * 1000));
        continue;
      }
      throw new VeriFeedApiError(res.status, body.error ?? res.statusText, retryAfter);
    }
  }

  /** Record one decision. Returns its signed receipt; store it next to the decision. */
  async record(input: RecordInput): Promise<Receipt> {
    const { receipt, usage } = await this.request<{ receipt: Receipt; usage: Usage }>("/api/v1/entries", {
      method: "POST",
      body: JSON.stringify(input),
    });
    this.lastUsage = usage;
    return receipt;
  }

  /** Plan, month-to-date usage and the last 30 days. */
  async usage() {
    return this.request<{
      plan: { id: string; label: string; requests_per_minute: number };
      quota: Usage;
      api_calls_this_month: number;
      daily: { day: string; entries: number; api_calls: number }[];
    }>("/api/v1/usage");
  }

  /** Recent entries in your log. */
  async list(params: { limit?: number; action_type?: string; actor_type?: string; q?: string } = {}) {
    const qs = new URLSearchParams(
      Object.entries(params)
        .filter(([, v]) => v !== undefined && v !== "")
        .map(([k, v]) => [k, String(v)])
    );
    return this.request<{
      tree_size: number;
      merkle_root: string;
      checkpoint: SignedCheckpoint | null;
      records: { entry: LogEntry; merkle_index: number }[];
    }>(`/api/v1/entries?${qs}`);
  }

  /** Fresh receipt and server-side live checks for one entry. */
  async getEntry(entryId: string) {
    return this.request<{ receipt: Receipt; verified: boolean; checks: Record<string, boolean> }>(
      `/api/v1/entries/${encodeURIComponent(entryId)}`
    );
  }

  /** The public keys to trust: pinned ones, or fetched once from the server. */
  async trustedKeys(): Promise<string[]> {
    if (!this.pinnedKeys) {
      const res = await this.request<{ trusted_public_keys: string[] }>("/api/log/public-key", {}, false);
      this.pinnedKeys = res.trusted_public_keys;
    }
    return this.pinnedKeys;
  }

  /** Verify a receipt locally: commitment, Merkle inclusion and checkpoint signature. */
  async verifyOffline(receipt: Receipt): Promise<ReceiptCheck> {
    return verifyReceipt(receipt, await this.trustedKeys());
  }

  /**
   * Check the log has only grown since `receipt` was issued (no history rewritten).
   * Verifies the server's consistency proof locally.
   */
  async verifyStillInLog(receipt: Receipt, logSlug: string): Promise<boolean> {
    const offline = await this.verifyOffline(receipt);
    if (!offline.verified) return false;
    const res = await this.request<{ to_checkpoint: SignedCheckpoint; proof: string[] }>(
      `/api/v1/logs/${encodeURIComponent(logSlug)}/consistency?from=${receipt.checkpoint.tree_size}`,
      {},
      false
    );
    const keys = await this.trustedKeys();
    const latest = res.to_checkpoint;
    return (
      verifyCheckpoint(latest, keys) &&
      latest.origin === receipt.checkpoint.origin &&
      verifyConsistency(receipt.checkpoint.tree_size, latest.tree_size, receipt.checkpoint.root_hash, latest.root_hash, res.proof)
    );
  }
}

/** Standalone offline verification with keys you already hold. */
export function verifyReceiptWithKeys(receipt: Receipt, trustedPublicKeys: string[]): ReceiptCheck {
  return verifyReceipt(receipt, trustedPublicKeys);
}
