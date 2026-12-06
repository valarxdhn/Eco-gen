-- EcoGene Watch — Relational Supabase Migration (2026-12-06)
-- Idempotent, safe to run on existing databases without dropping data.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Locations (geographical hierarchy + verified coordinates)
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

-- 2. Water Quality Samples (official laboratory & FTK sample records)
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

-- 3. Water Quality Parameters (parameter-wise results, NULL preserved for missing measurements)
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

-- 4. IoT Sensor Readings (ESP32 telemetry linked to devices & locations)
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

-- 5. Water Infrastructure (OpenStreetMap / verified physical infrastructure, separate from water quality)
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

-- 6. Extend sync_logs & community_reports safely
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

-- 7. Row-Level Security (RLS) for new relational tables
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
