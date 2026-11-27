# Free-Tier Limits & Quota Protection

Creator: **Atharv Hatwar** ([github.com/atharv01h](https://github.com/atharv01h))

| Service | Free Tier Limit | Credit Card? | RakshaMap Safeguard |
| :--- | :--- | :--- | :--- |
| **Cloudflare D1** | 5M row reads/day, 100K row writes/day, 5 GB storage | No | Indexed bbox + H3 queries, `src/lib/quota/guard.ts` 95% cutoff |
| **Vercel Hobby** | 100 GB bandwidth/mo, serverless execution within Hobby terms | No | Dynamic map imports, `s-maxage` caching, compact API payloads |
| **OpenFreeMap** | Unlimited public map views (best-effort); offline downloads capped per provider policy | No | Never bulk-caches vector tiles in SW |
| **AWS Open Terrain DEM** | Public open bucket (`elevation-tiles-prod`) | No | Loaded only when user enables 3D mode |
| **OpenStreetMap Overpass** | Fair-use public endpoint | No | 15-min H3 cell cache + rate limiter (10 req/min, 500/day) |
| **Photon / Nominatim** | Fair-use / Nominatim max 1 req/s | No | D1 local state/city search first + rate limiter |
| **OpenRouteService** | 2,000 directions/day | No | Quota counter + explicit geodesic fallback when key absent |
| **Cloudflare Turnstile** | Unlimited challenges (20 widgets/account) | No | Server-side verification on `/api/reports` |
| **GitHub Actions** | 2,000 CI minutes/mo (private), free public repos | No | Weekly ingestion schedule (`.github/workflows/scheduled-ingestion.yml`) |

