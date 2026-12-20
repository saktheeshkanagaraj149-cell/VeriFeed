import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-heading",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});

export const metadata = {
  title: "VeriFeed — ModReceipt Platform",
  description:
    "Signed moderation and AI safety receipts backed by an append-only SHA-256 Merkle log and Ed25519 checkpoints.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${inter.variable}`}>
      <body>
        <SiteHeader />
        {children}
        <footer className="site-footer">
          <div className="footer-inner">
            <span>VeriFeed · ModReceipt Platform</span>
            <span>
              RFC 9162 Merkle Log · Ed25519 Signed Checkpoints
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
