/**
 * @file Seed script inserting ONLY verified administrative boundaries, official source registries,
 * published NCRB Crime in India 2022 Table 3A.1, Table 1A.1 (all 36 States/UTs), Table 1B.1 & 3B.1
 * (19 Metropolitan Cities), and official national advisories. Zero fabricated records.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { latLngToCell } from "h3-js";
import { INDIA_STATES_AND_UTS } from "@/lib/geo/india-states";
import { sha256Hex } from "@/lib/security/crypto";
import {
  DEFAULT_SCORING_CONFIG,
  evaluateLocationSafety,
  type RiskEvidenceRecord,
} from "@/lib/risk/engine";
import { executeBatch, executeSql } from "./client";
import { runMigrations } from "./migrate";
import type { SqlStatement } from "./types";

interface CitySeed {
  id: string;
  stateId: string;
  name: string;
  slug: string;
  pinPrefix: string;
  lat: number;
  lng: number;
  isMetro: boolean;
  // Verified NCRB Crime in India 2022 Table 1B.1 (IPC Total)
  ipc2020?: number;
  ipc2021?: number;
  ipc2022?: number;
  ipcRate2022?: number;
  // Verified NCRB Crime in India 2022 Table 3B.1 (Crime Against Women)
  women2022?: number;
  womenRate2022?: number;
}

const MAJOR_CITIES: CitySeed[] = [
  { id: "city-delhi", stateId: "in-dl", name: "New Delhi / Delhi", slug: "delhi", pinPrefix: "110", lat: 28.6139, lng: 77.209, isMetro: true, ipc2020: 245844, ipc2021: 289045, ipc2022: 298988, ipcRate2022: 1832.6, women2022: 14158, womenRate2022: 186.9 },
  { id: "city-mumbai", stateId: "in-mh", name: "Mumbai", slug: "mumbai", pinPrefix: "400", lat: 19.076, lng: 72.8777, isMetro: true, ipc2020: 50158, ipc2021: 63689, ipc2022: 69289, ipcRate2022: 376.3, women2022: 6176, womenRate2022: 72.5 },
  { id: "city-pune", stateId: "in-mh", name: "Pune", slug: "pune", pinPrefix: "411", lat: 18.5204, lng: 73.8567, isMetro: true, ipc2020: 32513, ipc2021: 9511, ipc2022: 11074, ipcRate2022: 219.3, women2022: 2074, womenRate2022: 86.8 },
  { id: "city-nagpur", stateId: "in-mh", name: "Nagpur", slug: "nagpur", pinPrefix: "440", lat: 21.1458, lng: 79.0882, isMetro: true, ipc2020: 13457, ipc2021: 13312, ipc2022: 12889, ipcRate2022: 516.0 },
  { id: "city-bengaluru", stateId: "in-ka", name: "Bengaluru", slug: "bengaluru", pinPrefix: "560", lat: 12.9716, lng: 77.5946, isMetro: true, ipc2020: 19964, ipc2021: 21548, ipc2022: 28666, ipcRate2022: 337.3, women2022: 3924, womenRate2022: 96.7 },
  { id: "city-chennai", stateId: "in-tn", name: "Chennai", slug: "chennai", pinPrefix: "600", lat: 13.0827, lng: 80.2707, isMetro: true, ipc2020: 88388, ipc2021: 46077, ipc2022: 15086, ipcRate2022: 173.5, women2022: 736, womenRate2022: 17.1 },
  { id: "city-coimbatore", stateId: "in-tn", name: "Coimbatore", slug: "coimbatore", pinPrefix: "641", lat: 11.0168, lng: 76.9558, isMetro: true, ipc2020: 10112, ipc2021: 3738, ipc2022: 4542, ipcRate2022: 211.2 },
  { id: "city-kolkata", stateId: "in-wb", name: "Kolkata", slug: "kolkata", pinPrefix: "700", lat: 22.5726, lng: 88.3639, isMetro: true, ipc2020: 15517, ipc2021: 13067, ipc2022: 11038, ipcRate2022: 78.2, women2022: 1890, womenRate2022: 27.8 },
  { id: "city-hyderabad", stateId: "in-tg", name: "Hyderabad", slug: "hyderabad", pinPrefix: "500", lat: 17.385, lng: 78.4867, isMetro: true, ipc2020: 15978, ipc2021: 17951, ipc2022: 20668, ipcRate2022: 266.7, women2022: 3145, womenRate2022: 83.6 },
  { id: "city-jaipur", stateId: "in-rj", name: "Jaipur", slug: "jaipur", pinPrefix: "302", lat: 26.9124, lng: 75.7873, isMetro: true, ipc2020: 18940, ipc2021: 23339, ipc2022: 28171, ipcRate2022: 916.7, women2022: 3479, womenRate2022: 239.3 },
  { id: "city-lucknow", stateId: "in-up", name: "Lucknow", slug: "lucknow", pinPrefix: "226", lat: 26.8467, lng: 80.9462, isMetro: true, ipc2020: 14515, ipc2021: 14175, ipc2022: 15115, ipcRate2022: 521.0, women2022: 2231, womenRate2022: 161.4 },
  { id: "city-kanpur", stateId: "in-up", name: "Kanpur", slug: "kanpur", pinPrefix: "208", lat: 26.4499, lng: 80.3319, isMetro: true, ipc2020: 5450, ipc2021: 7237, ipc2022: 11721, ipcRate2022: 401.4 },
  { id: "city-ghaziabad", stateId: "in-up", name: "Ghaziabad", slug: "ghaziabad", pinPrefix: "201", lat: 28.6692, lng: 77.4538, isMetro: true, ipc2020: 7328, ipc2021: 12259, ipc2022: 9860, ipcRate2022: 418.0 },
  { id: "city-ahmedabad", stateId: "in-gj", name: "Ahmedabad", slug: "ahmedabad", pinPrefix: "380", lat: 23.0225, lng: 72.5714, isMetro: true, ipc2020: 61395, ipc2021: 24665, ipc2022: 22872, ipcRate2022: 360.1 },
  { id: "city-surat", stateId: "in-gj", name: "Surat", slug: "surat", pinPrefix: "395", lat: 21.1702, lng: 72.8311, isMetro: true, ipc2020: 33824, ipc2021: 32097, ipc2022: 9872, ipcRate2022: 215.3 },
  { id: "city-indore", stateId: "in-mp", name: "Indore", slug: "indore", pinPrefix: "452", lat: 22.7196, lng: 75.8577, isMetro: true, ipc2020: 13406, ipc2021: 16017, ipc2022: 16636, ipcRate2022: 767.7 },
  { id: "city-patna", stateId: "in-br", name: "Patna", slug: "patna", pinPrefix: "800", lat: 25.5941, lng: 85.1376, isMetro: true, ipc2020: 10286, ipc2021: 12137, ipc2022: 12522, ipcRate2022: 611.7 },
  { id: "city-kochi", stateId: "in-kl", name: "Kochi", slug: "kochi", pinPrefix: "682", lat: 9.9312, lng: 76.2673, isMetro: true, ipc2020: 5973, ipc2021: 5934, ipc2022: 13273, ipcRate2022: 626.7 },
  { id: "city-kozhikode", stateId: "in-kl", name: "Kozhikode", slug: "kozhikode", pinPrefix: "673", lat: 11.2588, lng: 75.7804, isMetro: true, ipc2020: 5013, ipc2021: 5139, ipc2022: 8074, ipcRate2022: 397.5 },
  { id: "city-bhopal", stateId: "in-mp", name: "Bhopal", slug: "bhopal", pinPrefix: "462", lat: 23.2599, lng: 77.4126, isMetro: false },
  { id: "city-bhubaneswar", stateId: "in-od", name: "Bhubaneswar", slug: "bhubaneswar", pinPrefix: "751", lat: 20.2961, lng: 85.8245, isMetro: false },
  { id: "city-guwahati", stateId: "in-as", name: "Guwahati", slug: "guwahati", pinPrefix: "781", lat: 26.1445, lng: 91.7362, isMetro: false },
  { id: "city-chandigarh", stateId: "in-ch", name: "Chandigarh", slug: "chandigarh", pinPrefix: "160", lat: 30.7333, lng: 76.7794, isMetro: false },
];

/** Verified NCRB Crime in India 2022 Table 3A.1 (Crime against Women IPC + SLL) */
const NCRB_TABLE_3A1_VERIFIED: Array<{
  stateId: string;
  cases2020: number;
  cases2021: number;
  cases2022: number;
  rate2022: number | null;
}> = [
  { stateId: "in-up", cases2020: 49385, cases2021: 56083, cases2022: 65743, rate2022: 58.6 },
  { stateId: "in-mh", cases2020: 31954, cases2021: 39526, cases2022: 45331, rate2022: 77.5 },
  { stateId: "in-rj", cases2020: 34535, cases2021: 40738, cases2022: 45058, rate2022: 114.8 },
  { stateId: "in-wb", cases2020: 36439, cases2021: 35884, cases2022: 34738, rate2022: 71.3 },
  { stateId: "in-mp", cases2020: 25640, cases2021: 30673, cases2022: 32765, rate2022: 76.8 },
  { stateId: "in-as", cases2020: 20869, cases2021: 23082, cases2022: 27728, rate2022: null },
  { stateId: "in-od", cases2020: 17837, cases2021: 20098, cases2022: 20274, rate2022: null },
  { stateId: "in-br", cases2020: 13400, cases2021: 14711, cases2022: 16920, rate2022: null },
  { stateId: "in-ap", cases2020: 16362, cases2021: 17909, cases2022: 16438, rate2022: null },
  { stateId: "in-tg", cases2020: 15374, cases2021: 17521, cases2022: 16027, rate2022: null },
  { stateId: "in-hr", cases2020: 9839, cases2021: 11370, cases2022: 14326, rate2022: null },
  { stateId: "in-dl", cases2020: 15310, cases2021: 13076, cases2022: 13640, rate2022: 144.4 },
  { stateId: "in-ka", cases2020: 14131, cases2021: 14078, cases2022: 13514, rate2022: null },
  { stateId: "in-kl", cases2020: 10034, cases2021: 11057, cases2022: 10461, rate2022: null },
  { stateId: "in-gj", cases2020: 8532, cases2021: 8133, cases2022: 8329, rate2022: null },
  { stateId: "in-jh", cases2020: 0, cases2021: 0, cases2022: 7932, rate2022: null },
  { stateId: "in-cg", cases2020: 0, cases2021: 0, cases2022: 7689, rate2022: null },
  { stateId: "in-tn", cases2020: 4463, cases2021: 5397, cases2022: 5822, rate2022: null },
  { stateId: "in-pb", cases2020: 5105, cases2021: 4620, cases2022: 5302, rate2022: null },
  { stateId: "in-uk", cases2020: 0, cases2021: 0, cases2022: 3365, rate2022: null },
  { stateId: "in-jk", cases2020: 0, cases2021: 0, cases2022: 3331, rate2022: null },
  { stateId: "in-hp", cases2020: 0, cases2021: 0, cases2022: 1721, rate2022: null },
  { stateId: "in-tr", cases2020: 0, cases2021: 0, cases2022: 751, rate2022: null },
  { stateId: "in-ml", cases2020: 0, cases2021: 0, cases2022: 694, rate2022: null },
  { stateId: "in-ch", cases2020: 0, cases2021: 0, cases2022: 467, rate2022: null },
  { stateId: "in-ar", cases2020: 0, cases2021: 0, cases2022: 366, rate2022: 52.7 },
  { stateId: "in-ga", cases2020: 0, cases2021: 0, cases2022: 329, rate2022: null },
  { stateId: "in-mn", cases2020: 0, cases2021: 0, cases2022: 215, rate2022: null },
  { stateId: "in-mz", cases2020: 0, cases2021: 0, cases2022: 179, rate2022: null },
  { stateId: "in-sk", cases2020: 0, cases2021: 0, cases2022: 131, rate2022: null },
  { stateId: "in-py", cases2020: 0, cases2021: 0, cases2022: 114, rate2022: null },
  { stateId: "in-nl", cases2020: 0, cases2021: 0, cases2022: 54, rate2022: null },
];

/** Verified NCRB Crime in India 2022 Table 1A.1 (Total Cognizable IPC Crimes — All 36 States & UTs) */
const NCRB_TABLE_1A1_VERIFIED: Array<{
  stateId: string;
  cases2020: number;
  cases2021: number;
  cases2022: number;
  rate2022: number;
}> = [
  { stateId: "in-ap", cases2020: 188997, cases2021: 179611, cases2022: 158547, rate2022: 299.0 },
  { stateId: "in-ar", cases2020: 2752, cases2021: 2668, cases2022: 2827, rate2022: 177.8 },
  { stateId: "in-as", cases2020: 131399, cases2021: 133238, cases2022: 149944, rate2022: 410.0 },
  { stateId: "in-br", cases2020: 80695, cases2021: 81374, cases2022: 86302, rate2022: 68.0 },
  { stateId: "in-cg", cases2020: 80010, cases2021: 86220, cases2022: 89770, rate2022: 290.5 },
  { stateId: "in-ga", cases2020: 2810, cases2021: 2674, cases2022: 2773, rate2022: 174.4 },
  { stateId: "in-gj", cases2020: 155753, cases2021: 137330, cases2022: 148881, rate2022: 208.2 },
  { stateId: "in-hr", cases2020: 131883, cases2021: 129670, cases2022: 133485, rate2022: 441.9 },
  { stateId: "in-hp", cases2020: 19006, cases2021: 18376, cases2022: 20448, rate2022: 269.8 },
  { stateId: "in-jh", cases2020: 49627, cases2021: 50028, cases2022: 58162, rate2022: 142.8 },
  { stateId: "in-ka", cases2020: 163654, cases2021: 156778, cases2022: 169324, rate2022: 246.2 },
  { stateId: "in-kl", cases2020: 71997, cases2021: 79461, cases2022: 91440, rate2022: 255.6 },
  { stateId: "in-mp", cases2020: 277556, cases2021: 277159, cases2022: 294629, rate2022: 330.2 },
  { stateId: "in-mh", cases2020: 352268, cases2021: 367534, cases2022: 398745, rate2022: 306.8 },
  { stateId: "in-mn", cases2020: 3366, cases2021: 3243, cases2022: 4206, rate2022: 127.5 },
  { stateId: "in-ml", cases2020: 3348, cases2021: 3674, cases2022: 3923, rate2022: 116.8 },
  { stateId: "in-mz", cases2020: 2344, cases2021: 2055, cases2022: 2339, rate2022: 182.7 },
  { stateId: "in-nl", cases2020: 1068, cases2021: 1223, cases2022: 1117, rate2022: 49.0 },
  { stateId: "in-od", cases2020: 97935, cases2021: 96033, cases2022: 138203, rate2022: 301.9 },
  { stateId: "in-pb", cases2020: 49870, cases2021: 46454, cases2022: 43738, rate2022: 142.9 },
  { stateId: "in-rj", cases2020: 193279, cases2021: 214552, cases2022: 236090, rate2022: 293.5 },
  { stateId: "in-sk", cases2020: 504, cases2021: 532, cases2022: 549, rate2022: 80.3 },
  { stateId: "in-tn", cases2020: 891700, cases2021: 322852, cases2022: 193913, rate2022: 252.8 },
  { stateId: "in-tg", cases2020: 135885, cases2021: 146131, cases2022: 151849, rate2022: 400.1 },
  { stateId: "in-tr", cases2020: 4010, cases2021: 4133, cases2022: 3653, rate2022: 88.7 },
  { stateId: "in-up", cases2020: 355110, cases2021: 357905, cases2022: 401787, rate2022: 171.6 },
  { stateId: "in-uk", cases2020: 13812, cases2021: 15704, cases2022: 16967, rate2022: 146.8 },
  { stateId: "in-wb", cases2020: 158060, cases2021: 157498, cases2022: 156503, rate2022: 158.5 },
  { stateId: "in-an", cases2020: 482, cases2021: 386, cases2022: 460, rate2022: 114.4 },
  { stateId: "in-ch", cases2020: 2583, cases2021: 2401, cases2022: 2941, rate2022: 240.5 },
  { stateId: "in-dh", cases2020: 441, cases2021: 490, cases2022: 1184, rate2022: 98.6 },
  { stateId: "in-dl", cases2020: 249192, cases2021: 291904, cases2022: 300429, rate2022: 1424.1 },
  { stateId: "in-jk", cases2020: 25233, cases2021: 27447, cases2022: 25915, rate2022: 191.4 },
  { stateId: "in-la", cases2020: 387, cases2021: 519, cases2022: 439, rate2022: 146.8 },
  { stateId: "in-ld", cases2020: 107, cases2021: 89, cases2022: 64, rate2022: 92.8 },
  { stateId: "in-py", cases2020: 6725, cases2021: 3851, cases2022: 3237, rate2022: 199.7 },
];

export async function seedDatabase(): Promise<{ seededStates: number; seededStats: number }> {
  await runMigrations();
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [];

  for (const s of INDIA_STATES_AND_UTS) {
    statements.push({
      sql: `INSERT OR REPLACE INTO states
        (id, name, code, lgd_code, census_2011_code, type, capital, centroid_lat, centroid_lng, min_lat, max_lat, min_lng, max_lng, population_2011, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        s.id,
        s.name,
        s.code,
        s.lgdCode,
        s.census2011Code,
        s.type,
        s.capital,
        s.centroidLat,
        s.centroidLng,
        s.minLat,
        s.maxLat,
        s.minLng,
        s.maxLng,
        null,
        now,
        now,
      ],
    });
  }

  for (const c of MAJOR_CITIES) {
    const h3 = latLngToCell(c.lat, c.lng, 7);
    statements.push({
      sql: `INSERT OR REPLACE INTO cities
        (id, state_id, district_id, name, slug, pin_code_prefix, centroid_lat, centroid_lng, h3_res7, population_estimate, is_metro, created_at, updated_at)
        VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
      params: [
        c.id,
        c.stateId,
        c.name,
        c.slug,
        c.pinPrefix,
        c.lat,
        c.lng,
        h3,
        c.isMetro ? 1 : 0,
        now,
        now,
      ],
    });
  }

  const sources = [
    {
      id: "src-ncrb",
      name: "NCRB Crime in India (Annual Official Reports)",
      organization: "National Crime Records Bureau, Ministry of Home Affairs, Govt. of India",
      sourceType: "government_portal",
      baseUrl: "https://ncrb.gov.in",
      license: "Government Open Publication (Public Attribution)",
      usageRestrictions: "State/UT and 19-metro-city annual aggregates only; never extrapolate crime counts to street level.",
      reliabilityScore: 0.95,
      updateFrequency: "annual",
    },
    {
      id: "src-datagovin",
      name: "Open Government Data (OGD) Platform India",
      organization: "National Informatics Centre (NIC), Govt. of India",
      sourceType: "open_data_api",
      baseUrl: "https://data.gov.in",
      license: "Government Open Data License - India (GODL)",
      usageRestrictions: "Requires free API key for automated API queries; attribute GODL.",
      reliabilityScore: 0.9,
      updateFrequency: "periodic",
    },
    {
      id: "src-opencity",
      name: "OpenCity Civic Data Portal",
      organization: "OpenCity / Oorvani Foundation",
      sourceType: "civic_mirror",
      baseUrl: "https://data.opencity.in",
      license: "CC-BY-4.0 / Source Open License",
      usageRestrictions: "Respect dataset-level attribution and CKAN rate limits.",
      reliabilityScore: 0.85,
      updateFrequency: "periodic",
    },
    {
      id: "src-osm-overpass",
      name: "OpenStreetMap Road, Lighting & Emergency Facilities",
      organization: "OpenStreetMap Contributors",
      sourceType: "open_data_api",
      baseUrl: "https://overpass-api.de",
      license: "ODbL 1.0",
      usageRestrictions: "Street lighting, road type, footways, police/hospital facilities; never crime statistics.",
      reliabilityScore: 0.84,
      updateFrequency: "on_demand_cached",
    },
    {
      id: "src-community",
      name: "RakshaMap Moderated Community Observations",
      organization: "RakshaMap Public Safety Contributors",
      sourceType: "community_moderated",
      baseUrl: "https://github.com/atharv01h/RakshaMap",
      license: "CC-BY-4.0",
      usageRestrictions: "Moderated environmental/safety notes only; never modifies official crime statistics.",
      reliabilityScore: 0.55,
      updateFrequency: "continuous_moderated",
    },
  ];

  for (const src of sources) {
    statements.push({
      sql: `INSERT OR REPLACE INTO crime_sources
        (id, name, organization, source_type, base_url, license, usage_restrictions, reliability_score, update_frequency, is_active, last_fetched_at, last_verified_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      params: [
        src.id,
        src.name,
        src.organization,
        src.sourceType,
        src.baseUrl,
        src.license,
        src.usageRestrictions,
        src.reliabilityScore,
        src.updateFrequency,
        now,
        now,
        now,
        now,
      ],
    });
  }

  statements.push({
    sql: `INSERT OR REPLACE INTO safety_score_versions
      (version, name, description, weights_json, thresholds_json, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, 1, ?)`,
    params: [
      DEFAULT_SCORING_CONFIG.version,
      "Explainable Evidence-Weighted Index v1",
      "Transparent statistical model separating documented incident intensity from data confidence.",
      JSON.stringify({
        recencyHalfLifeYears: DEFAULT_SCORING_CONFIG.recencyHalfLifeYears,
        minConfidenceForClassification: DEFAULT_SCORING_CONFIG.minConfidenceForClassification,
      }),
      JSON.stringify(DEFAULT_SCORING_CONFIG.bandThresholds),
      now,
    ],
  });

  let statCount = 0;

  // 1. State-level Women's Safety (NCRB Table 3A.1)
  const womensStateBandMap = new Map<string, { band: string; confidence: number; total: number }>();
  for (const row of NCRB_TABLE_3A1_VERIFIED) {
    const entries: Array<{ year: number; count: number; rate: number | null }> = [
      { year: 2020, count: row.cases2020, rate: null },
      { year: 2021, count: row.cases2021, rate: null },
      { year: 2022, count: row.cases2022, rate: row.rate2022 },
    ].filter((e) => e.count > 0);
    for (const item of entries) {
      const hash = sha256Hex(`ncrb-3a1:${row.stateId}:${item.year}:womens_safety`);
      statements.push({
        sql: `INSERT OR IGNORE INTO crime_statistics
          (id, source_id, state_id, district_id, city_id, geographical_precision, reporting_year, reporting_period, safety_mode, crime_category, incident_count, rate_per_lakh, source_url, publication_date, verification_status, last_verified_at, data_license, confidence_level, record_hash, created_at, updated_at)
          VALUES (?, ?, ?, NULL, NULL, 'state', ?, ?, 'womens_safety', 'Crimes Against Women (IPC + SLL Total)', ?, ?, ?, ?, 'official_published', ?, ?, ?, ?, ?, ?)`,
        params: [
          `stat-ncrb-3a1-${row.stateId}-${item.year}`,
          "src-ncrb",
          row.stateId,
          item.year,
          `${item.year}`,
          item.count,
          item.rate,
          "https://ncrb.gov.in/crime-in-india-table-addtional-table-and-chapter-contents.html",
          "2023-12-03",
          now,
          "Government Open Publication (Public Attribution)",
          0.88,
          hash,
          now,
          now,
        ],
      });
      statCount += 1;
    }

    const stateMeta = INDIA_STATES_AND_UTS.find((s) => s.id === row.stateId)!;
    const evidence: RiskEvidenceRecord[] = entries.map((e) => ({
      crimeCategory: "Crimes Against Women (IPC + SLL Total)",
      safetyMode: "womens_safety",
      incidentCount: e.count,
      ratePerLakh: e.rate,
      severityWeight: 1.0,
      reportingYear: e.year,
      reportingPeriod: `${e.year}`,
      geographicalPrecision: "state",
      sourceName: "NCRB Crime in India (Table 3A.1)",
      sourceUrl: "https://ncrb.gov.in",
      sourceReliability: 0.95,
      publicationDate: "2023-12-03",
      verificationStatus: "official_published",
    }));

    const assessment = evaluateLocationSafety({
      locationName: stateMeta.name,
      safetyMode: "womens_safety",
      records: evidence,
      requestedPrecision: "state",
    });

    womensStateBandMap.set(row.stateId, {
      band: assessment.riskBand,
      confidence: assessment.confidenceScore,
      total: assessment.verifiedIncidentsTotal,
    });

    statements.push({
      sql: `INSERT OR REPLACE INTO safety_assessments
        (id, entity_type, entity_id, score_version, safety_mode, risk_band, documented_risk_index, confidence_score, confidence_label, verified_incidents_total, reporting_period, geographical_precision, category_breakdown_json, sources_json, explanation_text, last_calculated_at)
        VALUES (?, 'state', ?, ?, 'womens_safety', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        `assess-state-${row.stateId}-womens`,
        row.stateId,
        assessment.scoreVersion,
        assessment.riskBand,
        assessment.documentedRiskIndex,
        assessment.confidenceScore,
        assessment.confidenceLabel,
        assessment.verifiedIncidentsTotal,
        assessment.reportingPeriod,
        assessment.geographicalPrecision,
        JSON.stringify(assessment.categoryBreakdown),
        JSON.stringify(assessment.sources),
        assessment.explanation,
        now,
      ],
    });
  }

  // 2. State-level General Public Safety across ALL 36 States & UTs (NCRB Table 1A.1)
  for (const row of NCRB_TABLE_1A1_VERIFIED) {
    const entries = [
      { year: 2020, count: row.cases2020, rate: null },
      { year: 2021, count: row.cases2021, rate: null },
      { year: 2022, count: row.cases2022, rate: row.rate2022 },
    ];
    for (const item of entries) {
      const hash = sha256Hex(`ncrb-1a1:${row.stateId}:${item.year}:general_public_safety`);
      statements.push({
        sql: `INSERT OR IGNORE INTO crime_statistics
          (id, source_id, state_id, district_id, city_id, geographical_precision, reporting_year, reporting_period, safety_mode, crime_category, incident_count, rate_per_lakh, source_url, publication_date, verification_status, last_verified_at, data_license, confidence_level, record_hash, created_at, updated_at)
          VALUES (?, ?, ?, NULL, NULL, 'state', ?, ?, 'general_public_safety', 'Total Cognizable IPC Crimes', ?, ?, ?, ?, 'official_published', ?, ?, ?, ?, ?, ?)`,
        params: [
          `stat-ncrb-1a1-${row.stateId}-${item.year}`,
          "src-ncrb",
          row.stateId,
          item.year,
          `${item.year}`,
          item.count,
          item.rate,
          "https://ncrb.gov.in/crime-in-india-table-addtional-table-and-chapter-contents.html",
          "2023-12-03",
          now,
          "Government Open Publication (Public Attribution)",
          0.9,
          hash,
          now,
          now,
        ],
      });
      statCount += 1;
    }

    const stateMeta = INDIA_STATES_AND_UTS.find((s) => s.id === row.stateId)!;
    const evidence: RiskEvidenceRecord[] = entries.map((e) => ({
      crimeCategory: "Total Cognizable IPC Crimes",
      safetyMode: "general_public_safety",
      incidentCount: e.count,
      ratePerLakh: e.rate,
      severityWeight: 0.85,
      reportingYear: e.year,
      reportingPeriod: `${e.year}`,
      geographicalPrecision: "state",
      sourceName: "NCRB Crime in India (Table 1A.1)",
      sourceUrl: "https://ncrb.gov.in",
      sourceReliability: 0.95,
      publicationDate: "2023-12-03",
      verificationStatus: "official_published",
    }));

    const assessment = evaluateLocationSafety({
      locationName: stateMeta.name,
      safetyMode: "general_public_safety",
      records: evidence,
      requestedPrecision: "state",
    });

    statements.push({
      sql: `INSERT OR REPLACE INTO safety_assessments
        (id, entity_type, entity_id, score_version, safety_mode, risk_band, documented_risk_index, confidence_score, confidence_label, verified_incidents_total, reporting_period, geographical_precision, category_breakdown_json, sources_json, explanation_text, last_calculated_at)
        VALUES (?, 'state', ?, ?, 'general_public_safety', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        `assess-state-${row.stateId}-general`,
        row.stateId,
        assessment.scoreVersion,
        assessment.riskBand,
        assessment.documentedRiskIndex,
        assessment.confidenceScore,
        assessment.confidenceLabel,
        assessment.verifiedIncidentsTotal,
        assessment.reportingPeriod,
        assessment.geographicalPrecision,
        JSON.stringify(assessment.categoryBreakdown),
        JSON.stringify(assessment.sources),
        assessment.explanation,
        now,
      ],
    });

    const womens = womensStateBandMap.get(row.stateId);
    const h3State = latLngToCell(stateMeta.centroidLat, stateMeta.centroidLng, 5);
    statements.push({
      sql: `INSERT OR REPLACE INTO spatial_cells
        (h3_index, resolution, state_id, district_id, centroid_lat, centroid_lng, womens_risk_band, general_risk_band, data_confidence, verified_incident_count, geographical_precision, updated_at)
        VALUES (?, 5, ?, NULL, ?, ?, ?, ?, ?, ?, 'state', ?)`,
      params: [
        h3State,
        row.stateId,
        stateMeta.centroidLat,
        stateMeta.centroidLng,
        womens?.band ?? "grey",
        assessment.riskBand,
        womens?.confidence ?? assessment.confidenceScore,
        (womens?.total ?? 0) + assessment.verifiedIncidentsTotal,
        now,
      ],
    });
  }

  // 3. Metropolitan City-Level Records (NCRB Table 1B.1 & Table 3B.1)
  for (const c of MAJOR_CITIES) {
    let cityWomensBand = "grey";
    let cityGeneralBand = "grey";
    let cityConfidence = 0;
    let cityIncidents = 0;

    if (c.ipc2022 !== undefined) {
      const ipcEntries = [
        { year: 2020, count: c.ipc2020 ?? 0, rate: null },
        { year: 2021, count: c.ipc2021 ?? 0, rate: null },
        { year: 2022, count: c.ipc2022, rate: c.ipcRate2022 ?? null },
      ].filter((e) => e.count > 0);

      for (const item of ipcEntries) {
        const hash = sha256Hex(`ncrb-1b1:${c.id}:${item.year}:general_public_safety`);
        statements.push({
          sql: `INSERT OR IGNORE INTO crime_statistics
            (id, source_id, state_id, district_id, city_id, geographical_precision, reporting_year, reporting_period, safety_mode, crime_category, incident_count, rate_per_lakh, source_url, publication_date, verification_status, last_verified_at, data_license, confidence_level, record_hash, created_at, updated_at)
            VALUES (?, ?, ?, NULL, ?, 'city', ?, ?, 'general_public_safety', 'Total Cognizable IPC Crimes (Metro City)', ?, ?, ?, ?, 'official_published', ?, ?, ?, ?, ?, ?)`,
          params: [
            `stat-ncrb-1b1-${c.id}-${item.year}`,
            "src-ncrb",
            c.stateId,
            c.id,
            item.year,
            `${item.year}`,
            item.count,
            item.rate,
            "https://ncrb.gov.in/crime-in-india-table-addtional-table-and-chapter-contents.html",
            "2023-12-03",
            now,
            "Government Open Publication (Public Attribution)",
            0.9,
            hash,
            now,
            now,
          ],
        });
        statCount += 1;
      }

      const genAssess = evaluateLocationSafety({
        locationName: c.name,
        safetyMode: "general_public_safety",
        records: ipcEntries.map((e) => ({
          crimeCategory: "Total Cognizable IPC Crimes (Metro City)",
          safetyMode: "general_public_safety",
          incidentCount: e.count,
          ratePerLakh: e.rate,
          severityWeight: 0.85,
          reportingYear: e.year,
          reportingPeriod: `${e.year}`,
          geographicalPrecision: "city",
          sourceName: "NCRB Crime in India (Table 1B.1)",
          sourceUrl: "https://ncrb.gov.in",
          sourceReliability: 0.95,
          publicationDate: "2023-12-03",
          verificationStatus: "official_published",
        })),
        requestedPrecision: "city",
      });
      cityGeneralBand = genAssess.riskBand;
      cityConfidence = genAssess.confidenceScore;
      cityIncidents += genAssess.verifiedIncidentsTotal;

      statements.push({
        sql: `INSERT OR REPLACE INTO safety_assessments
          (id, entity_type, entity_id, score_version, safety_mode, risk_band, documented_risk_index, confidence_score, confidence_label, verified_incidents_total, reporting_period, geographical_precision, category_breakdown_json, sources_json, explanation_text, last_calculated_at)
          VALUES (?, 'city', ?, ?, 'general_public_safety', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          `assess-city-${c.id}-general`,
          c.id,
          genAssess.scoreVersion,
          genAssess.riskBand,
          genAssess.documentedRiskIndex,
          genAssess.confidenceScore,
          genAssess.confidenceLabel,
          genAssess.verifiedIncidentsTotal,
          genAssess.reportingPeriod,
          genAssess.geographicalPrecision,
          JSON.stringify(genAssess.categoryBreakdown),
          JSON.stringify(genAssess.sources),
          genAssess.explanation,
          now,
        ],
      });
    }

    if (c.women2022 !== undefined) {
      const hash = sha256Hex(`ncrb-3b1:${c.id}:2022:womens_safety`);
      statements.push({
        sql: `INSERT OR IGNORE INTO crime_statistics
          (id, source_id, state_id, district_id, city_id, geographical_precision, reporting_year, reporting_period, safety_mode, crime_category, incident_count, rate_per_lakh, source_url, publication_date, verification_status, last_verified_at, data_license, confidence_level, record_hash, created_at, updated_at)
          VALUES (?, ?, ?, NULL, ?, 'city', 2022, '2022', 'womens_safety', 'Crimes Against Women (Metro City IPC + SLL)', ?, ?, ?, ?, 'official_published', ?, ?, ?, ?, ?, ?)`,
        params: [
          `stat-ncrb-3b1-${c.id}-2022`,
          "src-ncrb",
          c.stateId,
          c.id,
          c.women2022,
          c.womenRate2022 ?? null,
          "https://ncrb.gov.in/crime-in-india-table-addtional-table-and-chapter-contents.html",
          "2023-12-03",
          now,
          "Government Open Publication (Public Attribution)",
          0.9,
          hash,
          now,
          now,
        ],
      });
      statCount += 1;

      const womAssess = evaluateLocationSafety({
        locationName: c.name,
        safetyMode: "womens_safety",
        records: [
          {
            crimeCategory: "Crimes Against Women (Metro City IPC + SLL)",
            safetyMode: "womens_safety",
            incidentCount: c.women2022,
            ratePerLakh: c.womenRate2022 ?? null,
            severityWeight: 1.0,
            reportingYear: 2022,
            reportingPeriod: "2022",
            geographicalPrecision: "city",
            sourceName: "NCRB Crime in India (Table 3B.1)",
            sourceUrl: "https://ncrb.gov.in",
            sourceReliability: 0.95,
            publicationDate: "2023-12-03",
            verificationStatus: "official_published",
          },
        ],
        requestedPrecision: "city",
      });
      cityWomensBand = womAssess.riskBand;
      cityConfidence = Math.max(cityConfidence, womAssess.confidenceScore);
      cityIncidents += womAssess.verifiedIncidentsTotal;

      statements.push({
        sql: `INSERT OR REPLACE INTO safety_assessments
          (id, entity_type, entity_id, score_version, safety_mode, risk_band, documented_risk_index, confidence_score, confidence_label, verified_incidents_total, reporting_period, geographical_precision, category_breakdown_json, sources_json, explanation_text, last_calculated_at)
          VALUES (?, 'city', ?, ?, 'womens_safety', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          `assess-city-${c.id}-womens`,
          c.id,
          womAssess.scoreVersion,
          womAssess.riskBand,
          womAssess.documentedRiskIndex,
          womAssess.confidenceScore,
          womAssess.confidenceLabel,
          womAssess.verifiedIncidentsTotal,
          womAssess.reportingPeriod,
          womAssess.geographicalPrecision,
          JSON.stringify(womAssess.categoryBreakdown),
          JSON.stringify(womAssess.sources),
          womAssess.explanation,
          now,
        ],
      });
    }

    if (cityIncidents > 0) {
      const h3City = latLngToCell(c.lat, c.lng, 7);
      statements.push({
        sql: `INSERT OR REPLACE INTO spatial_cells
          (h3_index, resolution, state_id, district_id, centroid_lat, centroid_lng, womens_risk_band, general_risk_band, data_confidence, verified_incident_count, geographical_precision, updated_at)
          VALUES (?, 7, ?, NULL, ?, ?, ?, ?, ?, ?, 'city', ?)`,
        params: [
          h3City,
          c.stateId,
          c.lat,
          c.lng,
          cityWomensBand,
          cityGeneralBand,
          cityConfidence,
          cityIncidents,
          now,
        ],
      });
    }
  }

  // Official national advisories
  const advisories = [
    {
      id: "adv-erss-112",
      title: "Emergency Response Support System (ERSS) — Single Pan-India Number 112",
      issuingAuthority: "Ministry of Home Affairs, Government of India",
      sourceUrl: "https://112.gov.in",
      category: "helpline",
      severity: "info",
      summary:
        "Dial 112 across all Indian States and Union Territories for integrated police, fire, and medical emergency dispatch.",
      publishedAt: "2024-01-01",
    },
    {
      id: "adv-women-181-1091",
      title: "Women Helpline (181 / 1091) & One Stop Centre (Sakhi) Support",
      issuingAuthority: "Ministry of Women & Child Development, Government of India",
      sourceUrl: "https://wcd.nic.in",
      category: "womens_safety",
      severity: "advisory",
      summary:
        "24x7 toll-free women in distress helplines (181 and state police women helpline 1091) provide emergency response, legal aid, and shelter referral.",
      publishedAt: "2024-01-01",
    },
    {
      id: "adv-cyber-1930",
      title: "National Cyber Crime Reporting Portal & Helpline 1930",
      issuingAuthority: "Indian Cyber Crime Coordination Centre (I4C), MHA",
      sourceUrl: "https://cybercrime.gov.in",
      category: "general_safety",
      severity: "advisory",
      summary:
        "Report online harassment, stalking, financial fraud, or cyber threats immediately via 1930 or cybercrime.gov.in.",
      publishedAt: "2024-01-01",
    },
  ];

  for (const adv of advisories) {
    statements.push({
      sql: `INSERT OR REPLACE INTO official_advisories
        (id, title, issuing_authority, source_url, state_id, district_id, category, severity, summary, published_at, expires_at, is_active, created_at)
        VALUES (?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, NULL, 1, ?)`,
      params: [
        adv.id,
        adv.title,
        adv.issuingAuthority,
        adv.sourceUrl,
        adv.category,
        adv.severity,
        adv.summary,
        adv.publishedAt,
        now,
      ],
    });
  }

  statements.push({
    sql: `INSERT OR REPLACE INTO application_settings (key, value_json, description, updated_by, updated_at)
      VALUES ('active_scoring_version', ?, 'Currently active explainable safety scoring configuration', 'system_seed', ?)`,
    params: [JSON.stringify(DEFAULT_SCORING_CONFIG.version), now],
  });

  for (let i = 0; i < statements.length; i += 40) {
    await executeBatch(statements.slice(i, i + 40));
  }

  const countRes = await executeSql<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM states`);
  return {
    seededStates: Number(countRes.rows[0]?.cnt ?? INDIA_STATES_AND_UTS.length),
    seededStats: statCount,
  };
}

if (
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("seed.ts")
) {
  seedDatabase()
    .then((res) => {
      console.log(`Seeded ${res.seededStates} states/UTs and ${res.seededStats} verified NCRB statistics.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
