# EcoGene Watch Implementation Report

**Updated:** 7 December 2026

**Scope:** Implementation based on the complete audit, live Supabase schema/data verification, local production HTTP probes, and automated tests. Five genuine DPCC records were preserved. The supplied official data.gov.in API key was used ephemerally for a verified JJM laboratory directory import; it is not recorded in this report or source control.

## Executive summary

The dashboard now loads government records, lab records, samples, and optional sections independently. The previously blocking shared `Promise.all()` was removed; each request has an eight-second abort bound, stale results are ignored, and individual errors are shown. The five Bawana DPCC records are preserved and now have five linked locations, five sample rows, and fifteen parameter rows. Missing district/coordinates remain missing, NIL turbidity remains SQL `NULL`, and every sample is classified `unknown`.

The live database now has role-aware policies on all 19 audited tables, no direct anonymous table privileges, and private, size/MIME-restricted upload buckets. A `staff` profile role is now permitted. Government CSV/XLSX preview and commit paths, WQ4 normalization/merge handling, binary upload signature checks, and request timing logs are implemented.

**This is not production ready.** There are still no Supabase Auth users or profiles, so positive staff/admin access, real authenticated browser uploads, and staff/admin workflow completion could not be verified. The data.gov.in JJM laboratory dataset was retrieved and persisted; deployment still needs the API key in `DATA_GOV_IN_API_KEY`. WQMIS automated sample extraction remains unavailable. The real Supabase-backed API path was verified after allowing the local server outbound access; the default sandbox path itself is blocked with `EACCES`.

## Feature status: before and after

| Feature | Before | After | Verification |
|---|---|---|---|
| Dashboard loading | Nine API calls shared one `Promise.all()` barrier | Government, lab, sample, and optional requests settle independently; per-request abort, cancellation, stale-response guard, and section errors | Built production server: `/` 200 in 162 ms; persisted-data APIs each returned 200. No browser hydration/waterfall test. |
| Government records | Five DPCC rows in `gov_water_records`, detached from relational samples | Five originals preserved; five locations, five samples, fifteen mapped parameters; stable upsert identities | Live SQL counts and joined record-by-record query; `/api/gov-data` returned all five. |
| DPCC classification | No canonical sample representation | All five samples remain `unknown`; no SAFE conclusion from partial measurements | Live join verified status, pH, TDS and NULL turbidity. |
| CSV import | Parser/persistence existed; no XLSX government upload or preview | Staff-gated CSV/XLSX preview and commit, capped at 10 MB/25,000 rows, normalized preview, duplicate result and relational mirror | Parser/unit coverage and unauthenticated 401 probe. Authenticated upload not testable without an account. |
| WQ4 import | WQ4 parsing existed; long-format rows could split one sample into multiple identities | Stable sample identity, parameter-row merging, raw-row provenance, safe sample status, archive/row bounds and explicit persistence errors | WQ4/CSV/XLSX and merge tests pass. No official live WQ4 export upload. |
| Supabase persistence | Silent partial mirror risks and duplicate-ID recovery gaps | Explicit validation/errors, source-scoped location lookup, reselection of sample IDs after duplicate-safe upsert, parameter-stage errors and idempotent retry path | Code review, build/tests and live DPCC relationships. No production WQMIS write was attempted. |
| Authentication/roles | `staff` was not allowed by the DB profile constraint; no active users | `staff` role added to constraint; session role checks accept staff/moderator/admin; admin-only operations use admin checks; no self-service privileged signup | Signed demo-session tests, live constraint query, unauthenticated imports returned 401. No positive live Auth test. |
| Table security | RLS enabled, but broad grants/public policy history and no staff role support | RLS remains on all 19; staff SELECT, admin-managed writes, profile self-read; anonymous privileges revoked from all 19 | Live `pg_policies`, RLS flags, and `has_table_privilege` checks: all 19 report anonymous SELECT/INSERT false. No staff/admin identity exists for positive access tests. |
| Storage | Buckets private but no configured size/MIME ceilings; broad `public` role policy targets | Private buckets: lab 5 MiB PDF/JPEG/PNG; reports 3 MiB JPEG/PNG/WebP; signature checks added before upload | Live bucket metadata and policies; upload signature unit test. No authenticated upload test. |
| Dashboard status | Hardware-first device connectivity KPI and misleading no-hardware status copy | KPI now reports latest available data and age; DB availability and official source status are separate; missing water evidence stays unknown | Code/build and API data verified; no visual browser/a11y run. Optional device administration remains for future telemetry. |
| Performance diagnostics | Limited timing visibility | Safe-field logs for selected DB calls, API routes, government requests, retries, and import stages; WQMIS/Overpass retry delays are bounded exponential | Local production route probes below; logs contain route/status/duration/count fields only. |

## Code changes

### Main implementation files

- Dashboard and display: `src/components/DashboardClient.jsx`, `src/components/AdminClient.jsx`, `src/components/WqmisClient.jsx`.
- APIs: government import/read/sync, WQMIS import/sync, health, session, devices, settings, lab records, reports, and new `src/app/api/water-quality/samples/route.js`.
- Data and security services: `src/lib/dataService.js`, `src/lib/supabaseDataLayer.js`, `src/lib/auth.js`, new `src/lib/sessionToken.js`, `src/lib/upload.js`, new `src/lib/performance.js`.
- Parsing/integrations: `src/lib/govData.js`, `src/lib/wqmisFileParser.js`, `src/lib/wqmisNormalizer.js`, `src/lib/wqmisService.js`, `src/lib/wqmisCollector.js`, `src/lib/overpassClient.js`, `src/lib/schemas.js`.
- Tests: `tests/auth.test.js`, `tests/govData.test.js`, `tests/validation.test.js`, `tests/wqmis.test.js`.
- Schema reference: `supabase/schema.sql` updated with the current staff/admin least-privilege overlay.

The server-side service-role credential remains server-only. Application routes continue to authorize privileged operations independently. No credentials or user identities were created.

## Database migrations and live changes

The following migrations are recorded as applied in the live Supabase project:

1. `ecogene_live_schema_security_hardening`
2. `staff_only_missing_table_policies`
3. `tighten_public_table_access`
4. `dpcc_relational_backfill_20261207`
5. `20261207_role_and_storage_access`
6. `20261207_revoke_anon_table_grants`
7. `20261207_allow_staff_profile_role`
8. `20261208_government_laboratory_directory` (new JJM lab infrastructure sync and normalized statistics tables)

Changes include `locations.station_name`, a non-destructive DPCC relational backfill, role-aware RLS policies, the staff role constraint, anonymous table privilege revocation, hardened private helper functions, and private Storage bucket limits. No tables were dropped or truncated. No existing government rows were overwritten or deleted. No Auth users/profiles were inserted.

### Live database verification

| Quantity | Verified count |
|---|---:|
| `gov_water_records` | 5 |
| `locations` | 5 |
| `water_quality_samples` | 5 |
| `water_quality_parameters` | 15 |
| DPCC sample rows with `unknown` status | 5 |
| Supabase Auth users / profiles | 0 / 0 |

For each DPCC station, SQL confirmed the original 1 July 2020 date, TDS and raw-payload pH, three parameter rows, `NULL` turbidity, blank district, null coordinates, and `unknown` sample classification. Sample-to-location and parameter-to-sample foreign keys are populated and join correctly. The government record to sample link is represented by deterministic `source_record_id` and `raw_data.gov_water_record_id`; the current schema does not enforce that cross-table link with a foreign-key constraint.

All 19 tables report RLS enabled and two policies each. Staff may select operational rows; administrators have table-management policies; audit log access is staff read/admin insert; profiles allow self-read/admin management. Anonymous table SELECT/INSERT privileges are false for all 19. Anonymous SELECT of the government table returned no rows before the privilege revocation; after revocation, anonymous table privileges are false. Direct DML probes were not run. There is no ordinary, staff, or administrator account available for authenticated role simulation.

Both Storage buckets are private. Live metadata confirms the limits and MIME lists stated above. Staff can read, administrators can manage through authenticated Storage policies. Service-role API routes bypass RLS by design and perform their own route-level authorization.

## Import and government integrations

### Government CSV/XLSX

The administration flow now exposes file preview and separate commit. CSV and XLSX are accepted; the parser requires identifiable station/date and at least one supported numeric measurement. Preview shows normalized values and skipped-row warnings. Commit performs duplicate-safe government upserts, relational mapping, and an audit-history event. XLSX archive expansion is bounded to 64 MiB/5,000 entries and imports to 25,000 rows. Upload byte limits are 10 MiB. Repeated identities are deduplicated by source agency/station/date.

The API now rejects unauthenticated imports with HTTP 401. A positive browser upload was not performed: there are no staff accounts. CSV/XLSX parser tests pass, but no real file was written to the live database in this verification.

### JJM WQMIS

WQ4 remains the supported sample import. WQ1–WQ6 names are not represented as complete automated integrations. The collector still cannot reliably extract sample-level data from the live portal and directs staff to official WQ4 CSV/Excel exports. WQ4 long-format parameter rows are grouped on report/location/sample/date/lab identity, and headings/summary rows without measurements are rejected. Import history and stage errors are retained by the existing service path. Persistence across raw, normalized, government mirror and relational tables is not a single transaction; failures now surface and the unique identities support an idempotent retry, but a partial stage may remain until retried.

Unauthenticated WQMIS import returned 401. No authenticated upload or live government response was tested. Binary XLSX, HTML Excel, missing-parameter handling, safe-classification rules, stable sample grouping, malformed ZIP rejection and dedupe are unit-tested.

### data.gov.in

The specified JJM laboratory dataset was retrieved from the official API using a process-scoped `DATA_GOV_IN_API_KEY`. The resource ID is `99fa324c-86e8-474d-83c7-f9cf89103dbb`. No key value is stored in source or this report. The API returned 35 records in one page: 34 State/UT rows and one aggregate `Total` row. The aggregate is preserved in raw response history and excluded from State/UT inserts. Verified fields are `sl__no_`, `state_ut`, four drinking-water laboratory category counts plus a total, and four accredited/recognized laboratory category counts plus a total. No district-level individual laboratory identities or geographic coordinates are provided. API title/resource validation, pagination, nonnegative integer parsing, null preservation, duplicate State/UT rejection and summary-row handling are implemented.

Two production sync runs are recorded: first run inserted 34 State/UT rows (0 rejected); second run inserted 0 and updated the same 34, leaving exactly 34 rows for the resource/reporting date. Both report 2,870 laboratories and 1,707 accredited/recognized laboratories. API `total` and received count were both 35. State-level missing values remain NULL; they are not coerced to zero. The raw API response pages and dataset metadata are retained in `government_lab_syncs`; normalized source rows retain the original row JSON in `government_lab_statistics.raw_record`.

The dataset is stored in dedicated `government_lab_syncs` and `government_lab_statistics` tables because `lab_records` represents tested samples and requires measurement fields. This directory data is never written as a water-quality measurement and does not affect sample classifications. RLS is enabled on both new tables; direct anon table privileges are revoked; staff can read and administrators can manage through role policies. The server-side GET API returned HTTP 200 in 1,488 ms and exposed 34 records with totals 2,870/1,707 and reporting date 2026-02-04. The unauthenticated sync POST returned 401. A positive staff-triggered browser sync is not testable until an approved staff account exists.

## Authentication provisioning

The sign-in/session routes and role gates are implemented, including staff, moderator and administrator roles. Login rejects accounts without an authorized profile; logout uses Supabase Auth sign-out; demo session signatures and expiry are unit-tested. No public route grants staff/admin privileges.

The project owner must provision approved identities:

1. Invite the approved email in Supabase Auth. The existing `on_auth_user_created` trigger creates a `viewer` profile.
2. After the invitee has accepted, use the Supabase SQL editor with an owner-level session to promote exactly that identity. For staff, run the statement below; for the administrator, replace `'staff'` with `'admin'`. Confirm exactly one returned row.

   ```sql
   UPDATE public.profiles AS p
   SET role = 'staff'
   FROM auth.users AS u
   WHERE p.id = u.id
     AND lower(u.email) = lower('approved@example.org')
   RETURNING p.id, p.email, p.role;
   ```

3. Have each user sign in, then verify staff import access, denial of admin-only actions to staff, and admin access using the actual accounts.

No credentials were invented. Until this is done, browser-based staff imports and positive role behavior remain unverified.

## Performance verification

Single local production-server measurements were taken after permitting outbound Supabase connectivity. These are individual observations, not averages or production SLOs:

| Operation | HTTP | Elapsed | Result |
|---|---:|---:|---|
| Initial `/` HTML | 200 | 162 ms | 31,007 bytes; local server response only, not browser hydration. |
| `GET /api/gov-data?limit=48` | 200 | 1,473 ms | Returned all five persisted government rows. A subsequent request was 346 ms in server timing logs. |
| `GET /api/water-quality/samples?limit=20` | 200 | 268 ms | Returned five samples and fifteen joined parameters. |
| `GET /api/health` | 200 | 275 ms | Supabase connected. Server DB probe log was 236 ms. |
| Unauthenticated government/WQMIS import | 401 / 401 | 285 / 121 ms | Access rejected before import. |

Without outbound network permission, the same local app’s Supabase-backed APIs failed after 7.06–7.35 seconds with `EACCES`; `/api/health` returned HTTP 200 but reported the probe failure. With outbound access, Supabase connectivity and read APIs succeeded. This isolates that observed 7-second delay to the restricted runner’s network path, not demonstrated SQL slowness. The Supabase HTTP duration includes network time; server-side SQL execution was not separately measured.

Dashboard API fan-out remains broad, but every request is independent and optional failures cannot reject or delay government record state updates. Browser waterfall/hydration, visual section timing, imports throughput, WQMIS/data.gov/Overpass response time, and production p50/p95 are unmeasured. The application does not download government reports during ordinary dashboard load.

## Security and data-quality notes

- Service-role key is used only server-side; no secret values were emitted in logs or the report.
- RLS is enabled on all 19 audited tables; anon privileges were removed. Staff/admin policy outcomes are based on `profiles.role`.
- Direct non-admin writes are denied by policy, including staff writes; application mutations use server endpoints with explicit role checks.
- Lab/report upload endpoints validate declared MIME, byte count, and file signature. Database Storage limits are also set. Multipart parsing reads the request before route-level size validation, so a deployment-level request-body limit is still recommended to bound pre-validation memory use.
- XLSX structure/expanded-size and row-count limits are implemented and malformed archive coverage added. No dependency vulnerability scan was run.
- Audit-log insert failures are not transactionally coupled to data import persistence. Government file import attempts an audit event after data writes; the cross-table pipeline is retryable but not atomic.
- No coordinate/geocoding inference was added. The DPCC records are not mappable without verified district/coordinates. OSM retrieval was not tested against an external endpoint.
- Demo data remains separate and labeled simulated. Physical sensor/ESP32 data is optional and not required to display government records.

## Tests and verification results

| Check | Result |
|---|---|
| `npm.cmd test` | PASS: 38 tests, 10 suites, 0 failures. |
| `npm.cmd run lint` | PASS: exit 0, no warnings. |
| `npm.cmd run build` | PASS: Next.js 16.5.0, 38 static pages, API route manifest generated. |
| Supabase live metadata/data | PASS: RLS/policies/grants/buckets and DPCC relationships queried. |
| Production local API connectivity | PASS with outbound permission: government, samples, health HTTP 200. |
| Unauthenticated import security | PASS: government and WQmis import return 401. |
| Authenticated import/browser workflow | NOT TESTABLE: no Auth user/profile. |
| Positive RLS staff/admin matrix | NOT TESTABLE: no identities; policy and grant metadata inspected. |
| Government live integration | PASS for the configured JJM laboratory directory: 35 API rows, 34 persisted State/UT rows, idempotent rerun; WQMIS source/export unavailable. |
| Browser visual/accessibility/waterfall | NOT RUN: no browser test session. |
| `npm ci` | NOT rerun; installed dependencies were used. Earlier audit recorded a locked-file EPERM on Windows. |

No live test rows were inserted, updated or deleted. No duplicate-import write was issued to production.

## Remaining work and blockers

1. Provision approved Auth users and run positive staff/admin authorization and real browser upload tests.
2. Configure and verify official data.gov.in key/resource ID.
3. Obtain official WQ4 exports for authenticated import verification; automated sample extraction remains incomplete.
4. Decide whether to add an enforced foreign key from government records to relational samples; currently the mapping uses a stable source key plus raw payload reference.
5. Consider transactional import RPC/compensation strategy; current cross-table writes are explicit and retryable but may partially persist after a later-stage failure.
6. Add hosted browser performance/accessibility tests, request-body limits at the deployment edge, and production p50/p95 monitoring.
7. Populate verified locations/coordinates only from authoritative sources before claiming geographic coverage. Review analytics/report totals against relational measurements after broader real data imports.

## Readiness verdict

**PARTIALLY FUNCTIONAL — NOT PRODUCTION READY.** Dashboard and Supabase persistence paths now retrieve and display the five preserved DPCC rows; their relational mappings and RLS posture were independently verified. Code/build/unit evidence does not establish the unavailable staff workflow, government-source integrations, production runtime performance, or a complete geographic/analytics pipeline. External identity provisioning and government source configuration remain necessary.
