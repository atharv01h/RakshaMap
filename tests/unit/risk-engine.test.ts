import { describe, expect, it } from "vitest";
import { evaluateLocationSafety, type RiskEvidenceRecord } from "@/lib/risk/engine";
import { buildStreetTimeAdvisory } from "@/lib/risk/street-advisory";
import { computeLocalSunTimesIst } from "@/lib/geo/sun-times";
import { findDistrictCrimeContext } from "@/lib/geo/district-lookup";

const sampleOfficialRecord: RiskEvidenceRecord = {
  crimeCategory: "Crimes Against Women (IPC + SLL Total)",
  safetyMode: "womens_safety",
  incidentCount: 45331,
  ratePerLakh: 77.5,
  severityWeight: 1.0,
  reportingYear: 2022,
  reportingPeriod: "2022",
  geographicalPrecision: "state",
  sourceName: "NCRB Crime in India",
  sourceUrl: "https://ncrb.gov.in",
  sourceReliability: 0.95,
  publicationDate: "2023-12-03",
  verificationStatus: "official_published",
};

describe("Explainable Risk Engine", () => {
  it("returns grey with null index when crime records are missing (never green)", () => {
    const out = evaluateLocationSafety({
      locationName: "Sample District",
      safetyMode: "womens_safety",
      records: [],
      requestedPrecision: "district",
    });

    expect(out.riskBand).toBe("grey");
    expect(out.documentedRiskIndex).toBeNull();
    expect(out.confidenceLabel).toBe("insufficient");
    expect(out.explanation).toContain("Insufficient verified data available");
  });

  it("refuses to extrapolate state-level data to street-level classification", () => {
    const out = evaluateLocationSafety({
      locationName: "MG Road",
      safetyMode: "womens_safety",
      records: [sampleOfficialRecord],
      requestedPrecision: "street",
    });

    expect(out.riskBand).toBe("grey");
    expect(out.documentedRiskIndex).toBeNull();
  });

  it("keeps womens_safety and general_public_safety modes strictly isolated", () => {
    const out = evaluateLocationSafety({
      locationName: "Maharashtra",
      safetyMode: "general_public_safety",
      records: [sampleOfficialRecord],
      requestedPrecision: "state",
    });

    expect(out.riskBand).toBe("grey");
    expect(out.verifiedIncidentsTotal).toBe(0);
  });

  it("produces deterministic, explainable assessment for verified official records", () => {
    const out = evaluateLocationSafety({
      locationName: "Maharashtra",
      safetyMode: "womens_safety",
      records: [sampleOfficialRecord],
      requestedPrecision: "state",
    });

    expect(out.riskBand).not.toBe("grey");
    expect(out.documentedRiskIndex).toBeTypeOf("number");
    expect(out.confidenceScore).toBeGreaterThan(0.35);
    expect(out.explanation.toLowerCase()).not.toContain("completely safe");
    expect(out.sources[0]?.url).toBe("https://ncrb.gov.in");
  });

  it("computes distinct daytime vs night street readiness from real OSM lighting & road signals", () => {
    const litMain = buildStreetTimeAdvisory({
      snapshot: {
        streetName: "MG Road",
        highwayClass: "primary",
        litTag: "yes",
        hasSidewalk: true,
        streetlampCount250m: 12,
        footwayCount250m: 4,
        activePoiCount400m: 10,
        transitCount600m: 4,
        nearestPoliceMeters: 600,
        nearestHospitalMeters: 900,
        approvedCommunityWarnings: 0,
      },
      regionalAssessment: null,
      overpassAvailable: true,
    });
    expect(litMain.timeWindows).toHaveLength(4);
    expect(litMain.timeWindows.find((w) => w.id === "day")?.level).toBe("higher_readiness");

    const unlitAlley = buildStreetTimeAdvisory({
      snapshot: {
        streetName: "Service Lane",
        highwayClass: "service",
        litTag: "no",
        hasSidewalk: false,
        streetlampCount250m: 0,
        footwayCount250m: 0,
        activePoiCount400m: 0,
        transitCount600m: 0,
        nearestPoliceMeters: null,
        nearestHospitalMeters: null,
        approvedCommunityWarnings: 1,
      },
      regionalAssessment: null,
      overpassAvailable: true,
    });
    expect(unlitAlley.timeWindows.find((w) => w.id === "night")?.level).toBe("avoid_alone");

    const fallback = buildStreetTimeAdvisory({
      snapshot: {
        streetName: "Station Road",
        highwayClass: "secondary",
        litTag: "unknown",
        hasSidewalk: false,
        streetlampCount250m: 0,
        footwayCount250m: 0,
        activePoiCount400m: 0,
        transitCount600m: 0,
        nearestPoliceMeters: null,
        nearestHospitalMeters: null,
        approvedCommunityWarnings: 0,
      },
      regionalAssessment: null,
      overpassAvailable: false,
      localNewsCount: 2,
    });
    expect(fallback.environmentalBand).not.toBe("grey");
    expect(fallback.timeWindows).toHaveLength(4);
  });

  it("classifies busy vs silent streets from vector-tile building/POI density and computes sun & district data", () => {
    const busyStreet = buildStreetTimeAdvisory({
      snapshot: {
        streetName: "FC Road",
        highwayClass: "secondary",
        litTag: "unknown",
        hasSidewalk: false,
        streetlampCount250m: 0,
        footwayCount250m: 0,
        activePoiCount400m: 0,
        transitCount600m: 0,
        nearestPoliceMeters: null,
        nearestHospitalMeters: null,
        approvedCommunityWarnings: 0,
        vectorBuildingCount: 40,
        vectorPoiCount: 14,
        vectorTransitCount: 3,
      },
      regionalAssessment: null,
      overpassAvailable: false,
      sunTimes: computeLocalSunTimesIst(18.5204, 73.8415),
    });
    expect(busyStreet.crowdLevel).toBe("busy_active");
    expect(busyStreet.sunsetIst).toMatch(/^\d{2}:\d{2} IST$/);

    const silentLane = buildStreetTimeAdvisory({
      snapshot: {
        streetName: null,
        highwayClass: "service",
        litTag: "unknown",
        hasSidewalk: false,
        streetlampCount250m: 0,
        footwayCount250m: 0,
        activePoiCount400m: 0,
        transitCount600m: 0,
        nearestPoliceMeters: null,
        nearestHospitalMeters: null,
        approvedCommunityWarnings: 0,
        vectorBuildingCount: 0,
        vectorPoiCount: 0,
        vectorTransitCount: 0,
      },
      regionalAssessment: null,
      overpassAvailable: false,
    });
    expect(silentLane.crowdLevel).toBe("silent_isolated");

    const dist = findDistrictCrimeContext({ stateName: "Maharashtra", districtName: "Pune" });
    expect(dist).not.toBeNull();
    expect(dist?.reportingYear).toBe(2014);

    // Real WorldPop density differentiates dense Mumbai/Pune streets from silent rural stretches even with 0 Overpass/VT counts
    const denseCityStreet = buildStreetTimeAdvisory({
      snapshot: {
        streetName: "FC Road",
        highwayClass: "secondary",
        litTag: "unknown",
        hasSidewalk: false,
        streetlampCount250m: 0,
        footwayCount250m: 0,
        activePoiCount400m: 0,
        transitCount600m: 0,
        nearestPoliceMeters: null,
        nearestHospitalMeters: null,
        approvedCommunityWarnings: 0,
        populationDensityKm2: 13909,
        blockPopulation550m: 4064,
      },
      regionalAssessment: null,
      overpassAvailable: false,
    });
    expect(denseCityStreet.crowdLevel).toBe("busy_active");

    const ruralStretch = buildStreetTimeAdvisory({
      snapshot: {
        streetName: null,
        highwayClass: "unclassified",
        litTag: "unknown",
        hasSidewalk: false,
        streetlampCount250m: 0,
        footwayCount250m: 0,
        activePoiCount400m: 0,
        transitCount600m: 0,
        nearestPoliceMeters: null,
        nearestHospitalMeters: null,
        approvedCommunityWarnings: 0,
        populationDensityKm2: 34,
        blockPopulation550m: 9,
      },
      regionalAssessment: null,
      overpassAvailable: false,
    });
    expect(ruralStretch.crowdLevel).toBe("silent_isolated");
  });
});

