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
          alignItems: "center",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div>
          <span className="pill pill-accent">Transparency Log</span>
          <h1 style={{ margin: "10px 0 4px", fontSize: "1.95rem" }}>
            Truth Feed &amp; ModReceipt Ledger
          </h1>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Submit authenticated moderation entries, inspect live Merkle
            commitments, and export EU DSA compliance bundles.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <Link href="/api/log" className="btn btn-secondary">
            Merkle Root JSON
          </Link>
          <Link href="/verify" className="btn btn-secondary">
            Verify Receipt
          </Link>
          <Link href="/#roadmap" className="btn btn-secondary">
            Next Phases
          </Link>
        </div>
      </div>

      <TruthFeedExplorer />
    </main>
  );
}
