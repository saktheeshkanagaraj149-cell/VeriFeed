"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { CHECK_LABELS, shortHash, verifyReceipt, type Checks, type Receipt } from "./live-log";

export type CheckState = "idle" | "running" | "pass" | "fail";

export function useAnimatedVerify() {
  const [states, setStates] = useState<CheckState[]>(CHECK_LABELS.map(() => "idle"));
  const [verdict, setVerdict] = useState<null | { verified: boolean; firstFail: string | null }>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useRef(0);

  const reset = useCallback(() => {
    run.current++;
    setStates(CHECK_LABELS.map(() => "idle"));
    setVerdict(null);
    setError(null);
    setBusy(false);
  }, []);

  const verify = useCallback(async (receipt: Receipt) => {
    const id = ++run.current;
    setBusy(true);
    setError(null);
    setVerdict(null);
    setStates(CHECK_LABELS.map(() => "idle"));
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));
    try {
      const pending = verifyReceipt(receipt);
      let result: { verified: boolean; checks: Checks } | null = null;
      for (let i = 0; i < CHECK_LABELS.length; i++) {
        if (run.current !== id) return;
        setStates((s) => s.map((v, j) => (j === i ? "running" : v)));
        await wait(340);
        result ??= await pending;
        const ok = result.checks[CHECK_LABELS[i].key];
        setStates((s) => s.map((v, j) => (j === i ? (ok ? "pass" : "fail") : v)));
      }
      if (run.current !== id || !result) return;
      const firstFail = CHECK_LABELS.find((c) => !result!.checks[c.key])?.label ?? null;
      setVerdict({ verified: result.verified, firstFail });
    } catch (err) {
      if (run.current === id) {
        setError(err instanceof Error ? err.message : "Verification failed to run");
        setStates(CHECK_LABELS.map(() => "idle"));
      }
    } finally {
      if (run.current === id) setBusy(false);
    }
  }, []);

  return { states, verdict, error, busy, verify, reset };
}

export function ReceiptCard({
  receipt,
  loading,
  states,
  verdict,
  error,
  highlight,
  footer,
  empty,
}: {
  receipt: Receipt | null;
  loading?: boolean;
  states: CheckState[];
  verdict: null | { verified: boolean; firstFail: string | null };
  error?: string | null;
  highlight?: Partial<Record<"policy_reason" | "timestamp" | "signature", boolean>>;
  footer?: ReactNode;
  empty?: ReactNode;
}) {
  const e = receipt?.entry;
  const rows: { k: string; v: string; hl?: boolean }[] = e
    ? [
        { k: "decision", v: `${e.action_type} · ${e.actor_type}` },
        { k: "model", v: e.model_version || "—" },
        { k: "reason", v: e.policy_reason || "—", hl: highlight?.policy_reason },
        { k: "recorded", v: e.timestamp, hl: highlight?.timestamp },
        { k: "leaf", v: `#${receipt!.leaf_index} of ${receipt!.checkpoint.tree_size}` },
        { k: "root", v: shortHash(receipt!.checkpoint.root_hash, 10, 8) },
        { k: "signature", v: shortHash(receipt!.checkpoint.signature, 10, 6), hl: highlight?.signature },
      ]
    : [];

  return (
    <div className="mk-receipt">
      <div className="mk-receipt-top">
        <span className="mk-receipt-label">RECEIPT</span>
        <span className="pill pill-brand">{receipt ? `Signed · tree of ${receipt.checkpoint.tree_size.toLocaleString("en-US")}` : "Live demo log"}</span>
      </div>

      {loading ? (
        <div style={{ display: "grid", gap: 10 }} aria-busy="true" aria-label="Loading receipt">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="mk-skeleton" style={{ width: `${60 + ((i * 17) % 35)}%` }} />
          ))}
        </div>
      ) : !receipt ? (
        empty
      ) : (
        <dl className="mk-receipt-rows">
          {rows.map((r) => (
            <div key={r.k} className="mk-receipt-row">
              <dt>{r.k}</dt>
              <dd title={r.v} style={r.hl ? { color: "var(--error)", fontWeight: 600 } : undefined}>
                {r.v}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <hr className="mk-receipt-tear" />

      <ul className="mk-checks" aria-label="Verification checks">
        {CHECK_LABELS.map((c, i) => (
          <li key={c.key} className="mk-check" data-state={states[i]}>
            <span className="mk-check-icon" aria-hidden="true">
              {states[i] === "pass" ? "✓" : states[i] === "fail" ? "✕" : ""}
            </span>
            <span>
              {c.label}
              <span className="sr-only">
                {states[i] === "pass" ? ": passed" : states[i] === "fail" ? ": failed" : states[i] === "running" ? ": checking" : ""}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <div aria-live="polite">
        {verdict && (
          <div className={`mk-verdict ${verdict.verified ? "mk-verdict-pass" : "mk-verdict-fail"}`}>
            {verdict.verified
              ? "Verified. This decision is exactly as recorded, in the signed log."
              : `Rejected. Failed: ${verdict.firstFail ?? "verification"}.`}
          </div>
        )}
        {error && <div className="mk-verdict mk-verdict-fail">{error}</div>}
      </div>

      {footer}
    </div>
  );
}
