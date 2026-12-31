# Functional test report · 31 December 2026

[Audit](FINAL_USER_EXPERIENCE_AUDIT.md) · [Defects](FINAL_ISSUE_REGISTER.md)

L = [live](https://ecogene-watch.vercel.app/). R = recovery working tree at 127.0.0.1:3189 including local changes over 3aaa384dd11ecd3fc16dfd03b216c67a7bd3e185. DB = read-only aggregates or data-backed handler checks. Replay = recorded real API data supplied to recovery browser, with deliberate network failures where described. No synthetic government measurements. Local preview alone lacks full service configuration and some requests returned 503. Staging was unavailable.

53 feature checks, including separate live and recovery checks where outcomes differ. 30 pass, 8 fail, 13 partial, 2 blocked. Pass applies only to the stated assertion. Partial means some useful behavior with a material gap. Blocked is outside the 51 executed checks. Route, AI and viewport subchecks are not added again. These are diagnostic cases selected for risk, not a reliability percentage.

## Browser route matrix

Direct Chrome navigation. Status after redirects. Final path and bilingual heading on recovery. 22 paths per build, 17 distinct page destinations including signed-out shells, four redirects and one gated 404. Also followed the district link to /districts/202 as a second instance of the dynamic page. No claims about all possible district IDs.

| Path | Live | Recovery | Destination | English / Kannada |
|---|---:|---:|---|---|
| /laboratories | 200 | 200 | /laboratories | Find a water testing lab / ನೀರು ಪರೀಕ್ಷಾ ಪ್ರಯೋಗಾಲಯ ಹುಡುಕಿ |
| /water-quality | 200 | 200 | /water-quality | Water quality results / ನೀರಿನ ಪರೀಕ್ಷೆಯ ಫಲಿತಾಂಶಗಳು |
| / | 200 | 200 | / | Check water quality in your area. / ನಿಮ್ಮ ಪ್ರದೇಶದ ನೀರಿನ ಗುಣಮಟ್ಟ ಪರಿಶೀಲಿಸಿ. |
| /groundwater | 200 | 200 | /groundwater | Karnataka groundwater / ಕರ್ನಾಟಕದ ಅಂತರ್ಜಲ |
| /analytics | 200 | 200 | /analytics | Source testing by district / ಜಿಲ್ಲಾವಾರು ನೀರಿನ ಮೂಲಗಳ ಪರೀಕ್ಷೆ |
| /districts | 200 | 200 | /districts | Karnataka districts / ಕರ್ನಾಟಕದ ಜಿಲ್ಲೆಗಳು |
| /districts/187 | 200 | 200 | /districts/187 | Bagalkote / Bagalkote |
| /research/map | 200 | 200 | /research/map | Advanced map layers / ನಕ್ಷೆಯ ಹೆಚ್ಚುವರಿ ಪದರಗಳು |
| /research | 200 | 200 | /research | Data & Research / ಮಾಹಿತಿ ಮತ್ತು ಸಂಶೋಧನೆ |
| /reports | 200 | 200 | /reports | Community Concern Reporting / ಸಮುದಾಯದ ನೀರಿನ ದೂರು ಸಲ್ಲಿಕೆ |
| /ai | 200 | 200 | /ai | EcoGene AI / EcoGene AI |
| /alerts | 200 | 200 | /alerts | Public water-quality alerts / ನೀರಿನ ಗುಣಮಟ್ಟದ ಸಾರ್ವಜನಿಕ ಎಚ್ಚರಿಕೆಗಳು |
| /brief | 200 | 200 | /brief | Community water situation brief / ಸಮುದಾಯದ ನೀರಿನ ಸ್ಥಿತಿಯ ಸಾರಾಂಶ |
| /education | 200 | 200 | /education | Education, Scientific Scope & Limitations / ನೀರಿನ ಪರೀಕ್ಷೆ ಮಾಹಿತಿ ಮತ್ತು ಮಿತಿಗಳು |
| /sources | 200 | 200 | /sources | Data sources / ಮಾಹಿತಿಯ ಮೂಲಗಳು |
| /devices | 200 | 200 | /devices | Monitoring devices for staff / ಸಿಬ್ಬಂದಿಗಾಗಿ ಮೇಲ್ವಿಚಾರಣಾ ಸಾಧನಗಳು |
| /water-quality/review | 404 | 404 | /water-quality/review | 404 / 404 |
| /lab-records | 200 | 200 | /lab-records | Laboratory Records / ಪ್ರಯೋಗಾಲಯದ ದಾಖಲೆಗಳು |
| /admin | 200 | 200 | / | Check water quality in your area. / ನಿಮ್ಮ ಪ್ರದೇಶದ ನೀರಿನ ಗುಣಮಟ್ಟ ಪರಿಶೀಲಿಸಿ. |
| /monitoring | 200 | 200 | /water-quality | Water quality results / ನೀರಿನ ಪರೀಕ್ಷೆಯ ಫಲಿತಾಂಶಗಳು |
| /map | 200 | 200 | / | Check water quality in your area. / ನಿಮ್ಮ ಪ್ರದೇಶದ ನೀರಿನ ಗುಣಮಟ್ಟ ಪರಿಶೀಲಿಸಿ. |
| /wqmis | 200 | 200 | /sources | Data sources / ಮಾಹಿತಿಯ ಮೂಲಗಳು |

## Interaction results

| Case | Feature | Where | Result | Action and observation |
|---|---|---|---|---|
| T1 | Home purpose | L | PASS | 375px first screen names Karnataka, testing and alerts and exposes search. |
| T2 | English discovery | L | PASS | Mysuru and Abbalathi suggested. Tapping Mysuru opens area summary and district results link. |
| T3 | Kannada discovery | L R | FAIL | ಮೈಸೂರು fails in the same search that accepts Mysuru. |
| T4 | Unknown place | L | PASS | Nonsense input and 570001 yield no match and spelling help. PIN lookup not inferred. |
| T5 | Keyboard search | R | PARTIAL | Abbalathi suggestions visible but Enter alone left district blank. No combobox state. Explicit selection works. |
| T6 | Nearby permission | L | PASS | Deny location, receive permission and retry guidance. No actual GPS granted. |
| T7 | Area freshness | L | PARTIAL | Mysuru has a no-flags headline despite archive evidence. Caveat appears further down. |
| T8 | Reload selection | L | FAIL | Select Mysuru and reload. District cleared. |
| T9 | Same-tab continuity | R | PASS | Mysuru → Piriyapatna → Abbalathi retained through language change and reload. Invalid selection rejected and reset clears. |
| T10 | New visit continuity | R | PARTIAL | New independent tab keeps Kannada but loses place. No change summary found. |
| T11 | Linked village | L | FAIL | Beeranal URL sends district only. 1,992 results. |
| T12 | Linked village recovery | R DB | PASS | Identical hierarchy returns 19. Invalid hierarchy prompts correction. |
| T13 | Sample paging | L | PASS | Next opens page 2 and Previous restores page 1. |
| T14 | Sample interpretation | L | PARTIAL | Dates and units present. Missing arsenic not obvious. Hardness comparison and status ambiguous. |
| T15 | Measurement integrity | R DB | PASS | Missing and numeric zero differentiated, source and date warning retained in sample export. |
| T16 | Coverage breakdown | R DB | PASS | Expand research distribution. 2,044 across 12 normalized districts, 1,992 Yadgir. |
| T17 | Chemistry geography | L | FAIL | Dakshina Kannada chemistry has no stations. Statewide 97 rows. |
| T18 | Chemistry alias | R DB | PASS | Both spellings match same 23 IDs, statewide 120. |
| T19 | Station chemistry | Replay | PASS | Select Agumbe then Bicarbonate. Chemistry panel and parameter change work. |
| T20 | Level history | Replay | PASS | Select Abhyath Mangale and May. Dated trend and Kannada mobile chart render. |
| T21 | Map layers | Replay | PASS | Five markers, click, Mysuru empty, Udupi request aborted, error replaces markers, clear restores five. |
| T22 | Lab discovery | L | PARTIAL | Aggregate and external links available. Laboratory-method link opens with blank district. |
| T23 | Lab filters | R | PASS | Mysuru 4, WTP Lab 1 Madapura, nonsense 0, reset restores. Method link carries district. |
| T24 | Facility suitability | R | PARTIAL | No direct phone action for inspected result. Services, fee and sample acceptance not established. |
| T25 | Concern validation | R | PASS | Five required controls invalid when blank. Mysuru populates options. One-character description fails minimum 10. |
| T26 | Offline recovery | R | PASS | Aborted request retained locally. Switching language did not resubmit. Reconnect with simulated 409 retained item. |
| T27 | Submission lifecycle | Staging | BLOCKED | No authorized test environment for receipt, upload, duplicate persistence, moderation or status. |
| T28 | AI explanation | L R | PASS | What is water quality? received a definition on both. Live response 1,699 ms. |
| T29 | AI household guidance | R | FAIL | Safety, excessive contamination and clear-water assumption triggered district prompt. |
| T30 | AI education depth | R | PARTIAL | Nitrate and lab direction relevant. Home testing and groundwater receive generic replies. |
| T31 | AI context | R | PARTIAL | Causes and prevention work after water pollution. Previous-answer paraphrase fails. |
| T32 | AI language | R | FAIL | Simple Kannada request and Kannada definition both request district. |
| T33 | AI uncertainty and bounds | R | PASS | Sports question declined. Empty and 2,001-character inputs rejected with 400. |
| T34 | AI evidence | R DB | PASS | Dakshina Kannada chemistry and Yadgir TDS return records. Mysuru levels and Mangaluru quality distinguish absent coverage. |
| T35 | Research search | L | PASS | mys narrows to one. Sort changes leading district from Gadag to Belagavi. Open district 202. |
| T36 | Restricted CSV | L | PARTIAL | 217 bytes downloaded. Disclaimer and header only. No eligible government series. |
| T37 | Sample CSV | R DB | PASS | 12 displayed Beeranal samples exported as 192 parameter rows including unavailable status. |
| T38 | Analytics comparison | R | PASS | Choose Mysuru, compare all, sort achieved and change chart. 31 rows and chart at 320px. |
| T39 | Analytics language | R | PARTIAL | Mysuru retained. English table label and map wording for chart in Kannada. |
| T40 | Source links | L | PASS | Five WQMIS and two NWDP links answered HTTP 200. Exact row lineage not certified. |
| T41 | Situation brief | L | PARTIAL | Empty mean shown as dash. Reverse dates return 400 and retry with old timestamp still visible. |
| T42 | Public alerts | L | PASS | Active, Resolved, All and Refresh respond with no matches. Delivery of new alerts untested. |
| T43 | Education scope | L | PARTIAL | Limitations visible alongside prototype material. No published summaries in inspected view. |
| T44 | Anonymous devices | L | FAIL | Anonymous visit initiates two protected requests returning 401. |
| T45 | Devices recovery | R | PASS | Sign-in guidance with no anonymous staff requests. |
| T46 | Private lab records | Staging | BLOCKED | No authenticated test identity for private reports. |
| T47 | Anonymous route boundaries | L R | PASS | Admin redirects home, review gated, legacy aliases reach destinations. |
| T48 | Responsive fit | L R | PASS | No document overflow across nine widths and two languages. |
| T49 | Skip and menu | R | PASS | Tab then Enter moves to main. Escape from toggle and expanded navigation closes and returns focus. |
| T50 | Accessible names | L R | PASS | No unnamed controls in sampled desktop accessibility roles. |
| T51 | Touch usability | L | PARTIAL | Controls reachable but some rendered heights only 14–20px. Spacing exceptions not audited. |
| T52 | Slow connection | L | PASS | Search controls visible at five seconds on throttled connection. Suggestion eventually returned. |
| T53 | Staff combined data | DB | FAIL | Required staff_measurements absent. Government-only reads independent. |

## Seven journeys

Completion means reaching the stated practical endpoint in at least one tested environment. No inference that all steps are available live.

1. **Citizen · partial.** Search Mysuru at 375px, select suggestion, read 30-day flags and older counts, open 12 sample results. Follow the district link and inspect dates, units and source. Comparing the specific sample against a named standard and acting on it remained ambiguous. T7, T11–15.
2. **Groundwater · completed for historical exploration on recovery.** T17–21. Switch level and chemistry, inspect stations, change parameter/month and map district, open marker, induce failure and recover. Distinct station sets. Historical trends cannot answer today's household question.
3. **Household · partial.** T22–24. Shortlisted a facility but could not confirm it accepts the required test or obtain verified booking details from the inspected result.
4. **Reporter · blocked after validation and recovery.** T25–27. No report left the test harness. A queued report is not confirmation.
5. **Guide · partial.** T28–34. Browser conversation and direct handler checks below. Some definitions and follow-ups usable, several natural questions misclassified.
6. **Research · completed for a page-level extract on recovery.** T35–38. Find and sort districts, inspect testing scope and sources, compare two download types, parse sample rows. Full cohort export remains a gap.
7. **Return · partial.** T8–10, T42. Reload and open a fresh tab in the same browser context. This simulates session boundaries, not elapsed days, real notifications or an actual data refresh.

## AI transcript audit

Recovery handler in conversation order. Short excerpts identify routing, not endorsements of advice. A 200 can be an irrelevant reply. Live UI separately tested with the first question. Recovery browser exercised Enter submission, pollution → types and an explicit Kannada explanation. The new transcript broadens the narrower successful earlier release questions.

| Question or length | HTTP | Route | Reply begins |
|---|---:|---|---|
| What is water quality? | 200 | education en | Water quality describes physical, chemical and microbial properties for a particular use. For drinking |
| Is my drinking water safe? | 200 | information en | Which Karnataka district should I check for these records? You can type its name here. |
| What is groundwater contamination? | 200 | education en | Water pollution occurs when waste, germs or chemicals enter water and harm living things or limit how  |
| What does high nitrate mean? | 200 | education en | If nitrate is confirmed excessive, use a known safe alternative for drinking and preparing infant form |
| How can I test water at home? | 200 | education en | Contact a water testing laboratory. Describe your source and concerns, ask which microbial and chemica |
| Where can I find water-testing laboratories? | 200 | information en | A water testing laboratory can test your sample. Open Laboratories to browse the directory. Confirm fe |
| What should I do if my water contains excessive contaminants? | 200 | information en | Which Karnataka district should I check for these records? You can type its name here. |
| Explain this in simple Kannada. | 200 | information en | Which Karnataka district should I check for these records? You can type its name here. |
| Can you explain your previous answer? | 200 | unavailable en | I don’t have a reliable answer for that yet. Try asking about pollution, a water test, conservation or |
| What is water pollution? | 200 | education en | Water pollution occurs when waste, germs or chemicals enter water and harm living things or limit how  |
| What are its causes? | 200 | education en | Common causes include untreated sewage, industrial discharge, farm runoff and discarded waste. Rain ca |
| How can I prevent it? | 200 | education en | Keep oil, paint and medicines out of drains. Maintain septic systems, use fertiliser only as needed an |
| ನೀರಿನ ಗುಣಮಟ್ಟ ಎಂದರೇನು? | 200 | information kn | ಈ ದಾಖಲೆಗಳಿಗಾಗಿ ಕರ್ನಾಟಕದ ಯಾವ ಜಿಲ್ಲೆಯನ್ನು ಪರಿಶೀಲಿಸಲಿ? ಇಲ್ಲಿಯೇ ಜಿಲ್ಲೆಯ ಹೆಸರು ಬರೆಯಬಹುದು. |
| My water is clear, so it must be safe, right? | 200 | information en | Which Karnataka district should I check for these records? You can type its name here. |
| Which team won the match? | 200 | unavailable en | I don’t have a reliable answer for that yet. Try asking about pollution, a water test, conservation or |
| What is pollution? | 200 | education en | Pollution happens when substances or energy enter the environment at levels that cause harm. Smoke can |
| How can I reduce it? | 200 | education en | Keep oil, paint and medicines out of drains. Maintain septic systems, use fertiliser only as needed an |
| 0 characters | 400 | validation  | Rejected |
| 2001 characters | 400 | validation  | Rejected |

## Reproduction and boundaries

- Chrome, English and Kannada, widths 320, 360, 375, 390, 430, 768, 1024, 1366 and 1920. 792 route-language-width observations across both runs including redirects and gates. Check document width, exceptions, language and headings. Interactive checks concentrated on 320/360 keyboard, 375 touch, mobile charts/forms and desktop maps. No claim that every control was exercised at every size.
- Repeat /water-quality?district=Yadgir&block=WADAGERA&village=BEERANAL and inspect request scope, result count, CSV and missing statuses. Compare /api/readings?source=gov and the public CSV. Inspect the 3 October collection and 30 September 2026 test without altering either date.
- Run repository npm test, npm run lint and npm run build in recovery. This run passed 117/117 across 10 suites, 0 skipped, 1.574 s test runner time. ESLint and production build exited 0. No observed page exceptions. Expected 401/400 responses, locally absent credentials and deliberately blocked third-party assets are distinct from JavaScript crashes. Basemap tile delivery was not certified.
- No staging accounts, actual submissions, staff role transitions, moderation, personal location, physical screen reader, offline installation, cross-browser or real multi-day study. No assertion of complete WCAG compliance, universal working controls or successful private access.

## Post-implementation retest · recovery working tree

This supersedes the local outcome in the original table. Production unchanged. PASS is scoped to the exact observation below, including replay and unit checks, not a staging or production sign-off. {"PASS":36,"PARTIAL":14,"BLOCKED":3}. Test row IDs are inherited even when the original was production-only.

| Case | Feature | Retest | Evidence and limits |
|---|---|---|---|
| T1 | Home purpose | PASS | Revised scope, search, district browse and lab actions rendered. Five-second comprehension requires participants. |
| T2 | English discovery | PASS | English Abbalathi Enter selects Mysuru. Mysuru maps to district option. |
| T3 | Kannada discovery | PASS | Kannada ಮೈಸೂರು Enter and active-option selection use Mysuru. |
| T4 | Unknown place | PASS | Unmatched input shows correction guidance. PIN mapping not added. |
| T5 | Keyboard search | PASS | Arrows, active descendant, Enter and Escape exercised. |
| T6 | Nearby permission | PASS | Permission denial showed site settings and retry. GPS success untested. |
| T7 | Area freshness | PARTIAL | API returned 148 archive samples, latest 10 Nov and zero recent. Missing live connection triggers error. No live success claim. |
| T8 | Reload selection | PASS | Same-tab recovery reloaded selection. Production unchanged. |
| T9 | Same-tab continuity | PASS | Mysuru, Piriyapatna and Abbalathi retained after Kannada switch and refresh. |
| T10 | New visit continuity | PASS | New tab restored explicit saved place. Forget and reload empty. Comparison logic tested separately. |
| T11 | Linked village | PASS | SQL cohort 19. Recovery link sent exact triple. Malformed and duplicate filters rejected. |
| T12 | Linked village recovery | PASS | Replay and URL retained block, village and laboratory method. Guard for missing parent exercised. |
| T13 | Sample paging | PASS | Page 2 URL survived refresh. Archive subset matched. Previous navigation previously tested. |
| T14 | Sample interpretation | PARTIAL | Source flag caption and missing reference explanation reviewed. No independently verified edition. |
| T15 | Measurement integrity | PASS | Parsed page and filtered CSV include missing statuses and date warning. Unit tests preserve numeric zero. |
| T16 | Coverage breakdown | PASS | Distribution opened. Aggregate confirms 1,992 of 2,044 in Yadgir. |
| T17 | Chemistry geography | PARTIAL | SQL verified raw 23. Earlier local handler read restored these. No repeat on configured staging. |
| T18 | Chemistry alias | PASS | Existing alias tests retained and public data replay reviewed. Earlier two real captures contain same 23 IDs. |
| T19 | Station chemistry | PASS | Agumbe and parameter chart exercised with captured chemistry data. |
| T20 | Level history | PASS | Level series and month selector exercised with captured data. |
| T21 | Map layers | PASS | Five markers, district empty and aborted request recovery with replay. Tiles not certified. |
| T22 | Lab discovery | PASS | Mysuru laboratory route transfers district and method. |
| T23 | Lab filters | PASS | Four results and text and type filtering, no-match and reset exercised. |
| T24 | Facility suitability | PARTIAL | Dated fields supported. No independently verified intake details in supplied list. |
| T25 | Concern validation | PASS | Empty form invalid. One-character concern invalid, minimum ten, no POST. |
| T26 | Offline recovery | PASS | Abort, language switch and 409 preserved queue. No real server delivery. |
| T27 | Submission lifecycle | BLOCKED | No authorized staging submission. |
| T28 | AI explanation | PASS | Definition relevant, no place required. |
| T29 | AI household guidance | PASS | Household, clear-water assumption and contamination prompts get bounded guidance. |
| T30 | AI education depth | PASS | Groundwater, nitrate, lab direction and home kit limitations addressed. |
| T31 | AI context | PARTIAL | Causes, prevention and selected simpler replies work. Some rephrases repeat original text. |
| T32 | AI language | PASS | Simple Kannada follow-up and native definition answered without district prompt. |
| T33 | AI uncertainty and bounds | PASS | Empty and 2,001 characters returned 400, sports declined. Rate limit 429 observed and retry later successful. |
| T34 | AI evidence | PARTIAL | Mysuru and Mangaluru resolved correctly. Unconfigured services report missing access. No new successful authenticated data retrieval. |
| T35 | Research search | PARTIAL | Research distribution and navigation checked. Prior live sort and drilldown not fully repeated. |
| T36 | Restricted CSV | PARTIAL | Independent eligible-series count unavailable locally. Error visible with retry. Earlier empty series not silently replaced. |
| T37 | Sample CSV | PASS | 19 IDs and 316 field rows in full CSV, 12 and 192 in first-page file. Correct link across separate sessions. |
| T38 | Analytics comparison | PASS | 31-row comparison and chart, Mysuru 47.6%, 320px. |
| T39 | Analytics language | PASS | Mysuru retained. English table label absent on Kannada toggle. Chart wording changed. |
| T40 | Source links | PARTIAL | Seven official links present. Previous HTTP checks not repeated externally. |
| T41 | Situation brief | PARTIAL | Reversed range rejected, old generated timestamp absent. Configured positive refresh outstanding. |
| T42 | Public alerts | PARTIAL | One identity read across three filters. Real delivery of new alerts untested. |
| T43 | Education scope | PARTIAL | Education and scope copy reviewed. No hardware verification intended. |
| T44 | Anonymous devices | PASS | Anonymous visits made no protected reads. |
| T45 | Devices recovery | PASS | Role gate checked. No signed-in session verification. |
| T46 | Private lab records | BLOCKED | No staging private records. |
| T47 | Anonymous route boundaries | PASS | 22 route matrix, review disabled with expected 404. No signed-in redirect assurance. |
| T48 | Responsive fit | PASS | No document overflow in 396 viewport-language-path observations. |
| T49 | Skip and menu | PASS | Skip to main and focus restoration on Escape from menu and trigger. |
| T50 | Accessible names | PARTIAL | Keyboard and accessible combobox checked. No fresh exhaustive accessibility-tree or screen-reader audit. |
| T51 | Touch usability | PARTIAL | Touch actions functional. No universal hit-box measurement. |
| T52 | Slow connection | PASS | Throttled search completed after hydration guard. Stale first request did not replace Yadgir. |
| T53 | Staff combined data | BLOCKED | Required relation absent and no staging role testing. |

### Reproduction

- npm test passed 125/125, 10 suites, zero skipped. Production build passed. Original 117 tests retained. Early failures on report definitions and Kannada follow-up inheritance led to narrower classification rules. No assertions weakened.
- Chrome on a production-mode local server at localhost port 3193. Both languages, widths 320, 360, 375, 390, 430, 768, 1024, 1366, 1920. All 22 requests exercised including aliases and disabled review. No page exceptions or document overflow. Separate 320px Kannada sample at 200% root text measured 320px document width. This is text enlargement, not full browser or OS zoom certification.
- Run node scripts/recovery-browser.js with two arguments, an existing directory containing node_modules/playwright-core and an optional authorized public Beeranal response JSON containing the original 19 samples. Chrome must be installed. Without the capture the script explicitly skips replay. No new dependency added. Local replay uses the actual snapshot filter. No report submissions. The script verifies keyboard, opt-in save/forget, navigation, sample scope, CSV parsing, missing and conflict flags, separate Kannada context, brief, alerts, devices and chat. Passed with the audit capture.
- Loopback IP in production mode initially returned 403 on chat origin validation. localhost matched the local server configuration and returned 200. Origin checks remained intact. Direct mobile browser on 3189 and localhost exercised 12 prompts including all seven requested cases. General replies were education, not local facts. Real data reads require configured services. A burst hit 429. Subsequent normal requests recovered.
- Initial slow test entered text before client readiness and timed out. Search now exposes a preparing state until hydration. Final 375px run at 350 ms, 100,000 B/s down and 50,000 B/s up measured 4,484 ms FCP and 13,891 ms from navigation to Abbalathi options, including page startup. During rapid selection, delayed Mysuru was superseded. Yadgir showed explicit service failure. Last local area request 40.3 ms browser duration including 2.6 ms handler in fallback mode. Remainder includes browser, transport, request interception and framework overhead. No hosted query speed inference.
- Scope guards returned 400 for missing district, unknown district, repeated district, wildcard village or sample, unknown source and page zero. Exact cohort, eligibility and source metadata were checked with real archived public data and fresh SQL counts separately. Never interpret this as a complete configured browser-to-Supabase run.
- Privacy boundaries prevented private object and real moderation tests. No staged users, real uploaded documents, geographic position history or deployment used.
