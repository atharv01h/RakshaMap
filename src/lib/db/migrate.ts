/**
 * @file Idempotent SQL migration runner for Cloudflare D1 and local SQLite.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import fs from "node:fs";
import path from "node:path";
import { executeSql } from "./client";

function splitSqlStatements(sqlText: string): string[] {
  return sqlText
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) =>
      s
        .split(/\r?\n/)
        .filter((line) => !line.trimStart().startsWith("--"))
        .join("\n")
        .trim()
    )
    .filter((s) => s.length > 0 && !s.toUpperCase().startsWith("PRAGMA"));
}

export async function runMigrations(migrationsDir?: string): Promise<string[]> {
  const dir = migrationsDir ?? path.resolve(process.cwd(), "drizzle", "migrations");
  if (!fs.existsSync(dir)) {
    throw new Error(`Migrations directory not found: ${dir}`);
  }

  await executeSql(
    `CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`
  );

  const appliedRes = await executeSql<{ id: string }>(
    `SELECT id FROM schema_migrations`
  );
  const applied = new Set(appliedRes.rows.map((r) => r.id));

  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const newlyApplied: string[] = [];

  for (const file of files) {
    if (applied.has(file)) continue;
    const fullPath = path.join(dir, file);
    const content = fs.readFileSync(fullPath, "utf8");
    const statements = splitSqlStatements(content);

    for (const stmt of statements) {
      await executeSql(stmt);
    }

    await executeSql(
      `INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)`,
      [file, new Date().toISOString()]
    );
    newlyApplied.push(file);
  }

  return newlyApplied;
}

// Allow CLI execution: `npm run db:migrate`
if (
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("migrate.ts")
) {
  runMigrations()
    .then((applied) => {
      console.log(
        applied.length > 0
          ? `Applied migrations: ${applied.join(", ")}`
          : "All migrations already applied."
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}

