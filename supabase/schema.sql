-- EcoGene Watch — Supabase PostgreSQL Schema, Indexes & RLS Policies
-- Run this in your Supabase SQL Editor to initialize the database.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. User Profiles for RBAC (viewer, staff, moderator, administrator)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('viewer', 'staff', 'moderator', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('staff', 'moderator', 'admin')
  );
$$;

-- 2. IoT Devices (Physical ESP32 Nodes)
CREATE TABLE IF NOT EXISTS public.devices (
  device_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'inactive')),
  api_key_hash TEXT NOT NULL,
  api_key_prefix TEXT NOT NULL,
  firmware_version TEXT NOT NULL DEFAULT 'v1.0.0',
  calibration_turbidity_offset DOUBLE PRECISION NOT NULL DEFAULT 0,
  calibration_tds_offset DOUBLE PRECISION NOT NULL DEFAULT 0,
  heartbeat_timeout_sec INTEGER NOT NULL DEFAULT 300 CHECK (heartbeat_timeout_sec > 0),
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Live ESP32 Sensor Readings (idempotent on device_id + recorded_at)
CREATE TABLE IF NOT EXISTS public.sensor_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id TEXT NOT NULL REFERENCES public.devices(device_id) ON DELETE CASCADE,
  turbidity_ntu DOUBLE PRECISION NOT NULL,
  tds_ppm DOUBLE PRECISION NOT NULL,
  raw_turbidity_ntu DOUBLE PRECISION,
  raw_tds_ppm DOUBLE PRECISION,
  recorded_at TIMESTAMPTZ NOT NULL,
  ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_device_recorded_at UNIQUE (device_id, recorded_at)
);

CREATE INDEX IF NOT EXISTS idx_readings_recorded_at ON public.sensor_readings (recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_readings_device_time ON public.sensor_readings (device_id, recorded_at DESC);

-- 4. Official Government Water Quality Records (data.gov.in / CPCB / NWIC / JJM WQMIS)
CREATE TABLE IF NOT EXISTS public.gov_water_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_agency TEXT NOT NULL,
  resource_id TEXT DEFAULT '',
  station_name TEXT NOT NULL,
  district TEXT DEFAULT '',
  state TEXT DEFAULT '',
  sample_date TIMESTAMPTZ NOT NULL,
  turbidity_ntu DOUBLE PRECISION,
  tds_ppm DOUBLE PRECISION,
  raw_payload JSONB DEFAULT '{}'::jsonb,
  imported_by TEXT NOT NULL,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_gov_station_date_agency UNIQUE (source_agency, station_name, sample_date)
);

CREATE INDEX IF NOT EXISTS idx_gov_records_sample_date ON public.gov_water_records (sample_date DESC);
CREATE INDEX IF NOT EXISTS idx_gov_records_agency ON public.gov_water_records (source_agency);

-- Extended columns for AIKosh JJM / WQMIS / CPCB unified ingestion (idempotent)
ALTER TABLE public.gov_water_records ADD COLUMN IF NOT EXISTS source_portal TEXT DEFAULT 'cpcb';
ALTER TABLE public.gov_water_records ADD COLUMN IF NOT EXISTS format_type TEXT DEFAULT 'CSV';
ALTER TABLE public.gov_water_records ADD COLUMN IF NOT EXISTS block TEXT DEFAULT '';
ALTER TABLE public.gov_water_records ADD COLUMN IF NOT EXISTS gram_panchayat TEXT DEFAULT '';
ALTER TABLE public.gov_water_records ADD COLUMN IF NOT EXISTS village TEXT DEFAULT '';
ALTER TABLE public.gov_water_records ADD COLUMN IF NOT EXISTS lgd_code TEXT DEFAULT '';
ALTER TABLE public.gov_water_records ADD COLUMN IF NOT EXISTS sample_id TEXT DEFAULT '';
ALTER TABLE public.gov_water_records ADD COLUMN IF NOT EXISTS source_type TEXT DEFAULT '';
ALTER TABLE public.gov_water_records ADD COLUMN IF NOT EXISTS is_contaminated BOOLEAN DEFAULT FALSE;
ALTER TABLE public.gov_water_records ADD COLUMN IF NOT EXISTS raw_parameters JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.gov_water_records ADD COLUMN IF NOT EXISTS sync_batch_id TEXT DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_gov_records_state_dist ON public.gov_water_records (state, district);
CREATE INDEX IF NOT EXISTS idx_gov_records_village ON public.gov_water_records (village);

-- 5. Rule-Based Alerts & Sensor Faults
CREATE TABLE IF NOT EXISTS public.alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id TEXT NOT NULL REFERENCES public.devices(device_id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL CHECK (alert_type IN ('threshold_crossing', 'sudden_spike', 'unusual_variation', 'sensor_fault')),
  parameter TEXT NOT NULL CHECK (parameter IN ('turbidity', 'tds', 'both')),
  severity TEXT NOT NULL CHECK (severity IN ('normal', 'warning', 'critical')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'acknowledged', 'resolved')),
  explanation TEXT NOT NULL,
  reading_value TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acknowledged_by TEXT,
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_alerts_status_time ON public.alerts (status, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_device_time ON public.alerts (device_id, recorded_at DESC);

-- 6. Community Concern Reports
CREATE TABLE IF NOT EXISTS public.community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  area TEXT NOT NULL,
  concern_date DATE NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Unusual water colour',
    'Unusual smell',
    'Visible particles',
    'Water supply concerns',
    'Other environmental concerns'
  )),
  image_path TEXT,
  image_mime TEXT,
  language_code TEXT NOT NULL DEFAULT 'en' CHECK (language_code IN ('en', 'kn', 'hi')),
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'resolved')),
  review_notes TEXT DEFAULT '',
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_status_time ON public.community_reports (status, created_at DESC);

-- 7. Laboratory Records (Separate from sensor readings; explicit verification required)
CREATE TABLE IF NOT EXISTS public.lab_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parameter TEXT NOT NULL,
  result_value TEXT NOT NULL,
  unit TEXT NOT NULL,
  tested_at DATE NOT NULL,
  lab_name TEXT NOT NULL,
  reference_info TEXT DEFAULT '',
  document_path TEXT,
  document_mime TEXT,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lab_records_tested_at ON public.lab_records (tested_at DESC);

-- 8. Configurable Threshold & Heartbeat Settings
CREATE TABLE IF NOT EXISTS public.threshold_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  turbidity_warning_ntu DOUBLE PRECISION NOT NULL DEFAULT 5.0,
  turbidity_critical_ntu DOUBLE PRECISION NOT NULL DEFAULT 15.0,
  turbidity_spike_delta_ntu DOUBLE PRECISION NOT NULL DEFAULT 4.0,
  tds_warning_ppm DOUBLE PRECISION NOT NULL DEFAULT 500.0,
  tds_critical_ppm DOUBLE PRECISION NOT NULL DEFAULT 1000.0,
  tds_spike_delta_ppm DOUBLE PRECISION NOT NULL DEFAULT 150.0,
  alert_cooldown_sec INTEGER NOT NULL DEFAULT 300,
  default_heartbeat_timeout_sec INTEGER NOT NULL DEFAULT 300,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.threshold_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 9. Administrative Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_time ON public.audit_logs (created_at DESC);

-- ==========================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- ==========================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sensor_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gov_water_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threshold_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
DROP POLICY IF EXISTS "Staff read all profiles" ON public.profiles;
CREATE POLICY "Staff read all profiles" ON public.profiles FOR SELECT USING (public.is_staff());

DROP POLICY IF EXISTS "Public read devices" ON public.devices;
CREATE POLICY "Public read devices" ON public.devices FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage devices" ON public.devices;
CREATE POLICY "Staff manage devices" ON public.devices FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read sensor readings" ON public.sensor_readings;
CREATE POLICY "Public read sensor readings" ON public.sensor_readings FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage sensor readings" ON public.sensor_readings;
CREATE POLICY "Staff manage sensor readings" ON public.sensor_readings FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read gov records" ON public.gov_water_records;
CREATE POLICY "Public read gov records" ON public.gov_water_records FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage gov records" ON public.gov_water_records;
CREATE POLICY "Staff manage gov records" ON public.gov_water_records FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read alerts" ON public.alerts;
CREATE POLICY "Public read alerts" ON public.alerts FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage alerts" ON public.alerts;
CREATE POLICY "Staff manage alerts" ON public.alerts FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read reports" ON public.community_reports;
CREATE POLICY "Public read reports" ON public.community_reports FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Public submit reports" ON public.community_reports;
CREATE POLICY "Public submit reports" ON public.community_reports FOR INSERT WITH CHECK (status = 'submitted');
DROP POLICY IF EXISTS "Staff update reports" ON public.community_reports;
CREATE POLICY "Staff update reports" ON public.community_reports FOR UPDATE USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read lab records" ON public.lab_records;
CREATE POLICY "Public read lab records" ON public.lab_records FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage lab records" ON public.lab_records;
CREATE POLICY "Staff manage lab records" ON public.lab_records FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read settings" ON public.threshold_settings;
CREATE POLICY "Public read settings" ON public.threshold_settings FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff update settings" ON public.threshold_settings;
CREATE POLICY "Staff update settings" ON public.threshold_settings FOR UPDATE USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Staff read audit logs" ON public.audit_logs;
CREATE POLICY "Staff read audit logs" ON public.audit_logs FOR SELECT USING (public.is_staff());
DROP POLICY IF EXISTS "Staff insert audit logs" ON public.audit_logs;
CREATE POLICY "Staff insert audit logs" ON public.audit_logs FOR INSERT WITH CHECK (public.is_staff());

-- ==========================================
-- JJM WQMIS INTEGRATION TABLES
-- ==========================================

-- 10. WQMIS Raw Records
CREATE TABLE IF NOT EXISTS public.wqmis_raw_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL DEFAULT 'JJM_WQMIS',
  report_type TEXT NOT NULL CHECK (report_type IN ('WQ1', 'WQ2', 'WQ3', 'WQ4', 'WQ5', 'WQ6')),
  source_record_id TEXT NOT NULL,
  raw_data JSONB NOT NULL,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_wqmis_raw_record UNIQUE (source, report_type, source_record_id)
);

-- 11. WQMIS Normalized Water-Quality Records (NULL preserved for missing parameters)
CREATE TABLE IF NOT EXISTS public.wqmis_normalized_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL DEFAULT 'JJM_WQMIS',
  report_type TEXT NOT NULL CHECK (report_type IN ('WQ1', 'WQ2', 'WQ3', 'WQ4', 'WQ5', 'WQ6')),
  source_record_id TEXT NOT NULL,
  state TEXT NOT NULL,
  district TEXT DEFAULT '',
  block TEXT DEFAULT '',
  gram_panchayat TEXT DEFAULT '',
  village TEXT DEFAULT '',
  village_code TEXT DEFAULT '',
  water_source_type TEXT DEFAULT '',
  sample_id TEXT DEFAULT '',
  laboratory_name TEXT DEFAULT '',
  testing_date DATE,
  ph DOUBLE PRECISION,
  tds DOUBLE PRECISION,
  turbidity DOUBLE PRECISION,
  fluoride DOUBLE PRECISION,
  nitrate DOUBLE PRECISION,
  arsenic DOUBLE PRECISION,
  iron DOUBLE PRECISION,
  chloride DOUBLE PRECISION,
  residual_chlorine DOUBLE PRECISION,
  bacteriological_result TEXT,
  contamination_status TEXT DEFAULT 'unknown' CHECK (contamination_status IN ('safe', 'contaminated', 'unknown')),
  acceptable_limit TEXT DEFAULT '',
  permissible_limit TEXT DEFAULT '',
  raw_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_wqmis_norm_record UNIQUE (source, report_type, source_record_id)
);

CREATE INDEX IF NOT EXISTS idx_wqmis_norm_state_dist ON public.wqmis_normalized_records (state, district);
CREATE INDEX IF NOT EXISTS idx_wqmis_norm_village ON public.wqmis_normalized_records (village);
CREATE INDEX IF NOT EXISTS idx_wqmis_norm_testing_date ON public.wqmis_normalized_records (testing_date DESC);
CREATE INDEX IF NOT EXISTS idx_wqmis_norm_status ON public.wqmis_normalized_records (contamination_status);

-- Extended columns for WQMIS normalized ingestion (idempotent)
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS report_type TEXT NOT NULL DEFAULT 'WQ4' CHECK (report_type IN ('WQ1', 'WQ2', 'WQ3', 'WQ4', 'WQ5', 'WQ6'));
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS village_code TEXT DEFAULT '';
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS water_source_type TEXT DEFAULT '';
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS ph DOUBLE PRECISION;
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS tds DOUBLE PRECISION;
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS turbidity DOUBLE PRECISION;
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS fluoride DOUBLE PRECISION;
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS nitrate DOUBLE PRECISION;
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS arsenic DOUBLE PRECISION;
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS iron DOUBLE PRECISION;
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS chloride DOUBLE PRECISION;
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS residual_chlorine DOUBLE PRECISION;
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS bacteriological_result TEXT;
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 12. WQMIS Synchronization History
CREATE TABLE IF NOT EXISTS public.wqmis_sync_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_type TEXT NOT NULL,
  state TEXT NOT NULL,
  district TEXT DEFAULT '',
  mode TEXT NOT NULL DEFAULT 'manual',
  status TEXT NOT NULL CHECK (status IN ('success', 'partial', 'fallback_required', 'failed')),
  records_fetched INTEGER NOT NULL DEFAULT 0,
  records_imported INTEGER NOT NULL DEFAULT 0,
  duplicates_skipped INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT DEFAULT '',
  triggered_by TEXT NOT NULL,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. WQMIS Failed Import Queue (for retry)
CREATE TABLE IF NOT EXISTS public.wqmis_failed_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_type TEXT NOT NULL,
  raw_data JSONB NOT NULL,
  error_message TEXT NOT NULL,
  retried BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.wqmis_raw_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wqmis_normalized_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wqmis_sync_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wqmis_failed_imports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read wqmis normalized" ON public.wqmis_normalized_records;
CREATE POLICY "Public read wqmis normalized" ON public.wqmis_normalized_records FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage wqmis normalized" ON public.wqmis_normalized_records;
CREATE POLICY "Staff manage wqmis normalized" ON public.wqmis_normalized_records FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "Staff manage wqmis raw" ON public.wqmis_raw_records;
CREATE POLICY "Staff manage wqmis raw" ON public.wqmis_raw_records FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "Public read wqmis sync history" ON public.wqmis_sync_history;
CREATE POLICY "Public read wqmis sync history" ON public.wqmis_sync_history FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage wqmis sync history" ON public.wqmis_sync_history;
CREATE POLICY "Staff manage wqmis sync history" ON public.wqmis_sync_history FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "Staff manage wqmis failed" ON public.wqmis_failed_imports;
CREATE POLICY "Staff manage wqmis failed" ON public.wqmis_failed_imports FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- 13b. Unified Sync & Bulk Import Logs
CREATE TABLE IF NOT EXISTS public.sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_portal TEXT NOT NULL DEFAULT 'jjm_wqmis',
  report_type TEXT NOT NULL DEFAULT 'CSV',
  state TEXT DEFAULT '',
  district TEXT DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('success', 'partial', 'fallback_required', 'failed')),
  records_imported INTEGER NOT NULL DEFAULT 0,
  duplicates_skipped INTEGER NOT NULL DEFAULT 0,
  failed_rows INTEGER NOT NULL DEFAULT 0,
  error_message TEXT DEFAULT '',
  triggered_by TEXT NOT NULL DEFAULT 'system',
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read sync logs" ON public.sync_logs;
CREATE POLICY "Public read sync logs" ON public.sync_logs FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage sync logs" ON public.sync_logs;
CREATE POLICY "Staff manage sync logs" ON public.sync_logs FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- ==========================================
-- OPENSTREETMAP WATER INFRASTRUCTURE TABLE
-- ==========================================

-- 14. OpenStreetMap Water Infrastructure (Overpass API, ODbL © OpenStreetMap contributors)
CREATE TABLE IF NOT EXISTS public.osm_water_infrastructure (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  osm_id BIGINT NOT NULL,
  osm_type TEXT NOT NULL CHECK (osm_type IN ('node', 'way', 'relation')),
  name TEXT DEFAULT '',
  infrastructure_type TEXT NOT NULL CHECK (infrastructure_type IN (
    'water_well',
    'drinking_water',
    'water_tower',
    'reservoir',
    'spring',
    'waterway',
    'water_works',
    'storage_tank'
  )),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  village TEXT DEFAULT '',
  gram_panchayat TEXT DEFAULT '',
  block TEXT DEFAULT '',
  district TEXT DEFAULT '',
  state TEXT DEFAULT '',
  osm_tags JSONB NOT NULL DEFAULT '{}'::jsonb,
  source TEXT NOT NULL DEFAULT 'OpenStreetMap (Overpass API)',
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_osm_type_id UNIQUE (osm_type, osm_id)
);

CREATE INDEX IF NOT EXISTS idx_osm_infra_type ON public.osm_water_infrastructure (infrastructure_type);
CREATE INDEX IF NOT EXISTS idx_osm_infra_state_dist ON public.osm_water_infrastructure (state, district);
CREATE INDEX IF NOT EXISTS idx_osm_infra_coords ON public.osm_water_infrastructure (latitude, longitude);

ALTER TABLE public.osm_water_infrastructure ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read osm infrastructure" ON public.osm_water_infrastructure;
CREATE POLICY "Public read osm infrastructure" ON public.osm_water_infrastructure FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage osm infrastructure" ON public.osm_water_infrastructure;
CREATE POLICY "Staff manage osm infrastructure" ON public.osm_water_infrastructure FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- ==========================================
-- RELATIONAL CORE TABLES (2026-12-06)
-- ==========================================

CREATE TABLE IF NOT EXISTS public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  state TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT '',
  block TEXT NOT NULL DEFAULT '',
  gram_panchayat TEXT NOT NULL DEFAULT '',
  village TEXT NOT NULL DEFAULT '',
  station_name TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  source TEXT NOT NULL DEFAULT 'JJM_WQMIS',
  external_id TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_location_source_external UNIQUE (source, external_id)
);

CREATE INDEX IF NOT EXISTS idx_locations_hierarchy ON public.locations (state, district, block, village);

CREATE TABLE IF NOT EXISTS public.water_quality_samples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  source TEXT NOT NULL DEFAULT 'JJM_WQMIS',
  source_record_id TEXT NOT NULL,
  sample_id TEXT DEFAULT '',
  sample_source TEXT NOT NULL DEFAULT 'laboratory' CHECK (sample_source IN ('laboratory', 'ftk', 'contaminant_summary', 'government_csv')),
  laboratory_name TEXT DEFAULT '',
  sample_collection_date DATE,
  sample_tested_date DATE,
  financial_year TEXT DEFAULT '',
  test_status TEXT DEFAULT 'completed',
  contamination_status TEXT NOT NULL DEFAULT 'unknown' CHECK (contamination_status IN ('safe', 'contaminated', 'unknown')),
  contaminated_parameters TEXT[] NOT NULL DEFAULT '{}',
  remarks TEXT DEFAULT '',
  raw_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_wq_samples_source_record UNIQUE (source, source_record_id)
);

CREATE INDEX IF NOT EXISTS idx_wq_samples_location ON public.water_quality_samples (location_id);
CREATE INDEX IF NOT EXISTS idx_wq_samples_tested_date ON public.water_quality_samples (sample_tested_date DESC);
CREATE INDEX IF NOT EXISTS idx_wq_samples_status ON public.water_quality_samples (contamination_status);

CREATE TABLE IF NOT EXISTS public.water_quality_parameters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_id UUID NOT NULL REFERENCES public.water_quality_samples(id) ON DELETE CASCADE,
  parameter_name TEXT NOT NULL,
  measured_value DOUBLE PRECISION,
  unit TEXT NOT NULL DEFAULT '',
  acceptable_limit DOUBLE PRECISION,
  permissible_limit DOUBLE PRECISION,
  result_status TEXT NOT NULL DEFAULT 'unknown' CHECK (result_status IN ('within_acceptable', 'within_permissible', 'exceeds_limit', 'unknown')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_wq_param_sample_name UNIQUE (sample_id, parameter_name)
);

CREATE INDEX IF NOT EXISTS idx_wq_params_name_status ON public.water_quality_parameters (parameter_name, result_status);

CREATE TABLE IF NOT EXISTS public.iot_sensor_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id TEXT NOT NULL REFERENCES public.devices(device_id) ON DELETE CASCADE,
  location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  turbidity DOUBLE PRECISION,
  tds DOUBLE PRECISION,
  temperature DOUBLE PRECISION,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  recorded_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_iot_device_recorded_at UNIQUE (device_id, recorded_at)
);

CREATE INDEX IF NOT EXISTS idx_iot_readings_recorded_at ON public.iot_sensor_readings (recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_iot_readings_location ON public.iot_sensor_readings (location_id);

CREATE TABLE IF NOT EXISTS public.water_infrastructure (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  osm_id BIGINT NOT NULL,
  osm_type TEXT NOT NULL CHECK (osm_type IN ('node', 'way', 'relation')),
  infrastructure_type TEXT NOT NULL,
  name TEXT DEFAULT '',
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  tags JSONB NOT NULL DEFAULT '{}'::jsonb,
  source TEXT NOT NULL DEFAULT 'OpenStreetMap (Overpass API)',
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_water_infra_osm UNIQUE (osm_type, osm_id)
);

CREATE INDEX IF NOT EXISTS idx_water_infra_coords ON public.water_infrastructure (latitude, longitude);

ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS source_name TEXT DEFAULT 'jjm_wqmis';
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS dataset_name TEXT DEFAULT 'WQ4';
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS records_fetched INTEGER DEFAULT 0;
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS records_inserted INTEGER DEFAULT 0;
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS records_updated INTEGER DEFAULT 0;
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS records_skipped INTEGER DEFAULT 0;
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.community_reports ADD COLUMN IF NOT EXISTS location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL;
ALTER TABLE public.community_reports ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE public.community_reports ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
ALTER TABLE public.community_reports ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_quality_samples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_quality_parameters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.iot_sensor_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_infrastructure ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read locations" ON public.locations;
CREATE POLICY "Public read locations" ON public.locations FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage locations" ON public.locations;
CREATE POLICY "Staff manage locations" ON public.locations FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read water quality samples" ON public.water_quality_samples;
CREATE POLICY "Public read water quality samples" ON public.water_quality_samples FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage water quality samples" ON public.water_quality_samples;
CREATE POLICY "Staff manage water quality samples" ON public.water_quality_samples FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read water quality parameters" ON public.water_quality_parameters;
CREATE POLICY "Public read water quality parameters" ON public.water_quality_parameters FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage water quality parameters" ON public.water_quality_parameters;
CREATE POLICY "Staff manage water quality parameters" ON public.water_quality_parameters FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read iot sensor readings" ON public.iot_sensor_readings;
CREATE POLICY "Public read iot sensor readings" ON public.iot_sensor_readings FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage iot sensor readings" ON public.iot_sensor_readings;
CREATE POLICY "Staff manage iot sensor readings" ON public.iot_sensor_readings FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read water infrastructure" ON public.water_infrastructure;
CREATE POLICY "Public read water infrastructure" ON public.water_infrastructure FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage water infrastructure" ON public.water_infrastructure;
CREATE POLICY "Staff manage water infrastructure" ON public.water_infrastructure FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Final least-privilege overlay for the live application's 19 audited public tables.
CREATE SCHEMA IF NOT EXISTS private;
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role IN ('staff', 'moderator', 'admin'));
$$;
REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;

CREATE OR REPLACE FUNCTION private.is_staff()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role IN ('staff', 'moderator', 'admin'));
$$;
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role = 'admin');
$$;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE ALL ON FUNCTION private.is_staff() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

DO $$
DECLARE tbl text; policy record;
  audited_tables text[] := ARRAY[
    'alerts','audit_logs','community_reports','devices','gov_water_records',
    'iot_sensor_readings','lab_records','locations','osm_water_infrastructure',
    'profiles','sensor_readings','sync_logs','threshold_settings',
    'water_quality_parameters','water_quality_samples','wqmis_failed_imports',
    'wqmis_normalized_records','wqmis_raw_records','wqmis_sync_history','water_infrastructure'
  ];
BEGIN
  FOREACH tbl IN ARRAY audited_tables LOOP
    FOR policy IN SELECT policyname FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl
    LOOP EXECUTE format('DROP POLICY %I ON public.%I', policy.policyname, tbl); END LOOP;
    IF tbl = 'profiles' THEN
      EXECUTE 'CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING (id = (SELECT auth.uid()))';
    ELSE
      EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (private.is_staff())', 'Staff read ' || tbl, tbl);
    END IF;
    IF tbl <> 'audit_logs' THEN
      EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin())', 'Admins manage ' || tbl, tbl);
    ELSE
      EXECUTE 'CREATE POLICY "Admins insert audit logs" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (private.is_admin())';
    END IF;
  END LOOP;
END $$;

REVOKE ALL PRIVILEGES ON TABLE
  public.alerts, public.audit_logs, public.community_reports, public.devices,
  public.gov_water_records, public.iot_sensor_readings, public.lab_records,
  public.locations, public.osm_water_infrastructure, public.profiles,
  public.sensor_readings, public.sync_logs, public.threshold_settings,
  public.water_quality_parameters, public.water_quality_samples,
  public.wqmis_failed_imports, public.wqmis_normalized_records,
  public.wqmis_raw_records, public.wqmis_sync_history, public.water_infrastructure
FROM anon;

UPDATE storage.buckets SET public = false,
  file_size_limit = CASE id WHEN 'lab-documents' THEN 5242880 WHEN 'community-report-images' THEN 3145728 ELSE file_size_limit END,
  allowed_mime_types = CASE id
    WHEN 'lab-documents' THEN ARRAY['application/pdf','image/jpeg','image/png']::text[]
    WHEN 'community-report-images' THEN ARRAY['image/jpeg','image/png','image/webp']::text[]
    ELSE allowed_mime_types END
WHERE id IN ('lab-documents','community-report-images');
DROP POLICY IF EXISTS "Staff manage lab documents" ON storage.objects;
DROP POLICY IF EXISTS "Staff manage report images" ON storage.objects;
CREATE POLICY "Staff read lab documents" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'lab-documents' AND private.is_staff());
CREATE POLICY "Admins manage lab documents" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'lab-documents' AND private.is_admin())
  WITH CHECK (bucket_id = 'lab-documents' AND private.is_admin());
CREATE POLICY "Staff read report images" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'community-report-images' AND private.is_staff());
CREATE POLICY "Admins manage report images" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'community-report-images' AND private.is_admin())
  WITH CHECK (bucket_id = 'community-report-images' AND private.is_admin());

-- Dataset-specific aggregate infrastructure records; these are not sample results.
CREATE TABLE IF NOT EXISTS public.government_lab_syncs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL DEFAULT 'data.gov.in',
  resource_id TEXT NOT NULL,
  dataset_title TEXT NOT NULL,
  reporting_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','success','partial','failed')),
  api_total_records INTEGER NOT NULL DEFAULT 0 CHECK (api_total_records >= 0),
  api_record_count INTEGER NOT NULL DEFAULT 0 CHECK (api_record_count >= 0),
  state_record_count INTEGER NOT NULL DEFAULT 0 CHECK (state_record_count >= 0),
  summary_rows_count INTEGER NOT NULL DEFAULT 0 CHECK (summary_rows_count >= 0),
  rejected_count INTEGER NOT NULL DEFAULT 0 CHECK (rejected_count >= 0),
  rejected_records JSONB NOT NULL DEFAULT '[]'::jsonb,
  inserted_count INTEGER NOT NULL DEFAULT 0 CHECK (inserted_count >= 0),
  updated_count INTEGER NOT NULL DEFAULT 0 CHECK (updated_count >= 0),
  duplicate_count INTEGER NOT NULL DEFAULT 0 CHECK (duplicate_count >= 0),
  total_laboratories INTEGER CHECK (total_laboratories >= 0),
  total_accredited_laboratories INTEGER CHECK (total_accredited_laboratories >= 0),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  dataset_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  raw_response JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT
);
CREATE INDEX IF NOT EXISTS idx_government_lab_syncs_status_completed ON public.government_lab_syncs (status, completed_at DESC);

CREATE TABLE IF NOT EXISTS public.government_lab_statistics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_id UUID NOT NULL REFERENCES public.government_lab_syncs(id) ON DELETE RESTRICT,
  source TEXT NOT NULL DEFAULT 'data.gov.in', resource_id TEXT NOT NULL, dataset_title TEXT NOT NULL,
  reporting_date DATE NOT NULL, state_ut TEXT NOT NULL,
  source_record_number INTEGER CHECK (source_record_number IS NULL OR source_record_number >= 0),
  lab_state_count INTEGER CHECK (lab_state_count IS NULL OR lab_state_count >= 0),
  lab_district_regional_count INTEGER CHECK (lab_district_regional_count IS NULL OR lab_district_regional_count >= 0),
  lab_block_subdivision_mobile_count INTEGER CHECK (lab_block_subdivision_mobile_count IS NULL OR lab_block_subdivision_mobile_count >= 0),
  lab_wtp_facility_count INTEGER CHECK (lab_wtp_facility_count IS NULL OR lab_wtp_facility_count >= 0),
  lab_total_count INTEGER NOT NULL CHECK (lab_total_count >= 0),
  accredited_state_count INTEGER CHECK (accredited_state_count IS NULL OR accredited_state_count >= 0),
  accredited_district_regional_count INTEGER CHECK (accredited_district_regional_count IS NULL OR accredited_district_regional_count >= 0),
  accredited_block_subdivision_mobile_count INTEGER CHECK (accredited_block_subdivision_mobile_count IS NULL OR accredited_block_subdivision_mobile_count >= 0),
  accredited_wtp_facility_count INTEGER CHECK (accredited_wtp_facility_count IS NULL OR accredited_wtp_facility_count >= 0),
  accredited_total_count INTEGER CHECK (accredited_total_count IS NULL OR accredited_total_count >= 0),
  dataset_metadata JSONB NOT NULL DEFAULT '{}'::jsonb, raw_record JSONB NOT NULL,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_government_lab_resource_date_state UNIQUE (resource_id, reporting_date, state_ut)
);
CREATE INDEX IF NOT EXISTS idx_government_lab_statistics_sync ON public.government_lab_statistics (sync_id);
ALTER TABLE public.government_lab_syncs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.government_lab_statistics ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Staff read government lab syncs" ON public.government_lab_syncs;
CREATE POLICY "Staff read government lab syncs" ON public.government_lab_syncs FOR SELECT TO authenticated USING (private.is_staff());
DROP POLICY IF EXISTS "Admins manage government lab syncs" ON public.government_lab_syncs;
CREATE POLICY "Admins manage government lab syncs" ON public.government_lab_syncs FOR ALL TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS "Staff read government lab statistics" ON public.government_lab_statistics;
CREATE POLICY "Staff read government lab statistics" ON public.government_lab_statistics FOR SELECT TO authenticated USING (private.is_staff());
DROP POLICY IF EXISTS "Admins manage government lab statistics" ON public.government_lab_statistics;
CREATE POLICY "Admins manage government lab statistics" ON public.government_lab_statistics FOR ALL TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
REVOKE ALL PRIVILEGES ON TABLE public.government_lab_syncs, public.government_lab_statistics FROM anon;
