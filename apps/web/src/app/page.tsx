import Link from "next/link";

export default function Home() {
  return (
    <main>
      <h1>VeriFeed - ModReceipt Phase 2</h1>
      <nav>
        <ul>
          <li>
            <Link href="/">Home</Link>
          </li>
          <li>
            <Link href="/api/log">Transparency Log API</Link>
          </li>
        </ul>
      </nav>
    </main>
  );
}