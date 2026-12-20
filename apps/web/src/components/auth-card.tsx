"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { GoogleSignInButton } from "@/components/google-signin-button";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthCard({
  mode,
}: {
  mode: "sign-in" | "sign-up";
}) {
  const router = useRouter();
  const isSignUp = mode === "sign-up";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError("That email doesn't look right. Mind checking it?");
      return;
    }

    if (!password) {
      setError("Enter your password to continue.");
      return;
    }

    if (isSignUp && password.length < 8) {
      setError("Use at least 8 characters so your account stays secure.");
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const res = await authClient.signUp.email({
          email: trimmedEmail,
          password,
          name: name.trim() || trimmedEmail.split("@")[0],
          callbackURL: "/log",
        });
        if (res?.error) {
          setError(
            res.error.message ||
              "We couldn't create that account. That email may already be registered."
          );
          setLoading(false);
          return;
        }
        setSuccess("Account created. Opening your dashboard...");
      } else {
        const res = await authClient.signIn.email({
          email: trimmedEmail,
          password,
          callbackURL: "/log",
        });
        if (res?.error) {
          setError(
            res.error.message ||
              "Those details didn't match an account. Check your email or password."
          );
          setLoading(false);
          return;
        }
        setSuccess("Signed in. Opening your dashboard...");
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong during sign-in. Please try again."
      );
      setLoading(false);
    }
  };

  return (
    <div className="auth-surface">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <span className="pill pill-brand">VeriFeed Auth</span>
        <Link href="/" className="text-link">
          Back home
        </Link>
      </div>

      <h1 style={{ fontSize: "1.5rem", letterSpacing: "-0.02em", marginBottom: 4 }}>
        {isSignUp ? "Create your account" : "Sign in to VeriFeed"}
      </h1>
      <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.875rem" }}>
        {isSignUp
          ? "Create a log, get an API key, and record your first verifiable decision."
          : "Sign in to manage your logs, API keys and usage."}
      </p>

      <div className="segmented" role="tablist">
        <Link
          href="/auth/sign-in"
          className={`segmented-item ${!isSignUp ? "active" : ""}`}
        >
          Sign in
        </Link>
        <Link
          href="/auth/sign-up"
          className={`segmented-item ${isSignUp ? "active" : ""}`}
        >
          Create account
        </Link>
      </div>

      <GoogleSignInButton
        callbackURL="/log"
        label={isSignUp ? "Sign up with Google" : "Continue with Google"}
      />

      <div className="divider">or with email</div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="alert-success" role="status">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        {isSignUp && (
          <div className="form-group">
            <label htmlFor="auth-name" className="form-label">
              Full name <span className="form-hint">(optional)</span>
            </label>
            <input
              id="auth-name"
              type="text"
              className="form-input"
              placeholder="Dr. Venkatasubramanian Krishnamurthy"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
          </div>
        )}

        <div className="form-group">
          <label htmlFor="auth-email" className="form-label">
            Email address
          </label>
          <input
            id="auth-email"
            type="email"
            className="form-input"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="auth-password" className="form-label">
            Password
          </label>
          <div className="input-wrap">
            <input
              id="auth-password"
              type={showPassword ? "text" : "password"}
              className="form-input"
              placeholder={
                isSignUp ? "At least 8 characters" : "Enter your password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              style={{ paddingRight: 64 }}
              required
            />
            <button
              type="button"
              className="toggle-pass"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((prev) => !prev)}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn btn-primary btn-full"
        >
          {loading
            ? isSignUp
              ? "Creating account..."
              : "Signing in..."
            : isSignUp
            ? "Create account"
            : "Sign in"}
        </button>
      </form>
    </div>
  );
}
