import { NextRequest, NextResponse } from "next/server";
import { executeSql } from "@/lib/db/client";

export async function GET(req: NextRequest) {
  const yearParam = req.nextUrl.searchParams.get("year");
  const modeParam = req.nextUrl.searchParams.get("mode");
  const stateIdParam = req.nextUrl.searchParams.get("stateId");

  const whereClauses: string[] = [];
  const params: unknown[] = [];

  if (yearParam && /^\d{4}$/.test(yearParam)) {
    whereClauses.push("cs.reporting_year = ?");
    params.push(Number(yearParam));
  }
  if (modeParam === "womens_safety" || modeParam === "general_public_safety") {
    whereClauses.push("cs.safety_mode = ?");
    params.push(modeParam);
  }
  if (stateIdParam) {
    whereClauses.push("cs.state_id = ?");
    params.push(stateIdParam);
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

  const statsRes = await executeSql<{
    id: string;
    state_id: string;
    state_name: string;
    state_code: string;
    geographical_precision: string;
    reporting_year: number;
    safety_mode: string;
    crime_category: string;
    incident_count: number;
    rate_per_lakh: number | null;
    source_url: string;
    publication_date: string;
    last_verified_at: string;
    confidence_level: number;
    source_name: string;
  }>(
    `SELECT cs.id, cs.state_id, s.name AS state_name, s.code AS state_code,
            cs.geographical_precision, cs.reporting_year, cs.safety_mode,
            cs.crime_category, cs.incident_count, cs.rate_per_lakh,
            cs.source_url, cs.publication_date, cs.last_verified_at,
            cs.confidence_level, src.name AS source_name
     FROM crime_statistics cs
     JOIN states s ON s.id = cs.state_id
     JOIN crime_sources src ON src.id = cs.source_id
     ${whereSql}
     ORDER BY cs.reporting_year DESC, cs.incident_count DESC
     LIMIT 200`,
    params
  );

  const coverageRes = await executeSql<{
    total_states: number;
    states_with_crime_data: number;
    total_cities: number;
    total_districts: number;
  }>(
    `SELECT
      (SELECT COUNT(*) FROM states) AS total_states,
      (SELECT COUNT(DISTINCT state_id) FROM crime_statistics) AS states_with_crime_data,
      (SELECT COUNT(*) FROM cities) AS total_cities,
      (SELECT COUNT(*) FROM districts) AS total_districts`
  );

  const sourcesRes = await executeSql<{
    id: string;
    name: string;
    organization: string;
    source_type: string;
    base_url: string;
    license: string;
    usage_restrictions: string | null;
    reliability_score: number;
    update_frequency: string;
    last_verified_at: string | null;
  }>(`SELECT id, name, organization, source_type, base_url, license, usage_restrictions, reliability_score, update_frequency, last_verified_at FROM crime_sources WHERE is_active = 1`);

  return NextResponse.json(
    {
      statistics: statsRes.rows,
      coverage: {
        mapCoverage: "All 28 States & 8 Union Territories of India (OpenFreeMap / OpenStreetMap)",
        ...(coverageRes.rows[0] ?? {
          total_states: 36,
          states_with_crime_data: 0,
          total_cities: 0,
          total_districts: 0,
        }),
      },
      sources: sourcesRes.rows,
    },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}

