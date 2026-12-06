-- EcoGene Watch — WQMIS Normalized Records Missing Columns (2026-12-06)
-- Adds columns that the application expects but the deployed Supabase schema lacks.
-- Idempotent: safe to re-run, preserves existing records.

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS report_type TEXT NOT NULL DEFAULT 'WQ4' CHECK (report_type IN ('WQ1', 'WQ2', 'WQ3', 'WQ4', 'WQ5', 'WQ6'));

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS village_code TEXT DEFAULT '';

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS water_source_type TEXT DEFAULT '';

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS ph DOUBLE PRECISION;

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS tds DOUBLE PRECISION;

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS turbidity DOUBLE PRECISION;

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS fluoride DOUBLE PRECISION;

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS nitrate DOUBLE PRECISION;

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS arsenic DOUBLE PRECISION;

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS iron DOUBLE PRECISION;

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS chloride DOUBLE PRECISION;

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS residual_chlorine DOUBLE PRECISION;

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS bacteriological_result TEXT;

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.wqmis_normalized_records
  ADD COLUMN IF NOT EXISTS last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Backfill existing rows: ensure report_type has a valid default for NOT NULL
UPDATE public.wqmis_normalized_records
SET report_type = 'WQ4'
WHERE report_type IS NULL;

-- Backfill timestamps where NULL
UPDATE public.wqmis_normalized_records
SET imported_at = NOW()
WHERE imported_at IS NULL;

UPDATE public.wqmis_normalized_records
SET last_updated_at = NOW()
WHERE last_updated_at IS NULL;

-- Also extend gov_water_records with the columns buildGovMirrorRow expects
ALTER TABLE public.gov_water_records
  ADD COLUMN IF NOT EXISTS source_portal TEXT DEFAULT 'cpcb';

ALTER TABLE public.gov_water_records
  ADD COLUMN IF NOT EXISTS format_type TEXT DEFAULT 'CSV';

ALTER TABLE public.gov_water_records
  ADD COLUMN IF NOT EXISTS block TEXT DEFAULT '';

ALTER TABLE public.gov_water_records
  ADD COLUMN IF NOT EXISTS gram_panchayat TEXT DEFAULT '';

ALTER TABLE public.gov_water_records
  ADD COLUMN IF NOT EXISTS village TEXT DEFAULT '';

ALTER TABLE public.gov_water_records
  ADD COLUMN IF NOT EXISTS lgd_code TEXT DEFAULT '';

ALTER TABLE public.gov_water_records
  ADD COLUMN IF NOT EXISTS sample_id TEXT DEFAULT '';

ALTER TABLE public.gov_water_records
  ADD COLUMN IF NOT EXISTS source_type TEXT DEFAULT '';

ALTER TABLE public.gov_water_records
  ADD COLUMN IF NOT EXISTS is_contaminated BOOLEAN DEFAULT FALSE;

ALTER TABLE public.gov_water_records
  ADD COLUMN IF NOT EXISTS raw_parameters JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.gov_water_records
  ADD COLUMN IF NOT EXISTS sync_batch_id TEXT DEFAULT '';
