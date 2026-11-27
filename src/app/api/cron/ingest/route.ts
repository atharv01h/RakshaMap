import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runScheduledIngestion } from "@/lib/ingestion/runner";

export async function POST(req: NextRequest) {
  const secret = process.env.INGESTION_CRON_SECRET?.trim();
  if (!secret || secret.length < 16) {
    return NextResponse.json(
      { error: "INGESTION_CRON_SECRET is not configured on this deployment." },
      { status: 503 }
    );
  }

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = await runScheduledIngestion("scheduled");
  return NextResponse.json({ ok: true, summary });
}

