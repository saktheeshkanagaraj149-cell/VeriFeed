"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function SiteHeader() {
  const { data: session, isPending } = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await authClient.signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="brand">
          <span className="brand-mark">VF</span>
          <span>VeriFeed</span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <Link href="/">Overview</Link>
          <Link href="/log">Truth Feed</Link>
          <Link href="/verify">Verify</Link>
          <Link href="/pricing">Pricing &amp; Sales</Link>
          <Link href="/integrations">API &amp; DSA</Link>
        </nav>

        <div className="header-actions">
          {isPending ? (
            <span className="pill">Checking session...</span>
          ) : session?.user ? (
            <>
              <Link href="/log" className="pill pill-accent">
                <span className="dot-live" />
                <span>{session.user.email || session.user.name}</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="btn btn-secondary"
              >
                {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <Link href="/auth/sign-in" className="btn btn-secondary">
                Sign In
              </Link>
              <Link href="/auth/sign-up" className="btn btn-primary">
                Create Account
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
