# ModReceipt - Phase 1 Complete

## 📦 Project Overview

**ModReceipt** is a modular receipt verification platform built on the Vercel stack, focusing on transparent audit logs, authenticated entries, and hybrid cryptographic checkpoint signing.

---

## ✅ Phase 1: Core API & Scaffold (COMPLETE)

### Rust Core API (`services/core-api/`)
- **Transparency log** with append-only Merkle tree implementation using SHA-256
- **Hybrid Ed25519 + ML-DSA-44 checkpoint signing** (v1: Ed25519 only, ML-DSA-44 placeholder)
- **6/6 unit tests passing** reliably

#### Unit Tests (All Passing)
| Test | Description |
|------|-------------|
| `test_genesis_hash` | Genesis hash is 64 zeros |
| `test_append_and_merkle` | Single entry appending and merkle root |
| `test_multi_entry_merkle` | 5-entry Merkle tree |
| `test_inclusion_proof_seven_entries` | Inclusion proofs for indices 0 and 3 |
| `test_hybrid_checkpoint_signing` | Sign/verify roundtrip with empty ML-DSA-44 sig |
| `test_checkpoint_verification_integration` | End-to-end merkle root + checkpoint sig verification |

### Better Auth (`apps/web/better-auth.ts`)
- **Google OAuth** configuration ready
- Email/password authentication enabled
- Next.js App Router plugin integrated
- Redirects: `/` (sign in), `/sign-up` (registration)

### Shared TypeScript Schemas (`packages/shared/`)
| Exported Type | Description |
|--------------|-------------|
| `ActionType` | Enum of possible action types (AIModeration, PostCreated, etc.) |
| `ActorType` | Enum of actor types (AI, AdminPanel) |
| `LogEntry` | Full log entry structure with content commitment |
| `AdminSignature` | Admin signature structure |
| `CheckpointSignature` | Ed25519 + ML-DSA-44 checkpoint signature |
| `TransparencyLog` | The Merkle tree transparency log |
| `TransparencyLogError` | Error type for log operations |

### Git Repository
- All code committed to `https://github.com/saktheeshkanagaraj149-cell/VeriFeed.git`
- 9 commits covering the full Phase 1 development lifecycle
- `.gitignore` properly configured (node_modules, target/)

---

## 🏗️ Project Structure

```
VeriFeed/
├── apps/
│   └── web/                                    # Next.js App Router web app
│       ├── src/
│       │   ├── app/
│       │   │   ├── api/
│       │   │   │   └── log/route.tsx         # Truth feed API (auth-protected POST)
│       │   │   ├── auth/[[...]].tsx          # Better Auth callback route
│       │   │   ├── layout.tsx                 # Root layout for app router
│       │   │   ├── page.tsx                   # Home page
│       │   │   └── api/log/route.tsx          # API route handler
│       │   ├── better-auth.ts                 # Auth config with Google OAuth
│       │   ├── page.tsx                       # Root page
│       │   └── tsconfig.json                  # TypeScript config
│       ├── .env.local                         # Google OAuth credentials (local only)
│       ├── next.config.ts                     # Next.js config (appRouter default)
│       ├── package.json                       # Dependencies (better-auth, next, react)
│       └── .gitignore                        # node_modules/, target/
│
├── services/
│   └── core-api/                              # Rust transparency log workspace
│       ├── Cargo.toml                        # Dependencies (no sqlx)
│       ├── src/main.rs                       # Full Rust implementation + 6 tests
│       └── Cargo.lock                        # Auto-generated lock file
│
├── packages/
│   └── shared/                                # TypeScript shared schemas
│       ├── src/index.ts                     # Exported types
│       └── package.json                     # TS dev dependency
│
├── vercel.json                                # Vercel deployment configuration
├── README.md                                  # Project documentation
└── package.json                               # Root workspace deps
```

---

## 🚀 Getting Started

### Rust Core-API

```bash
cd services/core-api
cargo test          # Run 6/6 unit tests (all pass)
cargo build         # Build the binary
```

### Web Application

```bash
cd apps/web
npm install         # Install dependencies
npm run dev         # Start development server (next dev -> http://localhost:3000)
```

### Environment Variables

```bash
# Copy the example env file
cp .env.example .env.local

# Then edit .env.local with your actual credentials:
# GOOGLE_CLIENT_ID=your-client-id-from-google-cloud
# GOOGLE_CLIENT_SECRET=your-client-secret-from-google-cloud
```

**.env.example** contains placeholder values - never commit real credentials!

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

**Request Body:**
```json
{
  "action_type": "PostCreated",          // optional, defaults to PostCreated
  "actor_type": "AdminPanel",            // optional
  "policy_reason": "optional comment",   // optional
  "model_version": "optional version",   // optional
  "admin_signatures": []                 // optional
}
```

**Response:**
```json
{
  "success": true,
  "entry_id": "...",
  "commitment": "...",
  "checkpoint_sig": { "ed25519_pubkey", "sig", "mldsa44": "" },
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
- Next.js app router configuration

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

### Get Your Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Navigate to **APIs & Services → Credentials**
3. Click **Create Credentials → OAuth 2.0 Client ID**
4. Select **Web application**
5. **Authorized Javashire origins** (for browser-initiated flows):
   - `http://localhost:3000` (development)
   - `https://your-vercel-url.vercel.app` (production)
6. **Authorized redirect URIs** (for Google's callback):
   - `http://localhost:3000/api/auth/callback/google` (development)
   - `https://your-vercel-url.vercel.app/api/auth/callback/google` (production)
7. Click **Create** and note the **Client ID** and **Client Secret**

### Configure in Vercel

1. Go to [https://vercel.com/dashboard](https://vercel.com/dashboard)
2. Select your VeriFeed project
3. Navigate to **Settings** → **Environment Variables**
4. Add two new variables:
   - `GOOGLE_CLIENT_ID` = your client ID
   - `GOOGLE_CLIENT_SECRET` = your client secret
5. Click **Save**
6. Click **Deploy** → **Deploy Now**

---

## 📁 Project Status

### All Committees on GitHub ✅
- **9 commits** on master branch
- **All source code** pushed to remote
- **Git history** preserved and organized
- **No sensitive data** committed (credentials in `.env.local` only)

### Current Build Status
- **Rust core-api**: 6/6 tests passing ✅
- **Next.js app**: Build fixes applied (removed experimental appRouter, added layout) ✅
- **Vercel config**: Properly configured ✅
- **Google OAuth**: Credentials ready to be added to Vercel Dashboard ✅

---

## 🛠️ Development Commands

```bash
# Rust core-api
cd services/core-api
cargo test      # 6 tests, all passing
cargo build     # Build binary

# Web application
cd apps/web
npm install     # Install dependencies
npm run dev     # Start dev server (http://localhost:3000)

# Testing the auth flow
# 1. Visit http://localhost:3000
# 2. Click "Sign in with Google"
# 3. Complete Google consent screen
# 4. Test POST /api/log with auth session
```

---

## 🎯 Quick Start Checklist

- [x] Rust core-api: 6/6 tests passing
- [x] Better Auth + Google OAuth scaffolded
- [x] Merkle tree transparency log implemented
- [x] Hybrid Ed25519 checkpoint signing
- [x] TypeScript shared schemas exported
- [x] GitHub repository populated
- [x] Comprehensive README.md
- [x] Next.js build configuration fixed
- [ ] Add Google OAuth credentials to Vercel Dashboard
- [ ] Deploy to Vercel (`vercel --prod` or Dashboard)
- [ ] Test Google Sign-In flow
- [ ] Test truth feed form (POST /api/log)
- [ ] Verify merkle root generation (GET /api/log)

---

## 👥 Authors

- **Saktheesh Kanagaraj** - Initial Phase 1 implementation

---

## 🙏 Acknowledgments

- **Vercel** platform for deployment and hosting
- **Better Auth** for authentication infrastructure
- **ed25519-dalek** and **sha2** for Rust cryptography
- **Next.js** team for App Router framework
- **Google Cloud** for OAuth 2.0 identity provider
- **All contributors** and testers

---

## 📜 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

*Last updated: December 2026*
*Phase: 1 (Core API & Scaffold - Complete)*