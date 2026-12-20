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
    consistent_with_latest?: boolean;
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
  merkle_index?: number;
  entry_tree_size?: number;
  entry_merkle_root?: string;
  current_tree_size?: number;
  current_merkle_root?: string;
  inclusion_proof?: string[];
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
    if (!id.trim()) {
      setError("Paste an entry UUID first so we know which receipt to look up.");
      return;
    }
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
        throw new Error(
          data.error ||
            "We couldn't find a receipt with that ID. Double-check the UUID from the Truth Feed."
        );
      }
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Verification failed. Please check the entry ID and try again."
      );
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

    if (!rawJson.trim()) {
      setError("Paste a ModReceipt JSON bundle first.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    try {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        throw new Error(
          "That JSON doesn't look valid. Make sure you copied the full receipt bundle."
        );
      }

      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const data: VerifyResponse = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Verification failed.");
      }
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not verify that receipt JSON."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid-2" style={{ alignItems: "start" }}>
      <section className="surface">
        <div className="segmented" style={{ marginTop: 0 }} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "id"}
            className={`segmented-item ${mode === "id" ? "active" : ""}`}
            onClick={() => {
              setMode("id");
              setError(null);
            }}
          >
            Check by entry ID
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "json"}
            className={`segmented-item ${mode === "json" ? "active" : ""}`}
            onClick={() => {
              setMode("json");
              setError(null);
            }}
          >
            Paste receipt JSON
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {mode === "id" ? (
            <div className="form-group">
              <label htmlFor="verify-entry-id" className="form-label">
                ModReceipt entry ID
              </label>
              <input
                id="verify-entry-id"
                type="text"
                className="form-input"
                placeholder="e.g., 9d4c2a18-7b30-4f8b-9c2a-81e4f0a3c190"
                value={entryId}
                onChange={(e) => setEntryId(e.target.value)}
                required
              />
            </div>
          ) : (
            <div className="form-group">
              <label htmlFor="verify-json" className="form-label">
                ModReceipt JSON bundle
              </label>
              <textarea
                id="verify-json"
                rows={8}
                className="form-input"
                placeholder='{"version": "verifeed.receipt.v1", "entry": {...}, "leaf_index": 0, "inclusion_proof": [...], "checkpoint": {...}}'
                value={rawJson}
                onChange={(e) => setRawJson(e.target.value)}
                style={{ fontFamily: "var(--font-mono)", fontSize: "0.875rem" }}
                required
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-full"
          >
            {loading ? "Checking cryptographic proofs..." : "Check receipt proof"}
          </button>
        </form>

        <div style={{ marginTop: 16 }}>
          <Link href="/log" className="text-link">
            Browse the Truth Feed for an entry ID →
          </Link>
        </div>
      </section>

      <section className="surface">
        <h2 style={{ fontSize: "1.25rem", marginBottom: 16 }}>
          Verification result
        </h2>

        {error && (
          <div className="alert-error" role="alert">
            {error}
          </div>
        )}

        {!result && !error && (
          <div className="ledger-box">
            Paste a receipt UUID or JSON bundle on the left to check its SHA-256
            leaf hash, Merkle inclusion path, and Ed25519 checkpoint signature.
          </div>
        )}

        {result && (
          <div>
            <div
              className={result.verified ? "alert-success" : "alert-error"}
              role="status"
              style={{ fontWeight: 600 }}
            >
              {result.verified
                ? "Verified: commitment, Merkle proof, trusted Ed25519 signature, and log consistency all match."
                : "Verification failed: at least one cryptographic check did not match."}
            </div>

            {result.checks && (
              <div className="ledger-box" style={{ marginBottom: 16 }}>
                <div className="ledger-row">
                  <span className="ledger-key">SHA-256 commitment</span>
                  <span className="ledger-val">
                    {result.checks.commitment_valid ? "PASS" : "FAIL"}
                  </span>
                </div>
                {typeof result.checks.inclusion_valid === "boolean" && (
                  <div className="ledger-row">
                    <span className="ledger-key">Merkle inclusion proof</span>
                    <span className="ledger-val">
                      {result.checks.inclusion_valid ? "PASS" : "FAIL"}
                    </span>
                  </div>
                )}
                <div className="ledger-row">
                  <span className="ledger-key">Ed25519 checkpoint sig (trusted key)</span>
                  <span className="ledger-val">
                    {result.checks.checkpoint_sig_valid ? "PASS" : "FAIL"}
                  </span>
                </div>
                {typeof result.checks.found_in_live_log === "boolean" && (
                  <div className="ledger-row">
                    <span className="ledger-key">Present in live log</span>
                    <span className="ledger-val">{result.checks.found_in_live_log ? "PASS" : "FAIL"}</span>
                  </div>
                )}
                {typeof result.checks.consistent_with_latest === "boolean" && (
                  <div className="ledger-row">
                    <span className="ledger-key">Log only grew since (consistency)</span>
                    <span className="ledger-val">{result.checks.consistent_with_latest ? "PASS" : "FAIL"}</span>
                  </div>
                )}
              </div>
            )}

            {result.entry && (
              <div className="ledger-box" style={{ marginBottom: 16 }}>
                <div className="ledger-row">
                  <span className="ledger-key">entry_id</span>
                  <span className="ledger-val">{result.entry.entry_id}</span>
                </div>
                <div className="ledger-row">
                  <span className="ledger-key">decision</span>
                  <span className="ledger-val">
                    {result.entry.action_type} ({result.entry.actor_type})
                  </span>
                </div>
                <div className="ledger-row">
                  <span className="ledger-key">recorded_at</span>
                  <span className="ledger-val">{result.entry.timestamp}</span>
                </div>
                <div className="ledger-row">
                  <span className="ledger-key">merkle_index</span>
                  <span className="ledger-val">
                    #{result.merkle_index} of {result.current_tree_size}
                  </span>
                </div>
                <div className="ledger-row">
                  <span className="ledger-key">merkle_root</span>
                  <span className="ledger-val">{result.current_merkle_root}</span>
                </div>
              </div>
            )}

            {result.inclusion_proof && (
              <div className="ledger-box">
                <div style={{ color: "var(--muted)", marginBottom: 8 }}>
                  Merkle sibling path ({result.inclusion_proof.length} hashes)
                </div>
                {result.inclusion_proof.length === 0 ? (
                  <div>Single-leaf tree (root equals leaf commitment).</div>
                ) : (
                  result.inclusion_proof.map((hash, i) => (
                    <div
                      key={`${hash}-${i}`}
                      style={{ overflowWrap: "anywhere", marginTop: 4 }}
                    >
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
