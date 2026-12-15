import Link from "next/link";

const CURL_SNIPPET = `curl -X POST https://veri-feed.vercel.app/api/log \\
  -H "Content-Type: application/json" \\
  -b "better-auth.session_token=YOUR_SESSION_TOKEN" \\
  -d '{
    "action_type": "AIModeration",
    "actor_type": "AI",
    "policy_reason": "Deepfake confidence 0.96 without C2PA manifest",
    "model_version": "hive-v3-plus-verifeed"
  }'`;

const PROOF_SNIPPET = `# Fetch Merkle inclusion proof & verify Ed25519 signature
curl https://veri-feed.vercel.app/api/log/proof/ENTRY_UUID

# Download EU DSA Statement-of-Reasons compliance pack
curl -O https://veri-feed.vercel.app/api/export/dsa`;

export default function IntegrationsPage() {
  return (
    <main className="page-shell">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div>
          <span className="pill pill-accent">API, SDK &amp; Compliance</span>
          <h1 style={{ margin: "10px 0 6px", fontSize: "2rem" }}>
            Moderation Integrations &amp; EU DSA Exports
          </h1>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Connect AI detectors, human review panels, and C2PA pipelines to
            VeriFeed&apos;s tamper-evident Merkle ledger.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <a href="/api/export/dsa" className="btn btn-primary">
            Download EU DSA JSON
          </a>
          <Link href="/verify" className="btn btn-secondary">
            Open Public Verifier
          </Link>
        </div>
      </div>

      <div className="grid-3" style={{ marginBottom: 24 }}>
        <div className="card feature-card">
          <h3>Hive &amp; Sightengine Pairings</h3>
          <p>
            Keep using probabilistic classifiers for NSFW, toxicity, or
            deepfake detection—forward each moderation decision to VeriFeed for
            a permanent ModReceipt.
          </p>
        </div>
        <div className="card feature-card">
          <h3>C2PA Content Credentials</h3>
          <p>
            Pair file-level C2PA origin manifests with VeriFeed&apos;s
            post-publication moderation log to track every edit, label, and
            appeal outcome.
          </p>
        </div>
        <div className="card feature-card">
          <h3>EU DSA Art. 17 &amp; 24a Ready</h3>
          <p>
            Export structured Statement-of-Reasons payloads anchored directly to
            your signed Merkle root and Ed25519 checkpoint signature.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2 style={{ margin: "0 0 10px", fontSize: "1.15rem" }}>
            1. Record a Moderation Decision
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            POST any <code>ActionType</code> and <code>ActorType</code> to{" "}
            <code>/api/log</code> to receive a signed ModReceipt and updated
            Merkle root.
          </p>
          <pre className="receipt-box" style={{ whiteSpace: "pre-wrap" }}>
            {CURL_SNIPPET}
          </pre>
        </section>

        <section className="card">
          <h2 style={{ margin: "0 0 10px", fontSize: "1.15rem" }}>
            2. Fetch Proofs &amp; EU DSA Exports
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            Auditors and regulators can independently retrieve Merkle sibling
            inclusion paths and signed DSA compliance reports.
          </p>
          <pre className="receipt-box" style={{ whiteSpace: "pre-wrap" }}>
            {PROOF_SNIPPET}
          </pre>
          <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
            <Link href="/log" className="btn btn-secondary">
              Try Live in Truth Feed
            </Link>
            <Link href="/pricing" className="btn btn-primary">
              Request API Key Pilot
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
