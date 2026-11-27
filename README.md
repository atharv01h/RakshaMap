<p align="center">
  <img src="docs/images/rakshamap-banner.svg" alt="RakshaMap India – Navigate India with Confidence" width="100%" />
</p>

<h1 align="center">RakshaMap – Navigate India with Confidence</h1>

<p align="center">
  <strong>Open-source geographical public-safety awareness platform covering India</strong><br />
  Helping women, students, travellers, senior citizens, and the public inspect street readiness, time-of-day safety windows, verified NCRB statistics, local safety news, and emergency assistance — built 100% on free-tier infrastructure.
</p>

<p align="center">
  <a href="https://github.com/atharv01h">
    <img src="https://img.shields.io/badge/Designed%20%26%20Developed%20by-Atharv%20Hatwar-0f766e?style=for-the-badge&logo=github" alt="Designed and Developed by Atharv Hatwar" />
  </a>
  <img src="https://img.shields.io/badge/Next.js-15%20App%20Router-000000?style=for-the-badge&logo=nextdotjs" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/Database-Cloudflare%20D1-f38020?style=for-the-badge&logo=cloudflare" alt="Cloudflare D1" />
  <img src="https://img.shields.io/badge/Maps-MapLibre%20GL%20%2B%20OpenFreeMap-15803d?style=for-the-badge" alt="MapLibre GL JS" />
  <img src="https://img.shields.io/badge/License-Apache--2.0-blue?style=for-the-badge" alt="Apache-2.0 License" />
</p>

---

> **Safety Message by Atharv Hatwar:**
> *"Safety is not a privilege — it is every person's right. Trust your instincts, prefer well-lit active streets after sunset, keep national emergency 112 and a trusted contact one tap away, and always check local street lighting and verified crime context before stepping out."*
> — **Atharv Hatwar** ([github.com/atharv01h](https://github.com/atharv01h))

---

## Live Application Screenshots

### Interactive India 2D / 3D Street Safety Map (Desktop)
Highlights arterial/active corridors (**Green**), neighborhood residential streets (**Amber**), and quiet/service lanes (**Orange**) across India, with instant street-level readiness, WorldPop 2025 100m crowd density, 4 time-of-day windows, verified NCRB city/district/state statistics, local safety news RSS, and one-tap **SOS / 112**.

<p align="center">
  <img src="docs/screenshots/hero-map-desktop.png" alt="RakshaMap Interactive Street Safety Map Desktop" width="100%" />
</p>

### Mobile-First Experience & Statistics / Emergency Views

| Mobile Map & Bottom Sheet (`390×844`) | State & Metro Crime Statistics | Emergency Assistance (`112 / 1091`) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/map-mobile.png" alt="RakshaMap Mobile Safety Map" width="260" /> | <img src="docs/screenshots/statistics-desktop.png" alt="RakshaMap Verified NCRB Statistics" width="380" /> | <img src="docs/screenshots/emergency-desktop.png" alt="RakshaMap Emergency Helplines" width="380" /> |

---

## Key Features

- **Interactive 2D & 3D Map of India**: Built with MapLibre GL JS, OpenFreeMap vector tiles, AWS Open Data Terrarium 3D terrain DEM, and 3D building extrusions (distinguishing measured OSM `render_height` from estimated 12m defaults), with automatic fallback to lightweight 2D mode on low-memory or non-WebGL devices.
- **Street Readiness, "Busy vs. Silent" Crowd Context & Time-of-Day Windows**:
  - Combines **WorldPop Global2 R2025A (100m)** local population density, raw **OpenFreeMap** building/shop/transit vector-tile counts, **Nominatim/Overpass** road/lighting tags, and **astronomical local sunset time (IST)** to evaluate **Daytime (`06:00–18:00`)**, **Evening (`18:00–21:00`)**, **Night (`21:00–00:00`)**, and **Late Night (`00:00–05:00`)** readiness across any street in India.
- **Zero-Fabrication Verified Crime Intelligence**:
  - **All 36 States & Union Territories**: NCRB *Crime in India 2022* Table 1A.1 (General IPC) & Table 3A.1 (Crimes Against Women).
  - **All 19 NCRB Metropolitan Cities**: Table 1B.1 & Table 3B.1 city-level data.
  - **802 Verified Indian Districts**: Historical NCRB district breakdowns (Stalking, Sexual Harassment, Assault on Women, Public Transport Harassment, Theft, Robbery).
  - **Live Local Safety News**: Google News India RSS headlines with publisher, date, and direct link.
  - Strict separation between **Women's Safety**, **General Public Safety**, and **Environmental Infrastructure**, plus honest **Grey (`Insufficient reliable data`)** handling whenever official FIR statistics do not exist at street granularity.
- **Route Safety Comparison (`/routes`)**: Compares Walking, Cycling, and Driving alternatives via OpenRouteService free tier (with explicit Turf.js geodesic reference fallback when unconfigured—never relies on unrestricted public demo OSRM servers or claims a "guaranteed safest route").
- **Emergency SOS 112 & Nearby Facilities (`/emergency`)**: One-tap India helplines (`112`, `1091`, `181`, `108`, `1930`, `1098`, `14567`), local-device-only trusted contact option, GPS copy/share on explicit tap, and nearby police stations & hospitals.
- **Moderated Community Reporting (`/report`) & Admin Portal (`/admin`)**: Anonymous infrastructure/safety reports protected by Zod validation, PII/accusation filtering, H3 Res-8 duplicate detection, rate limiting, and Cloudflare Turnstile, plus scrypt + HMAC-protected moderation and CSV import tools.
- **PWA & Multilingual**: Installable Progressive Web App with offline fallback (`/offline`), English, Hindi (`हिन्दी`), and Marathi (`मराठी`), low-bandwidth mode, and reduced-motion support.

---

## System Architecture

```mermaid
flowchart LR
  User["Browser / PWA (Mobile & Desktop)"] --> NextUI["Next.js 15 App Router + MapLibre GL JS"]
  NextUI -->|Vector Tiles| OFM["OpenFreeMap (OSM) + AWS Terrarium DEM"]
  NextUI -->|API Routes| VercelAPI["Next.js Route Handlers (Zod + Rate Guard)"]
  VercelAPI -->|Parameterized SQL| D1["Cloudflare D1 / Worker Gateway (node:sqlite locally)"]
  VercelAPI -->|100m Density| WP["WorldPop v3 API (2025)"]
  VercelAPI -->|Street & Facilities| OSM["Nominatim + Overpass Mirrors"]
  VercelAPI -->|Live Headlines| News["Google News India RSS"]
  VercelAPI -->|Directions| ORS["OpenRouteService Free Tier"]
```

---

## Quick Start (Local Development)

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template (see DEPLOYMENT.md for optional cloud keys)
cp .env.example .env.local

# 3. Apply SQLite/D1 schema & seed verified NCRB baseline
npm run db:migrate
npm run db:seed

# 4. Run development server (uses built-in Node 24 node:sqlite locally)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Verification Commands

```bash
npm run typecheck   # Strict TypeScript check
npm run lint        # ESLint
npm test            # Vitest unit & integration suite (16 tests)
npm run test:e2e    # Playwright responsive & UI suite across 320px–1920px viewports
npm run build       # Production Next.js build
```

---

## Free-Tier Deployment (Vercel + Cloudflare D1)

RakshaMap is engineered to stay within free-tier quotas without requiring a credit card. Follow the complete step-by-step guide in [DEPLOYMENT.md](./DEPLOYMENT.md) to:
1. Create a free Cloudflare D1 database (`wrangler d1 create rakshamap-india-db`) and apply `drizzle/migrations/0001_initial.sql`.
2. Configure restricted Cloudflare D1 credentials (or deploy the low-latency Worker gateway in `workers/d1-gateway/`).
3. Import this repository into Vercel Hobby and add your server-side secrets.
4. Enable weekly scheduled ingestion via `.github/workflows/scheduled-ingestion.yml`.

---

## Documentation

| Document | Description |
| :--- | :--- |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Frontend, API, geospatial, and Indian boundary architecture |
| [DATABASE.md](./DATABASE.md) | 21-table Cloudflare D1 schema, H3 indexing, and backup commands |
| [DATA_SOURCES.md](./DATA_SOURCES.md) | Verified NCRB, WorldPop, OpenStreetMap, and news provenance |
| [SAFETY_METHODOLOGY.md](./SAFETY_METHODOLOGY.md) | Transparent scoring model (`v1.0.0-explainable`) & limitations |
| [FREE_TIER_LIMITS.md](./FREE_TIER_LIMITS.md) | Quotas and safeguards across Cloudflare, Vercel, and OSM APIs |
| [SECURITY.md](./SECURITY.md) & [PRIVACY.md](./PRIVACY.md) | CSP, scrypt/HMAC admin auth, Turnstile, DPDP 2023 alignment |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | Step-by-step Cloudflare D1 + Vercel + GitHub Actions setup |
| [PROJECT_STATUS.md](./PROJECT_STATUS.md) & [CONTINUATION.md](./CONTINUATION.md) | Current status, test results, and agent handover guide |

---

## Creator & License

**Designed and Developed by Atharv Hatwar**
- GitHub: [https://github.com/atharv01h](https://github.com/atharv01h)
- Repository: [https://github.com/atharv01h/RakshaMap](https://github.com/atharv01h/RakshaMap)
- License: [Apache-2.0](./LICENSE) — see [NOTICE](./NOTICE) and [AUTHORS.md](./AUTHORS.md) for full third-party data and open-source attributions.
