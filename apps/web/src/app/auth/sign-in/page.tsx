import Link from "next/link";
import { GoogleSignInButton } from "@/components/google-signin-button";

export default function SignInPage() {
  return (
    <main>
      <h1>Sign In - VeriFeed</h1>
      <p>Sign in with your Google account to submit entries to the Truth Feed.</p>
      <div style={{ margin: "20px 0" }}>
        <GoogleSignInButton callbackURL="/log" />
      </div>
      <p>
        Need an account? <Link href="/auth/sign-up">Sign Up</Link> ·{" "}
        <Link href="/">Home</Link>
      </p>
    </main>
  );
}
