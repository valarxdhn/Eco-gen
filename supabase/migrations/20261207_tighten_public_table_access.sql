-- Public application reads go through server API routes with validated, shaped responses.
-- Stop exposing unrestricted table rows and anonymous raw report inserts via PostgREST.
DROP POLICY IF EXISTS "Public read alerts" ON public.alerts;
DROP POLICY IF EXISTS "Public read reports" ON public.community_reports;
DROP POLICY IF EXISTS "Public submit reports" ON public.community_reports;
DROP POLICY IF EXISTS "Public read gov records" ON public.gov_water_records;
DROP POLICY IF EXISTS "Public read lab records" ON public.lab_records;
DROP POLICY IF EXISTS "Public read osm infrastructure" ON public.osm_water_infrastructure;
DROP POLICY IF EXISTS "Public read sensor readings" ON public.sensor_readings;
DROP POLICY IF EXISTS "Public read settings" ON public.threshold_settings;
DROP POLICY IF EXISTS "Public read wqmis normalized" ON public.wqmis_normalized_records;

CREATE POLICY "Staff read alerts" ON public.alerts
  FOR SELECT TO authenticated USING (private.is_staff());
CREATE POLICY "Staff read reports" ON public.community_reports
  FOR SELECT TO authenticated USING (private.is_staff());
CREATE POLICY "Staff manage government records" ON public.gov_water_records
  FOR ALL TO authenticated USING (private.is_staff()) WITH CHECK (private.is_staff());
CREATE POLICY "Staff read lab records" ON public.lab_records
  FOR SELECT TO authenticated USING (private.is_staff());
CREATE POLICY "Staff read osm infrastructure" ON public.osm_water_infrastructure
  FOR SELECT TO authenticated USING (private.is_staff());
CREATE POLICY "Staff read sensor readings" ON public.sensor_readings
  FOR SELECT TO authenticated USING (private.is_staff());
CREATE POLICY "Staff read settings" ON public.threshold_settings
  FOR SELECT TO authenticated USING (private.is_staff());
