/**
 * @file Shared database query, batch, and mode types for Cloudflare D1 and local SQLite.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

export type DbMode = "d1_gateway" | "d1_rest" | "local_sqlite" | "unconfigured";

export interface SqlResult<T = Record<string, unknown>> {
  rows: T[];
  meta?: {
    rowsRead?: number;
    rowsWritten?: number;
    changes?: number;
  };
}

export interface SqlStatement {
  sql: string;
  params?: unknown[];
}

export interface DbHealthInfo {
  mode: DbMode;
  connected: boolean;
  latencyMs: number;
  message: string;
}

