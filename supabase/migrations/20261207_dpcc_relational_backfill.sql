-- Preserve each official government row and create an idempotent relational mirror.
-- Unknown district/coordinates remain empty; the source station label is stored separately.
ALTER TABLE public.locations
  ADD COLUMN IF NOT EXISTS station_name TEXT NOT NULL DEFAULT '';

WITH source_rows AS (
  SELECT DISTINCT source_agency, station_name, COALESCE(state, '') AS state,
    COALESCE(district, '') AS district
  FROM public.gov_water_records
  WHERE NULLIF(BTRIM(source_agency), '') IS NOT NULL
    AND NULLIF(BTRIM(station_name), '') IS NOT NULL
), location_rows AS (
  SELECT gen_random_uuid() AS id, state, district, ''::text AS block,
    ''::text AS gram_panchayat, ''::text AS village, station_name,
    source_agency AS source,
    'gov-water-station:' || SUBSTRING(ENCODE(DIGEST(source_agency || '|' || station_name, 'sha256'), 'hex'), 1, 32) AS external_id,
    NOW() AS updated_at
  FROM source_rows
)
INSERT INTO public.locations (id, state, district, block, gram_panchayat, village,
  station_name, source, external_id, updated_at)
SELECT id, state, district, block, gram_panchayat, village, station_name, source, external_id, updated_at
FROM location_rows
ON CONFLICT (source, external_id) DO NOTHING;

WITH eligible AS (
  SELECT g.*,
    'gov-water-station:' || SUBSTRING(ENCODE(DIGEST(g.source_agency || '|' || g.station_name, 'sha256'), 'hex'), 1, 32) AS station_external_id
  FROM public.gov_water_records g
  WHERE NULLIF(BTRIM(g.source_agency), '') IS NOT NULL
    AND NULLIF(BTRIM(g.station_name), '') IS NOT NULL
    AND g.sample_date IS NOT NULL
), sample_rows AS (
  SELECT gen_random_uuid() AS id, l.id AS location_id,
    g.source_agency AS source, 'gov-water-record:' || g.id::text AS source_record_id,
    COALESCE(g.sample_id, '') AS sample_id, 'government_csv'::text AS sample_source,
    g.sample_date::date AS sample_tested_date, 'unknown'::text AS contamination_status,
    ARRAY[]::text[] AS contaminated_parameters,
    JSONB_BUILD_OBJECT('gov_water_record_id', g.id, 'raw_payload', COALESCE(g.raw_payload, '{}'::jsonb),
      'raw_parameters', COALESCE(g.raw_parameters, '{}'::jsonb)) AS raw_data,
    NOW() AS updated_at
  FROM eligible g
  JOIN public.locations l
    ON l.source = g.source_agency AND l.external_id = g.station_external_id
)
INSERT INTO public.water_quality_samples (id, location_id, source, source_record_id, sample_id,
  sample_source, sample_tested_date, contamination_status, contaminated_parameters, raw_data, updated_at)
SELECT id, location_id, source, source_record_id, sample_id, sample_source, sample_tested_date,
  contamination_status, contaminated_parameters, raw_data, updated_at
FROM sample_rows
ON CONFLICT (source, source_record_id) DO NOTHING;

WITH source_values AS (
  SELECT g.id AS gov_id, g.source_agency AS source,
    'gov-water-record:' || g.id::text AS source_record_id,
    COALESCE(g.raw_payload, '{}'::jsonb) || COALESCE(g.raw_parameters, '{}'::jsonb) AS payload
  FROM public.gov_water_records g
  WHERE NULLIF(BTRIM(g.source_agency), '') IS NOT NULL
    AND NULLIF(BTRIM(g.station_name), '') IS NOT NULL
    AND g.sample_date IS NOT NULL
), values_to_map AS (
  SELECT s.source, s.source_record_id, v.parameter_name, v.unit, v.acceptable_limit,
    v.permissible_limit,
    CASE WHEN BTRIM(COALESCE(v.raw_value, '')) ~ '^[+-]?([0-9]+([.][0-9]*)?|[.][0-9]+)$'
      THEN BTRIM(v.raw_value)::double precision ELSE NULL END AS measured_value
  FROM source_values s
  CROSS JOIN LATERAL (VALUES
    ('pH', 'pH', 6.5::double precision, 8.5::double precision, s.payload->>'pH'),
    ('TDS', 'mg/L', 500::double precision, 2000::double precision,
      COALESCE(s.payload->>'TDS (mg/l)', s.payload->>'TDS', s.payload->>'tds_ppm')),
    ('Turbidity', 'NTU', 1::double precision, 5::double precision,
      COALESCE(s.payload->>'turbidity (NTU)', s.payload->>'Turbidity', s.payload->>'turbidity_ntu'))
  ) AS v(parameter_name, unit, acceptable_limit, permissible_limit, raw_value)
), parameter_rows AS (
  SELECT gen_random_uuid() AS id, sample.id AS sample_id, v.parameter_name,
    v.measured_value, v.unit, v.acceptable_limit, v.permissible_limit,
    CASE WHEN v.measured_value IS NULL THEN 'unknown'
      WHEN v.parameter_name = 'pH' AND v.measured_value BETWEEN 6.5 AND 8.5 THEN 'within_acceptable'
      WHEN v.parameter_name = 'pH' THEN 'exceeds_limit'
      WHEN v.measured_value <= v.acceptable_limit THEN 'within_acceptable'
      WHEN v.measured_value <= v.permissible_limit THEN 'within_permissible'
      ELSE 'exceeds_limit' END AS result_status
  FROM values_to_map v
  JOIN public.water_quality_samples sample
    ON sample.source = v.source AND sample.source_record_id = v.source_record_id
)
INSERT INTO public.water_quality_parameters (id, sample_id, parameter_name, measured_value, unit,
  acceptable_limit, permissible_limit, result_status)
SELECT id, sample_id, parameter_name, measured_value, unit, acceptable_limit, permissible_limit, result_status
FROM parameter_rows
ON CONFLICT (sample_id, parameter_name) DO NOTHING;
