# Vercel & Cloudflare D1 Deployment Guide

Creator: **Atharv Hatwar** ([github.com/atharv01h](https://github.com/atharv01h))

## Step 1: Create Free Cloudflare Account & D1 Database
1. Sign up for a free Cloudflare account (no credit card required for Workers/D1 Free).
2. Install Wrangler locally (`npx wrangler login`) or use the Cloudflare Dashboard:
   ```bash
   npx wrangler d1 create rakshamap-india-db
   ```
3. Copy the returned `database_id` and your `Account ID` from the Cloudflare dashboard.

## Step 2: Apply D1 Migrations & Seed Verified Baseline Data
Apply the SQL migration directly to your remote Cloudflare D1 database:
```bash
npx wrangler d1 execute rakshamap-india-db --remote --file=./drizzle/migrations/0001_initial.sql
```
Then, with `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID`, and `CLOUDFLARE_API_TOKEN` set in `.env.local`:
```bash
npm run db:seed
```

## Step 3: Choose D1 Connection Mode (REST API or Secure Worker Gateway)
- **Option A (Direct Cloudflare D1 REST API)**: Create a restricted Cloudflare API Token with *Account -> D1 -> Edit* permission only. Set `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID`, and `CLOUDFLARE_API_TOKEN`.
- **Option B (Lower-Latency Cloudflare Worker Gateway — Recommended)**:
  1. Update `database_id` in `workers/d1-gateway/wrangler.toml`.
  2. Set secret: `npx wrangler secret put D1_GATEWAY_TOKEN --config workers/d1-gateway/wrangler.toml`
  3. Deploy: `npx wrangler deploy --config workers/d1-gateway/wrangler.toml`
  4. Set `D1_GATEWAY_URL` and `D1_GATEWAY_TOKEN` in Vercel.

## Step 4: Generate Admin Credentials
Generate a scrypt password hash locally (never commit the hash or password):
```bash
node scripts/hash-password.mjs "YourStrongUniquePassword123!"
```
Generate random secrets for `ADMIN_SESSION_SECRET` and `INGESTION_CRON_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Step 5: Push to GitHub & Import into Vercel
1. Push this repository to GitHub (`git push origin main`).
2. Import the repository into Vercel (Hobby plan).
3. Add server-side environment variables in Vercel Project Settings (see `.env.example`):
   - `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID`, `CLOUDFLARE_API_TOKEN` (or `D1_GATEWAY_URL`, `D1_GATEWAY_TOKEN`)
   - `ADMIN_SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`
   - `INGESTION_CRON_SECRET`
   - Optional free keys: `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `DATA_GOV_IN_API_KEY`, `OPENROUTESERVICE_API_KEY`
4. Deploy on Vercel.

## Step 6: Verify Production Database & Enable Scheduled Ingestion
1. Check `https://<your-vercel-app>/api/health` and confirm `"ok": true` and `"mode": "d1_rest"` (or `"d1_gateway"`).
2. In your GitHub repository Secrets, add `RAKSHAMAP_APP_URL` and `INGESTION_CRON_SECRET` so `.github/workflows/scheduled-ingestion.yml` runs weekly within free quotas.

## Troubleshooting
- If `/api/health` shows `"mode": "unconfigured"`, verify D1 env vars are set for the Production environment in Vercel and redeploy.
- If `/routes` shows `"geodesic_fallback"`, add a free `OPENROUTESERVICE_API_KEY` (2,000 req/day, no credit card).

