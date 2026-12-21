import "./globals.css";
import "./marketing.css";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/site-header";

// Fonts are loaded at runtime via <link> (see head below) instead of next/font,
// so production builds never depend on fetching from Google's font servers.
// The CSS variables --font-heading / --font-body are defined in globals.css.

export const metadata = {
  title: "VeriFeed: tamper-proof receipts for AI decisions",
  description:
    "VeriFeed turns every automated decision into a receipt anyone can verify: an RFC 9162 Merkle log with Ed25519 signed checkpoints.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
