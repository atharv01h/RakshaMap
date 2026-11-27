# Continuation & Agent Handover Guide

This file enables any developer or coding agent (Codex, Antigravity, etc.) to resume work cleanly without rebuilding completed modules.

## Repository Architecture Summary
- **Database**: `drizzle/migrations/0001_initial.sql` & `src/lib/db/schema.ts`. Local development uses Node 24's built-in `node:sqlite` (`.rakshamap/local.db`) automatically when Cloudflare D1 env vars are unset.
- **Risk Engine**: `src/lib/risk/engine.ts` (`evaluateLocationSafety`) is pure TypeScript and unit-tested. Never relax the Grey missing-data invariant.
- **Map**: `src/components/map/IndiaSafetyMap.tsx` loaded via `next/dynamic` (`ssr: false`).
- **Required Credentials (Never Commit)**:
  - `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID`, `CLOUDFLARE_API_TOKEN` (or `D1_GATEWAY_URL` + `D1_GATEWAY_TOKEN`)
  - `ADMIN_SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`
  - `INGESTION_CRON_SECRET`, optional `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `OPENROUTESERVICE_API_KEY`, `DATA_GOV_IN_API_KEY`

## Exact Next Steps for Deployment or Extension
1. Run `npm run typecheck && npm test && npm run build` to verify local integrity.
2. Follow `DEPLOYMENT.md` to create the remote Cloudflare D1 database, apply `0001_initial.sql`, seed data, and deploy to Vercel.
3. To add district-level datasets, add an adapter under `src/lib/ingestion/adapters/` returning `NormalizedCrimeStat[]` with `geographicalPrecision: "district"` and verified source URLs.
4. To add a new Indian language, add a dictionary key in `src/lib/i18n/dictionaries.ts` and register the code in `src/config/app.ts`.

