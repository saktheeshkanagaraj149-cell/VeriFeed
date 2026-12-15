import Link from "next/link";
import { GoogleSignInButton } from "@/components/google-signin-button";

export default function SignUpPage() {
  return (
    <main>
      <h1>Sign Up - VeriFeed</h1>
      <p>Create or access your VeriFeed account using Google OAuth.</p>
      <div style={{ margin: "20px 0" }}>
        <GoogleSignInButton callbackURL="/log" />
      </div>
      <p>
        Already have an account? <Link href="/auth/sign-in">Sign In</Link> ·{" "}
        <Link href="/">Home</Link>
      </p>
    </main>
  );
}
