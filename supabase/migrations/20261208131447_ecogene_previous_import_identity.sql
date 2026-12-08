create index ecogene_wqmis_original_lookup on public.wqmis_normalized_records(source,report_type,md5(raw_data::text));
CREATE OR REPLACE FUNCTION public.ingest_wqmis_batch(entries jsonb, batch_id uuid, actor text)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  item jsonb;
  rec public.wqmis_normalized_records%rowtype;
  loc uuid;
  sample uuid;
  inserted integer := 0;
  affected integer;
  station text;
  parameter jsonb;
begin
  if jsonb_typeof(entries) <> 'array' or jsonb_array_length(entries) > 500 then
    raise exception 'Expected a batch of at most 500 records';
  end if;
  for item in select value from jsonb_array_elements(entries) loop
    rec := jsonb_populate_record(null::public.wqmis_normalized_records, item->'record');
    if rec.source <> 'JJM_WQMIS' or nullif(rec.source_record_id,'') is null then
      raise exception 'Missing official source identity';
    end if;
    -- Preserve identity on replay of records written before scoped identifiers.
    if exists (select 1 from public.wqmis_normalized_records x where x.source=rec.source and x.report_type=rec.report_type and md5(x.raw_data::text)=md5(rec.raw_data::text) and x.raw_data=rec.raw_data and x.state is not distinct from rec.state and x.district is not distinct from rec.district) then continue; end if;
    insert into public.wqmis_raw_records(source,report_type,source_record_id,raw_data)
    values(rec.source,rec.report_type,rec.source_record_id,rec.raw_data) on conflict do nothing;
    insert into public.wqmis_normalized_records(source,report_type,source_record_id,state,district,block,gram_panchayat,village,village_code,sample_id,laboratory_name,testing_date,water_source_type,ph,tds,turbidity,fluoride,nitrate,arsenic,iron,chloride,residual_chlorine,bacteriological_result,contamination_status,acceptable_limit,permissible_limit,raw_data)
    values(rec.source,rec.report_type,rec.source_record_id,rec.state,rec.district,rec.block,rec.gram_panchayat,rec.village,rec.village_code,rec.sample_id,rec.laboratory_name,rec.testing_date,rec.water_source_type,rec.ph,rec.tds,rec.turbidity,rec.fluoride,rec.nitrate,rec.arsenic,rec.iron,rec.chloride,rec.residual_chlorine,rec.bacteriological_result,rec.contamination_status,rec.acceptable_limit,rec.permissible_limit,rec.raw_data)
    on conflict do nothing;
    get diagnostics affected = row_count;
    if affected = 0 then
      if not exists (select 1 from public.wqmis_normalized_records existing where existing.source=rec.source and existing.source_record_id=rec.source_record_id and existing.raw_data=rec.raw_data) then
        raise exception 'Source identity has different content; review the revision before importing';
      end if;
      continue;
    end if;
    inserted := inserted + 1;
    insert into public.locations(state,district,block,gram_panchayat,village,source,external_id)
    values(rec.state,rec.district,rec.block,rec.gram_panchayat,rec.village,rec.source,item->>'locationKey') on conflict(source,external_id) do nothing;
    select id into strict loc from public.locations where source=rec.source and external_id=item->>'locationKey';
    insert into public.water_quality_samples(location_id,source,source_record_id,sample_id,sample_source,laboratory_name,sample_tested_date,contamination_status,raw_data)
    values(loc,rec.source,rec.source_record_id,rec.sample_id,case rec.report_type when 'WQ5' then 'ftk' when 'WQ6' then 'contaminant_summary' when 'WQ4' then 'laboratory' else 'government_csv' end,rec.laboratory_name,rec.testing_date,rec.contamination_status,rec.raw_data)
    returning id into sample;
    for parameter in select value from jsonb_array_elements(item->'parameters') loop
      insert into public.water_quality_parameters(sample_id,parameter_name,measured_value,unit,acceptable_limit,permissible_limit,result_status)
      values(sample,parameter->>'name',(parameter->>'value')::numeric,parameter->>'unit',(parameter->>'acceptable')::numeric,(parameter->>'permissible')::numeric,parameter->>'status');
    end loop;
    if rec.testing_date is not null and (rec.turbidity is not null or rec.tds is not null) then
      station := coalesce(nullif(concat_ws(', ',nullif(rec.village,''),nullif(rec.block,''),nullif(rec.district,'')),''),rec.state);
      perform private.store_official_observation(jsonb_populate_record(null::public.gov_water_records,jsonb_build_object(
        'source_agency',rec.source,'resource_id',rec.report_type,'station_name',station,'district',rec.district,'state',rec.state,
        'sample_date',rec.testing_date::timestamp at time zone 'UTC','turbidity_ntu',rec.turbidity,'tds_ppm',rec.tds,'raw_payload',rec.raw_data,
        'imported_by',actor,'source_portal','jjm_wqmis','format_type',rec.report_type,'block',rec.block,'gram_panchayat',rec.gram_panchayat,
        'village',rec.village,'lgd_code',rec.village_code,'sample_id',rec.sample_id,'source_type',rec.water_source_type,
        'is_contaminated',case when rec.contamination_status='contaminated' then true else null end,'raw_parameters',item->'parameters','sync_batch_id',batch_id::text)));
    end if;
  end loop;
  return inserted;
end;
$function$
;
notify pgrst,'reload schema';
