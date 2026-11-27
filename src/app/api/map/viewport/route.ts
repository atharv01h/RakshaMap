import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { executeSql } from "@/lib/db/client";
import { QuotaExceededError } from "@/lib/quota/guard";

const ViewportQuerySchema = z.object({
  minLat: z.coerce.number().min(5).max(39).default(6.5),
  maxLat: z.coerce.number().min(5).max(39).default(37.5),
  minLng: z.coerce.number().min(67).max(98).default(68.0),
  maxLng: z.coerce.number().min(67).max(98).default(97.5),
  mode: z.enum(["womens_safety", "general_public_safety"]).default("womens_safety"),
  zoom: z.coerce.number().min(1).max(20).default(5),
});

export async function GET(req: NextRequest) {
  const parsed = ViewportQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid viewport bounds", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { minLat, maxLat, minLng, maxLng, mode, zoom } = parsed.data;

  try {
    // Indexed bounding-box queries prevent full table scans on D1
    const statesRes = await executeSql<{
      id: string;
      name: string;
      code: string;
      type: string;
      centroid_lat: number;
      centroid_lng: number;
      risk_band: string | null;
      confidence_score: number | null;
      confidence_label: string | null;
      verified_incidents_total: number | null;
      reporting_period: string | null;
    }>(
      `SELECT s.id, s.name, s.code, s.type, s.centroid_lat, s.centroid_lng,
              sa.risk_band, sa.confidence_score, sa.confidence_label,
              sa.verified_incidents_total, sa.reporting_period
       FROM states s
       LEFT JOIN safety_assessments sa
         ON sa.entity_type = 'state' AND sa.entity_id = s.id AND sa.safety_mode = ?
       WHERE s.max_lat >= ? AND s.min_lat <= ? AND s.max_lng >= ? AND s.min_lng <= ?
       LIMIT 40`,
      [mode, minLat, maxLat, minLng, maxLng]
    );

    const citiesRes =
      zoom >= 4.5
        ? await executeSql<{
            id: string;
            state_id: string;
            name: string;
            slug: string;
            centroid_lat: number;
            centroid_lng: number;
            is_metro: number;
            risk_band: string | null;
            verified_incidents_total: number | null;
          }>(
            `SELECT c.id, c.state_id, c.name, c.slug, c.centroid_lat, c.centroid_lng, c.is_metro,
                    sa.risk_band, sa.verified_incidents_total
             FROM cities c
             LEFT JOIN safety_assessments sa
               ON sa.entity_type = 'city' AND sa.entity_id = c.id AND sa.safety_mode = ?
             WHERE c.centroid_lat BETWEEN ? AND ? AND c.centroid_lng BETWEEN ? AND ?
             LIMIT 60`,
            [mode, minLat, maxLat, minLng, maxLng]
          )
        : { rows: [] };

    const cellsRes = await executeSql<{
      h3_index: string;
      centroid_lat: number;
      centroid_lng: number;
      womens_risk_band: string;
      general_risk_band: string;
      data_confidence: number;
      verified_incident_count: number;
      geographical_precision: string;
      state_id: string | null;
    }>(
      `SELECT h3_index, centroid_lat, centroid_lng, womens_risk_band, general_risk_band,
              data_confidence, verified_incident_count, geographical_precision, state_id
       FROM spatial_cells
       WHERE centroid_lat BETWEEN ? AND ? AND centroid_lng BETWEEN ? AND ?
       LIMIT 150`,
      [minLat, maxLat, minLng, maxLng]
    );

    const envRes =
      zoom >= 10
        ? await executeSql<{
            id: string;
            observation_type: string;
            status: string;
            summary: string;
            lat: number;
            lng: number;
          }>(
            `SELECT id, observation_type, status, summary, lat, lng
             FROM environmental_observations
             WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?
             LIMIT 80`,
            [minLat, maxLat, minLng, maxLng]
          )
        : { rows: [] };

    return NextResponse.json(
      {
        mode,
        viewport: { minLat, maxLat, minLng, maxLng, zoom },
        states: statesRes.rows,
        cities: citiesRes.rows,
        spatialCells: cellsRes.rows.map((c) => ({
          ...c,
          activeRiskBand: mode === "womens_safety" ? c.womens_risk_band : c.general_risk_band,
        })),
        environmentalObservations: envRes.rows,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        },
      }
    );
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    return NextResponse.json(
      { error: "Unable to query viewport safety data." },
      { status: 500 }
    );
  }
}

