# EcoGene Watch | Release evidence, 31 December 2026

**Decision — hold production.** The earlier inactive-project observation is historical. Supabase reported ACTIVE_HEALTHY and production health returned connected in live mode. No restore, import, billing change, DDL, security change, real submission or delivery was attempted. No evidence identifies the operator or cause of recovery.

[Source and control inventory](SOURCE_TRACE.md) • [Report errata and snapshot totals](CITIZEN_RECOVERY.md) • [Production](https://ecogene-watch.vercel.app/) • [Health](https://ecogene-watch.vercel.app/api/health)

## Architecture

~~~mermaid
flowchart TD
  UI[AppShell and Next.js App Router] --> Home[CitizenHome and WaterQualityResults]
  Home -->|district, block, village, method, page| Samples[api/water-quality/samples]
  Samples --> DAL[supabaseDataLayer and karnatakaScope]
  DAL --> DB[(Supabase Postgres)]
  Home --> GW[Groundwater, station list and map]
  GW --> GAPI[api/groundwater and publicGroundwater] --> DB
  Home --> Alerts[AreaAlerts, visible-page polling]
  Alerts --> Area[api/alerts/area and publicArea]
  Area --> DB
  Area --> Snap[Official dated local snapshots]
  UI --> Chat[EcoGeneChat and api/ecogene-ai]
  Chat --> Area
  Chat --> DAL
  Chat --> GAPI
  Chat --> Answer[Deterministic citizenAnswer and sampleEvidence]
  Answer -. language and intent only .-> Groq[Optional Groq ordering]
  UI --> Reports[ReportsClient, api/reports]
  Reports --> Check[Schema, quota, file validation and Sharp]
  Check --> Storage[Private image bucket]
  Check --> DB
  Reports --> Letter[Reviewed draft, disabled by default]
  Letter -. approved send only .-> Mail[Resend]
  UI --> Staff[Cookie session and staff role check]
  Staff --> Mod[Moderation and audit_logs] --> DB
  Staff --> Imports[Import validation and normalization] --> DB
  UI --> Stats[Districts, laboratories, analytics and research] --> Snap
  Home --> Print[Browser print or save PDF]
  JJM[JJM WQMIS] --> Snap
  JJM --> Imports
  NWDP[NWDP CGWB] --> Imports
  Other[CPCB formats and OSM loaders] -. coverage unconfirmed .-> Imports
~~~

The service client can read private tables. Public safety depends on server-side scoping and column selection as well as RLS. No model receives database credentials or arbitrary query access. The source inventory maps direct imports and line numbers, including staff controls. It is not an end-to-end pass for every button.

## Deployment and database

* GitHub master bb411146f82e26a9a8dd5d7695750aacd006b7fd was the branch base. Main was 9a57d55d8909dfc844d55e08639a19f662c17ab8. The observed CLI production deployment A7MoGPkTuhQgjV3dghFVgxaJAf2u did not establish a Git SHA. Do not assume either branch equals production. See vercel.json for disabled branch triggers, including master. .github/workflows/ci.yml targets Node 22 with npm ci, lint, test and build. Vercel Ready alone does not prove Actions passed.
* Production and preview configuration names observed included NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_APP_DATA_MODE. The preview health origin check matched the intended host. Production lacks that diagnostic and its exact target remains unconfirmed. A legacy GEMINI_API_KEY setting is unnecessary for this branch. Do not rotate or remove production credentials until the old deployment is accounted for.
* Read-only inspection found 25 public tables with RLS enabled, 58 policies, 76 indexes, 13 views, ten foreign keys, seven functions and two private buckets. Policy behavior across roles and backup restorability were not exhaustively exercised. The 26 migration ledger entries differ from the 31 repository files, including repeated day prefixes. Reconcile effective DDL against a disposable restore before any ledger changes. No migration in this branch.

## Report-to-implementation matrix

Paths below are relative to src. See the inventory for full filenames and verbs. Severity reflects the impact if released without the described controls. PARTIAL means only the named scope was established.

| Report and status | Entry → dependency and evidence | Root cause, change and remaining check |
|---|---|---|
| 4.3.9 health • PARTIAL P0 | app/api/health/route.js → lib/supabase.js, lib/healthProbe.js → normalized table and published view | Old health could return HTTP success on failure. Use separate service and public clients, shared deadline, one transient read retry and 503 on failure or empty view. tests/healthAudit.test.js. Preview first attempts intermittently failed. Cause not established. |
| 4.3.1 location • PARTIAL P1 | components/CitizenHome.jsx → public/data/karnataka-places.json and measured samples | Mysuru dropdown and dependent controls exercised. Geographic names still used by lib/supabaseDataLayer.js. Stable GP and source IDs are not enforced through every selection. GPS requires consent. Test duplicate names, urban scope and permissions beyond tests/citizenPlaces.test.js. |
| 4.3.3 samples • PARTIAL P1 | components/WaterQualityResults.jsx and CitizenHome.jsx → app/api/water-quality/samples/route.js → locations, water_quality_samples and water_quality_parameters | Home previously loaded every page. Now latest five, total and separate paged details. lib/sampleEvidence.js preserves concern and conflict together. No clean panel certification. lib/wqmisNormalizer.js used first numeric value on merge. Conflicts now retain raw rows and null the disputed scalar. tests/wqmis.test.js. Existing imports have not been rewritten. |
| 4.3.2 groundwater • PARTIAL P1 | components/GroundwaterRelease.jsx → app/api/groundwater/route.js → lib/publicGroundwater.js → groundwater_level_observations and chemistry samples | Statewide response had 120 levels and 97 chemistry entries, Mysuru had zero of both. Separate section failure from missing coverage. lib/citizenAvailability.js retains same-query data during transient failure, limited to component lifetime. tests/citizenAvailability.test.js and tests/nwdpGroundwater.test.js. |
| 4.3.2 map • PARTIAL P2 | app/map/page.js → /#water-map → components/CitizenHome.jsx and lib/citizenWater.js | Use station coordinates and list, never household pins. Five published stations in the view. Reservoir locations do not imply live storage amounts. Verify every district boundary and keyboard operation. |
| 4.3.4 rainfall • DATA UNAVAILABLE P2 | lib/citizenAvailability.js → home and chat options | No validated feed. Hidden along with resource assessment and unverified infrastructure layers. tests/citizenAvailability.test.js. Sensor data and physical ESP32 are FUTURE SCOPE. Preserve integration routes. |
| 4.3.5 alerts • PARTIAL P1 | app/api/alerts/area/route.js → lib/publicArea.js and lib/areaAlerts.js → L2 plus archive | Production previously misclassified an archive-only result. Preview separates it and excludes it from new notifications. tests/areaAlerts.test.js. Polling only on visible pages, no emergency delivery guarantee. District reads still assemble batches server-side. No active official advisory stream verified. |
| 4.3.6 reporting • PARTIAL P1 | components/ReportsClient.jsx → app/api/reports/route.js → lib/dataService.js, community_reports and private storage | Lost responses generated fresh IDs. lib/submission.js reuses same form and photo ID during retries, checks offline persistence and prompts before local storage. tests/submission.test.js. Queue contents remain on that device until synced. Duplicate retries may need receipt reconciliation. Photo validation and manual moderation only. Failed confirmed inserts trigger cleanup, ambiguous writes require reconciliation. |
| 4.3.6 staff • PARTIAL P1 | lib/auth.js → profiles and lib/auditWrite.js → audit_logs | Previously insert errors could pass silently. Now surface partial success explicitly. Moderation and audit are separate transactions. Need staging atomicity and role tests. |
| 4.3.7 delivery • NOT YET VERIFIED P1 | app/api/reports/draft/route.js → lib/reportLetter.js → optional Resend | Saving a report does not imply delivery. Signed reviewed letter and explicit configuration required. tests/reportLetter.test.js uses a mock transport. Provider acceptance is not a government receipt. No real messages sent. |
| 4.3.8 navigation • PARTIAL P2 | components/AppShell.jsx → CitizenHome.jsx and Explore Data | Six main tasks, Kannada skip link, reset and explicit test and report actions. Verified homepage widths. Map zoom labels, location names, report dialogs and some secondary pages still contain English. |
| 4.4 district testing • PARTIAL P2 | app/districts/page.js and app/analytics/page.js → lib/wqmisPublished.js | WQ1 district activity is a dated aggregate. Confirm sortable comparison and reconciled denominators against a fresh export. |
| 4.4 laboratories • PARTIAL P2 | app/laboratories/page.js → components/LabFinder.jsx → data/official/wqmis-karnataka-lab-facilities.json | Directory separate from lab activity. District passed from water results. Confirm fees, acceptance, hours and collection method directly. Individual published lab_records empty. Optional citizen_lab_reviews table absent, leave uploads disabled. |
| 4.5 assistant • PARTIAL P1 | components/EcoGeneChat.jsx → app/api/ecogene-ai/route.js → lib/ecogene-ai/citizenAnswer.js | Deterministic English and Kannada results share public sample and alert functions. Removed Gemini SDK. Optional Groq only orders approved content. No paid fallback. tests/citizenRecovery.test.js. Live provider, distributed quotas and every geography remain unverified. |
| 5.3, 5.5 analytics and PDF • NOT YET VERIFIED P3 | app/research/page.js, app/sources/page.js, components/SituationBriefClient.jsx and CitizenHome.jsx | Browser print is the export mechanism. No verified generated PDF or mobile download. Check dates, print visibility, citations and exclusion of private fields before claiming export integrity. |

## Data boundaries

The 2,169 samples are distinct from 84 normalized public rows and 47 published measurement-view rows. Do not sum those sources. SQL joins on the intended project yielded the following.

* JJM WQMIS laboratory samples — 2,044, from 28 April 2025 through 7 December 2026, 13 districts and 295 location IDs. All 295 have non-null external ID, block, GP and village. There were 27,349 parameter rows, of which 8,156 lacked a unit or measured value, including 2,044 arsenic values missing. A null value is not a negative finding. These are database totals across periods. The dedicated results page supplies FY dates. Home and chat request the latest dated entries across periods. Neither should be compared to a single FY total without aligning dates.
* NWDP/CGWB — 120 sample rows across 12 districts and 20 locations, 867 parameter rows, null tested dates. Distinguish collection and observation dates. See [NWDP](https://nwdp.nwic.gov.in) and src/lib/nwdpGroundwater.js. Level resource 3dacbc24-b45c-4ffe-8099-f69728ca711b covers 1991–2020 and chemistry resource cc81aa13-9628-4f64-aab7-7b414282a9fa covers 1961–2025. Resource ranges do not guarantee local coverage. Five Delhi records are outside Karnataka. No independent CPCB Karnataka completeness check.
* Public database views had 34 government lab statistics entries and zero individual lab records, alerts, OSM infrastructure, devices or sensor observations. Area flags are derived separately. See [WQMIS](https://ejalshakti.gov.in/WQMIS/) and [L2](https://ejalshakti.gov.in/WQMIS/Report/Labtesting_source_deleivery). FY snapshot counts and capture dates are in CITIZEN_RECOVERY.md. No statewide completeness claim. Reconcile against original government exports and import batches before any backfill.
* [JJM framework](https://jaljeevanmission.gov.in/sites/default/files/guideline/WQMS-Framework.pdf) and [uniform protocol](https://jaljeevanmission.gov.in/sites/default/files/guideline/UniformDrinkingWaterQualityMonitoringProtocol.pdf) are guidance references. Displayed comparisons rely on stored limits. Version, amendments, sample-type applicability and units need an independent standards review. A partial panel cannot support a whole-sample “no issue” label. Confirm cost, suitable tests and sampling procedure with the lab before travel.

## Measured QA and report amendments

[Verified application revision](https://github.com/valarxdhn/Eco-gen/commit/7a93398aa915dac6334cfd06bdbc7f0293e947c5) • [Vercel preview](https://ecogene-watch-20upewhgt-dhanushmk95-8964s-projects.vercel.app/) • [Build](https://vercel.com/dhanushmk95-8964s-projects/ecogene-watch/HyJQWnUijVwEvMha1cjWNJK5sj2C)

* 111 Node tests passed, zero failed or skipped in 2.094 seconds. Full ESLint passed on the preceding UI revision and changed health files passed targeted lint. Vercel reported Ready and linked this commit. Local Next build blocked on a Windows junction and a separate webpack attempt did not establish success. http://127.0.0.1:3217 was announced by dev but not reachable from verification. Use the preview. No assertion of GitHub Actions success.
* Four concurrent Chrome navigations on the final build, measured from navigation to browser body read including automation overhead. Health 5,554 ms, expected host and published records true. Mysuru samples 5,606 ms, five of 12 returned. Mysuru area alerts 5,346 ms, 148 archive-only with 11 flags. Groundwater 4,589 ms, 120 levels and 97 chemistry. Single observations are not server latency percentiles or an uptime guarantee. Earlier intermittent health failures warrant monitoring.
* For §5.5 preserve the original figures as historical. Browser baseline was production. Kannada and English preview captures on a48b50a (before the health-only change) showed a simpler menu and guided search. The Mysuru journey returned five of 12 and clearly separated archival alerts. Desktop 1,521 and mobile 390 CSS pixels matched document widths. Final candidate report, laboratory, water quality and analytics initial layouts also matched 390. Browser captures shown in the work session were not embedded into the original DOCX. No claim that all interactions meet WCAG.
* Adopt the chapter and email errata in CITIZEN_RECOVERY.md. For §5.2 record controlled transport tests rather than delivered mail, manual moderation rather than Gemini extraction and the observed recovery rather than continuous uptime. Keep the original test history. Full translation, PDFs, real staging submissions, audit atomicity, quotas, backup rehearsal and source reconciliation are open.
* Before production, owner to confirm CLI deployment provenance, target host and backups, authorize an isolated staging environment and approve release after staging QA. No paid model, real email, migration repair or production promotion authorized by this review.

## Application changes relative to master

- docs/CITIZEN_RECOVERY.md
- package-lock.json
- package.json
- src/app/ai/page.js
- src/app/api/alerts/area/route.js
- src/app/api/citizen-labs/route.js
- src/app/api/ecogene-ai/route.js
- src/app/api/groundwater/route.js
- src/app/api/health/route.js
- src/app/api/reports/draft/route.js
- src/app/api/reports/photo-check/route.js
- src/app/api/reports/route.js
- src/app/laboratories/page.js
- src/app/water-quality/page.js
- src/components/AppShell.jsx
- src/components/AreaAlerts.jsx
- src/components/CitizenHome.jsx
- src/components/CitizenLabs.jsx
- src/components/DistrictAnalytics.jsx
- src/components/EcoGeneChat.jsx
- src/components/GroundwaterDashboard.jsx
- src/components/GroundwaterRelease.jsx
- src/components/LabFinder.jsx
- src/components/ReportPhotoCheck.jsx
- src/components/ReportsClient.jsx
- src/components/WaterQualityResults.jsx
- src/lib/areaAlerts.js
- src/lib/auditWrite.js
- src/lib/auth.js
- src/lib/citizenAvailability.js
- src/lib/ecogene-ai/aiRouter.js
- src/lib/ecogene-ai/catalog.js
- src/lib/ecogene-ai/citizenAnswer.js
- src/lib/ecogene-ai/evidence.js
- src/lib/ecogene-ai/modelRegistry.js
- src/lib/ecogene-ai/photoCheck.js
- src/lib/ecogene-ai/providerHealth.js
- src/lib/ecogene-ai/providerRegistry.js
- src/lib/ecogene-ai/providers/gemini.js
- src/lib/ecogene-ai/providers/groq.js
- src/lib/ecogene-ai/providers/openaiCompatible.js
- src/lib/healthProbe.js
- src/lib/liveFlags.js
- src/lib/publicArea.js
- src/lib/publicGroundwater.js
- src/lib/reportLetter.js
- src/lib/sampleEvidence.js
- src/lib/submission.js
- src/lib/supabase.js
- src/lib/supabaseDataLayer.js
- src/lib/wqmisNormalizer.js
- tests/auth.test.js
- tests/citizenAvailability.test.js
- tests/citizenRecovery.test.js
- tests/ecogeneAi.test.js
- tests/healthAudit.test.js
- tests/reportPhotoCheck.test.js
- tests/submission.test.js
- tests/wqmis.test.js
