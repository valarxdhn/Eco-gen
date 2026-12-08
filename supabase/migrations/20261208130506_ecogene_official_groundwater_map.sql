grant usage,create on schema public to ecogene_public_reader;
grant select(id,source,state,district,village,latitude,longitude) on public.locations to ecogene_public_reader;
create policy ecogene_groundwater_locations on public.locations for select to ecogene_public_reader using (source='NWDP/CGWB');
grant select(id,location_id,agency,dataset_id,observed_at,measured_value,unit) on public.groundwater_level_observations to ecogene_public_reader;
create policy ecogene_groundwater_read on public.groundwater_level_observations for select to ecogene_public_reader using (agency='CGWB');
create view public.published_groundwater_stations with (security_barrier=true) as
select distinct on (g.location_id) g.location_id,g.agency,g.dataset_id,g.observed_at,g.measured_value,g.unit,l.state,l.district,l.village,l.latitude,l.longitude
from public.groundwater_level_observations g join public.locations l on l.id=g.location_id
where l.latitude between -90 and 90 and l.longitude between -180 and 180 order by g.location_id,g.observed_at desc,g.id;
alter view public.published_groundwater_stations owner to ecogene_public_reader;
revoke all on public.published_groundwater_stations from public,anon,authenticated,service_role;
grant select on public.published_groundwater_stations to anon,authenticated;
revoke create on schema public from ecogene_public_reader;
notify pgrst,'reload schema';
