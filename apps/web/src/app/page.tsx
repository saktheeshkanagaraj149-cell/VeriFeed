import Link from "next/link";

const NEXT_PHASES = [
  {
    phase: "Phase 1",
    status: "In Progress",
    active: true,
    title: "Smooth UI, Full Auth & Build Pipeline",
    items: [
      "Unified dark design system, responsive navigation, and live Truth Feed dashboard",
      "Email/Password login & Create Account UI alongside Google OAuth via Better Auth",
      "Fix Vercel monorepo build path (src/apps/web) for clean Git auto-deploys",
    ],
  },
  {
    phase: "Phase 2",
    status: "Next Up",
    active: false,
    title: "Persistent Supabase Merkle Ledger & KMS Keys",
    items: [
      "Persist log entries, Merkle tree nodes, and signed checkpoints in Supabase PostgreSQL",
      "Replace ephemeral in-memory keys with KMS / encrypted secret-backed Ed25519 + ML-DSA-44 keys",
      "Add paginated log queries and filtering by ActionType & ActorType",
    ],
  },
  {
    phase: "Phase 3",
    status: "Planned",
    active: false,
    title: "Public Receipt Verifier & Inclusion Proofs",
    items: [
      "Add GET /api/log/proof/[entry_id] and GET /api/log/consistency endpoints",
      "Launch public /verify page to verify SHA-256 Merkle paths + hybrid signatures in-browser",
      "Shareable ModReceipt URLs for user appeals and external auditors",
    ],
  },
  {
    phase: "Phase 4",
    status: "Planned",
    active: false,
    title: "Developer SDK & Moderation Webhooks",
    items: [
      "Release @verifeed/sdk with scoped API keys for AI pipelines and AdminPanel reviewers",
      "One-click webhooks for Hive Moderation, Sightengine, OpenAI Moderation, and C2PA manifests",
      "Multi-admin quorum signatures for high-impact actions (AdminSuspend, AdminRemovePost)",
    ],
  },
  {
    phase: "Phase 5",
    status: "Enterprise",
    active: false,
    title: "EU DSA Compliance & Witness Cosigning",
    items: [
      "Export EU Digital Services Act Statement-of-Reasons packs bound to Merkle checkpoints",
      "Support third-party C2SP witness cosigning to prevent split-view log attacks",
      "Multi-tenant workspaces, RBAC, SOC2 audit exports, and usage-based billing",
    ],
  },
];

export default function HomePage() {
  return (
    <main className="page-shell">
      <section className="hero">
        <div>
          <span className="pill pill-accent">
            <span className="dot-live" />
            <span>ModReceipt Platform · Hybrid Post-Quantum Audit Log</span>
          </span>

          <h1>
            <span className="gradient-text">
              Verifiable Receipts for Every AI &amp; Moderation Decision
            </span>
          </h1>

          <p className="hero-sub">
            VeriFeed turns opaque content moderation, fact-checks, and AI safety
            actions into tamper-evident receipts backed by an append-only Merkle
            tree and hybrid <strong>Ed25519 + ML-DSA-44</strong> checkpoint
            signatures.
          </p>

          <div className="hero-cta">
            <Link href="/auth/sign-up" className="btn btn-primary">
              Create Account
            </Link>
            <Link href="/auth/sign-in" className="btn btn-secondary">
              Sign In
            </Link>
            <Link href="/log" className="btn btn-secondary">
              Open Truth Feed
            </Link>
          </div>
        </div>

        <div className="card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 14,
            }}
          >
            <strong style={{ fontSize: "0.95rem" }}>Sample ModReceipt</strong>
            <span className="pill pill-accent">Verified Checkpoint</span>
          </div>

          <div className="receipt-box">
            <div className="receipt-row">
              <span className="receipt-key">action_type</span>
              <span className="receipt-val">AIModeration</span>
            </div>
            <div className="receipt-row">
              <span className="receipt-key">actor_type</span>
              <span className="receipt-val">AI · model_v2</span>
            </div>
            <div className="receipt-row">
              <span className="receipt-key">merkle_root</span>
              <span className="receipt-val">8f4c...92d1</span>
            </div>
            <div className="receipt-row">
              <span className="receipt-key">classical_sig</span>
              <span className="receipt-val">Ed25519 (64B)</span>
            </div>
            <div className="receipt-row">
              <span className="receipt-key">post_quantum_sig</span>
              <span className="receipt-val">ML-DSA-44 (FIPS 204)</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Why VeriFeed Wins Trust &amp; Compliance</h2>
          <p>
            Built on the same cryptographic transparency architecture behind
            Sigstore Rekor and C2SP—tailored for Trust &amp; Safety and AI
            governance.
          </p>
        </div>

        <div className="grid-3">
          <div className="card feature-card">
            <h3>Append-Only Merkle Log</h3>
            <p>
              Every moderation event chains into a SHA-256 Merkle tree so
              historical records cannot be silently edited, deleted, or
              backdated.
            </p>
          </div>
          <div className="card feature-card">
            <h3>Hybrid Post-Quantum Signing</h3>
            <p>
              Checkpoints combine fast classical Ed25519 signatures with NIST
              FIPS 204 ML-DSA-44 to protect long-term audit non-repudiation.
            </p>
          </div>
          <div className="card feature-card">
            <h3>EU DSA &amp; AI Act Ready</h3>
            <p>
              Pairs cleanly with detectors (Hive, Sightengine) and provenance
              (C2PA) to prove how content was flagged, reviewed, and enforced.
            </p>
          </div>
        </div>
      </section>

      <section id="roadmap" className="section">
        <div className="section-head">
          <h2>Next-Phase Product &amp; Sales Roadmap</h2>
          <p>
            Planned milestones taking VeriFeed from interactive MVP to
            enterprise-grade compliance infrastructure.
          </p>
        </div>

        <div className="roadmap-grid">
          {NEXT_PHASES.map((item) => (
            <article key={item.phase} className="card phase-card">
              <div className="phase-top">
                <span className="phase-tag">{item.phase}</span>
                <span className={`phase-status ${item.active ? "active" : ""}`}>
                  {item.status}
                </span>
              </div>
              <h3 style={{ margin: 0, fontSize: "1.05rem" }}>{item.title}</h3>
              <ul className="phase-list">
                {item.items.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
