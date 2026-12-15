import Link from "next/link";

const NEXT_PHASES = [
  {
    phase: "Phase 1",
    status: "Live",
    active: true,
    title: "Smooth UI, Full Auth & Vercel Pipeline",
    items: [
      "Unified dark design system, responsive header, and interactive Truth Feed",
      "Email/Password login & Create Account UI alongside Google OAuth (Better Auth)",
      "Fixed Vercel monorepo build config for automatic GitHub production deploys",
    ],
  },
  {
    phase: "Phase 2",
    status: "Live",
    active: true,
    title: "Persistent Merkle Ledger & Deterministic Keys",
    items: [
      "Supabase PostgreSQL storage (modreceipt_entries & sales_leads) with graceful fallback",
      "Deterministic Ed25519 checkpoint signing across serverless instances",
      "Live Truth Feed filtering by ActionType, ActorType, and full-text search",
    ],
  },
  {
    phase: "Phase 3",
    status: "Live",
    active: true,
    title: "Public Receipt Verifier & Inclusion Proofs",
    items: [
      "GET /api/log/proof/[entry_id] and POST /api/verify cryptographic audit endpoints",
      "Public /verify page verifying SHA-256 commitments, Merkle paths, and Ed25519 sigs",
      "Downloadable ModReceipt JSON bundles for user appeals and external audits",
    ],
  },
  {
    phase: "Phase 4",
    status: "Live + Pilot",
    active: true,
    title: "Sales Packaging, ROI & Integration Hub",
    items: [
      "Commercial /pricing page with ROI estimator and live pilot lead capture",
      "Developer /integrations hub for Hive, Sightengine, OpenAI, and C2PA webhooks",
      "One-click EU DSA Art. 17 & 24a Statement-of-Reasons export (/api/export/dsa)",
    ],
  },
  {
    phase: "Phase 5",
    status: "Enterprise Next",
    active: false,
    title: "HSM/KMS ML-DSA-44 & Witness Network",
    items: [
      "Hardware KMS signing with full post-quantum ML-DSA-44 (NIST FIPS 204) envelopes",
      "Independent C2SP third-party witness cosigning to prevent split-view logs",
      "Multi-tenant RBAC workspaces, SSO, SOC2 audit exports, and metered billing",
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
            <span>ModReceipt Platform · User &amp; Enterprise Ready</span>
          </span>

          <h1>
            <span className="gradient-text">
              Verifiable Receipts for Every AI &amp; Moderation Decision
            </span>
          </h1>

          <p className="hero-sub">
            VeriFeed turns opaque content moderation, fact-checks, and AI safety
            actions into tamper-evident receipts backed by an append-only Merkle
            tree, public inclusion proofs, and EU DSA compliance exports.
          </p>

          <div className="hero-cta">
            <Link href="/log" className="btn btn-primary">
              Launch Truth Feed
            </Link>
            <Link href="/verify" className="btn btn-secondary">
              Verify a Receipt
            </Link>
            <Link href="/pricing" className="btn btn-secondary">
              Pricing &amp; Sales Pilot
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
            <strong style={{ fontSize: "0.95rem" }}>Live ModReceipt Flow</strong>
            <span className="pill pill-accent">Cryptographically Verifiable</span>
          </div>

          <div className="receipt-box">
            <div className="receipt-row">
              <span className="receipt-key">action_type</span>
              <span className="receipt-val">AIModeration</span>
            </div>
            <div className="receipt-row">
              <span className="receipt-key">actor_type</span>
              <span className="receipt-val">AI · verifeed-guard-v2.4</span>
            </div>
            <div className="receipt-row">
              <span className="receipt-key">ledger_storage</span>
              <span className="receipt-val">Supabase PostgreSQL + Merkle</span>
            </div>
            <div className="receipt-row">
              <span className="receipt-key">proof_endpoint</span>
              <span className="receipt-val">/api/log/proof/[entry_id]</span>
            </div>
            <div className="receipt-row">
              <span className="receipt-key">compliance_export</span>
              <span className="receipt-val">/api/export/dsa (EU DSA)</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Built for Users, Auditors &amp; Enterprise Buyers</h2>
          <p>
            End-to-end cryptographic accountability paired with self-serve onboarding
            and enterprise compliance workflows.
          </p>
        </div>

        <div className="grid-3">
          <div className="card feature-card">
            <h3>For Users &amp; Moderators</h3>
            <p>
              Sign in with Google or Email, submit Truth Feed actions, search live
              entries, and share verifiable proof links for appeals.
            </p>
          </div>
          <div className="card feature-card">
            <h3>For Auditors &amp; Regulators</h3>
            <p>
              Verify SHA-256 commitments, Merkle inclusion paths, and Ed25519
              signatures on /verify, or download EU DSA JSON packs.
            </p>
          </div>
          <div className="card feature-card">
            <h3>For Trust &amp; Safety Teams</h3>
            <p>
              Estimate engineering ROI on /pricing, connect Hive/Sightengine/C2PA
              webhooks, and request an Enterprise pilot in one click.
            </p>
          </div>
        </div>
      </section>

      <section id="roadmap" className="section">
        <div className="section-head">
          <h2>Implementation &amp; Next-Phase Roadmap</h2>
          <p>
            User-level and sales-level phases shipped on VeriFeed, plus the
            upcoming Enterprise Phase 5 milestones.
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
