/**
 * @file Real street-level environmental readiness, "eyes on the street" crowd proxy,
 * local sunset/dusk timing, and time-of-day safety guidance engine.
 * Combines OpenFreeMap vector tile density + OpenStreetMap Overpass + District/City/State NCRB + News.
 * Never fabricates street-level FIR counts.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import type { RiskAssessmentOutput, RiskBand } from "./engine";

export type TimeWindowId = "day" | "evening" | "night" | "late_night";
export type StreetReadinessLevel =
  | "higher_readiness"
  | "moderate_caution"
  | "elevated_caution"
  | "avoid_alone";

export type CrowdActivityLevel =
  | "busy_active"
  | "moderate_footfall"
  | "quiet_residential"
  | "silent_isolated";

export interface StreetFeatureSnapshot {
  streetName: string | null;
  highwayClass: string | null;
  litTag: "yes" | "no" | "unknown";
  hasSidewalk: boolean;
  streetlampCount250m: number;
  footwayCount250m: number;
  activePoiCount400m: number;
  transitCount600m: number;
  nearestPoliceMeters: number | null;
  nearestHospitalMeters: number | null;
  approvedCommunityWarnings: number;
  // Instant OpenFreeMap Vector Tile "Eyes on the Street" signals
  vectorBuildingCount?: number;
  vectorPoiCount?: number;
  vectorTransitCount?: number;
  vectorLanduse?: string | null;
  // Real 2025 WorldPop 100m population density
  populationDensityKm2?: number;
  blockPopulation550m?: number;
}

export interface TimeWindowAssessment {
  id: TimeWindowId;
  label: string;
  hours: string;
  level: StreetReadinessLevel;
  badgeText: string;
  colorHex: string;
  reason: string;
}

export interface StreetSafetyAdvisory {
  streetTitle: string;
  roadTypeLabel: string;
  crowdLevel: CrowdActivityLevel;
  crowdLabel: string;
  crowdSummary: string;
  sunsetIst?: string;
  sunriseIst?: string;
  overallSummary: string;
  environmentalBand: RiskBand;
  isSafeDaytimeSummary: string;
  isSafeNightSummary: string;
  timeWindows: TimeWindowAssessment[];
  womenSafetyTips: string[];
  signalsObserved: string[];
  transparencyNote: string;
}

const ROAD_LABELS: Record<string, string> = {
  motorway: "Major Highway",
  trunk: "National / State Trunk Road",
  primary: "Primary Arterial Road",
  secondary: "Secondary Urban Road",
  tertiary: "Connector / Neighborhood Road",
  minor: "Residential / Neighborhood Street",
  residential: "Residential Street",
  living_street: "Shared / Living Street",
  pedestrian: "Pedestrian Zone",
  footway: "Footpath / Walkway",
  unclassified: "Local / Minor Road",
  service: "Service Lane / Alley",
  track: "Unpaved Track",
  path: "Isolated Path",
};

export function buildStreetTimeAdvisory(params: {
  snapshot: StreetFeatureSnapshot;
  regionalAssessment: RiskAssessmentOutput | null;
  overpassAvailable: boolean;
  localNewsCount?: number;
  sunTimes?: { sunriseIst: string; sunsetIst: string };
}): StreetSafetyAdvisory {
  const {
    snapshot,
    regionalAssessment,
    overpassAvailable,
    localNewsCount = 0,
    sunTimes,
  } = params;
  const hw = snapshot.highwayClass ?? "unknown";
  const roadTypeLabel = ROAD_LABELS[hw] ?? "Local Street / Area";
  const streetTitle = snapshot.streetName || roadTypeLabel;

  const isMainRoad = [
    "primary",
    "secondary",
    "tertiary",
    "trunk",
    "pedestrian",
    "living_street",
  ].includes(hw);
  const isIsolatedRoad = ["service", "track", "path"].includes(hw);
  const explicitlyUnlit = snapshot.litTag === "no";

  // Combine WorldPop 2025 100m density + Overpass POIs + OpenFreeMap vector-tile buildings & POIs
  const buildings = snapshot.vectorBuildingCount ?? 0;
  const poisCombined = Math.max(
    snapshot.activePoiCount400m,
    snapshot.vectorPoiCount ?? 0
  );
  const transitCombined = Math.max(
    snapshot.transitCount600m,
    snapshot.vectorTransitCount ?? 0
  );
  const densityKm2 = snapshot.populationDensityKm2 ?? 0;
  const pop550m = snapshot.blockPopulation550m ?? 0;
  const landuse = snapshot.vectorLanduse ?? "";
  const isIsolatedLanduse = ["industrial", "cemetery", "forest", "farmland"].includes(
    landuse
  );

  // Crowd / Footfall Activity Proxy ("Many people vs Silent") anchored in WorldPop 2025 + POIs
  let crowdScore = 24;
  if (densityKm2 >= 12000) crowdScore += 42;
  else if (densityKm2 >= 6000) crowdScore += 32;
  else if (densityKm2 >= 2500) crowdScore += 20;
  else if (densityKm2 >= 800) crowdScore += 10;
  else if (densityKm2 > 0 && densityKm2 < 300) crowdScore -= 12;

  if (isMainRoad) crowdScore += 18;
  if (hw === "minor" || hw === "residential") crowdScore += 10;
  if (isIsolatedRoad) crowdScore -= 20;
  if (isIsolatedLanduse) crowdScore -= 16;

  if (buildings >= 25) crowdScore += 16;
  else if (buildings >= 8) crowdScore += 8;

  if (poisCombined >= 8) crowdScore += 18;
  else if (poisCombined >= 3) crowdScore += 10;
  if (transitCombined >= 1) crowdScore += 8;

  const popText =
    densityKm2 > 0
      ? `~${pop550m.toLocaleString("en-IN")} people in 550m block (${densityKm2.toLocaleString("en-IN")}/km², WorldPop 2025)`
      : "";

  let crowdLevel: CrowdActivityLevel = "quiet_residential";
  let crowdLabel = "Quiet / Fewer People Nearby";
  let crowdSummary = popText
    ? `${popText}. Fewer shops/transit stops mapped; becomes quiet after dusk.`
    : "Fewer shops/transit stops mapped nearby; street becomes noticeably quiet after dusk.";

  if (crowdScore >= 68) {
    crowdLevel = "busy_active";
    crowdLabel = "Busy / Many People Nearby";
    crowdSummary = `${popText ? `${popText}. ` : ""}High pedestrian & "eyes on the street" presence${
      poisCombined > 0 ? ` with ${poisCombined} shops/POIs` : ""
    }${buildings > 0 ? ` & ${buildings} buildings` : ""} nearby.`;
  } else if (crowdScore >= 46) {
    crowdLevel = "moderate_footfall";
    crowdLabel = "Moderate Neighborhood Footfall";
    crowdSummary = `${popText ? `${popText}. ` : ""}Inhabited urban/town stretch (${roadTypeLabel}${
      poisCombined > 0 ? `, ${poisCombined} shops/POIs` : ""
    }); active by day, calmer after 21:30.`;
  } else if (crowdScore < 26 || (isIsolatedRoad && densityKm2 < 2500)) {
    crowdLevel = "silent_isolated";
    crowdLabel = "Silent / Low-Footfall Stretch";
    crowdSummary = `${popText ? `${popText}. ` : ""}Low population/shop density or isolated lane/path with minimal natural surveillance. Avoid walking alone after sunset.`;
  }

  const hasGoodLighting =
    snapshot.litTag === "yes" ||
    snapshot.streetlampCount250m >= 4 ||
    (isMainRoad && poisCombined >= 6);
  const hasEmergencyNearby =
    snapshot.nearestPoliceMeters !== null && snapshot.nearestPoliceMeters <= 1500;
  const regionalElevated =
    regionalAssessment?.riskBand === "red" || regionalAssessment?.riskBand === "orange";

  let dayScore = 58;
  if (crowdLevel === "busy_active") dayScore += 24;
  else if (crowdLevel === "moderate_footfall") dayScore += 12;
  else if (crowdLevel === "silent_isolated") dayScore -= 24;
  if (isMainRoad) dayScore += 10;
  if (hasEmergencyNearby) dayScore += 6;
  if (regionalElevated) dayScore -= 8;
  dayScore -= Math.min(20, snapshot.approvedCommunityWarnings * 8);

  let nightScore = 36;
  if (hasGoodLighting) nightScore += 26;
  if (explicitlyUnlit) nightScore -= 25;
  if (crowdLevel === "busy_active") nightScore += 18;
  else if (crowdLevel === "silent_isolated") nightScore -= 24;
  if (isMainRoad) nightScore += 10;
  if (isIsolatedRoad) nightScore -= 20;
  if (hasEmergencyNearby) nightScore += 10;
  if (regionalElevated) nightScore -= 12;
  nightScore -= Math.min(25, snapshot.approvedCommunityWarnings * 10);

  const toLevel = (
    score: number
  ): { level: StreetReadinessLevel; badge: string; hex: string } => {
    if (score >= 70)
      return { level: "higher_readiness", badge: "Busier / Higher Readiness", hex: "#15803d" };
    if (score >= 48)
      return { level: "moderate_caution", badge: "Moderate Caution", hex: "#ca8a04" };
    if (score >= 28)
      return { level: "elevated_caution", badge: "Quiet / Elevated Caution", hex: "#ea580c" };
    return { level: "avoid_alone", badge: "Silent / Avoid Alone", hex: "#dc2626" };
  };

  const dayMeta = toLevel(dayScore);
  const eveningMeta = toLevel(Math.round(dayScore * 0.42 + nightScore * 0.58));
  const nightMeta = toLevel(nightScore);
  const lateNightMeta = toLevel(nightScore - 16);

  const lightingPhrase =
    snapshot.litTag === "yes"
      ? "street lighting tagged 'lit=yes'"
      : snapshot.litTag === "no"
        ? "marked unlit ('lit=no') in OpenStreetMap"
        : snapshot.streetlampCount250m > 0
          ? `${snapshot.streetlampCount250m} mapped streetlamp(s) within 250m`
          : isMainRoad && poisCombined >= 5
            ? "commercial main road with likely ambient lighting"
            : "street lighting is untagged in OpenStreetMap";

  const policePhrase =
    snapshot.nearestPoliceMeters !== null
      ? `nearest mapped police station is ${(snapshot.nearestPoliceMeters / 1000).toFixed(2)} km away`
      : "check SOS for nearest police stations";

  const sunsetNote = sunTimes ? `Local sunset today: ~${sunTimes.sunsetIst}. ` : "";

  const timeWindows: TimeWindowAssessment[] = [
    {
      id: "day",
      label: "Daytime",
      hours: "06:00 – 18:00",
      level: dayMeta.level,
      badgeText: dayMeta.badge,
      colorHex: dayMeta.hex,
      reason: `${crowdLabel} (${
        buildings > 0 ? `${buildings} buildings, ${poisCombined} shops/POIs` : roadTypeLabel
      }); daylight visibility.`,
    },
    {
      id: "evening",
      label: "Evening",
      hours: "18:00 – 21:00",
      level: eveningMeta.level,
      badgeText: eveningMeta.badge,
      colorHex: eveningMeta.hex,
      reason: `${sunsetNote}${
        poisCombined >= 4
          ? `Active shops/transit (${poisCombined} POIs) keep people on the street into evening.`
          : `Fewer commercial places open after dusk; ${lightingPhrase}.`
      }`,
    },
    {
      id: "night",
      label: "Night",
      hours: "21:00 – 00:00",
      level: nightMeta.level,
      badgeText: nightMeta.badge,
      colorHex: nightMeta.hex,
      reason: `Most local shops close after 21:30–22:00 making residential lanes silent. ${lightingPhrase}; ${policePhrase}.`,
    },
    {
      id: "late_night",
      label: "Late Night",
      hours: "00:00 – 05:00",
      level: lateNightMeta.level,
      badgeText: lateNightMeta.badge,
      colorHex: lateNightMeta.hex,
      reason:
        "Almost all Indian streets have minimal footfall after midnight. Use verified transport and share live location.",
    },
  ];

  const environmentalBand: RiskBand =
    nightMeta.level === "higher_readiness"
      ? "green"
      : nightMeta.level === "moderate_caution"
        ? "yellow"
        : nightMeta.level === "elevated_caution"
          ? "orange"
          : "red";

  const signalsObserved: string[] = [
    `Activity / Crowd Proxy: ${crowdLabel}${popText ? ` — ${popText}` : ` (${buildings} buildings, ${poisCombined} POIs)`}`,
    `Road type: ${roadTypeLabel}${landuse ? ` • Landuse: ${landuse}` : ""}`,
    overpassAvailable
      ? `Lighting: ${lightingPhrase}`
      : `Lighting: Live Overpass streetlamp lookup skipped/busy; inferred from ${roadTypeLabel}`,
    snapshot.hasSidewalk || snapshot.footwayCount250m > 0
      ? "Pedestrian sidewalk/footpath mapped nearby"
      : "Sidewalk/footpath unmapped; stay on visible main edge",
    ...(sunTimes ? [`Today's local sun: Sunrise ${sunTimes.sunriseIst} • Sunset ${sunTimes.sunsetIst}`] : []),
    ...(localNewsCount > 0 ? [`${localNewsCount} recent local safety news item(s) fetched`] : []),
    ...(snapshot.approvedCommunityWarnings > 0
      ? [`${snapshot.approvedCommunityWarnings} approved community safety observation(s) nearby`]
      : []),
  ];

  const womenSafetyTips: string[] = [
    crowdLevel === "busy_active"
      ? "Busy corridor with shops/buildings during daytime & evening; still avoid isolated side-lanes after 21:30."
      : "This stretch appears quieter with fewer open shops—prefer nearby primary/main roads after sunset.",
    sunTimes
      ? `Local sunset is around ${sunTimes.sunsetIst}; plan solo walking trips before dusk where lighting is unverified.`
      : "Plan solo walking trips before dusk where street lighting is unverified.",
    "Keep Emergency 112 / Women Helpline 1091 and a trusted contact ready in RakshaMap SOS.",
  ];

  return {
    streetTitle,
    roadTypeLabel,
    crowdLevel,
    crowdLabel,
    crowdSummary,
    sunsetIst: sunTimes?.sunsetIst,
    sunriseIst: sunTimes?.sunriseIst,
    overallSummary: `${streetTitle} (${crowdLabel}): ${dayMeta.badge} by day; ${nightMeta.badge.toLowerCase()} at night.`,
    environmentalBand,
    isSafeDaytimeSummary: `${dayMeta.badge} (06:00–18:00)`,
    isSafeNightSummary: `${nightMeta.badge} (21:00–05:00)`,
    timeWindows,
    womenSafetyTips,
    signalsObserved,
    transparencyNote:
      "Transparency: Crowd activity ('busy' vs 'silent') is estimated from OpenFreeMap building, shop/POI, transit, and road-class density plus local sunset time—combined with verified NCRB district/city/state statistics and live local news. India does not publish street-by-street police FIR counts.",
  };
}
