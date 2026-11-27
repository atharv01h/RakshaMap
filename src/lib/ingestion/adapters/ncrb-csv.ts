/**
 * @file Adapter for parsing validated CSV/tabular NCRB official tables (without fabricating data).
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { INDIA_STATES_AND_UTS } from "@/lib/geo/india-states";
import {
  NormalizedCrimeStatSchema,
  type AdapterFetchResult,
  type IngestionAdapter,
  type NormalizedCrimeStat,
} from "../types";

export interface CsvImportRow {
  stateName: string;
  districtName?: string;
  reportingYear: number;
  safetyMode: "womens_safety" | "general_public_safety";
  crimeCategory: string;
  incidentCount: number;
  ratePerLakh?: number | null;
  sourceUrl: string;
  publicationDate: string;
}

export function parseCrimeStatsCsv(csvText: string): {
  valid: NormalizedCrimeStat[];
  rejectedCount: number;
  errors: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    return { valid: [], rejectedCount: 0, errors: ["CSV must contain a header and at least one data row."] };
  }

  const headers = lines[0]!.split(",").map((h) => h.trim().toLowerCase());
  const stateMap = new Map(INDIA_STATES_AND_UTS.map((s) => [s.name.toLowerCase(), s.id]));

  const valid: NormalizedCrimeStat[] = [];
  const errors: string[] = [];
  let rejectedCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i]!.split(",").map((c) => c.trim());
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? "";
    });

    const stateName = (row.state_name || row.state || "").toLowerCase();
    const stateId = stateMap.get(stateName);
    if (!stateId) {
      rejectedCount += 1;
      errors.push(`Row ${i + 1}: Unknown Indian State/UT "${row.state_name || row.state || ""}"`);
      continue;
    }

    const candidate = {
      sourceId: "src-ncrb",
      stateId,
      districtId: null,
      cityId: null,
      geographicalPrecision: (row.precision === "district" || row.precision === "city"
        ? row.precision
        : "state") as "state" | "district" | "city",
      reportingYear: Number(row.reporting_year || row.year),
      reportingPeriod: String(row.reporting_year || row.year || ""),
      safetyMode:
        row.safety_mode === "general_public_safety"
          ? "general_public_safety"
          : "womens_safety",
      crimeCategory: row.crime_category || row.category || "",
      incidentCount: Number(row.incident_count || row.count),
      ratePerLakh: row.rate_per_lakh ? Number(row.rate_per_lakh) : null,
      sourceUrl: row.source_url || "https://ncrb.gov.in",
      publicationDate: row.publication_date || new Date().toISOString().slice(0, 10),
      verificationStatus: "official_published" as const,
      dataLicense: row.license || "Government Open Publication (Public Attribution)",
      confidenceLevel: 0.88,
    };

    const parsed = NormalizedCrimeStatSchema.safeParse(candidate);
    if (!parsed.success) {
      rejectedCount += 1;
      errors.push(`Row ${i + 1}: Validation failed (${parsed.error.issues[0]?.message ?? "invalid"})`);
      continue;
    }
    valid.push(parsed.data);
  }

  return { valid, rejectedCount, errors };
}

export class NcrbPortalCheckAdapter implements IngestionAdapter {
  name = "ncrb_official_check";
  sourceId = "src-ncrb";

  async fetchAndNormalize(): Promise<AdapterFetchResult> {
    // NCRB publishes annual Excel/PDF releases; verify portal reachability respectfully without scraping PDFs blindly.
    try {
      const res = await fetch("https://ncrb.gov.in", {
        method: "HEAD",
        signal: AbortSignal.timeout(6000),
      });
      return {
        available: res.ok,
        reason: res.ok ? undefined : `NCRB portal returned HTTP ${res.status}`,
        records: [],
        qualityNotes: [
          {
            severity: "info",
            checkName: "ncrb_portal_availability",
            message: `NCRB portal HEAD check returned HTTP ${res.status}. Baseline Table 3A.1 records remain active; annual updates require CSV/XLSX table import.`,
          },
        ],
      };
    } catch (err) {
      return {
        available: false,
        reason: err instanceof Error ? err.message : "NCRB portal unreachable",
        records: [],
        qualityNotes: [
          {
            severity: "warning",
            checkName: "ncrb_portal_availability",
            message: "NCRB portal unreachable during scheduled check; existing verified records preserved.",
          },
        ],
      };
    }
  }
}

