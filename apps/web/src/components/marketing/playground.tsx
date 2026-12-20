"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { IconClock, IconKey, IconPencil, IconUndo } from "./icons";
import { useLiveLog, type Receipt } from "./live-log";
import { ReceiptCard, useAnimatedVerify } from "./receipt-card";

type Attack = "none" | "edit" | "backdate" | "forge";

function randomB64(bytes: number): string {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return btoa(String.fromCharCode(...a));
}

function tamper(receipt: Receipt, attack: Attack): Receipt {
  const r: Receipt = JSON.parse(JSON.stringify(receipt));
  if (attack === "edit") r.entry.policy_reason = "Approved after manual review";
  if (attack === "backdate") r.entry.timestamp = new Date(Date.parse(r.entry.timestamp) - 30 * 86_400_000).toISOString();
  if (attack === "forge") {
    // An attacker re-signs with their own key: the signature is "valid" for their key, which nobody trusts.
    r.checkpoint.public_key = randomB64(32);
    r.checkpoint.signature = randomB64(64);
  }
  return r;
}

const ATTACKS: { id: Attack; title: string; text: string; icon: typeof IconPencil }[] = [
  { id: "edit", title: "Change the reason", text: "Rewrite why the AI decided, after the fact.", icon: IconPencil },
  { id: "backdate", title: "Backdate it", text: "Move the decision 30 days earlier.", icon: IconClock },
  { id: "forge", title: "Sign it yourself", text: "Swap in your own key and signature.", icon: IconKey },
  { id: "none", title: "Original receipt", text: "Put the untouched receipt back.", icon: IconUndo },
];

export function Playground() {
  const { receipt, loading } = useLiveLog();
  const [attack, setAttack] = useState<Attack | null>(null);
  const { states, verdict, error, busy, verify } = useAnimatedVerify();

  const shown = useMemo(() => (receipt && attack ? tamper(receipt, attack) : receipt), [receipt, attack]);

  const run = (a: Attack) => {
    if (!receipt) return;
    setAttack(a);
    void verify(tamper(receipt, a));
  };

  const before =
    attack === "edit" ? receipt?.entry.policy_reason : attack === "backdate" ? receipt?.entry.timestamp : attack === "forge" ? receipt?.checkpoint.public_key : null;
  const after =
    attack === "edit" ? shown?.entry.policy_reason : attack === "backdate" ? shown?.entry.timestamp : attack === "forge" ? shown?.checkpoint.public_key : null;

  return (
    <div className="mk-play">
      <div className="mk-play-controls">
        {ATTACKS.map((a) => {
          const Icon = a.icon;
          return (
            <button
              key={a.id}
              type="button"
              className="mk-attack"
              aria-pressed={attack === a.id}
              disabled={!receipt || busy}
              onClick={() => run(a.id)}
            >
              <span className={`mk-icon ${a.id === "none" ? "" : "mk-icon-accent"}`}>
                <Icon size={18} />
              </span>
              <span>
                <strong>{a.title}</strong>
                <span>{a.text}</span>
              </span>
            </button>
          );
        })}
        {before && after && (
          <div className="mk-diff mk-fade-in" aria-label="What changed">
            <del>{before}</del>
            <br />
            <ins>{after}</ins>
          </div>
        )}
        <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--muted)" }}>
          Every check runs on the real VeriFeed server against the live demo log. Nothing is simulated.
        </p>
      </div>

      <ReceiptCard
        receipt={shown}
        loading={loading && !receipt}
        states={states}
        verdict={verdict}
        error={error}
        highlight={{
          policy_reason: attack === "edit",
          timestamp: attack === "backdate",
          signature: attack === "forge",
        }}
        empty={
          <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.875rem" }}>
            The playground needs one decision in the demo log. <Link href="/log" className="text-link">Record one</Link>.
          </p>
        }
        footer={
          !attack && receipt ? (
            <p className="mk-receipt-meta" style={{ margin: 0 }}>
              Pick an attack on the left to tamper with this receipt.
            </p>
          ) : null
        }
      />
    </div>
  );
}
