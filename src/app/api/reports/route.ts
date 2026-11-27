import { NextRequest, NextResponse } from "next/server";
import { latLngToCell } from "h3-js";
import { z } from "zod";
import { executeSql } from "@/lib/db/client";
import { checkRateLimit, QuotaExceededError } from "@/lib/quota/guard";
import { hashIpForAudit, sha256Hex } from "@/lib/security/crypto";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

const CommunityReportSchema = z.object({
  reportType: z.enum([
    "broken_streetlight",
    "poor_pedestrian_infra",
    "harassment_concern",
    "unsafe_road_condition",
    "incorrect_map_info",
    "incorrect_safety_classification",
  ]),
  description: z.string().trim().min(12).max(1000),
  lat: z.number().min(6.0).max(38.0),
  lng: z.number().min(67.5).max(98.0),
  locationLabel: z.string().trim().max(160).optional(),
  isAnonymous: z.boolean().default(true),
  turnstileToken: z.string().optional(),
});

// Reject phone numbers, emails, Aadhaar-like 12-digit IDs, or personal accusations against named individuals
const PII_PATTERN =
  /(\+?\d[\d\s-]{8,}\d|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|\b\d{4}\s?\d{4}\s?\d{4}\b)/i;

export async function GET() {
  const approved = await executeSql<{
    id: string;
    report_type: string;
    description: string;
    lat: number;
    lng: number;
    location_label: string | null;
    moderation_status: string;
    created_at: string;
  }>(
    `SELECT id, report_type, description, lat, lng, location_label, moderation_status, created_at
     FROM community_reports
     WHERE moderation_status = 'approved'
     ORDER BY created_at DESC LIMIT 50`
  );

  return NextResponse.json({
    approvedObservations: approved.rows,
    notice:
      "Community observations are moderated infrastructure/safety notes kept separate from official police and NCRB crime statistics.",
  });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  const rl = checkRateLimit(`report:${ip}`, 5, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before submitting another observation." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = CommunityReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  if (PII_PATTERN.test(parsed.data.description)) {
    return NextResponse.json(
      {
        error:
          "Please remove phone numbers, email addresses, ID numbers, or personally identifying details. Public accusations against individuals are not permitted.",
      },
      { status: 400 }
    );
  }

  const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
  if (turnstile.configured && !turnstile.verified) {
    return NextResponse.json(
      { error: turnstile.reason || "Human verification failed." },
      { status: 403 }
    );
  }

  try {
    const h3Res8 = latLngToCell(parsed.data.lat, parsed.data.lng, 8);
    const dayBucket = new Date().toISOString().slice(0, 10);
    const duplicateHash = sha256Hex(
      `${h3Res8}:${parsed.data.reportType}:${dayBucket}`
    );

    const dupCheck = await executeSql<{ id: string }>(
      `SELECT id FROM community_reports WHERE duplicate_hash = ? LIMIT 1`,
      [duplicateHash]
    );
    const existingDupId = dupCheck.rows[0]?.id ?? null;

    const reportId = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();
    const status = existingDupId ? "duplicate" : "pending";

    await executeSql(
      `INSERT INTO community_reports
        (id, report_type, description, lat, lng, h3_res8, location_label, is_anonymous, reporter_hash, duplicate_hash, moderation_status, turnstile_verified, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        reportId,
        parsed.data.reportType,
        parsed.data.description,
        parsed.data.lat,
        parsed.data.lng,
        h3Res8,
        parsed.data.locationLabel ?? null,
        parsed.data.isAnonymous ? 1 : 0,
        hashIpForAudit(ip),
        duplicateHash,
        status,
        turnstile.verified ? 1 : 0,
        now,
        now,
      ]
    );

    const queueId = `mod-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const priority =
      parsed.data.reportType === "harassment_concern" ||
      parsed.data.reportType === "incorrect_safety_classification"
        ? "high"
        : "medium";

    await executeSql(
      `INSERT INTO moderation_queue
        (id, report_id, priority, duplicate_of_id, decision, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        queueId,
        reportId,
        priority,
        existingDupId,
        existingDupId ? "merged_duplicate" : "pending",
        now,
      ]
    );

    return NextResponse.json(
      {
        ok: true,
        reportId,
        moderationStatus: status,
        duplicateDetected: Boolean(existingDupId),
        message: existingDupId
          ? "Similar observation already logged in this area today; flagged for moderator deduplication."
          : "Observation queued for moderator review. Unverified reports do not alter official crime statistics.",
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    return NextResponse.json({ error: "Unable to record community report." }, { status: 500 });
  }
}

