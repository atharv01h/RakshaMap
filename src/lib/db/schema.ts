/**
 * @file Drizzle ORM SQLite/Cloudflare D1 schema for RakshaMap India.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const states = sqliteTable(
  "states",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    code: text("code").notNull(),
    lgdCode: integer("lgd_code"),
    census2011Code: text("census_2011_code"),
    type: text("type", { enum: ["state", "union_territory"] }).notNull(),
    capital: text("capital"),
    centroidLat: real("centroid_lat").notNull(),
    centroidLng: real("centroid_lng").notNull(),
    minLat: real("min_lat").notNull(),
    maxLat: real("max_lat").notNull(),
    minLng: real("min_lng").notNull(),
    maxLng: real("max_lng").notNull(),
    population2011: integer("population_2011"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("idx_states_code").on(t.code),
    index("idx_states_bbox").on(t.minLat, t.maxLat, t.minLng, t.maxLng),
  ]
);

export const districts = sqliteTable(
  "districts",
  {
    id: text("id").primaryKey(),
    stateId: text("state_id")
      .notNull()
      .references(() => states.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    lgdCode: integer("lgd_code"),
    centroidLat: real("centroid_lat").notNull(),
    centroidLng: real("centroid_lng").notNull(),
    minLat: real("min_lat").notNull(),
    maxLat: real("max_lat").notNull(),
    minLng: real("min_lng").notNull(),
    maxLng: real("max_lng").notNull(),
    h3Res6: text("h3_res6").notNull(),
    populationEstimate: integer("population_estimate"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("idx_districts_state_name").on(t.stateId, t.name),
    index("idx_districts_h3").on(t.h3Res6),
    index("idx_districts_bbox").on(t.minLat, t.maxLat, t.minLng, t.maxLng),
  ]
);

export const cities = sqliteTable(
  "cities",
  {
    id: text("id").primaryKey(),
    stateId: text("state_id")
      .notNull()
      .references(() => states.id, { onDelete: "cascade" }),
    districtId: text("district_id").references(() => districts.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    pinCodePrefix: text("pin_code_prefix"),
    centroidLat: real("centroid_lat").notNull(),
    centroidLng: real("centroid_lng").notNull(),
    h3Res7: text("h3_res7").notNull(),
    populationEstimate: integer("population_estimate"),
    isMetro: integer("is_metro", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("idx_cities_slug").on(t.slug),
    index("idx_cities_state_district").on(t.stateId, t.districtId),
    index("idx_cities_h3").on(t.h3Res7),
  ]
);

export const geographicalAreas = sqliteTable(
  "geographical_areas",
  {
    id: text("id").primaryKey(),
    stateId: text("state_id")
      .notNull()
      .references(() => states.id, { onDelete: "cascade" }),
    districtId: text("district_id").references(() => districts.id, {
      onDelete: "set null",
    }),
    cityId: text("city_id").references(() => cities.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    areaType: text("area_type", {
      enum: ["neighbourhood", "locality", "corridor", "transit_hub", "zone"],
    }).notNull(),
    pinCode: text("pin_code"),
    centroidLat: real("centroid_lat").notNull(),
    centroidLng: real("centroid_lng").notNull(),
    minLat: real("min_lat").notNull(),
    maxLat: real("max_lat").notNull(),
    minLng: real("min_lng").notNull(),
    maxLng: real("max_lng").notNull(),
    h3Res8: text("h3_res8").notNull(),
    geojsonGeometry: text("geojson_geometry"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("idx_geo_areas_h3").on(t.h3Res8),
    index("idx_geo_areas_bbox").on(t.minLat, t.maxLat, t.minLng, t.maxLng),
    index("idx_geo_areas_pin").on(t.pinCode),
  ]
);

export const streetSegments = sqliteTable(
  "street_segments",
  {
    id: text("id").primaryKey(),
    areaId: text("area_id").references(() => geographicalAreas.id, {
      onDelete: "set null",
    }),
    cityId: text("city_id").references(() => cities.id, { onDelete: "set null" }),
    districtId: text("district_id").references(() => districts.id, {
      onDelete: "set null",
    }),
    osmWayId: text("osm_way_id"),
    name: text("name").notNull(),
    highwayClass: text("highway_class"),
    startLat: real("start_lat").notNull(),
    startLng: real("start_lng").notNull(),
    endLat: real("end_lat").notNull(),
    endLng: real("end_lng").notNull(),
    h3Res9: text("h3_res9").notNull(),
    geojsonLine: text("geojson_line").notNull(),
    supportsStreetLevelAnalysis: integer("supports_street_level_analysis", {
      mode: "boolean",
    })
      .notNull()
      .default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("idx_street_segments_h3").on(t.h3Res9),
    index("idx_street_segments_city").on(t.cityId),
  ]
);

export const crimeSources = sqliteTable(
  "crime_sources",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    organization: text("organization").notNull(),
    sourceType: text("source_type", {
      enum: ["government_portal", "police_portal", "open_data_api", "civic_mirror", "news_verified", "community_moderated"],
    }).notNull(),
    baseUrl: text("base_url").notNull(),
    license: text("license").notNull(),
    usageRestrictions: text("usage_restrictions"),
    reliabilityScore: real("reliability_score").notNull(),
    updateFrequency: text("update_frequency").notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    lastFetchedAt: text("last_fetched_at"),
    lastVerifiedAt: text("last_verified_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("idx_crime_sources_active").on(t.isActive)]
);

export const crimeIncidents = sqliteTable(
  "crime_incidents",
  {
    id: text("id").primaryKey(),
    sourceId: text("source_id")
      .notNull()
      .references(() => crimeSources.id, { onDelete: "cascade" }),
    externalRecordHash: text("external_record_hash").notNull(),
    sourceUrl: text("source_url").notNull(),
    publicationDate: text("publication_date").notNull(),
    incidentDate: text("incident_date").notNull(),
    reportingPeriod: text("reporting_period").notNull(),
    safetyMode: text("safety_mode", {
      enum: ["womens_safety", "general_public_safety"],
    }).notNull(),
    crimeCategory: text("crime_category").notNull(),
    severityWeight: real("severity_weight").notNull(),
    stateId: text("state_id")
      .notNull()
      .references(() => states.id, { onDelete: "cascade" }),
    districtId: text("district_id").references(() => districts.id, {
      onDelete: "set null",
    }),
    cityId: text("city_id").references(() => cities.id, { onDelete: "set null" }),
    geographicalPrecision: text("geographical_precision", {
      enum: ["state", "district", "city", "area", "street"],
    }).notNull(),
    aggregatedLat: real("aggregated_lat"),
    aggregatedLng: real("aggregated_lng"),
    h3Res7: text("h3_res7"),
    timeOfDayBucket: text("time_of_day_bucket", {
      enum: ["day", "night", "unknown"],
    })
      .notNull()
      .default("unknown"),
    verificationStatus: text("verification_status", {
      enum: ["official_published", "verified", "corroborated", "unverified"],
    }).notNull(),
    lastVerifiedAt: text("last_verified_at").notNull(),
    dataLicense: text("data_license").notNull(),
    confidenceLevel: real("confidence_level").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("idx_crime_incidents_dedup").on(t.sourceId, t.externalRecordHash),
    index("idx_crime_incidents_geo").on(t.stateId, t.districtId, t.cityId),
    index("idx_crime_incidents_h3").on(t.h3Res7),
    index("idx_crime_incidents_mode_period").on(t.safetyMode, t.reportingPeriod),
  ]
);

export const crimeStatistics = sqliteTable(
  "crime_statistics",
  {
    id: text("id").primaryKey(),
    sourceId: text("source_id")
      .notNull()
      .references(() => crimeSources.id, { onDelete: "cascade" }),
    stateId: text("state_id")
      .notNull()
      .references(() => states.id, { onDelete: "cascade" }),
    districtId: text("district_id").references(() => districts.id, {
      onDelete: "set null",
    }),
    cityId: text("city_id").references(() => cities.id, { onDelete: "set null" }),
    geographicalPrecision: text("geographical_precision", {
      enum: ["state", "district", "city"],
    }).notNull(),
    reportingYear: integer("reporting_year").notNull(),
    reportingPeriod: text("reporting_period").notNull(),
    safetyMode: text("safety_mode", {
      enum: ["womens_safety", "general_public_safety"],
    }).notNull(),
    crimeCategory: text("crime_category").notNull(),
    incidentCount: integer("incident_count").notNull(),
    ratePerLakh: real("rate_per_lakh"),
    sourceUrl: text("source_url").notNull(),
    publicationDate: text("publication_date").notNull(),
    verificationStatus: text("verification_status", {
      enum: ["official_published", "verified"],
    }).notNull(),
    lastVerifiedAt: text("last_verified_at").notNull(),
    dataLicense: text("data_license").notNull(),
    confidenceLevel: real("confidence_level").notNull(),
    recordHash: text("record_hash").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("idx_crime_stats_dedup").on(t.recordHash),
    index("idx_crime_stats_lookup").on(
      t.stateId,
      t.districtId,
      t.cityId,
      t.reportingYear,
      t.safetyMode
    ),
  ]
);

export const spatialCells = sqliteTable(
  "spatial_cells",
  {
    h3Index: text("h3_index").primaryKey(),
    resolution: integer("resolution").notNull(),
    stateId: text("state_id").references(() => states.id, { onDelete: "set null" }),
    districtId: text("district_id").references(() => districts.id, {
      onDelete: "set null",
    }),
    centroidLat: real("centroid_lat").notNull(),
    centroidLng: real("centroid_lng").notNull(),
    womensRiskBand: text("womens_risk_band", {
      enum: ["green", "yellow", "orange", "red", "grey"],
    })
      .notNull()
      .default("grey"),
    generalRiskBand: text("general_risk_band", {
      enum: ["green", "yellow", "orange", "red", "grey"],
    })
      .notNull()
      .default("grey"),
    dataConfidence: real("data_confidence").notNull().default(0),
    verifiedIncidentCount: integer("verified_incident_count").notNull().default(0),
    geographicalPrecision: text("geographical_precision").notNull().default("district"),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("idx_spatial_cells_res_coords").on(t.resolution, t.centroidLat, t.centroidLng),
    index("idx_spatial_cells_district").on(t.districtId),
  ]
);

export const safetyScoreVersions = sqliteTable("safety_score_versions", {
  version: text("version").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  weightsJson: text("weights_json").notNull(),
  thresholdsJson: text("thresholds_json").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull(),
});

export const safetyAssessments = sqliteTable(
  "safety_assessments",
  {
    id: text("id").primaryKey(),
    entityType: text("entity_type", {
      enum: ["state", "district", "city", "area", "street"],
    }).notNull(),
    entityId: text("entity_id").notNull(),
    scoreVersion: text("score_version")
      .notNull()
      .references(() => safetyScoreVersions.version),
    safetyMode: text("safety_mode", {
      enum: ["womens_safety", "general_public_safety"],
    }).notNull(),
    riskBand: text("risk_band", {
      enum: ["green", "yellow", "orange", "red", "grey"],
    }).notNull(),
    documentedRiskIndex: real("documented_risk_index"),
    confidenceScore: real("confidence_score").notNull(),
    confidenceLabel: text("confidence_label", {
      enum: ["high", "moderate", "low", "insufficient"],
    }).notNull(),
    verifiedIncidentsTotal: integer("verified_incidents_total").notNull(),
    reportingPeriod: text("reporting_period").notNull(),
    geographicalPrecision: text("geographical_precision").notNull(),
    categoryBreakdownJson: text("category_breakdown_json").notNull(),
    sourcesJson: text("sources_json").notNull(),
    explanationText: text("explanation_text").notNull(),
    lastCalculatedAt: text("last_calculated_at").notNull(),
  },
  (t) => [
    uniqueIndex("idx_safety_assessments_entity_mode").on(
      t.entityType,
      t.entityId,
      t.safetyMode,
      t.scoreVersion
    ),
  ]
);

export const environmentalObservations = sqliteTable(
  "environmental_observations",
  {
    id: text("id").primaryKey(),
    stateId: text("state_id").references(() => states.id, { onDelete: "set null" }),
    districtId: text("district_id").references(() => districts.id, {
      onDelete: "set null",
    }),
    cityId: text("city_id").references(() => cities.id, { onDelete: "set null" }),
    areaId: text("area_id").references(() => geographicalAreas.id, {
      onDelete: "set null",
    }),
    observationType: text("observation_type", {
      enum: [
        "streetlight_coverage",
        "pedestrian_infrastructure",
        "public_transport_access",
        "emergency_facility",
        "public_facility",
        "community_infrastructure",
      ],
    }).notNull(),
    status: text("status", {
      enum: ["adequate", "partial", "deficient", "unverified"],
    }).notNull(),
    summary: text("summary").notNull(),
    lat: real("lat"),
    lng: real("lng"),
    h3Res8: text("h3_res8"),
    sourceName: text("source_name").notNull(),
    sourceUrl: text("source_url"),
    verifiedAt: text("verified_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    index("idx_env_obs_h3").on(t.h3Res8),
    index("idx_env_obs_city_type").on(t.cityId, t.observationType),
  ]
);

export const communityReports = sqliteTable(
  "community_reports",
  {
    id: text("id").primaryKey(),
    reportType: text("report_type", {
      enum: [
        "broken_streetlight",
        "poor_pedestrian_infra",
        "harassment_concern",
        "unsafe_road_condition",
        "incorrect_map_info",
        "incorrect_safety_classification",
      ],
    }).notNull(),
    description: text("description").notNull(),
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
    h3Res8: text("h3_res8").notNull(),
    stateId: text("state_id").references(() => states.id, { onDelete: "set null" }),
    districtId: text("district_id").references(() => districts.id, {
      onDelete: "set null",
    }),
    cityId: text("city_id").references(() => cities.id, { onDelete: "set null" }),
    locationLabel: text("location_label"),
    isAnonymous: integer("is_anonymous", { mode: "boolean" }).notNull().default(true),
    reporterHash: text("reporter_hash"),
    duplicateHash: text("duplicate_hash").notNull(),
    moderationStatus: text("moderation_status", {
      enum: ["pending", "approved", "rejected", "duplicate", "needs_verification"],
    })
      .notNull()
      .default("pending"),
    turnstileVerified: integer("turnstile_verified", { mode: "boolean" })
      .notNull()
      .default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("idx_community_reports_status").on(t.moderationStatus),
    index("idx_community_reports_dup").on(t.duplicateHash),
    index("idx_community_reports_h3").on(t.h3Res8),
  ]
);

export const moderationQueue = sqliteTable(
  "moderation_queue",
  {
    id: text("id").primaryKey(),
    reportId: text("report_id")
      .notNull()
      .references(() => communityReports.id, { onDelete: "cascade" }),
    priority: text("priority", { enum: ["high", "medium", "low"] })
      .notNull()
      .default("medium"),
    duplicateOfId: text("duplicate_of_id"),
    assignedAdminId: text("assigned_admin_id"),
    decision: text("decision", {
      enum: ["pending", "approved", "rejected", "merged_duplicate"],
    })
      .notNull()
      .default("pending"),
    reviewNotes: text("review_notes"),
    reviewedAt: text("reviewed_at"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("idx_mod_queue_decision").on(t.decision, t.priority)]
);

export const officialAdvisories = sqliteTable(
  "official_advisories",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    issuingAuthority: text("issuing_authority").notNull(),
    sourceUrl: text("source_url").notNull(),
    stateId: text("state_id").references(() => states.id, { onDelete: "set null" }),
    districtId: text("district_id").references(() => districts.id, {
      onDelete: "set null",
    }),
    category: text("category", {
      enum: ["womens_safety", "general_safety", "weather_hazard", "traffic", "helpline"],
    }).notNull(),
    severity: text("severity", { enum: ["info", "advisory", "alert"] }).notNull(),
    summary: text("summary").notNull(),
    publishedAt: text("published_at").notNull(),
    expiresAt: text("expires_at"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("idx_advisories_active_state").on(t.isActive, t.stateId)]
);

export const dataIngestionJobs = sqliteTable(
  "data_ingestion_jobs",
  {
    id: text("id").primaryKey(),
    sourceId: text("source_id")
      .notNull()
      .references(() => crimeSources.id, { onDelete: "cascade" }),
    adapterName: text("adapter_name").notNull(),
    triggerType: text("trigger_type", {
      enum: ["scheduled", "manual_admin", "cli"],
    }).notNull(),
    status: text("status", {
      enum: ["running", "succeeded", "failed", "partial", "skipped_unavailable"],
    }).notNull(),
    recordsFetched: integer("records_fetched").notNull().default(0),
    recordsInserted: integer("records_inserted").notNull().default(0),
    recordsDeduplicated: integer("records_deduplicated").notNull().default(0),
    recordsRejected: integer("records_rejected").notNull().default(0),
    errorMessage: text("error_message"),
    startedAt: text("started_at").notNull(),
    finishedAt: text("finished_at"),
  },
  (t) => [index("idx_ingestion_jobs_source").on(t.sourceId, t.startedAt)]
);

export const dataQualityLogs = sqliteTable(
  "data_quality_logs",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id").references(() => dataIngestionJobs.id, {
      onDelete: "set null",
    }),
    sourceId: text("source_id").references(() => crimeSources.id, {
      onDelete: "set null",
    }),
    severity: text("severity", { enum: ["info", "warning", "error"] }).notNull(),
    checkName: text("check_name").notNull(),
    message: text("message").notNull(),
    contextJson: text("context_json"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("idx_data_quality_job").on(t.jobId, t.severity)]
);

export const userPreferences = sqliteTable("user_preferences", {
  sessionId: text("session_id").primaryKey(),
  locale: text("locale").notNull().default("en"),
  theme: text("theme", { enum: ["light", "dark", "system"] })
    .notNull()
    .default("system"),
  safetyMode: text("safety_mode", {
    enum: ["womens_safety", "general_public_safety"],
  })
    .notNull()
    .default("womens_safety"),
  lowBandwidthMode: integer("low_bandwidth_mode", { mode: "boolean" })
    .notNull()
    .default(false),
  reducedMotion: integer("reduced_motion", { mode: "boolean" })
    .notNull()
    .default(false),
  updatedAt: text("updated_at").notNull(),
});

export const administrators = sqliteTable(
  "administrators",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    displayName: text("display_name").notNull(),
    role: text("role", {
      enum: ["super_admin", "data_steward", "moderator"],
    }).notNull(),
    passwordHash: text("password_hash").notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    lastLoginAt: text("last_login_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [uniqueIndex("idx_admins_email").on(t.email)]
);

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    actorId: text("actor_id").notNull(),
    actorRole: text("actor_role").notNull(),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    detailsJson: text("details_json"),
    ipHash: text("ip_hash"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("idx_audit_logs_created").on(t.createdAt, t.action)]
);

export const applicationSettings = sqliteTable("application_settings", {
  key: text("key").primaryKey(),
  valueJson: text("value_json").notNull(),
  description: text("description").notNull(),
  updatedBy: text("updated_by"),
  updatedAt: text("updated_at").notNull(),
});

