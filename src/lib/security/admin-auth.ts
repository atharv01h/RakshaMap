/**
 * @file Role-based administrator authentication using HMAC-signed HttpOnly cookies and scrypt password verification.
 * Never ships default production passwords.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { cookies } from "next/headers";
import { executeSql } from "@/lib/db/client";
import {
  signAdminSession,
  verifyAdminSession,
  verifyPasswordScrypt,
  type AdminSessionPayload,
} from "./crypto";

export const ADMIN_COOKIE_NAME = "rakshamap_admin_session";

function getSessionSecret(): string | null {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (secret && secret.length >= 24) return secret;
  return null;
}

export async function authenticateAdmin(
  email: string,
  password: string
): Promise<{ ok: true; token: string; role: AdminSessionPayload["role"] } | { ok: false; error: string }> {
  const secret = getSessionSecret();
  if (!secret) {
    return {
      ok: false,
      error: "Admin authentication is disabled: ADMIN_SESSION_SECRET (min 24 chars) is not configured.",
    };
  }

  const normalizedEmail = email.trim().toLowerCase();

  // Check D1 administrators table first
  const dbAdmin = await executeSql<{
    id: string;
    email: string;
    role: AdminSessionPayload["role"];
    password_hash: string;
    is_active: number;
  }>(
    `SELECT id, email, role, password_hash, is_active FROM administrators WHERE lower(email) = ? LIMIT 1`,
    [normalizedEmail]
  );

  const row = dbAdmin.rows[0];
  if (row) {
    if (!row.is_active) return { ok: false, error: "Administrator account is disabled." };
    if (!verifyPasswordScrypt(password, row.password_hash)) {
      return { ok: false, error: "Invalid administrator credentials." };
    }
    await executeSql(`UPDATE administrators SET last_login_at = ? WHERE id = ?`, [
      new Date().toISOString(),
      row.id,
    ]);
    const token = signAdminSession(
      {
        sub: row.id,
        email: row.email,
        role: row.role,
        exp: Date.now() + 1000 * 60 * 60 * 8,
      },
      secret
    );
    return { ok: true, token, role: row.role };
  }

  // Fallback to environment-configured super admin (no hardcoded default password!)
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envHash = process.env.ADMIN_PASSWORD_HASH?.trim();
  if (envEmail && envHash && normalizedEmail === envEmail && verifyPasswordScrypt(password, envHash)) {
    const token = signAdminSession(
      {
        sub: "env-super-admin",
        email: envEmail,
        role: "super_admin",
        exp: Date.now() + 1000 * 60 * 60 * 8,
      },
      secret
    );
    return { ok: true, token, role: "super_admin" };
  }

  return { ok: false, error: "Invalid administrator credentials." };
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const secret = getSessionSecret();
  if (!secret) return null;
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyAdminSession(token, secret);
}

