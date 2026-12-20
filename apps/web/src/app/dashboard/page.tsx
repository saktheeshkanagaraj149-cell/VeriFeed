import { DashboardClient } from "@/components/dashboard-client";

export default function DashboardPage() {
  return (
    <main className="page-shell">
      <div className="section-head">
        <h1>Dashboard</h1>
        <p>Create a private log for your product and issue API keys to record decisions from your code.</p>
      </div>
      <DashboardClient />
    </main>
  );
}
