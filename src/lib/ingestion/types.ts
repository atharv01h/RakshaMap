/**
 * @file Modular data ingestion types, Zod validation, and exponential-backoff fetcher.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { z } from "zod";

export const NormalizedCrimeStatSchema = z.object({
  sourceId: z.string().min(1),
  stateId: z.string().min(1),
  districtId: z.string().nullable().default(null),
  cityId: z.string().nullable().default(null),
  geographicalPrecision: z.enum(["state", "district", "city"]),
  reportingYear: z.number().int().min(1990).max(2035),
  reportingPeriod: z.string().min(1),
  safetyMode: z.enum(["womens_safety", "general_public_safety"]),
  crimeCategory: z.string().min(2).max(160),
  incidentCount: z.number().int().nonnegative(),
  ratePerLakh: z.number().nonnegative().nullable().default(null),
  sourceUrl: z.string().url(),
  publicationDate: z.string().min(4),
  verificationStatus: z.enum(["official_published", "verified"]),
  dataLicense: z.string().min(2),
  confidenceLevel: z.number().min(0).max(1),
});

export type NormalizedCrimeStat = z.infer<typeof NormalizedCrimeStatSchema>;

export interface AdapterFetchResult {
  available: boolean;
  reason?: string;
  records: NormalizedCrimeStat[];
  qualityNotes: Array<{ severity: "info" | "warning" | "error"; checkName: string; message: string }>;
}

export interface IngestionAdapter {
  name: string;
  sourceId: string;
  fetchAndNormalize(): Promise<AdapterFetchResult>;
}

export async function fetchWithBackoff(
  url: string,
  init: RequestInit = {},
  maxAttempts = 3
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: init.signal ?? AbortSignal.timeout(10000),
        headers: {
          "User-Agent": "RakshaMap-India/1.0 (+https://github.com/atharv01h/RakshaMap)",
          ...(init.headers ?? {}),
        },
      });
      if (res.status === 429 || res.status >= 500) {
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt - 1)));
          continue;
        }
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt - 1)));
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Network request failed after retries");
}

