"use client";

import Link from "next/link";
import { useState } from "react";

const PLANS = [
  {
    name: "Starter",
    monthly: "$0",
    annual: "$0",
    cadence: "forever",
    badge: "Self-Serve",
    description:
      "For indie developers, hackathons, and open communities testing verifiable moderation.",
    features: [
      "Up to 10,000 signed ModReceipts / month",
      "Google OAuth + Email/Password auth",
      "Public Truth Feed & /verify proof lookup",
      "SHA-256 Merkle log + Ed25519 checkpoints",
    ],
    cta: "Start Free",
    href: "/auth/sign-up",
    highlighted: false,
  },
  {
    name: "Growth",
    monthly: "$299",
    annual: "$239",
    cadence: "/ month",
    badge: "Most Popular",
    description:
      "For AI-native apps, UGC platforms, and marketplaces needing persistent compliance trails.",
    features: [
      "Up to 500,000 signed ModReceipts / month",
      "Persistent Supabase / PostgreSQL Merkle ledger",
      "Inclusion proof API + EU DSA JSON export",
      "Hive, Sightengine & OpenAI webhook patterns",
    ],
    cta: "Request Growth Pilot",
    href: "#pilot-form",
    highlighted: true,
  },
  {
    name: "Enterprise",
    monthly: "Custom",
    annual: "Custom",
    cadence: "from $2,500/mo",
    badge: "Compliance",
    description:
      "For regulated platforms requiring HSM/KMS keys, multi-tenant isolation, and witness cosigning.",
    features: [
      "Unlimited ModReceipts & dedicated Merkle tenants",
      "KMS-backed Ed25519 + NIST FIPS 204 ML-DSA-44",
      "Independent C2SP witness cosigning",
      "EU DSA Art. 17/24a audit packs & 99.95% SLA",
    ],
    cta: "Contact Sales",
    href: "#pilot-form",
    highlighted: false,
  },
];

export function PricingSalesClient() {
  const [annual, setAnnual] = useState(true);
  const [eventsPerMonth, setEventsPerMonth] = useState(150000);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [planTier, setPlanTier] = useState("Growth");
  const [monthlyVolume, setMonthlyVolume] = useState("100k - 500k");
  const [useCase, setUseCase] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSuccess, setLeadSuccess] = useState<string | null>(null);

  const estimatedEngineeringSaved = Math.round(
    180 + (eventsPerMonth / 100000) * 45
  );
  const estimatedAnnualSavings = Math.round(estimatedEngineeringSaved * 145);

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setLeadError(null);
    setLeadSuccess(null);

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          company,
          plan_tier: planTier,
          monthly_volume: monthlyVolume,
          use_case: useCase,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not submit pilot request");
      }
      setLeadSuccess(
        `${data.message} Reference ID: ${data.lead_id} (${data.persistence}).`
      );
      setName("");
      setEmail("");
      setCompany("");
      setUseCase("");
    } catch (err) {
      setLeadError(
        err instanceof Error ? err.message : "Failed to submit request"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 22,
        }}
      >
        <div className="auth-tabs" style={{ margin: 0, minWidth: 260 }}>
          <button
            type="button"
            className={`auth-tab ${!annual ? "active" : ""}`}
            style={{
              background: !annual ? undefined : "transparent",
              border: !annual ? undefined : "none",
              cursor: "pointer",
            }}
            onClick={() => setAnnual(false)}
          >
            Monthly
          </button>
          <button
            type="button"
            className={`auth-tab ${annual ? "active" : ""}`}
            style={{
              background: annual ? undefined : "transparent",
              border: annual ? undefined : "none",
              cursor: "pointer",
            }}
            onClick={() => setAnnual(true)}
          >
            Annual (Save 20%)
          </button>
        </div>

        <Link href="/integrations" className="btn btn-secondary">
          Explore API &amp; EU DSA Export →
        </Link>
      </div>

      <div className="grid-3">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className="card"
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              borderColor: plan.highlighted
                ? "rgba(99, 102, 241, 0.65)"
                : undefined,
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <strong style={{ fontSize: "1.15rem" }}>{plan.name}</strong>
                <span
                  className={`pill ${plan.highlighted ? "pill-accent" : ""}`}
                >
                  {plan.badge}
                </span>
              </div>

              <div style={{ margin: "12px 0 8px" }}>
                <span style={{ fontSize: "2.1rem", fontWeight: 800 }}>
                  {annual ? plan.annual : plan.monthly}
                </span>{" "}
                <span style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
                  {plan.cadence}
                </span>
              </div>

              <p
                style={{
                  color: "var(--text-muted)",
                  fontSize: "0.9rem",
                  margin: "0 0 16px",
                }}
              >
                {plan.description}
              </p>

              <ul className="phase-list" style={{ marginBottom: 20 }}>
                {plan.features.map((feat) => (
                  <li key={feat}>{feat}</li>
                ))}
              </ul>
            </div>

            {plan.href.startsWith("#") ? (
              <a
                href={plan.href}
                onClick={() => setPlanTier(plan.name)}
                className={`btn btn-full ${
                  plan.highlighted ? "btn-primary" : "btn-secondary"
                }`}
              >
                {plan.cta}
              </a>
            ) : (
              <Link href={plan.href} className="btn btn-secondary btn-full">
                {plan.cta}
              </Link>
            )}
          </div>
        ))}
      </div>

      <section className="section grid-2" style={{ alignItems: "start" }}>
        <div className="card">
          <span className="pill pill-accent">Sales ROI Estimator</span>
          <h2 style={{ margin: "12px 0 6px", fontSize: "1.35rem" }}>
            Build vs. Buy Compliance Calculator
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.92rem" }}>
            Estimate engineering hours and audit preparation cost saved by
            adopting VeriFeed instead of building custom Merkle &amp; post-quantum
            audit infrastructure in-house.
          </p>

          <div className="form-group" style={{ marginTop: 18 }}>
            <label htmlFor="roi-slider" className="form-label">
              Monthly Moderation &amp; AI Safety Events:{" "}
              <strong>{eventsPerMonth.toLocaleString()}</strong>
            </label>
            <input
              id="roi-slider"
              type="range"
              min={10000}
              max={1000000}
              step={10000}
              value={eventsPerMonth}
              onChange={(e) => setEventsPerMonth(Number(e.target.value))}
              style={{ width: "100%", accentColor: "#6366f1" }}
            />
          </div>

          <div className="receipt-box" style={{ marginTop: 14 }}>
            <div className="receipt-row">
              <span className="receipt-key">Recommended Plan</span>
              <span className="receipt-val">
                {eventsPerMonth <= 10000
                  ? "Starter ($0)"
                  : eventsPerMonth <= 500000
                  ? "Growth ($239/mo annual)"
                  : "Enterprise (Custom SLA)"}
              </span>
            </div>
            <div className="receipt-row">
              <span className="receipt-key">Engineering Hours Saved / Yr</span>
              <span className="receipt-val">~{estimatedEngineeringSaved} hrs</span>
            </div>
            <div className="receipt-row">
              <span className="receipt-key">Estimated Annual Cost Avoided</span>
              <span className="receipt-val">
                ${estimatedAnnualSavings.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        <div id="pilot-form" className="card">
          <span className="pill">Design Partner &amp; Enterprise Sales</span>
          <h2 style={{ margin: "12px 0 6px", fontSize: "1.35rem" }}>
            Request a Pilot or Enterprise Key
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.92rem" }}>
            Submit your team details to provision a dedicated Merkle log and EU
            DSA compliance workspace.
          </p>

          {leadError && <div className="alert-error">{leadError}</div>}
          {leadSuccess && <div className="alert-success">{leadSuccess}</div>}

          <form onSubmit={handleLeadSubmit}>
            <div className="grid-2">
              <div className="form-group">
                <label htmlFor="lead-name" className="form-label">
                  Full Name
                </label>
                <input
                  id="lead-name"
                  type="text"
                  className="form-input"
                  placeholder="Alex Rivera"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="lead-email" className="form-label">
                  Work Email
                </label>
                <input
                  id="lead-email"
                  type="email"
                  className="form-input"
                  placeholder="alex@platform.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label htmlFor="lead-company" className="form-label">
                  Company / Platform
                </label>
                <input
                  id="lead-company"
                  type="text"
                  className="form-input"
                  placeholder="Acme Social AI"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="lead-tier" className="form-label">
                  Target Plan
                </label>
                <select
                  id="lead-tier"
                  className="form-input"
                  value={planTier}
                  onChange={(e) => setPlanTier(e.target.value)}
                >
                  <option value="Growth">Growth</option>
                  <option value="Enterprise">Enterprise Compliance</option>
                  <option value="Starter">Starter Sandbox</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="lead-volume" className="form-label">
                Monthly Moderation Volume
              </label>
              <select
                id="lead-volume"
                className="form-input"
                value={monthlyVolume}
                onChange={(e) => setMonthlyVolume(e.target.value)}
              >
                <option value="Under 10k">Under 10,000 events/mo</option>
                <option value="10k - 100k">10,000 – 100,000 events/mo</option>
                <option value="100k - 500k">100,000 – 500,000 events/mo</option>
                <option value="500k+">500,000+ events/mo</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="lead-usecase" className="form-label">
                Compliance or Moderation Use Case
              </label>
              <textarea
                id="lead-usecase"
                rows={3}
                className="form-input"
                placeholder="e.g., EU DSA Statement of Reasons audit trail, AI deepfake moderation receipts..."
                value={useCase}
                onChange={(e) => setUseCase(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary btn-full"
            >
              {submitting ? "Submitting Request..." : "Request Pilot Access"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
