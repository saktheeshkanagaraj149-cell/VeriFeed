import { PricingSalesClient } from "@/components/pricing-sales-client";

export default function PricingPage() {
  return (
    <main className="page-shell">
      <div className="section-head">
        <span className="pill pill-accent">Commercial &amp; Sales Plan</span>
        <h1 style={{ margin: "10px 0 6px", fontSize: "2rem" }}>
          Pricing, ROI &amp; Enterprise Pilots
        </h1>
        <p>
          Deploy cryptographically verifiable moderation receipts across your AI
          safety and trust &amp; safety stack in minutes.
        </p>
      </div>

      <PricingSalesClient />
    </main>
  );
}
