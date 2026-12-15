import Link from "next/link";
import { GoogleSignInButton } from "@/components/google-signin-button";
import { TruthFeedForm } from "@/components/truth-feed-form";

export default function LogPage() {
  return (
    <main className="page-shell">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div>
          <span className="pill pill-accent">Transparency Log</span>
          <h1 style={{ margin: "10px 0 4px", fontSize: "1.9rem" }}>
            Truth Feed &amp; ModReceipt Submission
          </h1>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Submit authenticated moderation or fact-check actions to append to
            the Merkle tree.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <Link href="/api/log" className="btn btn-secondary">
            Inspect Merkle Root JSON
          </Link>
          <Link href="/#roadmap" className="btn btn-secondary">
            View Next Phases
          </Link>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <section className="card">
          <h2 style={{ margin: "0 0 8px", fontSize: "1.15rem" }}>
            Submit ModReceipt Entry
          </h2>
          <p
            style={{
              margin: "0 0 18px",
              color: "var(--text-muted)",
              fontSize: "0.9rem",
            }}
          >
            Requires an active Google or email session. Each entry returns a
            signed checkpoint (`Ed25519` + `ML-DSA-44`).
          </p>
          <TruthFeedForm />
        </section>

        <aside className="card">
          <h2 style={{ margin: "0 0 8px", fontSize: "1.15rem" }}>
            Session &amp; Verification Status
          </h2>
          <p
            style={{
              margin: "0 0 16px",
              color: "var(--text-muted)",
              fontSize: "0.9rem",
            }}
          >
            Sign in with Google or email/password before posting entries to the
            transparency log.
          </p>
          <GoogleSignInButton callbackURL="/log" />
          <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
            <Link href="/auth/sign-in" className="btn btn-secondary">
              Email Sign In
            </Link>
            <Link href="/auth/sign-up" className="btn btn-secondary">
              Create Account
            </Link>
          </div>
        </aside>
      </div>
    </main>
  );
}
