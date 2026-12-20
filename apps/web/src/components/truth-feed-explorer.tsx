"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { GoogleSignInButton } from "@/components/google-signin-button";
import { TruthFeedForm } from "@/components/truth-feed-form";

interface LogRecord {
  entry: {
    entry_id: string;
    timestamp: string;
    action_type: string;
    content_commitment: string;
    policy_reason?: string | null;
    actor_type: string;
    model_version?: string | null;
    prev_hash: string;
  };
  merkle_index: number;
  tree_size: number;
  merkle_root: string;
  user_email: string | null;
}

interface LogApiPayload {
  success: boolean;
  persistence: string;
  tree_size: number;
  merkle_root: string;
  public_key: string;
  total_matching: number;
  records: LogRecord[];
}

export function TruthFeedExplorer() {
  const [data, setData] = useState<LogApiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState("");
  const [actorFilter, setActorFilter] = useState("");
  const [query, setQuery] = useState("");

  const fetchLog = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const params = new URLSearchParams();
      if (actionFilter) params.set("action_type", actionFilter);
      if (actorFilter) params.set("actor_type", actorFilter);
      if (query.trim()) params.set("q", query.trim());
      params.set("limit", "40");

      const res = await fetch(`/api/log?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error("Could not load the transparency log right now.");
      }
      const json: LogApiPayload = await res.json();
      setData(json);
    } catch (err) {
      setFetchError(
        err instanceof Error
          ? err.message
          : "Could not load the transparency log right now."
      );
    } finally {
      setLoading(false);
    }
  }, [actionFilter, actorFilter, query]);

  useEffect(() => {
    void fetchLog();
  }, [fetchLog]);

  const hasFilters = Boolean(actionFilter || actorFilter || query.trim());

  const clearFilters = () => {
    setActionFilter("");
    setActorFilter("");
    setQuery("");
  };

  return (
    <div>
      <section className="stat-strip" aria-label="Ledger summary">
        <div className="stat-cell">
          <div className="stat-label">Recorded entries</div>
          <div className="stat-value">{data ? data.tree_size : "—"}</div>
          <div className="stat-meta">
            {data
              ? data.persistence === "postgres"
                ? "Supabase PostgreSQL"
                : "In-memory ledger"
              : "Connecting..."}
          </div>
        </div>

        <div className="stat-cell">
          <div className="stat-label">Active Merkle root (SHA-256)</div>
          <div className="stat-mono">
            {data?.merkle_root
              ? `${data.merkle_root.slice(0, 18)}...${data.merkle_root.slice(-10)}`
              : "Loading..."}
          </div>
        </div>

        <div className="stat-cell">
          <div className="stat-label">Checkpoint signer (Ed25519)</div>
          <div className="stat-mono" style={{ color: "var(--text)" }}>
            {data?.public_key ? `${data.public_key.slice(0, 22)}...` : "Loading..."}
          </div>
        </div>
      </section>

      <div className="grid-2" style={{ alignItems: "start", marginBottom: 32 }}>
        <section className="surface">
          <h2 style={{ fontSize: "1.25rem", marginBottom: 8 }}>
            Record a moderation receipt
          </h2>
          <p
            style={{
              margin: "0 0 16px",
              color: "var(--muted)",
              fontSize: "0.875rem",
            }}
          >
            Sign in first, then choose a template or write your own statement of
            reasons. Each entry is hashed with SHA-256 and checkpoint-signed.
          </p>
          <TruthFeedForm onSubmit={() => void fetchLog()} />
        </section>

        <aside className="surface-subtle">
          <h2 style={{ fontSize: "1.125rem", marginBottom: 8 }}>
            Your signing session
          </h2>
          <p
            style={{
              margin: "0 0 16px",
              color: "var(--muted)",
              fontSize: "0.875rem",
            }}
          >
            Authenticate with Google or email to append entries. Reading and
            verifying receipts is always public.
          </p>

          <GoogleSignInButton callbackURL="/log" />

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 12,
              marginTop: 16,
            }}
          >
            <Link href="/auth/sign-in" className="btn btn-secondary">
              Email sign in
            </Link>
            <Link href="/api/log" className="text-link">
              Inspect raw JSON →
            </Link>
          </div>
        </aside>
      </div>

      <section>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <h2 style={{ fontSize: "1.25rem", marginBottom: 4 }}>
              Recent transparency activity
            </h2>
            <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.875rem" }}>
              Filter by action, actor, or keyword and open any receipt to verify
              its Merkle inclusion path.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void fetchLog()}
            disabled={loading}
            className="btn btn-secondary"
          >
            {loading ? "Refreshing..." : "Refresh feed"}
          </button>
        </div>

        <div className="filter-bar">
          <input
            type="search"
            aria-label="Search transparency log"
            className="form-input"
            placeholder="Search by entry ID, policy reason, model, or email..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="Filter by action type"
            className="form-input"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          >
            <option value="">All action types</option>
            <option value="AIModeration">AIModeration</option>
            <option value="PostCreated">PostCreated</option>
            <option value="AdminRemovePost">AdminRemovePost</option>
            <option value="AdminMarkFalse">AdminMarkFalse</option>
            <option value="AdminIssueWarning">AdminIssueWarning</option>
            <option value="AdminIssueMute">AdminIssueMute</option>
            <option value="AdminSuspend">AdminSuspend</option>
            <option value="PostCorrected">PostCorrected</option>
            <option value="SourceVote">SourceVote</option>
          </select>
          <select
            aria-label="Filter by actor type"
            className="form-input"
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
          >
            <option value="">All actors</option>
            <option value="AI">AI</option>
            <option value="AdminPanel">AdminPanel</option>
          </select>
        </div>

        {fetchError && (
          <div className="alert-error" role="alert">
            {fetchError}{" "}
            <button
              type="button"
              onClick={() => void fetchLog()}
              className="text-link"
              style={{ background: "none", border: "none", padding: 0, cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        )}

        {loading && !data ? (
          <div className="ledger-box">Loading transparency log...</div>
        ) : !data || data.records.length === 0 ? (
          <div className="surface" style={{ textAlign: "left" }}>
            <strong style={{ display: "block", marginBottom: 4 }}>
              {hasFilters
                ? "No entries match that filter."
                : "No receipts recorded yet."}
            </strong>
            <p style={{ margin: "0 0 12px", color: "var(--muted)", fontSize: "0.875rem" }}>
              {hasFilters
                ? "Try clearing your search or switching action filters."
                : "Sign in above and record the first moderation receipt to initialize leaf #0."}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="btn btn-secondary"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="feed-list">
            {data.records.map((rec) => (
              <article key={rec.entry.entry_id} className="feed-item">
                <div className="feed-item-body">
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    <span className="pill pill-brand">
                      #{rec.merkle_index} · {rec.entry.action_type}
                    </span>
                    <span className="pill">{rec.entry.actor_type}</span>
                    {rec.entry.model_version && (
                      <span className="pill">{rec.entry.model_version}</span>
                    )}
                  </div>

                  <p style={{ margin: "0 0 6px", fontWeight: 500 }}>
                    {rec.entry.policy_reason || "No policy reason provided."}
                  </p>

                  <div className="feed-meta">
                    {rec.entry.entry_id} ·{" "}
                    {new Date(rec.entry.timestamp).toLocaleString()}
                    {rec.user_email ? ` · ${rec.user_email}` : ""}
                  </div>

                  <div className="feed-hash">
                    Commitment: {rec.entry.content_commitment}
                  </div>
                </div>

                <div>
                  <Link
                    href={`/verify?entry_id=${encodeURIComponent(rec.entry.entry_id)}`}
                    className="btn btn-secondary"
                  >
                    Verify proof →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
