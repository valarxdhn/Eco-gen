# EcoGene Watch Complete Technical Audit

**Audit date:** 7 December 2026<br>
**Scope:** Read-only repository, live Supabase metadata/data, API smoke checks, code inspection, tests/lint/build, and local production HTTP timing. No source, config, schema, policy or database row was changed. This is the only new file.

## A. Executive Summary

The application builds and its 30 unit tests pass. The connected Supabase project contains five independently re-read DPCC government water records from Bawana, Delhi, dated 1 July 2020. Government CSV parsing/persistence, WQMIS XLSX parsing/normalization, deduplication logic, dashboard/API code, admin routes, map code and demo-data separation are present.

It is **not production ready**. Supabase has zero Auth users and zero profiles, so staff/admin and authenticated import workflows could not be verified. data.gov.in credentials and resource ID are absent. Current WQMIS collection does not extract reports; it directs staff to import official WQ4 files. All WQMIS, sample, parameter, location, lab, OSM, alert, community report and sync-history tables are empty. DPCC rows are not connected to the relational sample/location graph. Runtime API timing was impaired by runner outbound connectivity; one local API probe took about 7.2 seconds and another failed. This does not isolate Supabase server execution time.

**Readiness: 4. NOT READY FOR PRODUCTION.**<br>
**Performance verdict: INSUFFICIENT EVIDENCE.** The application HTML route is fast locally, but the dashboard waits on nine APIs together. Configured WQMIS retries can take tens of seconds during an explicit sync. No valid government-source timings or browser hydration timings were captured.

## B. Feature Status Matrix

Status is based on workflow evidence, not page existence. Lack of credentials/browser access is stated explicitly.

| Feature | Expected behaviour | Actual behaviour | Status | Evidence |
|---|---|---|---|---|
| Landing/dashboard | Show persisted water data without sensors | Dashboard fetches persisted sources; five gov rows exist. Browser rendering not observed. Status copy says awaiting hardware when no live readings. | PARTIALLY WORKING | DashboardClient; root HTML 200 ×3, 779/114/110 ms. |
| Government records | Browse official records with provenance | Five DPCC rows; API path exists. Raw pH retained but not normalized to columns; district/location absent. | PARTIALLY WORKING | Live SQL; gov API route; unique identity index. |
| JJM WQMIS | Retrieve sample-level data and track imports | WQ1–WQ6 names exist, but collector falls back to manual official export. Import route accepts WQ4 only. No records/history. | PARTIALLY WORKING | wqmisCollector, import route, eight parser/normalizer tests. |
| data.gov.in | Fetch/paginate/filter, normalize and persist | API key/resource validation, offset and filters implemented; no live config or retrieval. | BLOCKED BY EXTERNAL DEPENDENCY | data.gov.in variables absent; unit tests mock pagination. |
| CSV import | Staff uploads/validates/dedupes/persists | Route and parser exist; staff and live-mode required; current end-to-end upload not tested. | PARTIALLY WORKING | gov-data/import; five records exist but are not proof of current browser workflow. |
| XLSX import | Staff parses XLSX and commits | WQMIS parser supports XLSX/HTML Excel; gov import is CSV-only. No staff browser run. | PARTIALLY WORKING | wqmisFileParser and tests. |
| Laboratory records | Create, view and verify lab records | API/form/schema exist; table empty; authenticated CRUD not tested. | PARTIALLY WORKING | lab-records route, count 0. |
| Water-quality samples | Persist sample, identity and location | Schema/mirroring exist; no samples; gov records are not mirrored. | PARTIALLY WORKING | sample count 0. |
| Parameters | Store measured values/limits/status | Schema and mirror exist; no parameter rows. | PARTIALLY WORKING | parameter count 0. |
| Location management | Resolve geography and coordinates | Helpers/schema exist; no locations. Gov rows have no geographic relation. | PARTIALLY WORKING | locations count 0. |
| Geographic mapping | Render records and geographic layers | Map components exist; no locations/OSM features/DPCC coordinates; not visually tested. | PARTIALLY WORKING | RiskMap components; OSM count 0. |
| OSM infrastructure | Query Overpass, normalize and persist | Client/routes and dedupe tests exist; table empty; no live fetch verified. | PARTIALLY WORKING | overpassClient, osmService. |
| Classification | Avoid unjustified SAFE from missing values | WQMIS normalizer preserves null; safe requires complete nine-parameter panel, bacteriology and explicit safe-like status. | WORKING (logic only) | wqmisNormalizer tests; no live sample. Dashboard overall status is telemetry status, not safety. |
| Alerts | Show/acknowledge alerts | API/anomaly rules/UI exist; alerts and readings empty. | PARTIALLY WORKING | anomaly tests; live count 0. |
| Community reports | Submit, attach, view, moderate | Form/API/storage integration exist; no report rows, no upload workflow tested. Anonymous table inserts are currently blocked. | PARTIALLY WORKING | ReportsClient, reports route; Storage has two buckets, zero objects. |
| Authentication | Login and staff/admin access | Session/role code exists; no Auth users/profile, no positive role check. | PARTIALLY WORKING | auth/session route; prior unauthenticated WQMIS import returned 401. |
| User profiles | Store roles and self/staff access | Table/policies exist; zero profiles. | PARTIALLY WORKING | profiles count 0. |
| Admin dashboard | Manage imports/settings/devices/sync | UI and routes exist; no account, so full workflow cannot be verified. | PARTIALLY WORKING | AdminClient and session route. |
| Synchronization | Run WQMIS/data.gov/OSM and record history | Routes exist; data.gov config absent; WQMIS manual fallback; no history/OSM rows. | PARTIALLY WORKING | sync history count 0. |
| Analytics | Aggregate measurements over time/geography | Page/API exist; gov rows are separate; relational samples absent. | PARTIALLY WORKING | AnalyticsClient and live counts. |
| Reports/exports | Submit reports and export data | APIs and CSV helper exist; no end-to-end flow tested. | PARTIALLY WORKING | ReportsClient; CSV unit test. |
| Health monitoring | Report actual DB status | Endpoint probes Supabase; HTTP 200 locally but ~7.2 s in restricted runner, so runtime health not assured. | PARTIALLY WORKING | /api/health timing. |
| Error handling | Communicate API/validation errors | Route errors exist. Dashboard Promise.all rejects on a thrown fetch; most non-OK responses are tolerated, with a special three-route failure condition. | PARTIALLY WORKING | DashboardClient and API route inspection. |
| Responsive design | Support mobile/desktop/accessibility | Responsive Tailwind classes exist; no visual/keyboard/screen-reader run. | PARTIALLY WORKING | Code inspection only. |

## C. Database Audit

Live project: Supabase project ID ytbzwvtcptjdswrgumyz, PostgreSQL 17.11. Row counts are live exact counts. RLS is enabled for all 19. Realtime publication includes none of these tables. Index summary includes primary-key indexes.

| Table | Rows | Columns and PostgreSQL types | PK | Relationships/constraints and indexes | RLS / current policy summary |
|---|---:|---|---|---|---|
| alerts | 0 | id uuid, device_id/alert_type/parameter/severity/status/explanation text, reading_value text, recorded_at/acknowledged_at/resolved_at timestamptz, acknowledged_by text | id | No FK; status/time, device/time indexes | ON; authenticated staff CRUD |
| audit_logs | 0 | id uuid, actor/actor_role/action/target_type/target_id text, details jsonb, created_at timestamptz | id | No FK; time index | ON; staff read/insert |
| community_reports | 0 | id uuid, title/description/area/category/language/status/review_notes/reviewed_by text, concern_date date, image path/mime text, reviewed/created/updated timestamptz, location_id uuid, latitude/longitude float8 | id | location_id → locations, SET NULL; status/time and location indexes | ON; staff read/update; no anon table read/insert |
| devices | 0 | device_id/name/location/status/api_key_hash/api_key_prefix/firmware_version text, calibration offsets float8, timeout integer, last_seen/created timestamptz | device_id | Referenced by sensor readings | ON; staff CRUD |
| gov_water_records | 5 | id uuid; source_agency/resource_id/station_name/district/state text; sample_date/imported_at timestamptz; turbidity_ntu/tds_ppm float8; raw_payload/raw_parameters jsonb; imported_by/source_portal/format_type/geography/sample_id/source_type/sync_batch_id text; is_contaminated bool | id | No FK; unique agency/station/date; date, agency, state/district, village indexes | ON; staff all via private staff helper |
| iot_sensor_readings | 0 | id uuid, device_id text, location_id uuid, turbidity/tds/temperature/lat/long float8, recorded/received/created timestamptz, raw_payload jsonb | id | device FK CASCADE, location FK SET NULL; unique device/time; time/location indexes | ON; staff CRUD |
| lab_records | 0 | id uuid; parameter/result/unit/lab_name/reference/document/creator text; tested_at date; verified bool; verified/created timestamps | id | No FK; tested date index | ON; staff CRUD |
| locations | 0 | id uuid; state/district/block/gram_panchayat/village/source/external_id text; lat/long float8; created/updated timestamptz | id | unique source/external_id; hierarchy index | ON; staff CRUD |
| osm_water_infrastructure | 0 | id uuid; osm_id bigint; osm_type/name/type/geography/source text; latitude/longitude float8; osm_tags jsonb; retrieved/updated timestamptz | id | unique osm_type/osm_id; type check; type, state/district, coordinate indexes | ON; staff read/write |
| profiles | 0 | id uuid; email/role text; created_at timestamptz | id | No auth.users FK observed | ON; user self and staff read |
| sensor_readings | 0 | id uuid; device_id text; turbidity/tds and raw values float8; recorded/ingested timestamptz | id | No FK observed; unique device/time; time/device indexes | ON; staff read/write |
| sync_logs | 0 | id uuid; source/report/status/error/actor text; state/district text; record counts int; synced/started/completed timestamptz; metadata jsonb | id | No FK; no non-PK index observed | ON; staff CRUD |
| threshold_settings | 1 | id integer; threshold values float8; cooldown/heartbeat integer; updated_by text; updated_at timestamptz | id | No FK | ON; staff read/update |
| water_quality_parameters | 0 | id/sample_id uuid; parameter_name/unit/status text; measured/limits float8; created_at timestamptz | id | sample FK CASCADE; unique sample/name; name/status index | ON; staff CRUD |
| water_quality_samples | 0 | id/location_id uuid; source/source_record_id/sample_id/sample_source/lab/status text; dates date; contaminated_parameters text[]; raw_data jsonb; timestamps | id | location FK SET NULL; unique source/record; location/date/status indexes; status checks | ON; staff CRUD |
| wqmis_failed_imports | 0 | id uuid; report_type/error_message text; raw_data jsonb; retried bool; created_at timestamptz | id | No FK | ON; staff CRUD plus redundant staff read |
| wqmis_normalized_records | 0 | id uuid; source/record/geography/sample/lab/status/parameter/unit text; dates date; measured/limits numeric; arrays/jsonb; pH/TDS/turbidity/fluoride/nitrate/arsenic/iron/chloride/residual chlorine float8; bacteriology text; timestamps | id | Partial unique source/record; unique source/report/record; state/district, village, dates, status indexes | ON; staff CRUD |
| wqmis_raw_records | 0 | id uuid; source/report/record text; raw_data jsonb; imported_at timestamptz | id | unique source/report/record | ON; staff read/insert |
| wqmis_sync_history | 0 | id uuid; report/state/district/mode/status/actor/error text; counts int; synced_at timestamptz | id | synced_at index | ON; staff CRUD |

Policy matrix result: no anon/public grants in policy inventory; policies target authenticated role. Staff/moderator/admin eligibility is based on private.is_staff() where applicable; no distinct admin-only boundary was evident. Actual auth users and profiles are both zero. Anonymous gov SELECT returned zero rows and an anonymous write probe failed with SQLSTATE 42501. These checks cover only one table and one write form; full anon/staff/admin matrix is untested. Positive staff/admin access could not be tested. Storage metadata showed two buckets and zero objects; bucket flags and policies are unverified.

Relationships: relational WQMIS location→sample→parameter FKs exist, but those tables are empty. DPCC records have no FK to locations/samples/parameters. Orphan queries on currently empty sample/parameter/dependent tables returned zero. alerts.device_id has no FK; profiles.id has no auth FK in observed metadata. No realtime publication entries.

## D. Government Data Audit

### Five DPCC rows

Live SQL independently returned five rows. Source agency: Delhi Pollution Control Committee Water Laboratory; date: 2020-07-01; state: Delhi; resource: DPCC/WLF/20-21/13-12/2328.

| Station | TDS ppm | pH in raw payload | Turbidity raw / normalized |
|---|---:|---:|---|
| Bawana Village | 1385 | 7.1 | NIL / NULL |
| Main Gate Bawana (SLF) | 630 | 7.4 | NIL / NULL |
| Sector 5 Bawana | 1650 | 7.2 | NIL / NULL |
| Sonot Village Bawana | 443 | 7.9 | NIL / NULL |
| Store Waste to Energy | 1397 | 7.8 | NIL / NULL |

Raw payload contains original data/source document details. Table identity uniqueness is agency/station/date. District/coordinates are absent; no relational location/sample/parameter rows exist. Prior implementation verification said the rows appeared through dashboard API; this audit re-read the rows but could not visually inspect a browser dashboard. Duplicate prevention is supported by unique constraint/upsert logic; no duplicate write was attempted against production.

### WQMIS

WQ1–WQ6 report names and paths are declared. Current collector deliberately does not infer samples from interactive headings or summary content; it attempts the WQ4 page and instructs users to download official WQ4 CSV/Excel. Import route accepts WQ4 only. WQ1 infrastructure, WQ3 lab management and WQ5 village testing counts are not sample-level measured records. Unit tests cover parsing WQ4/WQ5/WQ6 formats, but no live WQMIS records/history exist and portal reachability was not testable. Thus automated integration is incomplete; official manual WQ4 CSV/XLS/XLSX is the viable path.

### data.gov.in

Code uses server-side DATA_GOV_IN_API_KEY and DATA_GOV_IN_DEFAULT_RESOURCE_ID, sends JSON, page limit max 200, offset, state/district filters, validates records array and normalizes heterogeneous fields. Timeout 15 s. No API key or default resource ID exists; no API call was made. Required configuration: obtain a valid data.gov.in key and official resource ID for the chosen dataset, confirm its field schema, set the two server variables, then verify page/filter/persist/display stages. No credentials or IDs were invented.

## E. Data Pipeline Audit

| Stage | Verified result |
|---|---|
| Acquisition | Five saved DPCC records; data.gov.in not called; WQMIS collector falls back to manual export. |
| Extraction | CSV, XLSX and HTML-table import parsers present; tests pass. |
| Validation | Gov parser requires station, date, and turbidity or TDS; WQ4 requires measured parameter plus sample ID or test date. |
| Normalization | DPCC pH remains raw-only; NIL turbidity maps to null. WQMIS preserves missing values as null. |
| Location/sample/parameter mapping | WQMIS relational mirror exists but no rows; government records bypass it. |
| Deduplication | Gov agency/station/date unique key; WQMIS stable hash and unique keys; OSM type/id key. |
| Persistence | Five gov records and one settings row; all other audited data tables empty. |
| Dashboard | Nine API requests launched together; existing records retrieved through gov API when service connection works. |
| Analytics/export | Separate code paths exist; no end-to-end report evidence. |

The WQMIS relational mirror is best-effort and silently returns on location/sample errors. Its sample UUID map is built only from returned upsert rows; duplicate-ignored rows may not return IDs, causing parameter records to be skipped. Location lookup by external ID omits source filter, risking cross-source collision. Current identity can conflate two same-agency station samples on the same date. Multi-table writes/history/audit are not shown as one transaction, so partial success is possible.

## F. Security Audit

Severity: HIGH authorization assurance gap; MEDIUM service-role blast radius, role granularity and upload hardening; LOW error/log and storage visibility.

* HIGH: No Auth users or profile exist, so no active admin/staff account and no positive role-specific access test. This prevents proof of the sensitive paths and recovery process.
* MEDIUM: Server routes use service-role client, which bypasses RLS; each route needs its own staff authorization. WQMIS import/sync and gov sync include staff checks; all mutating routes need complete review.
* MEDIUM: Most policies use a shared staff helper and broad staff CRUD. Fine-grained staff versus admin privileges are not evident.
* MEDIUM: Upload size caps are 5 MB (government CSV) and 10 MB (WQMIS), but content signature, decompressed size, row count and processing budget were not demonstrated. XLSX parser is xlsx 0.18.5; dependency audit not run.
* MEDIUM: Storage bucket permissions were not verified (two buckets, zero objects).
* LOW: Several routes log exception detail; WQMIS failed rows retain raw source rows. Review PII minimization/retention.
* Positive checks: RLS enabled across all 19 tables; current policy inventory has no anon/public policies; anon gov read returned no rows; anon write denied; unauth WQMIS import returned 401 in earlier smoke check. These do not verify all table/role/operation cases.
* Query-builder use reduces SQL injection exposure. React escaping limits ordinary XSS exposure. No exploit attempts were made. Dependency vulnerability scan was not executed. Secret values were not disclosed; Supabase URL/publishable/service-role flags are configured, while gov API and admin fallback variables are absent.

## G. Frontend and Backend Audit

Architecture: Next.js App Router, React client components, server route handlers, Supabase JS/SSR, centralized demo fixtures, optional demo/local fallback. Production build enumerated 26 API routes and all app pages.

Notable inconsistencies: legacy sensor_readings and relational iot_sensor_readings coexist; WQMIS normalized records and relational samples/parameters coexist; old helper references water_infrastructure while live schema uses osm_water_infrastructure; government records are separate from normalized sample graph. Multiple schema/init/reconciliation migrations exist, evidencing drift. Existing uncommitted migrations/source changes were present before this audit and were not altered.

The dashboard continues to use “Awaiting hardware,” “LIVE_ESP32,” sensor-fault, and “connect ESP32” wording. Hardware is optional and not a defect; the copy/status semantics are misleading for a software-only government-data deployment. A second getDashboardData abstraction coexists with direct nine-API dashboard fetching. No actual browser viewport, console or accessibility review was available.

## H. Testing Results

| Check | Result |
|---|---|
| npm ci | Not rerun: prior attempt failed Windows EPERM unlinking locked Lightning CSS. Existing node_modules used; lockfile unchanged. |
| npm test | PASS: 30 tests, 8 suites, 0 failures, 0 skipped, ~2.7 s runner duration. |
| npm run lint | PASS, exit 0. |
| npm run build | PASS, Next.js 16.5.0 production build, 37 static pages, route manifest generated. |
| Supabase SQL/data connectivity | PASS through connected Supabase tool. |
| App-to-Supabase APIs | Partial; local network restrictions caused gov request failures and slow health probe. |
| RLS | Partial: all 19 RLS enabled; anonymous read/write probes on gov table denied. Full matrix unavailable. |
| Auth/import | Not testable: no staff accounts; no records inserted for test. |
| Government APIs | Not testable: data.gov credentials missing; WQMIS request unavailable. |
| Browser/e2e | Not run: no browser session. Dashboard visual, hydration, console, responsive and upload workflow not certified. |

## I. External Dependencies

Needed for completion: staff and administrator Supabase Auth accounts mapped to intended roles; data.gov.in key and selected official resource ID; official WQ4 exports; reachable WQMIS and Overpass services; production browser/origin for upload and hydration testing. No credentials/resource IDs were fabricated. Optional alert services are webhook/Resend/email configuration. Current DATA_GOV_IN_API_KEY, DATA_GOV_IN_DEFAULT_RESOURCE_ID and ECOGENE_ADMIN_SECRET are absent. Demo fixtures are separately represented and tests confirm simulated labeling.

## J. Missing Functionality

* Automated WQMIS sample-level extraction; current supported workflow is manual WQ4 file import.
* Verified Auth identities and fully proven staff/admin browser workflow.
* Live data.gov.in sync due missing key/resource.
* DPCC-to-location/sample/parameter mapping; structured pH normalization.
* Actual database rows for lab, samples, parameters, locations, OSM, alerts, reports, sensor data and sync history.
* Verified browser upload→history→dashboard retrieval.
* Realtime publication currently empty (acceptable only if polling is intended).
* Scheduler/background sync operation not verified; CRON_SECRET optional.
* Software-only status wording and accessible visual states need browser review.

## K. Technical Debt

1. Overlapping legacy/new schemas and source-of-truth paths.
2. Best-effort non-transactional relational mirror can silently omit children/parameters.
3. Nine-request dashboard barrier and unnecessary health probe on critical load.
4. Local DB API request slow/failing under runner restrictions; host versus DB latency unknown.
5. WQMIS timeout 15 s × up to 3 attempts, plus 600/1200 ms backoffs; Overpass timeout 95 s; data.gov timeout 15 s.
6. Hardware-first copy contradicts optional future hardware and gov data mode.
7. Unit-only tests; no integration/e2e/performance budgets.
8. Legacy firmware/scripts/schema and package dependencies need ownership inventory; no removal warranted in this read-only audit.

## L. Prioritized Action Plan

Complexity estimates: S <1 day, M 1–3 days, L >3 days, assuming access.

| Priority | Problem/root cause and affected areas | Required work/dependencies | Complexity | Acceptance criteria |
|---|---|---|---|---|
| P0 | No verified active staff/admin identity; Auth/profiles/routes | Provision approved identities and recovery path; positive role tests | S | Staff can operate permitted workflows; nonstaff denied; admin-only actions denied to staff. |
| P0 | Runtime DB API latency cannot be isolated; health/gov routes | Capture timing from production host with network access; separate network and SQL execution | M | p50/p95 statuses and durations for health/gov reads; no unexplained delays. |
| P0 | Incomplete RLS/route security matrix; all 19 tables and API routes | Test anon/staff/admin CRUD and tighten permissions according to role | M | Automated allow/deny matrix with no service key in client. |
| P1 | Full CSV/XLSX authenticated upload unverified; Admin/import/history | Run real official staging files using approved staff account; reconcile raw/normalized/relational/history stages | M | Preview and commit work; repeat import dedupes; dashboard/history agree. |
| P1 | Gov records detached from canonical relational data; gov table and samples | Decide source identity and geographic/parameter mapping | M | Raw values and null semantics retained; FK graph and dashboard coverage validated. |
| P1 | WQMIS automation unavailable; collector and importer | Confirm source-level reports; maintain manual WQ4 path until extraction is evidenced | M/L | Official sample exports ingest accurately; headings/summary rows rejected. |
| P1 | data.gov integration unconfigured; gov sync | Obtain key/resource and confirm dataset schema | M | Paginated/filter result totals reconcile and persisted rows are deduped. |
| P1 | Dashboard awaits unrelated calls; DashboardClient and APIs | Render persisted government records independently; move health/optional feeds off barrier; timeout/cancel | M | Core records display when optional APIs are slow or down. |
| P2 | Silent partial relational mirror; supabaseDataLayer/WQMIS tables | Make mirror transactional, reselect IDs after duplicate upsert, source-scope location lookup, surface errors | M | Retry yields expected single rows and all parameters; partial errors visible. |
| P2 | Schema drift; schema.sql/init.sql/migrations | Create authoritative schema and reconciliation map | L | Fresh schema matches live schema in CI. |
| P2 | Hardware-first UI copy; dashboard and translations | Separate source availability, safety status and telemetry status | S/M | Gov-only dashboard reports source availability; safety remains unknown without evidence. |
| P2 | Upload hardening; import routes/parser | Validate actual file type, decompressed size, rows, processing budget; test malformed cases | M | Bounded parsing and no partial persistence on invalid files. |
| P2 | Storage ACL unverified; Supabase Storage/reports | Inspect bucket settings and exercise roles | S/M | Anonymous denied; permitted evidence uploads/downloads scoped. |
| P3 | No browser/realtime/performance budgets; test suite/publication | Decide realtime requirement; add browser a11y and p95 monitoring | M | Responsive keyboard workflows and agreed route budgets pass. |
| P3 | Legacy/unused files/dependencies uncertain | Run usage/ownership review before any removals | S/M | Active owners or documented legacy status for each. |

## M. Final Readiness Verdict

**4. NOT READY FOR PRODUCTION.** Build and tests pass, Supabase metadata is accessible, and five genuine DPCC rows are present. These facts do not prove the real staff workflow, security-role separation, full import pipeline, service performance or government integrations. No active Auth account exists; RLS positive-role tests, actual authenticated upload, and browser verification remain outstanding.

## PERFORMANCE AND BOTTLENECK AUDIT

### Actual timing evidence

Three sequential PowerShell HTTP requests were made against the local production build at 127.0.0.1:3100. The command runner could not reliably reach Supabase; these timings do not measure a hosted deployment.

| Operation | Response time | Status | Bottleneck |
|---|---:|---|---|
| Initial HTML / | 779, 114, 110 ms; average 334 ms; max 779 ms; 30,067 bytes | 200 ×3 | Local server/render path is quick; not a hydration measurement. |
| /api/health | 7,431, 7,105, 7,083 ms; average 7,206 ms; max 7,431 ms; 408 bytes | 200 ×3 | Route’s live Supabase probe and/or runner network path. Not isolated to DB execution. |
| /api/gov-data?limit=48 | Three client request failures | FAIL ×3 | Local app could not complete DB-backed request under runner connectivity. No query time measured. |
| Other dashboard API routes | Not measured after DB path failed | NOT TESTABLE | Same egress constraint. |
| WQMIS sync | Not measured | NOT TESTABLE | External source unavailable from test context. |
| data.gov.in | Not measured | NOT TESTABLE | Missing key/resource; no request sent. |
| CSV/XLSX full import | Not measured end-to-end | NOT TESTABLE | No staff account; no test records inserted. |
| Browser hydration/render and map | Not measured | NOT TESTABLE | No browser session; no persisted OSM features. |

No retry frequency, successful result latency or processing throughput is invented. Dashboard HTML has 3 samples; health has 3. Gov API returned no measurable response. WQMIS, data.gov, import and map timings are unavailable.

### Loading architecture and latency causes

DashboardClient launches nine parallel fetches: live readings, government records, devices, alerts, reports, settings, WQMIS summary, persisted OSM infrastructure, and health. It waits on a single Promise.all barrier before parsing any body or setting state. A thrown fetch rejects the entire load. A non-OK response is tolerated except when gov, WQMIS and reports all fail. Thus a slow unrelated request can delay persisted government data. Health also adds a DB probe to every dashboard load. No government synchronization happens during ordinary dashboard load: WQMIS/data.gov sync are explicit admin paths, and dashboard OSM call reads persisted data.

WQMIS collector uses 15-second fetch timeout and up to 2 retries with 600/1200 ms pauses: calculated configured maximum is approximately 46.8 seconds for the initial page request before manual fallback. Optional district lookup can similarly consume up to 46.8 seconds if reached, though its error is swallowed. This is a code-derived ceiling, not a measurement. Overpass query timeout is 90 seconds and HTTP timeout 95 seconds, on explicit fetch. data.gov request timeout is 15 seconds, max page size 200.

**Measured slowest:** local /api/health, average 7.206 s, max 7.431 s. Government route failed. **Longest code-configured wait:** WQMIS initial report request up to ~46.8 s; not called during ordinary dashboard load. No government server duration was verified.

| Classification | Evidence |
|---|---|
| GOVERNMENT SERVER SLOWNESS | Unknown; no valid WQMIS/data.gov timing. |
| GOVERNMENT API UNAVAILABLE | data.gov cannot be tested without credentials; WQMIS external access unavailable from this runner. |
| API RATE LIMITING | Unknown; no response headers/status evidence. |
| SUPABASE QUERY PERFORMANCE | Unknown; app-to-service calls slow/fail from this runner, SQL execution time not isolated. |
| DATABASE SCHEMA/INDEXING | Major date/status/geography/identity indexes exist. No EXPLAIN or representative volume test; most tables empty. |
| BACKEND PROCESSING | Code risk: nine API routes, independent DB reads, health probe, duplicate WQMIS reads and synchronous file parsing. No CPU profile. |
| FRONTEND RENDERING | Root HTML average 334 ms; hydration/chart/map rendering not measured. Promise.all barrier is an evident delay risk. |
| NETWORK LATENCY | Dominant observed constraint in runner: health ~7.2 s and gov route failures. Runtime network egress is a plausible cause but production is unmeasured. |
| EXTERNAL CONFIGURATION MISSING | data.gov key/resource absent. |
| INEFFICIENT APPLICATION ARCHITECTURE | Dashboard barrier; long explicit sync retries; imports synchronous without progress evidence. |

### Answers to the performance questions

1. **Why slow?** Production cause is not conclusively established. The audit runner shows slow/failing DB-backed API requests, and the dashboard waits for all nine fetch promises. Explicit WQMIS sync has long retries.
2. **Are government APIs the main problem?** Not established. No valid government timing captured. Government sync does not run on normal dashboard load.
3. **Is Supabase contributing?** The app-to-Supabase path in this runner is slow/unavailable; database execution versus network cannot be distinguished.
4. **Is backend inefficient?** Fan-out and repeated DB work are code risks; measured delay cannot be separated from network. WQMIS retry delays affect admin sync only.
5. **Does the frontend make unnecessary requests?** It requests nine resources, including health and optional WQMIS/OSM/device data, and blocks visible state until fetches settle.
6. **Which operation uses most time?** Measured: health 7.1–7.4 s. Gov route failed. Configured maximum WQMIS initial fetch ~46.8 s; Overpass timeout 95 s. The latter two are not measured.
7. **What first?** Capture actual production browser waterfall and route timings; show persisted government records independently of optional API calls; remove health from critical dashboard barrier; then profile DB queries and move sync to independent scheduled work with bounded visible progress.

**Final performance verdict: INSUFFICIENT EVIDENCE.** Measured runner behavior shows an impaired app-to-Supabase path; code shows dashboard blocking and long explicit-sync timeouts. Government-source latency, hosted SQL performance and browser hydration remain unmeasured.

## Terminal Summary

* Features audited: 24
* Working features: 1 (classification logic only; no production sample)
* Partially working features: 22
* Broken features: 0 definitively established
* Missing features: 0 whole feature areas (automated WQMIS extraction and verified staff/admin operation are missing capabilities within partially working areas)
* External blockers: staff/admin accounts; data.gov.in key/resource ID; accessible WQ4 source/export; reachable WQMIS/Overpass; browser test session
* Critical security issues: 0 confirmed; 1 HIGH authorization assurance gap; MEDIUM issues documented
* Tests: 30 passed / 0 failed; lint passed; build passed; Supabase tool metadata/data read passed; local gov API failed; auth/import and external integration untestable
* Overall readiness: **NOT READY FOR PRODUCTION**
* Performance: **INSUFFICIENT EVIDENCE**
