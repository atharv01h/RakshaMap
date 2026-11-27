/**
 * @file Adapter for Government of India data.gov.in OGD Platform APIs.
 * Respects free API quotas and skips cleanly when DATA_GOV_IN_API_KEY is not configured.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { INDIA_STATES_AND_UTS } from "@/lib/geo/india-states";
import {
  fetchWithBackoff,
  type AdapterFetchResult,
  type IngestionAdapter,
  type NormalizedCrimeStat,
} from "../types";

export class DataGovInAdapter implements IngestionAdapter {
  name = "data_gov_in_ogd";
  sourceId = "src-datagovin";
  private resourceId: string;

  constructor(resourceId = process.env.DATA_GOV_IN_CRIME_RESOURCE_ID?.trim() || "") {
    this.resourceId = resourceId;
  }

  async fetchAndNormalize(): Promise<AdapterFetchResult> {
    const apiKey = process.env.DATA_GOV_IN_API_KEY?.trim();
    if (!apiKey || !this.resourceId) {
      return {
        available: false,
        reason:
          "DATA_GOV_IN_API_KEY or DATA_GOV_IN_CRIME_RESOURCE_ID is not set. Skipping without fabricating records.",
        records: [],
        qualityNotes: [
          {
            severity: "info",
            checkName: "credential_check",
            message: "data.gov.in adapter skipped because free OGD API key/resource ID is unconfigured.",
          },
        ],
      };
    }

    const url = `https://api.data.gov.in/resource/${encodeURIComponent(
      this.resourceId
    )}?api-key=${encodeURIComponent(apiKey)}&format=json&limit=100`;

    const res = await fetchWithBackoff(url);
    if (!res.ok) {
      return {
        available: false,
        reason: `data.gov.in returned HTTP ${res.status}`,
        records: [],
        qualityNotes: [
          {
            severity: "warning",
            checkName: "upstream_status",
            message: `data.gov.in API responded with HTTP ${res.status}`,
          },
        ],
      };
    }

    const json = (await res.json()) as {
      records?: Array<Record<string, string | number>>;
      updated_date?: string;
    };
    const rawRows = json.records ?? [];
    const normalized: NormalizedCrimeStat[] = [];
    const stateByName = new Map(
      INDIA_STATES_AND_UTS.map((s) => [s.name.toLowerCase(), s.id])
    );

    for (const row of rawRows) {
      const stateRaw = String(row.state_ut ?? row.state ?? row.states_uts ?? "").trim().toLowerCase();
      const stateId = stateByName.get(stateRaw);
      const year = Number(row.year ?? row.reporting_year ?? 0);
      const count = Number(row.cases_reported ?? row.total ?? row.incidence ?? NaN);
      const category = String(row.crime_head ?? row.category ?? "").trim();

      if (!stateId || !Number.isInteger(year) || !Number.isFinite(count) || count < 0 || !category) {
        continue;
      }

      const lowerCat = category.toLowerCase();
      const safetyMode =
        lowerCat.includes("women") ||
        lowerCat.includes("rape") ||
        lowerCat.includes("stalking") ||
        lowerCat.includes("modesty")
          ? "womens_safety"
          : "general_public_safety";

      normalized.push({
        sourceId: this.sourceId,
        stateId,
        districtId: null,
        cityId: null,
        geographicalPrecision: "state",
        reportingYear: year,
        reportingPeriod: `${year}`,
        safetyMode,
        crimeCategory: category,
        incidentCount: Math.round(count),
        ratePerLakh: Number.isFinite(Number(row.rate)) ? Number(row.rate) : null,
        sourceUrl: `https://data.gov.in/resource/${this.resourceId}`,
        publicationDate: json.updated_date?.slice(0, 10) || new Date().toISOString().slice(0, 10),
        verificationStatus: "official_published",
        dataLicense: "Government Open Data License - India (GODL)",
        confidenceLevel: 0.85,
      });
    }

    return {
      available: true,
      records: normalized,
      qualityNotes: [
        {
          severity: "info",
          checkName: "ogd_parse",
          message: `Parsed ${normalized.length} normalized records from ${rawRows.length} OGD rows.`,
        },
      ],
    };
  }
}

