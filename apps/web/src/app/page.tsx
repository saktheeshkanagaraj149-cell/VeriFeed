import Link from "next/link";

const SAMPLE_RECEIPT = [
  { key: "entry_id", value: "9d4c2a18-7b30-4f8b-9c2a-81e4f0a3c190" },
  {
    key: "reviewer",
    value: "Dr. Venkatasubramanian Krishnamurthy-Subramanian",
  },
  { key: "action_type", value: "AIModeration · verifeed-guard-v2.4" },
  { key: "recorded_at", value: "2026-12-15T14:22:08Z" },
  {
    key: "merkle_root",
    value: "8f3c1e7b09d4a26c5e1b8a440f92d3e71b2a09c44d8f20e17a33b6c9d104e21a",
  },
  { key: "checkpoint_sig", value: "Ed25519 verified · ML-DSA-44 slot ready" },
];

const MILESTONES = [
  {
    phase: "Phase 1",
    status: "Live",
    active: true,
    title: "Truth Feed, Google OAuth & Email Auth",
    notes:
      "Better Auth session handling, warm-minimal ledger UI, and automated Vercel builds from apps/web.",
  },
  {
    phase: "Phase 2",
    status: "Live",
    active: true,
    title: "Deterministic Checkpoints & Feed Filtering",
    notes:
      "SHA-256 content commitments, Ed25519 checkpoint signing, and live filtering by action, actor, or keyword.",
  },
  {
    phase: "Phase 3",
    status: "Live",
    active: true,
    title: "Public Inclusion Proof Verifier",
    notes:
      "Anyone can audit an entry UUID or exported ModReceipt JSON bundle on /verify without logging in.",
  },
  {
    phase: "Phase 4",
    status: "Live",
    active: true,
    title: "EU DSA Exports & Pilot Onboarding",
    notes:
      "One-click Art. 17 & 24a Statement-of-Reasons JSON bundles on /api/export/dsa and pilot sizing on /pricing.",
  },
  {
    phase: "Phase 5",
    status: "Next",
    active: false,
    title: "HSM Key Management & Witness Cosigning",
    notes:
      "Hardware-backed NIST FIPS 204 ML-DSA-44 envelopes and independent C2SP witness checkpoints.",
  },
];

export default function HomePage() {
  return (
    <main className="page-shell">
      <section className="hero">
        <div>
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-dot" aria-hidden="true" />
            <span>ModReceipt Transparency Ledger</span>
          </div>

          <h1>Every moderation call leaves a receipt anyone can verify.</h1>

          <p className="hero-lead">
            VeriFeed records AI safety flags, human takedowns, and fact-check
            corrections into an append-only SHA-256 Merkle log signed with
            Ed25519 checkpoints.
          </p>

          <div className="hero-actions">
            <Link href="/log" className="btn btn-primary">
              Record a decision
            </Link>
            <Link href="/verify" className="text-link">
              Verify an existing receipt →
            </Link>
          </div>
        </div>

        <aside className="hero-breakout" aria-label="Sample signed ModReceipt">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              marginBottom: 16,
            }}
          >
            <strong style={{ fontSize: "1rem" }}>Signed Receipt Specimen</strong>
            <span className="pill pill-brand">Tree #42 · Verified</span>
          </div>

          <div className="ledger-box">
            {SAMPLE_RECEIPT.map((row) => (
              <div key={row.key} className="ledger-row">
                <span className="ledger-key">{row.key}</span>
                <span className="ledger-val">{row.value}</span>
              </div>
            ))}
          </div>
        </aside>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Who uses the ledger</h2>
          <p>
            One tamper-evident audit trail shared across operators, appellants,
            and compliance teams.
          </p>
        </div>

        <div className="rule-columns">
          <div className="rule-col">
            <h3>Moderators &amp; Creators</h3>
            <p>
              Sign in with Google or email, record a decision in under two
              minutes, and attach a permanent proof link to user notices.
            </p>
          </div>
          <div className="rule-col">
            <h3>Auditors &amp; Regulators</h3>
            <p>
              Recompute SHA-256 leaf commitments, inspect Merkle sibling paths
              on /verify, or pull EU DSA Art. 17 JSON bundles directly.
            </p>
          </div>
          <div className="rule-col">
            <h3>Trust &amp; Safety Leads</h3>
            <p>
              Pair Hive, Sightengine, or internal classifiers with immutable
              receipts and estimate build-vs-buy savings on /pricing.
            </p>
          </div>
        </div>
      </section>

      <section id="roadmap" className="section">
        <div className="section-head">
          <h2>Platform milestones</h2>
          <p>
            Core cryptographic logging and EU DSA exports are live; hardware
            post-quantum witness cosigning follows in Phase 5.
          </p>
        </div>

        <div className="ledger-timeline">
          {MILESTONES.map((item) => (
            <article key={item.phase} className="ledger-timeline-item">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <strong>{item.phase}</strong>
                <span className={`pill ${item.active ? "pill-brand" : ""}`}>
                  {item.status}
                </span>
              </div>
              <div>
                <h3 style={{ fontSize: "1.125rem", marginBottom: 4 }}>
                  {item.title}
                </h3>
                <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.875rem" }}>
                  {item.notes}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
