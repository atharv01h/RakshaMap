import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/quota/guard";
import {
  ADMIN_COOKIE_NAME,
  authenticateAdmin,
  getAdminSession,
} from "@/lib/security/admin-auth";
import { executeSql } from "@/lib/db/client";
import { hashIpForAudit } from "@/lib/security/crypto";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
  return NextResponse.json({
    authenticated: true,
    email: session.email,
    role: session.role,
  });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  if (!checkRateLimit(`admin_login:${ip}`, 8, 15 * 60_000).allowed) {
    return NextResponse.json({ error: "Too many login attempts." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid credentials format" }, { status: 400 });
  }

  const auth = await authenticateAdmin(parsed.data.email, parsed.data.password);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  await executeSql(
    `INSERT INTO audit_logs (id, actor_id, actor_role, action, target_type, details_json, ip_hash, created_at)
     VALUES (?, ?, ?, 'admin_login', 'session', ?, ?, ?)`,
    [
      `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      parsed.data.email,
      auth.role,
      JSON.stringify({ ok: true }),
      hashIpForAudit(ip),
      new Date().toISOString(),
    ]
  );

  const res = NextResponse.json({ ok: true, role: auth.role });
  res.cookies.set(ADMIN_COOKIE_NAME, auth.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return res;
}

