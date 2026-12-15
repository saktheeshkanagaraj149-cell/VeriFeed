# Vercel Deployment Notes - ModReceipt (VeriFeed)

## Project Information
- **Project Name**: `veri-feed`
- **Production URL**: `https://veri-feed.vercel.app`
- **GitHub Repository**: `https://github.com/saktheeshkanagaraj149-cell/VeriFeed.git`
- **Web App Directory**: `apps/web`

## Vercel Deployment Setup

### Step 1: Environment Variables
In **Vercel Dashboard → `veri-feed` → Settings → Environment Variables**, configure:

| Variable | Environment | Notes |
|----------|-------------|-------|
| `BETTER_AUTH_SECRET` | Production, Preview | Random 32+ byte secret (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | Production only | `https://veri-feed.vercel.app` (leave unset for Preview) |
| `GOOGLE_CLIENT_ID` | Production, Preview | Google OAuth 2.0 Web Client ID |
| `GOOGLE_CLIENT_SECRET` | Production, Preview | Google OAuth 2.0 Client Secret (rotate if previously exposed) |
| `NEXT_PUBLIC_SUPABASE_URL` | Production, Preview | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production, Preview | Supabase publishable/anon key |
| `DATABASE_URL` | Production, Preview | PostgreSQL connection string (URL-encode special characters in password) |
| `SUPABASE_PROJECT_REF` | Production, Preview | Supabase project ref |

### Step 2: Google Cloud Console OAuth URIs
In **Google Cloud Console → APIs & Services → Credentials**, configure:
- **Authorized JavaScript origins**:
  - `https://veri-feed.vercel.app`
  - `http://localhost:3000` (local dev)
- **Authorized redirect URIs**:
  - `https://veri-feed.vercel.app/api/auth/callback/google`
  - `http://localhost:3000/api/auth/callback/google` (local dev)

> Note: Keep the hyphen in `veri-feed.vercel.app` matching the Vercel project domain.

### Step 3: Deploy
Trigger a deployment from the Vercel Dashboard (**Deployments → Redeploy** / push to Git) or via `vercel --prod`.

## Endpoints
| Route | Description |
|-------|-------------|
| `/` | Home page with Google Sign-In and navigation |
| `/log` | Truth Feed submission UI |
| `/auth/sign-in`, `/auth/sign-up` | Authentication pages |
| `/api/auth/[...all]` | Better Auth handlers (including `/api/auth/ok` and `/api/auth/callback/google`) |
| `GET /api/log` | Returns Merkle root, tree size, and log entries |
| `POST /api/log` | Appends a new entry and returns Ed25519 checkpoint signature (requires auth) |
