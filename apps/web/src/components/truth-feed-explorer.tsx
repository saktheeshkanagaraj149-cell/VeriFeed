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
  const [actionFilter, setActionFilter] = useState("");
  const [actorFilter, setActorFilter] = useState("");
  const [query, setQuery] = useState("");

  const fetchLog = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (actionFilter) params.set("action_type", actionFilter);
      if (actorFilter) params.set("actor_type", actorFilter);
      if (query.trim()) params.set("q", query.trim());
      params.set("limit", "40");

      const res = await fetch(`/api/log?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json: LogApiPayload = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [actionFilter, actorFilter, query]);

  useEffect(() => {
    void fetchLog();
  }, [fetchLog]);

  return (
    <div>
      <div className="grid-3" style={{ marginBottom: 22 }}>
        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Merkle Tree Size
          </div>
          <div style={{ fontSize: "1.65rem", fontWeight: 700, marginTop: 4 }}>
            {data ? data.tree_size : "—"}
          </div>
          <div style={{ fontSize: "0.78rem", color: "#6ee7b7", marginTop: 4 }}>
            Storage: {data?.persistence === "postgres" ? "Supabase PostgreSQL" : data?.persistence || "loading..."}
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Active Merkle Root (SHA-256)
          </div>
          <div
            style={{
              fontFamily: "monospace",
              fontSize: "0.84rem",
              color: "#a5b4fc",
              marginTop: 8,
              wordBreak: "break-all",
            }}
          >
            {data?.merkle_root
              ? `${data.merkle_root.slice(0, 22)}...${data.merkle_root.slice(-10)}`
              : "Loading..."}
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Checkpoint Signer (Ed25519 PubKey)
          </div>
          <div
            style={{
              fontFamily: "monospace",
              fontSize: "0.84rem",
              color: "#cbd5e1",
              marginTop: 8,
              wordBreak: "break-all",
            }}
          >
            {data?.public_key
              ? `${data.public_key.slice(0, 24)}...`
              : "Loading..."}
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: "start", marginBottom: 28 }}>
        <section className="card">
          <h2 style={{ margin: "0 0 8px", fontSize: "1.18rem" }}>
            Submit ModReceipt Entry
          </h2>
          <p
            style={{
              margin: "0 0 18px",
              color: "var(--text-muted)",
              fontSize: "0.9rem",
            }}
          >
            Requires an active Google or email session. Every entry is hashed
            with SHA-256 and signed at the checkpoint with Ed25519.
          </p>
          <TruthFeedForm onSubmit={() => void fetchLog()} />
        </section>

        <aside className="card">
          <h2 style={{ margin: "0 0 8px", fontSize: "1.18rem" }}>
            Session &amp; Compliance Tools
          </h2>
          <p
            style={{
              margin: "0 0 16px",
              color: "var(--text-muted)",
              fontSize: "0.9rem",
            }}
          >
            Authenticate to append entries, verify any historical ModReceipt, or
            download an EU DSA Statement-of-Reasons bundle.
          </p>
          <GoogleSignInButton callbackURL="/log" />
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              marginTop: 14,
            }}
          >
            <Link href="/auth/sign-in" className="btn btn-secondary">
              Email Sign In
            </Link>
            <Link href="/auth/sign-up" className="btn btn-secondary">
              Create Account
            </Link>
            <Link href="/verify" className="btn btn-secondary">
              Public Verifier
            </Link>
            <a href="/api/export/dsa" className="btn btn-primary">
              Export EU DSA JSON
            </a>
          </div>
        </aside>
      </div>

      <section className="card">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: "1.2rem" }}>
              Live Transparency Feed Explorer
            </h2>
            <p
              style={{
                margin: "4px 0 0",
                color: "var(--text-muted)",
                fontSize: "0.88rem",
              }}
            >
              Inspect recorded moderation decisions and verify Merkle inclusion
              proofs for any entry.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchLog()}
            className="btn btn-secondary"
          >
            {loading ? "Refreshing..." : "Refresh Feed"}
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1fr 1fr",
            gap: 10,
            marginBottom: 18,
          }}
        >
          <input
            type="search"
            className="form-input"
            placeholder="Search by entry ID, policy reason, model, email..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="form-input"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          >
            <option value="">All Action Types</option>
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
            className="form-input"
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
          >
            <option value="">All Actors</option>
            <option value="AI">AI</option>
            <option value="AdminPanel">AdminPanel</option>
          </select>
        </div>

        {loading && !data ? (
          <p style={{ color: "var(--text-muted)" }}>Loading transparency log...</p>
        ) : !data || data.records.length === 0 ? (
          <div className="receipt-box" style={{ textAlign: "center", padding: 28 }}>
            No entries recorded yet matching your filter. Sign in above and
            submit the first ModReceipt entry!
          </div>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {data.records.map((rec) => (
              <div
                key={rec.entry.entry_id}
                className="receipt-box"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                <div style={{ flex: "1 1 420px" }}>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    <span className="pill pill-accent">
                      #{rec.merkle_index} · {rec.entry.action_type}
                    </span>
                    <span className="pill">{rec.entry.actor_type}</span>
                    {rec.entry.model_version && (
                      <span className="pill">{rec.entry.model_version}</span>
                    )}
                  </div>
                  <div style={{ color: "#f8fafc", marginBottom: 4 }}>
                    {rec.entry.policy_reason || "No policy reason provided"}
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    ID: {rec.entry.entry_id} ·{" "}
                    {new Date(rec.entry.timestamp).toLocaleString()}
                    {rec.user_email ? ` · by ${rec.user_email}` : ""}
                  </div>
                  <div
                    style={{
                      fontSize: "0.75rem",
                      color: "#a5b4fc",
                      marginTop: 4,
                    }}
                  >
                    Commitment: {rec.entry.content_commitment}
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <Link
                    href={`/verify?entry_id=${encodeURIComponent(rec.entry.entry_id)}`}
                    className="btn btn-primary"
                    style={{ padding: "8px 14px", fontSize: "0.82rem" }}
                  >
                    Verify Proof →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
