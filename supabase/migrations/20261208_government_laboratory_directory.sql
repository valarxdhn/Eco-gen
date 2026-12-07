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

CREATE INDEX IF NOT EXISTS idx_government_lab_syncs_status_completed
  ON public.government_lab_syncs (status, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_government_lab_syncs_resource_report_date
  ON public.government_lab_syncs (resource_id, reporting_date, started_at DESC);

CREATE TABLE IF NOT EXISTS public.government_lab_statistics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_id UUID NOT NULL REFERENCES public.government_lab_syncs(id) ON DELETE RESTRICT,
  source TEXT NOT NULL DEFAULT 'data.gov.in',
  resource_id TEXT NOT NULL,
  dataset_title TEXT NOT NULL,
  reporting_date DATE NOT NULL,
  state_ut TEXT NOT NULL,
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
  dataset_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  raw_record JSONB NOT NULL,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_government_lab_resource_date_state UNIQUE (resource_id, reporting_date, state_ut)
);

CREATE INDEX IF NOT EXISTS idx_government_lab_statistics_state
  ON public.government_lab_statistics (state_ut);
CREATE INDEX IF NOT EXISTS idx_government_lab_statistics_sync
  ON public.government_lab_statistics (sync_id);
CREATE INDEX IF NOT EXISTS idx_government_lab_statistics_total
  ON public.government_lab_statistics (reporting_date, lab_total_count DESC);

ALTER TABLE public.government_lab_syncs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.government_lab_statistics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff read government lab syncs" ON public.government_lab_syncs;
CREATE POLICY "Staff read government lab syncs" ON public.government_lab_syncs
  FOR SELECT TO authenticated USING (private.is_staff());
DROP POLICY IF EXISTS "Admins manage government lab syncs" ON public.government_lab_syncs;
CREATE POLICY "Admins manage government lab syncs" ON public.government_lab_syncs
  FOR ALL TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS "Staff read government lab statistics" ON public.government_lab_statistics;
CREATE POLICY "Staff read government lab statistics" ON public.government_lab_statistics
  FOR SELECT TO authenticated USING (private.is_staff());
DROP POLICY IF EXISTS "Admins manage government lab statistics" ON public.government_lab_statistics;
CREATE POLICY "Admins manage government lab statistics" ON public.government_lab_statistics
  FOR ALL TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());

REVOKE ALL PRIVILEGES ON TABLE public.government_lab_syncs, public.government_lab_statistics FROM anon;
