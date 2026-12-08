# EcoGene Watch remediation results

8 December 2026. **Partially working — external dependencies remain.** Public pages can display genuine historical measurements from the configured Supabase project. Automated acquisition of fresh records from both government providers remains unverified. Counts below describe the database at verification time.

## What caused the live warning

The app could reach Supabase while public readers lacked access to the underlying tables. The public UI, privileged schema checks and government collectors needed different permissions and different definitions of success. In particular, loading the WQMIS report directory did not establish that a collector had extracted any samples. The OGD integration also lacked a configured key and resource.

## Changes and evidence

| Area | Files and outcome |
| --- | --- |
| Database and permissions | Eleven incremental December 8 migrations under `supabase/migrations/` were applied to the configured project. Limited public views expose approved fields. RLS protects underlying tables. The catalog reported zero public tables on which the authenticated role has TRUNCATE. The baseline in `supabase/bootstrap/` and `bootstrap.psql` targets new installations. |
| Health and authorization | `src/app/api/health/route.js`, `src/lib/serviceSchema.json`, `src/lib/supabase.js`, `auth.js`, `staffList.js` and `src/proxy.js` cover public versus privileged clients, schema probes, source availability, sync evidence, role checks and origin checks. |
| Government imports | `src/lib/govData.js`, `wqmisCollector.js`, `wqmisFileParser.js`, `wqmisNormalizer.js`, `wqmisService.js` and the government/WQMIS API routes handle official exports, filters, pagination, provenance, invalid records and duplicate identity. Accepted batches use transactional database functions. The historical DPCC CSV replay counted five duplicates and zero inserts. |
| Dashboard and reporting | Changes under `src/components/`, `src/lib/dataService.js` and the public API routes expose persisted records, source-specific errors and empty states. Analytics queries can page across sources. Laboratory summaries and groundwater levels retain their own labels. Map pins require coordinates. |
| Inputs and side effects | `src/lib/upload.js`, `rateLimit.js`, `notifications.js` and the submission/ingest handlers contain the upload, throttling, retry and error handling changes. The optional firmware was updated for clock handling. Physical hardware is outside this software-only verification. |

## Executed checks

- Chromium loaded the dashboard, analytics, laboratory records, WQMIS, map and admin sign-in pages. The five data pages returned their expected data requests. No uncaught page error was observed during these checks. A scan of all 41 built public assets found zero matches for the configured service-role key.
- In the isolated PostgreSQL bootstrap, the viewer, staff, moderator and admin profiles could each read their own profile. The staff and admin predicates returned the expected result for each role. Live sign-in with an authorized staff user still requires a provisioned account.

- Unit suite passed 30 tests across eight suites, including CSV and binary XLSX parsing, normalization, duplicate identity and explicit demo selection. Production build and ESLint passed.
- Public API checks found 11 government measurements, nine normalized WQMIS records, 34 laboratory summaries and five groundwater stations with coordinates. These datasets can overlap and should not be added into a sample total. Anonymous staff and audit requests returned 401. Invalid date filters returned 400. Run `node scripts/verify-public-api.js` against the local production server to repeat these checks.
- `tests/sql/official_imports.sql` exercised the deployed function definitions against temporary database tables with official observations. Insert, replay and relational checks passed, then the transaction rolled back. This isolates test writes from published observations.
- A blank embedded PostgreSQL instance applied the baseline, configuration seed and all eleven migrations in order with minimal Auth and Storage schema stubs. A restore drill on a separately provisioned Supabase project remains outstanding.
- WQMIS report checks for Karnataka, 2025–26 found no importable rows. WQ1–WQ5 required official exports and WQ6 failed to return usable data. Availability can change by report, geography and date. A current FTK or laboratory record-level feed has not been established.

## Configuration and outstanding verification

Public Supabase access requires `NEXT_PUBLIC_SUPABASE_URL` and either `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Privileged operations require the server-only `SUPABASE_SERVICE_ROLE_KEY`. The Supabase project API settings supply these values. Set `NEXT_PUBLIC_APP_DATA_MODE=live` for live use.

Supply `DATA_GOV_IN_API_KEY` from an OGD account and `DATA_GOV_IN_DEFAULT_RESOURCE_ID` from the chosen dataset's API details. Both belong in server configuration. Verify that the resource contains compatible water-quality measurement fields. Until then the data.gov.in service reports `CONFIGURATION_MISSING`. For WQMIS use the official CSV/XLSX workflow in the README while automatic extraction is unavailable.

A trusted project owner must provision an authenticated administrator before an interactive privileged import, staff-role matrix and authenticated browser workflow can be verified. No role was assigned during testing. Also outstanding are an all-providers-connected run, a hosted staging restore, representative load tests, and operator validation of any enabled schedules or notifications. Reference limits require subject-matter review before any water-safety interpretation.

See `.env.example` and the README for optional settings and restart instructions. The five audit documents in this directory are historical findings from before the remediation.
