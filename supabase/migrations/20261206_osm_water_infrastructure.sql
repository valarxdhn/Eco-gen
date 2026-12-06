-- ============================================================================
-- EcoGene Watch — OpenStreetMap Water Infrastructure Migration
-- File: supabase/migrations/20261206_osm_water_infrastructure.sql
-- Safe, non-destructive migration for public.osm_water_infrastructure.
-- Does NOT mix OSM infrastructure with water quality lab or IoT tables.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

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
CREATE POLICY "Public read osm infrastructure"
  ON public.osm_water_infrastructure FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Staff manage osm infrastructure" ON public.osm_water_infrastructure;
CREATE POLICY "Staff manage osm infrastructure"
  ON public.osm_water_infrastructure FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('moderator', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('moderator', 'admin')
    )
  );

NOTIFY pgrst, 'reload schema';
