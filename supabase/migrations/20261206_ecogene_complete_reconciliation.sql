-- ============================================================================
-- EcoGene Watch — Complete Consolidated Non-Destructive Supabase Reconciliation
-- File: supabase/migrations/20261206_ecogene_complete_reconciliation.sql
-- Safe to run on the live database: preserves all existing tables & rows,
-- reconciles missing columns/constraints, creates missing tables in FK order,
-- applies idempotent RLS policies, and refreshes PostgREST schema cache.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. AUTH PROFILES & STAFF HELPER FUNCTION (must exist before RLS policies)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('viewer', 'moderator', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('moderator', 'admin')
  );
$$;

-- ============================================================================
-- 2. CORE GEOGRAPHICAL LOCATIONS (referenced by samples, reports, IoT, infra)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  state TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT '',
  block TEXT NOT NULL DEFAULT '',
  gram_panchayat TEXT NOT NULL DEFAULT '',
  village TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  source TEXT NOT NULL DEFAULT 'JJM_WQMIS',
  external_id TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_location_source_external UNIQUE (source, external_id)
);

CREATE INDEX IF NOT EXISTS idx_locations_hierarchy ON public.locations (state, district, block, village);

-- ============================================================================
-- 3. OPTIONAL FUTURE ESP32 / IOT TABLES (devices must precede readings & alerts)
-- ============================================================================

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

-- ============================================================================
-- 4. RECONCILE EXISTING public.gov_water_records (preserve existing rows)
-- ============================================================================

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

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.gov_water_records'::regclass
      AND conname = 'uq_gov_station_date_agency'
  ) THEN
    ALTER TABLE public.gov_water_records
      ADD CONSTRAINT uq_gov_station_date_agency UNIQUE (source_agency, station_name, sample_date);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_gov_records_sample_date ON public.gov_water_records (sample_date DESC);
CREATE INDEX IF NOT EXISTS idx_gov_records_agency ON public.gov_water_records (source_agency);
CREATE INDEX IF NOT EXISTS idx_gov_records_state_dist ON public.gov_water_records (state, district);
CREATE INDEX IF NOT EXISTS idx_gov_records_village ON public.gov_water_records (village);

-- ============================================================================
-- 5. COMMUNITY, LAB, THRESHOLDS & AUDIT TABLES
-- ============================================================================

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

ALTER TABLE public.community_reports ADD COLUMN IF NOT EXISTS location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL;
ALTER TABLE public.community_reports ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE public.community_reports ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
ALTER TABLE public.community_reports ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_reports_status_time ON public.community_reports (status, created_at DESC);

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

INSERT INTO public.threshold_settings (id, updated_by)
VALUES (1, 'system_init')
ON CONFLICT (id) DO NOTHING;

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

-- ============================================================================
-- 6. RECONCILE JJM WQMIS TABLES (preserve existing wqmis_normalized_records)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.wqmis_raw_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL DEFAULT 'JJM_WQMIS',
  report_type TEXT NOT NULL CHECK (report_type IN ('WQ1', 'WQ2', 'WQ3', 'WQ4', 'WQ5', 'WQ6')),
  source_record_id TEXT NOT NULL,
  raw_data JSONB NOT NULL,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_wqmis_raw_record UNIQUE (source, report_type, source_record_id)
);

CREATE TABLE IF NOT EXISTS public.wqmis_normalized_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL DEFAULT 'JJM_WQMIS',
  report_type TEXT NOT NULL DEFAULT 'WQ4' CHECK (report_type IN ('WQ1', 'WQ2', 'WQ3', 'WQ4', 'WQ5', 'WQ6')),
  source_record_id TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT '',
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

-- Reconcile missing columns on pre-existing manually-created public.wqmis_normalized_records
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS report_type TEXT NOT NULL DEFAULT 'WQ4';
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS village_code TEXT DEFAULT '';
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS water_source_type TEXT DEFAULT '';
ALTER TABLE public.wqmis_normalized_records ADD COLUMN IF NOT EXISTS testing_date DATE;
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

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.wqmis_normalized_records'::regclass
      AND conname = 'uq_wqmis_norm_record'
  ) THEN
    ALTER TABLE public.wqmis_normalized_records
      ADD CONSTRAINT uq_wqmis_norm_record UNIQUE (source, report_type, source_record_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_wqmis_norm_state_dist ON public.wqmis_normalized_records (state, district);
CREATE INDEX IF NOT EXISTS idx_wqmis_norm_village ON public.wqmis_normalized_records (village);
CREATE INDEX IF NOT EXISTS idx_wqmis_norm_testing_date ON public.wqmis_normalized_records (testing_date DESC);
CREATE INDEX IF NOT EXISTS idx_wqmis_norm_status ON public.wqmis_normalized_records (contamination_status);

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

CREATE TABLE IF NOT EXISTS public.wqmis_failed_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_type TEXT NOT NULL,
  raw_data JSONB NOT NULL,
  error_message TEXT NOT NULL,
  retried BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source_name TEXT DEFAULT 'jjm_wqmis',
  dataset_name TEXT DEFAULT 'WQ4',
  records_fetched INTEGER DEFAULT 0,
  records_inserted INTEGER DEFAULT 0,
  records_updated INTEGER DEFAULT 0,
  records_skipped INTEGER DEFAULT 0,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}'::jsonb
);

-- ============================================================================
-- 7. RELATIONAL WATER QUALITY SAMPLES & PARAMETERS (linked to locations)
-- ============================================================================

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

-- ============================================================================
-- 8. OPENSTREETMAP WATER INFRASTRUCTURE (separate from water quality)
-- ============================================================================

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

-- ============================================================================
-- 9. IDEMPOTENT ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sensor_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.iot_sensor_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gov_water_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threshold_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wqmis_raw_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wqmis_normalized_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wqmis_sync_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wqmis_failed_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_quality_samples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_quality_parameters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.osm_water_infrastructure ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_infrastructure ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
DROP POLICY IF EXISTS "Staff read all profiles" ON public.profiles;
CREATE POLICY "Staff read all profiles" ON public.profiles FOR SELECT USING (public.is_staff());

DROP POLICY IF EXISTS "Public read locations" ON public.locations;
CREATE POLICY "Public read locations" ON public.locations FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage locations" ON public.locations;
CREATE POLICY "Staff manage locations" ON public.locations FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read devices" ON public.devices;
CREATE POLICY "Public read devices" ON public.devices FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage devices" ON public.devices;
CREATE POLICY "Staff manage devices" ON public.devices FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read sensor readings" ON public.sensor_readings;
CREATE POLICY "Public read sensor readings" ON public.sensor_readings FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage sensor readings" ON public.sensor_readings;
CREATE POLICY "Staff manage sensor readings" ON public.sensor_readings FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read iot sensor readings" ON public.iot_sensor_readings;
CREATE POLICY "Public read iot sensor readings" ON public.iot_sensor_readings FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage iot sensor readings" ON public.iot_sensor_readings;
CREATE POLICY "Staff manage iot sensor readings" ON public.iot_sensor_readings FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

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

DROP POLICY IF EXISTS "Public read sync logs" ON public.sync_logs;
CREATE POLICY "Public read sync logs" ON public.sync_logs FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage sync logs" ON public.sync_logs;
CREATE POLICY "Staff manage sync logs" ON public.sync_logs FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read water quality samples" ON public.water_quality_samples;
CREATE POLICY "Public read water quality samples" ON public.water_quality_samples FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage water quality samples" ON public.water_quality_samples;
CREATE POLICY "Staff manage water quality samples" ON public.water_quality_samples FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read water quality parameters" ON public.water_quality_parameters;
CREATE POLICY "Public read water quality parameters" ON public.water_quality_parameters FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage water quality parameters" ON public.water_quality_parameters;
CREATE POLICY "Staff manage water quality parameters" ON public.water_quality_parameters FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read osm infrastructure" ON public.osm_water_infrastructure;
CREATE POLICY "Public read osm infrastructure" ON public.osm_water_infrastructure FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage osm infrastructure" ON public.osm_water_infrastructure;
CREATE POLICY "Staff manage osm infrastructure" ON public.osm_water_infrastructure FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public read water infrastructure" ON public.water_infrastructure;
CREATE POLICY "Public read water infrastructure" ON public.water_infrastructure FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Staff manage water infrastructure" ON public.water_infrastructure;
CREATE POLICY "Staff manage water infrastructure" ON public.water_infrastructure FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- ============================================================================
-- 10. REFRESH POSTGREST SCHEMA CACHE
-- ============================================================================
NOTIFY pgrst, 'reload schema';
