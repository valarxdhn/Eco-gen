-- Candidate repair for an existing project where this view is confirmed absent.
-- Reconcile the migration ledger before applying. Do not replay the Karnataka
-- scope migration after this repair without first resolving its CREATE VIEW.
begin;

create view public.staff_measurements with (security_invoker = true) as
  select id, sample_date as recorded_at, sample_date, station_name, source_agency, district, state,
         null::text as device_id, turbidity_ntu, tds_ppm, 'OFFICIAL_GOV_DATA'::text as data_source
  from public.gov_water_records
  union all
  select id, sample_date, sample_date, station_name, source_agency, district, state,
         null::text, turbidity_ntu, tds_ppm, 'OFFICIAL_GOV_DATA'::text
  from public.gov_additional_samples
  union all
  select id, recorded_at, null::timestamptz, null::text, null::text, null::text, null::text,
         device_id, turbidity_ntu, tds_ppm, 'LIVE_ESP32'::text
  from public.sensor_readings;
revoke all on public.staff_measurements from public, anon, authenticated;
grant select on public.staff_measurements to service_role;
notify pgrst, 'reload schema';

commit;

-- To roll back this repair after checking for dependent objects:
-- begin;
-- drop view public.staff_measurements;
-- notify pgrst, 'reload schema';
-- commit;
