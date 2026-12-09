-- Candidate for reviewed deployment after reconciling hosted policy and function state.
-- Fails on existing objects rather than replacing them. Do not apply alongside
-- the original Karnataka scope migration without resolving the overlap.
begin;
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
    'ramanagara', 'ramanagar', 'bengaluru south', 'bangalore south', 'shivamogga', 'shimoga', 'tumakuru', 'tumkur',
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

commit;
