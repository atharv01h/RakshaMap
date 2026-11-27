/**
 * @file Open NCRB historical district-level CSV adapter (navneet-nmk/Indian-Crime-Data, Year 2014).
 * Preserves exact 2014 year and district precision; never mislabels historical rows as current.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { INDIA_STATES_AND_UTS } from "@/lib/geo/india-states";
import {
  fetchWithBackoff,
  type AdapterFetchResult,
  type IngestionAdapter,
  type NormalizedCrimeStat,
} from "../types";

const SOURCE_URL =
  "https://raw.githubusercontent.com/navneet-nmk/Indian-Crime-Data/master/crime_data.csv";

export class NcrbDistrictCsvAdapter implements IngestionAdapter {
  name = "ncrb_historical_district_csv";
  sourceId = "src-opencity";

  async fetchAndNormalize(): Promise<AdapterFetchResult> {
    try {
      const res = await fetchWithBackoff(SOURCE_URL, {}, 2);
      if (!res.ok) {
        return {
          available: false,
          reason: `Historical district CSV returned HTTP ${res.status}`,
          records: [],
          qualityNotes: [
            {
              severity: "warning",
              checkName: "district_csv_fetch",
              message: `Upstream returned HTTP ${res.status}`,
            },
          ],
        };
      }

      const text = await res.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        return {
          available: false,
          reason: "District CSV contained no data rows",
          records: [],
          qualityNotes: [],
        };
      }

      const headers = lines[0]!.split(",").map((h) => h.trim());
      const stateIdx = headers.indexOf("States/UTs");
      const distIdx = headers.indexOf("District");
      const yearIdx = headers.indexOf("Year");
      const rapeIdx = headers.indexOf("Rape");
      const murderIdx = headers.indexOf("Murder");

      const stateByName = new Map(
        INDIA_STATES_AND_UTS.map((s) => [s.name.toLowerCase().replace(" (nct)", ""), s.id])
      );
      stateByName.set("delhi ut", "in-dl");
      stateByName.set("a & n islands", "in-an");

      const records: NormalizedCrimeStat[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i]!.split(",");
        const stName = (cols[stateIdx] ?? "").trim().toLowerCase();
        const distName = (cols[distIdx] ?? "").trim();
        const year = Number(cols[yearIdx] ?? 0);
        if (!distName || distName.toLowerCase() === "total" || !Number.isInteger(year)) continue;
        const stateId = stateByName.get(stName);
        if (!stateId) continue;

        const rapeCount = Number(cols[rapeIdx] ?? 0);
        const murderCount = Number(cols[murderIdx] ?? 0);

        if (Number.isFinite(rapeCount) && rapeCount >= 0) {
          records.push({
            sourceId: this.sourceId,
            stateId,
            districtId: null,
            cityId: null,
            geographicalPrecision: "district",
            reportingYear: year,
            reportingPeriod: `${year} (${distName} District)`,
            safetyMode: "womens_safety",
            crimeCategory: `Reported Rape Cases (${distName} District)`,
            incidentCount: Math.round(rapeCount),
            ratePerLakh: null,
            sourceUrl: SOURCE_URL,
            publicationDate: "2015-08-01",
            verificationStatus: "official_published",
            dataLicense: "Public NCRB Historical Mirror (Attribute NCRB)",
            confidenceLevel: 0.65,
          });
        }
        if (Number.isFinite(murderCount) && murderCount >= 0) {
          records.push({
            sourceId: this.sourceId,
            stateId,
            districtId: null,
            cityId: null,
            geographicalPrecision: "district",
            reportingYear: year,
            reportingPeriod: `${year} (${distName} District)`,
            safetyMode: "general_public_safety",
            crimeCategory: `Reported Murder Cases (${distName} District)`,
            incidentCount: Math.round(murderCount),
            ratePerLakh: null,
            sourceUrl: SOURCE_URL,
            publicationDate: "2015-08-01",
            verificationStatus: "official_published",
            dataLicense: "Public NCRB Historical Mirror (Attribute NCRB)",
            confidenceLevel: 0.65,
          });
        }
      }

      return {
        available: true,
        records: records.slice(0, 400),
        qualityNotes: [
          {
            severity: "info",
            checkName: "district_csv_parse",
            message: `Parsed ${records.length} historical 2014 district records (capped at 400 per run to stay well within D1 free writes).`,
          },
        ],
      };
    } catch (err) {
      return {
        available: false,
        reason: err instanceof Error ? err.message : "District CSV fetch failed",
        records: [],
        qualityNotes: [],
      };
    }
  }
}

