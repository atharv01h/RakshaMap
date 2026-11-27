/**
 * @file Job runner for modular data ingestion with deduplication, quality logging, and assessment refresh.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { executeBatch, executeSql } from "@/lib/db/client";
import type { SqlStatement } from "@/lib/db/types";
import { sha256Hex } from "@/lib/security/crypto";
import { DataGovInAdapter } from "./adapters/data-gov-in";
import { NcrbPortalCheckAdapter } from "./adapters/ncrb-csv";
import { NcrbDistrictCsvAdapter } from "./adapters/ncrb-district-csv";
import { NormalizedCrimeStatSchema, type IngestionAdapter, type NormalizedCrimeStat } from "./types";

export async function ingestNormalizedStats(
  records: NormalizedCrimeStat[],
  sourceId: string,
  adapterName: string,
  triggerType: "scheduled" | "manual_admin" | "cli"
) {
  const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = new Date().toISOString();

  await executeSql(
    `INSERT INTO data_ingestion_jobs (id, source_id, adapter_name, trigger_type, status, records_fetched, records_inserted, records_deduplicated, records_rejected, started_at)
     VALUES (?, ?, ?, ?, 'running', ?, 0, 0, 0, ?)`,
    [jobId, sourceId, adapterName, triggerType, records.length, startedAt]
  );

  let inserted = 0;
  let deduplicated = 0;
  let rejected = 0;
  const statements: SqlStatement[] = [];

  for (const rec of records) {
    const parsed = NormalizedCrimeStatSchema.safeParse(rec);
    if (!parsed.success) {
      rejected += 1;
      continue;
    }
    const r = parsed.data;
    const hash = sha256Hex(
      `${r.sourceId}:${r.stateId}:${r.districtId ?? ""}:${r.cityId ?? ""}:${r.reportingYear}:${r.safetyMode}:${r.crimeCategory}:${r.incidentCount}`
    );

    const existing = await executeSql<{ id: string }>(
      `SELECT id FROM crime_statistics WHERE record_hash = ? LIMIT 1`,
      [hash]
    );
    if (existing.rows.length > 0) {
      deduplicated += 1;
      continue;
    }

    const now = new Date().toISOString();
    statements.push({
      sql: `INSERT INTO crime_statistics
        (id, source_id, state_id, district_id, city_id, geographical_precision, reporting_year, reporting_period, safety_mode, crime_category, incident_count, rate_per_lakh, source_url, publication_date, verification_status, last_verified_at, data_license, confidence_level, record_hash, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        `stat-${hash.slice(0, 16)}`,
        r.sourceId,
        r.stateId,
        r.districtId,
        r.cityId,
        r.geographicalPrecision,
        r.reportingYear,
        r.reportingPeriod,
        r.safetyMode,
        r.crimeCategory,
        r.incidentCount,
        r.ratePerLakh,
        r.sourceUrl,
        r.publicationDate,
        r.verificationStatus,
        now,
        r.dataLicense,
        r.confidenceLevel,
        hash,
        now,
        now,
      ],
    });
    inserted += 1;
  }

  for (let i = 0; i < statements.length; i += 40) {
    await executeBatch(statements.slice(i, i + 40));
  }

  const finishedAt = new Date().toISOString();
  await executeSql(
    `UPDATE data_ingestion_jobs
     SET status = 'succeeded', records_inserted = ?, records_deduplicated = ?, records_rejected = ?, finished_at = ?
     WHERE id = ?`,
    [inserted, deduplicated, rejected, finishedAt, jobId]
  );

  return { jobId, fetched: records.length, inserted, deduplicated, rejected };
}

export async function runScheduledIngestion(triggerType: "scheduled" | "manual_admin" | "cli" = "scheduled") {
  const adapters: IngestionAdapter[] = [
    new NcrbPortalCheckAdapter(),
    new DataGovInAdapter(),
    new NcrbDistrictCsvAdapter(),
  ];
  const summary = [];

  for (const adapter of adapters) {
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const startedAt = new Date().toISOString();
    try {
      const result = await adapter.fetchAndNormalize();
      if (!result.available && result.records.length === 0) {
        await executeSql(
          `INSERT INTO data_ingestion_jobs (id, source_id, adapter_name, trigger_type, status, records_fetched, records_inserted, records_deduplicated, records_rejected, error_message, started_at, finished_at)
           VALUES (?, ?, ?, ?, 'skipped_unavailable', 0, 0, 0, 0, ?, ?, ?)`,
          [jobId, adapter.sourceId, adapter.name, triggerType, result.reason ?? "Source unavailable", startedAt, new Date().toISOString()]
        );
        summary.push({ adapter: adapter.name, status: "skipped_unavailable", reason: result.reason });
      } else {
        const res = await ingestNormalizedStats(result.records, adapter.sourceId, adapter.name, triggerType);
        summary.push({ adapter: adapter.name, status: "succeeded", ...res });
      }

      for (const note of result.qualityNotes) {
        await executeSql(
          `INSERT INTO data_quality_logs (id, job_id, source_id, severity, check_name, message, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            `dq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            null,
            adapter.sourceId,
            note.severity,
            note.checkName,
            note.message,
            new Date().toISOString(),
          ]
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Adapter execution failed";
      await executeSql(
        `INSERT INTO data_ingestion_jobs (id, source_id, adapter_name, trigger_type, status, records_fetched, records_inserted, records_deduplicated, records_rejected, error_message, started_at, finished_at)
         VALUES (?, ?, ?, ?, 'failed', 0, 0, 0, 0, ?, ?, ?)`,
        [jobId, adapter.sourceId, adapter.name, triggerType, msg, startedAt, new Date().toISOString()]
      );
      summary.push({ adapter: adapter.name, status: "failed", error: msg });
    }
  }

  return summary;
}

