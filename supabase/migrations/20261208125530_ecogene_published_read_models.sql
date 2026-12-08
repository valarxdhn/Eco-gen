-- An unprivileged view owner keeps PostgreSQL row policies in force.
create role ecogene_public_reader nologin noinherit nobypassrls;
grant ecogene_public_reader to postgres;
grant usage, create on schema public to ecogene_public_reader;
alter table public.devices add column if not exists publicly_listed boolean not null default false;

grant select (id,source_agency,resource_id,station_name,district,state,sample_date,turbidity_ntu,tds_ppm,imported_at,source_portal,format_type,village,sample_id) on public.gov_water_records to ecogene_public_reader;
create policy ecogene_published_read on public.gov_water_records for select to ecogene_public_reader using (true);
create view public.published_gov_water_records with (security_barrier=true) as
  select id,source_agency,resource_id,station_name,district,state,sample_date,turbidity_ntu,tds_ppm,imported_at,source_portal,format_type,village,sample_id from public.gov_water_records;
alter view public.published_gov_water_records owner to ecogene_public_reader;
revoke all on public.published_gov_water_records from public,anon,authenticated,service_role;
grant select on public.published_gov_water_records to anon,authenticated;

grant select (id,source,source_record_id,state,district,block,gram_panchayat,village,sample_id,laboratory_name,testing_date,report_type,village_code,water_source_type,ph,tds,turbidity,fluoride,nitrate,arsenic,iron,chloride,residual_chlorine,bacteriological_result,contamination_status,parameter_name,unit,measured_value) on public.wqmis_normalized_records to ecogene_public_reader;
create policy ecogene_published_read on public.wqmis_normalized_records for select to ecogene_public_reader using (true);
create view public.published_wqmis_normalized_records with (security_barrier=true) as
  select id,source,source_record_id,state,district,block,gram_panchayat,village,sample_id,laboratory_name,testing_date,report_type,village_code,water_source_type,ph,tds,turbidity,fluoride,nitrate,arsenic,iron,chloride,residual_chlorine,bacteriological_result,contamination_status,parameter_name,unit,measured_value from public.wqmis_normalized_records;
alter view public.published_wqmis_normalized_records owner to ecogene_public_reader;
revoke all on public.published_wqmis_normalized_records from public,anon,authenticated,service_role;
grant select on public.published_wqmis_normalized_records to anon,authenticated;

grant select (id,title,description,area,concern_date,category,status,created_at,publicly_approved) on public.community_reports to ecogene_public_reader;
create policy ecogene_published_read on public.community_reports for select to ecogene_public_reader using (publicly_approved AND status = 'resolved');
create view public.published_community_reports with (security_barrier=true) as
  select id,title,description,area,concern_date,category,status,created_at from public.community_reports;
alter view public.published_community_reports owner to ecogene_public_reader;
revoke all on public.published_community_reports from public,anon,authenticated,service_role;
grant select on public.published_community_reports to anon,authenticated;

grant select (id,parameter,result_value,unit,tested_at,lab_name,verified,verified_at) on public.lab_records to ecogene_public_reader;
create policy ecogene_published_read on public.lab_records for select to ecogene_public_reader using (verified);
create view public.published_lab_records with (security_barrier=true) as
  select id,parameter,result_value,unit,tested_at,lab_name,verified,verified_at from public.lab_records;
alter view public.published_lab_records owner to ecogene_public_reader;
revoke all on public.published_lab_records from public,anon,authenticated,service_role;
grant select on public.published_lab_records to anon,authenticated;

grant select (id,device_id,alert_type,parameter,severity,status,explanation,reading_value,recorded_at,publicly_approved) on public.alerts to ecogene_public_reader;
create policy ecogene_published_read on public.alerts for select to ecogene_public_reader using (publicly_approved);
create view public.published_alerts with (security_barrier=true) as
  select id,device_id,alert_type,parameter,severity,status,explanation,reading_value,recorded_at from public.alerts;
alter view public.published_alerts owner to ecogene_public_reader;
revoke all on public.published_alerts from public,anon,authenticated,service_role;
grant select on public.published_alerts to anon,authenticated;

grant select (device_id,name,location,status,last_seen_at,created_at,heartbeat_timeout_sec,publicly_listed) on public.devices to ecogene_public_reader;
create policy ecogene_published_read on public.devices for select to ecogene_public_reader using (publicly_listed);
create view public.published_devices with (security_barrier=true) as
  select device_id,name,location,status,last_seen_at,created_at,heartbeat_timeout_sec from public.devices;
alter view public.published_devices owner to ecogene_public_reader;
revoke all on public.published_devices from public,anon,authenticated,service_role;
grant select on public.published_devices to anon,authenticated;

grant select (id,device_id,turbidity_ntu,tds_ppm,recorded_at) on public.sensor_readings to ecogene_public_reader;
create policy ecogene_published_read on public.sensor_readings for select to ecogene_public_reader using (exists (select 1 from public.devices d where d.device_id = sensor_readings.device_id and d.publicly_listed));
create view public.published_sensor_readings with (security_barrier=true) as
  select id,device_id,turbidity_ntu,tds_ppm,recorded_at from public.sensor_readings;
alter view public.published_sensor_readings owner to ecogene_public_reader;
revoke all on public.published_sensor_readings from public,anon,authenticated,service_role;
grant select on public.published_sensor_readings to anon,authenticated;

grant select (id,turbidity_warning_ntu,turbidity_critical_ntu,turbidity_spike_delta_ntu,tds_warning_ppm,tds_critical_ppm,tds_spike_delta_ppm,alert_cooldown_sec,default_heartbeat_timeout_sec) on public.threshold_settings to ecogene_public_reader;
create policy ecogene_published_read on public.threshold_settings for select to ecogene_public_reader using (true);
create view public.published_threshold_settings with (security_barrier=true) as
  select id,turbidity_warning_ntu,turbidity_critical_ntu,turbidity_spike_delta_ntu,tds_warning_ppm,tds_critical_ppm,tds_spike_delta_ppm,alert_cooldown_sec,default_heartbeat_timeout_sec from public.threshold_settings;
alter view public.published_threshold_settings owner to ecogene_public_reader;
revoke all on public.published_threshold_settings from public,anon,authenticated,service_role;
grant select on public.published_threshold_settings to anon,authenticated;

grant select (id,osm_id,osm_type,name,infrastructure_type,latitude,longitude,village,gram_panchayat,block,district,state,source,retrieved_at) on public.osm_water_infrastructure to ecogene_public_reader;
create policy ecogene_published_read on public.osm_water_infrastructure for select to ecogene_public_reader using (true);
create view public.published_osm_water_infrastructure with (security_barrier=true) as
  select id,osm_id,osm_type,name,infrastructure_type,latitude,longitude,village,gram_panchayat,block,district,state,source,retrieved_at from public.osm_water_infrastructure;
alter view public.published_osm_water_infrastructure owner to ecogene_public_reader;
revoke all on public.published_osm_water_infrastructure from public,anon,authenticated,service_role;
grant select on public.published_osm_water_infrastructure to anon,authenticated;

grant select (id,state_ut,reporting_date,dataset_title,lab_total_count,accredited_total_count,source,resource_id) on public.government_lab_statistics to ecogene_public_reader;
create policy ecogene_published_read on public.government_lab_statistics for select to ecogene_public_reader using (true);
create view public.published_government_lab_statistics with (security_barrier=true) as
  select id,state_ut,reporting_date,dataset_title,lab_total_count,accredited_total_count,source,resource_id from public.government_lab_statistics;
alter view public.published_government_lab_statistics owner to ecogene_public_reader;
revoke all on public.published_government_lab_statistics from public,anon,authenticated,service_role;
grant select on public.published_government_lab_statistics to anon,authenticated;

revoke create on schema public from ecogene_public_reader;
notify pgrst, 'reload schema';
