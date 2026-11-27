/**
 * @file API endpoint returning street-level OpenStreetMap environmental readiness GeoJSON
 * when zoomed into any town, city, or village in India.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { queryViewportStreetsGeoJson } from "@/lib/geo/overpass";

const StreetViewportSchema = z.object({
  minLat: z.coerce.number().min(6).max(38),
  maxLat: z.coerce.number().min(6).max(38),
  minLng: z.coerce.number().min(67.5).max(98),
  maxLng: z.coerce.number().min(67.5).max(98),
});

export async function GET(req: NextRequest) {
  const parsed = StreetViewportSchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid street viewport bounds" }, { status: 400 });
  }

  const { minLat, maxLat, minLng, maxLng } = parsed.data;
  const result = await queryViewportStreetsGeoJson(minLat, maxLat, minLng, maxLng);
  return NextResponse.json(result, {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
  });
}

