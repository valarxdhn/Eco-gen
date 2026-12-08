# Bug and risk register

8 December 2026. Reproduction below uses source inspection, harmless in-memory cases, existing GETs or read-only catalog queries. No security exploit, destructive test or live submission was performed. Severity follows observable user impact. No confirmed P0 exposure was established. Effort S ≤ 1 engineer-day, M 2–5 days, L roughly 1–2 weeks before external review.

## EW-01 · P1 · Public data routes reject valid reads

**Evidence class:** Confirmed runtime. **Location:** src/lib/supabase.js · publicReadClient; src/lib/dataService.js · listGovRecords, listReadings, listReports, listLabRecords, listAlerts.

**Evidence and verification:** GET /api/gov-data gives 500 rls_denied; 11 rows exist. No anonymous table grants or public views.

**Cause and impact:** Anonymous client targets staff-only base tables. All supported public listings lose their primary data.

**Correction:** Define approved fields/rows per dataset. Publish constrained read models, and use session-bound staff reads. Preserve private grants.

**Dependencies:** Product access decision; database baseline. **Estimated effort:** L.

## EW-02 · P1 · Unsupported sample and village safety labels

**Evidence class:** Confirmed in memory. **Location:** src/lib/wqmisNormalizer.js · deriveContaminationStatus; src/lib/wqmisService.js · listWqmisRecords.

**Evidence and verification:** Pure parser with location and pH 7 alone returned safe. Bacteriological text ‘not detected’ returned contaminated.

**Cause and impact:** Substring rules ignore negation; any tested parameter can qualify a sample. Aggregating these labels to villages enlarges the claim.

**Correction:** Report per-parameter observations and source determinations separately; require coverage, dates, units and reviewed criteria before any overall label.

**Dependencies:** Water-quality domain review. **Estimated effort:** L.

## EW-03 · P1 · Units, dates and limits lose meaning

**Evidence class:** Confirmed code. **Location:** src/lib/wqmisNormalizer.js · parseWq4Row, toNullableDate; src/lib/govData.js · toIsoDate; src/lib/supabaseDataLayer.js · PARAM_SPECS.

**Evidence and verification:** Trace observed_value assignment with unit column. Parser accepted 31/02/2025 as 2025-02-31. Year becomes January 1. pH bounds occupy acceptable/permissible fields.

**Cause and impact:** Numerical comparisons lack dimension conversion, calendar validation and source precision. Detection-limit text becomes null.

**Correction:** Retain original quantity/qualifier/date precision; normalize only supported compatible units; version standards and use interval fields.

**Dependencies:** 02 and domain review. **Estimated effort:** L.

## EW-04 · P1 · Staff provisioning and role definitions disagree

**Evidence class:** Confirmed catalog/code. **Location:** src/lib/auth.js · getStaffSession; src/app/api/auth/session/route.js · POST; supabase/schema.sql · profiles.

**Evidence and verification:** Compare the live profiles constraint and its zero-row count with getStaffSession’s admin/moderator predicate and route checks.

**Cause and impact:** No current profile can complete staff sign-in. Code ignores the deployed staff role. Many writes use privileged clients after a shared staff gate, losing DB role distinctions.

**Correction:** Map role/action permissions explicitly; provision approved profiles outside this audit. Test staff, moderator, admin and ordinary users independently.

**Dependencies:** Document intended permissions. **Estimated effort:** M.

## EW-05 · P1 · Checkout cannot reproduce deployed security and schema

**Evidence class:** Confirmed catalog. **Location:** supabase/migrations/20261206_ecogene_live_reconciliation.sql; supabase/schema.sql; supabase/init.sql.

**Evidence and verification:** Compare six same-version local files and 14 remote ledger entries; only deployed DB has the additional lab statistics/sync and groundwater tables.

**Cause and impact:** Overlapping initializers and policy resets make clean installation and safe recovery uncertain.

**Correction:** Capture and review canonical schema and role grants; rehearse fresh install and restore on isolated DB.

**Dependencies:** Database owner and backup. **Estimated effort:** L.

## EW-06 · P1 · Automatic WQMIS collection yields no samples

**Evidence class:** Confirmed source probe. **Location:** src/lib/wqmisCollector.js · collectWqmisReport; src/app/api/wqmis/sync/route.js · POST.

**Evidence and verification:** Call the collector only for Karnataka FY 2025–26, WQ1 through WQ6. First five returned fallback; WQ6 request failed.

**Cause and impact:** District lookup works, report data contract does not deliver samples for these filters. WQ4 requests only first 50 rows of one parameter. Unknown states default to ID 15.

**Correction:** Validate supported state/report contracts, fail unmatched locations explicitly, paginate and reconcile counts; keep official export path.

**Dependencies:** Supported official sample/export. **Estimated effort:** L.

## EW-07 · P1 · Multi-table imports and audit evidence can diverge

**Evidence class:** Confirmed code. **Location:** src/lib/wqmisService.js · upsertWqmisRecords, recordWqmisSyncHistory, retryFailedWqmisImports; src/lib/auth.js · recordAuditLog.

**Evidence and verification:** Trace successive raw, normalized, government mirror and relational requests. Audit insert and retry flag update do not inspect returned errors.

**Cause and impact:** Mid-batch failure leaves partial durable state. Import totals, retry state and operator history can disagree.

**Correction:** Use an atomic batch boundary or resumable job ledger, stable identities and checked result objects for every write.

**Dependencies:** 05; staging fault tests. **Estimated effort:** L.

## EW-08 · P1 · Distinct samples can be discarded as duplicates

**Evidence class:** Confirmed code. **Location:** src/lib/dataService.js · upsertGovRecords; src/lib/wqmisNormalizer.js · finalizeRecordId.

**Evidence and verification:** Inspect conflict key source_agency/station_name/sample_date. WQMIS identity without sample ID hashes a subset of parameter values.

**Cause and impact:** Same-day samples at a station or same-named stations may collide. Ignore-duplicate also suppresses legitimate corrections.

**Correction:** Use dataset-scoped source identifiers, original source file and row fingerprints, explicit revision policy.

**Dependencies:** Source identity contract. **Estimated effort:** L.

## EW-09 · P2 · Health status conflates access, availability and ingestion

**Evidence class:** Confirmed runtime/code. **Location:** src/app/api/health/route.js · inspect, classify.

**Evidence and verification:** GET /api/health returned admin/schema CONNECTED, supabase AUTHENTICATION_FAILED, ingestion SOURCE_UNAVAILABLE. Catalog independently showed data.

**Cause and impact:** Anonymous probe measures permissions; historical row existence cannot attest current batch success. Index HTML alone can mark WQMIS connected.

**Correction:** Split transport, auth, public permission, dataset freshness, and last verified job; distinguish role denial and upstream availability.

**Dependencies:** 01, 07. **Estimated effort:** M.

## EW-10 · P2 · User-facing panels mask or amplify partial failures

**Evidence class:** Confirmed code. **Location:** src/components/DashboardClient.jsx · loadDashboard; src/components/SituationBriefClient.jsx · loadBrief; src/app/api/correlations/route.js · GET.

**Evidence and verification:** Follow Promise.all and .ok branches. Transport rejection aborts whole batch. Resolved HTTP failures can leave defaults/previous values; brief substitutes empty arrays.

**Cause and impact:** Healthy panels can disappear or produce apparent zero activity during an outage. Dashboard can throw before processing successful health data.

**Correction:** Handle each independent result explicitly, display failed/empty/stale separately, and cancel stale requests.

**Dependencies:** 01, 09. **Estimated effort:** M.

## EW-11 · P2 · Historical summaries and pages have hidden bounds

**Evidence class:** Confirmed code. **Location:** src/components/AnalyticsClient.jsx · computeSummary; src/app/api/readings/route.js · GET; src/lib/wqmisService.js · listWqmisRecords.

**Evidence and verification:** Analytics computes over 15 rows per page. Combined reads request 500 per source; WQMIS reads up to 20,000 then slices locally.

**Cause and impact:** Users can infer dataset-wide trends from page stats. Later source rows disappear from totals; repeated full scans waste bandwidth.

**Correction:** Use stable database pagination and separate filtered aggregates/export metadata. Make scope visible.

**Dependencies:** 01, representative volume. **Estimated effort:** M.

## EW-12 · P2 · Map tooltip accepts external text as markup

**Evidence class:** Potential security risk. **Location:** src/components/RiskMapInner.jsx · RiskMapInner.

**Evidence and verification:** Review bindTooltip(pin.title) against Leaflet string handling. No active browser security test conducted.

**Cause and impact:** Untrusted marker titles reaching the map could render unintended markup.

**Correction:** Use an element with textContent for labels and verify title handling with literal formatting characters.

**Dependencies:** Public projection and mapping data. **Estimated effort:** S.

## EW-13 · P2 · Abuse controls and upload checks are process-local or metadata-only

**Evidence class:** Confirmed code. **Location:** src/lib/rateLimit.js · checkRateLimit, getClientIp; src/lib/upload.js · validateUploadFile.

**Evidence and verification:** Inspect Map lifetime, forwarded-header handling, allowed MIME/size checks; compare session POST with report/ingest throttles.

**Cause and impact:** Per-instance counters diverge, idle keys accumulate, and MIME declarations alone cannot verify file contents. Impact depends on deployment proxy.

**Correction:** Bound/expire counters and trust only configured ingress; validate file signatures and dimensions; set provider login limits.

**Dependencies:** Deployment and object-store configuration. **Estimated effort:** M.

## EW-14 · P2 · IoT batches can lose timestamp-less readings

**Evidence class:** Confirmed code. **Location:** src/lib/dataService.js · ingestDeviceReadings; firmware/ecogene_esp32/ecogene_esp32.ino · send buffer.

**Evidence and verification:** A single nowIso is assigned before the loop; device_id/recorded_at is the uniqueness key. Firmware permits missing time.

**Cause and impact:** Distinct readings in one untimed batch can be treated as duplicates; preflight reads also use the denied public path. Hardware and calibration unverified.

**Correction:** Require an acquisition ID/sequence and clock-quality flag, scoped internal reads and calibrated, certificate-validated bench test.

**Dependencies:** 01; hardware available for later acceptance. **Estimated effort:** M.

## EW-15 · P2 · Offline retries can resubmit reports

**Evidence class:** Confirmed code. **Location:** src/components/ReportsClient.jsx · syncOfflineReports; src/lib/dataService.js · createReport.

**Evidence and verification:** Review queued JSON replay and server-generated random ID on each request.

**Cause and impact:** If acknowledgement is lost after persistence, the next retry can create a second incident.

**Correction:** Use a client submission identifier and unique server-side idempotency constraint; exercise interrupted acknowledgement.

**Dependencies:** Database baseline. **Estimated effort:** M.

## EW-16 · P2 · Official sync can succeed with zero usable records

**Evidence class:** Confirmed code. **Location:** src/lib/govData.js · fetchDataGovInRecords; src/app/api/gov-data/sync/route.js · POST.

**Evidence and verification:** Trace a raw page whose records lack station/date/TDS/turbidity. upsertGovRecords([]) returns zero counts and the route returns ok true.

**Cause and impact:** An incompatible resource can appear operational. Single offset page does not constitute dataset synchronization.

**Correction:** Check normalization yield, expose unmapped fields, checkpoint pages, reconcile persisted results to provider total.

**Dependencies:** Valid dataset ID and configured OGD key. **Estimated effort:** M.

## EW-17 · P2 · Geographic lookup ties up a request and loses failure context

**Evidence class:** Confirmed code. **Location:** src/lib/overpassClient.js · fetchOverpassInfrastructure; src/app/api/osm/infrastructure/route.js · GET.

**Evidence and verification:** Inspect 95s timeout, up to two attempts per mirror, ten-minute in-process cache and swallowed correlation errors.

**Cause and impact:** Serverless deadline may expire; absent correlation can be shown as zero matches.

**Correction:** Use bounded job budgets, shared cache and explicit per-layer error state.

**Dependencies:** Deployment time limits. **Estimated effort:** M.

## EW-18 · P2 · Preliminary sensor provenance is overstated

**Evidence class:** Confirmed code. **Location:** src/lib/dataService.js · listReadings; src/app/api/readings/route.js · GET.

**Evidence and verification:** Every DB sensor row is assigned LIVE_ESP32; hardwareConnected is computed from returned historical rows.

**Cause and impact:** Historical or simulated submissions can imply a presently connected physical device. No devices/measurements exist today.

**Correction:** Use device origin, heartbeat freshness and calibration metadata; label historical connectivity separately.

**Dependencies:** Device identity contract. **Estimated effort:** M.

## EW-19 · P3 · Navigation and data-mode labels disagree across components

**Evidence class:** Confirmed code. **Location:** src/components/AppShell.jsx · navItems; src/components/StatusBadges.jsx · DataSourceBadge; src/lib/dataProvider.js · getDashboardData.

**Evidence and verification:** /brief omitted from shell nav list. Badge default in development differs from shell when app mode unset. rg getDashboardData finds only declaration.

**Cause and impact:** Poor discoverability and inconsistent provenance labels; duplicate dashboard composition can drift.

**Correction:** Use one display-mode helper; link brief intentionally and retire unused composition after consumer check.

**Dependencies:** Design review. **Estimated effort:** S.

## EW-20 · P2 · Dataset coverage exists only in database

**Evidence class:** Confirmed catalog/code. **Location:** src/lib/serviceSchema.json; src/lib/supabaseDataLayer.js · fetchWaterQualitySamples; src/components/LabRecordsClient.jsx.

**Evidence and verification:** 34 government lab aggregate rows and 120 groundwater records in DB. Application has no route reading these tables.

**Cause and impact:** An empty laboratory screen cannot establish that the government has no lab coverage; measurements and groundwater levels have different semantics.

**Correction:** Expose separately named read models with source metadata and appropriate access. Keep aggregates distinct from a named-facility directory.

**Dependencies:** 01, 05. **Estimated effort:** M.

## EW-21 · P1 · Undated samples acquire an artificial sampling time

**Evidence class:** Confirmed code. **Location:** src/lib/wqmisService.js · buildGovMirrorRow.

**Evidence and verification:** Follow the testing_date false branch: sample_date becomes nowIso. sync_batch_id receives the source record identifier.

**Cause and impact:** An old undated import can become the latest observation and collide differently on retry; batch attribution varies by row.

**Correction:** Store sample date as unknown, retain import timestamp separately, use a real shared batch identity and exclude undated measurements from chronological charts.

**Dependencies:** 03, 07, 08. **Estimated effort:** M.

## EW-22 · P2 · WQMIS upload can return success for all rejected rows

**Evidence class:** Confirmed code. **Location:** src/app/api/wqmis/import/route.js · POST.

**Evidence and verification:** Trace a parsed upload whose normalization rejects all rows. History status becomes failed, final response sets ok:true and HTTP 201.

**Cause and impact:** Staff see contradictory outcomes even though no measurement was accepted.

**Correction:** Distinguish rejection, duplicates-only, partial acceptance and persistence failure; return matching HTTP/body status.

**Dependencies:** 07. **Estimated effort:** S.

## EW-23 · P2 · Server messages can recommend obsolete SQL or reveal low-level errors

**Evidence class:** Confirmed code. **Location:** src/lib/wqmisService.js · formatSupabaseError; src/lib/supabase.js · classifyDatabaseError; src/app/api/wqmis/records/route.js · GET.

**Evidence and verification:** Compare missing-table guidance with README's explicit warning about replaying schema.sql. Inspect direct err.message in route response.

**Cause and impact:** Users may follow stale recovery advice or receive vendor internals. Message for 42501 also misidentifies grant failure.

**Correction:** Use stable codes, sanitized user messages and protected correlation-ID diagnostics. Link recovery to a verified migration ledger.

**Dependencies:** 05, 09. **Estimated effort:** S.

## EW-24 · P1 · Demo uploads and audit events can reach real services

**Evidence class:** Confirmed control flow; no live write attempted. **Location:** src/app/api/reports/route.js and src/app/api/lab-records/route.js, POST; src/lib/auth.js, recordAuditLog.

**Evidence and verification:** Inspect the upload branch before createReport/createLabRecord. It selects real Storage when Supabase credentials exist, independently of demo mode. recordAuditLog likewise checks configuration before choosing its destination.

**Cause and impact:** A development demo with real credentials can persist files or audit events to the connected project even when the business row goes to demo memory. The current production-mode audit did not exercise this condition.

**Correction:** Fence all persistence and notification adapters by trusted execution mode, and test demo mode with configured but instrumented external adapters. **Dependencies:** mode and client factories. **Estimated effort:** M.

## EW-25 · P1 · Situation brief treats absent measurements as zero

**Evidence class:** Confirmed code. **Location:** src/components/SituationBriefClient.jsx, loadBrief. **Verification:** Follow rows.map(Number) for a nullable turbidity_ntu or tds_ppm. JavaScript converts null to zero; the finite-number filter retains it. The analytics component already filters nulls first. **Impact:** Missing measurements lower reported averages, including archived reports where turbidity has no numeric result. **Correction:** Share a null-aware summary and show measured/missing counts. **Dependencies:** EW-03 and 10. **Effort:** S.

## EW-26 · P2 · Telemetry success can outlive failed side effects

**Evidence class:** Confirmed code. **Location:** src/lib/dataService.js, ingestDeviceReadings; src/lib/notifications.js, dispatchCriticalNotification. **Verification:** Inspect the check after the sensor insert and compare the unchecked results of alert insert and heartbeat update. Alerts are appended to the response regardless of insert error. Notifications catch transport failures without requiring an HTTP success. **Impact:** Operators can see successful alert creation without a durable alert or delivery. The ingest handler writes sensor_readings, while the separate fetchIotReadings helper reads iot_sensor_readings. The live public trigger inventory contained no automatic mirror. **Correction:** Define one telemetry read contract, verify writes, queue notification delivery and track its outcome. **Dependencies:** EW-07 and 14. **Effort:** M.


