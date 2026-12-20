import { Suspense } from "react";
import { VerifyReceiptClient } from "@/components/verify-receipt-client";

export default function VerifyPage() {
  return (
    <main className="page-shell">
      <div className="section-head">
        <h1>Verify a receipt</h1>
        <p>
          Check any ModReceipt&apos;s SHA-256 content commitment, Merkle
          inclusion path, and Ed25519 checkpoint signature—no account required.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="surface">Loading receipt verifier...</div>
        }
      >
        <VerifyReceiptClient />
      </Suspense>
    </main>
  );
}
