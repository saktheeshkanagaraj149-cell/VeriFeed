import Link from "next/link";
import { TruthFeedExplorer } from "@/components/truth-feed-explorer";

export default function LogPage() {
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
          <h1>Truth Feed</h1>
          <p>
            Record signed moderation receipts and inspect the live SHA-256
            Merkle ledger.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          <Link href="/verify" className="btn btn-secondary">
            Verify a receipt
          </Link>
          <a href="/api/export/dsa" className="btn btn-secondary">
            Download DSA JSON
          </a>
        </div>
      </div>

      <TruthFeedExplorer />
    </main>
  );
}
