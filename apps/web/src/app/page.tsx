import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <h1>VeriFeed - ModReceipt Platform</h1>
      <nav>
        <ul>
          <li>
            <Link href="/api/log">Transparency Log</Link>
          </li>
          <li>
            <Link href="/auth/sign-in">Sign In with Google</Link>
          </li>
          <li>
            <Link href="/api/log">Truth Feed</Link>
          </li>
        </ul>
      </nav>
      <hr />
      <p>A transparent audit log with Merkle tree and hybrid checkpoint signing.</p>
    </main>
  );
}