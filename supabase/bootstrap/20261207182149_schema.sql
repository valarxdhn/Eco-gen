-- Schema baseline for an empty, provisioned Supabase project. Run via bootstrap.psql.
do $$ begin
 if exists(select 1 from pg_class where relnamespace='public'::regnamespace and relkind in ('r','p')) then
   raise exception 'Baseline requires an empty public schema';
 end if;
end $$;
create schema if not exists private;
revoke all on schema private from public,anon;
grant usage on schema private to authenticated,service_role;

create table public.alerts (
  id uuid default gen_random_uuid() not null,
  device_id text not null,
  alert_type text not null,
  parameter text not null,
  severity text not null,
  status text default 'active'::text not null,
  explanation text not null,
  reading_value text,
  recorded_at timestamp with time zone default now() not null,
  acknowledged_by text,
  acknowledged_at timestamp with time zone,
  resolved_at timestamp with time zone,
  publicly_approved boolean default false not null
);
alter table public.alerts enable row level security;
revoke all on table public.alerts from public,anon,authenticated,service_role;

create table public.audit_logs (
  id uuid default gen_random_uuid() not null,
  actor text not null,
  actor_role text not null,
  action text not null,
  target_type text not null,
  target_id text not null,
  details jsonb default '{}'::jsonb,
  created_at timestamp with time zone default now() not null
);
alter table public.audit_logs enable row level security;
revoke all on table public.audit_logs from public,anon,authenticated,service_role;

create table public.community_reports (
  id uuid default gen_random_uuid() not null,
  title text not null,
  description text not null,
  area text not null,
  concern_date date not null,
  category text not null,
  image_path text,
  image_mime text,
  language_code text default 'en'::text not null,
  status text default 'submitted'::text not null,
  review_notes text default ''::text,
  reviewed_by text,
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  location_id uuid,
  latitude double precision,
  longitude double precision,
  updated_at timestamp with time zone default now(),
  publicly_approved boolean default false not null
);
alter table public.community_reports enable row level security;
revoke all on table public.community_reports from public,anon,authenticated,service_role;

create table public.devices (
  device_id text not null,
  name text not null,
  location text not null,
  status text default 'offline'::text not null,
  api_key_hash text not null,
  api_key_prefix text not null,
  firmware_version text default 'v1.0.0'::text not null,
  calibration_turbidity_offset double precision default 0 not null,
  calibration_tds_offset double precision default 0 not null,
  heartbeat_timeout_sec integer default 300 not null,
  last_seen_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);
alter table public.devices enable row level security;
revoke all on table public.devices from public,anon,authenticated,service_role;

create table public.gov_water_records (
  id uuid default gen_random_uuid() not null,
  source_agency text not null,
  resource_id text default ''::text,
  station_name text not null,
  district text default ''::text,
  state text default ''::text,
  sample_date timestamp with time zone not null,
  turbidity_ntu double precision,
  tds_ppm double precision,
  raw_payload jsonb default '{}'::jsonb,
  imported_by text not null,
  imported_at timestamp with time zone default now() not null,
  source_portal text default 'cpcb'::text,
  format_type text default 'CSV'::text,
  block text default ''::text,
  gram_panchayat text default ''::text,
  village text default ''::text,
  lgd_code text default ''::text,
  sample_id text default ''::text,
  source_type text default ''::text,
  is_contaminated boolean default false,
  raw_parameters jsonb default '{}'::jsonb,
  sync_batch_id text default ''::text
);
alter table public.gov_water_records enable row level security;
revoke all on table public.gov_water_records from public,anon,authenticated,service_role;

create table public.government_lab_statistics (
  id uuid default gen_random_uuid() not null,
  sync_id uuid not null,
  source text default 'data.gov.in'::text not null,
  resource_id text not null,
  dataset_title text not null,
  reporting_date date not null,
  state_ut text not null,
  source_record_number integer,
  lab_state_count integer,
  lab_district_regional_count integer,
  lab_block_subdivision_mobile_count integer,
  lab_wtp_facility_count integer,
  lab_total_count integer not null,
  accredited_state_count integer,
  accredited_district_regional_count integer,
  accredited_block_subdivision_mobile_count integer,
  accredited_wtp_facility_count integer,
  accredited_total_count integer,
  dataset_metadata jsonb default '{}'::jsonb not null,
  raw_record jsonb not null,
  imported_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.government_lab_statistics enable row level security;
revoke all on table public.government_lab_statistics from public,anon,authenticated,service_role;

create table public.government_lab_syncs (
  id uuid default gen_random_uuid() not null,
  source text default 'data.gov.in'::text not null,
  resource_id text not null,
  dataset_title text not null,
  reporting_date date not null,
  status text default 'running'::text not null,
  api_total_records integer default 0 not null,
  api_record_count integer default 0 not null,
  state_record_count integer default 0 not null,
  summary_rows_count integer default 0 not null,
  rejected_count integer default 0 not null,
  rejected_records jsonb default '[]'::jsonb not null,
  inserted_count integer default 0 not null,
  updated_count integer default 0 not null,
  duplicate_count integer default 0 not null,
  total_laboratories integer,
  total_accredited_laboratories integer,
  started_at timestamp with time zone default now() not null,
  completed_at timestamp with time zone,
  dataset_metadata jsonb default '{}'::jsonb not null,
  raw_response jsonb default '{}'::jsonb not null,
  error_message text
);
alter table public.government_lab_syncs enable row level security;
revoke all on table public.government_lab_syncs from public,anon,authenticated,service_role;

create table public.groundwater_level_observations (
  id uuid default gen_random_uuid() not null,
  location_id uuid not null,
  dataset_id text not null,
  source_record_id text not null,
  agency text not null,
  observed_at timestamp without time zone not null,
  measured_value double precision not null,
  unit text not null,
  raw_record jsonb not null,
  imported_at timestamp with time zone default now() not null
);
alter table public.groundwater_level_observations enable row level security;
revoke all on table public.groundwater_level_observations from public,anon,authenticated,service_role;

create table public.iot_sensor_readings (
  id uuid default gen_random_uuid() not null,
  device_id text not null,
  location_id uuid,
  turbidity double precision,
  tds double precision,
  temperature double precision,
  latitude double precision,
  longitude double precision,
  recorded_at timestamp with time zone not null,
  received_at timestamp with time zone default now() not null,
  raw_payload jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null
);
alter table public.iot_sensor_readings enable row level security;
revoke all on table public.iot_sensor_readings from public,anon,authenticated,service_role;

create table public.lab_records (
  id uuid default gen_random_uuid() not null,
  parameter text not null,
  result_value text not null,
  unit text not null,
  tested_at date not null,
  lab_name text not null,
  reference_info text default ''::text,
  document_path text,
  document_mime text,
  verified boolean default false not null,
  verified_by text,
  verified_at timestamp with time zone,
  created_by text not null,
  created_at timestamp with time zone default now() not null
);
alter table public.lab_records enable row level security;
revoke all on table public.lab_records from public,anon,authenticated,service_role;

create table public.locations (
  id uuid default gen_random_uuid() not null,
  state text default ''::text not null,
  district text default ''::text not null,
  block text default ''::text not null,
  gram_panchayat text default ''::text not null,
  village text default ''::text not null,
  latitude double precision,
  longitude double precision,
  source text default 'JJM_WQMIS'::text not null,
  external_id text default ''::text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  station_name text default ''::text not null
);
alter table public.locations enable row level security;
revoke all on table public.locations from public,anon,authenticated,service_role;

create table public.osm_water_infrastructure (
  id uuid default gen_random_uuid() not null,
  osm_id bigint not null,
  osm_type text not null,
  name text default ''::text,
  infrastructure_type text not null,
  latitude double precision not null,
  longitude double precision not null,
  village text default ''::text,
  gram_panchayat text default ''::text,
  block text default ''::text,
  district text default ''::text,
  state text default ''::text,
  osm_tags jsonb default '{}'::jsonb not null,
  source text default 'OpenStreetMap (Overpass API)'::text not null,
  retrieved_at timestamp with time zone default now() not null,
  last_updated_at timestamp with time zone default now() not null
);
alter table public.osm_water_infrastructure enable row level security;
revoke all on table public.osm_water_infrastructure from public,anon,authenticated,service_role;

create table public.profiles (
  id uuid not null,
  email text not null,
  role text default 'viewer'::text not null,
  created_at timestamp with time zone default now() not null
);
alter table public.profiles enable row level security;
revoke all on table public.profiles from public,anon,authenticated,service_role;

create table public.sensor_readings (
  id uuid default gen_random_uuid() not null,
  device_id text not null,
  turbidity_ntu double precision not null,
  tds_ppm double precision not null,
  raw_turbidity_ntu double precision,
  raw_tds_ppm double precision,
  recorded_at timestamp with time zone not null,
  ingested_at timestamp with time zone default now() not null
);
alter table public.sensor_readings enable row level security;
revoke all on table public.sensor_readings from public,anon,authenticated,service_role;

create table public.sync_logs (
  id uuid default gen_random_uuid() not null,
  source_portal text default 'jjm_wqmis'::text not null,
  report_type text default 'WQ4'::text not null,
  state text default ''::text,
  district text default ''::text,
  status text not null,
  records_imported integer default 0 not null,
  duplicates_skipped integer default 0 not null,
  failed_rows integer default 0 not null,
  error_message text default ''::text,
  triggered_by text default 'system'::text not null,
  synced_at timestamp with time zone default now() not null,
  source_name text default 'jjm_wqmis'::text,
  dataset_name text default 'WQ4'::text,
  records_fetched integer default 0,
  records_inserted integer default 0,
  records_updated integer default 0,
  records_skipped integer default 0,
  started_at timestamp with time zone default now(),
  completed_at timestamp with time zone,
  metadata jsonb default '{}'::jsonb
);
alter table public.sync_logs enable row level security;
revoke all on table public.sync_logs from public,anon,authenticated,service_role;

create table public.threshold_settings (
  id integer default 1 not null,
  turbidity_warning_ntu double precision default 5 not null,
  turbidity_critical_ntu double precision default 15 not null,
  turbidity_spike_delta_ntu double precision default 4 not null,
  tds_warning_ppm double precision default 500 not null,
  tds_critical_ppm double precision default 1000 not null,
  tds_spike_delta_ppm double precision default 150 not null,
  alert_cooldown_sec integer default 300 not null,
  default_heartbeat_timeout_sec integer default 300 not null,
  updated_by text,
  updated_at timestamp with time zone default now() not null
);
alter table public.threshold_settings enable row level security;
revoke all on table public.threshold_settings from public,anon,authenticated,service_role;

create table public.water_quality_parameters (
  id uuid default gen_random_uuid() not null,
  sample_id uuid not null,
  parameter_name text not null,
  measured_value double precision,
  unit text default ''::text not null,
  acceptable_limit double precision,
  permissible_limit double precision,
  result_status text default 'unknown'::text not null,
  created_at timestamp with time zone default now() not null
);
alter table public.water_quality_parameters enable row level security;
revoke all on table public.water_quality_parameters from public,anon,authenticated,service_role;

create table public.water_quality_samples (
  id uuid default gen_random_uuid() not null,
  location_id uuid,
  source text default 'JJM_WQMIS'::text not null,
  source_record_id text not null,
  sample_id text default ''::text,
  sample_source text default 'laboratory'::text not null,
  laboratory_name text default ''::text,
  sample_collection_date date,
  sample_tested_date date,
  financial_year text default ''::text,
  test_status text default 'completed'::text,
  contamination_status text default 'unknown'::text not null,
  contaminated_parameters text[] default '{}'::text[] not null,
  remarks text default ''::text,
  raw_data jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.water_quality_samples enable row level security;
revoke all on table public.water_quality_samples from public,anon,authenticated,service_role;

create table public.wqmis_failed_imports (
  id uuid default gen_random_uuid() not null,
  report_type text not null,
  raw_data jsonb not null,
  error_message text not null,
  retried boolean default false not null,
  created_at timestamp with time zone default now() not null
);
alter table public.wqmis_failed_imports enable row level security;
revoke all on table public.wqmis_failed_imports from public,anon,authenticated,service_role;

create table public.wqmis_normalized_records (
  id uuid default gen_random_uuid() not null,
  source text default 'JJM WQMIS'::text,
  source_record_id text,
  state text,
  district text,
  block text,
  gram_panchayat text,
  village text,
  sample_id text,
  sample_source text,
  laboratory_name text,
  sample_collection_date date,
  sample_tested_date date,
  financial_year text,
  test_status text,
  contamination_status text,
  parameter_name text,
  measured_value numeric,
  unit text,
  acceptable_limit numeric,
  permissible_limit numeric,
  contaminated_parameters text[],
  remarks text,
  raw_data jsonb default '{}'::jsonb,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  testing_date date,
  report_type text default 'WQ4'::text not null,
  village_code text default ''::text,
  water_source_type text default ''::text,
  ph double precision,
  tds double precision,
  turbidity double precision,
  fluoride double precision,
  nitrate double precision,
  arsenic double precision,
  iron double precision,
  chloride double precision,
  residual_chlorine double precision,
  bacteriological_result text,
  imported_at timestamp with time zone default now() not null,
  last_updated_at timestamp with time zone default now() not null
);
alter table public.wqmis_normalized_records enable row level security;
revoke all on table public.wqmis_normalized_records from public,anon,authenticated,service_role;

create table public.wqmis_raw_records (
  id uuid default gen_random_uuid() not null,
  source text default 'JJM_WQMIS'::text not null,
  report_type text not null,
  source_record_id text not null,
  raw_data jsonb default '{}'::jsonb not null,
  imported_at timestamp with time zone default now() not null
);
alter table public.wqmis_raw_records enable row level security;
revoke all on table public.wqmis_raw_records from public,anon,authenticated,service_role;

create table public.wqmis_sync_history (
  id uuid default gen_random_uuid() not null,
  report_type text not null,
  state text not null,
  district text default ''::text,
  mode text default 'manual'::text not null,
  status text not null,
  records_fetched integer default 0 not null,
  records_imported integer default 0 not null,
  duplicates_skipped integer default 0 not null,
  failed_count integer default 0 not null,
  error_message text default ''::text,
  triggered_by text not null,
  synced_at timestamp with time zone default now() not null
);
alter table public.wqmis_sync_history enable row level security;
revoke all on table public.wqmis_sync_history from public,anon,authenticated,service_role;

alter table public.alerts add constraint alerts_public_approval_water_quality CHECK (((NOT publicly_approved) OR (alert_type = ANY (ARRAY['threshold_crossing'::text, 'sudden_spike'::text, 'unusual_variation'::text]))));

alter table public.alerts add constraint alerts_parameter_check CHECK ((parameter = ANY (ARRAY['turbidity'::text, 'tds'::text, 'both'::text])));

alter table public.alerts add constraint alerts_pkey PRIMARY KEY (id);

alter table public.alerts add constraint alerts_severity_check CHECK ((severity = ANY (ARRAY['normal'::text, 'warning'::text, 'critical'::text])));

alter table public.alerts add constraint alerts_alert_type_check CHECK ((alert_type = ANY (ARRAY['threshold_crossing'::text, 'sudden_spike'::text, 'unusual_variation'::text, 'sensor_fault'::text])));

alter table public.alerts add constraint alerts_status_check CHECK ((status = ANY (ARRAY['active'::text, 'acknowledged'::text, 'resolved'::text])));

alter table public.audit_logs add constraint audit_logs_pkey PRIMARY KEY (id);

alter table public.community_reports add constraint reports_public_approval_resolved CHECK (((NOT publicly_approved) OR (status = 'resolved'::text)));

alter table public.community_reports add constraint community_reports_status_check CHECK ((status = ANY (ARRAY['submitted'::text, 'under_review'::text, 'resolved'::text])));

alter table public.community_reports add constraint community_reports_pkey PRIMARY KEY (id);

alter table public.devices add constraint devices_heartbeat_timeout_sec_check CHECK ((heartbeat_timeout_sec > 0));

alter table public.devices add constraint devices_status_check CHECK ((status = ANY (ARRAY['online'::text, 'offline'::text, 'inactive'::text])));

alter table public.devices add constraint devices_pkey PRIMARY KEY (device_id);

alter table public.gov_water_records add constraint gov_water_records_pkey PRIMARY KEY (id);

alter table public.gov_water_records add constraint uq_gov_station_date_agency UNIQUE (source_agency, station_name, sample_date);

alter table public.government_lab_statistics add constraint government_lab_statistics_lab_state_count_check CHECK (((lab_state_count IS NULL) OR (lab_state_count >= 0)));

alter table public.government_lab_statistics add constraint uq_government_lab_resource_date_state UNIQUE (resource_id, reporting_date, state_ut);

alter table public.government_lab_statistics add constraint government_lab_statistics_pkey PRIMARY KEY (id);

alter table public.government_lab_statistics add constraint government_lab_statistics_accredited_total_count_check CHECK (((accredited_total_count IS NULL) OR (accredited_total_count >= 0)));

alter table public.government_lab_statistics add constraint government_lab_statistics_accredited_wtp_facility_count_check CHECK (((accredited_wtp_facility_count IS NULL) OR (accredited_wtp_facility_count >= 0)));

alter table public.government_lab_statistics add constraint government_lab_statistics_accredited_block_subdivision_mo_check CHECK (((accredited_block_subdivision_mobile_count IS NULL) OR (accredited_block_subdivision_mobile_count >= 0)));

alter table public.government_lab_statistics add constraint government_lab_statistics_accredited_district_regional_co_check CHECK (((accredited_district_regional_count IS NULL) OR (accredited_district_regional_count >= 0)));

alter table public.government_lab_statistics add constraint government_lab_statistics_accredited_state_count_check CHECK (((accredited_state_count IS NULL) OR (accredited_state_count >= 0)));

alter table public.government_lab_statistics add constraint government_lab_statistics_lab_total_count_check CHECK ((lab_total_count >= 0));

alter table public.government_lab_statistics add constraint government_lab_statistics_lab_wtp_facility_count_check CHECK (((lab_wtp_facility_count IS NULL) OR (lab_wtp_facility_count >= 0)));

alter table public.government_lab_statistics add constraint government_lab_statistics_lab_block_subdivision_mobile_co_check CHECK (((lab_block_subdivision_mobile_count IS NULL) OR (lab_block_subdivision_mobile_count >= 0)));

alter table public.government_lab_statistics add constraint government_lab_statistics_lab_district_regional_count_check CHECK (((lab_district_regional_count IS NULL) OR (lab_district_regional_count >= 0)));

alter table public.government_lab_statistics add constraint government_lab_statistics_source_record_number_check CHECK (((source_record_number IS NULL) OR (source_record_number >= 0)));

alter table public.government_lab_syncs add constraint government_lab_syncs_inserted_count_check CHECK ((inserted_count >= 0));

alter table public.government_lab_syncs add constraint government_lab_syncs_rejected_count_check CHECK ((rejected_count >= 0));

alter table public.government_lab_syncs add constraint government_lab_syncs_api_record_count_check CHECK ((api_record_count >= 0));

alter table public.government_lab_syncs add constraint government_lab_syncs_state_record_count_check CHECK ((state_record_count >= 0));

alter table public.government_lab_syncs add constraint government_lab_syncs_api_total_records_check CHECK ((api_total_records >= 0));

alter table public.government_lab_syncs add constraint government_lab_syncs_status_check CHECK ((status = ANY (ARRAY['running'::text, 'success'::text, 'partial'::text, 'failed'::text])));

alter table public.government_lab_syncs add constraint government_lab_syncs_total_accredited_laboratories_check CHECK ((total_accredited_laboratories >= 0));

alter table public.government_lab_syncs add constraint government_lab_syncs_total_laboratories_check CHECK ((total_laboratories >= 0));

alter table public.government_lab_syncs add constraint government_lab_syncs_duplicate_count_check CHECK ((duplicate_count >= 0));

alter table public.government_lab_syncs add constraint government_lab_syncs_updated_count_check CHECK ((updated_count >= 0));

alter table public.government_lab_syncs add constraint government_lab_syncs_summary_rows_count_check CHECK ((summary_rows_count >= 0));

alter table public.government_lab_syncs add constraint government_lab_syncs_pkey PRIMARY KEY (id);

alter table public.groundwater_level_observations add constraint groundwater_level_observations_unit_check CHECK ((unit = 'm'::text));

alter table public.groundwater_level_observations add constraint groundwater_level_observations_measured_value_check CHECK (((measured_value > '-Infinity'::double precision) AND (measured_value < 'Infinity'::double precision)));

alter table public.groundwater_level_observations add constraint groundwater_level_observations_dataset_id_source_record_id_key UNIQUE (dataset_id, source_record_id);

alter table public.groundwater_level_observations add constraint groundwater_level_observations_pkey PRIMARY KEY (id);

alter table public.iot_sensor_readings add constraint iot_sensor_readings_pkey PRIMARY KEY (id);

alter table public.iot_sensor_readings add constraint uq_iot_device_recorded_at UNIQUE (device_id, recorded_at);

alter table public.lab_records add constraint lab_records_pkey PRIMARY KEY (id);

alter table public.locations add constraint locations_pkey PRIMARY KEY (id);

alter table public.locations add constraint uq_location_source_external UNIQUE (source, external_id);

alter table public.osm_water_infrastructure add constraint uq_osm_type_id UNIQUE (osm_type, osm_id);

alter table public.osm_water_infrastructure add constraint osm_water_infrastructure_pkey PRIMARY KEY (id);

alter table public.osm_water_infrastructure add constraint osm_water_infrastructure_infrastructure_type_check CHECK ((infrastructure_type = ANY (ARRAY['water_well'::text, 'drinking_water'::text, 'water_tower'::text, 'reservoir'::text, 'spring'::text, 'waterway'::text, 'water_works'::text, 'storage_tank'::text])));

alter table public.osm_water_infrastructure add constraint osm_water_infrastructure_osm_type_check CHECK ((osm_type = ANY (ARRAY['node'::text, 'way'::text, 'relation'::text])));

alter table public.profiles add constraint profiles_role_check CHECK ((role = ANY (ARRAY['viewer'::text, 'staff'::text, 'moderator'::text, 'admin'::text])));

alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);

alter table public.sensor_readings add constraint uq_device_recorded_at UNIQUE (device_id, recorded_at);

alter table public.sensor_readings add constraint sensor_readings_pkey PRIMARY KEY (id);

alter table public.sync_logs add constraint sync_logs_status_check CHECK ((status = ANY (ARRAY['success'::text, 'partial'::text, 'fallback_required'::text, 'failed'::text])));

alter table public.sync_logs add constraint sync_logs_pkey PRIMARY KEY (id);

alter table public.threshold_settings add constraint threshold_settings_pkey PRIMARY KEY (id);

alter table public.threshold_settings add constraint threshold_settings_id_check CHECK ((id = 1));

alter table public.water_quality_parameters add constraint water_quality_parameters_pkey PRIMARY KEY (id);

alter table public.water_quality_parameters add constraint uq_wq_param_sample_name UNIQUE (sample_id, parameter_name);

alter table public.water_quality_parameters add constraint water_quality_parameters_result_status_check CHECK ((result_status = ANY (ARRAY['within_acceptable'::text, 'within_permissible'::text, 'exceeds_limit'::text, 'unknown'::text])));

alter table public.water_quality_samples add constraint water_quality_samples_contamination_status_check CHECK ((contamination_status = ANY (ARRAY['safe'::text, 'contaminated'::text, 'unknown'::text])));

alter table public.water_quality_samples add constraint uq_wq_samples_source_record UNIQUE (source, source_record_id);

alter table public.water_quality_samples add constraint water_quality_samples_pkey PRIMARY KEY (id);

alter table public.water_quality_samples add constraint water_quality_samples_sample_source_check CHECK ((sample_source = ANY (ARRAY['laboratory'::text, 'ftk'::text, 'contaminant_summary'::text, 'government_csv'::text])));

alter table public.wqmis_failed_imports add constraint wqmis_failed_imports_pkey PRIMARY KEY (id);

alter table public.wqmis_normalized_records add constraint wqmis_normalized_records_report_type_check CHECK ((report_type = ANY (ARRAY['WQ1'::text, 'WQ2'::text, 'WQ3'::text, 'WQ4'::text, 'WQ5'::text, 'WQ6'::text])));

alter table public.wqmis_normalized_records add constraint wqmis_normalized_records_pkey PRIMARY KEY (id);

alter table public.wqmis_raw_records add constraint wqmis_raw_records_pkey PRIMARY KEY (id);

alter table public.wqmis_raw_records add constraint wqmis_raw_records_report_type_check CHECK ((report_type = ANY (ARRAY['WQ1'::text, 'WQ2'::text, 'WQ3'::text, 'WQ4'::text, 'WQ5'::text, 'WQ6'::text])));

alter table public.wqmis_raw_records add constraint uq_wqmis_raw_record UNIQUE (source, report_type, source_record_id);

alter table public.wqmis_sync_history add constraint wqmis_sync_history_status_check CHECK ((status = ANY (ARRAY['success'::text, 'partial'::text, 'fallback_required'::text, 'failed'::text])));

alter table public.wqmis_sync_history add constraint wqmis_sync_history_pkey PRIMARY KEY (id);

alter table public.alerts add constraint alerts_device_id_fkey FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE;

alter table public.community_reports add constraint community_reports_location_id_fkey FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE SET NULL;

alter table public.government_lab_statistics add constraint government_lab_statistics_sync_id_fkey FOREIGN KEY (sync_id) REFERENCES government_lab_syncs(id) ON DELETE RESTRICT;

alter table public.groundwater_level_observations add constraint groundwater_level_observations_location_id_fkey FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE RESTRICT;

alter table public.iot_sensor_readings add constraint iot_sensor_readings_location_id_fkey FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE SET NULL;

alter table public.iot_sensor_readings add constraint iot_sensor_readings_device_id_fkey FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE;

alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.sensor_readings add constraint sensor_readings_device_id_fkey FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE;

alter table public.water_quality_parameters add constraint water_quality_parameters_sample_id_fkey FOREIGN KEY (sample_id) REFERENCES water_quality_samples(id) ON DELETE CASCADE;

alter table public.water_quality_samples add constraint water_quality_samples_location_id_fkey FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE SET NULL;

CREATE INDEX groundwater_level_dataset_time ON public.groundwater_level_observations USING btree (dataset_id, observed_at DESC, id);

CREATE INDEX groundwater_level_location_time ON public.groundwater_level_observations USING btree (location_id, observed_at);

CREATE INDEX idx_alerts_device_time ON public.alerts USING btree (device_id, recorded_at DESC);

CREATE INDEX idx_alerts_status_time ON public.alerts USING btree (status, recorded_at DESC);

CREATE INDEX idx_audit_logs_time ON public.audit_logs USING btree (created_at DESC);

CREATE INDEX idx_community_reports_location_id ON public.community_reports USING btree (location_id);

CREATE INDEX idx_gov_records_agency ON public.gov_water_records USING btree (source_agency);

CREATE INDEX idx_gov_records_sample_date ON public.gov_water_records USING btree (sample_date DESC);

CREATE INDEX idx_gov_records_state_dist ON public.gov_water_records USING btree (state, district);

CREATE INDEX idx_gov_records_village ON public.gov_water_records USING btree (village);

CREATE INDEX idx_government_lab_statistics_state ON public.government_lab_statistics USING btree (state_ut);

CREATE INDEX idx_government_lab_statistics_sync ON public.government_lab_statistics USING btree (sync_id);

CREATE INDEX idx_government_lab_statistics_total ON public.government_lab_statistics USING btree (reporting_date, lab_total_count DESC);

CREATE INDEX idx_government_lab_syncs_resource_report_date ON public.government_lab_syncs USING btree (resource_id, reporting_date, started_at DESC);

CREATE INDEX idx_government_lab_syncs_status_completed ON public.government_lab_syncs USING btree (status, completed_at DESC);

CREATE INDEX idx_iot_readings_location ON public.iot_sensor_readings USING btree (location_id);

CREATE INDEX idx_iot_readings_recorded_at ON public.iot_sensor_readings USING btree (recorded_at DESC);

CREATE INDEX idx_lab_records_tested_at ON public.lab_records USING btree (tested_at DESC);

CREATE INDEX idx_locations_hierarchy ON public.locations USING btree (state, district, block, village);

CREATE INDEX idx_osm_infra_coords ON public.osm_water_infrastructure USING btree (latitude, longitude);

CREATE INDEX idx_osm_infra_state_dist ON public.osm_water_infrastructure USING btree (state, district);

CREATE INDEX idx_osm_infra_type ON public.osm_water_infrastructure USING btree (infrastructure_type);

CREATE INDEX idx_readings_device_time ON public.sensor_readings USING btree (device_id, recorded_at DESC);

CREATE INDEX idx_readings_recorded_at ON public.sensor_readings USING btree (recorded_at DESC);

CREATE INDEX idx_reports_status_time ON public.community_reports USING btree (status, created_at DESC);

CREATE INDEX idx_wq_params_name_status ON public.water_quality_parameters USING btree (parameter_name, result_status);

CREATE INDEX idx_wq_samples_location ON public.water_quality_samples USING btree (location_id);

CREATE INDEX idx_wq_samples_status ON public.water_quality_samples USING btree (contamination_status);

CREATE INDEX idx_wq_samples_tested_date ON public.water_quality_samples USING btree (sample_tested_date DESC);

CREATE INDEX idx_wqmis_norm_state_dist ON public.wqmis_normalized_records USING btree (state, district);

CREATE INDEX idx_wqmis_norm_status ON public.wqmis_normalized_records USING btree (contamination_status);

CREATE INDEX idx_wqmis_norm_testing_date ON public.wqmis_normalized_records USING btree (testing_date DESC);

CREATE INDEX idx_wqmis_norm_village ON public.wqmis_normalized_records USING btree (village);

CREATE INDEX idx_wqmis_normalized_district ON public.wqmis_normalized_records USING btree (district);

CREATE INDEX idx_wqmis_normalized_tested_date ON public.wqmis_normalized_records USING btree (sample_tested_date);

CREATE INDEX idx_wqmis_sync_synced_at ON public.wqmis_sync_history USING btree (synced_at DESC);

CREATE INDEX water_quality_nwdp_date ON public.water_quality_samples USING btree (source, sample_collection_date DESC, id) WHERE (source = 'NWDP/CGWB'::text);

CREATE UNIQUE INDEX idx_wqmis_normalized_source_record ON public.wqmis_normalized_records USING btree (source, source_record_id) WHERE (source_record_id IS NOT NULL);

CREATE UNIQUE INDEX uq_wqmis_norm_source_report_record ON public.wqmis_normalized_records USING btree (source, report_type, source_record_id);

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO public.profiles (id, email, role)
  VALUES (NEW.id, COALESCE(NEW.email, ''), 'viewer')
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.import_nwdp_groundwater(p_kind text, p_dataset text, p_title text, p_offset integer, p_total integer, p_rejected integer, p_records jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  item jsonb;
  location_key uuid;
  sample_key uuid;
  inserted integer := 0;
  affected integer;
  skipped integer;
  batch_id uuid;
  started timestamptz := clock_timestamp();
BEGIN
  IF p_kind IS NULL OR p_kind NOT IN ('level', 'quality') OR p_dataset IS NULL
     OR p_records IS NULL OR jsonb_typeof(p_records) <> 'array'
     OR jsonb_array_length(p_records) > 200 OR p_rejected IS NULL OR p_rejected < 0 THEN
    RAISE EXCEPTION 'Invalid NWDP batch';
  END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(p_records) ORDER BY value->>'stationKey', value->>'recordKey' LOOP
    INSERT INTO public.locations (source, external_id, station_name, state, district, block, village, latitude, longitude)
    VALUES ('NWDP/CGWB', item->>'stationKey', item->>'station', item->>'state', item->>'district',
      item->>'block', item->>'village', (item->>'latitude')::double precision, (item->>'longitude')::double precision)
    ON CONFLICT (source, external_id) DO NOTHING
    RETURNING id INTO location_key;

    IF location_key IS NULL THEN
      SELECT id INTO STRICT location_key FROM public.locations
      WHERE source = 'NWDP/CGWB' AND external_id = item->>'stationKey';
    END IF;

    IF p_kind = 'level' THEN
      INSERT INTO public.groundwater_level_observations
        (location_id, dataset_id, source_record_id, agency, observed_at, measured_value, unit, raw_record)
      VALUES (location_key, p_dataset, item->>'recordKey', item->>'agency',
        (item->>'observedAt')::timestamp, (item->>'level')::double precision, 'm', item->'raw')
      ON CONFLICT (dataset_id, source_record_id) DO NOTHING;
      GET DIAGNOSTICS affected = ROW_COUNT;
    ELSE
      INSERT INTO public.water_quality_samples
        (location_id, source, source_record_id, sample_source, sample_collection_date, contamination_status, raw_data)
      VALUES (location_key, 'NWDP/CGWB', p_dataset || ':' || (item->>'recordKey'), 'government_csv',
        (item->>'observedAt')::date, 'unknown',
        jsonb_build_object('dataset_id', p_dataset, 'agency', item->>'agency', 'observed_at', item->>'observedAt', 'source_record', item->'raw'))
      ON CONFLICT (source, source_record_id) DO NOTHING
      RETURNING id INTO sample_key;
      GET DIAGNOSTICS affected = ROW_COUNT;

      IF sample_key IS NOT NULL THEN
        INSERT INTO public.water_quality_parameters (sample_id, parameter_name, measured_value, unit, result_status)
        SELECT sample_key, p.name, p.value, p.unit, 'unknown'
        FROM jsonb_to_recordset(item->'parameters') AS p(name text, value double precision, unit text);
      END IF;
    END IF;
    inserted := inserted + affected;
  END LOOP;

  skipped := jsonb_array_length(p_records) - inserted;
  INSERT INTO public.sync_logs (
    source_portal, report_type, state, status, records_imported, duplicates_skipped, failed_rows,
    source_name, dataset_name, records_fetched, records_inserted, records_skipped, started_at, completed_at, metadata
  )
  VALUES ('NWDP', 'groundwater_' || p_kind, 'Karnataka', CASE WHEN p_rejected = 0 THEN 'success'
    WHEN jsonb_array_length(p_records) = 0 THEN 'failed' ELSE 'partial' END,
    inserted, skipped, p_rejected, 'CGWB', p_title, jsonb_array_length(p_records) + p_rejected,
    inserted, skipped, started, clock_timestamp(), jsonb_build_object('dataset_id', p_dataset, 'offset', p_offset, 'source_total', p_total))
  RETURNING id INTO batch_id;

  RETURN jsonb_build_object('inserted', inserted, 'duplicates', skipped, 'rejected', p_rejected, 'batchId', batch_id);
END;
$function$;

CREATE OR REPLACE FUNCTION private.is_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role IN ('staff','moderator','admin'));
$function$;

CREATE OR REPLACE FUNCTION private.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'admin');
$function$;

revoke all on function handle_new_auth_user() from public,anon,authenticated,service_role;
grant execute on function handle_new_auth_user() to service_role;

revoke all on function import_nwdp_groundwater(text,text,text,integer,integer,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function import_nwdp_groundwater(text,text,text,integer,integer,integer,jsonb) to service_role;

revoke all on function private.is_staff() from public,anon,authenticated,service_role;
grant execute on function private.is_staff() to authenticated,service_role;

revoke all on function private.is_admin() from public,anon,authenticated,service_role;
grant execute on function private.is_admin() to authenticated,service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.alerts to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.alerts to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.audit_logs to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.audit_logs to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.community_reports to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.community_reports to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.devices to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.devices to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.gov_water_records to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.government_lab_statistics to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.government_lab_statistics to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.government_lab_syncs to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.government_lab_syncs to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.groundwater_level_observations to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.iot_sensor_readings to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.iot_sensor_readings to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.lab_records to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.lab_records to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.locations to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.locations to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.osm_water_infrastructure to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.osm_water_infrastructure to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.profiles to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.profiles to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.sensor_readings to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.sensor_readings to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.sync_logs to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.sync_logs to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.threshold_settings to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.threshold_settings to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.water_quality_parameters to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.water_quality_parameters to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.water_quality_samples to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.water_quality_samples to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.wqmis_failed_imports to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.wqmis_failed_imports to service_role;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.wqmis_normalized_records to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.wqmis_raw_records to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.wqmis_raw_records to service_role;

grant DELETE, INSERT, SELECT, UPDATE on public.wqmis_sync_history to authenticated;

grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.wqmis_sync_history to service_role;

grant SELECT on public.gov_water_records to authenticated;

grant SELECT on public.groundwater_level_observations to authenticated;

grant SELECT on public.wqmis_normalized_records to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values
('lab-documents','lab-documents',false,5242880,array['application/pdf','image/jpeg','image/png']),
('community-report-images','community-report-images',false,3145728,array['image/jpeg','image/png','image/webp']);

create policy "Admins manage alerts" on public.alerts for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read alerts" on public.alerts for SELECT to authenticated using (private.is_staff());

create policy "Admins insert audit logs" on public.audit_logs for INSERT to authenticated with check (private.is_admin());

create policy "Staff read audit_logs" on public.audit_logs for SELECT to authenticated using (private.is_staff());

create policy "Admins manage community_reports" on public.community_reports for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read community_reports" on public.community_reports for SELECT to authenticated using (private.is_staff());

create policy "Admins manage devices" on public.devices for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read devices" on public.devices for SELECT to authenticated using (private.is_staff());

create policy "Admins manage gov_water_records" on public.gov_water_records for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read gov_water_records" on public.gov_water_records for SELECT to authenticated using (private.is_staff());

create policy "Admins manage government lab statistics" on public.government_lab_statistics for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read government lab statistics" on public.government_lab_statistics for SELECT to authenticated using (private.is_staff());

create policy "Admins manage government lab syncs" on public.government_lab_syncs for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read government lab syncs" on public.government_lab_syncs for SELECT to authenticated using (private.is_staff());

create policy staff_read_groundwater_level on public.groundwater_level_observations for SELECT to authenticated using (( SELECT private.is_staff() AS is_staff));

create policy "Admins manage iot_sensor_readings" on public.iot_sensor_readings for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read iot_sensor_readings" on public.iot_sensor_readings for SELECT to authenticated using (private.is_staff());

create policy "Admins manage lab_records" on public.lab_records for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read lab_records" on public.lab_records for SELECT to authenticated using (private.is_staff());

create policy "Admins manage locations" on public.locations for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read locations" on public.locations for SELECT to authenticated using (private.is_staff());

create policy "Admins manage osm_water_infrastructure" on public.osm_water_infrastructure for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read osm_water_infrastructure" on public.osm_water_infrastructure for SELECT to authenticated using (private.is_staff());

create policy "Admins manage profiles" on public.profiles for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Users read own profile" on public.profiles for SELECT to authenticated using ((id = ( SELECT auth.uid() AS uid)));

create policy "Admins manage sensor_readings" on public.sensor_readings for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read sensor_readings" on public.sensor_readings for SELECT to authenticated using (private.is_staff());

create policy "Admins manage sync_logs" on public.sync_logs for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read sync_logs" on public.sync_logs for SELECT to authenticated using (private.is_staff());

create policy "Admins manage threshold_settings" on public.threshold_settings for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read threshold_settings" on public.threshold_settings for SELECT to authenticated using (private.is_staff());

create policy "Admins manage water_quality_parameters" on public.water_quality_parameters for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read water_quality_parameters" on public.water_quality_parameters for SELECT to authenticated using (private.is_staff());

create policy "Admins manage water_quality_samples" on public.water_quality_samples for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read water_quality_samples" on public.water_quality_samples for SELECT to authenticated using (private.is_staff());

create policy "Admins manage wqmis_failed_imports" on public.wqmis_failed_imports for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read wqmis_failed_imports" on public.wqmis_failed_imports for SELECT to authenticated using (private.is_staff());

create policy "Admins manage wqmis_normalized_records" on public.wqmis_normalized_records for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read wqmis_normalized_records" on public.wqmis_normalized_records for SELECT to authenticated using (private.is_staff());

create policy "Admins manage wqmis_raw_records" on public.wqmis_raw_records for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read wqmis_raw_records" on public.wqmis_raw_records for SELECT to authenticated using (private.is_staff());

create policy "Admins manage wqmis_sync_history" on public.wqmis_sync_history for ALL to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Staff read wqmis_sync_history" on public.wqmis_sync_history for SELECT to authenticated using (private.is_staff());

create policy "Admins manage lab documents" on storage.objects for ALL to authenticated using (((bucket_id = 'lab-documents'::text) AND private.is_admin())) with check (((bucket_id = 'lab-documents'::text) AND private.is_admin()));

create policy "Admins manage report images" on storage.objects for ALL to authenticated using (((bucket_id = 'community-report-images'::text) AND private.is_admin())) with check (((bucket_id = 'community-report-images'::text) AND private.is_admin()));

create policy "Staff read lab documents" on storage.objects for SELECT to authenticated using (((bucket_id = 'lab-documents'::text) AND private.is_staff()));

create policy "Staff read report images" on storage.objects for SELECT to authenticated using (((bucket_id = 'community-report-images'::text) AND private.is_staff()));

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_auth_user();
