-- Add least-privilege authenticated staff policies for tables with no current policy.
-- Existing policies and data are preserved; this migration never drops records or disables RLS.

DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['locations','water_quality_samples','water_quality_parameters','iot_sensor_readings'] LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (private.is_staff()) WITH CHECK (private.is_staff())', 'Staff manage ' || tbl, tbl);
  END LOOP;
END $$;

-- Import payloads and failures contain raw source data; staff can inspect and operate these.
CREATE POLICY "Staff read wqmis raw records" ON public.wqmis_raw_records
  FOR SELECT TO authenticated USING (private.is_staff());
CREATE POLICY "Staff insert wqmis raw records" ON public.wqmis_raw_records
  FOR INSERT TO authenticated WITH CHECK (private.is_staff());
CREATE POLICY "Staff read failed imports" ON public.wqmis_failed_imports
  FOR SELECT TO authenticated USING (private.is_staff());
CREATE POLICY "Staff manage failed imports" ON public.wqmis_failed_imports
  FOR ALL TO authenticated USING (private.is_staff()) WITH CHECK (private.is_staff());

-- Raw imports, failed rows, and sync history can contain operational details.
-- Keep them available to authenticated staff only.
CREATE POLICY "Staff manage wqmis sync history" ON public.wqmis_sync_history
  FOR ALL TO authenticated USING (private.is_staff()) WITH CHECK (private.is_staff());
CREATE POLICY "Staff manage sync logs" ON public.sync_logs
  FOR ALL TO authenticated USING (private.is_staff()) WITH CHECK (private.is_staff());

-- Normalized rows are already public-readable under the existing SELECT policy.
CREATE POLICY "Staff manage wqmis normalized records" ON public.wqmis_normalized_records
  FOR ALL TO authenticated USING (private.is_staff()) WITH CHECK (private.is_staff());
