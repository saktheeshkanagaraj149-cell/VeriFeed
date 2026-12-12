import "./globals.css";

export const metadata = {
  title: "VeriFeed - ModReceipt Platform",
  description: "Transparent audit log with Merkle tree and checkpoint signing",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}