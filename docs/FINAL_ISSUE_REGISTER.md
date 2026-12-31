# Prioritized issue register

31 December 2026 · [Cases T1–T53](FUNCTIONAL_TEST_REPORT.md). L is deployed, R is local recovery. An issue seen only on L may already have a candidate fix. Priorities reflect user consequences. Impact is a risk assessment, not observed harm. Last column states the expected behavior, remedy and test for closure. Counts use one primary category per issue.

| ID | Priority | Category | Area | Reproduce | Actual and evidence | Impact | Expected outcome, action and acceptance |
|---|---|---|---|---|---|---|---|
| E1 | P1 | Broken functionality | Village scope | L open Beeranal URL T11 | 1,992 district results because only district forwarded. R returns 19. | Wrong sample attributed to village | Carry hierarchy through request, paging and share. Assert only 19 on this snapshot and reject invalid combinations. |
| E2 | P1 | Data quality | Alert freshness | L select Mysuru T7 | No flags leads despite 10 Nov latest test and 11 older flags. R exposes snapshotOnly. | No evidence can sound reassuring | Lead with latest observation and monitored denominator. Zero recent observations must read “No recent samples” before archive flags. |
| E3 | P1 | Data quality | Reference meaning | L open Mysuru recent results T14 | 17 Oct hardness 700.63 mg/l shows “Reference comparison unavailable” beside “Acceptable / permissible”, a limit caption in CitizenHome.jsx, not a passing verdict. No comparison basis identified. | Reader may infer compliance | Separate source labels from calculated comparisons. With no applicable reference, explicitly say assessment unavailable. Label any threshold and edition. |
| E4 | P1 | Data quality | Incomplete chemistry panel | L open sample T14 and compare DB T15 | Arsenic omitted from inspected readings. 8,156 null numeric fields, including all 2,044 arsenic rows. | Unknown may be read as absent | Use R measured and unavailable sections. Assert null is labelled, numeric 0 retained, no unavailable value in averages. |
| E5 | P1 | Data quality | Source chronology | DB filter test before collection T15 | 13 Yadgir conflicts including Beeranal. R warns but source remains disputed. | Misordered events distort recency | Preserve both dates, warn in every output and request source review. All 13 flagged, no silent swaps. |
| E6 | P1 | Data quality | Groundwater coverage | L filter Dakshina Kannada T17 | 97 statewide, none for district. R alias restores 23. | False absence | Use validated alias in all readers. Both names return identical IDs, 120 statewide, control district unchanged on snapshot. |
| E7 | P1 | Data quality | Geographic bias | Compare statewide language with T16 and DB | 97.5% of samples from one district. 13 raw names collapse to 12. R provides breakdown. | Unrepresentative statewide inference | Place denominator and distribution beside summaries. Case variants counted once. No statewide safety score. |
| E8 | P1 | Accessibility | Kannada place search | L R type ಮೈಸೂರು then Mysuru T3 | Only Latin spelling returns place. Literal matching lacks native district name. | Citizen cannot find local results | Add verified aliases and keyboard choices. Both queries resolve to same district identifier. |
| E9 | P1 | Broken functionality | AI routing | R repeat T29 and T32 prompts without district | Household question, clear-water assumption and Kannada definition routed to district request. | No useful response to uncertainty | Separate explanation and household guidance from record retrieval. All cited prompts answer without place or unsupported safety claim. |
| E10 | P1 | Broken functionality | Staff combined reads | Inspect live catalog and combined query T53 | staff_measurements absent. Source dependency confirmed, authenticated failure not exercised. | Cannot certify staff workflow | Reconcile migration definitions on staging. Require successful allowed reads and denied unauthorized reads before enabling. |
| E11 | P2 | UX | Location continuity | L refresh Mysuru, R reopen fresh tab T8–10 | Live loses selection. Recovery only persists for session. | Repeated setup | Preserve checked session selection, offer explicit remember and forget. Verify reload, invalid storage and clearing. |
| E12 | P2 | Accessibility | Suggestion keyboard | R type Abbalathi and Enter T5 | No automatic selection observed, no combobox feedback. Timing sensitivity unexcluded. | Keyboard user unsure how to choose | Expose expanded state, active option and instructions. Test arrows, Enter and Escape after results settle. |
| E13 | P2 | Missing functionality | Lab handoff | L follow method link and R filter Madapura T22–24 | L drops district. R narrows results but lacks confirmed test intake details. | Travel or calls without assurance | Carry place and add dated contact or official confirmation route. State unknown services explicitly in both languages. |
| E14 | P2 | Missing functionality | Report tracking | R inspect queue and public summaries T26–27 | Local retry is visible, no private submitted-status lookup found. Actual delivery unknown. | User may retry needlessly | Earn receipt only after persistence. Verify same ID after reconnect and private status lookup in staging. |
| E15 | P2 | UX | Research export | L download public CSV T36–37 | 217-byte header and disclaimer, no rows. Separate R sample file only current page. | Looks like data loss | Show eligible count and scope before download. Explain empty selection and offer eligible sample export. Parsed count must match label. |
| E16 | P2 | UX | Assistant depth | R run T30–31 | Generic groundwater explanation, lab referral for home tests, previous-answer rephrase lost. | Extra turns or abandonment | Explain scope and keep last answer topic. Check cause, prevention and paraphrase over three turns. |
| E17 | P2 | Accessibility | Kannada details | R switch analytics and open results T39 | View data table remains English, chart called map. Water quality intro also contains English literals. | Harder to interpret chart | Use existing dictionary and review rendered names. Chart and table labels and scope text correct in both locales. |
| E18 | P2 | Accessibility | Touch targets | Inspect small screens T51 | District sort 17px high, input 20px, LGD link 16px. Actual spacing exceptions unresolved. | Potential tap errors | Increase isolated hit regions, check spacing and zoom. Test one-handed at 320px without adjacent activation. |
| E19 | P2 | Performance | Repeated session calls | L switch alert filters T42 | Five alert requests accompanied by five session requests in trace. No proof each is required. | Extra round trips on constrained links | Trace session owner. Reuse only within valid auth lifetime. No duplicate in-flight identity check, logout still immediate. |
| E20 | P2 | Performance | Area response | L trace Yadgir area during search | Slowest observed request 5,625 ms in small sample. Cause unknown. | Delay may look like no records | Measure server and network separately. Show loading until settled, retry on failure, never stale results for new place. Recheck slow link. |
| E21 | P2 | UX | Monitoring scope | L read education T43 | Turbidity and TDS prototype tracking copy overlaps published records. No active hardware demonstrated. | Potential impression of live surveillance | Label proposed sensors separately. Every current data card identifies its real source and observation date. |
| E22 | P2 | Broken functionality | Device access | L visit /devices signed out T44 | Readings and devices requests return 401. R suppresses both. | Unnecessary error noise | Gate calls on authorized role. Zero protected reads signed out, test session expiry in staging. |
| E23 | P3 | UX | Brief timestamp | L set 16 Dec to 1 Jan 2026 T41 | Invalid range rejected but prior generated time remains. | Unclear which request succeeded | Associate time only with last successful range. Invalid range shows correction, no apparent fresh timestamp. |
| E24 | P3 | UX | Parameter wrapping | L inspect conductivity at 375px T14 | Conductivity splits mid-word alongside long unit text. | Slow scanning | Wrap at word boundaries or stack value below label. Preserve unit at 320px and 200% zoom. |

## Evidence gaps outside defect counts

No confirmed P0. This is not security clearance. Hold signed-in release claims pending staged permissions, uploads, moderation and idempotent delivery tests. The gated review relation is missing but its disabled route is intentional. Actual household compliance, private status transitions, receipt recovery after a lost response, assistive-device support and source correction are unverified. Sparse observations are coverage limits. Empty layers alone do not establish a map bug. Proposed capabilities are assessed separately in the [roadmap](MISSING_FEATURES_AND_PRODUCT_ROADMAP.md).


## Current recovery disposition

Use the [implementation checklist](IMPLEMENTATION_REPORT.md#recovery-implementation-checklist--e1e24) for the files and repairs. The original live evidence above remains historical. Nothing was deployed.

| ID | Priority | Local status | Verification and residual gap |
|---|---|---|---|
| E1 | P1 | FIXED | T11–13, 19 SQL and replay samples across two pages. Seven malformed requests rejected. Unknown but structurally valid triples can yield no matches. No exhaustive geographic registry. |
| E2 | P1 | FIXED | T7, T42, date/duplicate tests. Mysuru archive 148 latest 10 Nov. When live retrieval fails a failure notice takes precedence over claiming absence. |
| E3 | P1 | FIXED | T14, shared detail replay. No verified edition metadata in current projection. No independent compliance calculation. |
| E4 | P1 | FIXED | T15. 27,349 fields, 8,156 missing including all 2,044 arsenic, 2,594 numeric zeros. No upstream value reconstructed. |
| E5 | P1 | PARTIAL | T15. All 13 counted again. Beeranal conflict exported. Earlier six-window check retained. No new exhaustive rendering of every conflict across surfaces. |
| E6 | P1 | FIXED | T17–21. DB confirms 23 Dakshin Kannada. Existing alias tests and saved real API records total 120. No new authenticated HTTP-to-database comparison. |
| E7 | P1 | FIXED | T16. DB confirms 12 case-normalized districts and 1,992/2,044 Yadgir. Snapshot needs refresh after new imports. |
| E8 | P1 | PARTIAL | T3. ಮೈಸೂರು matched Mysuru. Directory contains 12,610 entries with a second name. No claim that all blocks/villages have verified aliases. |
| E9 | P1 | FIXED | T28–34. Seven required prompts exercised. Deterministic, no arbitrary question coverage. Native clinical review outstanding. |
| E10 | P1 | BLOCKED | T53. Missing staff_measurements. No authorized staging branch for permitted/denied checks. |
| E11 | P2 | FIXED | T8–10. New tab, reload, forget and Kannada switch. Other open tabs retain their independent session selection. No GPS stored. |
| E12 | P2 | FIXED | T5, T49. Chrome keyboard checks. Screen-reader hardware not exercised. |
| E13 | P2 | PARTIAL | T22–24. Four Mysuru facilities and one filtered. No verified contact source supplied. No fees invented. |
| E14 | P2 | BLOCKED | T25–27. Offline abort, conflict and validation only. Server persistence, private lookup, photo access and moderation need staging. |
| E15 | P2 | FIXED | T36–37. 12 samples / 192 fields and 19 / 316 in replay. Does not freeze database revisions during export. |
| E16 | P2 | PARTIAL | T30–31. Causes and prevention and simple Kannada exercised. Some topics reuse original text. No open-ended reasoning. |
| E17 | P2 | PARTIAL | T39, T47–50. Bilingual route scan and Mysuru analytics. Some official and secondary text remains English. Native review pending. |
| E18 | P2 | PARTIAL | T48, T51. Nine widths and enlarged Kannada sample. No full hit-region or physical-device audit. |
| E19 | P2 | PARTIAL | T42. One session request through three filter changes. Real signed-in transitions still need staging. |
| E20 | P2 | PARTIAL | T52. Slow-link and race results in test report. Hosted database tail latency unresolved. |
| E21 | P2 | FIXED | T43. Education route rendered. No hardware required or represented as active in revised scope copy. |
| E22 | P2 | PARTIAL | T44–45. No anonymous scope=staff requests. Signed-in and revoked role scenarios unverified. |
| E23 | P3 | FIXED | T41. Reversed dates show correction and no generated timestamp. Live successful refresh after failure still needs configured test target. |
| E24 | P3 | PARTIAL | T14, T48. Kannada sample at 320px and 200% text size fit. No universal proof of wrapping for every unit or browser zoom. |

The original register assigns E11 and E12 to P2. They were handled in the first work group as requested. Using the new work groups instead gives E1–12 nine fixed, two partial and one blocked. E13–22 has two fixed, seven partial and one blocked. E23–24 has one fixed and one partial.
