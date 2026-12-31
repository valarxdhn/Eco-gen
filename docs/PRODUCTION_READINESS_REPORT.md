# EcoGene Watch production readiness

**NOT READY FOR PRODUCTION** · 31 December 2026 · Release decision **FAIL**

The recovery branch passed the local regression gate. The connected database lacks two objects required for the full feature set. No separate EcoGene staging target or approved test accounts were available to prove citizen delivery, private uploads or moderation. Keep the existing deployment in place.

The candidate is the uncommitted working tree on `fix/citizen-recovery-20261231` at `3aaa384dd11ecd3fc16dfd03b216c67a7bd3e185`, including the earlier recovery changes. That Git revision alone will not reproduce this candidate. Local tests used http://127.0.0.1:3189. No database change, migration application, production submission, upload, email, commit, push, merge or deployment occurred.

Read alongside the [original UX audit](USER_EXPERIENCE_AUDIT.md), [issue register](UX_ISSUE_REGISTER.md), [implementation report](IMPLEMENTATION_REPORT.md) and [file-by-file SQL comparison](MIGRATION_RECONCILIATION.md). These results supplement the prior 10 fixed, 6 partial and 1 blocked findings.

## Verification decisions

PASS means the stated check succeeded. FAIL means an observed mismatch. BLOCKED requires an unavailable target or permission. NOT VERIFIED means the available evidence cannot establish the claim.

| Area | Status | Evidence and boundary |
|---|---|---|
| Deployed identity and configured public database origin (U05) | PASS | Vercel deployment metadata, live mode and project URL matched the audited project. |
| Complete production configuration parity | NOT VERIFIED | Local preview has no runtime secret file. Provider, email and protected sessions were not exercised. |
| Database object readiness (U06) | FAIL | Both required relations absent, including the combined staff view. |
| Migration application and signed reconciliation | BLOCKED | An authorized clone and review are required. |
| Public geographic, sample and alert reads (U01–04, U10) | PASS | Checks below used existing data through local handlers restricted to database reads. |
| Report validation and local recovery (U07) | PASS | Unit and intercepted browser tests covered invalid forms, retries and duplicate feedback. |
| Actual receipt, file delivery, storage access, moderation, status transition (U07) | BLOCKED | No authorized staging target. |
| Kannada public navigation and tested labels (U08) | PASS | Visible route scans, language persistence, error messages and real sample replay. |
| Complete linguistic and assistive technology acceptance (U08, U17) | NOT VERIFIED | Private branches, native review, physical devices and a human screen-reader pass remain. |
| Lab discovery, exports, map, location and menu (U09, U11–14) | PASS | Browser scenarios described below. |
| Bounded educational and data assistant (U15) | PASS | Scoped test corpus and evidence controls passed. Universal open-ended behavior is not established. |
| Anonymous devices and public alerts (U16) | PASS | No automatic staff device requests in anonymous browser. Case state and historical evidence are separated. |
| Authenticated and expired sessions (U16) | BLOCKED | Requires staging roles. |
| Automated checks and production build | PASS | 117/117 tests, ESLint, Next production build and whitespace check. |

## Database reconciliation and staging instructions

Only the default Supabase branch was listed for this project. Another visible project was not designated for EcoGene testing. The configured production URL matches the audited target. Neither target was used for staging writes.

The read-only recheck compared all 31 repository filenames and normalized SQL hashes with all 26 ledger entries. Eleven match version and text. Three text matches use other timestamps, namely DPCC relational backfill at 20261207165056, NWDP groundwater at 20261207175700 and explicit incident approval at 20261207182149. Seventeen files have no matching text. The remaining 12 remote entries include unrelated work and differently scoped scripts. Whitespace and semicolon stripping is a comparison aid only. Two WQMIS snapshot tables exist despite missing local version IDs. Do not infer five pending migrations or mark versions applied by filename. The linked migration comparison is the complete ledger and disposition.

| Dependency | Status | Evidence |
|---|---|---|
| public.staff_measurements | FAIL | The combined staff branch in src/app/api/readings/route.js requires this view. All three underlying relations exist. The public published_measurements view uses published_gov_water_records and published_sensor_readings. It cannot substitute for the full staff union. |
| public.citizen_lab_reviews | FAIL | src/app/api/citizen-labs/route.js requires private originals, document and report hashes, readings, review status and metadata. lab_records stores individual lab results and lacks this lifecycle. The citizen review feature remains disabled. |
| Policy and bucket inventory | PASS | 58 public policies, zero public tables without RLS, four storage object policies and both lab-documents and community-report-images private. This does not prove role-specific access. |

### Safe staging sequence, not executed

1. Obtain an explicitly designated non-production Supabase project, application origin and test roles. Compare project references against production and stop on any match. Disable outbound delivery to real recipients. Use synthetic fixtures, private test buckets and a verified restore point.
2. Record the staging ledger, schema definitions, index and grant inventory. Compare those with the linked reconciliation and inspect dependencies on the clone. Review each divergent script by object. Preserve existing snapshot tables and unrelated migration history.
3. If still absent, review an isolated forward migration based on supabase/staff_measurements_repair.sql against 20261209120000_karnataka_public_water_scope.sql. Check types and provenance for gov_water_records, gov_additional_samples and sensor_readings. Preserve security_invoker and service-only SELECT. Check unit and date alignment and duplicate identities. Do not replay the broad scope script.
4. Review 20261216040855_citizen_lab_review.sql separately. Confirm retention rules for private encoded originals, unique hashes, MIME, size, status constraints and place index. Require RLS, no public/anonymous/authenticated table access and only necessary service operations. Keep the feature flag off until approval and negative tests pass.
5. Apply only reviewed forward changes to the approved clone under a separate authorization. Verify definition and permissions before and after, test anonymous denial, staff reads, reviewer-only transitions, public redaction, and restore rehearsal. Record the reviewed versions. No ledger edits are justified by this check alone.

## Community workflow

The browser uses a stable submission identifier. src/lib/dataService.js uses that identifier as community_reports.id, which has a primary key. That is the uniqueness mechanism. The route handles duplicate inserts and private upload cleanup. Permanent delivery and exactly-once storage behavior cannot be inferred from the primary key.

- PASS · An empty form was invalid with five invalid controls and no POST. Tests covered ID reuse, editing and file changes, failed local writes, invalid and oversized photos, manual photo review, separate public approval and reviewed-letter handling.
- PASS · A forced network failure preserved the queued item. Previously a language switch triggered another attempted POST. Reproduced 1 → 2, changed the connection handler and verified 1 → 1. A simulated 409 on reconnect preserved the item and displayed Kannada guidance. The browser intercepted requests before delivery.
- BLOCKED · In staging, submit text only and a synthetic photo separately. Match each 201 receipt to exactly one row. Retry after losing a response, test concurrent identical IDs and confirm one durable row and one owned object. Test invalid content, storage denial, failed insert cleanup, offline retry and stable receipt handling. Verify direct public object access is denied. Exercise moderator approval, rejection and status updates, public redaction and staff audit writes with authorized accounts. Confirm department email remains opt-in with a test recipient. No synthetic case should reach a real citizen, agency or production queue.

## Production comparison

Vercel resolved ecogene-watch.vercel.app to `dpl_A7MoGPkTuhQgjV3dghFVgxaJAf2u`, READY, with Git metadata `bb411146f82e26a9a8dd5d7695750aacd006b7fd` on `codex/local-water-coverage`. Metadata identifies the recorded revision. It cannot prove that a local build had no uncommitted inputs. The project's current production-scoped public database URL matched the inspected project and the mode was live. Public and server database key entries were present. Secret values were not printed. No staging override, citizen review enablement, optional Groq or report email configuration was established. Recheck the environment tied to the actual candidate before promotion.

| Public check | Production GET | Candidate read-only handler |
|---|---|---|
| Groundwater chemistry, Dakshina Kannada | 200, 0 | 200, 23 with either validated spelling and matching IDs |
| Groundwater chemistry, statewide | 200, 97 | 200, 120 |
| Mysuru area alerts | 200, 148, snapshotOnly false | 200, 148, snapshotOnly true |
| Vijayapura samples | 200, 15, no unavailable-parameter list | 200, 15, panel status added |
| Restricted public government readings | 200, 0 eligible | 200, 0 eligible, CSV disclaimer and header only |

Production health and public reports returned HTTP 200. No production POST was tested. The candidate exposed 31 API handlers. Eight handler files differ from the production revision, covering area alerts, citizen labs, AI, groundwater, health, reports, report drafts and photo checks. The candidate removes the Gemini dependency. Report failure handling and audit persistence differ. A failed audit write must not masquerade as success. Verify staff moderation and rollback integrity in staging. Production showed the earlier lab overview and anomaly title. The candidate adds a lab finder and a named AI heading. All 22 tested route paths retained matching destinations, including /admin and /map to home for anonymous use, /monitoring to /water-quality and /wqmis to /sources.

## Routes and accessibility

| Requested route | Production HTTP | Local HTTP | Local heading, English / Kannada | Status |
|---|---|---|---|---|
| /laboratories | 200 | 200 | Find a water testing lab / ನೀರು ಪರೀಕ್ಷಾ ಪ್ರಯೋಗಾಲಯ ಹುಡುಕಿ | PASS for navigation |
| /water-quality | 200 | 200 | Water quality results / ನೀರಿನ ಪರೀಕ್ಷೆಯ ಫಲಿತಾಂಶಗಳು | PASS for navigation |
| / | 200 | 200 | Check water quality in your area. / ನಿಮ್ಮ ಪ್ರದೇಶದ ನೀರಿನ ಗುಣಮಟ್ಟ ಪರಿಶೀಲಿಸಿ. | PASS for navigation |
| /groundwater | 200 | 200 | Karnataka groundwater / ಕರ್ನಾಟಕದ ಅಂತರ್ಜಲ | PASS for navigation |
| /districts | 200 | 200 | Karnataka districts / ಕರ್ನಾಟಕದ ಜಿಲ್ಲೆಗಳು | PASS for navigation |
| /analytics | 200 | 200 | Source testing by district / ಜಿಲ್ಲಾವಾರು ನೀರಿನ ಮೂಲಗಳ ಪರೀಕ್ಷೆ | PASS for navigation |
| /districts/187 | 200 | 200 | Bagalkote / Bagalkote | PASS for navigation |
| /research | 200 | 200 | Data & Research / ಮಾಹಿತಿ ಮತ್ತು ಸಂಶೋಧನೆ | PASS for navigation |
| /research/map | 200 | 200 | Advanced map layers / ನಕ್ಷೆಯ ಹೆಚ್ಚುವರಿ ಪದರಗಳು | PASS for navigation |
| /reports | 200 | 200 | Community Concern Reporting / ಸಮುದಾಯದ ನೀರಿನ ದೂರು ಸಲ್ಲಿಕೆ | PASS for navigation |
| /ai | 200 | 200 | EcoGene AI / EcoGene AI | PASS for navigation |
| /alerts | 200 | 200 | Public water-quality alerts / ನೀರಿನ ಗುಣಮಟ್ಟದ ಸಾರ್ವಜನಿಕ ಎಚ್ಚರಿಕೆಗಳು | PASS for navigation |
| /brief | 200 | 200 | Community water situation brief / ಸಮುದಾಯದ ನೀರಿನ ಸ್ಥಿತಿಯ ಸಾರಾಂಶ | PASS for navigation |
| /education | 200 | 200 | Education, Scientific Scope & Limitations / ನೀರಿನ ಪರೀಕ್ಷೆ ಮಾಹಿತಿ ಮತ್ತು ಮಿತಿಗಳು | PASS for navigation |
| /sources | 200 | 200 | Data sources / ಮಾಹಿತಿಯ ಮೂಲಗಳು | PASS for navigation |
| /devices | 200 | 200 | Monitoring devices for staff / ಸಿಬ್ಬಂದಿಗಾಗಿ ಮೇಲ್ವಿಚಾರಣಾ ಸಾಧನಗಳು | PASS for navigation |
| /lab-records | 200 | 200 | Laboratory Records / ಪ್ರಯೋಗಾಲಯದ ದಾಖಲೆಗಳು | PASS for navigation |
| /water-quality/review | 404 | 404 | 404 / 404 | BLOCKED for review workflow, flag off |
| /admin | 200 | 200 | Check water quality in your area. / ನಿಮ್ಮ ಪ್ರದೇಶದ ನೀರಿನ ಗುಣಮಟ್ಟ ಪರಿಶೀಲಿಸಿ. | PASS for navigation |
| /monitoring | 200 | 200 | Water quality results / ನೀರಿನ ಪರೀಕ್ಷೆಯ ಫಲಿತಾಂಶಗಳು | PASS for navigation |
| /map | 200 | 200 | Check water quality in your area. / ನಿಮ್ಮ ಪ್ರದೇಶದ ನೀರಿನ ಗುಣಮಟ್ಟ ಪರಿಶೀಲಿಸಿ. | PASS for navigation |
| /wqmis | 200 | 200 | Data sources / ಮಾಹಿತಿಯ ಮೂಲಗಳು | PASS for navigation |

PASS · The final Chrome sweep checked 22 entries in two language modes at 320, 360, 390, 768, 1024, 1440 and 1920 px. No document-level horizontal overflow or page exceptions remained. The gated 404 is a route check only. The 320 px Kannada brief originally measured 321 px because the print button could not wrap. It now measures 320 px. Escape worked from the menu toggle and inside navigation at 320 and 360 px, closed the menu and restored focus. Language and selected village survived reload. The accessibility tree supplied names for 1,076 control occurrences across 44 desktop captures, including repeated controls. Names do not prove correct reading order or pronunciation.

PASS · Updated the existing i18n dictionary and Label/LocalDay usage across the navigation, district reports, analytics, research, sources, groundwater, laboratory records, situation brief, map, nearby stations, reporting and sample pages. Localized chart controls, public status messages and measurement terms. Preserved published place names, units, abbreviations and attribution. Real response replay showed Kannada arsenic, turbidity, date and missing-result labels and a groundwater chart at 320 px. The lab page now distinguishes an unavailable request from an empty successful result. Map aggregate counts no longer display zero when their sources failed or were not requested.

NOT VERIFIED · Full native-speaker review, screen-reader audio, touch hardware, protected screens, provider-specific errors and every conditional state. Official data strings, technical details and some fallback errors may remain English. This is not a WCAG certification.

## EcoGene AI

PASS · Replayed the 18 requested questions plus groundwater contamination and groundwater measurement variants through the local handler. All 20 returned HTTP 200. The 18 educational turns, including Kannada follow-ups, returned education with no records. Mangaluru water quality and Mysuru groundwater returned explicit unavailability. Additional positive checks returned three dated chemistry readings for Dakshina Kannada, five TDS values for Yadgir, Mysuru water evidence and five Mysuru directory records. Negative checks covered blank, oversized and invalid-order input, repeated and unsupported prompts, connection failure and retry. Browser checks included clear conversation and focus recovery.

Additional probes initially sent definitions of a quality report, a sample, a pollution alert and groundwater measurement to the data path. Updated src/lib/ecogene-ai/question.js and education.js with bounded bilingual explanations. tests/guideAndExport.test.js now exercises seven additional educational questions with and without a selected district and retains local lookup checks. No tested general prompt requested a district. A universal guarantee on unseen language is NOT VERIFIED.

The assistant uses intent rules and authored bilingual explanations. It does not run a general-purpose model. Unusual phrasing, location aliases and ambiguous follow-ups can fail. The API accepts up to seven messages. Parameter answers examine up to 25 samples and show up to five results. No result establishes household safety. Optional Groq ordering was not required or exercised. No new dependencies were installed.

## Regression evidence and limitations

- PASS · npm test 117/117 in 10 suites, including one new test since the 116-test baseline. npm run lint, npm run build and git diff --check passed. Next.js generated 84/84 static outputs with system certificate trust enabled for the build.
- PASS · Read-only database and local handler tests reconfirmed 2,044 JJM samples, 8,156 missing numerical values and 13 chronological conflicts. Six date windows recovered all 13 with original dates and conflict markers in the export. The Beeranal result contained 19 samples. The browser exported 192 parameter rows for the first 12, preserving missing statuses and source references.
- PASS · The browser restored Mysuru → Piriyapatna → Abbalathi, rejected invalid stored location data, filtered and reset four Mysuru facilities, previewed an empty restricted series, checked archive messaging and tested five groundwater markers, an empty district, network failure and reset. Anonymous device access made no private staff request.
- Browser evidence used Chrome locally with no production credentials in the app. Public-response replay covered archive data, samples, map and charts. An early concurrent run missed hydration deadlines for the village, CSV, chat and map and detected the duplicate attempt and brief overflow. Rechecks waited for the place directory and rendered selection, isolated the delivery event, and repeated the suite after changes. External tile availability and performance under load remain NOT VERIFIED.
- Primary touched files in this verification pass include src/lib/i18n.js, src/lib/format.js, src/lib/ecogene-ai/{question,education}.js, tests/guideAndExport.test.js, the analytics, district, groundwater, research, sources and water-quality page components and shared AppShell, DistrictAnalytics, DistrictCoverage, GroundwaterDashboard, GroundwaterRelease, LabRecordsClient, NearbyChemistry, ReportsClient, RiskMapInner, RiskMapWrapper, SituationBriefClient and WaterQualityResults components. No SQL, policy, authentication or ingestion changes were made in this verification pass.

## Release and rollback

1. Provide an isolated staging target, role accounts and test-only notification destination. Resolve the two object gaps under the approved sequence above and reconcile ledger differences. Keep citizen review gated until acceptance.
2. Run the complete staging matrix, including both negative access and successful submissions, audit logging and attachment ownership. Resolve discrepancies and validate critical Kannada and keyboard workflows with representative users.
3. Freeze the reviewed candidate, compare environment bindings, rerun all tests against staging and obtain separate production approval. Retain the known production deployment, configuration inventory and verified database restore point.
4. If data counts, privacy, moderation, login or report delivery regress, stop promotion or restore the previous approved deployment and environment mapping. Check health, sample totals, archive labeling and pending receipts before resuming. An application rollback does not undo a schema change. Use a separately rehearsed database plan and preserve accepted reports and files. No database rollback is needed for this verification pass.
