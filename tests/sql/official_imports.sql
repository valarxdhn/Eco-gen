-- Integration check using real source rows and temporary copies of the deployed tables.
-- The final rollback discards all sample writes.
begin;
set local search_path = pg_catalog;
do $test$
declare t text; signature text; ddl text;
begin
 foreach t in array array['gov_water_records','gov_additional_samples','wqmis_raw_records','wqmis_normalized_records','locations','water_quality_samples','water_quality_parameters'] loop
   execute format('create temporary table %I (like public.%I including all) on commit drop',t,t);
 end loop;
 foreach signature in array array['private.store_official_observation(public.gov_water_records)','public.store_gov_batch(jsonb,text,uuid)','public.ingest_wqmis_batch(jsonb,uuid,text)'] loop
   ddl:=pg_get_functiondef(signature::regprocedure);
   ddl:=replace(replace(ddl,'public.','pg_temp.'),'private.store_official_observation','pg_temp.store_official_observation');
   execute ddl;
 end loop;
end;
$test$;
do $test$
declare dpcc jsonb; wq jsonb; batch uuid:=gen_random_uuid(); n integer;
begin
 select jsonb_agg(to_jsonb(g)) into dpcc from public.gov_water_records g where source_agency='Delhi Pollution Control Committee Water Laboratory';
 if dpcc is null then raise exception 'Requires official DPCC reference records'; end if;
 n:=pg_temp.store_gov_batch(dpcc,'integration-check',batch);
 if n<>jsonb_array_length(dpcc) or pg_temp.store_gov_batch(dpcc,'integration-check',batch)<>0 then raise exception 'Government import replay failed'; end if;
 select jsonb_build_array(jsonb_build_object('record',to_jsonb(w),'locationKey',coalesce(nullif(w.village_code,''),w.source_record_id),
   'parameters',jsonb_build_array(jsonb_build_object('name','pH','unit','pH','value',w.ph,'status','unknown')))) into wq
 from public.wqmis_normalized_records w where w.ph is not null limit 1;
 if wq is null then raise exception 'Requires an official WQMIS pH record'; end if;
 if pg_temp.ingest_wqmis_batch(wq,batch,'integration-check')<>1 then raise exception 'WQMIS import failed'; end if;
 if pg_temp.ingest_wqmis_batch(wq,batch,'integration-check')<>0 then raise exception 'WQMIS replay failed'; end if;
 if (select count(*) from pg_temp.water_quality_parameters)<>1 or (select count(*) from pg_temp.water_quality_samples)<>1 or (select count(*) from pg_temp.locations)<>1 then raise exception 'Relational sample mismatch'; end if;
end;
$test$;
rollback;
