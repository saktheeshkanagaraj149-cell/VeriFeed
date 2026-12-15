import Link from "next/link";
import { GoogleSignInButton } from "@/components/google-signin-button";

export default function HomePage() {
  return (
    <main>
      <h1>VeriFeed - ModReceipt Platform</h1>
      <p>A transparent audit log with Merkle tree and hybrid checkpoint signing.</p>
      <div style={{ margin: "16px 0" }}>
        <GoogleSignInButton callbackURL="/log" />
      </div>
      <nav>
        <ul>
          <li>
            <Link href="/log">Truth Feed (Submit Entry)</Link>
          </li>
          <li>
            <Link href="/api/log">Transparency Log API (GET /api/log)</Link>
          </li>
          <li>
            <Link href="/auth/sign-in">Sign In</Link>
          </li>
          <li>
            <Link href="/auth/sign-up">Sign Up</Link>
          </li>
        </ul>
      </nav>
      <hr />
      <p>Sign in with Google and submit authenticated entries to the transparency log.</p>
    </main>
  );
}
