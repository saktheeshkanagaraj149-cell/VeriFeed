"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { IconRefresh } from "./icons";
import { timeAgo, useLiveLog } from "./live-log";
import { ReceiptCard, useAnimatedVerify } from "./receipt-card";

/** The newest real receipt from the public demo log, verified live in the browser. */
export function HeroReceipt() {
  const { receipt, loading, error, refresh, lastDecisionAt } = useLiveLog();
  const { states, verdict, error: vErr, busy, verify, reset } = useAnimatedVerify();
  const autoRan = useRef<string | null>(null);

  // Verify the first receipt automatically once, so visitors see the checks run.
  useEffect(() => {
    if (receipt && autoRan.current !== receipt.entry.entry_id) {
      autoRan.current = receipt.entry.entry_id;
      const t = setTimeout(() => void verify(receipt), 700);
      return () => clearTimeout(t);
    }
  }, [receipt, verify]);

  return (
    <ReceiptCard
      receipt={receipt}
      loading={loading && !receipt}
      states={states}
      verdict={verdict}
      error={vErr || (error && !receipt ? "The live log is unavailable right now." : null)}
      empty={
        <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.875rem" }}>
          No decisions in the demo log yet. <Link href="/log" className="text-link">Record the first one</Link>.
        </p>
      }
      footer={
        <div className="mk-receipt-actions">
          <span className="mk-receipt-meta">
            {receipt ? `Newest decision · ${timeAgo(lastDecisionAt)}` : "Public demo log"}
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                reset();
                autoRan.current = null;
                refresh();
              }}
              aria-label="Load the newest receipt"
              title="Load the newest receipt"
            >
              <IconRefresh size={16} />
            </button>
            <button type="button" className="btn btn-primary" disabled={!receipt || busy} onClick={() => receipt && void verify(receipt)}>
              {busy ? "Verifying…" : "Verify again"}
            </button>
          </div>
        </div>
      }
    />
  );
}
