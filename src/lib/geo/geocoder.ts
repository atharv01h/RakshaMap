/**
 * @file India-scoped geocoding and reverse geocoding using D1 local index + Photon/Nominatim.
 * Respects OpenStreetMap Nominatim 1 req/s policy and Photon fair-use limits.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { executeSql } from "@/lib/db/client";
import { checkRateLimit } from "@/lib/quota/guard";

export interface GeocodeCandidate {
  id: string;
  label: string;
  sublabel: string;
  lat: number;
  lng: number;
  entityType: "state" | "city" | "place";
  entityId?: string;
  stateId?: string;
  pinCode?: string;
  source: "rakshamap_db" | "photon_osm" | "nominatim_osm";
}

export async function searchIndiaLocations(query: string): Promise<GeocodeCandidate[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const results: GeocodeCandidate[] = [];
  const like = `%${q.toLowerCase()}%`;

  const stateHits = await executeSql<{
    id: string;
    name: string;
    code: string;
    capital: string | null;
    centroid_lat: number;
    centroid_lng: number;
  }>(
    `SELECT id, name, code, capital, centroid_lat, centroid_lng FROM states
     WHERE lower(name) LIKE ? OR lower(code) LIKE ? LIMIT 5`,
    [like, like]
  );

  for (const s of stateHits.rows) {
    results.push({
      id: `state:${s.id}`,
      label: s.name,
      sublabel: `State / UT (${s.code})${s.capital ? ` • Capital: ${s.capital}` : ""}`,
      lat: s.centroid_lat,
      lng: s.centroid_lng,
      entityType: "state",
      entityId: s.id,
      stateId: s.id,
      source: "rakshamap_db",
    });
  }

  const cityHits = await executeSql<{
    id: string;
    state_id: string;
    name: string;
    pin_code_prefix: string | null;
    centroid_lat: number;
    centroid_lng: number;
  }>(
    `SELECT id, state_id, name, pin_code_prefix, centroid_lat, centroid_lng FROM cities
     WHERE lower(name) LIKE ? OR pin_code_prefix LIKE ? LIMIT 6`,
    [like, `${q.slice(0, 3)}%`]
  );

  for (const c of cityHits.rows) {
    results.push({
      id: `city:${c.id}`,
      label: c.name,
      sublabel: `City${c.pin_code_prefix ? ` • PIN ${c.pin_code_prefix}xxx` : ""}`,
      lat: c.centroid_lat,
      lng: c.centroid_lng,
      entityType: "city",
      entityId: c.id,
      stateId: c.state_id,
      source: "rakshamap_db",
    });
  }

  // Enrich with Photon (OSM) for streets, towns, villages, and full 6-digit PIN codes
  if (results.length < 6 && checkRateLimit("photon_search", 25, 60_000).allowed) {
    try {
      const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
        `${q}, India`
      )}&limit=6&bbox=68.1,6.5,97.4,37.1`;
      const res = await fetch(photonUrl, {
        headers: { "User-Agent": "RakshaMap-India/1.0 (+https://github.com/atharv01h/RakshaMap)" },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          features?: Array<{
            geometry?: { coordinates?: [number, number] };
            properties?: {
              osm_id?: number;
              name?: string;
              city?: string;
              state?: string;
              district?: string;
              postcode?: string;
              street?: string;
            };
          }>;
        };
        for (const f of data.features ?? []) {
          const coords = f.geometry?.coordinates;
          const p = f.properties;
          if (!coords || !p) continue;
          const label = p.name || p.street || p.city || p.postcode;
          if (!label) continue;
          results.push({
            id: `osm:${p.osm_id ?? `${coords[1].toFixed(4)},${coords[0].toFixed(4)}`}`,
            label,
            sublabel: [p.district, p.city, p.state, p.postcode].filter(Boolean).join(", ") || "India (OSM)",
            lat: coords[1],
            lng: coords[0],
            entityType: "place",
            pinCode: p.postcode,
            source: "photon_osm",
          });
        }
      }
    } catch {
      // Gracefully return local DB matches if external geocoder times out
    }
  }

  return results.slice(0, 10);
}

export async function reverseGeocodeIndia(lat: number, lng: number): Promise<{
  state: { id: string; name: string; code: string } | null;
  nearestCity: { id: string; name: string; distanceKm: number } | null;
  streetOrLocality: string | null;
  districtName: string | null;
  pinCode: string | null;
  osmRoadType: string | null;
  litTag: "yes" | "no" | "unknown";
  hasSidewalk: boolean;
}> {
  // Match containing state bbox in D1 first
  const statesRes = await executeSql<{
    id: string;
    name: string;
    code: string;
    centroid_lat: number;
    centroid_lng: number;
  }>(
    `SELECT id, name, code, centroid_lat, centroid_lng FROM states
     WHERE min_lat <= ? AND max_lat >= ? AND min_lng <= ? AND max_lng >= ?`,
    [lat, lat, lng, lng]
  );

  let matchedState: { id: string; name: string; code: string } | null = null;
  if (statesRes.rows.length === 1) {
    const s = statesRes.rows[0]!;
    matchedState = { id: s.id, name: s.name, code: s.code };
  } else if (statesRes.rows.length > 1) {
    // Pick nearest centroid among overlapping envelopes
    let bestDist = Infinity;
    for (const s of statesRes.rows) {
      const d = Math.hypot(s.centroid_lat - lat, s.centroid_lng - lng);
      if (d < bestDist) {
        bestDist = d;
        matchedState = { id: s.id, name: s.name, code: s.code };
      }
    }
  }

  // Nearest indexed city within ~0.35 deg (~38 km)
  const cityRes = await executeSql<{
    id: string;
    name: string;
    centroid_lat: number;
    centroid_lng: number;
  }>(
    `SELECT id, name, centroid_lat, centroid_lng FROM cities
     WHERE centroid_lat BETWEEN ? AND ? AND centroid_lng BETWEEN ? AND ?`,
    [lat - 0.35, lat + 0.35, lng - 0.35, lng + 0.35]
  );

  let nearestCity: { id: string; name: string; distanceKm: number } | null = null;
  for (const c of cityRes.rows) {
    const approxKm = Math.hypot((c.centroid_lat - lat) * 111, (c.centroid_lng - lng) * 102);
    if (!nearestCity || approxKm < nearestCity.distanceKm) {
      nearestCity = { id: c.id, name: c.name, distanceKm: Number(approxKm.toFixed(1)) };
    }
  }

  let streetOrLocality: string | null = null;
  let districtName: string | null = null;
  let pinCode: string | null = null;
  let osmRoadType: string | null = null;
  let litTag: "yes" | "no" | "unknown" = "unknown";
  let hasSidewalk = false;

  if (checkRateLimit("photon_reverse", 25, 60_000).allowed) {
    try {
      const res = await fetch(
        `https://photon.komoot.io/reverse?lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}`,
        {
          headers: { "User-Agent": "RakshaMap-India/1.0 (+https://github.com/atharv01h/RakshaMap)" },
          signal: AbortSignal.timeout(3000),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          features?: Array<{
            properties?: {
              name?: string;
              street?: string;
              locality?: string;
              district?: string;
              county?: string;
              postcode?: string;
              osm_key?: string;
              osm_value?: string;
            };
          }>;
        };
        const p = data.features?.[0]?.properties;
        if (p) {
          streetOrLocality = p.street || p.name || p.locality || null;
          districtName = p.district || p.county || null;
          pinCode = p.postcode || null;
          if (p.osm_key === "highway" && p.osm_value) {
            osmRoadType = p.osm_value;
          }
        }
      }
    } catch {
      // Fall back to Nominatim below
    }
  }

  // Fallback to Nominatim (1 req/s rate limit) when Photon didn't return street/road details
  if ((!streetOrLocality || !osmRoadType) && checkRateLimit("nominatim_reverse", 1, 1100).allowed) {
    try {
      const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(
        5
      )}&lon=${lng.toFixed(5)}&zoom=17&extratags=1`;
      const res = await fetch(nomUrl, {
        headers: {
          "User-Agent": "RakshaMap-India/1.0 (+https://github.com/atharv01h/RakshaMap)",
        },
        signal: AbortSignal.timeout(3500),
      });
      if (res.ok) {
        const nom = (await res.json()) as {
          category?: string;
          type?: string;
          name?: string;
          address?: {
            road?: string;
            neighbourhood?: string;
            suburb?: string;
            city_district?: string;
            state_district?: string;
            county?: string;
            postcode?: string;
          };
          extratags?: {
            lit?: string;
            sidewalk?: string;
          };
        };
        const addr = nom.address;
        streetOrLocality =
          streetOrLocality ||
          addr?.road ||
          nom.name ||
          addr?.neighbourhood ||
          addr?.suburb ||
          null;
        districtName =
          districtName || addr?.state_district || addr?.city_district || addr?.county || null;
        pinCode = pinCode || addr?.postcode || null;
        if (!osmRoadType && nom.category === "highway" && nom.type) {
          osmRoadType = nom.type;
        }
        if (nom.extratags?.lit === "yes") litTag = "yes";
        else if (nom.extratags?.lit === "no") litTag = "no";
        if (nom.extratags?.sidewalk && nom.extratags.sidewalk !== "no" && nom.extratags.sidewalk !== "none") {
          hasSidewalk = true;
        }
      }
    } catch {
      // Optional enrichment
    }
  }

  return {
    state: matchedState,
    nearestCity,
    streetOrLocality,
    districtName,
    pinCode,
    osmRoadType,
    litTag,
    hasSidewalk,
  };
}

