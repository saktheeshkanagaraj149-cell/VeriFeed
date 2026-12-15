"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

interface VerifyResponse {
  success: boolean;
  verified?: boolean;
  persistence?: string;
  checks?: {
    commitment_valid: boolean;
    inclusion_valid?: boolean;
    checkpoint_sig_valid: boolean;
    found_in_live_log?: boolean;
    live_inclusion_valid?: boolean;
  };
  entry?: {
    entry_id: string;
    timestamp: string;
    action_type: string;
    actor_type: string;
    policy_reason?: string | null;
    model_version?: string | null;
    content_commitment: string;
    prev_hash: string;
  };
  user_email?: string | null;
  merkle_index?: number;
  entry_tree_size?: number;
  entry_merkle_root?: string;
  current_tree_size?: number;
  current_merkle_root?: string;
  inclusion_proof?: string[];
  checkpoint_sig?: {
    ed25519_public_key: string;
    ed25519_sig: string;
    mldsa44_sig: string;
  };
  error?: string;
}

export function VerifyReceiptClient() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("entry_id") || "";

  const [mode, setMode] = useState<"id" | "json">("id");
  const [entryId, setEntryId] = useState(initialId);
  const [rawJson, setRawJson] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyResponse | null>(null);

  const verifyById = useCallback(async (id: string) => {
    if (!id.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(
        `/api/log/proof/${encodeURIComponent(id.trim())}`,
        { cache: "no-store" }
      );
      const data: VerifyResponse = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Entry not found");
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialId) {
      void verifyById(initialId);
    }
  }, [initialId, verifyById]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "id") {
      await verifyById(entryId);
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const parsed = JSON.parse(rawJson);
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const data: VerifyResponse = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Verification failed");
      }
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Invalid ModReceipt JSON payload"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid-2" style={{ alignItems: "start" }}>
      <section className="card">
        <div className="auth-tabs" style={{ marginTop: 0 }}>
          <button
            type="button"
            className={`auth-tab ${mode === "id" ? "active" : ""}`}
            style={{ background: mode === "id" ? undefined : "transparent", border: mode === "id" ? undefined : "none", cursor: "pointer" }}
            onClick={() => setMode("id")}
          >
            Verify by Entry ID
          </button>
          <button
            type="button"
            className={`auth-tab ${mode === "json" ? "active" : ""}`}
            style={{ background: mode === "json" ? undefined : "transparent", border: mode === "json" ? undefined : "none", cursor: "pointer" }}
            onClick={() => setMode("json")}
          >
            Verify Receipt JSON
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === "id" ? (
            <div className="form-group">
              <label htmlFor="verify-entry-id" className="form-label">
                ModReceipt Entry ID (UUID)
              </label>
              <input
                id="verify-entry-id"
                type="text"
                className="form-input"
                placeholder="Paste entry_id from /log..."
                value={entryId}
                onChange={(e) => setEntryId(e.target.value)}
                required
              />
            </div>
          ) : (
            <div className="form-group">
              <label htmlFor="verify-json" className="form-label">
                ModReceipt JSON Bundle
              </label>
              <textarea
                id="verify-json"
                rows={8}
                className="form-input"
                placeholder='{"entry": {...}, "merkle_root": "...", "checkpoint_sig": {...}}'
                value={rawJson}
                onChange={(e) => setRawJson(e.target.value)}
                style={{ fontFamily: "monospace", fontSize: "0.8rem" }}
                required
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-full"
          >
            {loading ? "Verifying Cryptographic Proofs..." : "Verify ModReceipt"}
          </button>
        </form>

        <div style={{ marginTop: 16, fontSize: "0.85rem", color: "var(--text-muted)" }}>
          Need an entry ID?{" "}
          <Link href="/log" style={{ color: "#a5b4fc" }}>
            Browse the Live Truth Feed →
          </Link>
        </div>
      </section>

      <section className="card">
        <h2 style={{ margin: "0 0 12px", fontSize: "1.18rem" }}>
          Cryptographic Audit Result
        </h2>

        {error && <div className="alert-error">{error}</div>}

        {!result && !error && (
          <div className="receipt-box">
            Enter an <code>entry_id</code> or paste a downloaded ModReceipt JSON
            to verify its SHA-256 content commitment, Merkle tree inclusion
            proof, and Ed25519 checkpoint signature.
          </div>
        )}

        {result && (
          <div>
            <div
              className={result.verified ? "alert-success" : "alert-error"}
              style={{ fontWeight: 600 }}
            >
              {result.verified
                ? "VERIFIED: Content commitment, Merkle proof, and Ed25519 signature passed."
                : "VERIFICATION FAILED: One or more cryptographic checks did not pass."}
            </div>

            {result.checks && (
              <div className="receipt-box" style={{ marginBottom: 14 }}>
                <div className="receipt-row">
                  <span className="receipt-key">SHA-256 Commitment</span>
                  <span className="receipt-val">
                    {result.checks.commitment_valid ? "PASS" : "FAIL"}
                  </span>
                </div>
                {typeof result.checks.inclusion_valid === "boolean" && (
                  <div className="receipt-row">
                    <span className="receipt-key">Merkle Inclusion Proof</span>
                    <span className="receipt-val">
                      {result.checks.inclusion_valid ? "PASS" : "FAIL"}
                    </span>
                  </div>
                )}
                <div className="receipt-row">
                  <span className="receipt-key">Ed25519 Checkpoint Sig</span>
                  <span className="receipt-val">
                    {result.checks.checkpoint_sig_valid ? "PASS" : "FAIL"}
                  </span>
                </div>
              </div>
            )}

            {result.entry && (
              <div className="receipt-box" style={{ marginBottom: 14 }}>
                <div className="receipt-row">
                  <span className="receipt-key">Entry ID</span>
                  <span className="receipt-val">{result.entry.entry_id}</span>
                </div>
                <div className="receipt-row">
                  <span className="receipt-key">Decision</span>
                  <span className="receipt-val">
                    {result.entry.action_type} ({result.entry.actor_type})
                  </span>
                </div>
                <div className="receipt-row">
                  <span className="receipt-key">Timestamp</span>
                  <span className="receipt-val">{result.entry.timestamp}</span>
                </div>
                <div className="receipt-row">
                  <span className="receipt-key">Merkle Index</span>
                  <span className="receipt-val">
                    #{result.merkle_index} of {result.current_tree_size}
                  </span>
                </div>
                <div className="receipt-row">
                  <span className="receipt-key">Current Merkle Root</span>
                  <span className="receipt-val">
                    {result.current_merkle_root}
                  </span>
                </div>
              </div>
            )}

            {result.inclusion_proof && (
              <div className="receipt-box">
                <div style={{ color: "var(--text-muted)", marginBottom: 6 }}>
                  Merkle Sibling Proof Path ({result.inclusion_proof.length}{" "}
                  hashes)
                </div>
                {result.inclusion_proof.length === 0 ? (
                  <div>Single-leaf tree (root equals leaf commitment).</div>
                ) : (
                  result.inclusion_proof.map((hash, i) => (
                    <div key={`${hash}-${i}`} style={{ fontSize: "0.75rem" }}>
                      [{i}] {hash}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
