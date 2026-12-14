# Vercel Deployment Notes - ModReceipt

## Project Information
- **Project Name**: `veri-feed` (already exists in saktheeshs-projects)
- **GitHub Repository**: `https://github.com/saktheeshkanagaraj149-cell/VeriFeed.git`
- **Latest Commit**: `1ba2f21` - Phase 2: Google Sign-In and truth feed form UI
- **Environment**: Production

## 🚫 Known Issues & Fixes

### Issue: Vercel CLI `vercel --prod` fails
**Error**: "Project names can be up to 100 characters long and must be lowercase..."

**Root Cause**: The `veri-feed` project exists but may have deployment cache issues or naming conflicts.

**Solution**: Use Vercel Dashboard instead of CLI.

---

## ✅ Solution: Vercel Dashboard Deployment

### Step 1: Add Environment Variables

1. Go to: [https://vercel.com/dashboard](https://vercel.com/dashboard)
2. Log in (account: saktheeshkanagaraj149-7994)
3. Click on project: **`veri-feed`**
4. Navigate to: **Settings** → **Environment Variables**
5. Click **Add Variable** and add:

| Variable | Value |
|----------|-------|
| `GOOGLE_CLIENT_ID` | `394585990550-ao6d2vlrd54qo93pub5ubksr31qrmgap.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | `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` |

6. Click **Save**

### Step 2: Add Authorized URIs (Google Cloud Console)

Ensure these are configured in Google Cloud Console:
- **Authorized JavaScript origins**: `https://verifeed.vercel.app`
- **Authorized redirect URIs**: `https://verifeed.vercel.app/api/auth/callback/google`

### Step 3: Deploy

1. Go to **veri-feed** project dashboard
2. Click **Deployments** → **Add New Deployment** → **Deploy Now**
3. Wait 1-2 minutes for build to complete
4. Visit live URL: `https://veri-feed.vercel.app`

---

## 📡 API Endpoints (After Deployment)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `GET /api/log` | GET | Returns merkle root and tree size |
| `POST /api/log` | POST | Adds new entry (requires auth) |

---

## 🧪 Test Credentials

**Google OAuth**:
- Client ID: `394585990550-ao6d2vlrd54qo93pub5ubksr31qrmgap.apps.googleusercontent.com`
- Client Secret: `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`

**Authorized URIs**:
- JavaScript origins: `https://verifeed.vercel.app`
- Redirect URIs: `https://verifeed.vercel.app/api/auth/callback/google`

---

## 📁 Project Structure (On GitHub)

```
11 commits on master:
* 1ba2f21 Phase 2: Add Google Sign-In button and truth feed form UI
* a4db8ae Update README.md with comprehensive Phase 1 documentation and status
* ee15dd8 Fix Next.js build: remove experimental appRouter, add layout, fix vercel.json, add .env.local
* 4e89095 Add comprehensive README.md for ModReceipt Phase 1
* 96bae04 Add vercel.json for deployment configuration
* c333d81 Add target/ to gitignore
* d1a0c31 ModReceipt Phase 1: core-api Rust transparency log + 7/7 unit tests restored
* 0bd0dbe Restore core-api tracking, fix gitignore
* 7f789d1 Add gitignore to exclude core-api from git tracking
* 8ffe65e ModReceipt Phase 1: Better Auth + Google OAuth, web app scaffold, shared types
* 2b65231 Add gitignore to exclude node_modules
```

---

## 🛠️ Troubleshooting

### If Deployment Fails Again:

1. **Check Vercel Dashboard logs** - look for specific error messages
2. **Verify environment variables** are set correctly (no typos)
3. **Ensure Google OAuth URIs** match exactly (including https:// prefix)
4. **Try "Redeploy"** from the Vercel dashboard (may fix cache issues)
5. **Contact Vercel support** if issue persists

### Common Issues:

| Issue | Fix |
|------|-----|
| "Invalid origin" error | Add `https://verifeed.vercel.app` to Authorized JavaScript origins in Google Cloud Console |
| "Missing redirect URI" | Add `https://verifeed.vercel.app/api/auth/callback/google` to Authorized redirect URIs |
| Build failure | Check Vercel logs for specific Next.js/Rust errors |
| 401 Unauthorized | Ensure Better Auth session is maintained; cookies must be enabled |

---

## 🎯 Expected Result After Successful Deployment

```
URL: https://veri-feed.vercel.app

Features:
├── Google Sign-In (redirects to Google OAuth consent screen)
├── Truth Feed form (POST /api/log with authenticated session)
├── View Merkle root (GET /api/log)
├── Hybrid Ed25519 + ML-DSA-44 checkpoint signatures
└── Transparent audit log with Merkle tree
```

---

## 📞 Quick Commands

### If you need to manually set env vars via CLI (after fixing project name):

```bash
# These commands may fail due to project name validation
# Instead use the Vercel Dashboard method described above

# Alternative: Set env vars via Vercel CLI (if project name issue is resolved)
vercel env add GOOGLE_CLIENT_ID production
vercel env add GOOGLE_CLIENT_SECRET production

# Or set multiple at once
vercel env set GOOGLE_CLIENT_ID "your-id" --environment production
vercel env set GOOGLE_CLIENT_SECRET "your-secret" --environment production
```

---

## ✅ Success Checklist

- [ ] Environment variables added in Vercel Dashboard
- [ ] Google OAuth Authorized URIs configured
- [ ] Deployment completes successfully
- [ ] Visit `https://veri-feed.vercel.app` loads
- [ ] Google Sign-In works
- [ ] Truth feed form POSTs successfully
- [ ] Merkle root displays correctly
- [ ] Checkpoint signatures verify