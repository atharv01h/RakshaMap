/**
 * @file Location safety inspection API combining:
 * 1. OpenFreeMap vector-tile "eyes on the street" crowd/POI/building counts
 * 2. Local astronomical sunrise/sunset times
 * 3. Live Overpass emergency facilities & streetlamp enrichment
 * 4. Verified NCRB State (36), Metro City (19), and Historical District (802) crime records
 * 5. Live Google News India RSS headlines & Safety Message by Atharv Hatwar
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { NextRequest, NextResponse } from "next/server";
import { latLngToCell } from "h3-js";
import { z } from "zod";
import { CREATOR_CONFIG } from "@/config/creator";
import { executeSql } from "@/lib/db/client";
import { findDistrictCrimeContext } from "@/lib/geo/district-lookup";
import { reverseGeocodeIndia } from "@/lib/geo/geocoder";
import { queryNearbyFacilitiesAndEnvironment } from "@/lib/geo/overpass";
import { computeLocalSunTimesIst } from "@/lib/geo/sun-times";
import { queryLocalPopulationDensity } from "@/lib/geo/worldpop";
import { queryLocalSafetyNews } from "@/lib/ingestion/adapters/news-rss";
import {
  evaluateLocationSafety,
  type GeographicalPrecision,
  type RiskEvidenceRecord,
} from "@/lib/risk/engine";
import { buildStreetTimeAdvisory } from "@/lib/risk/street-advisory";

const InspectQuerySchema = z.object({
  lat: z.coerce.number().min(6.0).max(38.0),
  lng: z.coerce.number().min(67.5).max(98.0),
  mode: z.enum(["womens_safety", "general_public_safety"]).default("womens_safety"),
  precision: z.enum(["state", "district", "city", "area", "street"]).optional(),
  includeFacilities: z.enum(["true", "false"]).default("true"),
  vtBuildings: z.coerce.number().int().min(0).max(5000).optional(),
  vtPois: z.coerce.number().int().min(0).max(2000).optional(),
  vtTransit: z.coerce.number().int().min(0).max(500).optional(),
  vtRoadClass: z.string().max(40).optional(),
  vtStreetName: z.string().max(120).optional(),
  vtLanduse: z.string().max(40).optional(),
});

type EvidenceDbRow = {
  crime_category: string;
  safety_mode: "womens_safety" | "general_public_safety";
  incident_count: number;
  rate_per_lakh: number | null;
  reporting_year: number;
  reporting_period: string;
  geographical_precision: GeographicalPrecision;
  source_url: string;
  publication_date: string;
  verification_status: "official_published" | "verified";
  source_name: string;
  reliability_score: number;
};

export async function GET(req: NextRequest) {
  const parsed = InspectQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Coordinates must be within India bounds", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const {
    lat,
    lng,
    mode,
    precision,
    includeFacilities,
    vtBuildings,
    vtPois,
    vtTransit,
    vtRoadClass,
    vtStreetName,
    vtLanduse,
  } = parsed.data;

  const geo = await reverseGeocodeIndia(lat, lng);
  const sunTimes = computeLocalSunTimesIst(lat, lng);

  let stateEvidence: EvidenceDbRow[] = [];
  let cityEvidence: EvidenceDbRow[] = [];

  if (geo.state) {
    const res = await executeSql<EvidenceDbRow>(
      `SELECT cs.crime_category, cs.safety_mode, cs.incident_count, cs.rate_per_lakh,
              cs.reporting_year, cs.reporting_period, cs.geographical_precision,
              cs.source_url, cs.publication_date, cs.verification_status,
              src.name AS source_name, src.reliability_score
       FROM crime_statistics cs
       JOIN crime_sources src ON src.id = cs.source_id
       WHERE cs.state_id = ? AND cs.geographical_precision = 'state'
       ORDER BY cs.reporting_year DESC`,
      [geo.state.id]
    );
    stateEvidence = res.rows;
  }

  if (geo.nearestCity && geo.nearestCity.distanceKm <= 25) {
    const res = await executeSql<EvidenceDbRow>(
      `SELECT cs.crime_category, cs.safety_mode, cs.incident_count, cs.rate_per_lakh,
              cs.reporting_year, cs.reporting_period, cs.geographical_precision,
              cs.source_url, cs.publication_date, cs.verification_status,
              src.name AS source_name, src.reliability_score
       FROM crime_statistics cs
       JOIN crime_sources src ON src.id = cs.source_id
       WHERE cs.city_id = ?
       ORDER BY cs.reporting_year DESC`,
      [geo.nearestCity.id]
    );
    cityEvidence = res.rows;
  }

  const toRecords = (
    rows: EvidenceDbRow[],
    targetMode: "womens_safety" | "general_public_safety"
  ): RiskEvidenceRecord[] =>
    rows
      .filter((r) => r.safety_mode === targetMode)
      .map((r) => ({
        crimeCategory: r.crime_category,
        safetyMode: r.safety_mode,
        incidentCount: r.incident_count,
        ratePerLakh: r.rate_per_lakh,
        severityWeight: 1.0,
        reportingYear: r.reporting_year,
        reportingPeriod: r.reporting_period,
        geographicalPrecision: r.geographical_precision,
        sourceName: r.source_name,
        sourceUrl: r.source_url,
        sourceReliability: r.reliability_score,
        publicationDate: r.publication_date,
        verificationStatus: r.verification_status,
      }));

  const resolvedStreet = vtStreetName || geo.streetOrLocality;
  const locationLabel =
    [resolvedStreet, geo.nearestCity?.name, geo.districtName, geo.state?.name]
      .filter(Boolean)
      .join(", ") || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

  const effectivePrecision: GeographicalPrecision =
    precision ?? (resolvedStreet ? "street" : geo.nearestCity ? "city" : "state");

  const cityWomens =
    geo.nearestCity && cityEvidence.some((r) => r.safety_mode === "womens_safety")
      ? evaluateLocationSafety({
          locationName: geo.nearestCity.name,
          safetyMode: "womens_safety",
          records: toRecords(cityEvidence, "womens_safety"),
          requestedPrecision: "city",
        })
      : null;

  const cityGeneral =
    geo.nearestCity && cityEvidence.some((r) => r.safety_mode === "general_public_safety")
      ? evaluateLocationSafety({
          locationName: geo.nearestCity.name,
          safetyMode: "general_public_safety",
          records: toRecords(cityEvidence, "general_public_safety"),
          requestedPrecision: "city",
        })
      : null;

  const stateWomens = geo.state
    ? evaluateLocationSafety({
        locationName: geo.state.name,
        safetyMode: "womens_safety",
        records: toRecords(stateEvidence, "womens_safety"),
        requestedPrecision: "state",
      })
    : null;

  const stateGeneral = geo.state
    ? evaluateLocationSafety({
        locationName: geo.state.name,
        safetyMode: "general_public_safety",
        records: toRecords(stateEvidence, "general_public_safety"),
        requestedPrecision: "state",
      })
    : null;

  const districtMatch = findDistrictCrimeContext({
    stateName: geo.state?.name,
    districtName: geo.districtName,
    cityName: geo.nearestCity?.name,
  });

  const womensSafety =
    effectivePrecision === "street"
      ? evaluateLocationSafety({
          locationName: locationLabel,
          safetyMode: "womens_safety",
          records: [],
          requestedPrecision: "street",
        })
      : cityWomens ??
        stateWomens ??
        evaluateLocationSafety({
          locationName: locationLabel,
          safetyMode: "womens_safety",
          records: [],
          requestedPrecision: effectivePrecision,
        });

  const generalSafety =
    effectivePrecision === "street"
      ? evaluateLocationSafety({
          locationName: locationLabel,
          safetyMode: "general_public_safety",
          records: [],
          requestedPrecision: "street",
        })
      : cityGeneral ??
        stateGeneral ??
        evaluateLocationSafety({
          locationName: locationLabel,
          safetyMode: "general_public_safety",
          records: [],
          requestedPrecision: effectivePrecision,
        });

  const h3Res8 = latLngToCell(lat, lng, 8);
  const communityRes = await executeSql<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM community_reports WHERE h3_res8 = ? AND moderation_status = 'approved'`,
    [h3Res8]
  );
  const approvedCommunityWarnings = Number(communityRes.rows[0]?.cnt ?? 0);

  const advisoriesRes = await executeSql<{
    id: string;
    title: string;
    issuing_authority: string;
    source_url: string;
    category: string;
    severity: string;
    summary: string;
    published_at: string;
  }>(
    `SELECT id, title, issuing_authority, source_url, category, severity, summary, published_at
     FROM official_advisories
     WHERE is_active = 1 AND (state_id IS NULL OR state_id = ?)
     ORDER BY published_at DESC LIMIT 8`,
    [geo.state?.id ?? ""]
  );

  const newsQueryPlace =
    geo.nearestCity?.name || geo.districtName || geo.state?.name || "India";

  const [environmental, localNews, worldPop] = await Promise.all([
    includeFacilities === "true"
      ? queryNearbyFacilitiesAndEnvironment(lat, lng, 2500)
      : Promise.resolve(null),
    includeFacilities === "true"
      ? queryLocalSafetyNews(newsQueryPlace)
      : Promise.resolve({
          available: false,
          queryLabel: newsQueryPlace,
          items: [],
          sourceNote: "News lookup skipped in low-bandwidth inspection.",
        }),
    includeFacilities === "true"
      ? queryLocalPopulationDensity(lat, lng)
      : Promise.resolve({
          available: false,
          totalPopulation550m: 0,
          populationDensityKm2: 0,
          areaKm2: 0,
          dataYear: 2025,
          dataSource: "WorldPop Global2 R2025A",
        }),
  ]);

  const regionalBaseline =
    mode === "womens_safety" ? cityWomens ?? stateWomens : cityGeneral ?? stateGeneral;

  const resolvedLitTag =
    environmental?.streetSnapshot.litTag && environmental.streetSnapshot.litTag !== "unknown"
      ? environmental.streetSnapshot.litTag
      : geo.litTag;

  const streetAdvisory = buildStreetTimeAdvisory({
    snapshot: {
      ...(environmental?.streetSnapshot ?? {
        streetName: resolvedStreet,
        highwayClass: vtRoadClass ?? geo.osmRoadType,
        litTag: resolvedLitTag,
        hasSidewalk: geo.hasSidewalk,
        streetlampCount250m: 0,
        footwayCount250m: 0,
        activePoiCount400m: 0,
        transitCount600m: 0,
        nearestPoliceMeters: null,
        nearestHospitalMeters: null,
        approvedCommunityWarnings: 0,
      }),
      streetName: environmental?.streetSnapshot.streetName || resolvedStreet,
      highwayClass:
        environmental?.streetSnapshot.highwayClass || vtRoadClass || geo.osmRoadType,
      litTag: resolvedLitTag,
      hasSidewalk: Boolean(environmental?.streetSnapshot.hasSidewalk || geo.hasSidewalk),
      approvedCommunityWarnings,
      vectorBuildingCount: vtBuildings,
      vectorPoiCount: vtPois,
      vectorTransitCount: vtTransit,
      vectorLanduse: vtLanduse ?? null,
      populationDensityKm2: worldPop.populationDensityKm2,
      blockPopulation550m: worldPop.totalPopulation550m,
    },
    regionalAssessment: regionalBaseline,
    overpassAvailable: Boolean(environmental?.available),
    localNewsCount: localNews.items.length,
    sunTimes,
  });

  return NextResponse.json({
    coordinates: { lat, lng },
    location: {
      displayName: locationLabel,
      streetOrLocality: resolvedStreet,
      city: geo.nearestCity?.name ?? null,
      district: geo.districtName,
      state: geo.state,
      pinCode: geo.pinCode,
    },
    activeMode: mode,
    requestedPrecision: effectivePrecision,
    sunTimes,
    streetAdvisory,
    localNews,
    districtContext: districtMatch
      ? {
          districtName: districtMatch.record.d,
          stateName: districtMatch.record.s,
          reportingYear: districtMatch.reportingYear,
          sourceUrl: districtMatch.sourceUrl,
          sexualHarassment: districtMatch.record.sh,
          stalking: districtMatch.record.st,
          assaultOnWomen: districtMatch.record.aw,
          publicTransportHarassment: districtMatch.record.pt,
          theft: districtMatch.record.th,
          robbery: districtMatch.record.rb,
          totalIpc: districtMatch.record.tot,
        }
      : null,
    womensSafety,
    cityLevelContext:
      cityWomens || cityGeneral
        ? {
            cityName: geo.nearestCity?.name,
            womensSafety: cityWomens,
            generalSafety: cityGeneral,
          }
        : null,
    stateLevelContext:
      effectivePrecision !== "state" && stateWomens
        ? {
            note: `Street-level police FIR counts are not published nationwide in India. Showing verified ${geo.state?.name} state-level NCRB data separately alongside OpenFreeMap crowd/eyes-on-the-street signals & time-of-day guidance.`,
            womensSafety: stateWomens,
            generalSafety: stateGeneral,
          }
        : null,
    generalSafety,
    environmental,
    advisories: advisoriesRes.rows,
    creatorSafetyMessage: {
      title: CREATOR_CONFIG.safetyMessageTitle,
      message: CREATOR_CONFIG.safetyMessage,
      author: CREATOR_CONFIG.name,
      githubUrl: CREATOR_CONFIG.githubUrl,
    },
  });
}
