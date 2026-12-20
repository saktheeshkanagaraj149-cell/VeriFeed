"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

interface ApiKeyInfo {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

interface LogInfo {
  slug: string;
  name: string;
  origin: string;
  keys: ApiKeyInfo[];
  plan: { id: string; label: string; requests_per_minute: number };
  quota: { period: string; used: number; included: number | null; remaining: number | null; overage: number };
  api_calls_this_month: number;
  daily: { day: string; entries: number; api_calls: number }[];
}

const fmt = (n: number) => n.toLocaleString("en-US");

function UsagePanel({ log }: { log: LogInfo }) {
  const { quota, plan } = log;
  const pct = quota.included ? Math.min(100, (quota.used / quota.included) * 100) : 0;
  const barColor = pct >= 100 ? "var(--error)" : pct >= 80 ? "var(--accent)" : "var(--brand)";

  // Last 30 UTC days, zero-filled.
  const byDay = new Map(log.daily.map((d) => [d.day, d.entries]));
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.now() - (29 - i) * 86_400_000).toISOString().slice(0, 10);
    return { day: d, entries: byDay.get(d) ?? 0 };
  });
  const max = Math.max(1, ...days.map((d) => d.entries));

  return (
    <div className="ledger-box" style={{ marginTop: 16 }}>
      <div className="ledger-row">
        <span className="ledger-key">Plan</span>
        <span className="ledger-val">
          {plan.label} · {fmt(plan.requests_per_minute)} requests/min per key
        </span>
      </div>
      <div className="ledger-row" style={{ display: "block" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
          <span className="ledger-key">Decisions recorded ({quota.period})</span>
          <span className="ledger-val">
            {fmt(quota.used)}
            {quota.included !== null ? ` of ${fmt(quota.included)}` : " (unlimited)"}
            {quota.overage > 0 ? ` · ${fmt(quota.overage)} overage` : ""}
          </span>
        </div>
        {quota.included !== null && (
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
            aria-label="Monthly allowance used"
            style={{ height: 8, borderRadius: 4, background: "var(--surface-subtle)", overflow: "hidden" }}
          >
            <div style={{ width: `${pct}%`, height: "100%", background: barColor }} />
          </div>
        )}
        {pct >= 80 && quota.included !== null && (
          <div className="feed-meta" style={{ marginTop: 6 }}>
            {pct >= 100 ? "Monthly allowance used up: new decisions are refused until next month or an upgrade." : "Over 80% of this month’s allowance used."}
          </div>
        )}
      </div>
      <div className="ledger-row">
        <span className="ledger-key">API calls this month</span>
        <span className="ledger-val">{fmt(log.api_calls_this_month)}</span>
      </div>
      <div className="ledger-row" style={{ display: "block" }}>
        <span className="ledger-key">Decisions per day, last 30 days</span>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 48, marginTop: 8 }}>
          {days.map((d) => (
            <div
              key={d.day}
              title={`${d.day}: ${fmt(d.entries)}`}
              style={{
                flex: 1,
                height: `${Math.max(d.entries ? 6 : 2, (d.entries / max) * 100)}%`,
                background: d.entries ? "var(--brand)" : "var(--border)",
                borderRadius: 2,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

async function api<T>(path: string, init?: RequestInit): Promise<{ status: number; data: T & { error?: string } }> {
  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  return { status: res.status, data: await res.json() };
}

export function DashboardClient() {
  const [logs, setLogs] = useState<LogInfo[] | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newLogName, setNewLogName] = useState("");
  const [newKey, setNewKey] = useState<{ slug: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("http://localhost:3000");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const load = useCallback(async () => {
    const { status, data } = await api<{ logs: LogInfo[] }>("/api/tenants");
    if (status === 401) {
      setSignedOut(true);
      return;
    }
    if (status !== 200) {
      setError(data.error || "Could not load your logs.");
      return;
    }
    setLogs(data.logs);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const createLog = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const { status, data } = await api("/api/tenants", { method: "POST", body: JSON.stringify({ name: newLogName }) });
      if (status !== 201) throw new Error(data.error || "Could not create the log.");
      setNewLogName("");
      await load();
    });
  };

  const createKey = (slug: string) =>
    run(async () => {
      const name = window.prompt("Name this key (e.g. 'production backend')", "production backend");
      if (name === null) return;
      const { status, data } = await api<{ key: string }>(`/api/tenants/${slug}/keys`, {
        method: "POST",
        body: JSON.stringify({ name, scopes: ["append", "read"] }),
      });
      if (status !== 201) throw new Error(data.error || "Could not create the key.");
      setNewKey({ slug, key: data.key });
      await load();
    });

  const revokeKey = (slug: string, keyId: string) =>
    run(async () => {
      const { status, data } = await api(`/api/tenants/${slug}/keys/${keyId}`, { method: "DELETE" });
      if (status !== 200) throw new Error(data.error || "Could not revoke the key.");
      await load();
    });

  if (signedOut) {
    return (
      <section className="surface">
        <p>Sign in to create logs and API keys.</p>
        <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
          <Link href="/auth/sign-in" className="btn btn-primary">Sign in</Link>
          <Link href="/auth/sign-up" className="btn btn-secondary">Create account</Link>
        </div>
      </section>
    );
  }

  return (
    <div style={{ display: "grid", gap: 24 }}>
      {error && <div className="alert-error" role="alert">{error}</div>}

      {newKey && (
        <div className="alert-success" role="status">
          <strong>New API key for {newKey.slug}. Copy it now: it will not be shown again.</strong>
          <div style={{ fontFamily: "var(--font-mono)", overflowWrap: "anywhere", margin: "8px 0" }}>{newKey.key}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => void navigator.clipboard.writeText(newKey.key)}>
              Copy
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setNewKey(null)}>
              I saved it
            </button>
          </div>
        </div>
      )}

      <section className="surface">
        <h2 style={{ marginTop: 0 }}>New log</h2>
        <form onSubmit={createLog} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
          <div className="form-group" style={{ flex: "1 1 260px", marginBottom: 0 }}>
            <label className="form-label" htmlFor="log-name">Product or team name</label>
            <input
              id="log-name"
              className="form-input"
              value={newLogName}
              onChange={(e) => setNewLogName(e.target.value)}
              placeholder="e.g. Acme Lending"
              maxLength={80}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy}>Create log</button>
        </form>
      </section>

      {logs === null ? (
        <p>Loading...</p>
      ) : logs.length === 0 ? (
        <p>No logs yet. Create one above.</p>
      ) : (
        logs.map((log) => (
          <section key={log.slug} className="surface">
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
              <div>
                <h2 style={{ margin: 0 }}>{log.name}</h2>
                <div className="feed-meta">slug: {log.slug} · origin: {log.origin}</div>
              </div>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void createKey(log.slug)}>
                New API key
              </button>
            </div>

            <UsagePanel log={log} />

            <div className="ledger-box" style={{ marginTop: 16 }}>
              {log.keys.length === 0 && <div className="ledger-row">No API keys yet.</div>}
              {log.keys.map((k) => (
                <div key={k.id} className="ledger-row" style={{ alignItems: "center" }}>
                  <span className="ledger-key">
                    {k.name} <span className="feed-meta">({k.scopes.join(", ")})</span>
                  </span>
                  <span className="ledger-val" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                    <code>{k.prefix}…</code>
                    <span className="feed-meta">
                      {k.revoked_at
                        ? "revoked"
                        : k.last_used_at
                          ? `last used ${new Date(k.last_used_at).toLocaleString()}`
                          : "never used"}
                    </span>
                    {!k.revoked_at && (
                      <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void revokeKey(log.slug, k.id)}>
                        Revoke
                      </button>
                    )}
                  </span>
                </div>
              ))}
            </div>

            <details style={{ marginTop: 16 }}>
              <summary>Record a decision from your code</summary>
              <pre className="feed-hash" style={{ whiteSpace: "pre-wrap" }}>{`curl -X POST ${origin}/api/v1/entries \\
  -H "Authorization: Bearer $VERIFEED_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"action_type":"AIDecision","actor_type":"AI","model_version":"credit-v3","policy_reason":"DTI above 45%"}'`}</pre>
            </details>
          </section>
        ))
      )}
    </div>
  );
}
