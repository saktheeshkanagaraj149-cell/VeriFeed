import Link from "next/link";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/log", label: "Live demo log" },
      { href: "/verify", label: "Verify a receipt" },
      { href: "/pricing", label: "Pricing" },
      { href: "/dashboard", label: "Dashboard" },
    ],
  },
  {
    title: "Developers",
    links: [
      { href: "/integrations", label: "Documentation" },
      { href: "/integrations#api", label: "API reference" },
      { href: "/api/log/public-key", label: "Public signing key" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/pricing#pilot-form", label: "Request a pilot" },
      { href: "/auth/sign-up", label: "Create an account" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mk-footer">
      <div className="mk-container">
        <div className="mk-footer-grid">
          <div className="mk-footer-brand">
            <Link href="/" className="brand" style={{ color: "#fff" }}>
              <span className="brand-mark" aria-hidden="true">VF</span>
              <span>VeriFeed</span>
            </Link>
            <p>Tamper-proof receipts for every AI decision. RFC 9162 Merkle log, Ed25519 signed checkpoints.</p>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h4>{col.title}</h4>
              <ul>
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mk-footer-bottom">
          <span>© {new Date().getFullYear()} VeriFeed</span>
          <span>Verify the math, not the vendor.</span>
        </div>
      </div>
    </footer>
  );
}
