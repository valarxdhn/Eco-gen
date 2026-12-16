# Karnataka water data coverage · 16 December 2026

The official household tap report includes all 31 districts. Its 234 block rows reconcile to 23,712 reported tests for FY 2026–27 through this check. EcoGene's public sample snapshot contained 2,044 rows, including only 1,991 L2 rows, all from Yadgir. The old importer depended on manually supplied block totals. A blank search did not establish that a village was untested.

## Which data can answer a village search?

- [WQMIS L2](https://ejalshakti.gov.in/WQMIS/Report/Labtesting_source_deleivery) → Delivery point → Individual house tap water. Bagalkote was checked in full (1,054 tests across nine blocks, 267 in Ilkal). Four Balakundi reports have test dates 22, 22, 23 and 27 July 2026. Each has 14 numeric results. No E. coli or total coliform measurement was present in those panels. They describe particular taps at collection time. They cannot establish present village-wide water safety.
- [WQ2](https://ejalshakti.gov.in/WQMIS/Report/Report_remedial) village delivery reports count tested and flagged villages. The detail importer is restricted to flagged villages. WQ2 can overlap L2.
- [WQ4](https://ejalshakti.gov.in/WQMIS/Report/Report_p) yielded 16 × 31 parameter/district summaries. [WQ5](https://ejalshakti.gov.in/WQMIS/Report/rpt_ftk_testing_village) returned 222617 laboratory and 2383633 field-kit tests. Scopes overlap. Never add L2 to these test counts.
- [WQ6](https://ejalshakti.gov.in/WQMIS/Report/Contaminantwise) returned 31 PWS district rows with all schemes and sample types selected. The response uses StateId for district ID and State for district name. Checked both against the district directory. These undated counts are unsuitable for triggering local alerts. No statewide contaminant reconciliation claimed.
- [CGWB / NWDP](https://nwdp.nwic.gov.in/dataset/ground-water-quality-manual-chemical-parameters-cgwb-f-gfg/resource/cc81aa13-9628-4f64-aab7-7b414282a9fa) local cache has 12,275 chemistry observations in 26 district labels through 8 May 2025. The [Karnataka Panchamitra portal](https://panchatantra.karnataka.gov.in/USER_MODULE/userLogin/loadPanchamitra) lists a water quality testing report. A reusable village feed has not been verified. [Karnataka land and water inventory](https://sujala3lri.karnataka.gov.in/gisviewer.aspx) offers hydrology context. None of these supplies a current household safety verdict.

## Three-year comparison

| FY | L2 tests | L2 flagged | WQ2 villages tested | WQ2 flagged | WQ2 remediated |
|---|---:|---:|---:|---:|---:|
| 2026-2027 | 23712 | 694 | 7589 | 36 | 34 |
| 2025-2026 | 33001 | 1034 | 9447 | 80 | 71 |
| 2024-2025 | 25164 | 737 | 8103 | 108 | 71 |

The current year is incomplete. Earlier years were checked at district resolution only. Counts can change as the portal processes results and remediation.

## District audit

L2 columns show household tests by FY starting year. WQ2 shows delivery villages tested this FY. Lab and FTK are WQ5 counts. Base is EcoGene's public snapshot before staging. Pilot counts only fully reconciled block lists with numeric results. Demo is the deduplicated union. Exact names shows matched village/block/district keys in the local place directory over distinct keys in demo rows. Spelling or changed administrative boundaries require verification. No fuzzy matching or implied village relationships.

| District | L2 26 | L2 25 | L2 24 | WQ2 | Lab | FTK | Base | Pilot | Demo | Exact names |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Bagalkote | 1054 | 738 | 22 | 262 | 7764 | 56958 | 0 | 1054 | 1054 | 159/262 |
| Ballari | 589 | 416 | 423 | 79 | 5901 | 48350 | 1 | 1 | 2 | 0/2 |
| Belagavi | 456 | 1256 | 1380 | 205 | 13101 | 133405 | 9 | 4 | 13 | 0/7 |
| Bengaluru Rural | 276 | 548 | 528 | 111 | 6793 | 77464 | 0 | 21 | 21 | 9/12 |
| Bengaluru Urban | 11 | 16 | 106 | 8 | 2845 | 28278 | 0 | 1 | 1 | 1/1 |
| Bidar | 70 | 644 | 1297 | 29 | 7306 | 85431 | 1 | 1 | 2 | 1/2 |
| Chamarajanagara | 536 | 1199 | 706 | 238 | 5344 | 32038 | 0 | 25 | 25 | 0/7 |
| Chikkaballapura | 1643 | 798 | 343 | 707 | 10867 | 118057 | 2 | 33 | 35 | 14/23 |
| Chikkamagaluru | 1159 | 780 | 147 | 411 | 6592 | 51949 | 1 | 1 | 2 | 1/2 |
| Chitradurga | 1265 | 1401 | 1153 | 411 | 9270 | 75316 | 0 | 229 | 229 | 51/63 |
| Dakshina Kannada | 291 | 2021 | 2112 | 68 | 5991 | 40191 | 0 | 1 | 1 | 1/1 |
| Davangere | 416 | 234 | 1005 | 161 | 8616 | 53421 | 0 | 4 | 4 | 2/2 |
| Dharwad | 561 | 1765 | 1870 | 212 | 4380 | 34710 | 0 | 4 | 4 | 2/3 |
| Gadag | 378 | 608 | 376 | 151 | 2932 | 33200 | 1 | 41 | 41 | 19/20 |
| Hassan | 340 | 495 | 690 | 189 | 10152 | 126372 | 0 | 3 | 3 | 3/3 |
| Haveri | 1234 | 1682 | 2005 | 530 | 7722 | 41609 | 0 | 56 | 56 | 30/51 |
| Kalaburagi | 1189 | 1816 | 761 | 290 | 8652 | 111791 | 5 | 4 | 9 | 4/5 |
| Kodagu | 360 | 1526 | 170 | 99 | 4011 | 18828 | 0 | 209 | 209 | 36/48 |
| Kolar | 685 | 3141 | 3193 | 176 | 6338 | 100388 | 0 | 50 | 50 | 0/15 |
| Koppal | 659 | 233 | 182 | 273 | 7133 | 53060 | 4 | 12 | 16 | 0/11 |
| Mandya | 1178 | 1134 | 369 | 481 | 6931 | 128128 | 1 | 5 | 6 | 0/4 |
| Mysuru | 608 | 525 | 821 | 286 | 7392 | 131949 | 12 | 30 | 42 | 24/35 |
| Raichur | 114 | 219 | 220 | 74 | 10030 | 63678 | 0 | 1 | 1 | 0/1 |
| Ramanagara | 728 | 1546 | 1744 | 239 | 6678 | 101712 | 0 | 27 | 27 | 4/7 |
| Shivamogga | 890 | 734 | 694 | 351 | 10473 | 121721 | 0 | 31 | 31 | 18/24 |
| Tumakuru | 774 | 536 | 57 | 397 | 7151 | 241529 | 0 | 1 | 1 | 0/1 |
| Udupi | 1026 | 659 | 0 | 170 | 5516 | 35708 | 0 | 49 | 49 | 11/16 |
| Uttara Kannada | 1810 | 1734 | 376 | 498 | 8470 | 88812 | 0 | 23 | 23 | 10/10 |
| Vijayanagar | 20 | 21 | 1003 | 12 | 3760 | 32165 | 0 | 2 | 2 | 1/2 |
| Vijayapura | 362 | 520 | 523 | 128 | 6275 | 79763 | 15 | 1 | 16 | 5/14 |
| Yadgir | 3030 | 4056 | 888 | 343 | 8231 | 37652 | 1992 | 0 | 1992 | 78/253 |

The pilot staged 1924 rows. The merged demo has 3967 samples across 31 districts. 484 distinct locality keys match exactly. The smallest positive block was sampled in each district for a bounded access check. Additional blocks were checked for five districts with discrepancies. Yadgir retains its existing sample coverage. Local demo search also includes WQMIS spellings as separate entries when the directory has no exact match. This deliberately biased pilot cannot estimate contamination prevalence.

## Lists excluded from local staging

- Bengaluru Rural / Hoskote — L2 offset 0: published count 14, response totals 13/13, page rows 13
- Chitradurga / Challakere — L2 offset 0: published count 196, response totals 195/195, page rows 100
- Gadag / LAXMESHWAR — L2 offset 0: published count 21, response totals 22/22, page rows 22
- Kodagu / Kushalanagar — L2 offset 0: published count 50, response totals 49/49, page rows 49
- Kodagu / Madikeri — L2 offset 0: published count 14, response totals 15/15, page rows 15
- Kodagu / Somvarpet — L2 offset 0: published count 87, response totals 84/84, page rows 84
- Mysuru / Krishnarajanagara — L2 offset 0: published count 22, response totals 21/21, page rows 21
- Yadgir / GURUMITKAL — L2 offset 0: published count 220, response totals 219/219, page rows 100

A discrepancy may arise from changing totals or different report definitions. Recheck both views with the same filters before using the affected list. Never pad a count or substitute district averages.

## Using the local preview

The table includes all snapshot dates. Applying the page's FY 2026–27 filter leaves 3,958 records, up from 2,035. All 31 district requests returned at least one result. The local search index contains 907 published village/block/district name combinations across all dates. Of those, 484 match the existing directory exactly after case normalization. The rest are searchable under the original source names only. These are names, not 907 verified administrative IDs. A repeated village name in a different panchayat may still be ambiguous.

Open /water-quality in the local demo, reset the location, search Balakundi, and choose the Ilkal / Bagalkote result. Open a sample ID to inspect its test date, laboratory and numeric measurements. Source-only names do not enable citizen uploads without a matching directory entry.

## Reproducing the audit locally

Use Node 22.13+ from the checkout root. The commands read public reports and write local ignored files. Run the scope discovery and fresh detail requests on the same India calendar date. Replace the capture date below for new runs. Do not use the database import flag.

~~~powershell
$day = Get-Date -Format yyyy-MM-dd
$root = ".data/imports/coverage/$day"
$fy = "$root/2026-2027"
node scripts/refresh-demo-samples.mjs
node scripts/audit-water-coverage.mjs
node scripts/sync-wqmis-parameters.mjs --snapshot "$root/scope.json" --output .data/imports/coverage
node scripts/check-l2-villages.mjs $fy
node scripts/check-l2-villages.mjs $fy --alternate
node scripts/sync-wqmis-l2-households.mjs --scope "$fy/187/scope.json"
node scripts/sync-wqmis-l2-households.mjs --scope "$fy/199/scope.json"
node scripts/stage-local-l2.mjs $fy
~~~

A nonzero detail collector exit signals incomplete data. Inspect verified.json, pilot-result.json and alternate-result.json in the relevant district folder. This run produced eight distinct rejected lists. Staging excludes failed blocks, checks sample identities, preserves existing samples and refuses to drop previously staged IDs. Intermediate files can contain household descriptions. Keep .data private, excluded from Git and deployment. Only the allowlisted sample fields enter the local demo. No hosted write or migration was performed.

## Refresh and remaining work

The existing Windows task EcoGeneWatch-Local-Karnataka-Import is set for 06:30 IST. Its last run before this change returned 3221225786, so verify the next run with Get-ScheduledTaskInfo. The task already handles NWDP and WQ2. It now also refreshes the existing local copy of the public EcoGene samples endpoint. The manual refresh returned 2,044 records. It cannot discover unpublished or unimported government samples. The separate L2 supplement retains its own capture date.

Direct bulk L2 acquisition remains manual. Confirm recurring access, rate limits, privacy and reuse terms with the portal operator before scheduling statewide downloads. Request stable district, block, village, source and sample identifiers plus revision timestamps, preferably as a supported export. Reconcile outstanding blocks, review conflicts, test in staging and obtain production approval. Never send a safety alert based solely on district counts, missing records or historical tests.

Validation on this checkout passed ESLint, 91 automated tests and the Next.js production build. The local API returned four exact Balakundi matches and excluded raw household descriptions. No hosted deployment was tested.
