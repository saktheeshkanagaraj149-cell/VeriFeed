"use client";

import Link from "next/link";
import { useState } from "react";

const PLANS = [
  {
    name: "Starter",
    monthly: "$0",
    annual: "$0",
    cadence: "forever",
    badge: "Self-serve",
    description:
      "For indie developers, hackathons, and open communities testing verifiable moderation.",
    features: [
      "Up to 10,000 signed ModReceipts / month",
      "Google OAuth + email authentication",
      "Public Truth Feed & /verify proof lookup",
      "SHA-256 Merkle log + Ed25519 checkpoints",
    ],
    cta: "Start free",
    href: "/auth/sign-up",
    highlighted: false,
  },
  {
    name: "Growth",
    monthly: "$299",
    annual: "$239",
    cadence: "/ month",
    badge: "Recommended",
    description:
      "For AI-native apps, UGC platforms, and marketplaces needing persistent compliance trails.",
    features: [
      "Up to 500,000 signed ModReceipts / month",
      "Persistent PostgreSQL Merkle ledger",
      "Inclusion proof API + EU DSA JSON export",
      "Hive, Sightengine & OpenAI webhook patterns",
    ],
    cta: "Request growth pilot",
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
      "For regulated platforms requiring KMS keys, multi-tenant isolation, and witness cosigning.",
    features: [
      "Unlimited ModReceipts & dedicated Merkle tenants",
      "KMS-backed Ed25519 signing keys (post-quantum on roadmap)",
      "Independent C2SP witness cosigning",
      "Statement-of-reasons audit exports & 99.95% SLA",
    ],
    cta: "Contact sales",
    href: "#pilot-form",
    highlighted: false,
  },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    setLeadError(null);
    setLeadSuccess(null);

    if (!name.trim() || !company.trim()) {
      setLeadError("Please include your name and company so we can route your pilot.");
      return;
    }

    if (!EMAIL_REGEX.test(email.trim())) {
      setLeadError("That work email doesn't look right. Mind checking it?");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          company: company.trim(),
          plan_tier: planTier,
          monthly_volume: monthlyVolume,
          use_case: useCase.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not submit pilot request.");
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
        err instanceof Error
          ? err.message
          : "Could not submit your pilot request. Please try again."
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
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div
          className="segmented"
          style={{ margin: 0, minWidth: 260 }}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!annual}
            className={`segmented-item ${!annual ? "active" : ""}`}
            onClick={() => setAnnual(false)}
          >
            Monthly
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={annual}
            className={`segmented-item ${annual ? "active" : ""}`}
            onClick={() => setAnnual(true)}
          >
            Annual (save 20%)
          </button>
        </div>

        <Link href="/integrations" className="text-link">
          Explore API &amp; EU DSA export →
        </Link>
      </div>

      <div className="grid-3">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className={plan.highlighted ? "surface-featured" : "surface"}
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 12,
                }}
              >
                <strong style={{ fontSize: "1.125rem" }}>{plan.name}</strong>
                <span
                  className={`pill ${plan.highlighted ? "pill-brand" : ""}`}
                >
                  {plan.badge}
                </span>
              </div>

              <div style={{ margin: "12px 0 8px" }}>
                <span
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: "2rem",
                    fontWeight: 700,
                  }}
                >
                  {annual ? plan.annual : plan.monthly}
                </span>{" "}
                <span style={{ color: "var(--muted)", fontSize: "0.875rem" }}>
                  {plan.cadence}
                </span>
              </div>

              <p
                style={{
                  color: "var(--muted)",
                  fontSize: "0.875rem",
                  margin: "0 0 16px",
                }}
              >
                {plan.description}
              </p>

              <ul className="clean-list" style={{ marginBottom: 24 }}>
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
        <div className="surface-subtle">
          <span className="pill pill-brand">ROI estimator</span>
          <h2 style={{ fontSize: "1.35rem", margin: "12px 0 8px" }}>
            Build vs. buy compliance calculator
          </h2>
          <p style={{ color: "var(--muted)", fontSize: "0.875rem", margin: 0 }}>
            Estimate engineering hours and audit preparation cost avoided by
            adopting VeriFeed instead of building custom Merkle and checkpoint
            infrastructure in-house.
          </p>

          <div className="form-group" style={{ marginTop: 24 }}>
            <label htmlFor="roi-slider" className="form-label">
              Monthly moderation &amp; AI safety events:{" "}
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
              style={{
                width: "100%",
                minHeight: 44,
                accentColor: "var(--brand)",
              }}
            />
          </div>

          <div className="ledger-box" style={{ marginTop: 16 }}>
            <div className="ledger-row">
              <span className="ledger-key">Recommended plan</span>
              <span className="ledger-val">
                {eventsPerMonth <= 10000
                  ? "Starter ($0)"
                  : eventsPerMonth <= 500000
                  ? "Growth ($239/mo annual)"
                  : "Enterprise (Custom SLA)"}
              </span>
            </div>
            <div className="ledger-row">
              <span className="ledger-key">Engineering hours saved / yr</span>
              <span className="ledger-val">~{estimatedEngineeringSaved} hrs</span>
            </div>
            <div className="ledger-row">
              <span className="ledger-key">Estimated annual savings</span>
              <span className="ledger-val">
                ${estimatedAnnualSavings.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        <div id="pilot-form" className="surface">
          <span className="pill">Enterprise &amp; design partner pilots</span>
          <h2 style={{ fontSize: "1.35rem", margin: "12px 0 8px" }}>
            Request a pilot workspace
          </h2>
          <p style={{ color: "var(--muted)", fontSize: "0.875rem", margin: "0 0 16px" }}>
            Share your team details and expected moderation volume to set up a
            dedicated Merkle log.
          </p>

          {leadError && (
            <div className="alert-error" role="alert">
              {leadError}
            </div>
          )}
          {leadSuccess && (
            <div className="alert-success" role="status">
              {leadSuccess}
            </div>
          )}

          <form onSubmit={handleLeadSubmit} noValidate>
            <div className="grid-2">
              <div className="form-group">
                <label htmlFor="lead-name" className="form-label">
                  Full name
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
                  Work email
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
                  Company or platform
                </label>
                <input
                  id="lead-company"
                  type="text"
                  className="form-input"
                  placeholder="Northstar Forum"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="lead-tier" className="form-label">
                  Target plan
                </label>
                <select
                  id="lead-tier"
                  className="form-input"
                  value={planTier}
                  onChange={(e) => setPlanTier(e.target.value)}
                >
                  <option value="Growth">Growth</option>
                  <option value="Enterprise">Enterprise compliance</option>
                  <option value="Starter">Starter sandbox</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="lead-volume" className="form-label">
                Monthly moderation volume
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
                Compliance or moderation use case{" "}
                <span className="form-hint">(optional)</span>
              </label>
              <textarea
                id="lead-usecase"
                rows={3}
                className="form-input"
                placeholder="e.g., EU DSA Statement of Reasons audit trail or AI deepfake receipts..."
                value={useCase}
                onChange={(e) => setUseCase(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary btn-full"
            >
              {submitting ? "Submitting request..." : "Request pilot access"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
