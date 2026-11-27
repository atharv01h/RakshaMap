/**
 * @file OpenStreetMap Overpass API integration for real street lighting, road types,
 * pedestrian infrastructure, and nearby police/hospital facilities across all of India.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { latLngToCell } from "h3-js";
import { checkRateLimit, recordExternalApiCall } from "@/lib/quota/guard";
import type { StreetFeatureSnapshot } from "@/lib/risk/street-advisory";

export interface NearbyFacility {
  id: string;
  name: string;
  kind: "police" | "hospital" | "transit";
  lat: number;
  lng: number;
  distanceMeters: number;
  address?: string;
  phone?: string;
}

export interface EnvironmentalSummary {
  available: boolean;
  message: string;
  facilities: NearbyFacility[];
  streetlightTagCount: number;
  pedestrianInfraTagCount: number;
  transitNodeCount: number;
  streetSnapshot: StreetFeatureSnapshot;
  sourceAttribution: string;
  cachedAt: string;
}

const cellCache = new Map<string, { expiresAt: number; data: EnvironmentalSummary }>();
const streetGeoCache = new Map<string, { expiresAt: number; data: GeoJSON.FeatureCollection }>();

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const EMPTY_SNAPSHOT: StreetFeatureSnapshot = {
  streetName: null,
  highwayClass: null,
  litTag: "unknown",
  hasSidewalk: false,
  streetlampCount250m: 0,
  footwayCount250m: 0,
  activePoiCount400m: 0,
  transitCount600m: 0,
  nearestPoliceMeters: null,
  nearestHospitalMeters: null,
  approvedCommunityWarnings: 0,
};

const OVERPASS_MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

async function fetchOverpassWithMirrorFallback(query: string): Promise<Response | null> {
  for (const endpoint of OVERPASS_MIRRORS) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "RakshaMap-India/1.0 (+https://github.com/atharv01h/RakshaMap)",
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(4500),
      });
      if (res.ok) return res;
    } catch {
      // Try next public Overpass mirror
    }
  }
  return null;
}

export async function queryNearbyFacilitiesAndEnvironment(
  lat: number,
  lng: number,
  radiusMeters = 2500
): Promise<EnvironmentalSummary> {
  const clampedRadius = Math.min(4000, Math.max(500, radiusMeters));
  const h3 = latLngToCell(lat, lng, 8);
  const cached = cellCache.get(`${h3}:${clampedRadius}`);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  if (
    !checkRateLimit("overpass_per_min", 12, 60_000).allowed ||
    !recordExternalApiCall("overpass")
  ) {
    return {
      available: false,
      message:
        "OpenStreetMap Overpass rate guard active to stay within free public limits. Please retry shortly.",
      facilities: [],
      streetlightTagCount: 0,
      pedestrianInfraTagCount: 0,
      transitNodeCount: 0,
      streetSnapshot: EMPTY_SNAPSHOT,
      sourceAttribution: "OpenStreetMap Contributors (ODbL)",
      cachedAt: new Date().toISOString(),
    };
  }

  const query = `
[out:json][timeout:9];
(
  way["highway"~"motorway|trunk|primary|secondary|tertiary|residential|living_street|pedestrian|unclassified|service|footway"](around:120,${lat},${lng});
  node["highway"="street_lamp"](around:250,${lat},${lng});
  way["footway"](around:250,${lat},${lng});
  node["shop"](around:400,${lat},${lng});
  node["amenity"~"pharmacy|bank|atm|fuel|restaurant|cafe"](around:400,${lat},${lng});
  node["highway"="bus_stop"](around:600,${lat},${lng});
  node["railway"="station"](around:${clampedRadius},${lat},${lng});
  node["amenity"="police"](around:${clampedRadius},${lat},${lng});
  way["amenity"="police"](around:${clampedRadius},${lat},${lng});
  node["amenity"="hospital"](around:${clampedRadius},${lat},${lng});
  way["amenity"="hospital"](around:${clampedRadius},${lat},${lng});
);
out center 80;
`.trim();

  try {
    const res = await fetchOverpassWithMirrorFallback(query);

    if (!res) {
      return {
        available: false,
        message: "OpenStreetMap Overpass mirrors busy right now; using street & regional safety context.",
        facilities: [],
        streetlightTagCount: 0,
        pedestrianInfraTagCount: 0,
        transitNodeCount: 0,
        streetSnapshot: EMPTY_SNAPSHOT,
        sourceAttribution: "OpenStreetMap Contributors (ODbL)",
        cachedAt: new Date().toISOString(),
      };
    }

    const json = (await res.json()) as {
      elements?: Array<{
        id: number;
        type: string;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };

    const facilities: NearbyFacility[] = [];
    let streetlightTagCount = 0;
    let pedestrianInfraTagCount = 0;
    let transitNodeCount = 0;
    let activePoiCount400m = 0;
    let nearestRoad: {
      dist: number;
      name: string | null;
      hw: string | null;
      lit: "yes" | "no" | "unknown";
      sidewalk: boolean;
    } | null = null;

    for (const el of json.elements ?? []) {
      const tags = el.tags ?? {};
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      const dist = elLat !== undefined && elLng !== undefined
        ? haversineMeters(lat, lng, elLat, elLng)
        : 99999;

      if (tags.highway === "street_lamp") {
        streetlightTagCount += 1;
        continue;
      }
      if (tags.footway) {
        pedestrianInfraTagCount += 1;
      }
      if (tags.shop || ["pharmacy", "bank", "atm", "fuel", "restaurant", "cafe"].includes(tags.amenity ?? "")) {
        activePoiCount400m += 1;
        continue;
      }

      if (el.type === "way" && tags.highway && !tags.amenity) {
        if (!nearestRoad || dist < nearestRoad.dist) {
          const lit: "yes" | "no" | "unknown" =
            tags.lit === "yes" ? "yes" : tags.lit === "no" ? "no" : "unknown";
          const hasSidewalk = Boolean(
            (tags.sidewalk && tags.sidewalk !== "no" && tags.sidewalk !== "none") ||
              tags.highway === "footway" ||
              tags.highway === "pedestrian"
          );
          nearestRoad = {
            dist,
            name: tags.name || null,
            hw: tags.highway,
            lit,
            sidewalk: hasSidewalk,
          };
        }
        continue;
      }

      if (elLat === undefined || elLng === undefined) continue;

      let kind: NearbyFacility["kind"] | null = null;
      if (tags.amenity === "police") kind = "police";
      else if (tags.amenity === "hospital") kind = "hospital";
      else if (tags.highway === "bus_stop" || tags.railway === "station") {
        kind = "transit";
        transitNodeCount += 1;
      }
      if (!kind) continue;

      facilities.push({
        id: `${el.type}-${el.id}`,
        name:
          tags.name ||
          (kind === "police" ? "Police Station" : kind === "hospital" ? "Hospital" : "Transit Stop"),
        kind,
        lat: elLat,
        lng: elLng,
        distanceMeters: dist,
        address: tags["addr:full"] || tags["addr:street"],
        phone: tags.phone || tags["contact:phone"],
      });
    }

    facilities.sort((a, b) => a.distanceMeters - b.distanceMeters);
    const nearestPolice = facilities.find((f) => f.kind === "police")?.distanceMeters ?? null;
    const nearestHospital = facilities.find((f) => f.kind === "hospital")?.distanceMeters ?? null;

    const streetSnapshot: StreetFeatureSnapshot = {
      streetName: nearestRoad?.name ?? null,
      highwayClass: nearestRoad?.hw ?? null,
      litTag: nearestRoad?.lit ?? "unknown",
      hasSidewalk: nearestRoad?.sidewalk ?? false,
      streetlampCount250m: streetlightTagCount,
      footwayCount250m: pedestrianInfraTagCount,
      activePoiCount400m,
      transitCount600m: transitNodeCount,
      nearestPoliceMeters: nearestPolice,
      nearestHospitalMeters: nearestHospital,
      approvedCommunityWarnings: 0,
    };

    const summary: EnvironmentalSummary = {
      available: true,
      message: "Live street lighting, road, and emergency infrastructure retrieved from OpenStreetMap.",
      facilities: facilities.slice(0, 30),
      streetlightTagCount,
      pedestrianInfraTagCount,
      transitNodeCount,
      streetSnapshot,
      sourceAttribution: "OpenStreetMap Contributors (ODbL 1.0)",
      cachedAt: new Date().toISOString(),
    };

    cellCache.set(`${h3}:${clampedRadius}`, {
      expiresAt: Date.now() + 1000 * 60 * 15,
      data: summary,
    });
    return summary;
  } catch (err) {
    return {
      available: false,
      message:
        err instanceof Error
          ? `Overpass lookup unavailable: ${err.message}`
          : "Overpass lookup timed out.",
      facilities: [],
      streetlightTagCount: 0,
      pedestrianInfraTagCount: 0,
      transitNodeCount: 0,
      streetSnapshot: EMPTY_SNAPSHOT,
      sourceAttribution: "OpenStreetMap Contributors (ODbL)",
      cachedAt: new Date().toISOString(),
    };
  }
}

export async function queryViewportStreetsGeoJson(
  minLat: number,
  maxLat: number,
  minLng: number,
  maxLng: number
): Promise<{ available: boolean; geojson: GeoJSON.FeatureCollection }> {
  // Clamp bounding box to ~2.5km window so Overpass free tier is never overloaded
  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;
  const s = Math.max(minLat, centerLat - 0.012);
  const n = Math.min(maxLat, centerLat + 0.012);
  const w = Math.max(minLng, centerLng - 0.012);
  const e = Math.min(maxLng, centerLng + 0.012);

  const cellKey = latLngToCell(centerLat, centerLng, 7);
  const cached = streetGeoCache.get(cellKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { available: true, geojson: cached.data };
  }

  if (
    !checkRateLimit("overpass_streets", 10, 60_000).allowed ||
    !recordExternalApiCall("overpass")
  ) {
    return { available: false, geojson: { type: "FeatureCollection", features: [] } };
  }

  const query = `
[out:json][timeout:8];
way["highway"~"primary|secondary|tertiary|residential|living_street|pedestrian|unclassified|service"](${s.toFixed(5)},${w.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)});
out geom 140;
`.trim();

  try {
    const res = await fetchOverpassWithMirrorFallback(query);
    if (!res) {
      return { available: false, geojson: { type: "FeatureCollection", features: [] } };
    }

    const data = (await res.json()) as {
      elements?: Array<{
        id: number;
        tags?: Record<string, string>;
        geometry?: Array<{ lat: number; lon: number }>;
      }>;
    };

    const features: GeoJSON.Feature<GeoJSON.LineString>[] = [];
    for (const el of data.elements ?? []) {
      if (!el.geometry || el.geometry.length < 2) continue;
      const tags = el.tags ?? {};
      const hw = tags.highway ?? "unclassified";
      const lit = tags.lit;

      let readiness = "moderate_street";
      let color = "#ca8a04"; // yellow/amber: residential / untagged
      if (lit === "no" || hw === "service" || hw === "unclassified") {
        readiness = "caution_unlit";
        color = "#ea580c"; // orange: caution at night / unlit
      } else if (
        lit === "yes" ||
        hw === "primary" ||
        hw === "secondary" ||
        hw === "pedestrian"
      ) {
        readiness = "well_lit_main";
        color = "#15803d"; // green: active/lit arterial or pedestrian corridor
      }

      features.push({
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: el.geometry.map((pt) => [pt.lon, pt.lat]),
        },
        properties: {
          id: `osm-way-${el.id}`,
          name: tags.name || "Unnamed Street",
          highway: hw,
          lit: lit || "unknown",
          readiness,
          color,
        },
      });
    }

    const fc: GeoJSON.FeatureCollection = { type: "FeatureCollection", features };
    streetGeoCache.set(cellKey, { expiresAt: Date.now() + 1000 * 60 * 15, data: fc });
    return { available: true, geojson: fc };
  } catch {
    return { available: false, geojson: { type: "FeatureCollection", features: [] } };
  }
}
