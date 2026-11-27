/**
 * @file Fast lookup for verified NCRB 2014 district-level crime breakdowns
 * (Sexual Harassment, Stalking, Assault on Women, Public Transport Harassment, Theft, Robbery).
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import districtData from "@/data/ncrb-districts-2014.json";

export interface DistrictCrimeRecord {
  s: string;
  d: string;
  y: number;
  sh: number;
  st: number;
  aw: number;
  pt: number;
  rp: number;
  th: number;
  rb: number;
  tot: number;
}

const ALL_DISTRICTS = districtData.districts as DistrictCrimeRecord[];

function normalizeName(input: string): string {
  return input
    .toLowerCase()
    .replace(/\bdistrict\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export function findDistrictCrimeContext(params: {
  stateName?: string | null;
  districtName?: string | null;
  cityName?: string | null;
}): {
  record: DistrictCrimeRecord;
  sourceUrl: string;
  reportingYear: number;
} | null {
  const candidates = [params.districtName, params.cityName].filter(
    (v): v is string => Boolean(v && v.trim().length > 1)
  );
  if (candidates.length === 0) return null;

  const stateNorm = params.stateName ? normalizeName(params.stateName) : "";

  for (const cand of candidates) {
    const normCand = normalizeName(cand);
    const exact = ALL_DISTRICTS.find((rec) => {
      const distNorm = normalizeName(rec.d);
      const stateMatch = !stateNorm || normalizeName(rec.s).includes(stateNorm.slice(0, 6));
      return stateMatch && (distNorm === normCand || distNorm.includes(normCand) || normCand.includes(distNorm));
    });
    if (exact) {
      return {
        record: exact,
        sourceUrl: districtData.sourceUrl,
        reportingYear: districtData.year,
      };
    }
  }
  return null;
}

