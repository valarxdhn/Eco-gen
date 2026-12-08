create view public.published_measurements with (security_invoker=true) as
  select id, sample_date as recorded_at,sample_date,station_name,source_agency,district,state, null::text as device_id,turbidity_ntu,tds_ppm,'OFFICIAL_GOV_DATA'::text as data_source
  from public.published_gov_water_records
  union all
  select id,recorded_at,null::timestamptz,null::text,null::text,null::text,null::text,device_id,turbidity_ntu,tds_ppm,'LIVE_ESP32'::text
  from public.published_sensor_readings;
revoke all on public.published_measurements from public, anon, authenticated, service_role;
grant select on public.published_measurements to anon, authenticated;
notify pgrst, 'reload schema';
