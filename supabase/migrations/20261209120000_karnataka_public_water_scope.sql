-- Restrict published read models while retaining all source rows and staff access.
create function public.is_karnataka_water_location(state_name text, district_name text)
returns boolean language sql immutable strict set search_path = '' as $$
  select lower(state_name) = 'karnataka' and lower(district_name) in (
    'bagalkote', 'bagalkot', 'ballari', 'bellary', 'belagavi', 'belgaum',
    'bengaluru rural', 'bangalore rural', 'bengaluru urban', 'bangalore urban',
    'bidar', 'chamarajanagara', 'chamarajanagar', 'chikkaballapura', 'chikkaballapur',
    'chikkamagaluru', 'chikmagalur', 'chitradurga', 'dakshina kannada', 'davangere',
    'davanagere', 'dharwad', 'gadag', 'hassan', 'haveri', 'kalaburagi', 'gulbarga',
    'kodagu', 'kolar', 'koppal', 'mandya', 'mysuru', 'mysore', 'raichur',
    'ramanagara', 'ramanagar', 'shivamogga', 'shimoga', 'tumakuru', 'tumkur',
    'udupi', 'uttara kannada', 'vijayanagar', 'vijayanagara', 'vijayapura', 'bijapur', 'yadgir'
  );
$$;
revoke all on function public.is_karnataka_water_location(text, text) from public;
grant execute on function public.is_karnataka_water_location(text, text) to ecogene_public_reader, anon, authenticated;

create policy karnataka_public_scope on public.gov_water_records as restrictive for select to ecogene_public_reader
  using (public.is_karnataka_water_location(state, district) and source_portal in ('cpcb', 'nwic', 'data.gov.in'));
create policy karnataka_public_scope on public.gov_additional_samples as restrictive for select to ecogene_public_reader
  using (public.is_karnataka_water_location(state, district) and source_portal in ('cpcb', 'nwic', 'data.gov.in'));
create policy karnataka_public_scope on public.wqmis_normalized_records as restrictive for select to ecogene_public_reader
  using (public.is_karnataka_water_location(state, district));
create policy karnataka_public_scope on public.osm_water_infrastructure as restrictive for select to ecogene_public_reader
  using (public.is_karnataka_water_location(state, district));
create policy karnataka_public_scope on public.locations as restrictive for select to ecogene_public_reader
  using (public.is_karnataka_water_location(state, district));
create policy karnataka_public_scope on public.government_lab_statistics as restrictive for select to ecogene_public_reader
  using (lower(state_ut) = 'karnataka');
create policy karnataka_public_scope on public.wqmis_sync_history as restrictive for select to ecogene_public_reader
  using (lower(state) = 'karnataka');
create policy karnataka_public_scope on public.wqmis_district_snapshots as restrictive for select to anon, authenticated
  using (public.is_karnataka_water_location(state, district));

-- These models have no verified state and district for public disclosure.
create policy verified_geography_required on public.community_reports as restrictive for select to ecogene_public_reader using (false);
create policy verified_geography_required on public.lab_records as restrictive for select to ecogene_public_reader using (false);
create policy verified_geography_required on public.devices as restrictive for select to ecogene_public_reader using (false);
create policy verified_geography_required on public.alerts as restrictive for select to ecogene_public_reader using (false);
create policy verified_geography_required on public.sensor_readings as restrictive for select to ecogene_public_reader using (false);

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
