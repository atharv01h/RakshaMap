/**
 * @file Free-tier quota protection and in-memory sliding-window rate limiting.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { APP_CONFIG } from "@/config/app";

interface QuotaCounters {
  dayKey: string;
  estimatedRowsRead: number;
  estimatedRowsWritten: number;
  orsRequests: number;
  overpassRequests: number;
}

const getUtcDayKey = () => new Date().toISOString().slice(0, 10);

const counters: QuotaCounters = {
  dayKey: getUtcDayKey(),
  estimatedRowsRead: 0,
  estimatedRowsWritten: 0,
  orsRequests: 0,
  overpassRequests: 0,
};

function resetIfNewDay() {
  const today = getUtcDayKey();
  if (counters.dayKey !== today) {
    counters.dayKey = today;
    counters.estimatedRowsRead = 0;
    counters.estimatedRowsWritten = 0;
    counters.orsRequests = 0;
    counters.overpassRequests = 0;
  }
}

export function recordDbUsage(rowsRead: number, rowsWritten: number) {
  resetIfNewDay();
  counters.estimatedRowsRead += Math.max(0, rowsRead);
  counters.estimatedRowsWritten += Math.max(0, rowsWritten);
}

export function assertD1WriteQuotaAvailable(plannedWrites = 1) {
  resetIfNewDay();
  const limit = APP_CONFIG.freeTierQuotas.cloudflareD1.dailyRowWrites;
  if (counters.estimatedRowsWritten + plannedWrites > limit * 0.95) {
    throw new QuotaExceededError(
      "Cloudflare D1 daily free-tier write budget is nearly exhausted. Write deferred to protect free-tier quota."
    );
  }
}

export function assertD1ReadQuotaAvailable() {
  resetIfNewDay();
  const limit = APP_CONFIG.freeTierQuotas.cloudflareD1.dailyRowReads;
  if (counters.estimatedRowsRead > limit * 0.95) {
    throw new QuotaExceededError(
      "Cloudflare D1 daily free-tier read budget is nearly exhausted. Please retry after 00:00 UTC."
    );
  }
}

export function recordExternalApiCall(service: "ors" | "overpass"): boolean {
  resetIfNewDay();
  if (service === "ors") {
    if (counters.orsRequests >= APP_CONFIG.freeTierQuotas.openRouteService.dailyRequests * 0.95) {
      return false;
    }
    counters.orsRequests += 1;
    return true;
  }
  if (counters.overpassRequests >= 500) {
    return false;
  }
  counters.overpassRequests += 1;
  return true;
}

export function getQuotaSnapshot() {
  resetIfNewDay();
  const d1 = APP_CONFIG.freeTierQuotas.cloudflareD1;
  return {
    dayUtc: counters.dayKey,
    d1: {
      estimatedRowsRead: counters.estimatedRowsRead,
      dailyReadLimit: d1.dailyRowReads,
      readUtilizationPct: Number(((counters.estimatedRowsRead / d1.dailyRowReads) * 100).toFixed(4)),
      estimatedRowsWritten: counters.estimatedRowsWritten,
      dailyWriteLimit: d1.dailyRowWrites,
      writeUtilizationPct: Number(((counters.estimatedRowsWritten / d1.dailyRowWrites) * 100).toFixed(4)),
      approachingReadLimit: counters.estimatedRowsRead >= d1.dailyRowReads * d1.warnThresholdRatio,
      approachingWriteLimit: counters.estimatedRowsWritten >= d1.dailyRowWrites * d1.warnThresholdRatio,
    },
    external: {
      openRouteServiceCallsToday: counters.orsRequests,
      openRouteServiceDailyLimit: APP_CONFIG.freeTierQuotas.openRouteService.dailyRequests,
      overpassCallsToday: counters.overpassRequests,
    },
  };
}

export class QuotaExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QuotaExceededError";
  }
}

// Per-instance sliding-window rate limiter
// shortcut: in-memory per serverless instance, upgrade to Cloudflare Durable Objects/KV if multi-region enforcement is required
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
} {
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (rateBuckets.get(key) ?? []).filter((t) => t > cutoff);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, timestamps);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  timestamps.push(now);
  rateBuckets.set(key, timestamps);

  // Prevent unbounded growth on long-lived processes
  if (rateBuckets.size > 5000) {
    for (const [bucketKey, vals] of rateBuckets.entries()) {
      if (vals.every((t) => t <= cutoff)) rateBuckets.delete(bucketKey);
    }
  }

  return { allowed: true, remaining: maxRequests - timestamps.length, retryAfterSec: 0 };
}

