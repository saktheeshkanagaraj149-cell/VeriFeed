import Link from "next/link";
import { CodeTabs } from "@/components/marketing/code-tabs";

export const metadata = { title: "Developers · VeriFeed" };

const ENDPOINTS: { method: string; path: string; auth: string; text: string }[] = [
  { method: "POST", path: "/api/v1/entries", auth: "Key: append", text: "Record a decision. Returns the receipt and month-to-date usage (201)." },
  { method: "GET", path: "/api/v1/entries", auth: "Key: read", text: "Recent entries. Filters: action_type, actor_type, q, limit (max 200)." },
  { method: "GET", path: "/api/v1/entries/:entry_id", auth: "Key: read", text: "Fresh receipt for one entry, plus live checks." },
  { method: "GET", path: "/api/v1/usage", auth: "Key: read", text: "Plan, monthly quota, API calls and the last 30 days." },
  { method: "GET", path: "/api/v1/logs/:slug/checkpoint", auth: "Public", text: "Latest signed checkpoint of a log and the trusted keys." },
  { method: "GET", path: "/api/v1/logs/:slug/consistency?from=N", auth: "Public", text: "Proof that the log at size N is a prefix of the latest checkpoint." },
  { method: "POST", path: "/api/verify", auth: "Public", text: "Verify any receipt JSON. All five checks are returned." },
  { method: "GET", path: "/api/log/public-key", auth: "Public", text: "VeriFeed's Ed25519 public keys, to pin for offline verification." },
];

const FIELDS: { name: string; req: string; text: string }[] = [
  { name: "action_type", req: "Yes", text: "AIDecision, AgentAction, HumanOverride, AIModeration, AdminRemovePost, AdminMarkFalse, AdminIssueWarning, AdminIssueMute, AdminSuspend, PostCreated, PostCorrected, SourceVote" },
  { name: "actor_type", req: "Yes", text: "AI, Agent, Human or AdminPanel" },
  { name: "model_version", req: "No", text: "Exact model or ruleset version, up to 200 characters" },
  { name: "policy_reason", req: "No", text: "The rule or reason in plain words, up to 2,000 characters. Describe the rule, not the person" },
  { name: "subject_ref", req: "No", text: "HMAC-SHA256 of your internal id. Never personal data" },
  { name: "entry_id", req: "No", text: "Your own id for safe retries: a duplicate returns 409" },
];

const ERRORS: [string, string][] = [
  ["400", "Invalid field: the message names it"],
  ["401", "Missing, unknown or revoked API key"],
  ["402", "Monthly allowance used up (Starter plan)"],
  ["403", "The key lacks the scope (a read-only key tried to write)"],
  ["404", "Entry or log not found for this key"],
  ["409", "entry_id already recorded: treat as success"],
  ["429", "Rate limited: wait Retry-After seconds (the SDK retries for you)"],
];

const NAV = [
  ["quickstart", "Quickstart"],
  ["record", "Record decisions"],
  ["fields", "Fields"],
  ["api", "API reference"],
  ["verify", "Verification"],
  ["limits", "Limits and errors"],
] as const;

export default function DevelopersPage() {
  return (
    <main className="mk-page">
      <section className="mk-doc-hero">
        <div className="mk-container">
          <span className="mk-kicker" style={{ color: "var(--sage)" }}>Developers</span>
          <h1>Record a decision, get a receipt anyone can verify</h1>
          <p>One REST call or one SDK method. Receipts follow RFC 9162 and Ed25519, so auditors can verify them with their own tools.</p>
          <div className="mk-hero-actions" style={{ marginTop: 24 }}>
            <Link href="/dashboard" className="btn mk-btn-light">Get an API key</Link>
            <Link href="/verify" className="btn mk-btn-outline-light">Open the verifier</Link>
          </div>
        </div>
      </section>

      <div className="mk-section">
        <div className="mk-container mk-doc-grid">
          <nav className="mk-doc-nav" aria-label="On this page">
            {NAV.map(([id, label]) => (
              <a key={id} href={`#${id}`}>{label}</a>
            ))}
          </nav>

          <div className="mk-doc-body">
            <section id="quickstart">
              <h2>Quickstart</h2>
              <ol style={{ paddingLeft: 20, color: "var(--muted)" }}>
                <li>Create an account and open the <Link href="/dashboard" className="text-link">dashboard</Link>.</li>
                <li>Create a log for your product, then create an API key. It starts with <code>vf_live_</code> and is shown once.</li>
                <li>Record a decision with the call below and store the returned receipt next to the decision.</li>
                <li>Paste the receipt into the <Link href="/verify" className="text-link">verifier</Link>: all five checks pass. Change one word and the commitment check fails.</li>
              </ol>
            </section>

            <section id="record">
              <h2>Record decisions</h2>
              <p>Call VeriFeed once, at the moment a decision becomes final. The response contains a <code>receipt</code> and your <code>usage</code> for the month.</p>
              <CodeTabs />
            </section>

            <section id="fields">
              <h2>Fields</h2>
              <table className="mk-table">
                <thead><tr><th>Field</th><th>Required</th><th>What to send</th></tr></thead>
                <tbody>
                  {FIELDS.map((f) => (
                    <tr key={f.name}><td><code>{f.name}</code></td><td>{f.req}</td><td>{f.text}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section id="api">
              <h2>API reference</h2>
              <p>API-key requests send <code>Authorization: Bearer vf_live_…</code>. Every response carries <code>X-RateLimit-*</code> headers.</p>
              <table className="mk-table">
                <thead><tr><th>Endpoint</th><th>Auth</th><th>Purpose</th></tr></thead>
                <tbody>
                  {ENDPOINTS.map((e) => (
                    <tr key={e.path + e.method}>
                      <td><span className="mk-method">{e.method}</span><code>{e.path}</code></td>
                      <td style={{ whiteSpace: "nowrap" }}>{e.auth}</td>
                      <td>{e.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section id="verify">
              <h2>Verification</h2>
              <p>Every receipt passes five checks. The first three run offline with the SDK&apos;s <code>verifyOffline()</code>; the last two need the live log.</p>
              <table className="mk-table">
                <thead><tr><th>Check</th><th>What it proves</th></tr></thead>
                <tbody>
                  <tr><td>Commitment</td><td>The decision&apos;s fields are exactly as recorded</td></tr>
                  <tr><td>Merkle inclusion</td><td>The decision is part of the signed log at that point</td></tr>
                  <tr><td>Checkpoint signature</td><td>VeriFeed&apos;s pinned key signed that log state; any other key fails</td></tr>
                  <tr><td>Present in live log</td><td>The entry is still in the log today</td></tr>
                  <tr><td>Consistency</td><td>The log only grew since the receipt was issued</td></tr>
                </tbody>
              </table>
              <p style={{ marginTop: 16 }}>Auditors should pin the key from <a className="text-link" href="/api/log/public-key">/api/log/public-key</a> once and save the log&apos;s checkpoint daily; their saved copies act as an independent witness.</p>
            </section>

            <section id="limits">
              <h2>Limits and errors</h2>
              <p>Starter: 10,000 decisions a month and 120 requests a minute per key. Growth: 500,000 included with metered overage and 1,200 requests a minute. Public endpoints allow 60 requests a minute per IP.</p>
              <table className="mk-table">
                <thead><tr><th>Status</th><th>Meaning</th></tr></thead>
                <tbody>
                  {ERRORS.map(([code, text]) => (
                    <tr key={code}><td><code>{code}</code></td><td>{text}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
