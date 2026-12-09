-- Rollback for karnataka_public_scope_repair.sql only.
-- Removing these restrictions can expose out-of-scope records through public
-- views. Review dependencies and access before running in an approved environment.
begin;
drop policy karnataka_public_scope on public.gov_water_records;
drop policy karnataka_public_scope on public.gov_additional_samples;
drop policy karnataka_public_scope on public.wqmis_normalized_records;
drop policy karnataka_public_scope on public.osm_water_infrastructure;
drop policy karnataka_public_scope on public.locations;
drop policy karnataka_public_scope on public.government_lab_statistics;
drop policy karnataka_public_scope on public.wqmis_sync_history;
drop policy karnataka_public_scope on public.wqmis_district_snapshots;
drop policy verified_geography_required on public.community_reports;
drop policy verified_geography_required on public.lab_records;
drop policy verified_geography_required on public.devices;
drop policy verified_geography_required on public.alerts;
drop policy verified_geography_required on public.sensor_readings;
drop function public.is_karnataka_water_location(text, text);
commit;
