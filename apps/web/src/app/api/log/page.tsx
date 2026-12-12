import Link from "next/link";
import { TruthFeedForm } from "@/components/truth-feed-form";

export default function LogPage() {
  const handleSubmit = (data: {
    action_type?: string;
    actor_type?: string;
    policy_reason?: string;
    model_version?: string;
  }) => {
    // Form submitted - could redirect or show success message
    alert("Entry added successfully!");
    // Could also navigate back or show a success state
  };

  return (
    <main style={{ maxWidth: "800px", margin: "0 auto", padding: "20px" }}>
      <h1>Transparency Log - Truth Feed</h1>

      <nav>
        <ul style={{ marginBottom: "20px" }}>
          <li>
            <Link href="/">Home</Link>
          </li>
          <li>
            <Link href="/api/log">Merkle Root</Link>
          </li>
        </ul>
      </nav>

      <TruthFeedForm onSubmit={handleSubmit} />

      <hr />

      <p style={{ fontSize: "14px", color: "#666" }}>
        Submit a new entry to the transparency log. Requires authentication.<br />
        <Link href="/api/log">View current Merkle root and tree size</Link>
      </p>
    </main>
  );
}