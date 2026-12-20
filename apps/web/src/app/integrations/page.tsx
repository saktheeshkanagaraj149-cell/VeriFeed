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
          alignItems: "flex-end",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div className="section-head" style={{ marginBottom: 0 }}>
          <h1>API &amp; EU DSA exports</h1>
          <p>
            Connect AI classifiers, human review panels, and C2PA pipelines to
            VeriFeed&apos;s append-only Merkle ledger.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          <a href="/api/export/dsa" className="btn btn-primary">
            Download EU DSA JSON
          </a>
          <Link href="/verify" className="btn btn-secondary">
            Open public verifier
          </Link>
        </div>
      </div>

      <section className="rule-columns" style={{ marginBottom: 32 }}>
        <div className="rule-col">
          <h3>Hive &amp; Sightengine</h3>
          <p>
            Keep your existing classifiers for NSFW, toxicity, or synthetic
            media—forward each decision to VeriFeed for a signed receipt.
          </p>
        </div>
        <div className="rule-col">
          <h3>C2PA content credentials</h3>
          <p>
            Pair file-level origin manifests with post-publication moderation
            receipts covering edits, labels, and appeals.
          </p>
        </div>
        <div className="rule-col">
          <h3>EU DSA Art. 17 statements of reasons</h3>
          <p>
            Export structured Statement-of-Reasons payloads anchored directly to
            your signed Merkle root and Ed25519 checkpoint.
          </p>
        </div>
      </section>

      <div className="grid-2">
        <section className="surface">
          <h2 style={{ fontSize: "1.125rem", marginBottom: 8 }}>
            1. Record a moderation decision
          </h2>
          <p style={{ color: "var(--muted)", fontSize: "0.875rem", margin: "0 0 16px" }}>
            POST any <code>ActionType</code> and <code>ActorType</code> to{" "}
            <code>/api/log</code> to receive a signed ModReceipt and updated
            Merkle root.
          </p>
          <pre className="ledger-box" style={{ whiteSpace: "pre-wrap", margin: 0 }}>
            {CURL_SNIPPET}
          </pre>
        </section>

        <section className="surface">
          <h2 style={{ fontSize: "1.125rem", marginBottom: 8 }}>
            2. Fetch proofs &amp; DSA exports
          </h2>
          <p style={{ color: "var(--muted)", fontSize: "0.875rem", margin: "0 0 16px" }}>
            Auditors and regulators can retrieve Merkle sibling inclusion paths
            and signed Statement-of-Reasons reports directly.
          </p>
          <pre className="ledger-box" style={{ whiteSpace: "pre-wrap", margin: 0 }}>
            {PROOF_SNIPPET}
          </pre>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 16 }}>
            <Link href="/log" className="btn btn-secondary">
              Try in Truth Feed
            </Link>
            <Link href="/pricing" className="btn btn-primary">
              Request API pilot
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
