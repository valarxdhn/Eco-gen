# EcoGene Watch • Citizen experience audit

31 December 2026 • Phases 1–7 • [Issue register and verification plan](UX_ISSUE_REGISTER.md)

**Decision: hold release pending review.** Public use is possible, but geographic exclusions, incomplete panels, inconsistent dates and publication scope affect interpretation. No household safety determination was made. This is an observational audit, not a release certification.

## 1. Baseline and inventory

The starting workspace was codex/preserved-master-workspace-20261209 at 77f4ced with local edits. A separate clean worktree was created from the remote fix/citizen-recovery-20261231 tip 3aaa384dd11ecd3fc16dfd03b216c67a7bd3e185. Its only changes since 7a93398aa915dac6334cfd06bdbc7f0293e947c5 are docs/ARCHITECTURE_AUDIT.md and docs/SOURCE_TRACE.md. The earlier local master preview is a different build. Vercel branch restrictions in vercel.json do not establish the deployed revision. The observed [live site](https://ecogene-watch.vercel.app/) has a different shell, lab directory and alert behavior. No authoritative production SHA or environment-to-project link was available.

361 tracked baseline files. Next 16.5 App Router, React 19, JS/JSX, Tailwind, Leaflet, Recharts, Zod, Sharp and Supabase. 22 page modules (one dynamic), 31 HTTP route modules, 33 JSX files under components, 64 JS files under lib, 31 migration files and 26 top-level Node test suites. The package scripts use node --test, ESLint and next build. No test suite, local build or import was run in this audit-only stage. Static review covered the tree, route and component dependencies, controls, public queries, roles, storage and deployment configuration. It was not a manual line review of every file.

Use the same-revision [source trace](SOURCE_TRACE.md) as the detailed appendix listing each handler, verb, component, control location, import, script and data dependency. See [architecture](ARCHITECTURE_AUDIT.md) and [recovery notes](CITIZEN_RECOVERY.md) for earlier baselines, not current runtime proof. Shell navigation and LanguageContext wrap routes. The branch uses public projections and server-side Supabase reads, cookie sessions, profile checks and private storage. Snapshot statistics under data/official and bundled household alerts have independent dates. Upstream JJM WQMIS, NWDP/CGWB, data.gov.in, OSM and optional email integrations were not refreshed.

## 2–4. Route inventory and interaction evidence

Status applies to the observed task on production. The implementation and dependency columns describe the branch. Paths beginning with /api refer to same-site endpoints. GET navigation in a clean Chrome profile with service workers blocked. All destinations returned 200 after redirects except the explicitly noted 404. Control presence alone received no working credit.

Route and feature | Branch components | API → database or external dependency | Status | Reproduction and boundary
---|---|---|---|---
/ local lookup | CitizenHome, AreaAlerts, RiskMapInner | /api/water-quality/samples, /api/alerts/area, /api/groundwater, /api/osm/infrastructure, /api/alerts → samples, parameters, locations, levels, snapshots, OSM | PARTIALLY WORKING | Type Mysuru for suggestions. Choose Mysuru → Heggadadevankote → Agasanahundi and search. Village has no matching tap tests, wider area shows 148 and 10 Nov. Reset cleared district. Refresh loses location.
/water-quality samples | WaterQualityResults, AreaAlerts, NearbyChemistry, CitizenLabs | same samples and area endpoints, groundwater, /api/citizen-labs → review relation when enabled | PARTIALLY WORKING | Next showed page 2, Previous clicked. Mysuru laboratory returned 12, field kit showed a scoped empty state. Yadgir showed 1,992. Dates can contradict and the panel is incomplete.
/laboratories | LabFinder, ReleaseHeader | official WQ3 directory, facility JSON and L2 aggregates | CONFUSING | Production showed 102 listed, 79 accredited or recognised, and 216,150 reported tests. No district picker. Browse results navigated to /water-quality?source=laboratory and selected that method. Branch includes district finder and before-travel guidance.
/groundwater | GroundwaterRelease, GroundwaterDashboard, RiskMapInner | /api/groundwater → groundwater_level_observations, locations, samples and parameters, CGWB | PARTIALLY WORKING | Belagavi loaded Achamatti and trend controls. Switching to chemistry showed pH trend. Canonical Dakshina Kannada returned zero, see U01.
/analytics | DistrictAnalytics | WQ1 published snapshot via wqmisPublished | WORKING | Sort by most planned and expand table. First row Tumakuru 25,734 planned, 4,056 achieved. Counts describe testing activity.
/districts | DistrictCoverage | WQ1/WQ2/WQ5 snapshots | WORKING | Search Mysuru reduced table to one row and selecting it opened /districts/202.
/districts/[districtId] | ReleaseLayout | district snapshot, WQ4 | PARTIALLY WORKING | /districts/187 displayed Bagalkote. /202 opened from search. Not all IDs or parameter cells independently reconciled.
/research | DistrictCoverage, ReleaseLayout | snapshots, /api/readings?source=gov&format=csv → published_gov_water_records | CONFUSING | Download completed with two nonempty lines, disclaimer and header only. It is not an export of the district table.
/research/map | RiskMapWrapper, RiskMapInner | /api/devices, readings, gov-data, reports, groundwater, osm/infrastructure → public projections and geocoded stations | PARTIALLY WORKING | Five pins, marker opened Abhyath Mangale 2.06 m on 30 Nov 2020. Groundwater layer showed five. Mysuru gave zero. No stored OSM rows. Technical import instructions sent public users to administration.
/reports | ReportsClient, ReportPhotoCheck | /api/reports, /api/reports/photo-check, /api/reports/draft → community_reports, private storage, optional Resend | PARTIALLY WORKING | Empty submit left five invalid controls. Mysuru selection offered ten taluk options including placeholder. POST intercepted for safety. No successful receipt claimed.
/ai | EcoGeneChat | /api/ecogene-ai → publicArea, publicGroundwater, sampleEvidence, citizenAnswer | PARTIALLY WORKING | Six browser requests returned 200. See journey G. Runtime provider unknown.
/alerts | AlertsClient | /api/auth/session, /api/alerts, staff /api/correlations → alerts, profiles, incident projections | CONFUSING | Anomaly Detection & Alerts appeared. Active clicked in English. Kannada rendered English filters. No staff action tested.
/brief | SituationBriefClient | /api/readings?source=gov, staff alerts, reports, lab-records | DATA UNAVAILABLE | 0 of 0, dashes for means and explicit private-data limitation. No PDF save verified.
/education | EducationClient | local text | PARTIALLY WORKING | English and Kannada headings rendered, scientific content not independently certified.
/sources | ReleaseLayout | WQMIS and NWDP source metadata | PARTIALLY WORKING | Seven external anchors found. No claim all upstream destinations work.
/devices | DevicesClient | /api/devices and staff readings → devices, sensor_readings | NOT VERIFIED | Signed-out shell showed device management. Staff requests returned 401 as expected for anonymous access.
/lab-records | LabRecordsClient | /api/auth/session, /api/lab-records → lab_records | DATA UNAVAILABLE | Page opened, published lab view has zero rows. This is distinct from JJM samples.
/water-quality/review | CitizenLabs, ReviewLabs | /api/citizen-labs, private storage and citizen_lab_reviews | NOT VERIFIED | Production 404. Branch deliberately uses notFound when off outside demo. Relation absent. No inference of an outage.
/admin | redirect | /api/auth/session, profiles, audit_logs for separate protected workflows | NOT VERIFIED | Redirected to home as coded. No staff login attempted.
/map | redirect | homepage Leaflet map | WORKING | Resolved to /#water-map.
/monitoring | redirect | water-quality dependencies | WORKING | Resolved to /water-quality.
/wqmis | redirect | sources metadata | WORKING | Resolved to /sources.

### Remaining service inventory

The [verb-by-verb index](SOURCE_TRACE.md#app-router) also covers /api/health (connected on browser retry), /api/audit-logs, /api/settings, /api/ingest, /api/gov-data/{import,sync}, /api/government-laboratories and its sync, /api/osm/{fetch,import}, /api/wqmis/{history,import,records,retry,sync}. Operational reads, imports, writes and scheduled workflows remain NOT VERIFIED unless separately described. No job, upload, email, moderation, consent or hardware operation was triggered.

### Journey outcomes

- A. Karnataka is implicit. The village flow above separated a missing village observation from district coverage. The same scope did not survive reload. The district's latest date is not the village date.
- B. Lab → results worked for directory-level exploration. A citizen could not locate a facility through the live directory picker. District listings, services, fees, availability, contact details and household safety are separate facts. Confirm sample collection requirements with the facility before travel.
- C. Belagavi levels and chemistry were individually reachable. A map marker showed historical metres. The most recent level date in the connected database is November 2020. Avoid live or household claims.
- D. Research → district search → report and analytics sorting worked as separate actions. The government abbreviations and unrelated export interrupt comparison.
- E. Source links are discoverable. The CSV has no data rows. The brief accurately preserves missing means. Explain each export's eligible series, time window and units before download.
- F. Required-field feedback and dependent options tested. Branch checks area, schema, upload type and decoding, limits requests and returns an ID/status on creation. It has queued submission IDs, a 409 path, a moderator check and separate letter delivery. Read-only inspection cannot prove delivery, deduplication under concurrency, storage access, retention, offline replay or moderation. Use a disposable staging account and approved synthetic submission only after review.
- G. Sent “What is TDS?”, “How does rainfall affect groundwater?”, “What water data is available in Mysuru?”, “What about nitrate there?”, “ನೀರಿನ pH ಎಂದರೇನು?” and “What is the arsenic level in my tap today?” in sequence. TDS and rainfall returned explanations. Mysuru and nitrate began with general explanations. Pronoun resolution and exact evidence matching were not proved. Kannada pH prose retained an English heading. The tap question reported no records. The branch uses bounded deterministic evidence and optional ordering via Groq, not a required general model. Provider identity and absence of hallucinations across all questions are NOT VERIFIED.


## 5. Database and data provenance

Read-only aggregate SQL against the active project identified in docs/history/ECOGENE_COMPLETE_AUDIT.md and SUPABASE_RLS_ACCESS_REPAIR_REPORT.md. The production API agrees on multiple aggregates, which does not establish host identity. The first standalone Playwright requests for health and OSM did not complete successfully. Both returned HTTP 200 on same-origin browser fetch, health connected and OSM total 0. No confirmed persistent timeout.

Measure | Historical reference | Current evidence
---|---:|---
Water samples | 2,169 | 2,169 across all sources
JJM laboratory samples | 2,044 | 2,044, of which 2,035 tested during 2026–27 by date
JJM location IDs | 295 | 295, no missing sample-location joins across sources
JJM districts | 13 | 13 distinct raw strings, **12** after trimming and folding case. Vijayapura 14 plus VIJAYAPURA 1. Production filter returned 15.
JJM parameter rows | 27,349 | 27,349, including 19,193 with value and unit, 2,594 numeric zeros
Missing value or unit | 8,156 | 8,156 null values, 0 missing or blank units. Every JJM sample affected, each still has at least one complete value.
Arsenic missing | 2,044 | 2,044 of 2,044 arsenic rows null
Published normalized WQMIS | 84 | 84 in published_wqmis_normalized_records
Groundwater levels | 120 | 120 database and API, no missing values or null units. Latest 2020-11-30
Groundwater chemistry | 97 | 97 public API vs 120 NWDP/CGWB sample rows with a measured parameter and unit. Latest database collection 2022-05-30.
Listed labs | 102 | 102 displayed by dated WQ3 snapshot, not a database count of individual tests
Published individual lab records | 0 | 0 in published_lab_records

**Checks and interpretation**

- Joined water_quality_samples.location_id to locations.id and water_quality_parameters.sample_id to samples.id. Scoped JJM by source JJM_WQMIS. Zero JJM samples missing village, district, tested date or collection date. No repeated source_record_id or sample_id within JJM. Grouping by internal sample ID and trimmed lower-case parameter name found no repeated names or conflicting value/unit pairs. No repeated location IDs for the same normalized district/block/village tuple under this check. These checks cannot validate every locality against an authoritative geographic crosswalk.
- Thirteen Yadgir records have sample_tested_date earlier than sample_collection_date, up to 42 days. GET /api/water-quality/samples?district=Yadgir&block=WADAGERA&village=BEERANAL returned 19 matches including test 2026-09-30, collection 2026-10-03. Cause upstream of rendering remains unknown.
- The public sample query uses a measured child join with non-null values and units. sampleEvidence skips incomplete results and qualifies partial evidence. This protects numerical output but hides the missing denominator. Do not convert blanks into zero or interpret absence as a negative test.
- Of the 120 NWDP/CGWB samples, 23 with coordinates have district spelling “Dakshin Kannada”. The branch allowlist accepts “Dakshina Kannada” only for this district. The 23-row gap exactly matches the API shortfall. Verify source station identity before adding an alias. Do not broaden Karnataka scoping. Mysuru has 0 stored level observations.
- Mysuru has 12 JJM rows and 0 source_record_id values starting l2:. Its separate /api/alerts/area response reported 148 tap samples, 11 flags including older or undated flags, snapshot captured 2026-12-16 and snapshotOnly=false. This flag cannot substantiate current local coverage. Branch publicArea computes liveCount and distinguishes fallback when no matches. Yadgir accounts for 1,992 of 2,044 JJM samples and 1,991 L2 rows. Counts are strongly concentrated, not statewide prevalence.
- Raw and published OSM both 0. Government records 52 raw and 47 published, all 47 published rows from jjm_wqmis, eight with turbidity or TDS. Branch dataService.listGovRecords explicitly excludes that portal from public measurement exports. Both production gov-data and readings?source=gov returned zero, consistent with that restriction. Keep drinking water, level, chemistry, equipment, community, lab, sewage and other series separate.
- Public schema inventory below is derived from pg_tables, pg_views and information_schema.routines. All 25 tables have RLS enabled. 58 public policies, 76 indexes, four storage policies, two buckets and none public. Anonymous SELECT grant absent on water_quality_samples and present on published_gov_water_records. This is not a full role or policy simulation. Session and device gate checks do not prove write authorization. No confirmed P0 data exposure.
- 26 database migration ledger entries versus 31 repository migration files. Compare versions and SQL contents before any staging reconciliation. Neither staff_measurements nor citizen_lab_reviews resolves via to_regclass. Do not infer five missing migrations solely from counts.

**tables** — wqmis_district_snapshots, wqmis_detail_snapshots, alerts, audit_logs, community_reports, devices, gov_water_records, iot_sensor_readings, lab_records, locations, osm_water_infrastructure, profiles, sensor_readings, sync_logs, threshold_settings, water_quality_parameters, water_quality_samples, wqmis_failed_imports, wqmis_normalized_records, wqmis_raw_records, wqmis_sync_history, government_lab_statistics, government_lab_syncs, groundwater_level_observations, gov_additional_samples

**views** — published_community_reports, published_gov_water_records, published_wqmis_normalized_records, published_lab_records, published_alerts, published_devices, published_sensor_readings, published_threshold_settings, published_osm_water_infrastructure, published_government_lab_statistics, published_measurements, published_groundwater_stations, published_wqmis_sync_status

**functions** — rls_auto_enable, handle_new_auth_user, ecogene_request_limit, import_nwdp_groundwater, ingest_wqmis_batch, browse_wqmis, store_gov_batch

## 6. Accessibility and mobile

Chrome English route sweep at 1440. Repeated all 22 paths with Kannada selected at 320, 360, 390, 768, 1024, 1440 and 1920 CSS pixels, including redirect targets and the disabled 404. Compared document scrollWidth to viewport after resize. No document-width overflow detected in these 154 observations. This does not rule out internal clipping, late-loaded changes, small buttons, inaccessible map gestures or horizontal table scrolling. Separate populated Mysuru result at 320px also measured 320px in both languages.

- Kannada persisted across navigation and reload. Home, Reporting and Education headings changed. Water Quality, Laboratories, Groundwater, Analytics, Districts, Research, Advanced Map, Alerts, Brief, Sources, Devices and Lab Records retained English headings. Mysuru selection survived switching but not reloading. Sample counts, Tested and Collected labels, footer and alert filters stayed English. An attempted named Active filter click timed out in one run, then the control was found and clicked on retry. No assertion of filter accuracy from that click.
- At 320 and 360 the menu stayed expanded after Escape with focus on its toggle. Branch AppShell attaches Escape to nav, a sibling of the toggle. AI composer has accessible name “Your question” but no h1 on the inspected page. Short inline links on district and research tables warrant hit-area review. Height alone is insufficient to determine conformance.
- Suggested paired explanations: TDS — dissolved substances measured together. Turbidity — how cloudy water appears. pH — how acidic or alkaline water is. WQ1 — planned and completed testing of water sources. WQMIS — the government's Water Quality Management Information System. Retain original units, source labels and methodology.
- Coverage limits: no physical phone, assistive-technology certification, full contrast audit, exhaustive control activation, privileged role checks, real notifications, GPS consent, printing, external-link availability check, production uploads, mutations or email. All unexercised controls in SOURCE_TRACE remain NOT VERIFIED. No changes to product code, schema, records, privileges or deployment. The next phase requires user review.


## Follow-up after local implementation

The preceding observations remain the pre-change baseline. The [updated register](UX_ISSUE_REGISTER.md#recovery-branch-implementation-update) and [implementation report](IMPLEMENTATION_REPORT.md) supersede the original open-item status for the recovery worktree. Production remains on the deployment associated with bb41114 at inspection.

- FIXED locally · U01–04, U09–14. Both geographic spellings now return the same 23 records. All 13 date conflicts were verified in the sample export. The archive, lab finder, sample download, map recovery, village selection and mobile keyboard flows were exercised.
- PARTIALLY FIXED · U05, U07, U08, U15, U16, U17. The educational district gate is removed. The guide has bounded coverage. Credentialed tests, external release configuration, linguistic review and full assistive technology checks remain.
- BLOCKED · U06. The [migration reconciliation](MIGRATION_RECONCILIATION.md) identifies missing objects and distinguishes matching SQL from timestamp overlap. No schema or policy was changed.

Final local checks passed 116 tests, lint, production build and a 22-route bilingual scan across seven widths. The gated review page remains disabled. Real community submissions and private storage were not exercised. Release remains on hold.
