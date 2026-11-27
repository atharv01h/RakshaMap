# Database Architecture (Cloudflare D1 / SQLite)

Creator: **Atharv Hatwar** ([github.com/atharv01h](https://github.com/atharv01h))

## Tables (`drizzle/migrations/0001_initial.sql`)

All 21 domain tables plus `schema_migrations` are defined in `src/lib/db/schema.ts`:
- Geography: `states`, `districts`, `cities`, `geographical_areas`, `street_segments`
- Crime & Risk: `crime_sources`, `crime_incidents`, `crime_statistics`, `spatial_cells`, `safety_score_versions`, `safety_assessments`
- Environmental & Community: `environmental_observations`, `community_reports`, `moderation_queue`, `official_advisories`
- Ingestion & Quality: `data_ingestion_jobs`, `data_quality_logs`
- Platform & Security: `user_preferences`, `administrators`, `audit_logs`, `application_settings`

## Query Optimization & Free-Tier Protection

- Spatial queries filter on indexed `min_lat, max_lat, min_lng, max_lng` and `h3_index` (`h3_res6`, `h3_res7`, `h3_res8`, `h3_res9`) rather than full table scans.
- `src/lib/quota/guard.ts` tracks estimated daily rows read/written against Cloudflare D1's 5M reads / 100K writes per day free limits and fails safely before exhausting quota.
- All queries use parameterized placeholders (`?`).
- Export/backup via Wrangler: `npx wrangler d1 export rakshamap-india-db --remote --output=backup.sql`.

