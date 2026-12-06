-- ============================================================================
-- EcoGene Watch — Read-Only Schema & RLS Verification Queries
-- Run after applying 20261206_ecogene_complete_reconciliation.sql
-- ============================================================================

-- 1. Verify all 20 required tables exist in public schema
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'profiles',
    'locations',
    'devices',
    'sensor_readings',
    'iot_sensor_readings',
    'gov_water_records',
    'alerts',
    'community_reports',
    'lab_records',
    'threshold_settings',
    'audit_logs',
    'wqmis_raw_records',
    'wqmis_normalized_records',
    'wqmis_sync_history',
    'wqmis_failed_imports',
    'sync_logs',
    'water_quality_samples',
    'water_quality_parameters',
    'osm_water_infrastructure',
    'water_infrastructure'
  )
ORDER BY table_name;

-- 2. Verify reconciled columns on public.wqmis_normalized_records
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'wqmis_normalized_records'
ORDER BY ordinal_position;

-- 3. Verify reconciled columns on public.gov_water_records
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'gov_water_records'
ORDER BY ordinal_position;

-- 4. Verify unique constraints and foreign keys
SELECT
  conrelid::regclass AS table_name,
  conname AS constraint_name,
  contype AS constraint_type
FROM pg_constraint
WHERE connamespace = 'public'::regnamespace
  AND contype IN ('u', 'f', 'p')
ORDER BY table_name::text, constraint_name;

-- 5. Verify indexes on public tables
SELECT tablename, indexname
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- 6. Verify RLS enabled on all public tables & active policies
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY c.relname;

SELECT tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
