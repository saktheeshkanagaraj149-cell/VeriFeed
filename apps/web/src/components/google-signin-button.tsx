"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function GoogleSignInButton({
  callbackURL = "/log",
  label = "Continue with Google",
}: {
  callbackURL?: string;
  label?: string;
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
        setError(
          res.error.message ||
            "Google sign-in didn't go through. Please try again."
        );
        setLoading(false);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Google sign-in didn't go through. Please try again."
      );
      setLoading(false);
    }
  };

  if (isPending) {
    return (
      <button type="button" className="btn btn-google" disabled>
        Checking session...
      </button>
    );
  }

  if (session?.user) {
    return (
      <div className="alert-success" style={{ marginBottom: 0 }}>
        Signed in as{" "}
        <strong style={{ overflowWrap: "anywhere" }}>
          {session.user.email || session.user.name}
        </strong>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={loading}
        className="btn btn-google"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.46a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.56-5.15 3.56-8.66Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3.01c-1.07.72-2.44 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.11A12 12 0 0 0 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.27 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.27V6.62H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4-3.11Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.27 6.62l4 3.11C6.22 6.88 8.87 4.77 12 4.77Z"
          />
        </svg>
        <span>{loading ? "Redirecting to Google..." : label}</span>
      </button>
      {error && (
        <div
          className="alert-error"
          role="alert"
          style={{ marginTop: 12, marginBottom: 0 }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
