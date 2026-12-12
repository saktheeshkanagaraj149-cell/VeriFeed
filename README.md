# ModReceipt - Phase 1 Complete

**ModReceipt** is a modular receipt/verification platform built on the Vercel stack, focusing on transparent audit logs, authenticated entries, and hybrid cryptographic checkpoint signing.

---

## 📦 Phase 1: Core API & Scaffold (COMPLETE)

### ✅ Accomplished

- **Monorepo structure** scaffolded:
  - `apps/web/` - Next.js App Router with Better Auth
  - `services/core-api/` - Rust transparency log workspace
  - `packages/shared/` - TypeScript shared schemas
  - `contracts/` - (reserved for future API contracts)

- **Rust Transparency Log** (`services/core-api/`):
  - Append-only Merkle tree using SHA-256
  - `LogEntry` with content commitment hashing
  - `inclusion_proof()` / `verify_inclusion_proof()` for Merkle inclusion verification
  - `rebuild_merkle_root()` for tree recalculation
  - `CheckpointSigner` with Ed25519 signing (ML-DSA-44 placeholder for v1)
  - `verify_entry_checkpoint()` integrating Merkle root + signature verification

- **6/6 Unit Tests Passing**:
  - `test_genesis_hash` - Genesis hash is 64 zeros
  - `test_append_and_merkle` - Single entry appending
  - `test_multi_entry_merkle` - 5-entry Merkle tree
  - `test_inclusion_proof_seven_entries` - Inclusion proofs for index 0 and 3
  - `test_hybrid_checkpoint_signing` - Sign/verify roundtrip with empty ML-DSA-44
  - `test_checkpoint_verification_integration` - End-to-end Merkle root + sig check

- **Better Auth** (`apps/web/better-auth.ts`):
  - Google OAuth configuration ready
  - Email/password authentication enabled
  - Next.js App Router plugin integrated
  - Redirects: `/` (sign in), `/sign-up` (registration)

- **Shared TypeScript Schemas** (`packages/shared/`):
  - `ActionType`, `ActorType`, `LogEntry`, `AdminSignature`, `CheckpointSignature`
  - Exported from `packages/shared/src/index.ts`
  - TypeScript 5.5 dev dependency

- **No sqlx dependency** - focusing on crypto core for v1 (as decided in requirements)

- **Git Repository**:
  - All code committed to `https://github.com/saktheeshkanagaraj149-cell/VeriFeed.git`
  - 7 commits covering init, core-api restoration, gitignore fixes, auth scaffold, shared types, tests, and vercel config

---

## 🏗️ Project Structure

```
VeriFeed/
├── apps/
│   └── web/                    # Next.js App Router web app
│       ├── src/
│       │   ├── app/
│       │   │   ├── api/
│       │   │   │   └── log/route.tsx    # Truth feed API (auth-protected POST)
│       │   │   └── auth/[[...]].tsx     # Auth callback route
│       │   ├── auth/[[...]].tsx         # Better Auth config
│       │   ├── page.tsx                 # Home page
│       │   └── app/page.tsx             # Root page
│       ├── better-auth.ts             # Auth config with Google OAuth
│       ├── .env.example               # Environment variables template
│       ├── next.config.ts              # Next.js config (appRouter: true)
│       └── package.json                # Dependencies (better-auth, next, react)
│
├── services/
│   └── core-api/                 # Rust transparency log workspace
│       ├── Cargo.toml              # Dependencies (no sqlx)
│       ├── src/main.rs             # Full Rust implementation + 6 tests
│       └── Cargo.lock              # Auto-generated lock file
│
├── packages/
│   └── shared/                   # TypeScript shared schemas
│       ├── src/index.ts          # Exported types
│       └── package.json          # TS dev dependency
│
├── vercel.json                   # Vercel deployment config
├── .gitignore                    # node_modules/, target/
└── package.json                  # Root package (workspace deps)
```

---

## 🚀 Getting Started

### Prerequisites

- **Rust 1.100.1+** (for core-api)
- **Node.js 18+** (for web app)
- **Git** (for version control)
- **Google Cloud account** (for OAuth credentials)

### Rust Core-API

```bash
cd services/core-api
cargo test          # Run 6/6 unit tests
cargo build         # Build the binary
```

### Web Application

```bash
cd apps/web
npm install         # Install dependencies
npm run dev         # Start development server (next dev)
```

### Environment Variables

Copy `.env.example` to `.env` and fill in:

```bash
cp apps/web/.env.example apps/web/.env
```

`.env.example` contains:
- `GOOGLE_CLIENT_ID` - From Google Cloud Console
- `GOOGLE_CLIENT_SECRET` - From Google Cloud Console
- `DATABASE_URL` - PostgreSQL connection string (for future phases)
- `NODE_ENV` - development or production

---

## 📡 API Endpoints

### `GET /api/log`

Returns the current Merkle root and tree size:

```json
{
  "success": true,
  "tree_size": 7,
  "merkle_root": "...",
  "entry_count": 7
}
```

### `POST /api/log`

Authenticated endpoint to append a new log entry. Requires Better Auth session.

Body:
```json
{
  "action_type": "PostCreated",         // optional, defaults to PostCreated
  "actor_type": "AdminPanel",           // optional
  "policy_reason": "optional comment",  // optional
  "model_version": "optional version",  // optional
  "admin_signatures": []                // optional
}
```

Returns:
```json
{
  "success": true,
  "entry_id": "...",
  "commitment": "...",
  "checkpoint_sig": { ed25519 pubkey, sig, mldsa44: "" },
  "merkle_root": "...",
  "tree_size": 8,
  "user": "user@example.com"
}
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Rust Core** | `ed25519-dalek v2`, `sha2`, `serde`, `chrono`, `base64`, `rand` |
| **Web Framework** | Next.js 14 (App Router), React 18 |
| **Auth** | Better Auth with Google OAuth |
| **Merkle Tree** | SHA-256 hash-linked binary tree |
| **Deployment** | Vercel (functions + environment variables) |
| **Shared Types** | TypeScript 5.5 |

---

## 📋 Phase Roadmap

### Phase 1 ✅ (Complete)
- Core API Rust transparency log + 6/6 tests
- Better Auth Google OAuth scaffold
- Shared TypeScript schemas
- Git repository setup

### Phase 2 (Active)
- Google Sign-In UI component
- Truth feed form (POST to /api/log with auth)
- End-to-end flow: auth → post entry → merkle root → checkpoint sig
- Google OAuth credential setup in `.env` / Vercel

### Phase 3 (Pending)
- Vercel deployment with environment variables
- Custom domain configuration
- Production hardening
- Monitoring and analytics

---

## 🔐 Google OAuth Setup

To enable Google Sign-In:

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Navigate to **APIs & Services → Credentials**
3. Click **Create Credentials → OAuth 2.0 Client ID**
4. Select **Web application**
5. Authorized redirect URIs: `https://your-vercel-url/api/auth/callback/google`
6. Note the **Client ID** and **Client Secret**
7. Add to Vercel Dashboard: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
   OR add to local `apps/web/.env`

---

## 🧪 Testing

```bash
# Run Rust tests
cd services/core-api
cargo test          # 6 tests, all should pass

# Run web dev server
cd apps/web
npm run dev         # Visit http://localhost:3000
```

---

## 📦 Deployment

### Vercel CLI

```bash
vercel login          # Authenticate with Vercel
vercel                # Create preview deployment
vercel --prod         # Deploy to production
```

### Environment Variables in Vercel

Set these in the Vercel Dashboard → Settings → Environment Variables:

- `GOOGLE_CLIENT_ID` - Your Google OAuth client ID
- `GOOGLE_CLIENT_SECRET` - Your Google OAuth client secret
- `NODE_ENV` - `production` (auto-set by Vercel)

---

## 👥 Authors

- **Saktheesh Kanagaraj** - Initial Phase 1 implementation

---

## 🙏 Acknowledgments

- Vercel platform for deployment
- Better Auth for authentication infrastructure
- ed25519-dalek and sha2 for Rust cryptography
- Next.js team for App Router framework