-- Preserve the original conflict target for other deployed writers. Additional
-- identified samples at the same station and time share the same public feed.
create table public.gov_additional_samples (like public.gov_water_records including defaults,
  primary key (id), sample_identity text not null,
  unique(source_agency,station_name,sample_date,sample_identity));
alter table public.gov_additional_samples enable row level security;
revoke all on public.gov_additional_samples from public,anon,authenticated;
grant select, insert on public.gov_additional_samples to service_role;
grant select (id,source_agency,resource_id,station_name,district,state,sample_date,turbidity_ntu,tds_ppm,imported_at,source_portal,format_type,village,sample_id) on public.gov_additional_samples to ecogene_public_reader;
create policy ecogene_published_read on public.gov_additional_samples for select to ecogene_public_reader using (true);
create or replace view public.published_gov_water_records with (security_barrier=true) as
select id,source_agency,resource_id,station_name,district,state,sample_date,turbidity_ntu,tds_ppm,imported_at,source_portal,format_type,village,sample_id from public.gov_water_records union all select id,source_agency,resource_id,station_name,district,state,sample_date,turbidity_ntu,tds_ppm,imported_at,source_portal,format_type,village,sample_id from public.gov_additional_samples;

create function private.store_official_observation(r public.gov_water_records)
returns integer language plpgsql security invoker set search_path='' as $$
declare original public.gov_water_records%rowtype; other_payload jsonb; ident text; original_ident text; n integer;
begin
 insert into public.gov_water_records(source_agency,resource_id,station_name,district,state,sample_date,turbidity_ntu,tds_ppm,raw_payload,imported_by,source_portal,format_type,block,gram_panchayat,village,lgd_code,sample_id,source_type,is_contaminated,raw_parameters,sync_batch_id)
 values(r.source_agency,r.resource_id,r.station_name,r.district,r.state,r.sample_date,r.turbidity_ntu,r.tds_ppm,r.raw_payload,r.imported_by,r.source_portal,r.format_type,r.block,r.gram_panchayat,r.village,r.lgd_code,r.sample_id,r.source_type,r.is_contaminated,r.raw_parameters,r.sync_batch_id)
 on conflict(source_agency,station_name,sample_date) do nothing;
 get diagnostics n=row_count;
 if n=1 then return 1; end if;
 select * into strict original from public.gov_water_records g where g.source_agency=r.source_agency and g.station_name=r.station_name and g.sample_date=r.sample_date;
 if original.raw_payload=r.raw_payload and original.resource_id is not distinct from r.resource_id then return 0; end if;
 ident:=jsonb_build_array(r.resource_id,r.state,r.district,coalesce(nullif(r.sample_id,''),r.raw_payload->>'sample_id',r.raw_payload->>'source_record_id'))::text;
 original_ident:=jsonb_build_array(original.resource_id,original.state,original.district,coalesce(nullif(original.sample_id,''),original.raw_payload->>'sample_id',original.raw_payload->>'source_record_id'))::text;
 if ident=original_ident then raise exception 'Changed source record needs revision review'; end if;
 insert into public.gov_additional_samples(source_agency,resource_id,station_name,district,state,sample_date,turbidity_ntu,tds_ppm,raw_payload,imported_by,source_portal,format_type,block,gram_panchayat,village,lgd_code,sample_id,source_type,is_contaminated,raw_parameters,sync_batch_id,sample_identity)
 values(r.source_agency,r.resource_id,r.station_name,r.district,r.state,r.sample_date,r.turbidity_ntu,r.tds_ppm,r.raw_payload,r.imported_by,r.source_portal,r.format_type,r.block,r.gram_panchayat,r.village,r.lgd_code,r.sample_id,r.source_type,r.is_contaminated,r.raw_parameters,r.sync_batch_id,ident) on conflict(source_agency,station_name,sample_date,sample_identity) do nothing;
 get diagnostics n=row_count;
 if n=0 then
   select g.raw_payload into strict other_payload from public.gov_additional_samples g where g.source_agency=r.source_agency and g.station_name=r.station_name and g.sample_date=r.sample_date and g.sample_identity=ident;
   if other_payload is distinct from r.raw_payload then raise exception 'Changed source record needs revision review'; end if;
 end if;
 return n;
end;
$$;
revoke all on function private.store_official_observation(public.gov_water_records) from public,anon,authenticated;
grant execute on function private.store_official_observation(public.gov_water_records) to service_role;

create or replace function public.store_gov_batch(entries jsonb, actor text, batch_id uuid)
returns integer language plpgsql security invoker set search_path='' as $$
declare entry jsonb; r public.gov_water_records%rowtype; inserted integer:=0;
begin
 if jsonb_typeof(entries)<>'array' or jsonb_array_length(entries)>500 then raise exception 'Invalid batch'; end if;
 for entry in select value from jsonb_array_elements(entries) loop
   r:=jsonb_populate_record(null::public.gov_water_records,entry);
   r.imported_by:=actor;
   r.source_portal:=coalesce(nullif(r.source_portal,''),'official_upload');
   r.format_type:=case when r.source_portal='data.gov.in' then 'JSON' else 'official_export' end;
   r.sample_id:=coalesce(r.raw_payload->>'sample_id',r.raw_payload->>'source_record_id','');
   r.sync_batch_id:=batch_id::text;
   inserted:=inserted+private.store_official_observation(r);
 end loop;
 return inserted;
end;
$$;
-- Each RPC invocation commits all representations of its batch together.
create or replace function public.ingest_wqmis_batch(entries jsonb, batch_id uuid, actor text)
returns integer language plpgsql security invoker set search_path = '' as $$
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
$$;
revoke all on function public.ingest_wqmis_batch(jsonb,uuid,text) from public,anon,authenticated;
grant execute on function public.ingest_wqmis_batch(jsonb,uuid,text) to service_role;
notify pgrst, 'reload schema';
