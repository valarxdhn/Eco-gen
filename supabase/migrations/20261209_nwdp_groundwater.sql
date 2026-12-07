CREATE TABLE public.groundwater_level_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid NOT NULL REFERENCES public.locations(id) ON DELETE RESTRICT,
  dataset_id text NOT NULL,
  source_record_id text NOT NULL,
  agency text NOT NULL,
  observed_at timestamp without time zone NOT NULL,
  measured_value double precision NOT NULL CHECK (
    measured_value > '-Infinity'::double precision AND measured_value < 'Infinity'::double precision
  ),
  unit text NOT NULL CHECK (unit = 'm'),
  raw_record jsonb NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dataset_id, source_record_id)
);

CREATE INDEX groundwater_level_location_time
  ON public.groundwater_level_observations (location_id, observed_at);
CREATE INDEX groundwater_level_dataset_time
  ON public.groundwater_level_observations (dataset_id, observed_at DESC, id);
CREATE INDEX water_quality_nwdp_date
  ON public.water_quality_samples (source, sample_collection_date DESC, id)
  WHERE source = 'NWDP/CGWB';

ALTER TABLE public.groundwater_level_observations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.groundwater_level_observations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.groundwater_level_observations TO authenticated;
GRANT SELECT, INSERT ON public.groundwater_level_observations TO service_role;
CREATE POLICY staff_read_groundwater_level ON public.groundwater_level_observations
  FOR SELECT TO authenticated USING ((SELECT private.is_staff()));

CREATE FUNCTION public.import_nwdp_groundwater(
  p_kind text, p_dataset text, p_title text, p_offset integer,
  p_total integer, p_rejected integer, p_records jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  item jsonb;
  location_key uuid;
  sample_key uuid;
  inserted integer := 0;
  affected integer;
  skipped integer;
  batch_id uuid;
  started timestamptz := clock_timestamp();
BEGIN
  IF p_kind IS NULL OR p_kind NOT IN ('level', 'quality') OR p_dataset IS NULL
     OR p_records IS NULL OR jsonb_typeof(p_records) <> 'array'
     OR jsonb_array_length(p_records) > 200 OR p_rejected IS NULL OR p_rejected < 0 THEN
    RAISE EXCEPTION 'Invalid NWDP batch';
  END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(p_records) ORDER BY value->>'stationKey', value->>'recordKey' LOOP
    INSERT INTO public.locations (source, external_id, station_name, state, district, block, village, latitude, longitude)
    VALUES ('NWDP/CGWB', item->>'stationKey', item->>'station', item->>'state', item->>'district',
      item->>'block', item->>'village', (item->>'latitude')::double precision, (item->>'longitude')::double precision)
    ON CONFLICT (source, external_id) DO NOTHING
    RETURNING id INTO location_key;

    IF location_key IS NULL THEN
      SELECT id INTO STRICT location_key FROM public.locations
      WHERE source = 'NWDP/CGWB' AND external_id = item->>'stationKey';
    END IF;

    IF p_kind = 'level' THEN
      INSERT INTO public.groundwater_level_observations
        (location_id, dataset_id, source_record_id, agency, observed_at, measured_value, unit, raw_record)
      VALUES (location_key, p_dataset, item->>'recordKey', item->>'agency',
        (item->>'observedAt')::timestamp, (item->>'level')::double precision, 'm', item->'raw')
      ON CONFLICT (dataset_id, source_record_id) DO NOTHING;
      GET DIAGNOSTICS affected = ROW_COUNT;
    ELSE
      INSERT INTO public.water_quality_samples
        (location_id, source, source_record_id, sample_source, sample_collection_date, contamination_status, raw_data)
      VALUES (location_key, 'NWDP/CGWB', p_dataset || ':' || (item->>'recordKey'), 'government_csv',
        (item->>'observedAt')::date, 'unknown',
        jsonb_build_object('dataset_id', p_dataset, 'agency', item->>'agency', 'observed_at', item->>'observedAt', 'source_record', item->'raw'))
      ON CONFLICT (source, source_record_id) DO NOTHING
      RETURNING id INTO sample_key;
      GET DIAGNOSTICS affected = ROW_COUNT;

      IF sample_key IS NOT NULL THEN
        INSERT INTO public.water_quality_parameters (sample_id, parameter_name, measured_value, unit, result_status)
        SELECT sample_key, p.name, p.value, p.unit, 'unknown'
        FROM jsonb_to_recordset(item->'parameters') AS p(name text, value double precision, unit text);
      END IF;
    END IF;
    inserted := inserted + affected;
  END LOOP;

  skipped := jsonb_array_length(p_records) - inserted;
  INSERT INTO public.sync_logs (
    source_portal, report_type, state, status, records_imported, duplicates_skipped, failed_rows,
    source_name, dataset_name, records_fetched, records_inserted, records_skipped, started_at, completed_at, metadata
  )
  VALUES ('NWDP', 'groundwater_' || p_kind, 'Karnataka', CASE WHEN p_rejected = 0 THEN 'success'
    WHEN jsonb_array_length(p_records) = 0 THEN 'failed' ELSE 'partial' END,
    inserted, skipped, p_rejected, 'CGWB', p_title, jsonb_array_length(p_records) + p_rejected,
    inserted, skipped, started, clock_timestamp(), jsonb_build_object('dataset_id', p_dataset, 'offset', p_offset, 'source_total', p_total))
  RETURNING id INTO batch_id;

  RETURN jsonb_build_object('inserted', inserted, 'duplicates', skipped, 'rejected', p_rejected, 'batchId', batch_id);
END;
$$;

REVOKE ALL ON FUNCTION public.import_nwdp_groundwater(text, text, text, integer, integer, integer, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.import_nwdp_groundwater(text, text, text, integer, integer, integer, jsonb)
  TO service_role;
