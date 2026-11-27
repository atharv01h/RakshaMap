# Project Status — RakshaMap India

Last Updated: 2026-11-27
Maintainer: Atharv Hatwar (`https://github.com/atharv01h`)

## Completed Features
- [x] Next.js App Router + TypeScript strict + Tailwind CSS + Motion + Zustand + TanStack Query
- [x] Centralized creator attribution (`src/config/creator.ts`) across UI, PWA, metadata, JSON-LD, and docs
- [x] Cloudflare D1 21-table SQL schema + migration runner + Worker D1 gateway + `node:sqlite` local fallback
- [x] Verified baseline seed: 36 Indian States/UTs (LGD & Census codes), 23 major cities (19 NCRB metro cities), verified NCRB 2022 Table 3A.1 + Table 1A.1 (all 36 States/UTs) + Table 1B.1 & 3B.1 (19 metros), and official national helplines
- [x] Street-level OpenStreetMap lighting/road highlighting (`/api/map/streets`) & 4-window time-of-day safety guide (`src/lib/risk/street-advisory.ts`)
- [x] Highlighted Safety Message & attribution by Atharv Hatwar across UI and source headers
- [x] Explainable statistical risk engine (`src/lib/risk/engine.ts`) with strict Grey missing-data handling
- [x] Modular ingestion adapters (`data.gov.in`, NCRB CSV parser & portal check, Overpass facilities)
- [x] Interactive 2D & 3D MapLibre GL JS map (OpenFreeMap, AWS Terrarium terrain, 3D buildings, H3 overlays, heatmap, WebGL 2D fallback)
- [x] All 16 application pages + PWA `/offline` + EN/HI/MR localization + Admin moderation/CSV portal
- [x] Security headers, CSP, scrypt + HMAC admin auth, Turnstile verification, rate limiting, PII filtering

## Test & Verification Results (2026-11-27)
- `npm run db:migrate && npm run db:seed`: Applied `0001_initial.sql`; seeded 36 states/UTs and 51 verified NCRB Table 3A.1 records.
- `npm run typecheck`: Passed (0 errors).
- `npm run lint`: Passed (0 errors, 0 warnings).
- `npm test` (Vitest): 3 test files, 14/14 tests passed (`risk-engine.test.ts`, `ingestion-security.test.ts`, `db-and-apis.test.ts`).
- `npm run build`: Passed (31 App Router routes compiled; `/` First Load JS 129 kB).
- `npm run ingest:run`: Executed cleanly; adapters skipped cleanly with `skipped_unavailable` without fabricating records.

## Known Limitations & Pending Live Credentials
- Production Cloudflare D1, Turnstile, `OPENROUTESERVICE_API_KEY`, and `DATA_GOV_IN_API_KEY` require user-owned free accounts (see `DEPLOYMENT.md`).
- District-level & street-level crime tables currently show Grey ("Insufficient reliable data") until verified local datasets are imported via Admin CSV or `data.gov.in`.
- Automated Lighthouse run against live Vercel URL must be executed after user deploys to Vercel.

