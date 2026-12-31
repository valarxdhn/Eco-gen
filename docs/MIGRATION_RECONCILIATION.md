# Recovery branch migration reconciliation

Read-only comparison of the 31 local SQL files and 26 rows in supabase_migrations.schema_migrations. The count difference is not an unapplied migration list. Fourteen SQL texts match after removing whitespace and semicolons (11 same timestamps, 3 retimestamped). This is a triage fingerprint, not proof of identical semantics or current permissions. Name similarities are leads only. The ledger includes three earlier unrelated entries and differently named security and geographic work. No evidence establishes that a previous repair falsified history.

Repository file | Candidate ledger version | Evidence
---|---|---
20261206_ecogene_complete_reconciliation.sql | — | No matching version or normalized SQL. Review objects before replay
20261206_ecogene_live_reconciliation.sql | — | No matching version or normalized SQL. Review objects before replay
20261206_ecogene_relational_schema.sql | — | No matching version or normalized SQL. Review objects before replay
20261206_osm_water_infrastructure.sql | — | No matching version or normalized SQL. Review objects before replay
20261206_verify_schema.sql | — | Verification script, no replay
20261206_wqmis_normalized_columns.sql | 20261206135150 | Candidate name only, SQL differs
20261207_allow_staff_profile_role.sql | 20261207171538 | Candidate name only, SQL differs
20261207_dpcc_relational_backfill.sql | 20261207165056 | Normalized SQL matches
20261207_public_table_rls_policies.sql | — | No matching version or normalized SQL. Review objects before replay
20261207_revoke_anon_table_grants.sql | 20261207171335 | Candidate name only, SQL differs
20261207_role_and_storage_access.sql | 20261207170404 | Candidate name only, SQL differs
20261207_tighten_public_table_access.sql | 20261207160101 | Candidate name only, SQL differs
20261208125530_ecogene_published_read_models.sql | 20261208125530 | Normalized SQL matches
20261208130000_ecogene_published_measurements.sql | 20261208130000 | Normalized SQL matches
20261208130155_ecogene_atomic_wqmis_batch.sql | 20261208130155 | Normalized SQL matches
20261208130431_ecogene_paginated_wqmis_summary.sql | 20261208130431 | Normalized SQL matches
20261208130506_ecogene_official_groundwater_map.sql | 20261208130506 | Normalized SQL matches
20261208130627_ecogene_shared_request_limits.sql | 20261208130627 | Normalized SQL matches
20261208130708_ecogene_verified_government_import.sql | 20261208130708 | Normalized SQL matches
20261208131251_ecogene_public_sync_status.sql | 20261208131251 | Normalized SQL matches
20261208131356_ecogene_distinct_official_samples.sql | 20261208131356 | Normalized SQL matches
20261208131447_ecogene_previous_import_identity.sql | 20261208131447 | Normalized SQL matches
20261208131834_ecogene_limit_client_table_privileges.sql | 20261208131834 | Normalized SQL matches
20261208145347_wqmis_district_snapshots.sql | — | Table exists, version absent
20261208151326_wqmis_detail_snapshots.sql | — | Table exists, version absent
20261208_government_laboratory_directory.sql | 20261207174237 | Candidate name only, SQL differs
20261209120000_karnataka_public_water_scope.sql | — | No matching version or normalized SQL. Review objects before replay
20261209133720_bengaluru_south_scope.sql | — | No matching version or normalized SQL. Review objects before replay
20261209_nwdp_groundwater.sql | 20261207175700 | Normalized SQL matches
20261210_explicit_public_incident_approval.sql | 20261207182149 | Normalized SQL matches
20261216040855_citizen_lab_review.sql | — | Table and version absent

## Complete remote ledger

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
- 20261208125530 ecogene_published_read_models
- 20261208130000 ecogene_published_measurements
- 20261208130155 ecogene_atomic_wqmis_batch
- 20261208130431 ecogene_paginated_wqmis_summary
- 20261208130506 ecogene_official_groundwater_map
- 20261208130627 ecogene_shared_request_limits
- 20261208130708 ecogene_verified_government_import
- 20261208131251 ecogene_public_sync_status
- 20261208131356 ecogene_distinct_official_samples
- 20261208131447 ecogene_previous_import_identity
- 20261208131834 ecogene_limit_client_table_privileges
- 20261209151305 restrict_published_gov_water_records_to_karnataka

## Object-level disposition

- public.staff_measurements is absent. The combined internal path in src/app/api/readings/route.js references it. Public projections cannot substitute for staff-only columns. Review supabase/staff_measurements_repair.sql in an isolated clone after approval. Validate the union of gov_water_records, gov_additional_samples and sensor_readings, units, duplicate keys, invoker privileges and service-only SELECT. Compare to 20261209120000 before deciding whether a view-only change is sufficient.
- public.citizen_lab_reviews is absent and required by src/app/api/citizen-labs/route.js. The original document is stored on this path as private encoded data. lab_records, public samples and community-report images have different lifecycles. Keep the route gated. Review 20261216040855 separately for RLS, no anonymous/authenticated grants, service-only operations, approved projections, private document handling, retention and moderation before enabling. No new policy or staging SQL was created.
- Both snapshot tables already exist despite unpaired identifiers. NWDP, incident approval and DPCC scripts have normalized text matches. The Karnataka restriction entry does not prove the full local script was applied. Compare each remaining object's columns, constraints, functions, indexes and policies on an authorized clone. Do not replay combined historic bootstrap or scope scripts. Do not backfill ledger versions solely on filenames.
- Rechecked 58 public policies, no public tables without RLS, private buckets lab-documents and community-report-images. No role impersonation or storage writes. Snapshot, test anonymous/staff permission boundaries and rollback on staging, then obtain a separate release decision. No production changes.

## Recovery retest · read-only

Re-identified the connected project by its EcoGene migration history. Only the default branch was listed. Rechecked 26 ledger entries and absent public.staff_measurements and public.citizen_lab_reviews. Public ordinary tables without RLS counted zero. Public policies counted 58. Both named storage buckets are private. These are catalog observations, not permission tests. No migration, policy or production record was modified.

E10 and E14 remain blocked. On an authorized isolated target first confirm environment and ledger against the above fingerprints. Snapshot and compare the underlying relations, dependencies and effective grants before proposing a minimal reviewed change. Verify staff combined data scope across all source types, no double counting, rejection for anonymous or expired sessions, and no raw view access for unauthorized roles. Keep citizen-lab review gated until private document isolation, moderation and retention pass. It is not the community receipt table. For community reports use staging-only synthetic content and an approved test attachment. Verify one stored ID after timeout, private owner lookup, another user's denial, moderation transition and redacted publication. Roll back staging trials on that target only. No automatic SQL replay.

## Supplemental isolated SQL rehearsal

**Partial verification only.** Bootcamp still has only main. No SQL change was executed there. A temporary PGlite 0.6.4 runtime (PostgreSQL 19.0) outside the repository evaluated the existing repair and review scripts in memory. No runtime dependency was added to the application. The three source tables below have only the columns used by the view, with types checked against Bootcamp. The community slice uses the catalog primary key and two check constraints. All test records are local fixtures.

- PASS · The combined view executed with three fixture sources, retained numeric zero and null, and was selectable by the simulated service role. Direct SELECT was denied to anon and authenticated.
- PASS · The review table denied both client roles SELECT, INSERT and UPDATE. The simulated service role created a pending item. Both unique constraints rejected duplicate submissions. The MIME constraint rejected text/plain. Only the approved row appeared under the public query projection. Repeat approval matched no pending rows. DELETE was denied.
- PASS · Community report primary key duplication failed. Public approval failed at submitted and under_review and succeeded at resolved. This tests constraints only. The actual SDK, authorization and delivery path have not been rehearsed.
- READ ONLY · Bootcamp community-report-images is private, limits uploads to 3 MiB and allows JPEG, PNG and WebP. The API accepts a 3 MiB source image and converts to WebP. Actual upload, object access, post-conversion file size, cleanup, privacy and moderation still need end-to-end isolated testing.
- BLOCKED · This environment has no Supabase Auth, PostgREST, object storage or hosted policies. The service role and client roles here are stand-ins. Do not treat the SQL checks as production permission verification or apply these scripts automatically.

### Reproduce offline

Save the code below in a temporary .mjs file beside an isolated installation of @electric-sql/pglite 0.6.4. Run with Node from the repository root. It has no remote connection and reads only the two local SQL candidates.

```js
import {PGlite} from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const db=new PGlite('memory://');
const read=path=>readFileSync('supabase/'+path,'utf8');
const rows=async sql=>(await db.query(sql)).rows;
const denied=async(sql,code='42501')=>assert.rejects(db.query(sql),e=>e.code===code);
try{
console.log(await rows('show server_version'));
await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
create table public.gov_additional_samples(id uuid, source_agency text, station_name text, district text, state text, sample_date timestamp with time zone, turbidity_ntu double precision, tds_ppm double precision); alter table public.gov_additional_samples enable row level security; grant select on public.gov_additional_samples to service_role; insert into public.gov_additional_samples(id,tds_ppm) values(gen_random_uuid(),0);
create table public.gov_water_records(id uuid, source_agency text, station_name text, district text, state text, sample_date timestamp with time zone, turbidity_ntu double precision, tds_ppm double precision); alter table public.gov_water_records enable row level security; grant select on public.gov_water_records to service_role; insert into public.gov_water_records(id,tds_ppm) values(gen_random_uuid(),0);
create table public.sensor_readings(id uuid, device_id text, turbidity_ntu double precision, tds_ppm double precision, recorded_at timestamp with time zone); alter table public.sensor_readings enable row level security; grant select on public.sensor_readings to service_role; insert into public.sensor_readings(id,tds_ppm) values(gen_random_uuid(),0);`);
await db.exec(read('staff_measurements_repair.sql'));
await db.exec(read('migrations/20261216040855_citizen_lab_review.sql'));
for(const role of ['anon','authenticated']){
 await db.exec('set role '+role);
 await denied('select * from staff_measurements');
 await denied('select * from citizen_lab_reviews');
 await denied('insert into citizen_lab_reviews default values');
 await denied("update citizen_lab_reviews set status='approved'");
 await db.exec('reset role');
 console.log(role,'denied staff SELECT and lab SELECT INSERT UPDATE');
}
await db.exec('set role service_role');
const all=await rows("select * from staff_measurements order by recorded_at,data_source,id");
assert.equal(all.length,3);
assert.equal(all.filter(x=>x.data_source==='OFFICIAL_GOV_DATA').length,2);
assert.equal(all.filter(x=>x.data_source==='LIVE_ESP32').length,1);
assert.ok(all.every(x=>x.tds_ppm===0&&x.turbidity_ntu===null));
console.log('Combined read and null/zero passed');
const create="insert into citizen_lab_reviews(district,block,village,document_hash,report_hash,original,mime,lab,report_number,tested,readings) values('QA','QA','QA','doc','ref','fixture','image/png','QA','test',current_date,'[]') returning id,status";
const [r]=await rows(create);
assert.equal(r.status,'pending');
await denied(create.replace("'ref'","'another'"),'23505');
await denied(create.replace("'doc'","'another'"),'23505');
await denied(create.replace("'doc'","'xyz'").replace("'ref'","'other'").replace("image/png","text/plain"),'23514');
const publicQuery="select lab,tested,readings from citizen_lab_reviews where status='approved'";
assert.equal((await rows(publicQuery)).length,0);
const approve="update citizen_lab_reviews set status='approved',reviewed_by='QA',reviewed_at=now() where status='pending' returning id";
assert.equal((await rows(approve))[0].id,r.id);
assert.equal((await rows(approve)).length,0);
assert.equal((await rows(publicQuery)).length,1);
await denied('delete from citizen_lab_reviews where false');
console.log('Lab registration, uniqueness, MIME constraint, moderation, projection and denied delete passed');
await db.exec(`reset role;
create table public.community_reports(id uuid, status text not null, publicly_approved boolean not null, PRIMARY KEY (id),CHECK ((status = ANY (ARRAY['submitted'::text, 'under_review'::text, 'resolved'::text]))),CHECK (((NOT publicly_approved) OR (status = 'resolved'::text))));`);
const insert="insert into community_reports values('00000000-0000-4000-8000-000000000001','submitted',false)";
await db.exec(insert);
await denied(insert,'23505');
await denied("update community_reports set publicly_approved=true",'23514');
await db.exec("update community_reports set status='under_review'");
await denied("update community_reports set publicly_approved=true",'23514');
await db.exec("update community_reports set status='resolved',publicly_approved=true");
assert.equal((await rows('select * from community_reports where publicly_approved')).length,1);
console.log('Community constraint subset passed');
}finally{await db.close()}


```
