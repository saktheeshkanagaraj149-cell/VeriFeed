# VeriFeed - local development (current state)

## Run
```
npm install            # from the repo root (workspaces; do NOT also install inside apps/web)
npm test               # core crypto tests (RFC 6962 vectors, proofs, forgery cases)
npm run dev            # http://localhost:3000
```
Needs `apps/web/.env.local` (see `apps/web/.env.example`). Node 22+.

## How it works now
- **Log**: entries are SHA-256 commitments over canonical JSON, hash-chained, and stored as
  leaves of an RFC 9162 Merkle tree in Postgres (`vf_log_entries`). Appends are serialised
  with a Postgres advisory lock.
- **Checkpoints**: every append signs `(origin, tree_size, root)` with the Ed25519 key from
  `CHECKPOINT_SIGNING_KEY`, stored in `vf_checkpoints`.
- **Receipts** (`verifeed.receipt.v1`): entry + inclusion proof + signed checkpoint. Verifiable
  offline with the log public key (`GET /api/log/public-key`).
- **Verification** (`/api/verify`, `/api/log/proof/:id`): commitment, inclusion, signature by a
  *trusted* key, presence in the live log, and consistency with the latest checkpoint.
- **Auth**: Better Auth, users stored in Postgres (`vf_user`, `vf_session`, ...).
- All tables are prefixed `vf_`; nothing else in the shared database is touched.

## Customers, logs and API keys
- Each customer gets a **private log** (tenant) with its own Merkle tree and checkpoints;
  origin `<VERIFEED_LOG_ORIGIN>/<slug>`. The website feed is the public **demo** log.
- Create logs and keys at **/dashboard** (sign in first). Keys look like `vf_live_...`, are
  shown once, stored only as SHA-256 hashes, have scopes `append` / `read`, can be revoked.

## API
| Route | Auth | |
|---|---|---|
| `POST /api/v1/entries` | key: append | record a decision, returns a receipt |
| `GET /api/v1/entries` | key: read | list your log |
| `GET /api/v1/entries/:id` | key: read | fresh receipt + live checks |
| `GET /api/v1/logs/:slug/checkpoint` | public | latest signed checkpoint |
| `GET /api/v1/logs/:slug/consistency?from=N` | public | proof the log only grew since size N |
| `POST /api/verify` | public | verify any receipt JSON (log found by its origin) |
| `GET /api/log/public-key` | public | keys to pin for offline verification |
| `GET/POST /api/log`, `GET /api/log/proof/:id` | public / login | demo log used by the website |
| `GET /api/export/dsa` | optional key | statement-of-reasons export (your log with a key, else demo) |
| `/api/tenants...` | login | dashboard: logs and keys |

## SDK (`packages/sdk`)
```ts
const vf = new VeriFeed({ apiKey: process.env.VERIFEED_API_KEY!, baseUrl: "http://localhost:3000" });
const receipt = await vf.record({ action_type: "AIDecision", model_version: "credit-v3", policy_reason: "DTI > 45%" });
await vf.verifyOffline(receipt);           // commitment + inclusion + trusted signature, locally
await vf.verifyStillInLog(receipt, "acme"); // consistency: history not rewritten
```
Run the example: `cd packages/sdk && VERIFEED_API_KEY=... VERIFEED_LOG=<slug> npm run example`.
The SDK imports the core from source (Node 22 type stripping); it needs a build step before publishing.

## Plans, metering and rate limits
| Plan | Decisions / month | Over the limit | API requests / min / key |
|---|---|---|---|
| Starter (`free`, default) | 10,000 | refused with HTTP 402 | 120 |
| Growth (`growth`) | 500,000 included | accepted, counted as overage | 1,200 |
| Enterprise (`enterprise`) | unlimited | n/a | 6,000 |

- **Metering**: daily counters per log (`vf_usage`: `entries`, `api_calls`). Decisions are counted inside
  the append transaction under the log lock, so counts are exact and refused writes never enter the log.
- **Rate limits**: fixed one-minute windows in Postgres (`vf_rate_limits`), shared by all server instances.
  Per API key (by plan), per IP on public endpoints (60/min), per user for website demo writes (10/min),
  5 sales leads per IP per hour, and Better Auth sign-in/sign-up throttling. Responses carry
  `X-RateLimit-*` headers; 429s carry `Retry-After`.
- **Usage**: `GET /api/v1/usage` (key: read), the dashboard usage panel, `vf.usage()` in the SDK.
  The SDK retries 429s after `Retry-After` (2 retries) and exposes `err.isQuotaExceeded` for 402.
- **Change a customer plan** (operator): `npm run plan -- list`, `npm run plan -- set <slug> growth`.
- **Appends are O(log n)**: each log keeps its Merkle frontier in `vf_log_state`; writes no longer
  load the whole log, and queue in-process so waiting writers do not hold DB connections.

## Known gaps (next)
- Proof lookups and verification still load the full log (writes and listing do not) - store tree nodes next.
- Signing key is an env var - move to a KMS/HSM.
- No payment integration: plans are changed by the operator script; invoices are manual.
- Client IP comes from x-forwarded-for, which is only trustworthy behind a proxy that sets it (e.g. Vercel).
- Logs can only have one owner (no team members/roles yet).
- Dashboard uses a browser prompt for key names (crude).
- No independent witness co-signing yet.
- `services/core-api` (Rust) still has the OLD algorithm and no `main`; the TypeScript package is the source of truth.
