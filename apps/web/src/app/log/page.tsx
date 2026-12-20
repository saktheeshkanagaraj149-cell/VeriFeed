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
          <h1>Live demo log</h1>
          <p>
            Record a sample decision and inspect the public log: every entry is hashed, logged and signed.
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
