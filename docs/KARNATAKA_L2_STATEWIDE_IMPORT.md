# Karnataka household tap sample import · 16 December 2026

This local run follows the [initial pilot](KARNATAKA_WATER_COVERAGE_AUDIT.md). The scope is [JJM WQMIS L2](https://ejalshakti.gov.in/WQMIS/Report/Labtesting_source_deleivery), FY 2026–27, Karnataka, delivery point, individual house tap water. The capture date describes retrieval. Test and collection dates remain separate. This is partial evidence about sampled taps only.

## Outcome

- All 31 districts and 234 blocks were checked. 15 blocks had zero reported tests. Zero tests says nothing about water quality.
- The summaries reported 23712 tests. The district detail pages returned 23625 rows. The statewide net difference can mask discrepancies in opposite directions.
- 199 blocks passed reconciliation. 18213 household samples with numeric measurements qualified. 5412 detail rows from 35 blocks were withheld from this import. 0 reconciled records had no displayable numeric measurements.
- Demo results within the FY changed from 3958 to 18261 (+14303). The demo includes pre-existing WQMIS samples and keeps the existing record when the sample identity, location and test date match. 0 older supplement rows were carried forward. The local file contains 18270 records across all dates.
- The number of distinct district/block/village names in the FY changed from 904 to 5893. These combinations do not establish unique administrative IDs or identify a household's current supply.

## Original eight rechecks

The block list and the district list were retrieved independently. A count discrepancy excludes the block even when the two detailed lists agree. Exclusion applies to new loading only. Previously published data was left intact.

| District | Block | Summary | District detail | Direct block detail | Decision |
|---|---|---:|---:|---:|---|
| Bengaluru Rural | Hoskote | 14 | 13 | 13 | Tested count differs |
| Chitradurga | Challakere | 196 | 195 | 195 | Tested count differs |
| Gadag | LAXMESHWAR | 21 | 22 | 22 | Tested count differs |
| Kodagu | Kushalanagar | 50 | 49 | 49 | Tested count differs |
| Kodagu | Madikeri | 14 | 15 | 15 | Tested count differs |
| Kodagu | Somvarpet | 87 | 84 | 84 | Tested count differs |
| Mysuru | Krishnarajanagara | 22 | 21 | 21 | Tested count differs |
| Yadgir | GURUMITKAL | 220 | 219 | 219 | Tested count differs |

## Additional blocks withheld

| District | Block | Summary | District detail | Direct block detail | Decision |
|---|---|---:|---:|---:|---|
| Belagavi | Savadathi | 37 | 36 | — | Tested count differs |
| Chikkaballapura | Bagepalli | 297 | 296 | — | Tested count differs |
| Chikkaballapura | Gauribidanur | 129 | 133 | — | Tested count differs |
| Gadag | Naragund | 47 | 44 | — | Tested count differs |
| Hassan | Sakaleshpur | 39 | 38 | — | Tested count differs |
| Kalaburagi | Afzalpur | 56 | 38 | — | Tested count differs |
| Kalaburagi | Aland | 50 | 48 | — | Tested count differs |
| Kalaburagi | Chincholi | 474 | 451 | — | Tested count differs |
| Kalaburagi | Kalaburagi | 61 | 54 | — | Tested count differs |
| Kalaburagi | KALAGI | 75 | 59 | — | Tested count differs |
| Kalaburagi | Sedam | 368 | 316 | — | Tested count differs |
| Koppal | KANAKAGIRI | 84 | 85 | — | Tested count differs |
| Koppal | Koppal | 220 | 219 | — | Tested count differs |
| Mandya | Krishnarajpet | 201 | 203 | — | Tested count differs |
| Mandya | Nagamangala | 692 | 722 | — | Tested count differs |
| Mysuru | Heggadadevankote | 51 | 54 | — | Tested count differs |
| Mysuru | Mysuru | 106 | 105 | — | Tested count differs |
| Mysuru | Nanjangud | 149 | 150 | — | Tested count differs |
| Mysuru | Piriyapatna | 33 | 34 | — | Tested count differs |
| Mysuru | Tirumakudal-narsipur | 99 | 98 | — | Tested count differs |
| Shivamogga | Shivamogga | 36 | 37 | — | Tested count differs |
| Tumakuru | Turuvekere | 60 | 61 | — | Tested count differs |
| Uttara Kannada | Ankola | 159 | 158 | — | Tested count differs |
| Uttara Kannada | Honavar | 191 | 199 | — | Tested count differs |
| Uttara Kannada | Kumta | 138 | 137 | — | Tested count differs |
| Uttara Kannada | Supa | 183 | 181 | — | Tested count differs |
| Yadgir | Shorapur | 840 | 838 | — | Tested count differs |

## District reconciliation

The first three count columns after Blocks concern L2 only. Before and After include the existing WQMIS reports, with duplicate IDs counted once. Excluded counts blocks.

| District | Blocks | Summary | Detail | Qualified | Before | After | Excluded |
|---|---:|---:|---:|---:|---:|---:|---:|
| Bagalkote | 9 | 1054 | 1054 | 1054 | 1054 | 1054 | 0 |
| Ballari | 5 | 589 | 589 | 589 | 2 | 589 | 0 |
| Belagavi | 15 | 456 | 455 | 419 | 4 | 419 | 1 |
| Bengaluru Rural | 4 | 276 | 275 | 262 | 21 | 262 | 1 |
| Bengaluru Urban | 5 | 11 | 11 | 11 | 1 | 11 | 0 |
| Bidar | 8 | 70 | 70 | 70 | 2 | 70 | 0 |
| Chamarajanagara | 5 | 536 | 536 | 536 | 25 | 536 | 0 |
| Chikkaballapura | 6 | 1643 | 1646 | 1217 | 35 | 1217 | 2 |
| Chikkamagaluru | 9 | 1159 | 1159 | 1159 | 2 | 1159 | 0 |
| Chitradurga | 6 | 1265 | 1264 | 1069 | 229 | 1069 | 1 |
| Dakshina Kannada | 9 | 291 | 291 | 291 | 1 | 291 | 0 |
| Davangere | 6 | 416 | 416 | 416 | 4 | 416 | 0 |
| Dharwad | 7 | 561 | 561 | 561 | 4 | 561 | 0 |
| Gadag | 7 | 378 | 376 | 310 | 41 | 310 | 2 |
| Hassan | 8 | 340 | 339 | 301 | 3 | 301 | 1 |
| Haveri | 8 | 1234 | 1234 | 1234 | 56 | 1234 | 0 |
| Kalaburagi | 11 | 1189 | 1071 | 105 | 9 | 110 | 6 |
| Kodagu | 5 | 360 | 357 | 209 | 209 | 209 | 3 |
| Kolar | 6 | 685 | 685 | 685 | 50 | 685 | 0 |
| Koppal | 7 | 659 | 659 | 355 | 16 | 358 | 2 |
| Mandya | 7 | 1178 | 1210 | 285 | 6 | 285 | 2 |
| Mysuru | 9 | 608 | 610 | 148 | 42 | 156 | 6 |
| Raichur | 7 | 114 | 114 | 114 | 1 | 114 | 0 |
| Ramanagara | 4 | 728 | 728 | 728 | 27 | 728 | 0 |
| Shivamogga | 7 | 890 | 891 | 854 | 31 | 854 | 1 |
| Tumakuru | 10 | 774 | 775 | 714 | 1 | 714 | 1 |
| Udupi | 7 | 1026 | 1026 | 1026 | 49 | 1026 | 0 |
| Uttara Kannada | 12 | 1810 | 1814 | 1139 | 23 | 1139 | 4 |
| Vijayanagar | 6 | 20 | 20 | 20 | 2 | 20 | 0 |
| Vijayapura | 13 | 362 | 362 | 362 | 16 | 362 | 0 |
| Yadgir | 6 | 3030 | 3027 | 1970 | 1992 | 2002 | 2 |

## Verification and replay

Only the local development demo reads the supplement. The public projection removes raw household descriptions and notes. Keep the local checkpoint tree private. The collector uses two workers and resumes completed pages in the same daily directory. Use a fresh capture date to get new government responses. The importer checks geography, tested status, dates, sample IDs, flagged lists and numeric measurements before local staging. Review any new discrepancies against an updated source export. The prior local copy is saved in the ignored statewide folder.

~~~powershell
$root = ".data/imports/coverage/2026-12-16/2026-2027/statewide"
node scripts/collect-local-l2.mjs
node scripts/reconcile-local-l2.mjs $root
# Review reconciliation.json before switching the local supplement
node scripts/reconcile-local-l2.mjs $root --stage
node scripts/verify-local-l2.mjs $root 3047
~~~

Use the actual India capture day in the folder path. The verifier requires a running local demo. These commands do not update hosted Supabase, schedules or deployments.

Local verification passed for 18,261 unique sample IDs across all district result pages, 234 block count checks and four exact Balakundi / Ilkal samples. The all-date search index contains 5,895 district/block/village name combinations. Lint, 91 automated tests and the production build passed. The hosted service was not changed.
