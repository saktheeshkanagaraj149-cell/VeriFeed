"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function GoogleSignInButton({
  callbackURL = "/log",
}: {
  callbackURL?: string;
}) {
  const { data: session, isPending } = authClient.useSession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL,
      });
      if (res?.error) {
        setError(res.error.message || "Google sign-in failed");
        setLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed");
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    setError(null);
    try {
      await authClient.signOut();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign out failed");
    } finally {
      setLoading(false);
    }
  };

  if (isPending) {
    return <p style={{ fontSize: "14px", color: "#6b7280" }}>Checking session...</p>;
  }

  if (session?.user) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        <span style={{ fontSize: "14px", color: "#065f46" }}>
          Signed in as <strong>{session.user.email || session.user.name}</strong>
        </span>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={loading}
          style={{
            padding: "8px 14px",
            background: "#ef4444",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: loading ? "not-allowed" : "pointer",
            fontSize: "14px",
          }}
        >
          {loading ? "Signing out..." : "Sign out"}
        </button>
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div
          style={{
            background: "#fee2e2",
            color: "#991b1b",
            padding: "8px 12px",
            borderRadius: "4px",
            marginBottom: "10px",
            fontSize: "13px",
          }}
        >
          {error}
        </div>
      )}
      <button
        id="google-signin-btn"
        type="button"
        onClick={handleGoogleSignIn}
        disabled={loading}
        style={{
          padding: "10px 20px",
          background: "#4285f4",
          color: "white",
          border: "none",
          borderRadius: "4px",
          cursor: loading ? "not-allowed" : "pointer",
          fontSize: "14px",
          fontFamily: "Arial, sans-serif",
        }}
      >
        {loading ? "Redirecting to Google..." : "Sign in with Google"}
      </button>
    </div>
  );
}
