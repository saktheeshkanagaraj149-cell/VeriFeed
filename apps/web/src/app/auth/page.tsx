import Link from "next/link";

export default function AuthPage() {
  return (
    <main>
      <h1>VeriFeed - Authentication</h1>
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
            <Link href="/api/log">Truth Feed</Link>
          </li>
        </ul>
      </nav>
      <hr />
      <p>VeriFeed ModReceipt Platform</p>
    </main>
  );
}