"use client";

import { useEffect, useState } from "react";

const STEPS = [
  {
    title: "Commit",
    sub: "Hash the decision",
    body: "VeriFeed adds a timestamp and the previous entry's hash, then takes SHA-256 over the decision's canonical JSON. Change one character and the commitment no longer matches.",
    code: [
      ["c", "// canonical JSON, keys sorted"],
      ["", "commitment = SHA-256({ action_type, actor_type,"],
      ["", "  model_version, policy_reason, subject_ref,"],
      ["", "  timestamp, prev_hash })"],
    ],
  },
  {
    title: "Log",
    sub: "Append to a Merkle tree",
    body: "Each commitment becomes a leaf in an RFC 9162 Merkle tree, the same structure Certificate Transparency uses to keep web certificates honest. Appends cost O(log n), however big the log grows.",
    code: [
      ["c", "// RFC 9162 hashing"],
      ["", "leaf = SHA-256(0x00 ‖ commitment)"],
      ["", "node = SHA-256(0x01 ‖ left ‖ right)"],
    ],
  },
  {
    title: "Sign",
    sub: "Checkpoint with Ed25519",
    body: "After every write, VeriFeed signs the log's name, size and root. Verifiers pin VeriFeed's public key: a receipt signed with any other key is rejected.",
    code: [
      ["c", "// signed checkpoint message"],
      ["s", "verifeed.checkpoint.v1"],
      ["", "<origin>  <tree_size>  <root>"],
      ["k", "signature = Ed25519(log key, message)"],
    ],
  },
  {
    title: "Prove",
    sub: "Anyone verifies",
    body: "A receipt carries its inclusion proof, so it can be checked offline. Consistency proofs show the log only ever grew: earlier decisions were never edited, reordered or deleted.",
    code: [
      ["k", "await vf.verifyOffline(receipt)"],
      ["c", "// commitment + inclusion + trusted signature"],
      ["k", "await vf.verifyStillInLog(receipt, \"acme\")"],
      ["c", "// history only grew since"],
    ],
  },
];

const AUTO_MS = 6000;

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = setTimeout(() => setActive((a) => (a + 1) % STEPS.length), AUTO_MS);
    return () => clearTimeout(id);
  }, [active, auto]);

  const step = STEPS[active];

  return (
    <div className="mk-steps">
      <ol className="mk-step-list" role="tablist" aria-label="How VeriFeed works">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              role="tab"
              id={`step-tab-${i}`}
              aria-controls="step-panel"
              aria-selected={i === active}
              className="mk-step-btn"
              onClick={() => {
                setAuto(false);
                setActive(i);
              }}
            >
              <span className="mk-step-num">{i + 1}</span>
              <span style={{ flex: 1 }}>
                <span className="mk-step-title">{s.title}</span>
                <br />
                <span className="mk-step-sub">{s.sub}</span>
                {auto && i === active && (
                  <span className="mk-step-progress" aria-hidden="true">
                    <span key={active} />
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div id="step-panel" role="tabpanel" aria-labelledby={`step-tab-${active}`} className="mk-step-panel">
        <div key={active} className="mk-fade-in">
          <h3>
            {active + 1}. {step.title}
          </h3>
          <p>{step.body}</p>
          <pre className="mk-code">
            {step.code.map(([cls, line], i) => (
              <span key={i} className={cls || undefined}>
                {line}
                {"\n"}
              </span>
            ))}
          </pre>
        </div>
      </div>
    </div>
  );
}
