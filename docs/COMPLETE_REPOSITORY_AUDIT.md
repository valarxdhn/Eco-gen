# EcoGene Watch · production deployment audit

**8 December 2026 · PARTIALLY FUNCTIONAL · release approval withheld.**

The rebuilt app serves all 12 pages. Its public records, analytics, alerts, laboratory and reports APIs fail against the configured project. The DB contains data and the service credential can query it. Anonymous table reads are forbidden by the deployed security model, while the app uses an anonymous base-table client for public and staff-facing listings. This is the immediate production blocker. A second release gate is measurement interpretation: the parser labelled a single pH measurement “safe” and “not detected” bacteriology “contaminated” in isolated tests.

This is a read-only audit of the current working tree, including uncommitted code. The five files in docs/ are its only deliverables. Build output and tests ran in temporary copies. No existing database row, environment file, security policy, dependency, commit or application file was intentionally changed. No production report, upload, login, sync, telemetry event, or external notification was submitted.

**Evidence conventions.** Verified means an operation was executed on this date, with the result recorded below. Code observations describe the inspected implementation. Risks describe effects that require a particular input or deployment. Earlier successful imports establish historical capability only. For unresolved evidence: **NOT VERIFIED — REQUIRES RUNTIME / DATABASE / EXTERNAL SOURCE ACCESS**.

[Bug and risk register](BUG_AND_RISK_REGISTER.md) · [Database dictionary, constraints, privileges and policies](SUPABASE_DATABASE_AUDIT.md) · [Official sources and normalization](DATA_SOURCE_AUDIT.md) · [Prioritized implementation roadmap](IMPLEMENTATION_ROADMAP.md)

## Checkout and architecture

Local branch fix/audit-and-real-data-flow tracked origin/fix/audit-and-real-data-flow. HEAD 53d1ded “Initial commit: EcoGene Watch”; preceding de7e59e “Initial commit from Create Next App”. Fetch/push remote https://github.com/valarxdhn/Eco-gen.git. Local tracking state was inspected without fetch or reset. Remote head freshness is unverified.

Existing modified files and untracked inputs, captured separately from the audit documents:

```text
.env.example
docs/history/ECOGENE_WATCH_IMPLEMENTATION_REPORT.md
README.md
package-lock.json
package.json
src/app/api/auth/session/route.js
src/app/api/gov-data/import/route.js
src/app/api/gov-data/sync/route.js
src/app/api/health/route.js
src/app/api/wqmis/import/route.js
src/app/api/wqmis/records/route.js
src/components/AdminClient.jsx
src/components/AnalyticsClient.jsx
src/components/AppShell.jsx
src/components/DashboardClient.jsx
src/components/WaterTrendChart.jsx
src/lib/auth.js
src/lib/dataService.js
src/lib/demoStore.js
src/lib/govData.js
src/lib/osmService.js
src/lib/schemas.js
src/lib/supabase.js
src/lib/supabaseDataLayer.js
src/lib/wqmisCollector.js
src/lib/wqmisNormalizer.js
src/lib/wqmisService.js
tests/demo.test.js
tests/osm.test.js
tests/wqmis.test.js
.github/workflows/ci.yml
data/official/dpcc-bawana-2020-07-01.csv
src/lib/serviceSchema.json
```

| Area | Responsibility and audit observations |
|---|---|
| Root package/config | Next 16.5.0 App Router, React 19.3.1, JavaScript ESM, Tailwind 4.3.3, ESLint 10, Node test runner. next.config.mjs, jsconfig.json, eslint.config.mjs and components.json configure build/import aliases and UI. package.json, lockfile and installed tree agreed on top-level dependencies. |
| src/app | Static page entry points and shared layout/globals; 22 route files under api handle HTTP. No separate worker service in this checkout. |
| src/components and ui | Client-owned loaders, filters, charts, map, forms and administrative actions; Leaflet 1.9.4 directly, Recharts 3.11.3. AppShell handles navigation/language/PWA. WaterTrendChart renders measurement series; StatusBadges and DisclaimerBanner communicate provenance/limitations. |
| src/context and src/lib/i18n.js | Client language selection and translations. Tests compare EN/KN/HI keys. This does not establish translated scientific accuracy. |
| src/lib | Supabase SSR and restricted-role clients; dataService, supabaseDataLayer, wqmisService and osmService implement separate data access paths. govData/wqmisCollector/wqmisFileParser/wqmisNormalizer/overpassClient perform collection and transformation. schemas/upload validate input; auth/rateLimit provide gates; csv, correlation, anomaly, deviceStatus, notifications, format and utils supply domain/UI helpers. |
| src/data/demo and .data | Explicit example collections and optional local persistence. demoStore blocks implicit live fallback. Guarding the store does not isolate uploads/auditing (EW-24). |
| supabase | Two bootstrap SQL files and six migration/verification files. Actual DB diverges. Full column inventory and predicates in companion report. |
| data/official | Historical DPCC source transcription. Raw and normalized evidence must retain source dates. |
| firmware, scripts | ESP32 prototype plus a live ingest exerciser. The exerciser can submit data and was excluded. No hardware build/toolchain or physical delivery validated. |
| public | PWA manifest/worker, icons and template SVGs. sw.js caches a small shell and explicitly skips API requests. Offline pages therefore do not imply cached live measurements. |
| tests, .github/workflows | Seven JS test files; eight suites. Untracked CI workflow runs npm ci, lint, tests, build on Node 22. It does not provision a disposable database or assert role policies. |
| Documentation and agent metadata | README covers setup, official data, auth, deployment and local checks. Implementation and demo reports are snapshots. AGENTS.md, .agents and skills-lock.json guide development. .gitignore excludes local secrets. node_modules and .next are generated/dependency directories, outside authored source scope. |

**Read path.** Page → client component fetch → Next route → service → Supabase Data API. Authentication uses an SSR cookie client and getUser; profile role is checked server-side. Routine lists independently construct publicReadClient without the session, even if a user is signed in. No separate browser admin client was found. Administrative writes use service credentials. Public report creation is an intentional privileged server write with validation and throttling.

**Write path.** Staff upload/collector → parser → normalization → deduplication → raw/normalized/wide/relational persistence as applicable → history/audit. IoT uses hashed device keys, per-device calibration offsets and threshold evaluation. The situation brief and incident correlations derive from deterministic code; no model-backed AI integration was identified.

**Maintenance.** Reference searches found only the declaration of getDashboardData in src/lib/dataProvider.js. The dashboard assembles its own requests. Several relational read helpers including fetchParameterResults have no identified app caller; the same module's relational ingestion helper is used. No references from app/scripts/public text to template next.svg, vercel.svg, globe.svg, file.svg or window.svg were found. Direct pg use was not found in those consumers; this is a dependency-review candidate. Successful production compilation found no unresolved compiled imports. No module should be deleted solely on this evidence.

## Feature verification

| Feature | Frontend | Backend | Database | External source | Actual status | Evidence |
|---|---|---|---|---|---|---|
| Dashboard | Static shell 200; panels fetched on client | Multiple public GETs fail | Official rows exist | WQMIS index accessible | BROKEN | /api/gov-data, /api/reports and /api/wqmis/records returned 500 |
| Water-quality records | Monitor and list routes serve HTML | Public listing denied | 11 wide government records; 134 relational samples | Historical records | PARTIALLY WORKING | Catalog counts vs failed public GET |
| Government data | Admin importer and lab list | OGD key missing; parser tested | DPCC 5, JJM mirrors 6 | DPCC CSV/PDF, WQMIS, OGD | PARTIALLY WORKING | Two parser tests pass; sample retrieval fails |
| WQMIS synchronization | Admin console and bulk import UI | Report and district fetch only verified | 9 raw, 9 normalized; two historical manual runs | WQ1–5 fallback; WQ6 failed | PARTIALLY WORKING | Direct collector across six report types |
| Laboratory information | Lab page returns 200 | /api/lab-records returns 500 | 0 individual staff entries; 34 official state/UT totals in separate table | Official aggregate snapshot | BROKEN | No reader for government_lab_statistics |
| Analytics | Page, charts, filter UI | Both readings branches returned 500 | Measurement rows available | Imported government data | BROKEN | Page-local summary calculation and API failures |
| Alerts | List/actions implemented | GET 500 | 0 alerts | Notification providers optional | BROKEN | Anomaly and cooldown unit tests pass; no live alert path verified |
| Community reports | Form, offline queue | GET 500, POST/PATCH unexercised | 0 reports; private image bucket | User submission | PARTIALLY WORKING | Public list broken, validator tests pass |
| Map infrastructure | Leaflet layer and clustering | List 500 | 0 OSM rows | Tiles/Overpass | PARTIALLY WORKING | Geographic parser/dedup tests passed; actual render unverified |
| Authentication | Login UI | Anonymous session 200; staff guard 401 | Profiles empty | Supabase Auth | PARTIALLY WORKING | Protected history and logs rejected guest; successful staff login unverified |
| Admin controls | Admin page 200 | Staff-side actions require profile | No profiles | Supabase, configured sources | NOT VERIFIED | No privileged session or live mutation |
| IoT ingestion | Device UI; production handler | Key and batch path in code; public prereads denied | 0 devices or telemetry | ESP32 unavailable | NOT VERIFIED | Fixture/schema tests only |
| Historical data | Export and date inputs | Valid dates cannot access measurements | Dated DPCC and JJM data persist | Archived records | PARTIALLY WORKING | Invalid date 400; actual export with data unverified |
| Search/filtering | WQMIS geography, analytics source/date/page | Optional predicates and caps | Public data hidden | Dataset-specific | PARTIALLY WORKING | Date validation passed; populated search and pagination blocked |
| Situation brief | /brief HTML served | Derives counts from four APIs | Public reads denied | No AI provider | PARTIALLY WORKING | Failed HTTP treated as empty in loadBrief |
| AI-assisted insight service | No identified model-backed flow | No identified model route | — | No model connector | NOT IMPLEMENTED | Brief/correlation are deterministic |
| Demo separation | Fixtures and mode labels | Production forces live; some side effects escape in mixed dev configuration | No demo writes exercised | Local fixture tests | PARTIALLY WORKING | Demo tests pass; EW-24 |
| Education/localization | /education HTML 200; EN/KN/HI | Static content | — | — | PARTIALLY WORKING | Translation-key parity passed; interactive layout unverified |

### Frontend reliability and performance

- DashboardClient.loadDashboard fetches seven independent endpoints together. A rejected network request skips all processing. HTTP errors resolve normally; a combined three-route condition can throw before the health result is processed. Other partial HTTP failures can retain stale state. This is directly relevant to today’s failures.
- AnalyticsClient.loadReadings retains old data on fetch failure. Debouncing start with setTimeout does not cancel an already-running request when filters change. Dates use UTC day boundaries. Pagination and export use different caps; the page calculates statistics on its own 15 returned rows.
- MonitoringClient, LabRecordsClient, AlertsClient, DevicesClient, RiskMapWrapper and AdminClient also group independent requests. Read failures affect pages sharing these services. WqmisClient offers geography, parameter, dates, pagination and upload preview. Data is filtered again and aggregated in JS across up to 20,000 DB rows per list request. No latency/load claims were validated.
- ReportsClient supports offline queue/retry and listeners are removed on cleanup. Missing idempotency can duplicate an acknowledged-late submission. Approval and attachment lifecycle need end-to-end testing. Error/success presentation, modals and notifications were not visually certified.
- RiskMapInner creates a single Leaflet map, disconnects the ResizeObserver and removes the map on cleanup, uses attributed OSM tiles, groups nearby pins on a zoom-dependent grid, and rebuilds markers on selection/zoom. The initial center is in Karnataka. An empty layer needs a separate unavailable state. No administrative boundary overlay was established. A feature's geographic association cannot establish water quality.
- Shell has a mobile menu, language buttons and accessibility labels. Real narrow-screen behavior, focus order, keyboard-only workflows, contrast, hydration/console output, chart rendering and tile rendering remain unverified. Browser opening timed out twice. Successful page HTTP responses are counted only as shell availability.

## API inventory

Each path maps directly to src/app/api/<path>/route.js. Staff below means the actual server gate accepts admin or moderator. “Public” describes who can invoke the route. It does not imply the downstream query succeeds. Write contracts are reported from source. Each method’s successful live write remains unverified.

| Path under /api | Method and purpose | Access in live mode | Input validation | Tables or external services | Success body or format | Runtime result / error behavior |
|---|---|---|---|---|---|---|
| /alerts | GET list | Public | status, numeric limit upper cap | alerts | success, alerts | BROKEN 500 rls_denied |
| /alerts | PATCH change status | Staff gate | AlertUpdateSchema | alerts, audit_logs | alert | NOT VERIFIED; 400/401/404 |
| /audit-logs | GET history | Staff | no input | audit_logs | logs | PARTIALLY WORKING; anonymous 401, staff untested |
| /auth/session | GET identity | Public | cookie session | Supabase Auth, profiles | authenticated, role, email, mode, demo | VERIFIED WORKING for anonymous viewer, HTTP 200 |
| /auth/session | POST login | Public; account needs permitted profile | LoginSchema email/password | Supabase password grant, profiles | authenticated, role/email | NOT VERIFIED for success; 400/401/403/503 branches |
| /auth/session | DELETE logout | Current cookie context | none | Supabase signOut, demo cookie removal | authenticated:false, role | NOT VERIFIED |
| /correlations | GET nearby-in-time incident associations | Public | fixed 48h window | community_reports, alerts, devices, lab_records | correlations | BROKEN 500 when any input fails |
| /devices | GET registry | Public | no input; selected fields | devices | devices | BROKEN 500 |
| /devices | POST register | Staff | DeviceCreateSchema | devices, audit_logs; server-generated key | device, rawApiKey (one-time) | NOT VERIFIED; 400/401 |
| /devices | PATCH update/rotate | Staff | DeviceUpdateSchema | devices, audit_logs | device, optional rawApiKey | NOT VERIFIED; 400/401/404 |
| /gov-data | GET official records | Public | agency, dates, numeric page/limit | gov_water_records | records,total,page,limit | BROKEN 500 rls_denied |
| /gov-data/import | POST import | Staff | multipart CSV/XLS/XLSX or JSON CSV; parser, file limit | gov_water_records, audit_logs; SheetJS | ok, source_agency,totalRows,skippedRows,warnings,insertedCount,duplicateCount | NOT VERIFIED live write; 201,400,401,500 |
| /gov-data/sync | POST OGD page | Staff | GovSyncRequestSchema | data.gov.in, gov_water_records, audit_logs | ok,rawTotal,skippedCount,insertedCount,duplicateCount | NOT VERIFIED; missing key 503; upstream/storage 502 |
| /health | GET probes | Public | none | schema checklist, public and service clients, WQMIS index, OGD, sync_logs | ok,appDataMode,database,services,schema,checkedAt | PARTIALLY WORKING 200; EW-09 |
| /ingest | POST telemetry | Device secret, active device | IngestPayloadSchema; max 100; IP throttle | devices,sensor_readings,alerts,threshold_settings; optional webhook/email | ok,device_id,data_source, counts/readings/alerts | NOT VERIFIED end-to-end; 400/401/403/429/500; denied prerequisite reads |
| /lab-records | GET tests | Public | none | lab_records | records | BROKEN 500 rls_denied |
| /lab-records | POST add | Staff | LabRecordCreateSchema; MIME/size | lab_records, private Storage, audit_logs | record | NOT VERIFIED; 201 or validation/upload errors |
| /lab-records | PATCH verify | Staff | LabRecordVerifySchema | lab_records,audit_logs | record | NOT VERIFIED; 400/401/404 |
| /osm/fetch | POST preview | Staff | bbox + category schema | Overpass mirrors | ok,rawCount,validCount,invalidCount,fromCache,endpoint,records,invalid | NOT VERIFIED live; 400/401/502 |
| /osm/import | POST persist | Staff | ImportOsmSchema | osm_water_infrastructure,audit_logs | ok and import counts | NOT VERIFIED live; 201/400/401/500 |
| /osm/infrastructure | GET list/match | Public | state,district,type,limit | osm_water_infrastructure,wqmis_normalized_records | success,infrastructure,total,message,wqmisCorrelation | BROKEN 500 rls_denied; optional match errors suppressed |
| /readings | GET browse/export | Public | date validity/order; source,preset,page,limit loosely parsed | sensor_readings,gov_water_records | success,readings,data,total,page,limit,source,hardwareConnected; or CSV | BROKEN 500 for both sources; invalid date correctly returned 400 |
| /reports | GET list | Public | optional status | community_reports | reports | BROKEN 500 rls_denied |
| /reports | POST submit concern | Public | CommunityReportCreateSchema, honeypot, throttle, image limits | community_reports, private Storage | report | NOT VERIFIED live write; 201/400/429/500 |
| /reports | PATCH moderate | Staff | CommunityReportUpdateSchema | community_reports,audit_logs | report | NOT VERIFIED; 400/401/404 |
| /settings | GET thresholds | Public | singleton lookup | threshold_settings | settings | BROKEN 500, non-JSON error |
| /settings | PATCH thresholds | Staff | ThresholdSettingsSchema | threshold_settings,audit_logs | settings | NOT VERIFIED; 400/401, unhandled DB failures |
| /wqmis/history | GET history | Staff | fixed limit | wqmis_sync_history | history | PARTIALLY WORKING; anonymous 401, staff untested |
| /wqmis/import | POST preview/commit | Staff | multipart, 10 MiB cap, report/file type, columnMapping JSON | SheetJS; raw/normalized/failed tables, government and relational mirrors, sync/audit | preview metadata or ok,format,totalRows,imported,duplicates_skipped,failed_rows and counts | NOT VERIFIED live commit; parser tested; 201 even all-rejected path |
| /wqmis/records | GET search/summary | Public | place,parameter,report,date,pagination | wqmis_normalized_records | records,total,page,limit,summary,lastSync:null | BROKEN 500 error |
| /wqmis/retry | POST replay rejected rows | Staff | no input; up to 200 pending | failed queue and WQMIS persistence chain, audit_logs | ok,attempted,recovered,remainingFailed | NOT VERIFIED; 401/500 |
| /wqmis/sync | POST collection | Staff or configured cron bearer | WQ1–6/year/state/district/mode; malformed JSON treated as defaults | WQMIS portal, raw/normalized/history/failures, mirrors, sync_logs,audit_logs | ok,status,failureReason,financialYear,districtsDiscovered,recordsFetched,history and counts | PARTIALLY WORKING for standalone collector only; authenticated route NOT VERIFIED, upstream failure may return HTTP 200 with ok:false |

## Security and environment

- Database catalog inspection found no anonymous table SELECT or column-level SELECT on any public table. No public-schema views were available as a public read alternative. Per-table roles, grants, storage policies, indexes and constraints are in the [database audit](SUPABASE_DATABASE_AUDIT.md). The “rls_denied” label is generic. The missing grant is sufficient to explain why the current requests fail before row policy evaluation. Broad public grants or indiscriminate service-role reads would expose data beyond the intended public subset.
- Staff checks use Supabase getUser and the profiles table; no trust in browser role assertions was identified. Route-level permissions and database role predicates diverge. No staff profile existed. Authorization for privileged writes, user-to-user access, token renewal/expiry and revocation require controlled role-based testing.
- Demo login accepts a schema-valid password in demo mode; its signed cookie has a browser lifetime but token validation does not check issuance age. Production forces live mode. Demo authorization still requires complete isolation from real storage/audit sinks.
- Query-builder filters predominate; this review did not establish SQL injection or an open redirect in reviewed route paths. Leaflet tooltip content deserves defensive handling. No adversarial payload or authorization bypass was attempted. A comprehensive CSP, CSRF validation and trusted-origin test suite were not evidenced. Cookie-authenticated mutations and multipart uploads deserve browser-origin tests. Storage and input validation details are in EW-12/13 and the database report.
- Exact-secret scan of the 41 rebuilt static assets found zero matches for the actual service credential. No credential is reproduced here. This check does not cover deployment logs, historical commits, or transformed representations. npm audit found zero reported production advisories; third-party tarball provenance (SheetJS), registry coverage, and operational controls remain separate questions.

| Environment names | Scope, current verification and dependency |
|---|---|
| NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY | Public connection fields; URL and publishable key present. Anonymous privilege denial is separate from credential presence. SUPABASE_URL is a server alias. |
| SUPABASE_SERVICE_ROLE_KEY | Server only; admin schema probe CONNECTED. |
| NEXT_PUBLIC_APP_DATA_MODE | Public selector present. Production forces live. Component defaults can disagree in development. |
| DATA_GOV_IN_API_KEY, DATA_GOV_IN_DEFAULT_RESOURCE_ID | Server OGD settings absent locally. Explicit resource accepted per request; health needs the default. |
| CRON_SECRET | Server scheduler bearer; optional and absent locally. No scheduler deployment verified. |
| ECOGENE_ADMIN_SECRET, ECOGENE_ALLOW_DEMO_MODE | Development signature/local store controls. Template description can imply a live fallback; app only permits demo authentication when demo mode is explicit. |
| OVERPASS_API_URL, OVERPASS_API_URLS | Optional server endpoint(s); default mirrors provided. |
| ALERT_WEBHOOK_URL, RESEND_API_KEY, ALERT_RECIPIENT_EMAIL | Optional server-only delivery settings. No external notification sent. |
| NODE_ENV, NODE_TEST_CONTEXT, npm_lifecycle_event | Framework/test runtime controls; not operator credentials. |

## Runtime and test ledger

Audit date 8 December 2026. Tests used existing installed dependencies, no install or live write. First localhost attempt returned ECONNREFUSED. An isolated copy was built and started bound to 127.0.0.1:3001 using the existing configuration. The configured second build used Node's --env-file pointing to the existing ignored file. It neither printed nor changed that file.

| Check and procedure | Expected | Actual result | Scope |
|---|---|---|---|
| git status -sb; git log -5 --oneline; git remote -v; git diff --name-only | Identify snapshot | PASS; branch, commits, working changes listed above | Local refs only |
| npm.cmd ls --depth=0 | Installed tree resolves | PASS exit 0 | Top-level resolution only |
| npm.cmd run lint | No lint errors | PASS exit 0 | Existing rules |
| npm.cmd test | Existing tests pass | PASS 29/29 across 8 suites, 0 failures | Unit/fixture behavior; no live positive-role integration |
| npm.cmd audit --omit=dev --json | No known production advisories | PASS exit 0, zero reported | Registry-reported coverage |
| npm.cmd run build | Production build completes | First attempt FAILED: Turbopack could not resolve next/package.json through an external node_modules junction. Full physical temp copy PASSED, 37 generated pages/routes in build generation; configured rebuild also passed | Diagnostic identified hermetic workspace boundary. JS project has no separate typecheck script. |
| node --env-file=<existing .env.local> node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3001 | App starts | PASS. All 12 authored pages returned 200 | Shells only |
| Node fetch GET requests below | Public queries return usable results; protected GET rejects guest | FAILED for public data; two protected GETs correctly returned 401; invalid date 400 | Live HTTP + DB, no writes |
| Read-only Supabase catalog queries | Identify grants, policies, counts, relationships, indexes and applied migrations | PASS, 22 RLS tables, 14 ledger entries, zero profiles, no anonymous read grant | Administrative SQL perspective. Role checks separated from HTTP. |
| Direct collectWqmisReport calls (WQ1–6, Karnataka, 2025–2026) | Extract genuine samples if accessible | FAILED for automated samples, zero across all reports; WQ1–5 discovered 31 districts each; WQ6 request failed | Collector only; zero rows persisted in audit |
| Direct normalizeWqmisRow calls, memory only | Incomplete measurement remains indeterminate, negation handled, invalid date rejected | FAILED: safe from pH alone; contaminated for “not detected”; 2025-02-31 retained | Parser diagnostics, never used as government records |
| Exact-match scan of .next/static | Private role key absent | PASS, 0/41 files matched | Local configured build only |
| Browser interaction | Inspect hydration and rendered layout | NOT VERIFIED; in-app browser session timed out twice | Mobile/chart/map interaction open |

### HTTP observations

| Request | HTTP | Actual top-level keys | Diagnostic |
|---|---:|---|---|
| GET / | 200 | HTML or empty/non-JSON response | — |
| GET /admin | 200 | HTML or empty/non-JSON response | — |
| GET /alerts | 200 | HTML or empty/non-JSON response | — |
| GET /analytics | 200 | HTML or empty/non-JSON response | — |
| GET /api/alerts | 500 | success, errorCode, error | rls_denied |
| GET /api/audit-logs | 401 | error | — |
| GET /api/auth/session | 200 | authenticated, role, email, mode, demo | — |
| GET /api/correlations | 500 | error | — |
| GET /api/devices | 500 | error | — |
| GET /api/gov-data | 500 | error, errorCode | rls_denied |
| GET /api/health | 200 | ok, appDataMode, database, services, schema, checkedAt | — |
| GET /api/lab-records | 500 | error, errorCode | rls_denied |
| GET /api/osm/infrastructure | 500 | success, errorCode, error | rls_denied |
| GET /api/readings?from=no-date | 400 | success, errorCode, error | invalid_filter |
| GET /api/readings?source=gov | 500 | success, errorCode, error | rls_denied |
| GET /api/readings?source=live | 500 | success, errorCode, error | rls_denied |
| GET /api/reports | 500 | error, errorCode | rls_denied |
| GET /api/settings | 500 | HTML or empty/non-JSON response | — |
| GET /api/wqmis/history | 401 | error | — |
| GET /api/wqmis/records | 500 | error | — |
| GET /brief | 200 | HTML or empty/non-JSON response | — |
| GET /devices | 200 | HTML or empty/non-JSON response | — |
| GET /education | 200 | HTML or empty/non-JSON response | — |
| GET /lab-records | 200 | HTML or empty/non-JSON response | — |
| GET /map | 200 | HTML or empty/non-JSON response | — |
| GET /monitoring | 200 | HTML or empty/non-JSON response | — |
| GET /reports | 200 | HTML or empty/non-JSON response | — |
| GET /wqmis | 200 | HTML or empty/non-JSON response | — |

The health response reported schema and administrativeAccess CONNECTED, supabase AUTHENTICATION_FAILED, WQMIS CONNECTED, dataGov CONFIGURATION_MISSING and ingestion SOURCE_UNAVAILABLE. The grants audit and disputed rows make it possible to distinguish a permission failure from an empty dataset. No indication of an actual Supabase outage was established.

## Production scores

Scores are engineering assessments of this checkout with this database, not test percentages.

| Category | /10 | Evidence |
|---|---:|---|
| Architecture | 6 | Clear service/HTTP boundaries; duplicate read paths and request-bound jobs |
| Frontend | 4 | Navigable shells and real loaders; core lists fail and partial failures obscure state |
| Backend | 4 | Validated routes and parsers; read principal mismatch, partial writes and inconsistent errors |
| Database design | 6 | Physical PK/FK/unique/index inventory; overlapping mirrors and version drift |
| Supabase security | 5 | Strong private table posture and buckets; app does not implement equivalent public/staff contract, mixed-demo side effects |
| Government data integration | 4 | Historical DPCC and WQ2 rows; six automated reports yielded zero and OGD key missing |
| Data accuracy | 3 | Raw payloads/nulls preserved; unit, chronology, identity and classification defects |
| Authentication | 4 | Guest rejection and server user lookup; zero staff profiles and role mismatch |
| Error handling | 3 | Some classified failures, bounded requests; swallowed errors, combined failures, false-success paths |
| Testing | 5 | 29 passed and build clean; no CI role matrix, representative load, positive login or live collector acceptance |
| Performance | 4 | Indexes, some batching/cache; repeated large scans and client-side aggregates |
| Documentation | 5 | Setup and modes documented; historical status and migration paths no longer describe deployment |
| Production readiness | 3 | Public API failures and unsupported water-quality labels block approval |

## Top problems and recommended order

| Urgency | Problem | Exact next fix |
|---:|---|---|
| 1 | Public read contract fails (EW-01) | Approve field/row visibility and design public projections with isolated role tests. |
| 2 | Unsupported health labels and unit/date assumptions (02/03/21) | Gate these labels before restoring public readings; retain source value, units, qualifier and sample-date precision. |
| 3 | Demo actions can reach privileged sinks (24) | Put external-storage/audit guards at the adapter boundary and test mixed-config development. |
| 4 | Migration ledger cannot reproduce deployed access (05) | Review a live baseline, rehearse restore and reconcile changes before any deployment. |
| 5 | Privileged role semantics differ (04) | Set explicit route/action permissions; exercise guest, staff, moderator and admin on staging. |
| 6 | Distinct observations can collide or partially commit (07/08) | Adopt reviewed source IDs, batch transactions/checkpoints and retry reconciliation. |
| 7 | WQMIS zero extraction and OGD false success (06/16/22) | Verify source-specific response contracts, walk pages and require reconciled outcomes. |
| 8 | Health and dashboards obscure failure (09/10/23) | Split transport, permission and job probes; independently show each panel's data/error state. |
| 9 | Chart/export/summary caps alter meaning (11) | Move filtered counts and summaries into consistent database queries and disclose export bounds. |
| 10 | Evidence gaps in operation and hardware (13/14/17/18) | Stage distributed limits, scheduled jobs, genuine acquisition replay, browser checks and restore drill before rollout. |

## Release checklist

| Gate | Current result |
|---|---|
| Build and dependency validation | Passed in isolated checkout |
| Runtime | Page shells pass; public data APIs fail |
| Authentication | Guest rejection passes; positive auth and refresh unverified |
| Database | Live dictionary/counts verified; reproducible baseline outstanding |
| RLS and grants | Enabled and inspected; intended public/role visibility not implemented end to end |
| Government data | Historical data present; current automatic sample sync unverified/failed |
| Data quality | Blocked by verified classification errors and insufficient unit/date checks |
| API reliability | Blocked by read errors, inconsistent failure semantics and capped totals |
| Monitoring | Health endpoint present; failed-query classification, ingestion freshness and delivery incomplete |
| Deployment | CI file present locally; fresh deploy, scheduler and multi-instance behavior unverified |
| Backup and recovery | No restore drill executed or verified |
| Security | Static secret scan and advisory check passed; role isolation, file lifecycle, browser protections and mixed-mode side effects outstanding |

Preserve the private database posture, Supabase Auth, existing route/service separation, raw provenance, manual official-import option, explicit demo fixtures, qualified OSM labels and working parser/anomaly tests. Validate the application against the intended publication policy before enabling public access. Do not publish whole base tables to make the current queries succeed.

**Remaining audit limits.** Successful staff sessions, cross-user permissions, interactive mobile/keyboard rendering, tile/chart rendering, positive write paths, physical devices, production hosting/logs, automated scheduler, upstream OGD credentials, original documentary provenance for all remote rows, formal BIS review and backup restoration were not verified. External access to ordinary report pages does not reveal why every upstream AJAX operation failed. No security penetration testing or load testing was performed.
