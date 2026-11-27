import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { searchIndiaLocations } from "@/lib/geo/geocoder";
import { checkRateLimit } from "@/lib/quota/guard";

const SearchSchema = z.object({
  q: z.string().trim().min(2).max(100),
});

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  if (!checkRateLimit(`search:${ip}`, 40, 60_000).allowed) {
    return NextResponse.json({ error: "Too many search requests" }, { status: 429 });
  }

  const parsed = SearchSchema.safeParse({
    q: req.nextUrl.searchParams.get("q") ?? "",
  });
  if (!parsed.success) {
    return NextResponse.json({ results: [] });
  }

  const results = await searchIndiaLocations(parsed.data.q);
  return NextResponse.json(
    { results },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}

