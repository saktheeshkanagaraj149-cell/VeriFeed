"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export interface Receipt {
  version: string;
  entry: {
    entry_id: string;
    timestamp: string;
    action_type: string;
    actor_type: string;
    policy_reason: string | null;
    model_version: string | null;
    subject_ref: string | null;
    prev_hash: string;
    content_commitment: string;
  };
  leaf_index: number;
  inclusion_proof: string[];
  checkpoint: {
    origin: string;
    tree_size: number;
    root_hash: string;
    key_id: string;
    public_key: string;
    signature: string;
  };
}

export interface Checks {
  commitment_valid: boolean;
  inclusion_valid: boolean;
  checkpoint_sig_valid: boolean;
  found_in_live_log: boolean;
  consistent_with_latest: boolean;
}

interface LiveLogState {
  loading: boolean;
  error: string | null;
  treeSize: number | null;
  root: string | null;
  keyId: string | null;
  lastDecisionAt: string | null;
  receipt: Receipt | null;
  refresh: () => void;
}

const LiveLogContext = createContext<LiveLogState | null>(null);

const REFRESH_MS = 20_000;

/** Fetches the public demo log once, then its size every 20 s, and the latest entry's receipt. */
export function LiveLogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<LiveLogState, "refresh">>({
    loading: true,
    error: null,
    treeSize: null,
    root: null,
    keyId: null,
    lastDecisionAt: null,
    receipt: null,
  });
  const loadedReceiptFor = useRef<string | null>(null);

  const load = useCallback(async (withReceipt: boolean) => {
    try {
      const res = await fetch("/api/log?limit=1", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Log unavailable");
      const latest = data.records?.[0]?.entry;
      let receipt: Receipt | null = null;
      if (withReceipt && latest && loadedReceiptFor.current !== latest.entry_id) {
        const pr = await fetch(`/api/log/proof/${encodeURIComponent(latest.entry_id)}`, { cache: "no-store" });
        const pd = await pr.json();
        if (pr.ok && pd.receipt) {
          receipt = pd.receipt as Receipt;
          loadedReceiptFor.current = latest.entry_id;
        }
      }
      setState((prev) => ({
        loading: false,
        error: null,
        treeSize: data.tree_size ?? 0,
        root: data.merkle_root ?? null,
        keyId: data.checkpoint?.key_id ?? prev.keyId,
        lastDecisionAt: latest?.timestamp ?? null,
        receipt: receipt ?? prev.receipt,
      }));
    } catch (err) {
      setState((prev) => ({ ...prev, loading: false, error: err instanceof Error ? err.message : "Log unavailable" }));
    }
  }, []);

  useEffect(() => {
    void load(true);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(false);
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [load]);

  const refresh = useCallback(() => {
    loadedReceiptFor.current = null;
    void load(true);
  }, [load]);

  return <LiveLogContext.Provider value={{ ...state, refresh }}>{children}</LiveLogContext.Provider>;
}

export function useLiveLog(): LiveLogState {
  const ctx = useContext(LiveLogContext);
  if (!ctx) throw new Error("useLiveLog must be used inside LiveLogProvider");
  return ctx;
}

export const CHECK_LABELS: { key: keyof Checks; label: string }[] = [
  { key: "commitment_valid", label: "Content unchanged (SHA-256 commitment)" },
  { key: "inclusion_valid", label: "In the signed Merkle tree" },
  { key: "checkpoint_sig_valid", label: "Signed by VeriFeed's pinned key" },
  { key: "found_in_live_log", label: "Still present in the live log" },
  { key: "consistent_with_latest", label: "History only grew since" },
];

export async function verifyReceipt(receipt: Receipt): Promise<{ verified: boolean; checks: Checks }> {
  const res = await fetch("/api/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(receipt),
  });
  const data = await res.json();
  if (!res.ok || !data.checks) throw new Error(data.error || "Verification failed to run");
  return { verified: Boolean(data.verified), checks: data.checks as Checks };
}

export function shortHash(h: string | null | undefined, head = 8, tail = 6): string {
  if (!h) return "—";
  return h.length > head + tail + 1 ? `${h.slice(0, head)}…${h.slice(-tail)}` : h;
}

export function timeAgo(iso: string | null): string {
  if (!iso) return "—";
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}
