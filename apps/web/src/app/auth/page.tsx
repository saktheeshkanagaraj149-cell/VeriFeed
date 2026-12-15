import Link from "next/link";
import { GoogleSignInButton } from "@/components/google-signin-button";

export default function AuthPage() {
  return (
    <main>
      <h1>VeriFeed - Authentication</h1>
      <div style={{ margin: "16px 0" }}>
        <GoogleSignInButton callbackURL="/log" />
      </div>
      <nav>
        <ul>
          <li>
            <Link href="/">Home</Link>
          </li>
          <li>
            <Link href="/auth/sign-in">Sign In</Link>
          </li>
          <li>
            <Link href="/auth/sign-up">Sign Up</Link>
          </li>
          <li>
            <Link href="/log">Truth Feed</Link>
          </li>
        </ul>
      </nav>
      <hr />
      <p>VeriFeed ModReceipt Platform</p>
    </main>
  );
}
