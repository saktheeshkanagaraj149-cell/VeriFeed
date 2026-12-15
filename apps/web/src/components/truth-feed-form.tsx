"use client";

import Link from "next/link";
import { useState } from "react";

export interface LogEntryFormData {
  action_type: string;
  actor_type: string;
  policy_reason?: string;
  model_version?: string;
}

export interface LogSubmitResponse {
  success: boolean;
  persistence?: string;
  entry_id?: string;
  merkle_index?: number;
  commitment?: string;
  merkle_root?: string;
  tree_size?: number;
  user?: string;
  entry?: Record<string, unknown>;
  checkpoint_sig?: {
    ed25519_public_key: string;
    ed25519_sig: string;
    mldsa44_sig: string;
  };
  error?: string;
}

const ACTION_TYPES = [
  "PostCreated",
  "AIModeration",
  "AdminRemovePost",
  "AdminMarkFalse",
  "AdminIssueWarning",
  "AdminIssueMute",
  "AdminSuspend",
  "PostCorrected",
  "SourceVote",
];

const ACTOR_TYPES = ["AdminPanel", "AI"];

const PRESETS: Array<{ label: string; data: LogEntryFormData }> = [
  {
    label: "AI Deepfake Flag",
    data: {
      action_type: "AIModeration",
      actor_type: "AI",
      policy_reason: "Synthetic media detected without C2PA origin manifest (EU AI Act Art. 50)",
      model_version: "verifeed-guard-v2.4",
    },
  },
  {
    label: "Human Panel Takedown",
    data: {
      action_type: "AdminRemovePost",
      actor_type: "AdminPanel",
      policy_reason: "DSA Art. 17 Statement of Reasons: coordinated impersonation confirmed by 2 reviewers",
      model_version: "human-review-panel-v1",
    },
  },
  {
    label: "Fact-Check Correction",
    data: {
      action_type: "PostCorrected",
      actor_type: "AdminPanel",
      policy_reason: "Source attribution updated with primary peer-reviewed citation",
      model_version: "community-note-v1",
    },
  },
];

export function TruthFeedForm({
  onSubmit,
}: {
  onSubmit?: (data: LogEntryFormData, response?: LogSubmitResponse) => void;
}) {
  const [formData, setFormData] = useState<LogEntryFormData>({
    action_type: "AIModeration",
    actor_type: "AI",
    policy_reason: "",
    model_version: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LogSubmitResponse | null>(null);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const applyPreset = (preset: LogEntryFormData) => {
    setFormData(preset);
    setError(null);
  };

  const downloadReceipt = () => {
    if (!result?.entry) return;
    const bundle = {
      entry: result.entry,
      merkle_root: result.merkle_root,
      tree_size: result.tree_size,
      merkle_index: result.merkle_index,
      checkpoint_sig: result.checkpoint_sig,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `modreceipt-${result.entry_id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const data: LogSubmitResponse = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create log entry");
      }

      setResult(data);
      onSubmit?.(formData, data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          marginBottom: 16,
        }}
      >
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="btn btn-secondary"
            style={{ padding: "6px 11px", fontSize: "0.78rem" }}
            onClick={() => applyPreset(preset.data)}
          >
            + {preset.label}
          </button>
        ))}
      </div>

      {error && <div className="alert-error">{error}</div>}

      {result && (
        <div
          className="alert-success"
          style={{ wordBreak: "break-all", fontSize: "0.84rem" }}
        >
          <div style={{ marginBottom: 6 }}>
            <strong>ModReceipt signed &amp; committed!</strong>{" "}
            {result.persistence ? `(${result.persistence})` : ""}
          </div>
          <div>Entry ID: {result.entry_id}</div>
          <div>
            Merkle Index: #{result.merkle_index} · Tree Size: {result.tree_size}
          </div>
          <div>Merkle Root: {result.merkle_root}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
            <Link
              href={`/verify?entry_id=${encodeURIComponent(result.entry_id || "")}`}
              className="btn btn-primary"
              style={{ padding: "6px 12px", fontSize: "0.8rem" }}
            >
              Verify Proof →
            </Link>
            <button
              type="button"
              onClick={downloadReceipt}
              className="btn btn-secondary"
              style={{ padding: "6px 12px", fontSize: "0.8rem" }}
            >
              Download Receipt JSON
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="grid-2">
          <div className="form-group">
            <label htmlFor="action_type" className="form-label">
              Action Type
            </label>
            <select
              id="action_type"
              name="action_type"
              className="form-input"
              value={formData.action_type}
              onChange={handleChange}
            >
              {ACTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="actor_type" className="form-label">
              Actor Type
            </label>
            <select
              id="actor_type"
              name="actor_type"
              className="form-input"
              value={formData.actor_type}
              onChange={handleChange}
            >
              {ACTOR_TYPES.map((actor) => (
                <option key={actor} value={actor}>
                  {actor}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="policy_reason" className="form-label">
            Policy Reason / Statement of Reasons{" "}
            <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>
              (recommended for EU DSA auditability)
            </span>
          </label>
          <textarea
            id="policy_reason"
            name="policy_reason"
            rows={3}
            className="form-input"
            value={formData.policy_reason || ""}
            onChange={handleChange}
            placeholder="Describe why this content was flagged, corrected, or approved..."
            style={{ resize: "vertical" }}
          />
        </div>

        <div className="form-group">
          <label htmlFor="model_version" className="form-label">
            Model / Policy Version{" "}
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
            placeholder="e.g., verifeed-guard-v2.4"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn btn-primary btn-full"
        >
          {loading ? "Signing & Recording Entry..." : "Sign & Append ModReceipt"}
        </button>
      </form>
    </div>
  );
}
