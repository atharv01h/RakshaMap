import { NextResponse } from "next/server";
import { APP_CONFIG } from "@/config/app";
import { CREATOR_CONFIG } from "@/config/creator";
import { checkDbHealth } from "@/lib/db/client";
import { getQuotaSnapshot } from "@/lib/quota/guard";

export async function GET() {
  const db = await checkDbHealth();
  const quotas = getQuotaSnapshot();
  return NextResponse.json(
    {
      ok: db.connected,
      service: APP_CONFIG.name,
      version: APP_CONFIG.version,
      creator: CREATOR_CONFIG.name,
      database: db,
      quotas,
      timestamp: new Date().toISOString(),
    },
    { status: db.connected ? 200 : 503 }
  );
}

