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
    <div style={{ maxWidth: "600px", margin: "0 auto", padding: "20px" }}>
      <h2>Truth Feed - Add Entry</h2>

      {error && (
        <div
          style={{
            background: "#fee2e2",
            color: "#991b1b",
            padding: "10px",
            borderRadius: "4px",
            marginBottom: "15px",
          }}
        >
          {error}
        </div>
      )}

      {result && (
        <div
          style={{
            background: "#d1fae5",
            color: "#065f46",
            padding: "12px",
            borderRadius: "4px",
            marginBottom: "15px",
            fontSize: "13px",
            wordBreak: "break-all",
          }}
        >
          <div><strong>Entry recorded!</strong></div>
          <div>Entry ID: {result.entry_id}</div>
          <div>Tree Size: {result.tree_size}</div>
          <div>Merkle Root: {result.merkle_root}</div>
        </div>
      )}

      {loading && (
        <div
          style={{
            background: "#e2e8f0",
            color: "#333",
            padding: "10px",
            borderRadius: "4px",
            marginBottom: "15px",
          }}
        >
          Creating entry...
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: "15px" }}>
          <label
            htmlFor="action_type"
            style={{ display: "block", marginBottom: "5px", fontWeight: "500" }}
          >
            Action Type
            <span style={{ color: "#666", fontSize: "12px", marginLeft: "10px" }}>
              e.g., PostCreated
            </span>
          </label>
          <input
            id="action_type"
            name="action_type"
            type="text"
            value={formData.action_type || ""}
            onChange={handleChange}
            placeholder="PostCreated"
            style={{
              width: "100%",
              padding: "8px",
              border: "1px solid #ccc",
              borderRadius: "4px",
              fontSize: "14px",
            }}
          />
        </div>

        <div style={{ marginBottom: "15px" }}>
          <label
            htmlFor="actor_type"
            style={{ display: "block", marginBottom: "5px", fontWeight: "500" }}
          >
            Actor Type
            <span style={{ color: "#666", fontSize: "12px", marginLeft: "10px" }}>
              (e.g., AdminPanel, AI)
            </span>
          </label>
          <input
            id="actor_type"
            name="actor_type"
            type="text"
            value={formData.actor_type || ""}
            onChange={handleChange}
            placeholder="AdminPanel"
            style={{
              width: "100%",
              padding: "8px",
              border: "1px solid #ccc",
              borderRadius: "4px",
              fontSize: "14px",
            }}
          />
        </div>

        <div style={{ marginBottom: "15px" }}>
          <label
            htmlFor="policy_reason"
            style={{ display: "block", marginBottom: "5px", fontWeight: "500" }}
          >
            Policy Reason
            <span style={{ color: "#666", fontSize: "12px", marginLeft: "10px" }}>
              (optional)
            </span>
          </label>
          <textarea
            id="policy_reason"
            name="policy_reason"
            rows={3}
            value={formData.policy_reason || ""}
            onChange={handleChange}
            placeholder="Optional policy reason or comment"
            style={{
              width: "100%",
              padding: "8px",
              border: "1px solid #ccc",
              borderRadius: "4px",
              fontSize: "14px",
              resize: "vertical",
            }}
          />
        </div>

        <div style={{ marginBottom: "15px" }}>
          <label
            htmlFor="model_version"
            style={{ display: "block", marginBottom: "5px", fontWeight: "500" }}
          >
            Model Version
            <span style={{ color: "#666", fontSize: "12px", marginLeft: "10px" }}>
              (optional)
            </span>
          </label>
          <input
            id="model_version"
            name="model_version"
            type="text"
            value={formData.model_version || ""}
            onChange={handleChange}
            placeholder="Optional version"
            style={{
              width: "100%",
              padding: "8px",
              border: "1px solid #ccc",
              borderRadius: "4px",
              fontSize: "14px",
            }}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "10px 20px",
            background: "#10b981",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: loading ? "not-allowed" : "pointer",
            fontSize: "14px",
            fontFamily: "Arial, sans-serif",
            width: "100%",
          }}
        >
          {loading ? "Creating Entry..." : "Add to Transparency Log"}
        </button>
      </form>

      <p style={{ marginTop: "20px", fontSize: "12px", color: "#666" }}>
        <Link href="/api/log">View current Merkle root (JSON)</Link>
      </p>
    </div>
  );
}
