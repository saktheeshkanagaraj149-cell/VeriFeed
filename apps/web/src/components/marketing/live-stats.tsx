"use client";

import { useEffect, useState } from "react";
import { shortHash, timeAgo, useLiveLog } from "./live-log";

/** Animates a number from its previous value to the next. */
function useCountUp(target: number | null, ms = 900) {
  const [value, setValue] = useState<number | null>(null);
  useEffect(() => {
    if (target === null) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const from = value ?? 0;
    if (reduce || from === target) {
      setValue(target);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      setValue(Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return value;
}

export function LiveCount() {
  const { treeSize } = useLiveLog();
  const n = useCountUp(treeSize);
  return <>{n === null ? "…" : n.toLocaleString("en-US")}</>;
}

export function LiveStats() {
  const { treeSize, root, keyId, lastDecisionAt, error } = useLiveLog();
  const n = useCountUp(treeSize);
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((x) => x + 1), 10_000); // keep "x ago" fresh
    return () => clearInterval(id);
  }, []);

  const cells = [
    { value: n === null ? "…" : n.toLocaleString("en-US"), label: "Decisions in the public demo log" },
    { value: timeAgo(lastDecisionAt), label: "Newest decision recorded" },
    { value: shortHash(root, 6, 6), label: "Current signed Merkle root", mono: true },
    { value: keyId ?? "—", label: "Signing key id (Ed25519)", mono: true },
  ];

  return (
    <div className="mk-stats-grid" aria-live="polite">
      {cells.map((c) => (
        <div key={c.label} className="mk-stat">
          <div className={`mk-stat-value ${c.mono ? "mono" : ""}`} title={c.value}>
            {error && treeSize === null ? "—" : c.value}
          </div>
          <div className="mk-stat-label">{c.label}</div>
        </div>
      ))}
    </div>
  );
}
