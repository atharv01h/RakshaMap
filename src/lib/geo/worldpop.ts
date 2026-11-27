/**
 * @file Real 100m-resolution 2025 population density & local footfall potential lookup
 * via WorldPop Global2 R2025A REST API v3 (free, open, no API key or credit card).
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { latLngToCell } from "h3-js";

export interface WorldPopEstimate {
  available: boolean;
  totalPopulation550m: number;
  populationDensityKm2: number;
  areaKm2: number;
  dataYear: number;
  dataSource: string;
}

const wpCache = new Map<string, { expiresAt: number; data: WorldPopEstimate }>();

export async function queryLocalPopulationDensity(
  lat: number,
  lng: number
): Promise<WorldPopEstimate> {
  const h3 = latLngToCell(lat, lng, 8);
  const cached = wpCache.get(h3);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  // ~550m x 550m bounding box around clicked street
  const d = 0.0025;
  const polygon = {
    type: "Polygon",
    coordinates: [
      [
        [Number((lng - d).toFixed(5)), Number((lat - d).toFixed(5))],
        [Number((lng + d).toFixed(5)), Number((lat - d).toFixed(5))],
        [Number((lng + d).toFixed(5)), Number((lat + d).toFixed(5))],
        [Number((lng - d).toFixed(5)), Number((lat + d).toFixed(5))],
        [Number((lng - d).toFixed(5)), Number((lat - d).toFixed(5))],
      ],
    ],
  };

  try {
    const res = await fetch("https://api.worldpop.org/v3/population", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "RakshaMap-India/1.0 (+https://github.com/atharv01h/RakshaMap)",
      },
      body: JSON.stringify({ year: 2025, geojson: polygon }),
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) {
      return {
        available: false,
        totalPopulation550m: 0,
        populationDensityKm2: 0,
        areaKm2: 0,
        dataYear: 2025,
        dataSource: "WorldPop Global2 R2025A",
      };
    }

    const json = (await res.json()) as {
      total_population?: number;
      population_density?: number;
      area_km2?: number;
      data_year?: number;
      data_source?: string;
    };

    const result: WorldPopEstimate = {
      available: typeof json.population_density === "number",
      totalPopulation550m: Math.round(json.total_population ?? 0),
      populationDensityKm2: Math.round(json.population_density ?? 0),
      areaKm2: Number((json.area_km2 ?? 0.28).toFixed(2)),
      dataYear: json.data_year ?? 2025,
      dataSource: json.data_source || "WorldPop Global2 R2025A, 100 m",
    };

    if (result.available) {
      wpCache.set(h3, { expiresAt: Date.now() + 1000 * 60 * 60 * 24, data: result });
    }
    return result;
  } catch {
    return {
      available: false,
      totalPopulation550m: 0,
      populationDensityKm2: 0,
      areaKm2: 0,
      dataYear: 2025,
      dataSource: "WorldPop Global2 R2025A",
    };
  }
}
