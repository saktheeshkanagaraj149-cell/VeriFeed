import "./globals.css";
import { SiteHeader } from "@/components/site-header";

export const metadata = {
  title: "VeriFeed — ModReceipt Platform",
  description:
    "Tamper-evident AI & moderation transparency log with Merkle proofs and hybrid Ed25519 + ML-DSA-44 checkpoint signing.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        {children}
        <footer className="site-footer">
          VeriFeed · ModReceipt Platform · Merkle Transparency Log &amp; Hybrid
          Post-Quantum Checkpoints (Ed25519 + ML-DSA-44)
        </footer>
      </body>
    </html>
  );
}
