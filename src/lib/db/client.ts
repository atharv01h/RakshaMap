/**
 * @file Database access layer supporting Cloudflare Worker D1 Gateway, Cloudflare D1 REST API,
 * and local node:sqlite (development/test fallback) with Drizzle ORM integration.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import fs from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "./schema";
import type { DbHealthInfo, DbMode, SqlResult, SqlStatement } from "./types";
import {
  assertD1ReadQuotaAvailable,
  assertD1WriteQuotaAvailable,
  recordDbUsage,
} from "@/lib/quota/guard";

type SqliteSyncDb = {
  exec(sql: string): void;
  prepare(sql: string): {
    all(...params: unknown[]): unknown[];
    run(...params: unknown[]): { changes?: number | bigint };
  };
  close(): void;
};

let localDbInstance: SqliteSyncDb | null = null;

export function getDbMode(): DbMode {
  if (process.env.D1_GATEWAY_URL?.trim() && process.env.D1_GATEWAY_TOKEN?.trim()) {
    return "d1_gateway";
  }
  if (
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() &&
    process.env.CLOUDFLARE_D1_DATABASE_ID?.trim() &&
    process.env.CLOUDFLARE_API_TOKEN?.trim()
  ) {
    return "d1_rest";
  }
  if (process.env.VERCEL === "1" && process.env.NODE_ENV === "production") {
    return "unconfigured";
  }
  return "local_sqlite";
}

function getLocalSqlite(): SqliteSyncDb {
  if (localDbInstance) return localDbInstance;
  // Dynamic require keeps node:sqlite out of Edge/browser bundles
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require("node:sqlite") as {
    DatabaseSync: new (path: string) => SqliteSyncDb;
  };
  const dbPath = process.env.LOCAL_SQLITE_PATH?.trim() || ".rakshamap/local.db";
  if (dbPath !== ":memory:") {
    const dir = path.dirname(path.resolve(dbPath));
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  const instance = new DatabaseSync(dbPath === ":memory:" ? ":memory:" : path.resolve(dbPath));
  instance.exec("PRAGMA foreign_keys = ON;");
  localDbInstance = instance;
  return instance;
}

export function resetLocalSqliteForTests() {
  if (localDbInstance) {
    try {
      localDbInstance.close();
    } catch {
      // ignore close errors during test teardown
    }
    localDbInstance = null;
  }
}

function isWriteStatement(sql: string): boolean {
  const upper = sql.trimStart().slice(0, 12).toUpperCase();
  return (
    upper.startsWith("INSERT") ||
    upper.startsWith("UPDATE") ||
    upper.startsWith("DELETE") ||
    upper.startsWith("REPLACE") ||
    upper.startsWith("CREATE") ||
    upper.startsWith("ALTER") ||
    upper.startsWith("DROP")
  );
}

function sanitizeParams(params: unknown[] = []): Array<string | number | null> {
  return params.map((p) => {
    if (p === undefined || p === null) return null;
    if (typeof p === "boolean") return p ? 1 : 0;
    if (typeof p === "number" || typeof p === "string") return p;
    if (p instanceof Date) return p.toISOString();
    return JSON.stringify(p);
  });
}

async function runViaD1Gateway<T>(
  sql: string,
  params: unknown[]
): Promise<SqlResult<T>> {
  const url = process.env.D1_GATEWAY_URL!.trim();
  const token = process.env.D1_GATEWAY_TOKEN!.trim();
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql, params: sanitizeParams(params) }),
    signal: AbortSignal.timeout(10000),
  });
  const data = (await res.json()) as {
    success?: boolean;
    results?: T[];
    meta?: { rows_read?: number; rows_written?: number; changes?: number };
    error?: string;
  };
  if (!res.ok || !data.success) {
    throw new Error(`D1 Gateway error: ${data.error ?? `HTTP ${res.status}`}`);
  }
  const rowsRead = data.meta?.rows_read ?? (data.results?.length ?? 0);
  const rowsWritten = data.meta?.rows_written ?? 0;
  recordDbUsage(rowsRead, rowsWritten);
  return {
    rows: data.results ?? [],
    meta: { rowsRead, rowsWritten, changes: data.meta?.changes },
  };
}

async function runViaD1Rest<T>(
  sql: string,
  params: unknown[]
): Promise<SqlResult<T>> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!.trim();
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID!.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN!.trim();
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql, params: sanitizeParams(params) }),
    signal: AbortSignal.timeout(10000),
  });

  const payload = (await res.json()) as {
    success?: boolean;
    errors?: Array<{ message?: string }>;
    result?: Array<{
      results?: T[];
      meta?: { rows_read?: number; rows_written?: number; changes?: number };
    }>;
  };

  if (!res.ok || !payload.success) {
    const errMsg = payload.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`;
    throw new Error(`Cloudflare D1 REST API error: ${errMsg}`);
  }

  const first = payload.result?.[0];
  const rowsRead = first?.meta?.rows_read ?? (first?.results?.length ?? 0);
  const rowsWritten = first?.meta?.rows_written ?? 0;
  recordDbUsage(rowsRead, rowsWritten);
  return {
    rows: first?.results ?? [],
    meta: { rowsRead, rowsWritten, changes: first?.meta?.changes },
  };
}

export async function executeSql<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<SqlResult<T>> {
  const mode = getDbMode();
  if (mode === "unconfigured") {
    throw new Error(
      "Cloudflare D1 is not configured in this production environment. Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID, and CLOUDFLARE_API_TOKEN (or D1_GATEWAY_URL and D1_GATEWAY_TOKEN)."
    );
  }

  if (isWriteStatement(sql)) {
    assertD1WriteQuotaAvailable(1);
  } else {
    assertD1ReadQuotaAvailable();
  }

  if (mode === "d1_gateway") return runViaD1Gateway<T>(sql, params);
  if (mode === "d1_rest") return runViaD1Rest<T>(sql, params);

  const sqlite = getLocalSqlite();
  const cleanParams = sanitizeParams(params);
  const upper = sql.trimStart().slice(0, 12).toUpperCase();
  if (upper.startsWith("SELECT") || upper.startsWith("WITH") || upper.startsWith("PRAGMA")) {
    const rows = sqlite.prepare(sql).all(...cleanParams) as T[];
    recordDbUsage(rows.length, 0);
    return { rows, meta: { rowsRead: rows.length, rowsWritten: 0 } };
  }

  const info = sqlite.prepare(sql).run(...cleanParams);
  const changes = Number(info.changes ?? 0);
  recordDbUsage(0, Math.max(1, changes));
  return { rows: [], meta: { rowsRead: 0, rowsWritten: changes, changes } };
}

export async function executeBatch(statements: SqlStatement[]): Promise<void> {
  if (statements.length === 0) return;
  const mode = getDbMode();

  if (mode === "d1_gateway") {
    const url = process.env.D1_GATEWAY_URL!.trim();
    const token = process.env.D1_GATEWAY_TOKEN!.trim();
    assertD1WriteQuotaAvailable(statements.length);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        batch: statements.map((s) => ({ sql: s.sql, params: sanitizeParams(s.params) })),
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`D1 Gateway batch failed: HTTP ${res.status}`);
    recordDbUsage(0, statements.length);
    return;
  }

  if (mode === "local_sqlite") {
    const sqlite = getLocalSqlite();
    sqlite.exec("BEGIN");
    try {
      for (const stmt of statements) {
        await executeSql(stmt.sql, stmt.params ?? []);
      }
      sqlite.exec("COMMIT");
    } catch (err) {
      sqlite.exec("ROLLBACK");
      throw err;
    }
    return;
  }

  // Cloudflare D1 REST API supports sequential execution or multi-statement SQL; run sequentially with parameterized params
  for (const stmt of statements) {
    await executeSql(stmt.sql, stmt.params ?? []);
  }
}

export async function checkDbHealth(): Promise<DbHealthInfo> {
  const mode = getDbMode();
  const started = Date.now();
  if (mode === "unconfigured") {
    return {
      mode,
      connected: false,
      latencyMs: 0,
      message: "Cloudflare D1 environment variables are not configured.",
    };
  }
  try {
    await executeSql("SELECT 1 AS ok");
    return {
      mode,
      connected: true,
      latencyMs: Date.now() - started,
      message:
        mode === "local_sqlite"
          ? "Connected to local SQLite development fallback (node:sqlite)."
          : `Connected to Cloudflare D1 via ${mode}.`,
    };
  } catch (err) {
    return {
      mode,
      connected: false,
      latencyMs: Date.now() - started,
      message: err instanceof Error ? err.message : "Database health check failed",
    };
  }
}

/**
 * Drizzle ORM instance backed by Cloudflare D1 REST API, Worker Gateway, or local SQLite.
 */
export const db = drizzle(
  async (sql, params, method) => {
    const { rows } = await executeSql<Record<string, unknown>>(sql, params);
    if (method === "run") {
      return { rows: [] };
    }
    if (method === "get") {
      const first = rows[0];
      return { rows: (first ? Object.values(first) : undefined) as unknown as unknown[] };
    }
    return { rows: rows.map((row) => Object.values(row)) };
  },
  { schema }
);

