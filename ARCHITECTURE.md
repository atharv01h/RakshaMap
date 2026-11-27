# Architecture — RakshaMap India

Creator: **Atharv Hatwar** ([github.com/atharv01h](https://github.com/atharv01h))

## High-Level System Design

1. **Frontend (Next.js App Router + React 19 + TypeScript Strict)**
   - Dynamic client-only MapLibre GL JS (`src/components/map/IndiaSafetyMap.tsx`) renders OpenFreeMap vector tiles, AWS Terrarium 3D DEM terrain, 3D building extrusions, H3 hexagonal safety layers, and heatmaps.
   - Automatic WebGL & device-memory fallback switches to a responsive 2D list/card view when WebGL is unavailable or Low-Bandwidth mode is enabled.
   - Zustand (`src/store/useAppStore.ts`) stores locale (`en`/`hi`/`mr`), theme, safety mode, and local-only trusted contact preferences.
   - TanStack Query handles viewport spatial caching and request cancellation (`AbortController`).

2. **Backend APIs (Next.js Route Handlers on Vercel)**
   - `/api/map/viewport`: Bounding-box & H3-indexed queries (never scans or ships nationwide incident rows on load).
   - `/api/locations/search` & `/api/locations/inspect`: D1 local index + Photon OSM + Overpass API + Explainable Risk Engine (`src/lib/risk/engine.ts`).
   - `/api/routes/compare`: OpenRouteService free-tier directions + Turf.js geodesic fallback when `OPENROUTESERVICE_API_KEY` is unconfigured.
   - `/api/reports`: Zod-validated community submissions with PII regex rejection, H3 Res-8 duplicate detection, Turnstile verification, and rate limiting.
   - `/api/admin/*`: HMAC-signed HttpOnly cookie + scrypt password verification; zero default credentials.

3. **Database Layer (`src/lib/db/client.ts`)**
   - Production: **Cloudflare D1** via Worker Gateway (`D1_GATEWAY_URL`) or Cloudflare D1 REST API (`CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_D1_DATABASE_ID` + `CLOUDFLARE_API_TOKEN`).
   - Development / Automated Tests: Built-in Node 24 `node:sqlite` (`LOCAL_SQLITE_PATH`).
   - ORM: Drizzle ORM (`drizzle-orm/sqlite-proxy`) sharing one schema (`src/lib/db/schema.ts`) and SQL migration (`drizzle/migrations/0001_initial.sql`).

4. **Indian Geospatial Boundary Note**
   - OpenFreeMap derives base geometries from global OpenStreetMap data. RakshaMap scopes searches and bounding boxes to India (`[68.1, 6.5, 97.4, 37.1]`), documents Survey of India / Indian Geospatial policy considerations transparently, and recommends self-hosted modified boundary tiles for strict statutory distribution inside India.

