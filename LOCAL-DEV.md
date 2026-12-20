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

## API
| Route | |
|---|---|
| `GET /api/log` | latest root, checkpoint, recent entries (no user data) |
| `POST /api/log` | append (signed-in), returns a receipt |
| `GET /api/log/proof/:entry_id` | receipt + live checks |
| `POST /api/verify` | `{entry_id}` or a receipt JSON |
| `GET /api/log/public-key` | keys to pin for offline verification |
| `GET /api/export/dsa` | statement-of-reasons style export |

## Known gaps (next)
- Loads the full log per request (fine for thousands of entries, not millions) - add stored tree nodes.
- Signing key is an env var - move to a KMS/HSM.
- No API keys / SDK yet (session cookie only); no multi-tenant logs.
- No independent witness co-signing yet.
- `services/core-api` (Rust) still has the OLD algorithm and no `main`; the TypeScript package is the source of truth.
