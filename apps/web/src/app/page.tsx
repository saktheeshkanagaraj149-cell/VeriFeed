import Link from "next/link";
import { CodeTabs } from "@/components/marketing/code-tabs";
import { HeroReceipt } from "@/components/marketing/hero-receipt";
import { HowItWorks } from "@/components/marketing/how-it-works";
import {
  IconArrowRight,
  IconBank,
  IconBot,
  IconCheck,
  IconGavel,
  IconLandmark,
  IconPencil,
  IconStore,
  IconUmbrella,
  IconUserCheck,
} from "@/components/marketing/icons";
import { LiveLogProvider } from "@/components/marketing/live-log";
import { LiveCount, LiveStats } from "@/components/marketing/live-stats";
import { Playground } from "@/components/marketing/playground";
import { Reveal } from "@/components/marketing/reveal";

const PROBLEMS = [
  { icon: IconBot, title: "Decisions are automated", text: "Credit, hiring, insurance, moderation and AI agents now act with no human in the loop." },
  { icon: IconGavel, title: "Then they get challenged", text: "Regulators, auditors, customers and courts ask what the system did, when, and why." },
  { icon: IconPencil, title: "Logs are editable", text: "Application logs and database rows can be changed by anyone with access, so they prove little." },
];

const USE_CASES = [
  { icon: IconBank, title: "Lending and fintech", text: "Credit decisions, fraud flags and account freezes that customers dispute.", accent: true },
  { icon: IconUmbrella, title: "Insurance", text: "Claims triage and pricing decisions that must survive an audit." },
  { icon: IconUserCheck, title: "HR tech", text: "Candidate screening and ranking, with the model version on record." },
  { icon: IconBot, title: "AI agent platforms", text: "Refunds, messages and account changes made on a user's behalf." },
  { icon: IconStore, title: "Marketplaces", text: "Takedowns, suspensions and seller disputes with a record nobody can rewrite." },
  { icon: IconLandmark, title: "Public sector", text: "Eligibility and benefit decisions that citizens can check." },
];

const PLANS = [
  { name: "Starter", price: "Free", sub: "10,000 decisions / month", features: ["Private log and API keys", "TypeScript SDK", "Public verify page"], cta: "Start free", href: "/auth/sign-up" },
  { name: "Growth", price: "$299/mo", sub: "500,000 decisions / month, overage metered", features: ["Everything in Starter", "Usage dashboard and auditor endpoints", "Priority support"], cta: "Request a pilot", href: "/pricing#pilot-form", featured: true },
  { name: "Enterprise", price: "Custom", sub: "Unlimited decisions", features: ["Dedicated signing keys in KMS/HSM", "Witness co-signing (roadmap)", "SLA and security review"], cta: "Talk to us", href: "/pricing#pilot-form" },
];

export default function HomePage() {
  return (
    <LiveLogProvider>
      <main className="mk-page">
        {/* ---------------------------------------------------------- hero */}
        <section className="mk-hero">
          <div className="mk-container mk-hero-grid">
            <div>
              <div className="mk-live-pill">
                <span className="mk-live-dot" aria-hidden="true" />
                <span>
                  Live: <LiveCount /> decisions in the public log
                </span>
              </div>
              <h1>
                Prove what your AI <em>decided.</em>
              </h1>
              <p className="mk-hero-lead">
                VeriFeed turns every automated decision into a tamper-proof receipt. One API call, and anyone can verify it
                was never edited, backdated or deleted, without trusting you or us.
              </p>
              <div className="mk-hero-actions">
                <Link href="/auth/sign-up" className="btn mk-btn-light">
                  Start free <IconArrowRight size={16} />
                </Link>
                <a href="#playground" className="btn mk-btn-outline-light">
                  Try to break a receipt
                </a>
              </div>
              <div className="mk-hero-proof">
                <span><IconCheck size={16} /> RFC 9162 Merkle log</span>
                <span><IconCheck size={16} /> Ed25519 signed checkpoints</span>
                <span><IconCheck size={16} /> Verifiable offline</span>
              </div>
            </div>
            <HeroReceipt />
          </div>
        </section>

        {/* --------------------------------------------------------- stats */}
        <div className="mk-stats">
          <div className="mk-container">
            <LiveStats />
          </div>
        </div>

        {/* ------------------------------------------------------- problem */}
        <section className="mk-section">
          <div className="mk-container">
            <Reveal>
              <div className="mk-head">
                <span className="mk-kicker">The problem</span>
                <h2>Today&apos;s decision records can&apos;t be trusted</h2>
                <p>When a decision matters most, its record is the weakest link.</p>
              </div>
            </Reveal>
            <div className="mk-cards">
              {PROBLEMS.map((p, i) => (
                <Reveal key={p.title} delay={i * 90}>
                  <article className="mk-card">
                    <span className="mk-icon"><p.icon /></span>
                    <h3>{p.title}</h3>
                    <p>{p.text}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* -------------------------------------------------- how it works */}
        <section className="mk-section mk-section-tint" id="how-it-works">
          <div className="mk-container">
            <Reveal>
              <div className="mk-head">
                <span className="mk-kicker">How it works</span>
                <h2>Built on the standard that secures the web</h2>
                <p>No new cryptography: the same Merkle log design that keeps web certificates honest, applied to decisions.</p>
              </div>
            </Reveal>
            <Reveal>
              <HowItWorks />
            </Reveal>
          </div>
        </section>

        {/* ---------------------------------------------------- playground */}
        <section className="mk-section" id="playground">
          <div className="mk-container">
            <Reveal>
              <div className="mk-head">
                <span className="mk-kicker">Try it</span>
                <h2>Try to break a real receipt</h2>
                <p>This is the newest decision in the public demo log. Tamper with it and watch which check catches you.</p>
              </div>
            </Reveal>
            <Reveal>
              <Playground />
            </Reveal>
          </div>
        </section>

        {/* ----------------------------------------------------- use cases */}
        <section className="mk-section mk-section-tint">
          <div className="mk-container">
            <Reveal>
              <div className="mk-head">
                <span className="mk-kicker">Who it&apos;s for</span>
                <h2>For decisions that get challenged</h2>
                <p>Anywhere an automated decision can be disputed by a customer, an auditor or a regulator.</p>
              </div>
            </Reveal>
            <div className="mk-cards">
              {USE_CASES.map((u, i) => (
                <Reveal key={u.title} delay={(i % 3) * 90}>
                  <article className="mk-card">
                    <span className={`mk-icon ${u.accent ? "mk-icon-accent" : ""}`}><u.icon /></span>
                    <h3>{u.title}</h3>
                    <p>{u.text}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------- developers */}
        <section className="mk-section">
          <div className="mk-container mk-steps" style={{ alignItems: "center" }}>
            <Reveal>
              <div className="mk-head" style={{ marginBottom: 0 }}>
                <span className="mk-kicker">For developers</span>
                <h2>One call where the decision becomes final</h2>
                <p>Record the decision, store the receipt next to it, and you are done. Retries are safe with your own entry id, and the SDK backs off on rate limits.</p>
                <div className="mk-hero-actions" style={{ marginTop: 24 }}>
                  <Link href="/integrations" className="btn btn-primary">Read the docs</Link>
                  <Link href="/dashboard" className="text-link">Get an API key →</Link>
                </div>
              </div>
            </Reveal>
            <Reveal delay={120}>
              <CodeTabs />
            </Reveal>
          </div>
        </section>

        {/* ------------------------------------------------------- pricing */}
        <section className="mk-section mk-section-tint">
          <div className="mk-container">
            <Reveal>
              <div className="mk-head">
                <span className="mk-kicker">Pricing</span>
                <h2>Pay for the decisions you record</h2>
                <p>Start free. Design partners pilot Growth at no cost for six weeks.</p>
              </div>
            </Reveal>
            <div className="mk-price-grid">
              {PLANS.map((p, i) => (
                <Reveal key={p.name} delay={i * 90}>
                  <article className={`mk-price ${p.featured ? "mk-price-featured" : ""}`}>
                    <h3>{p.name}</h3>
                    <div className="mk-price-amount">{p.price}</div>
                    <div className="mk-price-sub">{p.sub}</div>
                    <ul>
                      {p.features.map((f) => (
                        <li key={f}><IconCheck size={16} /> {f}</li>
                      ))}
                    </ul>
                    <Link href={p.href} className={`btn btn-full ${p.featured ? "mk-btn-light" : "btn-primary"}`}>
                      {p.cta}
                    </Link>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------------- cta */}
        <section className="mk-section">
          <div className="mk-container">
            <Reveal>
              <div className="mk-cta">
                <div>
                  <h2>Run a six-week pilot</h2>
                  <p>Wrap one real decision flow, verify receipts with your auditors, then decide. Free on the Growth plan.</p>
                </div>
                <div className="mk-hero-actions">
                  <Link href="/pricing#pilot-form" className="btn mk-btn-light">Request a pilot</Link>
                  <Link href="/log" className="btn mk-btn-outline-light">See the live log</Link>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>
    </LiveLogProvider>
  );
}
