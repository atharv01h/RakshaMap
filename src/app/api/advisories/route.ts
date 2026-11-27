import { NextRequest, NextResponse } from "next/server";
import { executeSql } from "@/lib/db/client";

export async function GET(req: NextRequest) {
  const stateId = req.nextUrl.searchParams.get("stateId");
  const rows = stateId
    ? await executeSql(
        `SELECT oa.*, s.name AS state_name FROM official_advisories oa
         LEFT JOIN states s ON s.id = oa.state_id
         WHERE oa.is_active = 1 AND (oa.state_id IS NULL OR oa.state_id = ?)
         ORDER BY oa.published_at DESC`,
        [stateId]
      )
    : await executeSql(
        `SELECT oa.*, s.name AS state_name FROM official_advisories oa
         LEFT JOIN states s ON s.id = oa.state_id
         WHERE oa.is_active = 1
         ORDER BY oa.published_at DESC`
      );

  return NextResponse.json({ advisories: rows.rows });
}

