/**
 * @file Free-tier route comparison engine using OpenRouteService (when configured) and Turf.js.
 * Never silently calls public OSRM demo servers and never claims a "guaranteed safest route".
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { along, distance, length, lineString, point } from "@turf/turf";
import { latLngToCell } from "h3-js";
import { executeSql } from "@/lib/db/client";
import { recordExternalApiCall } from "@/lib/quota/guard";
import type { RiskBand, SafetyMode } from "@/lib/risk/engine";

export type TravelMode = "walking" | "cycling" | "driving";

export interface RouteAlternative {
  id: string;
  label: "Shortest / Primary" | "Fastest" | "Fewer Documented Concerns" | "Straight-Line Reference";
  distanceMeters: number;
  durationSeconds: number;
  geometry: GeoJSON.LineString;
  documentedConcernScore: number | null;
  dominantRiskBand: RiskBand;
  dataConfidencePct: number;
  safetySummary: string;
  isReferenceFallback: boolean;
}

export interface RouteComparisonResponse {
  routingAvailable: boolean;
  provider: "openrouteservice" | "geodesic_fallback";
  travelMode: TravelMode;
  safetyMode: SafetyMode;
  disclaimer: string;
  routes: RouteAlternative[];
}

const ORS_PROFILES: Record<TravelMode, string> = {
  walking: "foot-walking",
  cycling: "cycling-regular",
  driving: "driving-car",
};

const BAND_CONCERN_WEIGHT: Record<RiskBand, number> = {
  green: 1,
  yellow: 2,
  orange: 3.5,
  red: 5,
  grey: 0,
};

async function evaluateRouteSafetyAlongLine(
  coords: Array<[number, number]>,
  safetyMode: SafetyMode
): Promise<{
  concernScore: number | null;
  dominantBand: RiskBand;
  confidencePct: number;
  summary: string;
}> {
  if (coords.length < 2) {
    return {
      concernScore: null,
      dominantBand: "grey",
      confidencePct: 0,
      summary: "Insufficient verified data available along this route.",
    };
  }

  const line = lineString(coords);
  const totalKm = Math.max(0.1, length(line, { units: "kilometers" }));
  const sampleCount = Math.min(12, Math.max(3, Math.ceil(totalKm / 2)));
  const h3Set = new Set<string>();

  for (let i = 0; i <= sampleCount; i++) {
    const pt = along(line, (totalKm * i) / sampleCount, { units: "kilometers" });
    const [lng, lat] = pt.geometry.coordinates;
    if (lat !== undefined && lng !== undefined) {
      h3Set.add(latLngToCell(lat, lng, 5));
    }
  }

  const cells = Array.from(h3Set);
  const placeholders = cells.map(() => "?").join(",");
  const res = await executeSql<{
    womens_risk_band: RiskBand;
    general_risk_band: RiskBand;
    data_confidence: number;
  }>(
    `SELECT womens_risk_band, general_risk_band, data_confidence FROM spatial_cells WHERE h3_index IN (${placeholders})`,
    cells
  );

  if (res.rows.length === 0) {
    return {
      concernScore: null,
      dominantBand: "grey",
      confidencePct: 0,
      summary:
        "Insufficient verified data available for segments along this corridor. Exercise standard precaution.",
    };
  }

  let totalWeight = 0;
  let confSum = 0;
  let knownCount = 0;
  let worstBand: RiskBand = "grey";
  const rank: Record<RiskBand, number> = { grey: 0, green: 1, yellow: 2, orange: 3, red: 4 };

  for (const row of res.rows) {
    const band = safetyMode === "womens_safety" ? row.womens_risk_band : row.general_risk_band;
    if (band !== "grey") {
      knownCount += 1;
      totalWeight += BAND_CONCERN_WEIGHT[band];
      confSum += row.data_confidence;
      if (rank[band] > rank[worstBand]) worstBand = band;
    }
  }

  if (knownCount === 0) {
    return {
      concernScore: null,
      dominantBand: "grey",
      confidencePct: 0,
      summary: "No verified historical crime data available for this route corridor.",
    };
  }

  const concernScore = Number((totalWeight / knownCount).toFixed(2));
  const confidencePct = Math.round((confSum / knownCount) * 100);
  return {
    concernScore,
    dominantBand: worstBand,
    confidencePct,
    summary: `Corridor passes through ${knownCount} indexed cell(s) with historical evidence (highest documented band: ${worstBand}, average confidence ${confidencePct}%).`,
  };
}

export async function compareRoutes(params: {
  origin: [number, number]; // [lng, lat]
  destination: [number, number]; // [lng, lat]
  travelMode: TravelMode;
  safetyMode: SafetyMode;
}): Promise<RouteComparisonResponse> {
  const orsKey = process.env.OPENROUTESERVICE_API_KEY?.trim();
  const disclaimer =
    "RakshaMap compares documented historical risk indicators along corridors where data exists. It never calculates or guarantees a 'completely safe' route.";

  if (orsKey && recordExternalApiCall("ors")) {
    try {
      const profile = ORS_PROFILES[params.travelMode];
      const res = await fetch(`https://api.openrouteservice.org/v2/directions/${profile}/geojson`, {
        method: "POST",
        headers: {
          Authorization: orsKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          coordinates: [params.origin, params.destination],
          alternative_routes: { target_count: 3, weight_factor: 1.4, share_factor: 0.6 },
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (res.ok) {
        const geo = (await res.json()) as {
          features?: Array<{
            geometry: GeoJSON.LineString;
            properties?: { summary?: { distance?: number; duration?: number } };
          }>;
        };

        const features = geo.features ?? [];
        if (features.length > 0) {
          const evaluated: RouteAlternative[] = [];
          for (let i = 0; i < features.length; i++) {
            const f = features[i]!;
            const coords = f.geometry.coordinates as Array<[number, number]>;
            const safety = await evaluateRouteSafetyAlongLine(coords, params.safetyMode);
            evaluated.push({
              id: `ors-route-${i + 1}`,
              label: i === 0 ? "Fastest" : "Shortest / Primary",
              distanceMeters: Math.round(f.properties?.summary?.distance ?? 0),
              durationSeconds: Math.round(f.properties?.summary?.duration ?? 0),
              geometry: f.geometry,
              documentedConcernScore: safety.concernScore,
              dominantRiskBand: safety.dominantBand,
              dataConfidencePct: safety.confidencePct,
              safetySummary: safety.summary,
              isReferenceFallback: false,
            });
          }

          // Tag shortest and fewer documented concerns distinctly
          const shortest = [...evaluated].sort((a, b) => a.distanceMeters - b.distanceMeters)[0];
          if (shortest) shortest.label = "Shortest / Primary";
          const withSafety = evaluated.filter((r) => r.documentedConcernScore !== null);
          if (withSafety.length > 1) {
            withSafety.sort(
              (a, b) => (a.documentedConcernScore ?? 99) - (b.documentedConcernScore ?? 99)
            );
            withSafety[0]!.label = "Fewer Documented Concerns";
          }

          return {
            routingAvailable: true,
            provider: "openrouteservice",
            travelMode: params.travelMode,
            safetyMode: params.safetyMode,
            disclaimer,
            routes: evaluated,
          };
        }
      }
    } catch {
      // Fall through cleanly to explicit straight-line reference fallback
    }
  }

  // Explicit fallback: never invent road geometry or call unrestricted public OSRM demo servers
  const distKm = distance(point(params.origin), point(params.destination), {
    units: "kilometers",
  });
  const speedKmh = params.travelMode === "walking" ? 4.5 : params.travelMode === "cycling" ? 14 : 38;
  const fallbackLine: GeoJSON.LineString = {
    type: "LineString",
    coordinates: [params.origin, params.destination],
  };
  const safety = await evaluateRouteSafetyAlongLine(
    [params.origin, params.destination],
    params.safetyMode
  );

  return {
    routingAvailable: false,
    provider: "geodesic_fallback",
    travelMode: params.travelMode,
    safetyMode: params.safetyMode,
    disclaimer:
      "Turn-by-turn road routing is unavailable because OPENROUTESERVICE_API_KEY is not configured or its daily free-tier quota was reached. Showing straight-line distance and corridor safety context only.",
    routes: [
      {
        id: "geodesic-ref",
        label: "Straight-Line Reference",
        distanceMeters: Math.round(distKm * 1000),
        durationSeconds: Math.round((distKm / speedKmh) * 3600),
        geometry: fallbackLine,
        documentedConcernScore: safety.concernScore,
        dominantRiskBand: safety.dominantBand,
        dataConfidencePct: safety.confidencePct,
        safetySummary: safety.summary,
        isReferenceFallback: true,
      },
    ],
  };
}

