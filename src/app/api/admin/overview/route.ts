import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkDbHealth, executeSql } from "@/lib/db/client";
import { parseCrimeStatsCsv } from "@/lib/ingestion/adapters/ncrb-csv";
import { ingestNormalizedStats, runScheduledIngestion } from "@/lib/ingestion/runner";
import { getQuotaSnapshot } from "@/lib/quota/guard";
import { getAdminSession } from "@/lib/security/admin-auth";

const ModerationDecisionSchema = z.object({
  queueId: z.string().min(1),
  decision: z.enum(["approved", "rejected", "merged_duplicate"]),
  reviewNotes: z.string().max(500).optional(),
});

const AdminActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("trigger_ingestion") }),
  z.object({
    action: z.literal("import_csv"),
    csvText: z.string().min(10).max(200_000),
  }),
]);

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized administrator access" }, { status: 401 });
  }

  const [dbHealth, counts, sources, jobs, queue, audits] = await Promise.all([
    checkDbHealth(),
    executeSql<{
      states: number;
      cities: number;
      stats: number;
      assessments: number;
      reports_pending: number;
    }>(
      `SELECT
        (SELECT COUNT(*) FROM states) AS states,
        (SELECT COUNT(*) FROM cities) AS cities,
        (SELECT COUNT(*) FROM crime_statistics) AS stats,
        (SELECT COUNT(*) FROM safety_assessments) AS assessments,
        (SELECT COUNT(*) FROM community_reports WHERE moderation_status = 'pending') AS reports_pending`
    ),
    executeSql(
      `SELECT id, name, organization, source_type, reliability_score, is_active, last_fetched_at, last_verified_at FROM crime_sources`
    ),
    executeSql(
      `SELECT * FROM data_ingestion_jobs ORDER BY started_at DESC LIMIT 20`
    ),
    executeSql(
      `SELECT mq.id AS queue_id, mq.priority, mq.decision, mq.duplicate_of_id, cr.*
       FROM moderation_queue mq
       JOIN community_reports cr ON cr.id = mq.report_id
       ORDER BY mq.created_at DESC LIMIT 30`
    ),
    executeSql(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 30`),
  ]);

  return NextResponse.json({
    session: { email: session.email, role: session.role },
    health: dbHealth,
    quotas: getQuotaSnapshot(),
    counts: counts.rows[0] ?? null,
    sources: sources.rows,
    ingestionJobs: jobs.rows,
    moderationQueue: queue.rows,
    auditLogs: audits.rows,
  });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role === "moderator") {
    return NextResponse.json({ error: "Insufficient role for ingestion actions" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = AdminActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action", issues: parsed.error.issues }, { status: 400 });
  }

  if (parsed.data.action === "trigger_ingestion") {
    const summary = await runScheduledIngestion("manual_admin");
    await executeSql(
      `INSERT INTO audit_logs (id, actor_id, actor_role, action, target_type, details_json, created_at)
       VALUES (?, ?, ?, 'manual_ingestion_trigger', 'data_ingestion_jobs', ?, ?)`,
      [
        `aud-${Date.now()}`,
        session.email,
        session.role,
        JSON.stringify(summary),
        new Date().toISOString(),
      ]
    );
    return NextResponse.json({ ok: true, summary });
  }

  const csvParsed = parseCrimeStatsCsv(parsed.data.csvText);
  if (csvParsed.valid.length === 0) {
    return NextResponse.json(
      { error: "No valid records in CSV", errors: csvParsed.errors.slice(0, 10) },
      { status: 400 }
    );
  }

  const result = await ingestNormalizedStats(
    csvParsed.valid,
    "src-ncrb",
    "admin_csv_import",
    "manual_admin"
  );
  await executeSql(
    `INSERT INTO audit_logs (id, actor_id, actor_role, action, target_type, details_json, created_at)
     VALUES (?, ?, ?, 'admin_csv_import', 'crime_statistics', ?, ?)`,
    [
      `aud-${Date.now()}`,
      session.email,
      session.role,
      JSON.stringify(result),
      new Date().toISOString(),
    ]
  );

  return NextResponse.json({ ok: true, result, validationErrors: csvParsed.errors.slice(0, 10) });
}

export async function PATCH(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ModerationDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid decision", issues: parsed.error.issues }, { status: 400 });
  }

  const rowRes = await executeSql<{ report_id: string }>(
    `SELECT report_id FROM moderation_queue WHERE id = ? LIMIT 1`,
    [parsed.data.queueId]
  );
  const reportId = rowRes.rows[0]?.report_id;
  if (!reportId) {
    return NextResponse.json({ error: "Moderation queue item not found" }, { status: 404 });
  }

  const now = new Date().toISOString();
  const reportStatus =
    parsed.data.decision === "merged_duplicate" ? "duplicate" : parsed.data.decision;

  await executeSql(
    `UPDATE moderation_queue
     SET decision = ?, assigned_admin_id = ?, review_notes = ?, reviewed_at = ?
     WHERE id = ?`,
    [parsed.data.decision, session.email, parsed.data.reviewNotes ?? null, now, parsed.data.queueId]
  );
  await executeSql(
    `UPDATE community_reports SET moderation_status = ?, updated_at = ? WHERE id = ?`,
    [reportStatus, now, reportId]
  );
  await executeSql(
    `INSERT INTO audit_logs (id, actor_id, actor_role, action, target_type, target_id, details_json, created_at)
     VALUES (?, ?, ?, 'moderation_decision', 'community_reports', ?, ?, ?)`,
    [
      `aud-${Date.now()}`,
      session.email,
      session.role,
      reportId,
      JSON.stringify({ decision: parsed.data.decision }),
      now,
    ]
  );

  return NextResponse.json({ ok: true });
}

