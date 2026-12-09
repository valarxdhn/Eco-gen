# EcoGene Watch Supabase access repair

**Project** `ytbzwvtcptjdswrgumyz`<br>
**Verification date** 8 December 2026 (Asia/Kolkata)

The live project intentionally denies direct anonymous table access. Dated government measurements remain available through selected fields in the EcoGene Watch server API. Staff records, attachments, and internal telemetry use separate authorized paths.

## 1. Root causes and request paths

The read-only baseline used the current configured Supabase project. Its publishable key failed the direct table probes with HTTP 401 and PostgreSQL `42501`. The completely separate server secret successfully read every affected table. This reproduces the reported WQMIS error for an anonymous database query and establishes that the current table grants do not need to be loosened. The historical deployment credentials were unavailable, so this audit cannot establish which credential an earlier failing deployment used. Previously, the application accepted any nonempty server-key environment value and reported many PostgreSQL permission errors as RLS policy denials. It also used a local demo store when live configuration was incomplete along several read paths.

| Reported section | Query that serves the section | Repair |
|---|---|---|
| WQMIS normalized records | `GET /api/wqmis/records` → `listWqmisRecords` → `wqmis_normalized_records`, with optional sync history | Read only approved JJM source rows through the verified server credential. Select published measurement and geography fields. Return a limited sync summary with no raw data, notes, uploader details or import errors. |
| Analytics readings | `GET /api/readings` → `listGovRecords` / `listReadings` → `gov_water_records` / `sensor_readings` | Public requests read government records without depending on telemetry. Staff scope is required for private telemetry. Analytics defaults to historical results and no longer computes a zero from a null measurement. |
| Alerts | `GET /api/alerts` → `alerts`; internal correlation used to load `alerts`, `community_reports`, `devices`, and `lab_records` together | Serve only administrator-approved water-quality alert summaries publicly. Hardware faults, device information and internal explanations stay private. Require staff sign-in for internal alerts and correlations, and admin authorization to change alert status or publication. |
| Community reports | `GET /api/reports` → `community_reports` | Default access returns a curated category/month summary only when an administrator explicitly approves a resolved report. Staff can read full submissions. An administrator can moderate, publish or withdraw. A submission response includes only its ID and status. |
| Laboratory and official data | The laboratory page loaded `/api/lab-records` and `/api/gov-data` as one combined operation. `lab_records` previously returned full rows through the server client. | Load each section independently. Public visitors receive a notice that private laboratory records require staff access. Official records and JJM laboratory statistics remain public. The projection excludes private laboratory references and document paths. |
| Generic database RLS diagnostic | `classifyDatabaseError` grouped grants and policy errors under one RLS label. The health endpoint grouped failed probes under missing schema. | Classify explicit policy, grant, connection and missing-schema errors separately, using safe messages. Validate privileged credential type before any service-role query. A publishable credential cannot be mistaken for a server secret. |

## 2. Database security and migration

The audit compared repository migration files with the hosted migration ledger before the change. Local files use hand-authored date/name prefixes and hosted MCP entries use execution-time versions, so filenames alone do not match the live ledger. The hosted entries included the earlier role/Storage changes, anonymous grant revocation and the groundwater pilot. No old migrations were reapplied.

`supabase/migrations/20261210_explicit_public_incident_approval.sql` was applied as `explicit_public_incident_approval`. It adds a default-false `publicly_approved` column to `alerts` and `community_reports`. Check constraints enforce supported alert types and resolved report status. Existing content is private by default, with no rows selected for publication by the migration.

**Policy and grant inventory.** All 22 public tables were checked. Anonymous direct SELECT, INSERT, UPDATE and DELETE grants remain absent. Staff and admin policy predicates remain based on the live `profiles.role` and current `auth.uid()`. The table inventory by policy shape is:

- Staff SELECT and admin management policies for `alerts`, `community_reports`, `devices`, `gov_water_records`, `government_lab_statistics`, `government_lab_syncs`, `iot_sensor_readings`, `lab_records`, `locations`, `osm_water_infrastructure`, `sensor_readings`, `sync_logs`, `threshold_settings`, `water_quality_samples`, `water_quality_parameters`, `wqmis_failed_imports`, `wqmis_normalized_records`, `wqmis_raw_records`, and `wqmis_sync_history`. The direct authenticated grants on the government-record and WQMIS normalized tables remain SELECT-only. Staff imports retain their explicitly authorized server endpoints.
- `profiles` allows an authenticated user to read their own profile and administrators to manage profiles. `audit_logs` has staff read and admin insert policies. `groundwater_level_observations` has staff read only for authenticated users.
- No public views were found. The existing `import_nwdp_groundwater` is security invoker and service-role only. Existing private role helpers are fixed-search-path, authenticated-executable definitions reading the canonical profile. The existing Auth profile trigger and automatic RLS trigger were inspected. No new security definer functions were created.
- `lab-documents` and `community-report-images` remain private buckets. Their policies allow staff read and administrator management. Public API responses omit document and image paths. The consented public report submission flow uses a bounded server-side write and creates a private submission.

Three publication designs were considered. Anonymous grants on the original tables would make more fields reachable. An invoker view would still need underlying caller grants and policies. The existing server API can enforce both row scope and small response projections without extending underlying grants, so that architecture was retained. [Supabase API security guide](https://supabase.com/docs/guides/api/securing-your-api)

## 3. Authentication and application access

- Browsers call relative Next.js routes and do not instantiate a Supabase database client. The public routes query known sources using a server secret with no user session detection, persistence or refresh. Public JSON and CSV share the same authorization and row selection. The server reports a configuration error for an absent or wrongly typed server key. A valid-looking secret is still authenticated by Supabase.
- The session client uses the project publishable key and request cookies. Sign-in validates the actual Auth identity and reads the user's own profile with the signed-in client and RLS. Later staff requests use `auth.getUser()` and the same profile lookup. Sign-out uses Supabase Auth in live mode. The Administration login accepts staff, moderator and administrator profiles only. Ordinary visitors can use public routes regardless of user account.
- The live `on_auth_user_created` trigger already inserts a `viewer` profile and never reads user metadata for role assignment. An owner-approved identity must be promoted independently from an administrative channel. No Auth users or profiles were created for this repair.
- Private read routes require staff access. Administrative alert/report updates, laboratory verification, settings and device changes require the administrator role. Government data import and authorized operational staff functions retain their existing staff gates. Device ingest has its own device authentication. Internal incident correlations are staff-only.
- Live mode is the default. Development demo access requires explicit opt-in. Missing live configuration no longer substitutes demo data on the affected public reads. The dashboard loads sections independently and surfaces API failures. Reading a restricted scope has a sign-in message, while an empty approved-public list is a normal outcome.

## 4. Verification and remaining scope

| Check | Observed result |
|---|---|
| Supabase direct anonymous requests | HTTP 401 and PostgreSQL `42501` on all 12 probed protected tables. An UPDATE with an impossible predicate was also rejected with the same result. |
| Before and after database comparison | All 22 tables had the same RLS flags, policy definitions and SELECT/INSERT/UPDATE/DELETE grants for `anon`, `authenticated` and `service_role`. |
| Authenticated PostgreSQL role simulation | An authenticated claim with no matching profile returned false from both role helpers and exposed zero profile, WQMIS, report, lab and private bucket object rows. |
| Production build against live Supabase | The public government and analytics routes returned 11 records, WQMIS returned nine, the sample route counted 134 approved-source samples and the laboratory directory returned 34 State/UT entries. Groundwater returned 120 level observations and 120 chemistry samples. No private fields were present in the public responses checked. |
| Public incidents and private scopes | Public alert and report lists returned HTTP 200 with no approved records. Anonymous staff-scope requests, audit logs, internal correlations and WQMIS history returned 401. Anonymous alert/report updates returned 403 and lab verification returned 401. |
| Public CSV and page responses | The public CSV contained 11 official rows. The signed-out session and logout path, malformed sign-in request and six page HTTP responses were checked. No configured service-role secret was found in generated browser assets. |
| Automated checks | 48 tests passed. ESLint and the production build passed. Interactive browser verification was interrupted. |

The live project started with zero Supabase Auth users and zero profiles. Real positive sign-in, signed-in cookie persistence, sign-out and live staff/admin publication were not testable using approved accounts. A PostgreSQL role check is distinct from an actual signed Supabase session. The next full role check needs an approved viewer, staff and administrator in the project or a separate production-like test instance. Do not supply passwords in an issue, chat or report.

No hosted Next.js deployment or environment settings were changed. The source changes must be running in the target deployment for its users to see the repaired API behavior.

The already-running local process on port 3000 reported `missing_env`. The repaired production build was started separately on port 3001 and reported `connected`. Its public dashboard returned HTTP 200 and served the verified WQMIS, government record and laboratory directory counts above.
