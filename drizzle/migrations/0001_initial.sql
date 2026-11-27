-- RakshaMap India - Initial Cloudflare D1 (SQLite) Schema Migration
-- Creator: Atharv Hatwar (https://github.com/atharv01h)
-- License: Apache-2.0

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS states (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  lgd_code INTEGER,
  census_2011_code TEXT,
  type TEXT NOT NULL CHECK (type IN ('state', 'union_territory')),
  capital TEXT,
  centroid_lat REAL NOT NULL,
  centroid_lng REAL NOT NULL,
  min_lat REAL NOT NULL,
  max_lat REAL NOT NULL,
  min_lng REAL NOT NULL,
  max_lng REAL NOT NULL,
  population_2011 INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_states_bbox ON states(min_lat, max_lat, min_lng, max_lng);

CREATE TABLE IF NOT EXISTS districts (
  id TEXT PRIMARY KEY,
  state_id TEXT NOT NULL REFERENCES states(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  lgd_code INTEGER,
  centroid_lat REAL NOT NULL,
  centroid_lng REAL NOT NULL,
  min_lat REAL NOT NULL,
  max_lat REAL NOT NULL,
  min_lng REAL NOT NULL,
  max_lng REAL NOT NULL,
  h3_res6 TEXT NOT NULL,
  population_estimate INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(state_id, name)
);
CREATE INDEX IF NOT EXISTS idx_districts_h3 ON districts(h3_res6);
CREATE INDEX IF NOT EXISTS idx_districts_bbox ON districts(min_lat, max_lat, min_lng, max_lng);

CREATE TABLE IF NOT EXISTS cities (
  id TEXT PRIMARY KEY,
  state_id TEXT NOT NULL REFERENCES states(id) ON DELETE CASCADE,
  district_id TEXT REFERENCES districts(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  pin_code_prefix TEXT,
  centroid_lat REAL NOT NULL,
  centroid_lng REAL NOT NULL,
  h3_res7 TEXT NOT NULL,
  population_estimate INTEGER,
  is_metro INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cities_state_district ON cities(state_id, district_id);
CREATE INDEX IF NOT EXISTS idx_cities_h3 ON cities(h3_res7);

CREATE TABLE IF NOT EXISTS geographical_areas (
  id TEXT PRIMARY KEY,
  state_id TEXT NOT NULL REFERENCES states(id) ON DELETE CASCADE,
  district_id TEXT REFERENCES districts(id) ON DELETE SET NULL,
  city_id TEXT REFERENCES cities(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  area_type TEXT NOT NULL CHECK (area_type IN ('neighbourhood', 'locality', 'corridor', 'transit_hub', 'zone')),
  pin_code TEXT,
  centroid_lat REAL NOT NULL,
  centroid_lng REAL NOT NULL,
  min_lat REAL NOT NULL,
  max_lat REAL NOT NULL,
  min_lng REAL NOT NULL,
  max_lng REAL NOT NULL,
  h3_res8 TEXT NOT NULL,
  geojson_geometry TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_geo_areas_h3 ON geographical_areas(h3_res8);
CREATE INDEX IF NOT EXISTS idx_geo_areas_bbox ON geographical_areas(min_lat, max_lat, min_lng, max_lng);
CREATE INDEX IF NOT EXISTS idx_geo_areas_pin ON geographical_areas(pin_code);

CREATE TABLE IF NOT EXISTS street_segments (
  id TEXT PRIMARY KEY,
  area_id TEXT REFERENCES geographical_areas(id) ON DELETE SET NULL,
  city_id TEXT REFERENCES cities(id) ON DELETE SET NULL,
  district_id TEXT REFERENCES districts(id) ON DELETE SET NULL,
  osm_way_id TEXT,
  name TEXT NOT NULL,
  highway_class TEXT,
  start_lat REAL NOT NULL,
  start_lng REAL NOT NULL,
  end_lat REAL NOT NULL,
  end_lng REAL NOT NULL,
  h3_res9 TEXT NOT NULL,
  geojson_line TEXT NOT NULL,
  supports_street_level_analysis INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_street_segments_h3 ON street_segments(h3_res9);
CREATE INDEX IF NOT EXISTS idx_street_segments_city ON street_segments(city_id);

CREATE TABLE IF NOT EXISTS crime_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  organization TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('government_portal', 'police_portal', 'open_data_api', 'civic_mirror', 'news_verified', 'community_moderated')),
  base_url TEXT NOT NULL,
  license TEXT NOT NULL,
  usage_restrictions TEXT,
  reliability_score REAL NOT NULL,
  update_frequency TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_fetched_at TEXT,
  last_verified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_crime_sources_active ON crime_sources(is_active);

CREATE TABLE IF NOT EXISTS crime_incidents (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES crime_sources(id) ON DELETE CASCADE,
  external_record_hash TEXT NOT NULL,
  source_url TEXT NOT NULL,
  publication_date TEXT NOT NULL,
  incident_date TEXT NOT NULL,
  reporting_period TEXT NOT NULL,
  safety_mode TEXT NOT NULL CHECK (safety_mode IN ('womens_safety', 'general_public_safety')),
  crime_category TEXT NOT NULL,
  severity_weight REAL NOT NULL,
  state_id TEXT NOT NULL REFERENCES states(id) ON DELETE CASCADE,
  district_id TEXT REFERENCES districts(id) ON DELETE SET NULL,
  city_id TEXT REFERENCES cities(id) ON DELETE SET NULL,
  geographical_precision TEXT NOT NULL CHECK (geographical_precision IN ('state', 'district', 'city', 'area', 'street')),
  aggregated_lat REAL,
  aggregated_lng REAL,
  h3_res7 TEXT,
  time_of_day_bucket TEXT NOT NULL DEFAULT 'unknown' CHECK (time_of_day_bucket IN ('day', 'night', 'unknown')),
  verification_status TEXT NOT NULL CHECK (verification_status IN ('official_published', 'verified', 'corroborated', 'unverified')),
  last_verified_at TEXT NOT NULL,
  data_license TEXT NOT NULL,
  confidence_level REAL NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(source_id, external_record_hash)
);
CREATE INDEX IF NOT EXISTS idx_crime_incidents_geo ON crime_incidents(state_id, district_id, city_id);
CREATE INDEX IF NOT EXISTS idx_crime_incidents_h3 ON crime_incidents(h3_res7);
CREATE INDEX IF NOT EXISTS idx_crime_incidents_mode_period ON crime_incidents(safety_mode, reporting_period);

CREATE TABLE IF NOT EXISTS crime_statistics (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES crime_sources(id) ON DELETE CASCADE,
  state_id TEXT NOT NULL REFERENCES states(id) ON DELETE CASCADE,
  district_id TEXT REFERENCES districts(id) ON DELETE SET NULL,
  city_id TEXT REFERENCES cities(id) ON DELETE SET NULL,
  geographical_precision TEXT NOT NULL CHECK (geographical_precision IN ('state', 'district', 'city')),
  reporting_year INTEGER NOT NULL,
  reporting_period TEXT NOT NULL,
  safety_mode TEXT NOT NULL CHECK (safety_mode IN ('womens_safety', 'general_public_safety')),
  crime_category TEXT NOT NULL,
  incident_count INTEGER NOT NULL,
  rate_per_lakh REAL,
  source_url TEXT NOT NULL,
  publication_date TEXT NOT NULL,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('official_published', 'verified')),
  last_verified_at TEXT NOT NULL,
  data_license TEXT NOT NULL,
  confidence_level REAL NOT NULL,
  record_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_crime_stats_lookup ON crime_statistics(state_id, district_id, city_id, reporting_year, safety_mode);

CREATE TABLE IF NOT EXISTS spatial_cells (
  h3_index TEXT PRIMARY KEY,
  resolution INTEGER NOT NULL,
  state_id TEXT REFERENCES states(id) ON DELETE SET NULL,
  district_id TEXT REFERENCES districts(id) ON DELETE SET NULL,
  centroid_lat REAL NOT NULL,
  centroid_lng REAL NOT NULL,
  womens_risk_band TEXT NOT NULL DEFAULT 'grey' CHECK (womens_risk_band IN ('green', 'yellow', 'orange', 'red', 'grey')),
  general_risk_band TEXT NOT NULL DEFAULT 'grey' CHECK (general_risk_band IN ('green', 'yellow', 'orange', 'red', 'grey')),
  data_confidence REAL NOT NULL DEFAULT 0,
  verified_incident_count INTEGER NOT NULL DEFAULT 0,
  geographical_precision TEXT NOT NULL DEFAULT 'district',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_spatial_cells_res_coords ON spatial_cells(resolution, centroid_lat, centroid_lng);
CREATE INDEX IF NOT EXISTS idx_spatial_cells_district ON spatial_cells(district_id);

CREATE TABLE IF NOT EXISTS safety_score_versions (
  version TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  weights_json TEXT NOT NULL,
  thresholds_json TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS safety_assessments (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('state', 'district', 'city', 'area', 'street')),
  entity_id TEXT NOT NULL,
  score_version TEXT NOT NULL REFERENCES safety_score_versions(version),
  safety_mode TEXT NOT NULL CHECK (safety_mode IN ('womens_safety', 'general_public_safety')),
  risk_band TEXT NOT NULL CHECK (risk_band IN ('green', 'yellow', 'orange', 'red', 'grey')),
  documented_risk_index REAL,
  confidence_score REAL NOT NULL,
  confidence_label TEXT NOT NULL CHECK (confidence_label IN ('high', 'moderate', 'low', 'insufficient')),
  verified_incidents_total INTEGER NOT NULL,
  reporting_period TEXT NOT NULL,
  geographical_precision TEXT NOT NULL,
  category_breakdown_json TEXT NOT NULL,
  sources_json TEXT NOT NULL,
  explanation_text TEXT NOT NULL,
  last_calculated_at TEXT NOT NULL,
  UNIQUE(entity_type, entity_id, safety_mode, score_version)
);

CREATE TABLE IF NOT EXISTS environmental_observations (
  id TEXT PRIMARY KEY,
  state_id TEXT REFERENCES states(id) ON DELETE SET NULL,
  district_id TEXT REFERENCES districts(id) ON DELETE SET NULL,
  city_id TEXT REFERENCES cities(id) ON DELETE SET NULL,
  area_id TEXT REFERENCES geographical_areas(id) ON DELETE SET NULL,
  observation_type TEXT NOT NULL CHECK (observation_type IN (
    'streetlight_coverage',
    'pedestrian_infrastructure',
    'public_transport_access',
    'emergency_facility',
    'public_facility',
    'community_infrastructure'
  )),
  status TEXT NOT NULL CHECK (status IN ('adequate', 'partial', 'deficient', 'unverified')),
  summary TEXT NOT NULL,
  lat REAL,
  lng REAL,
  h3_res8 TEXT,
  source_name TEXT NOT NULL,
  source_url TEXT,
  verified_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_env_obs_h3 ON environmental_observations(h3_res8);
CREATE INDEX IF NOT EXISTS idx_env_obs_city_type ON environmental_observations(city_id, observation_type);

CREATE TABLE IF NOT EXISTS community_reports (
  id TEXT PRIMARY KEY,
  report_type TEXT NOT NULL CHECK (report_type IN (
    'broken_streetlight',
    'poor_pedestrian_infra',
    'harassment_concern',
    'unsafe_road_condition',
    'incorrect_map_info',
    'incorrect_safety_classification'
  )),
  description TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  h3_res8 TEXT NOT NULL,
  state_id TEXT REFERENCES states(id) ON DELETE SET NULL,
  district_id TEXT REFERENCES districts(id) ON DELETE SET NULL,
  city_id TEXT REFERENCES cities(id) ON DELETE SET NULL,
  location_label TEXT,
  is_anonymous INTEGER NOT NULL DEFAULT 1,
  reporter_hash TEXT,
  duplicate_hash TEXT NOT NULL,
  moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'approved', 'rejected', 'duplicate', 'needs_verification')),
  turnstile_verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_community_reports_status ON community_reports(moderation_status);
CREATE INDEX IF NOT EXISTS idx_community_reports_dup ON community_reports(duplicate_hash);
CREATE INDEX IF NOT EXISTS idx_community_reports_h3 ON community_reports(h3_res8);

CREATE TABLE IF NOT EXISTS moderation_queue (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES community_reports(id) ON DELETE CASCADE,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  duplicate_of_id TEXT,
  assigned_admin_id TEXT,
  decision TEXT NOT NULL DEFAULT 'pending' CHECK (decision IN ('pending', 'approved', 'rejected', 'merged_duplicate')),
  review_notes TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mod_queue_decision ON moderation_queue(decision, priority);

CREATE TABLE IF NOT EXISTS official_advisories (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  issuing_authority TEXT NOT NULL,
  source_url TEXT NOT NULL,
  state_id TEXT REFERENCES states(id) ON DELETE SET NULL,
  district_id TEXT REFERENCES districts(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (category IN ('womens_safety', 'general_safety', 'weather_hazard', 'traffic', 'helpline')),
  severity TEXT NOT NULL CHECK (severity IN ('info', 'advisory', 'alert')),
  summary TEXT NOT NULL,
  published_at TEXT NOT NULL,
  expires_at TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_advisories_active_state ON official_advisories(is_active, state_id);

CREATE TABLE IF NOT EXISTS data_ingestion_jobs (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES crime_sources(id) ON DELETE CASCADE,
  adapter_name TEXT NOT NULL,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('scheduled', 'manual_admin', 'cli')),
  status TEXT NOT NULL CHECK (status IN ('running', 'succeeded', 'failed', 'partial', 'skipped_unavailable')),
  records_fetched INTEGER NOT NULL DEFAULT 0,
  records_inserted INTEGER NOT NULL DEFAULT 0,
  records_deduplicated INTEGER NOT NULL DEFAULT 0,
  records_rejected INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  started_at TEXT NOT NULL,
  finished_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_source ON data_ingestion_jobs(source_id, started_at);

CREATE TABLE IF NOT EXISTS data_quality_logs (
  id TEXT PRIMARY KEY,
  job_id TEXT REFERENCES data_ingestion_jobs(id) ON DELETE SET NULL,
  source_id TEXT REFERENCES crime_sources(id) ON DELETE SET NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'error')),
  check_name TEXT NOT NULL,
  message TEXT NOT NULL,
  context_json TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_data_quality_job ON data_quality_logs(job_id, severity);

CREATE TABLE IF NOT EXISTS user_preferences (
  session_id TEXT PRIMARY KEY,
  locale TEXT NOT NULL DEFAULT 'en',
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  safety_mode TEXT NOT NULL DEFAULT 'womens_safety' CHECK (safety_mode IN ('womens_safety', 'general_public_safety')),
  low_bandwidth_mode INTEGER NOT NULL DEFAULT 0,
  reduced_motion INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS administrators (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'data_steward', 'moderator')),
  password_hash TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_login_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  details_json TEXT,
  ip_hash TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at, action);

CREATE TABLE IF NOT EXISTS application_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  description TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

