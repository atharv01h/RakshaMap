/**
 * @file CLI entrypoint for scheduled GitHub Actions or local data ingestion.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { runMigrations } from "@/lib/db/migrate";
import { runScheduledIngestion } from "./runner";

async function main() {
  await runMigrations();
  const summary = await runScheduledIngestion("cli");
  console.log(JSON.stringify({ ok: true, summary }, null, 2));
}

main().catch((err) => {
  console.error("Ingestion CLI failed:", err);
  process.exit(1);
});

