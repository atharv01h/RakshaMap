/**
 * @file Explainable statistical risk analysis engine for RakshaMap India.
 * Separates documented risk from data confidence and never fabricates safety scores.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

export type SafetyMode = "womens_safety" | "general_public_safety";
export type RiskBand = "green" | "yellow" | "orange" | "red" | "grey";
export type ConfidenceLabel = "high" | "moderate" | "low" | "insufficient";
export type GeographicalPrecision = "state" | "district" | "city" | "area" | "street";

export interface RiskEvidenceRecord {
  crimeCategory: string;
  safetyMode: SafetyMode;
  incidentCount: number;
  ratePerLakh?: number | null;
  severityWeight: number;
  reportingYear: number;
  reportingPeriod: string;
  geographicalPrecision: GeographicalPrecision;
  sourceName: string;
  sourceUrl: string;
  sourceReliability: number; // 0..1
  publicationDate: string;
  verificationStatus: "official_published" | "verified" | "corroborated" | "unverified";
  timeOfDayBucket?: "day" | "night" | "unknown";
}

export interface ScoringConfig {
  version: string;
  referenceYear: number;
  minConfidenceForClassification: number;
  recencyHalfLifeYears: number;
  bandThresholds: {
    greenMax: number;
    yellowMax: number;
    orangeMax: number;
  };
}

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  version: "v1.0.0-explainable",
  referenceYear: 2026,
  minConfidenceForClassification: 0.35,
  recencyHalfLifeYears: 3.0,
  bandThresholds: {
    greenMax: 25,
    yellowMax: 50,
    orangeMax: 75,
  },
};

export interface RiskAssessmentOutput {
  scoreVersion: string;
  safetyMode: SafetyMode;
  riskBand: RiskBand;
  riskLabel: string;
  documentedRiskIndex: number | null;
  confidenceScore: number;
  confidenceLabel: ConfidenceLabel;
  verifiedIncidentsTotal: number;
  reportingPeriod: string;
  geographicalPrecision: GeographicalPrecision;
  categoryBreakdown: Array<{ category: string; count: number; ratePerLakh: number | null }>;
  sources: Array<{ name: string; url: string; publicationDate: string }>;
  explanation: string;
  methodologyNotes: string[];
}

export const RISK_BAND_META: Record<
  RiskBand,
  {
    label: string;
    shortLabel: string;
    pattern: "solid-check" | "diagonal-dots" | "crosshatch" | "dense-stripe" | "neutral-grid";
    hex: string;
    accessibleBadge: string;
  }
> = {
  green: {
    label: "Lower documented risk with sufficient evidence",
    shortLabel: "Lower Risk",
    pattern: "solid-check",
    hex: "#15803d",
    accessibleBadge: "L",
  },
  yellow: {
    label: "Moderate documented risk",
    shortLabel: "Moderate Risk",
    pattern: "diagonal-dots",
    hex: "#ca8a04",
    accessibleBadge: "M",
  },
  orange: {
    label: "Elevated documented risk",
    shortLabel: "Elevated Risk",
    pattern: "crosshatch",
    hex: "#ea580c",
    accessibleBadge: "E",
  },
  red: {
    label: "High documented risk",
    shortLabel: "High Risk",
    pattern: "dense-stripe",
    hex: "#dc2626",
    accessibleBadge: "H",
  },
  grey: {
    label: "Insufficient reliable data",
    shortLabel: "Insufficient Data",
    pattern: "neutral-grid",
    hex: "#64748b",
    accessibleBadge: "?",
  },
};

const PRECISION_RANK: Record<GeographicalPrecision, number> = {
  street: 1.0,
  area: 0.9,
  city: 0.78,
  district: 0.65,
  state: 0.45,
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function getFinestPrecision(records: RiskEvidenceRecord[]): GeographicalPrecision {
  if (records.length === 0) return "district";
  let best: GeographicalPrecision = "state";
  for (const r of records) {
    if (PRECISION_RANK[r.geographicalPrecision] > PRECISION_RANK[best]) {
      best = r.geographicalPrecision;
    }
  }
  return best;
}

export function evaluateLocationSafety(params: {
  locationName: string;
  safetyMode: SafetyMode;
  records: RiskEvidenceRecord[];
  populationEstimate?: number | null;
  requestedPrecision?: GeographicalPrecision;
  config?: ScoringConfig;
}): RiskAssessmentOutput {
  const cfg = params.config ?? DEFAULT_SCORING_CONFIG;
  const relevant = params.records.filter(
    (r) =>
      r.safetyMode === params.safetyMode &&
      r.verificationStatus !== "unverified" &&
      r.incidentCount >= 0
  );

  const requestedPrecision = params.requestedPrecision ?? getFinestPrecision(relevant);

  // Never infer lower risk from missing data; never show street-level classification without street-level data.
  const hasStreetSupport = relevant.some((r) => r.geographicalPrecision === "street");
  if (
    relevant.length === 0 ||
    (requestedPrecision === "street" && !hasStreetSupport)
  ) {
    return {
      scoreVersion: cfg.version,
      safetyMode: params.safetyMode,
      riskBand: "grey",
      riskLabel: RISK_BAND_META.grey.label,
      documentedRiskIndex: null,
      confidenceScore: 0,
      confidenceLabel: "insufficient",
      verifiedIncidentsTotal: 0,
      reportingPeriod: "Unavailable",
      geographicalPrecision: requestedPrecision,
      categoryBreakdown: [],
      sources: [],
      explanation: `Insufficient verified data available for this location (${params.locationName}) under ${
        params.safetyMode === "womens_safety" ? "Women's Safety" : "General Public Safety"
      } mode at ${requestedPrecision}-level precision. RakshaMap never classifies a location as lower risk merely because records are absent.`,
      methodologyNotes: [
        "No verified crime records matched this location and precision level.",
        "District-level statistics are not extrapolated down to individual streets.",
      ],
    };
  }

  let totalIncidents = 0;
  let weightedRateAccumulator = 0;
  let weightSum = 0;
  let reliabilitySum = 0;
  let recencySum = 0;

  const byCategory = new Map<string, { count: number; ratePerLakh: number | null }>();
  const sourceMap = new Map<string, { name: string; url: string; publicationDate: string }>();
  const years = new Set<number>();

  for (const r of relevant) {
    totalIncidents += r.incidentCount;
    years.add(r.reportingYear);

    const ageYears = Math.max(0, cfg.referenceYear - r.reportingYear);
    const recencyWeight = Math.pow(0.5, ageYears / cfg.recencyHalfLifeYears);
    const sourceRel = clamp01(r.sourceReliability);
    const precisionFactor = PRECISION_RANK[r.geographicalPrecision];

    // Prefer official ratePerLakh; otherwise derive normalized rate if population is known; else log-scaled count proxy
    let normalizedIntensity = 0;
    if (typeof r.ratePerLakh === "number" && r.ratePerLakh >= 0) {
      normalizedIntensity = r.ratePerLakh;
    } else if (params.populationEstimate && params.populationEstimate > 0) {
      normalizedIntensity = (r.incidentCount / params.populationEstimate) * 100_000;
    } else {
      normalizedIntensity = Math.log10(r.incidentCount + 1) * 18;
    }

    const effectiveWeight = Math.max(0.1, r.severityWeight) * recencyWeight * sourceRel;
    weightedRateAccumulator += normalizedIntensity * effectiveWeight;
    weightSum += effectiveWeight;
    reliabilitySum += sourceRel;
    recencySum += recencyWeight * precisionFactor;

    const prev = byCategory.get(r.crimeCategory) ?? { count: 0, ratePerLakh: null };
    byCategory.set(r.crimeCategory, {
      count: prev.count + r.incidentCount,
      ratePerLakh: r.ratePerLakh ?? prev.ratePerLakh,
    });

    if (!sourceMap.has(r.sourceUrl)) {
      sourceMap.set(r.sourceUrl, {
        name: r.sourceName,
        url: r.sourceUrl,
        publicationDate: r.publicationDate,
      });
    }
  }

  const avgReliability = reliabilitySum / relevant.length;
  const avgRecencyPrecision = recencySum / relevant.length;
  const coverageFactor = Math.min(1, relevant.length / 4);
  const confidenceScore = Number(
    clamp01(avgReliability * 0.45 + avgRecencyPrecision * 0.35 + coverageFactor * 0.2).toFixed(2)
  );

  const confidenceLabel: ConfidenceLabel =
    confidenceScore >= 0.72
      ? "high"
      : confidenceScore >= 0.5
        ? "moderate"
        : confidenceScore >= cfg.minConfidenceForClassification
          ? "low"
          : "insufficient";

  const finestPrecision = getFinestPrecision(relevant);
  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  const reportingPeriod = minYear === maxYear ? `${minYear}` : `${minYear}–${maxYear}`;

  if (confidenceScore < cfg.minConfidenceForClassification) {
    return {
      scoreVersion: cfg.version,
      safetyMode: params.safetyMode,
      riskBand: "grey",
      riskLabel: RISK_BAND_META.grey.label,
      documentedRiskIndex: null,
      confidenceScore,
      confidenceLabel: "insufficient",
      verifiedIncidentsTotal: totalIncidents,
      reportingPeriod,
      geographicalPrecision: finestPrecision,
      categoryBreakdown: Array.from(byCategory.entries()).map(([category, v]) => ({
        category,
        count: v.count,
        ratePerLakh: v.ratePerLakh,
      })),
      sources: Array.from(sourceMap.values()),
      explanation: `Available records for ${params.locationName} (${reportingPeriod}) have insufficient data confidence (${Math.round(
        confidenceScore * 100
      )}%) to assign a risk band. Review the raw verified counts below with caution.`,
      methodologyNotes: [
        "Confidence score fell below the minimum threshold required for classification.",
        "Documented risk and confidence are tracked independently.",
      ],
    };
  }

  // Normalize weighted rate into a 0..100 documented risk index (logarithmic saturation prevents outlier distortion)
  const meanWeightedIntensity = weightSum > 0 ? weightedRateAccumulator / weightSum : 0;
  const documentedRiskIndex = Number(
    Math.min(100, Math.max(0, 28 * Math.log1p(meanWeightedIntensity / 12))).toFixed(1)
  );

  let riskBand: RiskBand = "red";
  if (documentedRiskIndex <= cfg.bandThresholds.greenMax) {
    riskBand = "green";
  } else if (documentedRiskIndex <= cfg.bandThresholds.yellowMax) {
    riskBand = "yellow";
  } else if (documentedRiskIndex <= cfg.bandThresholds.orangeMax) {
    riskBand = "orange";
  }

  const modeTitle =
    params.safetyMode === "womens_safety" ? "Women's Safety" : "General Public Safety";
  const categoryBreakdown = Array.from(byCategory.entries())
    .map(([category, v]) => ({ category, count: v.count, ratePerLakh: v.ratePerLakh }))
    .sort((a, b) => b.count - a.count);
  const topCat = categoryBreakdown[0]?.category ?? "reported incidents";

  const explanation = `${params.locationName} shows a "${RISK_BAND_META[riskBand].label}" classification for ${modeTitle} (${finestPrecision}-level precision, period ${reportingPeriod}), based on ${totalIncidents.toLocaleString(
    "en-IN"
  )} verified recorded cases (largest category: ${topCat}). Data confidence is ${confidenceLabel} (${Math.round(
    confidenceScore * 100
  )}%). This index reflects historical documented records only—it is not a probability of experiencing crime and does not account for unreported incidents.`;

  return {
    scoreVersion: cfg.version,
    safetyMode: params.safetyMode,
    riskBand,
    riskLabel: RISK_BAND_META[riskBand].label,
    documentedRiskIndex,
    confidenceScore,
    confidenceLabel,
    verifiedIncidentsTotal: totalIncidents,
    reportingPeriod,
    geographicalPrecision: finestPrecision,
    categoryBreakdown,
    sources: Array.from(sourceMap.values()),
    explanation,
    methodologyNotes: [
      `Scoring model ${cfg.version} weights verified incident rate/frequency, severity, recency (half-life ${cfg.recencyHalfLifeYears} yrs), and source reliability.`,
      "Underreporting and police registration bias vary across jurisdictions; absence of reports never implies safety.",
      `Geographical precision is strictly ${finestPrecision}-level.`,
    ],
  };
}

