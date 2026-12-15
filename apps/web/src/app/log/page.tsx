import Link from "next/link";
import { GoogleSignInButton } from "@/components/google-signin-button";
import { TruthFeedForm } from "@/components/truth-feed-form";

export default function LogPage() {
  return (
    <main style={{ maxWidth: "800px", margin: "0 auto", padding: "20px" }}>
      <h1>Transparency Log - Truth Feed</h1>

      <nav>
        <ul style={{ marginBottom: "20px" }}>
          <li>
            <Link href="/">Home</Link>
          </li>
          <li>
            <Link href="/auth/sign-in">Sign In</Link>
          </li>
          <li>
            <Link href="/api/log">Merkle Root (API)</Link>
          </li>
        </ul>
      </nav>

      <div style={{ marginBottom: "20px" }}>
        <GoogleSignInButton callbackURL="/log" />
      </div>

      <TruthFeedForm />

      <hr />

      <p style={{ fontSize: "14px", color: "#666" }}>
        Submit a new entry to the transparency log. Requires authentication.
        <br />
        <Link href="/api/log">View current Merkle root and tree size</Link>
      </p>
    </main>
  );
}
