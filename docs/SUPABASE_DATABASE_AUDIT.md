# Supabase database audit

8 December 2026. Read-only PostgreSQL catalog inspection and aggregate counts from the configured project. This snapshot supersedes the earlier 19-table inventory. Counts describe stored rows, not independent source certification.

## Access model and failure investigation

All 22 public tables have RLS enabled. The anonymous role lacks SELECT, INSERT, UPDATE and DELETE table grants throughout. There are no public-schema views. The schema exposes no anonymous EXECUTE grant on the three inspected public functions. The backend’s `publicReadClient()` creates a fresh anonymous client, including for signed-in requests. An anonymous base-table read therefore fails at the grant check before any row predicate can authorize it. Adding a SELECT grant alone would still leave the staff-only row policies in place. A successful admin schema probe says nothing about public visibility.

`src/lib/dataService.js` uses this client for government and sensor readings, alerts, lab records, settings and reports. `src/lib/wqmisService.js` and `src/lib/osmService.js` use it for their public listings. `classifyDatabaseError` groups SQLSTATE 42501 with RLS violations, hiding this distinction. Confirmed present-day configuration explains these reads. Historical error timing or the precise state on older deployments cannot be established from current catalogs.

The profiles table has zero rows. `getStaffSession` in `src/lib/auth.js` reads the signed-in user’s own profile and permits admin/moderator. Review this contract alongside the deployed role constraint below and private role helpers before provisioning staff. Service-role operations bypass row policies and require independent authorization in every route. No authenticated cross-user probes or write checks were performed.

## Table privileges and row policies

Grants use S/I/U/D for SELECT/INSERT/UPDATE/DELETE. A dash means no table privilege or no applicable row policy. The service grant column lists table privileges; service role bypasses row predicates. A = authenticated admin via private.is_admin(), T = authenticated staff via private.is_staff(), Own = matching auth.uid().

| Table | Rows | RLS | Grants anon / authenticated / service | SELECT policy | INSERT | UPDATE | DELETE |
|---|---:|---|---|---|---|---|---|
| alerts | 0 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| audit_logs | 0 | true | — / S,I,U,D / S,I,U,D | T | A | — | — |
| community_reports | 0 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| devices | 0 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| gov_water_records | 11 | true | — / S / S,I,U,D | A+T | A | A | A |
| government_lab_statistics | 34 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| government_lab_syncs | 2 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| groundwater_level_observations | 120 | true | — / S / S,I,U,D | T | — | — | — |
| iot_sensor_readings | 0 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| lab_records | 0 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| locations | 30 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| osm_water_infrastructure | 0 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| profiles | 0 | true | — / S,I,U,D / S,I,U,D | A+Own | A | A | A |
| sensor_readings | 0 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| sync_logs | 6 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| threshold_settings | 1 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| water_quality_parameters | 1011 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| water_quality_samples | 134 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| wqmis_failed_imports | 0 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| wqmis_normalized_records | 9 | true | — / S / S,I,U,D | A+T | A | A | A |
| wqmis_raw_records | 9 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |
| wqmis_sync_history | 2 | true | — / S,I,U,D / S,I,U,D | A+T | A | A | A |

## Schema dictionary

The 134 relational samples group into 120 NWDP/CGWB government CSV samples across 20 locations, nine JJM laboratory samples across three locations, and five DPCC CSV samples across five locations. The 1,011 parameter rows include chemical parameters and electrical conductivity. A separate groundwater-level table has 120 observations. Matching counts alone cannot establish that a level observation and chemistry sample refer to the same event. No user trigger was listed on public tables in the catalog inspection.

Each section lists physical columns, nullable status and defaults, followed by live constraints and indexes. Foreign keys identify the parent relation. Unique indexes supply additional import identities.

### alerts

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| device_id | text | NO | — |
| alert_type | text | NO | — |
| parameter | text | NO | — |
| severity | text | NO | — |
| status | text | NO | 'active'::text |
| explanation | text | NO | — |
| reading_value | text | YES | — |
| recorded_at | timestamp with time zone | NO | now() |
| acknowledged_by | text | YES | — |
| acknowledged_at | timestamp with time zone | YES | — |
| resolved_at | timestamp with time zone | YES | — |
| publicly_approved | boolean | NO | false |

```sql
CHECK ((status = ANY (ARRAY['active'::text, 'acknowledged'::text, 'resolved'::text])))
PRIMARY KEY (id)
FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE
CHECK ((severity = ANY (ARRAY['normal'::text, 'warning'::text, 'critical'::text])))
CHECK ((alert_type = ANY (ARRAY['threshold_crossing'::text, 'sudden_spike'::text, 'unusual_variation'::text, 'sensor_fault'::text])))
CHECK ((parameter = ANY (ARRAY['turbidity'::text, 'tds'::text, 'both'::text])))
CHECK (((NOT publicly_approved) OR (alert_type = ANY (ARRAY['threshold_crossing'::text, 'sudden_spike'::text, 'unusual_variation'::text]))))
CREATE UNIQUE INDEX alerts_pkey ON public.alerts USING btree (id)
CREATE INDEX idx_alerts_status_time ON public.alerts USING btree (status, recorded_at DESC)
CREATE INDEX idx_alerts_device_time ON public.alerts USING btree (device_id, recorded_at DESC)
```

### audit_logs

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| actor | text | NO | — |
| actor_role | text | NO | — |
| action | text | NO | — |
| target_type | text | NO | — |
| target_id | text | NO | — |
| details | jsonb | YES | '{}'::jsonb |
| created_at | timestamp with time zone | NO | now() |

```sql
PRIMARY KEY (id)
CREATE UNIQUE INDEX audit_logs_pkey ON public.audit_logs USING btree (id)
CREATE INDEX idx_audit_logs_time ON public.audit_logs USING btree (created_at DESC)
```

### community_reports

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| title | text | NO | — |
| description | text | NO | — |
| area | text | NO | — |
| concern_date | date | NO | — |
| category | text | NO | — |
| image_path | text | YES | — |
| image_mime | text | YES | — |
| language_code | text | NO | 'en'::text |
| status | text | NO | 'submitted'::text |
| review_notes | text | YES | ''::text |
| reviewed_by | text | YES | — |
| reviewed_at | timestamp with time zone | YES | — |
| created_at | timestamp with time zone | NO | now() |
| location_id | uuid | YES | — |
| latitude | double precision | YES | — |
| longitude | double precision | YES | — |
| updated_at | timestamp with time zone | YES | now() |
| publicly_approved | boolean | NO | false |

```sql
CHECK ((status = ANY (ARRAY['submitted'::text, 'under_review'::text, 'resolved'::text])))
PRIMARY KEY (id)
FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE SET NULL
CHECK (((NOT publicly_approved) OR (status = 'resolved'::text)))
CREATE UNIQUE INDEX community_reports_pkey ON public.community_reports USING btree (id)
CREATE INDEX idx_reports_status_time ON public.community_reports USING btree (status, created_at DESC)
CREATE INDEX idx_community_reports_location_id ON public.community_reports USING btree (location_id)
```

### devices

| Column | Type | Nullable | Default |
|---|---|---|---|
| device_id | text | NO | — |
| name | text | NO | — |
| location | text | NO | — |
| status | text | NO | 'offline'::text |
| api_key_hash | text | NO | — |
| api_key_prefix | text | NO | — |
| firmware_version | text | NO | 'v1.0.0'::text |
| calibration_turbidity_offset | double precision | NO | 0 |
| calibration_tds_offset | double precision | NO | 0 |
| heartbeat_timeout_sec | integer | NO | 300 |
| last_seen_at | timestamp with time zone | YES | — |
| created_at | timestamp with time zone | NO | now() |

```sql
CHECK ((status = ANY (ARRAY['online'::text, 'offline'::text, 'inactive'::text])))
CHECK ((heartbeat_timeout_sec > 0))
PRIMARY KEY (device_id)
CREATE UNIQUE INDEX devices_pkey ON public.devices USING btree (device_id)
```

### gov_water_records

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| source_agency | text | NO | — |
| resource_id | text | YES | ''::text |
| station_name | text | NO | — |
| district | text | YES | ''::text |
| state | text | YES | ''::text |
| sample_date | timestamp with time zone | NO | — |
| turbidity_ntu | double precision | YES | — |
| tds_ppm | double precision | YES | — |
| raw_payload | jsonb | YES | '{}'::jsonb |
| imported_by | text | NO | — |
| imported_at | timestamp with time zone | NO | now() |
| source_portal | text | YES | 'cpcb'::text |
| format_type | text | YES | 'CSV'::text |
| block | text | YES | ''::text |
| gram_panchayat | text | YES | ''::text |
| village | text | YES | ''::text |
| lgd_code | text | YES | ''::text |
| sample_id | text | YES | ''::text |
| source_type | text | YES | ''::text |
| is_contaminated | boolean | YES | false |
| raw_parameters | jsonb | YES | '{}'::jsonb |
| sync_batch_id | text | YES | ''::text |

```sql
PRIMARY KEY (id)
UNIQUE (source_agency, station_name, sample_date)
CREATE UNIQUE INDEX gov_water_records_pkey ON public.gov_water_records USING btree (id)
CREATE UNIQUE INDEX uq_gov_station_date_agency ON public.gov_water_records USING btree (source_agency, station_name, sample_date)
CREATE INDEX idx_gov_records_sample_date ON public.gov_water_records USING btree (sample_date DESC)
CREATE INDEX idx_gov_records_agency ON public.gov_water_records USING btree (source_agency)
CREATE INDEX idx_gov_records_state_dist ON public.gov_water_records USING btree (state, district)
CREATE INDEX idx_gov_records_village ON public.gov_water_records USING btree (village)
```

### government_lab_statistics

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| sync_id | uuid | NO | — |
| source | text | NO | 'data.gov.in'::text |
| resource_id | text | NO | — |
| dataset_title | text | NO | — |
| reporting_date | date | NO | — |
| state_ut | text | NO | — |
| source_record_number | integer | YES | — |
| lab_state_count | integer | YES | — |
| lab_district_regional_count | integer | YES | — |
| lab_block_subdivision_mobile_count | integer | YES | — |
| lab_wtp_facility_count | integer | YES | — |
| lab_total_count | integer | NO | — |
| accredited_state_count | integer | YES | — |
| accredited_district_regional_count | integer | YES | — |
| accredited_block_subdivision_mobile_count | integer | YES | — |
| accredited_wtp_facility_count | integer | YES | — |
| accredited_total_count | integer | YES | — |
| dataset_metadata | jsonb | NO | '{}'::jsonb |
| raw_record | jsonb | NO | — |
| imported_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |

```sql
CHECK (((source_record_number IS NULL) OR (source_record_number >= 0)))
CHECK (((lab_state_count IS NULL) OR (lab_state_count >= 0)))
CHECK (((lab_district_regional_count IS NULL) OR (lab_district_regional_count >= 0)))
CHECK (((lab_block_subdivision_mobile_count IS NULL) OR (lab_block_subdivision_mobile_count >= 0)))
CHECK (((lab_wtp_facility_count IS NULL) OR (lab_wtp_facility_count >= 0)))
CHECK ((lab_total_count >= 0))
CHECK (((accredited_state_count IS NULL) OR (accredited_state_count >= 0)))
CHECK (((accredited_district_regional_count IS NULL) OR (accredited_district_regional_count >= 0)))
CHECK (((accredited_block_subdivision_mobile_count IS NULL) OR (accredited_block_subdivision_mobile_count >= 0)))
CHECK (((accredited_wtp_facility_count IS NULL) OR (accredited_wtp_facility_count >= 0)))
CHECK (((accredited_total_count IS NULL) OR (accredited_total_count >= 0)))
PRIMARY KEY (id)
UNIQUE (resource_id, reporting_date, state_ut)
FOREIGN KEY (sync_id) REFERENCES government_lab_syncs(id) ON DELETE RESTRICT
CREATE UNIQUE INDEX government_lab_statistics_pkey ON public.government_lab_statistics USING btree (id)
CREATE UNIQUE INDEX uq_government_lab_resource_date_state ON public.government_lab_statistics USING btree (resource_id, reporting_date, state_ut)
CREATE INDEX idx_government_lab_statistics_state ON public.government_lab_statistics USING btree (state_ut)
CREATE INDEX idx_government_lab_statistics_sync ON public.government_lab_statistics USING btree (sync_id)
CREATE INDEX idx_government_lab_statistics_total ON public.government_lab_statistics USING btree (reporting_date, lab_total_count DESC)
```

### government_lab_syncs

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| source | text | NO | 'data.gov.in'::text |
| resource_id | text | NO | — |
| dataset_title | text | NO | — |
| reporting_date | date | NO | — |
| status | text | NO | 'running'::text |
| api_total_records | integer | NO | 0 |
| api_record_count | integer | NO | 0 |
| state_record_count | integer | NO | 0 |
| summary_rows_count | integer | NO | 0 |
| rejected_count | integer | NO | 0 |
| rejected_records | jsonb | NO | '[]'::jsonb |
| inserted_count | integer | NO | 0 |
| updated_count | integer | NO | 0 |
| duplicate_count | integer | NO | 0 |
| total_laboratories | integer | YES | — |
| total_accredited_laboratories | integer | YES | — |
| started_at | timestamp with time zone | NO | now() |
| completed_at | timestamp with time zone | YES | — |
| dataset_metadata | jsonb | NO | '{}'::jsonb |
| raw_response | jsonb | NO | '{}'::jsonb |
| error_message | text | YES | — |

```sql
PRIMARY KEY (id)
CHECK ((status = ANY (ARRAY['running'::text, 'success'::text, 'partial'::text, 'failed'::text])))
CHECK ((api_total_records >= 0))
CHECK ((api_record_count >= 0))
CHECK ((state_record_count >= 0))
CHECK ((summary_rows_count >= 0))
CHECK ((rejected_count >= 0))
CHECK ((inserted_count >= 0))
CHECK ((updated_count >= 0))
CHECK ((duplicate_count >= 0))
CHECK ((total_laboratories >= 0))
CHECK ((total_accredited_laboratories >= 0))
CREATE UNIQUE INDEX government_lab_syncs_pkey ON public.government_lab_syncs USING btree (id)
CREATE INDEX idx_government_lab_syncs_status_completed ON public.government_lab_syncs USING btree (status, completed_at DESC)
CREATE INDEX idx_government_lab_syncs_resource_report_date ON public.government_lab_syncs USING btree (resource_id, reporting_date, started_at DESC)
```

### groundwater_level_observations

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| location_id | uuid | NO | — |
| dataset_id | text | NO | — |
| source_record_id | text | NO | — |
| agency | text | NO | — |
| observed_at | timestamp without time zone | NO | — |
| measured_value | double precision | NO | — |
| unit | text | NO | — |
| raw_record | jsonb | NO | — |
| imported_at | timestamp with time zone | NO | now() |

```sql
CHECK (((measured_value > '-Infinity'::double precision) AND (measured_value < 'Infinity'::double precision)))
CHECK ((unit = 'm'::text))
PRIMARY KEY (id)
UNIQUE (dataset_id, source_record_id)
FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE RESTRICT
CREATE UNIQUE INDEX groundwater_level_observations_pkey ON public.groundwater_level_observations USING btree (id)
CREATE UNIQUE INDEX groundwater_level_observations_dataset_id_source_record_id_key ON public.groundwater_level_observations USING btree (dataset_id, source_record_id)
CREATE INDEX groundwater_level_location_time ON public.groundwater_level_observations USING btree (location_id, observed_at)
CREATE INDEX groundwater_level_dataset_time ON public.groundwater_level_observations USING btree (dataset_id, observed_at DESC, id)
```

### iot_sensor_readings

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| device_id | text | NO | — |
| location_id | uuid | YES | — |
| turbidity | double precision | YES | — |
| tds | double precision | YES | — |
| temperature | double precision | YES | — |
| latitude | double precision | YES | — |
| longitude | double precision | YES | — |
| recorded_at | timestamp with time zone | NO | — |
| received_at | timestamp with time zone | NO | now() |
| raw_payload | jsonb | NO | '{}'::jsonb |
| created_at | timestamp with time zone | NO | now() |

```sql
PRIMARY KEY (id)
UNIQUE (device_id, recorded_at)
FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE
FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE SET NULL
CREATE UNIQUE INDEX iot_sensor_readings_pkey ON public.iot_sensor_readings USING btree (id)
CREATE UNIQUE INDEX uq_iot_device_recorded_at ON public.iot_sensor_readings USING btree (device_id, recorded_at)
CREATE INDEX idx_iot_readings_recorded_at ON public.iot_sensor_readings USING btree (recorded_at DESC)
CREATE INDEX idx_iot_readings_location ON public.iot_sensor_readings USING btree (location_id)
```

### lab_records

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| parameter | text | NO | — |
| result_value | text | NO | — |
| unit | text | NO | — |
| tested_at | date | NO | — |
| lab_name | text | NO | — |
| reference_info | text | YES | ''::text |
| document_path | text | YES | — |
| document_mime | text | YES | — |
| verified | boolean | NO | false |
| verified_by | text | YES | — |
| verified_at | timestamp with time zone | YES | — |
| created_by | text | NO | — |
| created_at | timestamp with time zone | NO | now() |

```sql
PRIMARY KEY (id)
CREATE UNIQUE INDEX lab_records_pkey ON public.lab_records USING btree (id)
CREATE INDEX idx_lab_records_tested_at ON public.lab_records USING btree (tested_at DESC)
```

### locations

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| state | text | NO | ''::text |
| district | text | NO | ''::text |
| block | text | NO | ''::text |
| gram_panchayat | text | NO | ''::text |
| village | text | NO | ''::text |
| latitude | double precision | YES | — |
| longitude | double precision | YES | — |
| source | text | NO | 'JJM_WQMIS'::text |
| external_id | text | NO | ''::text |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |
| station_name | text | NO | ''::text |

```sql
PRIMARY KEY (id)
UNIQUE (source, external_id)
CREATE UNIQUE INDEX locations_pkey ON public.locations USING btree (id)
CREATE UNIQUE INDEX uq_location_source_external ON public.locations USING btree (source, external_id)
CREATE INDEX idx_locations_hierarchy ON public.locations USING btree (state, district, block, village)
```

### osm_water_infrastructure

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| osm_id | bigint | NO | — |
| osm_type | text | NO | — |
| name | text | YES | ''::text |
| infrastructure_type | text | NO | — |
| latitude | double precision | NO | — |
| longitude | double precision | NO | — |
| village | text | YES | ''::text |
| gram_panchayat | text | YES | ''::text |
| block | text | YES | ''::text |
| district | text | YES | ''::text |
| state | text | YES | ''::text |
| osm_tags | jsonb | NO | '{}'::jsonb |
| source | text | NO | 'OpenStreetMap (Overpass API)'::text |
| retrieved_at | timestamp with time zone | NO | now() |
| last_updated_at | timestamp with time zone | NO | now() |

```sql
CHECK ((osm_type = ANY (ARRAY['node'::text, 'way'::text, 'relation'::text])))
CHECK ((infrastructure_type = ANY (ARRAY['water_well'::text, 'drinking_water'::text, 'water_tower'::text, 'reservoir'::text, 'spring'::text, 'waterway'::text, 'water_works'::text, 'storage_tank'::text])))
PRIMARY KEY (id)
UNIQUE (osm_type, osm_id)
CREATE UNIQUE INDEX osm_water_infrastructure_pkey ON public.osm_water_infrastructure USING btree (id)
CREATE UNIQUE INDEX uq_osm_type_id ON public.osm_water_infrastructure USING btree (osm_type, osm_id)
CREATE INDEX idx_osm_infra_type ON public.osm_water_infrastructure USING btree (infrastructure_type)
CREATE INDEX idx_osm_infra_state_dist ON public.osm_water_infrastructure USING btree (state, district)
CREATE INDEX idx_osm_infra_coords ON public.osm_water_infrastructure USING btree (latitude, longitude)
```

### profiles

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | — |
| email | text | NO | — |
| role | text | NO | 'viewer'::text |
| created_at | timestamp with time zone | NO | now() |

```sql
PRIMARY KEY (id)
FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE
CHECK ((role = ANY (ARRAY['viewer'::text, 'staff'::text, 'moderator'::text, 'admin'::text])))
CREATE UNIQUE INDEX profiles_pkey ON public.profiles USING btree (id)
```

### sensor_readings

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| device_id | text | NO | — |
| turbidity_ntu | double precision | NO | — |
| tds_ppm | double precision | NO | — |
| raw_turbidity_ntu | double precision | YES | — |
| raw_tds_ppm | double precision | YES | — |
| recorded_at | timestamp with time zone | NO | — |
| ingested_at | timestamp with time zone | NO | now() |

```sql
PRIMARY KEY (id)
UNIQUE (device_id, recorded_at)
FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE
CREATE UNIQUE INDEX sensor_readings_pkey ON public.sensor_readings USING btree (id)
CREATE UNIQUE INDEX uq_device_recorded_at ON public.sensor_readings USING btree (device_id, recorded_at)
CREATE INDEX idx_readings_recorded_at ON public.sensor_readings USING btree (recorded_at DESC)
CREATE INDEX idx_readings_device_time ON public.sensor_readings USING btree (device_id, recorded_at DESC)
```

### sync_logs

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| source_portal | text | NO | 'jjm_wqmis'::text |
| report_type | text | NO | 'WQ4'::text |
| state | text | YES | ''::text |
| district | text | YES | ''::text |
| status | text | NO | — |
| records_imported | integer | NO | 0 |
| duplicates_skipped | integer | NO | 0 |
| failed_rows | integer | NO | 0 |
| error_message | text | YES | ''::text |
| triggered_by | text | NO | 'system'::text |
| synced_at | timestamp with time zone | NO | now() |
| source_name | text | YES | 'jjm_wqmis'::text |
| dataset_name | text | YES | 'WQ4'::text |
| records_fetched | integer | YES | 0 |
| records_inserted | integer | YES | 0 |
| records_updated | integer | YES | 0 |
| records_skipped | integer | YES | 0 |
| started_at | timestamp with time zone | YES | now() |
| completed_at | timestamp with time zone | YES | — |
| metadata | jsonb | YES | '{}'::jsonb |

```sql
CHECK ((status = ANY (ARRAY['success'::text, 'partial'::text, 'fallback_required'::text, 'failed'::text])))
PRIMARY KEY (id)
CREATE UNIQUE INDEX sync_logs_pkey ON public.sync_logs USING btree (id)
```

### threshold_settings

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | 1 |
| turbidity_warning_ntu | double precision | NO | 5 |
| turbidity_critical_ntu | double precision | NO | 15 |
| turbidity_spike_delta_ntu | double precision | NO | 4 |
| tds_warning_ppm | double precision | NO | 500 |
| tds_critical_ppm | double precision | NO | 1000 |
| tds_spike_delta_ppm | double precision | NO | 150 |
| alert_cooldown_sec | integer | NO | 300 |
| default_heartbeat_timeout_sec | integer | NO | 300 |
| updated_by | text | YES | — |
| updated_at | timestamp with time zone | NO | now() |

```sql
CHECK ((id = 1))
PRIMARY KEY (id)
CREATE UNIQUE INDEX threshold_settings_pkey ON public.threshold_settings USING btree (id)
```

### water_quality_parameters

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| sample_id | uuid | NO | — |
| parameter_name | text | NO | — |
| measured_value | double precision | YES | — |
| unit | text | NO | ''::text |
| acceptable_limit | double precision | YES | — |
| permissible_limit | double precision | YES | — |
| result_status | text | NO | 'unknown'::text |
| created_at | timestamp with time zone | NO | now() |

```sql
FOREIGN KEY (sample_id) REFERENCES water_quality_samples(id) ON DELETE CASCADE
CHECK ((result_status = ANY (ARRAY['within_acceptable'::text, 'within_permissible'::text, 'exceeds_limit'::text, 'unknown'::text])))
PRIMARY KEY (id)
UNIQUE (sample_id, parameter_name)
CREATE UNIQUE INDEX water_quality_parameters_pkey ON public.water_quality_parameters USING btree (id)
CREATE UNIQUE INDEX uq_wq_param_sample_name ON public.water_quality_parameters USING btree (sample_id, parameter_name)
CREATE INDEX idx_wq_params_name_status ON public.water_quality_parameters USING btree (parameter_name, result_status)
```

### water_quality_samples

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| location_id | uuid | YES | — |
| source | text | NO | 'JJM_WQMIS'::text |
| source_record_id | text | NO | — |
| sample_id | text | YES | ''::text |
| sample_source | text | NO | 'laboratory'::text |
| laboratory_name | text | YES | ''::text |
| sample_collection_date | date | YES | — |
| sample_tested_date | date | YES | — |
| financial_year | text | YES | ''::text |
| test_status | text | YES | 'completed'::text |
| contamination_status | text | NO | 'unknown'::text |
| contaminated_parameters | ARRAY | NO | '{}'::text[] |
| remarks | text | YES | ''::text |
| raw_data | jsonb | NO | '{}'::jsonb |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |

```sql
CHECK ((sample_source = ANY (ARRAY['laboratory'::text, 'ftk'::text, 'contaminant_summary'::text, 'government_csv'::text])))
CHECK ((contamination_status = ANY (ARRAY['safe'::text, 'contaminated'::text, 'unknown'::text])))
PRIMARY KEY (id)
UNIQUE (source, source_record_id)
FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE SET NULL
CREATE UNIQUE INDEX water_quality_samples_pkey ON public.water_quality_samples USING btree (id)
CREATE UNIQUE INDEX uq_wq_samples_source_record ON public.water_quality_samples USING btree (source, source_record_id)
CREATE INDEX idx_wq_samples_location ON public.water_quality_samples USING btree (location_id)
CREATE INDEX idx_wq_samples_tested_date ON public.water_quality_samples USING btree (sample_tested_date DESC)
CREATE INDEX idx_wq_samples_status ON public.water_quality_samples USING btree (contamination_status)
CREATE INDEX water_quality_nwdp_date ON public.water_quality_samples USING btree (source, sample_collection_date DESC, id) WHERE (source = 'NWDP/CGWB'::text)
```

### wqmis_failed_imports

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| report_type | text | NO | — |
| raw_data | jsonb | NO | — |
| error_message | text | NO | — |
| retried | boolean | NO | false |
| created_at | timestamp with time zone | NO | now() |

```sql
PRIMARY KEY (id)
CREATE UNIQUE INDEX wqmis_failed_imports_pkey ON public.wqmis_failed_imports USING btree (id)
```

### wqmis_normalized_records

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| source | text | YES | 'JJM WQMIS'::text |
| source_record_id | text | YES | — |
| state | text | YES | — |
| district | text | YES | — |
| block | text | YES | — |
| gram_panchayat | text | YES | — |
| village | text | YES | — |
| sample_id | text | YES | — |
| sample_source | text | YES | — |
| laboratory_name | text | YES | — |
| sample_collection_date | date | YES | — |
| sample_tested_date | date | YES | — |
| financial_year | text | YES | — |
| test_status | text | YES | — |
| contamination_status | text | YES | — |
| parameter_name | text | YES | — |
| measured_value | numeric | YES | — |
| unit | text | YES | — |
| acceptable_limit | numeric | YES | — |
| permissible_limit | numeric | YES | — |
| contaminated_parameters | ARRAY | YES | — |
| remarks | text | YES | — |
| raw_data | jsonb | YES | '{}'::jsonb |
| created_at | timestamp with time zone | YES | now() |
| updated_at | timestamp with time zone | YES | now() |
| testing_date | date | YES | — |
| report_type | text | NO | 'WQ4'::text |
| village_code | text | YES | ''::text |
| water_source_type | text | YES | ''::text |
| ph | double precision | YES | — |
| tds | double precision | YES | — |
| turbidity | double precision | YES | — |
| fluoride | double precision | YES | — |
| nitrate | double precision | YES | — |
| arsenic | double precision | YES | — |
| iron | double precision | YES | — |
| chloride | double precision | YES | — |
| residual_chlorine | double precision | YES | — |
| bacteriological_result | text | YES | — |
| imported_at | timestamp with time zone | NO | now() |
| last_updated_at | timestamp with time zone | NO | now() |

```sql
PRIMARY KEY (id)
CHECK ((report_type = ANY (ARRAY['WQ1'::text, 'WQ2'::text, 'WQ3'::text, 'WQ4'::text, 'WQ5'::text, 'WQ6'::text])))
CREATE UNIQUE INDEX wqmis_normalized_records_pkey ON public.wqmis_normalized_records USING btree (id)
CREATE UNIQUE INDEX idx_wqmis_normalized_source_record ON public.wqmis_normalized_records USING btree (source, source_record_id) WHERE (source_record_id IS NOT NULL)
CREATE INDEX idx_wqmis_normalized_district ON public.wqmis_normalized_records USING btree (district)
CREATE INDEX idx_wqmis_normalized_tested_date ON public.wqmis_normalized_records USING btree (sample_tested_date)
CREATE INDEX idx_wqmis_norm_state_dist ON public.wqmis_normalized_records USING btree (state, district)
CREATE INDEX idx_wqmis_norm_village ON public.wqmis_normalized_records USING btree (village)
CREATE INDEX idx_wqmis_norm_testing_date ON public.wqmis_normalized_records USING btree (testing_date DESC)
CREATE INDEX idx_wqmis_norm_status ON public.wqmis_normalized_records USING btree (contamination_status)
CREATE UNIQUE INDEX uq_wqmis_norm_source_report_record ON public.wqmis_normalized_records USING btree (source, report_type, source_record_id)
```

### wqmis_raw_records

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| source | text | NO | 'JJM_WQMIS'::text |
| report_type | text | NO | — |
| source_record_id | text | NO | — |
| raw_data | jsonb | NO | '{}'::jsonb |
| imported_at | timestamp with time zone | NO | now() |

```sql
CHECK ((report_type = ANY (ARRAY['WQ1'::text, 'WQ2'::text, 'WQ3'::text, 'WQ4'::text, 'WQ5'::text, 'WQ6'::text])))
PRIMARY KEY (id)
UNIQUE (source, report_type, source_record_id)
CREATE UNIQUE INDEX wqmis_raw_records_pkey ON public.wqmis_raw_records USING btree (id)
CREATE UNIQUE INDEX uq_wqmis_raw_record ON public.wqmis_raw_records USING btree (source, report_type, source_record_id)
```

### wqmis_sync_history

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| report_type | text | NO | — |
| state | text | NO | — |
| district | text | YES | ''::text |
| mode | text | NO | 'manual'::text |
| status | text | NO | — |
| records_fetched | integer | NO | 0 |
| records_imported | integer | NO | 0 |
| duplicates_skipped | integer | NO | 0 |
| failed_count | integer | NO | 0 |
| error_message | text | YES | ''::text |
| triggered_by | text | NO | — |
| synced_at | timestamp with time zone | NO | now() |

```sql
CHECK ((status = ANY (ARRAY['success'::text, 'partial'::text, 'fallback_required'::text, 'failed'::text])))
PRIMARY KEY (id)
CREATE UNIQUE INDEX wqmis_sync_history_pkey ON public.wqmis_sync_history USING btree (id)
CREATE INDEX idx_wqmis_sync_synced_at ON public.wqmis_sync_history USING btree (synced_at DESC)
```

## Migration and storage evidence

Live migration ledger, in applied version order:

- 20260815134550 create_ev_charging_schema
- 20260926172505 scenescout_library
- 20260926173553 remove_ev_charging_tables
- 20261206135150 wqmis_normalized_columns_20261206
- 20261207143557 ecogene_live_schema_security_hardening
- 20261207154820 staff_only_missing_table_policies
- 20261207160101 tighten_public_table_access
- 20261207165056 dpcc_relational_backfill_20261207
- 20261207170404 20261207_role_and_storage_access
- 20261207171335 20261207_revoke_anon_table_grants
- 20261207171538 20261207_allow_staff_profile_role
- 20261207174237 20261208_government_laboratory_directory
- 20261207175700 nwdp_groundwater
- 20261207182149 explicit_public_incident_approval

All six repository migration filenames share the prefix `20261206`. `ecogene_complete_reconciliation` and `ecogene_live_reconciliation` overlap the standalone `ecogene_relational_schema`, `osm_water_infrastructure` and `wqmis_normalized_columns` scripts. `verify_schema` is a diagnostic packaged as a migration. The two root SQL entry points, `schema.sql` and `init.sql`, add a second bootstrap path. Policy DROP/CREATE operations can change access even when conditional DDL is replayable. No one-to-one ledger or rollback drill was established. These dates precede the audit. Restore the deployed baseline into an isolated instance and compare grants, policies, functions and table content before considering migrations. Reapplying the older public-read SQL to production is unsafe.

Both Storage buckets are private. `lab-documents` limits uploads to 5 MiB, PDF/JPEG/PNG. `community-report-images` allows JPEG/PNG/WebP up to 3 MiB. Authenticated staff can read each bucket, admins can manage them. Actual signed file download and object ownership were not exercised. Scope public downloads to approved records and short-lived URLs if public access is intended.

The normalized location → sample → parameter relations coexist with wide measurement and raw ingestion tables. The remote laboratory statistics and groundwater observations have no matching route or migration in this checkout. Dataset totals and groundwater levels must remain distinct from individual laboratory tests. Enforce a reviewed public projection and a separate cookie-bound staff path. Verify access for anonymous, owner, staff, moderator, admin and service identities on a disposable environment before release.

