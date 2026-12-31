# EcoGene Watch implementation and verification

Branch `fix/citizen-recovery-20261231` · local base `3aaa384dd11ecd3fc16dfd03b216c67a7bd3e185` · application baseline `7a93398`. These are working-tree changes only. See the [original audit](USER_EXPERIENCE_AUDIT.md), [register](UX_ISSUE_REGISTER.md) and [migration evidence](MIGRATION_RECONCILIATION.md).

**Release remains on hold.** FIXED means verified for the stated branch behavior. It does not certify production, completeness of the government's records, or safety of household water. No changes to database records, policies, credentials, storage, ingest jobs, dependencies, route definitions or framework. No commit, push, merge or deployment.

## Disposition

ID | Status | Cause, intervention and evidence
---|---|---
U01 | FIXED | Missing source alias excluded 23 chemistry records. Exact state-scoped matching now returns identical IDs with both names and 120 statewide. Source fields unchanged.
U02 | FIXED | Approval precedes collection in 13 upstream Yadgir entries. Show both dates, flag conflicts and guard latest-reading selection. All 13 checked through the public projection and CSV. Source chronology remains unresolved.
U03 | FIXED | A measured-only join hid incomplete panels. Separate unavailable fields now accompany measured values where the database supplies panel metadata. Genuine zero survives display and export. Missing values remain missing.
U04 | FIXED | Production and recovery differ in archive handling. The recovery API already counts matching live samples separately. Mysuru returned 148 archive entries with snapshotOnly true. Historic flags stay separate from current evidence.
U05 | PARTIALLY FIXED | Vercel metadata resolved the deployed Git revision. Recovery differs. Production runtime configuration and staging parity remain unverified.
U06 | BLOCKED | SQL history has differing versions and overlapping scripts. Two required relations are missing. See [migration review](MIGRATION_RECONCILIATION.md). No approved isolated database for changes.
U07 | PARTIALLY FIXED | Queue writes could overwrite new entries during sync. Added single-flight retry, timeout and receipt checks. Interrupted delivery retained the same pending item. Real delivery, uploads, moderation and access tests require staging.
U08 | PARTIALLY FIXED | Raw labels and dates bypassed localization. Public headings now switch, including redirected pages. Filters, sample details, warnings and chart dates improved. Secondary copy, provider errors and staff workflows need further language review.
U09 | FIXED | The recovery branch already had a directory missing from the observed release. Added session selection and text/type filtering. Mysuru returned four facilities, an unmatched filter cleared them and resetting restored results. No unverified contacts added.
U10 | FIXED | Case differences inflated totals. Research shows 12 grouped districts and the distribution at capture, including 1,992 of 2,044 in Yadgir. Vijayapura returned 15. Snapshot requires periodic refresh.
U11 | FIXED | Eligibility excludes the published JJM series. The brief and research page explain scope. A separate sample CSV follows the visible page. Verified a header-only restricted export and a populated 192-row sample export.
U12 | FIXED | Empty layers and failed reads lacked clear distinctions. Added explanations and reset. Browser checks confirmed five station pins, a marker click, empty filter, request failure with no stale pins and recovery.
U13 | FIXED | Component state was lost on refresh. A validated public hierarchy in tab session storage restored Mysuru → Piriyapatna → Abbalathi after language change and reload.
U14 | FIXED | Escape handling was nested below the toggle. The common container closes the menu and restores focus. Passed from toggle and inside navigation at 320 and 360 px.
U15 | PARTIALLY FIXED | An unconditional district gate intercepted education. Separate bounded bilingual explanations, context and evidence paths passed the requested prompts. Unrestricted general knowledge and arbitrary follow-ups remain outside this deterministic guide.
U16 | PARTIALLY FIXED | Operational labels and automatic staff requests confused visitors. Explained case status, checked session before private device reads and retained access checks. Staff and expired-session behavior needs staging.
U17 | PARTIALLY FIXED | Missing AI heading, short district links and unexplained codes. Added heading, keyboard focus styles, larger targets and WQMIS glossary. Full screen reader, physical device and zoom testing remain.

## Evidence and boundaries

### Geographic identity and data quality

- Compared the retained CGWB/NWDP source JSON with station joins. All 23 rows have Karnataka and the source district Dakshin Kannada. Station names matched and coordinates agreed within 0.001 degrees. Adantadka / BELTANGADI contributed 5, Addhole / PUTTUR 3 and Adyar / MANGALORE 15. The [district administration](https://dk.nic.in/en/collectorate/) provides geographic context. Only the complete district spelling was added to the existing aliases. Out-of-state and partial-name checks remain in tests.
- A read-only aggregate of 27,349 JJM parameter rows yielded 19,193 numeric values including 2,594 actual zeros, 8,156 nulls including 2,044 arsenic entries, and no missing units. These counts concern this source at audit time. The measured join still determines public sample eligibility. The additional panel projection lists names and missing-field reasons only. Older snapshots without panel metadata cannot establish completeness. Statistics and trends use qualified values and preserve units.
- All affected Yadgir source rows mapped collection and report approval fields to the stored dates. Approval is not independent evidence of the actual testing time. In 2026, collection → earlier reported test/approval, day/month and frequency, were 15/05 → 07/05 ×3, 15/04 → 06/04 ×4, 03/10 → 30/09 ×1 (Beeranal), 11/04 → 04/04 ×1, 01/06 → 07/05 ×1, 17/07 → 05/06 ×1, 18/05 → 07/05 ×1 and 14/09 → 09/09 ×1. Six read-only API date windows recovered all 13. CSV checks retained dates, source references and conflict flags on every affected sample. No inferred corrections.
- The dated JJM distribution is a stored aggregate across all JJM sample dates. Grouping trimmed case variants collapsed 13 names to 12. It must be refreshed separately from annual WQMIS testing totals. Directory listings, testing counts, L2 alerts and chemistry observations have different denominators.
- All 47 published rows in the restricted government series at baseline were JJM portal rows excluded by the existing publication rule. The public readings handler returned total 0 and a CSV containing a disclaimer and header. The separate water-quality download uses the current sample page, explicit missing statuses, source links and original dates. Eligible government downloads remain capped at 500 per request. A populated restricted series could not be exercised on current data.

### Guide and local evidence

The old endpoint checked for a district before deciding whether to look up data. The new handler examines the operation, subject, language, prior turns and location. Definitions bypass database access. Local queries use existing public projections, exact geography, dates and units. A place-only follow-up can reuse a previous lookup. The UI retains recent conversation turns and draft on transport error. Existing optional Groq formatting stays optional. No runtime model, paid service or user key is required.

All 18 earlier prompts and the additional groundwater contamination wording were replayed through the local POST handler. The two location requests returned scoped unavailability, 17 educational prompts answered directly. Additional checks covered groundwater causes after the Mysuru query, Kannada pollution and prevention, Kannada district recognition, unsupported questions, identical repeats, empty/whitespace, wrong turn order, 2,001 characters, no network, a lab lookup and the English spelling Dakshin Kannada. Mangaluru is scoped to the published block in Dakshina Kannada. No matching usable data returned there or for Mysuru groundwater levels. Separate positive checks returned 3 chemistry readings in Dakshina Kannada, 5 TDS results in Yadgir and Mysuru sample evidence. Parameter replies inspect up to 25 samples and report at most 5 readings. Absence within this window does not establish district-wide absence.

Educational treatment and nitrate wording was checked against [CDC treatment guidance](https://www.cdc.gov/drinking-water/about/about-home-water-treatment-systems.html), [CDC chemical information](https://www.cdc.gov/drinking-water/causes/chemicals-that-can-contaminate-tap-water.html) and [Minnesota Department of Health nitrate guidance](https://www.health.state.mn.us/communities/environment/water/contaminants/nitrate.html). This is a bounded guide. Unknown questions can receive a scope explanation. It cannot diagnose a water supply.

## Files changed

- `src/app/api/ecogene-ai/route.js`
- `src/app/globals.css`
- `src/app/research/map/page.js`
- `src/app/research/page.js`
- `src/components/AlertsClient.jsx`
- `src/components/AppShell.jsx`
- `src/components/AreaAlerts.jsx`
- `src/components/CitizenHome.jsx`
- `src/components/DevicesClient.jsx`
- `src/components/DistrictCoverage.jsx`
- `src/components/EcoGeneChat.jsx`
- `src/components/EcoGeneChat.module.css`
- `src/components/GroundwaterDashboard.jsx`
- `src/components/GroundwaterRelease.jsx`
- `src/components/LabFinder.jsx`
- `src/components/LabRecordsClient.jsx`
- `src/components/ReleaseLayout.jsx`
- `src/components/ReportsClient.jsx`
- `src/components/RiskMapWrapper.jsx`
- `src/components/SituationBriefClient.jsx`
- `src/components/WaterQualityResults.jsx`
- `src/context/LanguageContext.jsx`
- `src/lib/areaAlerts.js`
- `src/lib/citizenWater.js`
- `src/lib/csv.js`
- `src/lib/ecogene-ai/citizenAnswer.js`
- `src/lib/ecogene-ai/evidence.js`
- `src/lib/i18n.js`
- `src/lib/karnatakaScope.js`
- `src/lib/supabaseDataLayer.js`
- `data/official/jjm-coverage-2026-12-31.json`
- `src/components/PublicExport.jsx`
- `src/components/SampleQuality.jsx`
- `src/lib/ecogene-ai/district.js`
- `src/lib/ecogene-ai/education.js`
- `src/lib/ecogene-ai/observations.js`
- `src/lib/ecogene-ai/question.js`
- `src/lib/sampleQuality.js`
- `src/lib/selectedPlace.js`
- `tests/guideAndExport.test.js`
- `tests/sampleQuality.test.js`

Documentation includes this report, the updated audit and issue register, and the new migration reconciliation. The dated JSON contains aggregate counts only.

## Regression record

- Final npm test passed 116 of 116 across 10 suites. ESLint, git diff --check and the Next.js 16.5 production build passed. The first build hit a Google font fetch failure. The successful build used the system certificate trust option NEXT_TURBOPACK_EXPERIMENTAL_USE_SYSTEM_TLS_CERTS=1. An intermediate test caught mismatched translation keys. Shared fallback keys restored parity without changing that test.
- The read-only harness ran branch route handlers with outbound requests limited to GET and HEAD on the intended Supabase REST origin. An early repeated chemistry read returned 503. Later runs passed both spellings, statewide chemistry, 120 level readings over 5 stations, 19 Beeranal samples, 15 Vijayapura samples and 148 archived Mysuru tap samples. The transient failure remains a reliability watch item. No credentials were placed in the browser.
- Chrome exercised 22 route entries in English and Kannada at 320, 360, 390, 768, 1024, 1440 and 1920 px. Final pass had no page exceptions or document-level horizontal overflow. The 21 reachable destinations include redirects. The disabled /water-quality/review correctly returned 404 under its existing feature flag. The district example and EcoGene AI retain their proper names. These checks do not prove all internal tables, dialogs, translations or protected actions.
- Local browser paths included invalid session data, village refresh, language persistence, laboratory search/reset, keyboard Escape, bilingual chat and follow-ups, aborted AI request with draft retry and clear, anonymous device access without staff API calls, and a queued report with the POST intercepted and aborted once. No real report, image, email or moderation event was sent.
- The local server had no production secrets. Browser network replay used actual read-only API responses for Mysuru history, the restricted series preview, the first 12 Beeranal samples and five groundwater sites. The map test filtered actual statewide station data to Mysuru, simulated an unavailable request for another district, clicked a vector marker and cleared the filter. An intermediate run caught stale markers after a failure. Moving payload checks ahead of caching fixed the recovery path. The final rerun passed. External tile delivery and hardware were outside this check.
- Routes tested were /, /water-quality, /laboratories, /districts, /districts/187, /groundwater, /analytics, /research, /research/map, /reports, /ai, /alerts, /brief, /sources, /education, /devices, /lab-records, /water-quality/review, /admin, /monitoring, /map and /wqmis.

## Release gates and rollback

1. Vercel associated the production alias with deployment `dpl_A7MoGPkTuhQgjV3dghFVgxaJAf2u` and Git metadata `bb411146f82e26a9a8dd5d7695750aacd006b7fd`. Reconfirm this and any uncommitted build inputs at release time. The current website does not include these local changes.
2. Reconfirm the intended Supabase project against the deployment configuration. The read-only target matched the existing workspace project. Production environment variables, deployed project binding and staging target still require independent verification.
3. Follow the migration review on an approved clone. Test staff view permissions, citizen lab review gating, anonymous projections, role expiry, bucket privacy and negative access cases. Do not replay the five-file count difference.
4. In authorized staging, submit a report with and without an image, verify one receipt after retry and duplicate rejection, simulate storage failure and review publication, privacy and opt-in email behavior. Recheck every P1 path with real staging credentials. Review Kannada with a fluent speaker and test assistive technology.
5. Repeat build, lint, automated tests, public API comparisons and browser journeys on the approved candidate. Obtain explicit release approval. Retain the previous deployment and environment mapping. If key counts, disclosure boundaries, navigation or submissions regress, restore the prior verified deployment alias and recheck it. No database rollback is required for this patch.


## Recovery implementation checklist · E1–E24

This section supersedes earlier implementation statuses for the local candidate only. [Original defects](FINAL_ISSUE_REGISTER.md) and [retest log](FUNCTIONAL_TEST_REPORT.md). FIXED describes local scope with evidence. PARTIAL includes remaining verification gaps. BLOCKED requires authorized infrastructure. Files below include existing recovery changes retained after verification. Paths are relative to src/components, src/lib and src/app, with samples/route.js under api/water-quality. Coverage JSON is under data/official.

| ID | Priority | Defect | Status | Files touched or retained | Implementation | Evidence and residual limitation |
|---|---|---|---|---|---|---|
| E1 | P1 | Village scope | FIXED | water-quality/page.js, WaterQualityResults.jsx, samples/route.js, supabaseDataLayer.js, sampleSnapshot.js, sampleExport.js | Preserved initial hierarchy. Added URL, page, method and exact sample handling with fail-closed response checks. | T11–13, 19 SQL and replay samples across two pages. Seven malformed requests rejected. Unknown but structurally valid triples can yield no matches. No exhaustive geographic registry. |
| E2 | P1 | Alert freshness | FIXED | areaAlerts.js, AreaAlerts.jsx | Count distinct recent non-archive collections separately from total and dated flags. Show window, latest test and archive status. | T7, T42, date/duplicate tests. Mysuru archive 148 latest 10 Nov. When live retrieval fails a failure notice takes precedence over claiming absence. |
| E3 | P1 | Reference meaning | FIXED | CitizenHome.jsx, ObservationInfo.jsx, WaterQualityResults.jsx | Source flags and numeric limits labelled separately. No inferred passing status. Unverified standard edition explicit. | T14, shared detail replay. No verified edition metadata in current projection. No independent compliance calculation. |
| E4 | P1 | Incomplete chemistry panel | FIXED | sampleQuality.js, SampleQuality.jsx, ObservationInfo.jsx, csv.js | Retained existing measured/unavailable panels and zero handling. Expanded provenance, units and eligibility in export. | T15. 27,349 fields, 8,156 missing including all 2,044 arsenic, 2,594 numeric zeros. No upstream value reconstructed. |
| E5 | P1 | Source chronology | PARTIAL | SampleQuality.jsx, areaAlerts.js, ObservationInfo.jsx, csv.js, ecogene-ai/observations.js | Keep original dates and warnings. Conflicts excluded from freshness and recency. Exact links preserve evidence. | T15. All 13 counted again. Beeranal conflict exported. Earlier six-window check retained. No new exhaustive rendering of every conflict across surfaces. |
| E6 | P1 | Groundwater coverage | FIXED | karnatakaScope.js, publicGroundwater.js | Retained validated district alias and scoped queries. No second normalization layer. | T17–21. DB confirms 23 Dakshin Kannada. Existing alias tests and saved real API records total 120. No new authenticated HTTP-to-database comparison. |
| E7 | P1 | Geographic bias | FIXED | research/page.js, jjm-coverage-2026-12-31.json | Retained dated distribution and denominator. No statewide risk score. | T16. DB confirms 12 case-normalized districts and 1,992/2,044 Yadgir. Snapshot needs refresh after new imports. |
| E8 | P1 | Kannada place search | PARTIAL | citizenPlaces.js, ecogene-ai/district.js, PlaceSearch.jsx | Use existing Kannada district names, same-name matches and supplied native village names. Shared selection IDs. | T3. ಮೈಸೂರು matched Mysuru. Directory contains 12,610 entries with a second name. No claim that all blocks/villages have verified aliases. |
| E9 | P1 | AI routing | FIXED | ecogene-ai/question.js, education.js | Household safety and home kit guidance, Kannada definition and separate groundwater explanation. Retain location evidence path. | T28–34. Seven required prompts exercised. Deterministic, no arbitrary question coverage. Native clinical review outstanding. |
| E10 | P1 | Staff combined reads | BLOCKED | api/readings/route.js, staff_measurements_repair.sql inspected only | No role or schema edits. Existing staff gate retained. | T53. Missing staff_measurements. No authorized staging branch for permitted/denied checks. |
| E11 | P2 | Location continuity | FIXED | selectedPlace.js, CitizenHome.jsx, WaterQualityResults.jsx, PlaceSearch.jsx | Session location, explicit durable save, forget and invalid hierarchy rejection. Removed directory loading on memory-button focus. | T8–10. New tab, reload, forget and Kannada switch. Other open tabs retain their independent session selection. No GPS stored. |
| E12 | P2 | Suggestion keyboard | FIXED | PlaceSearch.jsx, CitizenHome.jsx, WaterQualityResults.jsx | Shared combobox, active descendant, arrow navigation, Enter, Escape, status and hydration guard. | T5, T49. Chrome keyboard checks. Screen-reader hardware not exercised. |
| E13 | P2 | Lab handoff | PARTIAL | LabFinder.jsx, laboratories/page.js | Preserve district when finding laboratory-method records. Dated editorial data contract for services, phone, fees and intake. Unknowns explicit. | T22–24. Four Mysuru facilities and one filtered. No verified contact source supplied. No fees invented. |
| E14 | P2 | Report tracking | BLOCKED | ReportsClient.jsx, api/reports/route.js reviewed | No private receipt endpoint before verified lifecycle. Kept consent and queue safeguards. | T25–27. Offline abort, conflict and validation only. Server persistence, private lookup, photo access and moderation need staging. |
| E15 | P2 | Research export | FIXED | PublicExport.jsx, ObservationInfo.jsx, csv.js, sampleExport.js | Retained eligibility preview. Added scoped all-page download with count, duplicates, changed selection and error guards. Query, original ID, unit, dates, missing status, source, retrieval time and content fingerprint included. | T36–37. 12 samples / 192 fields and 19 / 316 in replay. Does not freeze database revisions during export. |
| E16 | P2 | Assistant depth | PARTIAL | ecogene-ai/question.js, education.js | Retain last topic for rephrasing, translate follow-ups, add shorter household and quality answers. | T30–31. Causes and prevention and simple Kannada exercised. Some topics reuse original text. No open-ended reasoning. |
| E17 | P2 | Kannada details | PARTIAL | i18n.js, DistrictAnalytics.jsx, SituationBriefClient.jsx, AlertsClient.jsx, water-quality/page.js | Corrected chart/table names, sample scope and selected errors. | T39, T47–50. Bilingual route scan and Mysuru analytics. Some official and secondary text remains English. Native review pending. |
| E18 | P2 | Touch targets | PARTIAL | globals.css, PlaceSearch.jsx | Increase touch heights and constrain responsive widths, use visible option focus. | T48, T51. Nine widths and enlarged Kannada sample. No full hit-region or physical-device audit. |
| E19 | P2 | Repeated session calls | PARTIAL | AlertsClient.jsx | Deduplicate pending session reads, reuse only anonymous result for filters, revalidate on explicit refresh, cancel obsolete loads. | T42. One session request through three filter changes. Real signed-in transitions still need staging. |
| E20 | P2 | Area response | PARTIAL | api/alerts/area/route.js, CitizenHome.jsx, AreaAlerts.jsx | Expose handler duration and limit directory waits. Preserve cancellation and keyed request state. Do not cache across places. | T52. Slow-link and race results in test report. Hosted database tail latency unresolved. |
| E21 | P2 | Monitoring scope | FIXED | i18n.js, CitizenHome.jsx, ObservationInfo.jsx | Explain proposed sensors and current published results separately. Label dates and sources. | T43. Education route rendered. No hardware required or represented as active in revised scope copy. |
| E22 | P2 | Device access | PARTIAL | DevicesClient.jsx | Existing anonymous gate plus allowed role check and clearing data on failed refresh. | T44–45. No anonymous scope=staff requests. Signed-in and revoked role scenarios unverified. |
| E23 | P3 | Brief timestamp | FIXED | SituationBriefClient.jsx, i18n.js | Validate reversed range before requests and suppress stale generated time. Retry uses cancellable effect. | T41. Reversed dates show correction and no generated timestamp. Live successful refresh after failure still needs configured test target. |
| E24 | P3 | Parameter wrapping | PARTIAL | globals.css, WaterQualityResults.jsx | Stack scientific values on narrow screens. Use ordinary word wrapping with emergency fallback for long unbreakable strings. | T14, T48. Kannada sample at 320px and 200% text size fit. No universal proof of wrapping for every unit or browser zoom. |

### Additional functionality

- A saved place on this device is optional. Session selection remains separate. Opt-in comparison stores up to five displayed public sample IDs, dates and parameter values for the saved place, no GPS, account or citizen reports. Forget removes the saved comparison. It distinguishes list arrivals, value changes and departures, with unchanged observations remaining unchanged. A changed list is not evidence of publication or re-import.
- ObservationInfo groups recency, source, missing comparison basis, public link and educational entries with existing panels. Sample IDs resolve against the published JJM projection. No private uploads are linked. Direct sample links are independent of the fiscal-year filter. Historical revisions, verified standard editions and publication dates are not available from this projection.
- Filtered CSV walks pages sequentially, validates scope, duplicates, total and visible IDs and supports cancellation. The dictionary is in the UI. The optional SHA-256 column fingerprints the pre-metadata CSV. It is not an official dataset version or a guarantee of transaction-level consistency.
- Pilot laboratory fields use the existing facility entry with an optional verification object containing source, date, phone, services, intake and fees. The supplied directory has names, addresses and types only. No new facility details or contact confirmations were supplied.
- Tests added in tests/recoveryJourneys.test.js. No added packages, deployment changes, schema changes or real submissions.
