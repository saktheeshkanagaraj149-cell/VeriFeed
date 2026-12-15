"use client";

import Link from "next/link";
import { useState } from "react";

export interface LogEntryFormData {
  action_type?: string;
  actor_type?: string;
  policy_reason?: string;
  model_version?: string;
}

interface LogSubmitResponse {
  success: boolean;
  entry_id?: string;
  commitment?: string;
  merkle_root?: string;
  tree_size?: number;
  user?: string;
  checkpoint_sig?: {
    ed25519_public_key: string;
    ed25519_sig: string;
    mldsa44_sig: string;
  };
  error?: string;
}

export function TruthFeedForm({
  onSubmit,
}: {
  onSubmit?: (data: LogEntryFormData, response?: LogSubmitResponse) => void;
}) {
  const [formData, setFormData] = useState<LogEntryFormData>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LogSubmitResponse | null>(null);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/log", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const data: LogSubmitResponse = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create log entry");
      }

      setResult(data);
      onSubmit?.(formData, data);
      setFormData({});
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {error && <div className="alert-error">{error}</div>}

      {result && (
        <div
          className="alert-success"
          style={{ wordBreak: "break-all", fontSize: "0.84rem" }}
        >
          <div>
            <strong>Entry recorded &amp; signed!</strong>
          </div>
          <div>Entry ID: {result.entry_id}</div>
          <div>Tree Size: {result.tree_size}</div>
          <div>Merkle Root: {result.merkle_root}</div>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="action_type" className="form-label">
            Action Type{" "}
            <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>
              (e.g., PostCreated, AIModeration, AdminRemovePost)
            </span>
          </label>
          <input
            id="action_type"
            name="action_type"
            type="text"
            className="form-input"
            value={formData.action_type || ""}
            onChange={handleChange}
            placeholder="PostCreated"
          />
        </div>

        <div className="form-group">
          <label htmlFor="actor_type" className="form-label">
            Actor Type{" "}
            <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>
              (e.g., AdminPanel, AI)
            </span>
          </label>
          <input
            id="actor_type"
            name="actor_type"
            type="text"
            className="form-input"
            value={formData.actor_type || ""}
            onChange={handleChange}
            placeholder="AdminPanel"
          />
        </div>

        <div className="form-group">
          <label htmlFor="policy_reason" className="form-label">
            Policy Reason{" "}
            <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>
              (optional)
            </span>
          </label>
          <textarea
            id="policy_reason"
            name="policy_reason"
            rows={3}
            className="form-input"
            value={formData.policy_reason || ""}
            onChange={handleChange}
            placeholder="Optional policy reason or comment"
            style={{ resize: "vertical" }}
          />
        </div>

        <div className="form-group">
          <label htmlFor="model_version" className="form-label">
            Model Version{" "}
            <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>
              (optional)
            </span>
          </label>
          <input
            id="model_version"
            name="model_version"
            type="text"
            className="form-input"
            value={formData.model_version || ""}
            onChange={handleChange}
            placeholder="Optional version"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn btn-primary btn-full"
        >
          {loading ? "Signing & Recording Entry..." : "Add to Transparency Log"}
        </button>
      </form>

      <p
        style={{
          marginTop: 14,
          marginBottom: 0,
          fontSize: "0.84rem",
          color: "var(--text-muted)",
        }}
      >
        <Link href="/api/log" style={{ color: "#a5b4fc" }}>
          View current Merkle root (JSON) →
        </Link>
      </p>
    </div>
  );
}
