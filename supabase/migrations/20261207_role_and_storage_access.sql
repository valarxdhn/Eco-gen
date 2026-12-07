-- Role-aware least-privilege access for direct PostgREST/Storage operations.
-- Application mutations continue through server routes that independently authorize callers.
CREATE OR REPLACE FUNCTION private.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role IN ('staff', 'moderator', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION private.is_staff() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

DO $$
DECLARE
  tbl text;
  policy record;
  data_tables text[] := ARRAY[
    'alerts','audit_logs','community_reports','devices','gov_water_records',
    'iot_sensor_readings','lab_records','locations','osm_water_infrastructure',
    'profiles','sensor_readings','sync_logs','threshold_settings',
    'water_quality_parameters','water_quality_samples','wqmis_failed_imports',
    'wqmis_normalized_records','wqmis_raw_records','wqmis_sync_history'
  ];
BEGIN
  FOREACH tbl IN ARRAY data_tables LOOP
    FOR policy IN SELECT policyname FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', policy.policyname, tbl);
    END LOOP;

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

-- Keep uploads private, bounded, and restricted to the formats accepted by the API.
UPDATE storage.buckets
SET public = false,
    file_size_limit = CASE id
      WHEN 'lab-documents' THEN 5242880
      WHEN 'community-report-images' THEN 3145728
      ELSE file_size_limit
    END,
    allowed_mime_types = CASE id
      WHEN 'lab-documents' THEN ARRAY['application/pdf','image/jpeg','image/png']::text[]
      WHEN 'community-report-images' THEN ARRAY['image/jpeg','image/png','image/webp']::text[]
      ELSE allowed_mime_types
    END
WHERE id IN ('lab-documents','community-report-images');

DROP POLICY IF EXISTS "Staff manage lab documents" ON storage.objects;
DROP POLICY IF EXISTS "Staff manage report images" ON storage.objects;
CREATE POLICY "Staff read lab documents" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'lab-documents' AND private.is_staff());
CREATE POLICY "Admins manage lab documents" ON storage.objects
  FOR ALL TO authenticated USING (bucket_id = 'lab-documents' AND private.is_admin())
  WITH CHECK (bucket_id = 'lab-documents' AND private.is_admin());
CREATE POLICY "Staff read report images" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'community-report-images' AND private.is_staff());
CREATE POLICY "Admins manage report images" ON storage.objects
  FOR ALL TO authenticated USING (bucket_id = 'community-report-images' AND private.is_admin())
  WITH CHECK (bucket_id = 'community-report-images' AND private.is_admin());
