import { PricingSalesClient } from "@/components/pricing-sales-client";

export default function PricingPage() {
  return (
    <main className="page-shell">
      <div className="section-head">
        <h1>Pricing &amp; enterprise pilots</h1>
        <p>
          Start free on the shared ledger, or provision dedicated PostgreSQL
          storage, inclusion proof SLAs, and EU DSA export workflows.
        </p>
      </div>

      <PricingSalesClient />
    </main>
  );
}
