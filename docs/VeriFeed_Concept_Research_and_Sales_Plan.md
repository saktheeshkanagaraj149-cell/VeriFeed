# VeriFeed (ModReceipt Platform) — Project Concept, Competitive Research & Sales-Level Project Plan

> **Product:** VeriFeed — ModReceipt Platform  
> **Live Production App:** https://veri-feed.vercel.app  
> **Tech Stack (Observed in Production):** Next.js 15 (App Router), React 19, TypeScript, Better Auth v1.7 (Google OAuth + Email/Password), Supabase / PostgreSQL, `@verifeed/core-api` (Merkle Tree + Hybrid `Ed25519` & `ML-DSA-44` Checkpoint Signing), Vercel  

---

## 1. Executive Summary & Project Concept

### The Problem
Digital platforms, AI applications, and online communities make millions of automated and human moderation decisions every day (removing posts, labeling misinformation, issuing warnings/suspensions, or ranking sources). Today, these decisions live inside **mutable, opaque internal databases**:
- **Users** see arbitrary takedowns with no cryptographic proof of *when*, *why*, or *by whom* (AI vs. human panel) a decision was made.
- **Platforms** struggle to prove consistent, non-backdated enforcement to regulators (e.g., EU Digital Services Act Statement of Reasons) and enterprise customers.
- **AI Auditors & Fact-Checkers** cannot independently verify whether a moderation log was silently altered after the fact.

### The VeriFeed / ModReceipt Concept
**VeriFeed** turns content moderation and truth-feed actions into **tamper-evident, cryptographically verifiable receipts ("ModReceipts")** anchored in an append-only **Merkle Tree Transparency Log** with **post-quantum hybrid checkpoint signatures**.

Instead of *"trust our database"*, VeriFeed provides **"verify the math"**:
1. **Structured Audit Events (`LogEntry`):** Every moderation or truth-feed event records `entry_id`, `timestamp`, `action_type` (`AIModeration`, `AdminRemovePost`, `AdminMarkFalse`, `AdminIssueWarning`, `AdminIssueMute`, `AdminSuspend`, `PostCreated`, `PostCorrected`, `SourceVote`), `actor_type` (`AI` or `AdminPanel`), `content_commitment` (cryptographic commitment/hash without exposing private raw content), `policy_reason`, `model_version`, `admin_signatures`, and `prev_hash`.
2. **Append-Only Merkle Tree:** Each entry becomes a hashed leaf in a Merkle tree, producing a verifiable `merkle_root` and `tree_size` (`GET /api/log` and `POST /api/log`).
3. **Hybrid Classical + Post-Quantum Checkpoint Signing:** Every checkpoint root is signed with both **Ed25519** (fast, classical EdDSA) and **ML-DSA-44** (NIST FIPS 204 module-lattice post-quantum signature), protecting historical audit trails against both current tampering and future quantum forgery.

---

## 2. Current Implementation Audit (Baseline vs. Production Gaps)

Based on inspection of the deployed `veri-feed` production build (`dpl_HSUtuVEQd1AsF2t7u3gn68SbqsbU`) and Vercel project configuration:

| Layer | Currently Implemented | Production Gap to Close Next |
| :--- | :--- | :--- |
| **Web App & Routing** | Next.js 15 App Router (`src/apps/web`) with `/`, `/auth`, `/auth/sign-in`, `/auth/sign-up`, `/log`, `/api/log`, `/api/auth/[...all]`. | Basic unstyled HTML layout (`max-width: 840px`); sign-in/sign-up pages lack email/password forms and smooth UX; no public receipt verifier or roadmap view. |
| **Authentication** | Better Auth v1.7.30 configured in `src/apps/web/src/lib/auth.ts` with Google OAuth **and** `emailAndPassword` enabled, cookie session cache (`jwe`), `trustedOrigins` configured. | UI only exposed `GoogleSignInButton`; Email + Password login and Create Account flows were not rendered in UI. |
| **Cryptographic Core** | `@verifeed/core-api` implements `TransparencyLog`, `CheckpointSigner` (`ed25519_public_key`, `ed25519_sig`, `mldsa44_sig`), `genesis_hash`, and typed enums. | `src/apps/web/src/app/api/log/route.ts` stores `TransparencyLog` and `CheckpointSigner` in `globalThis` memory—cold starts or multi-region serverless functions reset state and keys. |
| **Database & Persistence** | Supabase project configured (`NEXT_PUBLIC_SUPABASE_URL`, `DATABASE_URL`, `SUPABASE_PROJECT_REF`). | Persist `TransparencyLog` leaves, Merkle nodes, and KMS/env-backed signing keys in PostgreSQL/Supabase instead of `globalThis`. |
| **CI/CD & Monorepo** | Latest Git deployment (`dpl_DkmZTun88wnvEBVucKZGJsi1pibe`) failed build with `Command "npm --prefix apps/web install" exited with 254` (`ENOENT`). | Fix Vercel build/install command or root directory to point to `src/apps/web` (matching the actual repo layout). |

---

## 3. Competitive & Standards Research (Similar Projects & Market Context)

VeriFeed sits at the intersection of **Transparency Logs**, **Content Provenance**, **AI Moderation APIs**, and **Regulatory Compliance**:

### 3.1 Comparable Technologies & Competitors

| Project / Company | Category | How It Works | How VeriFeed Compares / Differentiates |
| :--- | :--- | :--- | :--- |
| **Sigstore / Rekor & Google Trillian / Tessera** | Cryptographic Transparency Logs | Append-only Merkle tree logs for software supply-chain signatures (`Rekor`) and general verifiable logs (`Trillian` / `Tessera`), with witness cosigning and C2SP checkpoints. | Proves the transparency-log architecture at internet scale. **VeriFeed adapts this exact pattern specifically to AI & human content moderation actions** with moderation-native schemas (`ActionType`, `ActorType`, `policy_reason`, `model_version`). |
| **C2PA (Content Credentials) / Truepic** | Media Provenance | Embeds cryptographically signed manifests inside image/video/audio files at capture or generation time (Truepic provides secure capture SDKs and C2PA CAs). | C2PA tracks *where media came from*; **VeriFeed tracks *what happened to content during moderation & fact-checking*** (the missing "ModReceipt" layer after publication). |
| **Hive Moderation & Sightengine** | Reactive AI Moderation APIs | High-volume classifiers for NSFW, toxicity, deepfakes, and AI-generated media (Sightengine also reads C2PA/EXIF metadata). | Detectors produce probabilistic pass/fail scores. **VeriFeed pairs cleanly with them as the verifiable audit layer**—recording *which* model version flagged content, *which* policy applied, and *who* overrode it. |
| **ActiveFence / WebPurify / Checkstep** | Trust & Safety Operations | Moderation workflow queues, human-review SLAs, and policy tooling. | Enterprise T&S ops tools focus on internal queues; **VeriFeed adds external cryptographic proof & public/auditor verifiability**. |

### 3.2 Why Now? Key Market & Regulatory Drivers
1. **EU Digital Services Act (DSA):** Platforms must issue clear **Statements of Reasons** when moderating content and submit moderation data to transparency databases. Plain CSV exports require blind trust; Merkle-backed ModReceipts prove logs were neither backdated nor selectively omitted.
2. **EU AI Act (Synthetic Media & High-Risk Logging):** Requires traceability, logging of automated decisions, and transparency around AI-generated/manipulated content.
3. **Post-Quantum Cryptography Transition (NIST FIPS 204):** Combining `Ed25519` + `ML-DSA-44` (the smallest/fastest NIST FIPS 204 parameter set: 1,312-byte public key, 2,420-byte signature) future-proofs long-lived audit logs against retroactive quantum signature forgery ("harvest now, forge later") while retaining classical verification compatibility.

---

## 4. Sales-Level Go-to-Market & Commercial Project Plan

### 4.1 Value Proposition (Sales Pitch)
> **"Every AI moderation decision and human takedown generates a tamper-proof, post-quantum signed ModReceipt—giving platforms instant audit readiness, user appeal trust, and EU DSA / AI Act compliance in one API call."**

### 4.2 Ideal Customer Profiles (ICPs)
1. **AI-Native Social, UGC & Community Platforms:** Need to defend against claims of shadowbanning, bias, or silent censorship while using AI moderators.
2. **Marketplaces, Fintech & Trust-Critical Networks:** Need immutable audit trails for fraud flags, account suspensions, and dispute resolution.
3. **Fact-Checking Organizations & Newsrooms:** Need verifiable `PostCorrected` and `SourceVote` trails tied to cryptographic content commitments.
4. **Regulated Platforms under EU DSA / AI Act:** Need exportable, mathematically verifiable Statement-of-Reasons logs.

### 4.3 Packaging & Monetization Model (SaaS + Usage API)

| Tier | Target Buyer | Core Entitlements | Commercial Positioning |
| :--- | :--- | :--- | :--- |
| **Starter (Free / Sandbox)** | Indie devs, hackathons, OSS communities | Up to 10,000 signed ModReceipts/mo, Google + Email auth, public Truth Feed explorer, JSON API (`GET`/`POST /api/log`). | Self-serve adoption & viral "Verified by VeriFeed" receipt badge. |
| **Growth (\$199–\$499/mo)** | Growing UGC apps, AI startups, marketplaces | 500,000 receipts/mo, persistent Supabase/Postgres Merkle log, inclusion & consistency proof endpoints, webhook ingestion, team RBAC (`AdminPanel` vs `AI` keys). | Eliminates building custom audit cryptography in-house. |
| **Enterprise Compliance (Custom \$2,500+/mo)** | Regulated platforms, media orgs, large AI SaaS | Dedicated tenant Merkle logs, HSM/KMS-backed `Ed25519` + `ML-DSA-44` keys, external witness cosigning, EU DSA Statement-of-Reasons exports, SLA & SSO. | Audit-ready regulatory defense & post-quantum non-repudiation. |

### 4.4 90-Day Sales & Traction Motion
- **Weeks 1–4 (Product Demo Readiness):** Launch polished UI, Email + Google Auth, persistent Merkle storage, and a 1-click **Public Receipt Verifier** link (`veri-feed.vercel.app/verify/[entry_id]`) that prospects can test live in 30 seconds.
- **Weeks 5–8 (Design Partner Pilots):** Onboard 3–5 AI agent / community / marketplace teams via a drop-in TypeScript SDK (`@verifeed/sdk`) that wraps existing moderation webhooks.
- **Weeks 9–12 (Paid Conversion & Compliance Case Studies):** Publish verifiable transparency metrics and EU DSA compliance mapping from pilot customers to close first Growth/Enterprise contracts.

---

## 5. Next-Phase Technical & Product Roadmap (On-Page Plan)

### Phase 1 — Smooth UI, Complete Auth & Vercel Build Fix *(Current / Immediate)*
- **Unified Design System:** Modern glass/card surface UI, responsive navigation, trust-and-safety visual hierarchy, interactive live Merkle status badge, and on-page Next-Phase Roadmap section.
- **Complete Sign In & Create Account:** Render full Email + Password forms (`authClient.signIn.email` / `authClient.signUp.email`) alongside Google OAuth (`authClient.signIn.social`) on `/auth/sign-in` and `/auth/sign-up`, with inline validation, loading states, and error feedback.
- **Fix Git Build Pipeline:** Update Vercel build settings / `vercel.json` from `apps/web` to `src/apps/web` so Git pushes deploy cleanly.

### Phase 2 — Persistent Merkle Ledger & Key Management *(Weeks 2–3)*
- Replace `globalThis.__verifeedLog` in `/api/log` with **Supabase PostgreSQL** tables (`log_entries`, `merkle_nodes`, `checkpoints`).
- Store/load `Ed25519` + `ML-DSA-44` signing keys securely via KMS / encrypted environment secrets instead of ephemeral runtime key generation.
- Add pagination, filtering by `action_type` / `actor_type`, and deterministic canonical JSON serialization.

### Phase 3 — Cryptographic Proof & Public Receipt Verifier *(Weeks 4–5)*
- Implement `GET /api/log/proof/[entry_id]` returning **Merkle inclusion proofs** and `GET /api/log/consistency` returning **consistency proofs** between tree sizes.
- Build a public `/verify` page where any user, journalist, or regulator can paste an `entry_id` or receipt JSON and verify SHA-256 Merkle inclusion + `Ed25519` + `ML-DSA-44` signatures directly in the browser.

### Phase 4 — SDK, Webhooks & Moderation Integrations *(Weeks 6–8)*
- Publish `@verifeed/sdk` (TypeScript/Node) and REST API keys with scoped permissions (`AI` vs `AdminPanel`).
- Add one-click webhook connectors for **Hive Moderation**, **Sightengine**, **OpenAI Moderation**, and **C2PA** manifest hashes.
- Add multi-admin quorum co-signing (`admin_signatures[]`) for high-severity actions (`AdminSuspend`, `AdminRemovePost`).

### Phase 5 — Enterprise Compliance & Witness Network *(Weeks 9–12)*
- Add **EU DSA Statement of Reasons** JSON/CSV compliance export packs anchored to signed Merkle checkpoints.
- Support independent third-party **Witness Cosignatures** (C2SP checkpoint format) to prevent split-view log attacks.
- Tenant isolation, RBAC, SOC2 audit export, and usage-based billing.
