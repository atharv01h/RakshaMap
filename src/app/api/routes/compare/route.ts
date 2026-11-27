import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { compareRoutes } from "@/lib/geo/routing";
import { checkRateLimit } from "@/lib/quota/guard";

const RouteRequestSchema = z.object({
  origin: z.tuple([z.number().min(67).max(98), z.number().min(6).max(38)]),
  destination: z.tuple([z.number().min(67).max(98), z.number().min(6).max(38)]),
  travelMode: z.enum(["walking", "cycling", "driving"]).default("walking"),
  safetyMode: z.enum(["womens_safety", "general_public_safety"]).default("womens_safety"),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  if (!checkRateLimit(`routes:${ip}`, 15, 60_000).allowed) {
    return NextResponse.json({ error: "Rate limit exceeded for route planning" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = RouteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid origin/destination coordinates", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const comparison = await compareRoutes(parsed.data);
  return NextResponse.json(comparison);
}

