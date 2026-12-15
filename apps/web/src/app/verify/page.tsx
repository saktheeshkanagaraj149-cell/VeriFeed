import { Suspense } from "react";
import { VerifyReceiptClient } from "@/components/verify-receipt-client";

export default function VerifyPage() {
  return (
    <main className="page-shell">
      <div className="section-head">
        <span className="pill pill-accent">Public Receipt Verifier</span>
        <h1 style={{ margin: "10px 0 6px", fontSize: "1.95rem" }}>
          Verify Any ModReceipt Independently
        </h1>
        <p>
          Audit content commitments, SHA-256 Merkle inclusion proofs, and
          Ed25519 checkpoint signatures without trusting a black-box database.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="card">Loading cryptographic verifier...</div>
        }
      >
        <VerifyReceiptClient />
      </Suspense>
    </main>
  );
}
