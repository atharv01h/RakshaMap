# Data Sources & Provenance

Creator: **Atharv Hatwar** ([github.com/atharv01h](https://github.com/atharv01h))

1. **National Crime Records Bureau (NCRB) — Crime in India (2022, Table 3A.1)**
   - Organization: Ministry of Home Affairs, Government of India (`https://ncrb.gov.in`)
   - Granularity seeded: State/UT-level (`2020`, `2021`, `2022` total cognizable crimes against women IPC+SLL; verified 2022 rates where published).
   - Precision constraint: Strictly marked `state`-level; never extrapolated to districts or streets.

2. **Open Government Data (OGD) Platform India (`https://data.gov.in`)**
   - License: Government Open Data License - India (GODL).
   - Adapter: `src/lib/ingestion/adapters/data-gov-in.ts` (requires free `DATA_GOV_IN_API_KEY`).

3. **OpenCity Civic Data Portal (`https://data.opencity.in`)**
   - License: CC-BY-4.0 / Source open license.

4. **OpenFreeMap & OpenStreetMap (`https://tiles.openfreemap.org`, `https://overpass-api.de`)**
   - License: ODbL 1.0 (`© OpenStreetMap contributors`). Used for vector base map, geocoding, and nearby police/hospital/streetlight infrastructure tags (kept strictly separate from crime stats).

5. **AWS Open Data Terrain Tiles (`elevation-tiles-prod`)**
   - License: Open data / Tilezen / Mapzen / SRTM / USGS attributions. Used for 3D terrain elevation.

6. **WorldPop Global2 R2025A (100 m Gridded Population)**
   - Endpoint: `https://api.worldpop.org/v3/population` (University of Southampton, CC-BY-4.0).
   - Used server-side to measure real 100m-grid local population density (`people/km²`) around any street in India for "eyes on the street" crowd context.

