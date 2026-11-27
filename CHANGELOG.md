# Changelog

## 1.0.0 — 2026-11-27
- Initial production-oriented open-source release by **Atharv Hatwar** ([github.com/atharv01h](https://github.com/atharv01h)).
- Implemented Cloudflare D1 / Drizzle schema (`0001_initial.sql`), local SQLite dev/test driver, and Worker D1 Gateway.
- Seeded all 36 Indian States/UTs, 17 major cities, and verified NCRB *Crime in India 2022* Table 3A.1 state-level records.
- Implemented explainable safety risk engine (`v1.0.0-explainable`) with strict Grey fallback for missing data.
- Built interactive MapLibre GL JS 2D & 3D India map with OpenFreeMap vector tiles, AWS Terrarium DEM terrain, 3D buildings, H3 cells, heatmaps, and WebGL fallback.
- Implemented `/statistics`, `/location`, `/routes`, `/emergency`, `/report`, `/advisories`, `/sources`, `/coverage`, `/methodology`, `/about`, `/creator`, `/settings`, `/privacy`, `/terms`, `/admin`, and `/offline`.
- Added PWA manifest & service worker, English/Hindi/Marathi translations, GitHub Actions CI + weekly ingestion, and full test suite.

