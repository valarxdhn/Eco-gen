create function public.store_gov_batch(entries jsonb, actor text, batch_id uuid)
returns integer language plpgsql security invoker set search_path='' as $$
declare entry jsonb; r public.gov_water_records%rowtype; inserted integer:=0; n integer;
begin
 if jsonb_typeof(entries)<>'array' or jsonb_array_length(entries)>500 then raise exception 'Invalid batch'; end if;
 for entry in select value from jsonb_array_elements(entries) loop
  r:=jsonb_populate_record(null::public.gov_water_records,entry);
  insert into public.gov_water_records(source_agency,resource_id,station_name,district,state,sample_date,turbidity_ntu,tds_ppm,raw_payload,imported_by,source_portal,format_type,sync_batch_id,is_contaminated)
  values(r.source_agency,r.resource_id,r.station_name,r.district,r.state,r.sample_date,r.turbidity_ntu,r.tds_ppm,r.raw_payload,actor,case when coalesce(r.resource_id,'')<>'' then 'data.gov.in' else 'official_upload' end,case when coalesce(r.resource_id,'')<>'' then 'JSON' else 'official_export' end,batch_id::text,null)
  on conflict (source_agency,station_name,sample_date) do nothing;
  get diagnostics n=row_count;
  if n=0 and not exists(select 1 from public.gov_water_records g where g.source_agency=r.source_agency and g.station_name=r.station_name and g.sample_date=r.sample_date and g.raw_payload=r.raw_payload and g.resource_id is not distinct from r.resource_id) then
   raise exception 'Distinct government samples share a legacy identity. Batch requires source review.';
  end if;
  inserted:=inserted+n;
 end loop;
 return inserted;
end;
$$;
revoke all on function public.store_gov_batch(jsonb,text,uuid) from public,anon,authenticated;
grant execute on function public.store_gov_batch(jsonb,text,uuid) to service_role;
notify pgrst,'reload schema';
