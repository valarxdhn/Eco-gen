# EcoGene Watch · public experience audit

**31 December 2026 · Not ready for an unrestricted public release.** Useful as a guided archive of published observations. A resident cannot reliably assume the selected village, time period and comparison apply to their own supply. The most serious example is the live village link silently widening to a district.

[Functional cases](FUNCTIONAL_TEST_REPORT.md) · [Issue register](FINAL_ISSUE_REGISTER.md) · [Product opportunities](MISSING_FEATURES_AND_PRODUCT_ROADMAP.md) · [Value and alternatives](PRODUCT_VALUE_AND_USER_RETENTION.md) · [Priorities](FINAL_RECOMMENDATIONS.md)

## Basis of comparison

Compared the [public site](https://ecogene-watch.vercel.app/) with fix/citizen-recovery-20261231 including working changes on 3aaa384. The [prior release verification](FINAL_RELEASE_REPORT.md) identifies the deployed baseline bb41114. Production behavior was sampled again. A local pass does not close a live defect. Rechecked public flows in Chrome, repository logic and read-only database counts. This was an expert walkthrough, without recruited users, a five-second panel, interviews or retention analytics. No product code, data, policies or deployments changed.

## First five seconds

[First screen, 375px](ux-evidence/first.png) · [Mysuru selected](ux-evidence/my.png)

Karnataka and “Water in your area” establish geography and purpose. The green header, 32px title at y201 and 20.48px search heading at y345 make the task recognizable. The visitor then meets free text, district, block and locality selectors plus a separate search button at y728. The three 44px selectors read as mandatory even though suggestions work. At 375×812 the page is 2,579px tall. Alerts start around y975, map y1410 and questions y2080. The first screen doesn't explain how old a result may be or what it can establish for a household.

Keep branding and the main search. Offer “Browse by district” as a second path. Put a one-sentence scope statement beside search, then show the selected place, latest sample date, number of recent samples and one next step. Put the household test link beside uncertainty. Remove no research tools. Use fewer equally emphasized cards and keep source links beside the facts. A visitor should never need to infer recency from a refresh timestamp.

## Where trust breaks

- **Geography.** Open [the Beeranal link](https://ecogene-watch.vercel.app/water-quality?district=Yadgir&block=WADAGERA&village=BEERANAL). Live sent district only. Its first observed district sample showed 4 Dec collection, 7 Dec testing, TDS 1,286 mg/L, chloride 362 mg/L and residual chlorine 0 mg/l. None can be assigned to Beeranal from that link. Deployed page forwarded district and method only. Recovery src/app/water-quality/page.js validates hierarchy and passes block and village to WaterQualityResults. Verify the scope again after every filter, download and copied link.
- **Time.** Mysuru showed no flags in 30 days, a caveat about missing tests, 148 archive samples, 11 older flags and latest test 10 Nov, 51 days earlier. Archive capture on 16 Dec is a different date. Recovery identified snapshotOnly with no live entries in this area feed. A separate results page had 12 matching samples. Show which source, window and method produced each count. The two numbers do not establish duplicates or a contradiction.
- **Meaning.** The Mysuru 17 Oct hardness example shows “Reference comparison unavailable”. The next caption in CitizenHome is for limits. It is not a verdict. Make the difference between a number, a published status, an applicable reference and unknown evidence explicit. Long conductivity names split mid-word. Keep units intact and give plain-language definitions before detailed methodology.
- **Next action.** Published district activity is useful for finding evidence. It cannot identify a household's sample. Follow a lab link and the live district is lost. The local finder narrows four Mysuru results to one but gives no verified service guarantee. Link to confirmation before travel. Keep lab directory entries separate from sample provenance and private reports.
- **Participation.** Validation is effective. A failed request can remain on a shared browser with consent. A local queue, accepted receipt, review decision and published summary are four different states. No private tracking path demonstrated. Do not promise a response time without an operating process.

## Data evidence

Read-only aggregates over the JJM sample cohort and its parameter rows. Counts describe the connected database at audit time. Groundwater totals refer to returned API rows. No comparisons to unobserved source files or independent laboratory confirmation.

| Check | Result | Interpretation |
|---|---|---|
| Identity | 2,044 samples. Zero repeated sample keys or source IDs, no missing village or collection/test dates | No repeated groups by sample, trimmed lower-case parameter and unit. This does not exclude real-world resampling or upstream duplicates. |
| Coverage | 13 spellings, 12 case-normalized districts. Vijayapura 15. Yadgir 1,992/2,044 (97.5%). Only 52 elsewhere | Do not extrapolate to Karnataka or compare districts by raw totals. Preserve VIJAYAPURA in original records. |
| Chronology | Collections 25 Apr 2025 through 4 Dec 2026. Latest test 7 Dec 2026. 13 tests before collection in Yadgir | Beeranal collection 3 Oct and testing 30 Sep 2026 illustrate the conflict. Count reconfirmed. Earlier six-window checks documented in release evidence. Keep originals and warnings. |
| Numerical coverage | 27,349 parameters, 19,193 numeric including 2,594 zeros, 8,156 null including 2,044 arsenic, no missing unit fields | Missing arsenic cannot establish absence. Unit presence does not guarantee validity. No basis to rewrite a recorded zero. |
| Reference fields | 10,997 numeric rows have neither limit populated | Do not derive compliance from an empty range or substitute a generic threshold. Check method, use and reference version. |
| Location | 1,999 samples missing coordinate pairs. 45 located, none outside broad 11–19 N, 74–79 E screen | Bounds cannot verify village placement. An empty map cannot establish absence of testing. Do not geocode samples to village centroids as exact measurements. |
| Chemistry | Recovery 120 distinct records at 20 stations from 25 May 2000 to 30 May 2022. Live 97 | Both names of Dakshina Kannada resolve to the same 23 in recovery. Agumbe latest inspected pH 6.41, conductivity 90 µS/cm and TDS 41 mg/L. Historical station context only. |
| Levels | 120 records at five sites, 5 Jan 1996 to 30 Nov 2020. Abhyath Mangale showed 2.06 m | Both groundwater sets passed broad coordinate bounds. Preserve original time precision. These five markers do not represent the JJM cohort. |
| Analytics | Mysuru 4,712 achieved against 9,900 planned = 47.6%. Research district activity FY 2026–27 capture 8 Dec | Testing progress is not a percentage of safe samples. Identify denominator, capture date and observation window separately. |

## Interaction, access and reliability

T1–T53 cover evidence, failures and exclusions. No horizontal document overflow across the matrix. Cards and headings are consistent and desktop labels generally strong. A page can fit while long chemistry words wrap poorly. Some text actions are very small. Sampled Leaflet attribution measured 12px with about 3.64:1 contrast in one reading. Confirm computed backing and rendered contrast on loaded tiles before calling it a violation. Keep attribution legible. Charts need a localized equivalent table and an explanation of axes and units. Small targets and chart terminology deserve manual retests.

HTML language followed the chosen language. Desktop accessibility-tree spot checks counted 1,142 live and 1,076 local role occurrences including repeats, with no unnamed items in that set. Tab exposed a 2px skip-link outline and Enter reached main-content. Escape restored menu focus. Reduced-motion sampling found no running animations at inspection time, insufficient to certify transitions. No full modal, zoom, screen-reader, native Kannada review or complete contrast sweep. Date and missing-value examples were covered locally. English text remains in analytics and result instructions. The Latin-only search path undermines a translated homepage.

Initial live mobile FCP 1,972 ms. Reported resource transfers 497,403 bytes excluding document and restricted timing entries. JS heap snapshot 8,258,871 bytes, insufficient to evaluate leaks. Cache-disabled emulation with 350 ms latency, 100,000 B/s down and 50,000 B/s up gave 2,416 ms FCP. Abbalathi suggestions visible by 11,711 ms from start including deliberate five-second wait. That is not a search latency. Two live traces covered 39 successful timed requests, median 907 ms, range 317–5,625 ms. Mysuru sample/alert calls took 1,436/1,581 ms. These are observations on one machine, not server percentiles. No database query timing isolation. Repeated session calls deserve tracing before cache changes.

## Technical and privacy review

- src/lib/citizenPlaces.js and selectedPlace.js explain literal search and tab-scoped persistence. Language persists separately. AreaAlerts polls visible pages at five-minute intervals. Subscription behavior is page-bound. Browser location denial was handled. No precise personal location supplied.
- Public series publication filters exclude JJM WQMIS and DPCC from that series. Empty CSV is consistent with zero eligible readings. Recovery sample CSV is a separate export with original status and source. Joining incompatible methods just to populate a file would be misleading.
- src/app/api/reports/route.js and publicDataPolicy.js show validation, request limits, private image handling, ID-based duplicate protection and redacted public summaries. Typed offline descriptions can remain on the device. A 409 retained the queue item. Verify ambiguous delivery by receipt before retry. Public surfaces sampled did not require exposing reporter identities. No active security probing.
- Live catalog returned 26 ledger entries, 58 public policies, zero inspected public tables without RLS, private lab-documents and community-report-images and four storage policies. This establishes configuration, not effective authorization. [Migration review](MIGRATION_RECONCILIATION.md) covers 31 local files. Missing staff_measurements affects combined staff reads. Missing citizen_lab_reviews affects gated review, distinct from ordinary reports. Do not infer five unapplied migrations. No independent staging identified. Prior environment review matched the production project, only .env.example tracked. No secrets reproduced. Signed-in access, private object denial and abuse controls require controlled testing.
- Build resolved active imports. Static source search found definition-only names AdminClient, AnalyticsClient, DashboardClient, MonitoringClient, ReportPhotoCheck, WqmisClient and WqmisDistrictSnapshot under src/components. Check dynamic and archived consumers before considering them unused. No removal proposed from text search alone. Separate homepage, sample, map and lab selectors serve different tasks but should share one hierarchy contract.
- The recovery guide uses deterministic intent and context rules. General knowledge is bounded. Natural variations and Kannada terms can route to a record request. A successful HTTP response does not prove relevance. Keep evidence retrieval separate from explanations and test paraphrases. No personal keys or new provider needed for these fixes.

## Decision

Retain public research and discovery value while correcting scope, recency and interpretation first. No confirmed critical incident. Do not certify private workflows, household safety or broad public readiness from these checks. See [release criteria](FINAL_RECOMMENDATIONS.md).
