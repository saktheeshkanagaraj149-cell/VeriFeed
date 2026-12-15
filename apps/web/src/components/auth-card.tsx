"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { GoogleSignInButton } from "@/components/google-signin-button";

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

    if (!email.trim() || !password) {
      setError("Please enter both your email and password.");
      return;
    }

    if (isSignUp && password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const res = await authClient.signUp.email({
          email: email.trim(),
          password,
          name: name.trim() || email.trim().split("@")[0],
          callbackURL: "/log",
        });
        if (res?.error) {
          setError(res.error.message || "Could not create account.");
          setLoading(false);
          return;
        }
        setSuccess("Account created! Redirecting to Truth Feed...");
      } else {
        const res = await authClient.signIn.email({
          email: email.trim(),
          password,
          callbackURL: "/log",
        });
        if (res?.error) {
          setError(res.error.message || "Invalid email or password.");
          setLoading(false);
          return;
        }
        setSuccess("Signed in! Redirecting to Truth Feed...");
      }
      router.push("/log");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
      setLoading(false);
    }
  };

  return (
    <div className="card auth-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className="pill pill-accent">ModReceipt Auth</span>
        <Link href="/" style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
          Back home
        </Link>
      </div>

      <h1 style={{ margin: "14px 0 4px", fontSize: "1.6rem", letterSpacing: "-0.02em" }}>
        {isSignUp ? "Create your VeriFeed account" : "Welcome back"}
      </h1>
      <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "0.92rem" }}>
        {isSignUp
          ? "Start signing and auditing moderation entries in the Merkle log."
          : "Sign in to submit verified entries and inspect checkpoint proofs."}
      </p>

      <div className="auth-tabs" role="tablist">
        <Link
          href="/auth/sign-in"
          className={`auth-tab ${!isSignUp ? "active" : ""}`}
        >
          Sign In
        </Link>
        <Link
          href="/auth/sign-up"
          className={`auth-tab ${isSignUp ? "active" : ""}`}
        >
          Create Account
        </Link>
      </div>

      <GoogleSignInButton
        callbackURL="/log"
        label={isSignUp ? "Sign up with Google" : "Continue with Google"}
      />

      <div className="divider">or with email</div>

      {error && <div className="alert-error">{error}</div>}
      {success && <div className="alert-success">{success}</div>}

      <form onSubmit={handleSubmit} noValidate>
        {isSignUp && (
          <div className="form-group">
            <label htmlFor="auth-name" className="form-label">
              Full Name
            </label>
            <input
              id="auth-name"
              type="text"
              className="form-input"
              placeholder="Saktheesh K"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
          </div>
        )}

        <div className="form-group">
          <label htmlFor="auth-email" className="form-label">
            Email Address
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
              placeholder={isSignUp ? "Minimum 8 characters" : "Enter your password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              style={{ paddingRight: 60 }}
              required
            />
            <button
              type="button"
              className="toggle-pass"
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
          style={{ marginTop: 6 }}
        >
          {loading
            ? isSignUp
              ? "Creating account..."
              : "Signing in..."
            : isSignUp
            ? "Create Account"
            : "Sign In"}
        </button>
      </form>
    </div>
  );
}
