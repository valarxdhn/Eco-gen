# JJM WQMIS Data Extraction & Integration Report

**Project:** EcoGene Watch<br>
**Official Source:** `https://ejalshakti.gov.in/WQMIS/`<br>
**Report Portal:** `https://ejalshakti.gov.in/WQMIS/Main/report`<br>
**Verification Date:** 7 December 2026<br>

## 9 December 2026 follow-up

GitHub accepted commit `0c52a80` on the requested branch before this follow-up began.

Cloud Browser reached the L2 household sample drilldown through Delivery Point → Individual house tap water. The reviewed Yadgir summary listed 3,020 tested samples and 91 contaminated samples across six blocks. The sample endpoint returned independently paginated lists for both totals. [Official L2 report](https://ejalshakti.gov.in/WQMIS/Report/Labtesting_source_deleivery)

| Yadgir block | Published tested | Published contaminated | Samples verified in Supabase | Newly inserted |
|---|---:|---:|---:|---:|
| Gurumitkal | 220 | 6 | 6 | 6 |
| Hunasagi | 310 | 1 | 310 | 310 |
| Shahapur | 439 | 23 | 439 | 439 |
| Shorapur | 840 | 26 | 26 | 25 |
| Wadagera | 534 | 17 | 534 | 534 |
| Yadgir | 677 | 18 | 677 | 677 |
| **Total** | **3,020** | **91** | **1,992** | **1,991** |

One Shorapur sample was already present from a previous report. The independent read-back matched all 1,992 sample IDs and testing dates and counted 26,789 parameter rows for the newly linked L2 samples, including 18,977 rows with numeric measurements. The verified samples cover 253 village names scoped by block and panchayat. The tested drilldowns reported 219 for Gurumitkal and 838 for Shorapur after a recheck. Only the independently reconciled contaminated lists were imported for those two blocks. The other 30 districts and non-household L2 categories were outside this extraction.

Cloud Browser reached the WQMIS homepage from both official WQ6/L1 host variants. Supabase still holds the previous 31 WQ6 district rows. [Official WQ6/L1 report](https://ejalshakti.gov.in/WQMIS/Report/Contaminantwise)

The WQ1 recovery checked each village roll-up against its immediate panchayat report. It recovered 302 panchayat and 1,560 village rows across the nine previously excluded branches. Those rows carry `metrics.block_rollup_verified = false` in Supabase because the block-to-panchayat discrepancies persist. [Official WQ1 report](https://ejalshakti.gov.in/WQMIS/Report/Report_L)

Five districts with older WQ1 village counts below the WQ5 comparison figures were also refreshed.

| District | Earlier WQ1 villages | Refreshed WQ1 villages | WQ5 villages |
|---|---:|---:|---:|
| Bagalkote | 587 | 596 | 596 |
| Bengaluru Urban | 560 | 560 | 564 |
| Chikkaballapura | 1,273 | 1,273 | 1,274 |
| Kolar | 1,511 | 1,511 | 1,523 |
| Shivamogga | 1,423 | 1,423 | 1,424 |

The independent Supabase read-back verified 8,124 new WQ1 snapshot rows, comprising 33 blocks, 1,168 panchayats and 6,923 villages. The latest available snapshot per district, using the 8 and 9 December captures, totals 234 blocks, 5,989 panchayats and 26,572 villages. WQ1 and WQ5 have different village counts in 11 districts. The comparison records the difference between the two report scopes.

```powershell
node --env-file=.env.local scripts/recover-wq1.mjs --financial-year 2026-2027 --captured-on 2026-12-09 --verify-panchayat-totals --district 197 --district 198 --district 199 --district 202 --district 203 --district 205 --district 209
```

The L2 collector consumes the captured household block totals, checkpoints each public page and reuses the relational sample and parameter import.

```powershell
node --env-file=.env.local scripts/sync-wqmis-l2-households.mjs --scope .data/wqmis/2026-12-09/l2-yadgir-household/scope.json --import
```

## Karnataka FY 2026–27 refresh, 9 December 2026

The 9 December district capture contains ten official workbooks. Each workbook has 31 Karnataka district rows. The importer reconciled 109 additive columns to their published totals. WQ5 All also matched the sum of FTK and Lab sample counts in each district.

| Report | District rows | Published Karnataka totals | Supabase rows written and read back |
|---|---:|---|---:|
| WQ1 source testing | 31 | 132,612 sources and 117,807 tests achieved | 31 |
| WQ2 JJM ESR/GSR storage | 31 | 3,724 structures tested, 17 contaminated, 16 remediated | 31 |
| WQ2 village delivery | 31 | 7,543 villages tested, 40 contaminated, 34 remediated | 31 |
| WQ2 school delivery | 31 | 5,455 schools tested, zero contaminated | 31 |
| WQ2 anganwadi delivery | 31 | 7,262 anganwadi centres tested, zero contaminated | 31 |
| WQ3 current lab directory | 31 | 102 labs in the district view, 79 accredited or recognised | 31 |
| WQ4 parameter-wise testing | 496 | 31 district rows for each of 16 parameters | 496 |
| WQ5 All | 31 | 2,537,260 tests | 31 |
| WQ5 FTK | 31 | 2,321,070 tests | 31 |
| WQ5 Lab | 31 | 216,190 tests | 31 |
| L2 laboratory testing | 31 | 216,150 samples tested, 7,941 contaminated, 7,485 with remedial measures | 0 |

WQ3 has no FY selector. WQ3 and the WQ2 delivery reports were archived as source aggregates in Supabase. L2 uses its own all-source report and sample definitions. Its district workbook is included in the dashboard bundle. The existing Supabase report constraints admit WQ1–WQ6.

The government portal publishes L1 as the WQ6 contaminant report. Its live browser route returned to the homepage and a direct public request timed out. The previous Supabase WQ6 capture contains 31 district aggregate rows. Its district sums differ from the older statewide workbook on seven of 16 parameters. [WQ6/L1 report](https://ejalshakti.gov.in/WQMIS/Report/Contaminantwise)

The L2 district workbook reconciled across all 31 districts. The Yadgir sample drilldown returned to the homepage and a fresh request to the all-source route redirected to sign-in. The import contains zero individual L2 samples. [L2 report](https://ejalshakti.gov.in/WQMIS/Report/Labtesting_source_deleivery)

WQ4's browser form had a DataTables error. Its public district JSON endpoint supplied 496 rows after two turbidity timeouts. The endpoint reported 31 records for every parameter. The dashboard shows sums of those district rows. The separate national summary request timed out, leaving an independent Karnataka aggregate comparison unavailable. [WQ4 report](https://ejalshakti.gov.in/WQMIS/Report/Report_p)

The workbook import reuses the existing tables. It wrote and verified 279 district rows and source records. To replay the bundle, run:

```powershell
node --env-file=.env.local scripts/sync-wqmis-districts.js --financial-year 2026-2027 --captured-on 2026-12-09 --import
```

For a new capture, pass the original workbooks using `--wq1`, `--wq2`, `--wq2-village`, `--wq2-school`, `--wq2-anganwadi`, `--wq3`, `--wq5`, `--wq5-ftk`, `--wq5-lab` and `--l2` with a distinct `--output`. The script checks coverage, counts and totals before saving the capture. Replays validate existing keys and values on read-back.

WQ4 checks government record counts and the district identities for every parameter. It stores each completed parameter in a checkpoint and can replay the archive import without writing any measurements or sample records.

```powershell
node --env-file=.env.local scripts/sync-wqmis-parameters.mjs --snapshot data/official/wqmis-karnataka-2026-27.json --output .data/wqmis --import
```

The WQ2 contaminated-sample collector uses the published village delivery workbook to determine each district's expected contaminated-village count. It also checks the number of sample IDs returned against each village's published sample total.

```powershell
node --env-file=.env.local scripts/sync-wqmis-contaminated-samples.mjs --snapshot data/official/wqmis-karnataka-2026-27.json --output .data/wqmis --import
```

WQ1 geographic recovery uses the same captured-on date as the reconciled WQ1 district workbook. It saves the public responses by district, block and panchayat and records any branches that fail reconciliation. The command accepts repeatable `--district` IDs. With no district arguments it processes all 31. The portal supplies current aggregates, so a later replay of a historical capture can verify saved responses.

```powershell
node --env-file=.env.local scripts/recover-wq1.mjs --financial-year 2026-2027 --captured-on 2026-12-09 --district 199
```

### Supabase read-back

The 9 December import added 775 district report rows, 8,424 WQ1 geographic rows and 44 individual WQ2 lab samples. The sample import covers all 40 villages reported as contaminated in the WQ2 village delivery workbook, across 11 districts. Supabase returned all 44 raw records, 44 normalized records, 44 relational samples and 431 linked parameter values. The 44 sample identities, dates, locations and reported fields matched the collected records.

The existing 8 December WQ1 snapshot contains 234 blocks, 4,464 gram panchayats and 18,251 villages. The 9 December recovery added 58 block, 1,327 panchayat and 7,039 village rows over seven districts. Counts below show the administrative rows in each capture. A dash marks a district outside the 9 December WQ1 recovery.

| District | 8 Dec blocks / GPs / villages | 9 Dec blocks / GPs / villages | WQ2 contaminated villages / samples |
|---|---:|---:|---:|
| Bagalkote | 9 / 196 / 587 | — | 0 / 0 |
| Ballari | 5 / 100 / 272 | — | 1 / 1 |
| Belagavi | 15 / 505 / 1229 | — | 0 / 0 |
| BENGALURU RURAL | 4 / 101 / 878 | — | 0 / 0 |
| Bengaluru Urban | 5 / 87 / 560 | — | 0 / 0 |
| Bidar | 8 / 184 / 594 | — | 1 / 1 |
| CHAMARAJANAGARA | 5 / 130 / 400 | — | 0 / 0 |
| Chikkaballapura | 6 / 157 / 1273 | — | 2 / 2 |
| CHIKKAMAGALURU | 9 / 226 / 999 | — | 1 / 1 |
| Chitradurga | 6 / 189 / 947 | — | 0 / 0 |
| Dakshina Kannada | 9 / 230 / 366 | — | 0 / 0 |
| Davangere | 6 / 194 / 694 | — | 0 / 0 |
| Dharwad | 7 / 144 / 348 | — | 0 / 0 |
| Gadag | 7 / 122 / 317 | — | 1 / 1 |
| Hassan | 8 / 0 / 0 | 8 / 226 / 1920 | 0 / 0 |
| Haveri | 8 / 0 / 0 | 8 / 181 / 537 | 0 / 0 |
| Kalaburagi | 11 / 0 / 0 | 11 / 233 / 752 | 3 / 5 |
| Kodagu | 5 / 104 / 287 | 5 / 83 / 239 | 0 / 0 |
| Kolar | 6 / 155 / 1511 | — | 0 / 0 |
| Koppal | 7 / 153 / 580 | — | 4 / 4 |
| Mandya | 7 / 233 / 1322 | — | 1 / 1 |
| Mysuru | 9 / 0 / 0 | 9 / 195 / 842 | 12 / 12 |
| Raichur | 7 / 0 / 0 | 7 / 115 / 528 | 0 / 0 |
| RAMANAGARA | 4 / 127 / 735 | — | 0 / 0 |
| Shivamogga | 7 / 271 / 1423 | — | 0 / 0 |
| TUMAKURU | 10 / 0 / 0 | 10 / 294 / 2221 | 0 / 0 |
| Udupi | 7 / 155 / 246 | — | 0 / 0 |
| Uttara Kannada | 12 / 228 / 1248 | — | 0 / 0 |
| Vijayanagar | 6 / 137 / 313 | — | 0 / 0 |
| VIJAYAPURA | 13 / 213 / 654 | — | 13 / 15 |
| Yadgir | 6 / 123 / 468 | — | 1 / 1 |

The following block aggregates reconciled to their district reports. Panchayat roll-ups differed from the block reports, so the affected panchayat and village branches were excluded.

| District | Block | Sources in panchayat rows | Sources in block report |
|---|---|---:|---:|
| Hassan | Hassan | 1407 | 1403 |
| Haveri | Hanagal | 951 | 930 |
| Kalaburagi | Chincholi | 462 | 452 |
| Kodagu | Ponnampet | 633 | 598 |
| Mysuru | Mysuru | 406 | 398 |
| Mysuru | Piriyapatna | 695 | 694 |
| Raichur | Devadurga | 685 | 681 |
| Raichur | Sindhanur | 817 | 779 |
| TUMAKURU | Kunigal | 1729 | 1674 |

The production build and dashboard smoke test passed. The same five tests failed on the starting commit and on this refresh.

The sections below record the original 7 December investigation and retain its original results.

---

## 1. Executive Summary

Investigation of the publicly accessible Jal Jeevan Mission Water Quality Management Information System (JJM-WQMIS) portal revealed that the portal is an ASP.NET MVC application using **DataTables server-side `POST` AJAX endpoints** with **AES-128-CBC encrypted filter parameters** (key & IV: `8080808080808080`) and an anonymous ASP.NET session cookie (`ASP.NET_SessionId` + `__RequestVerificationToken`).

Crucially, while most WQMIS reports (`WQ1`, `WQ3`, `WQ4`, `WQ5`, `L2`) expose **aggregate counts** or **village/source lists**, **WQ2 (`Report_remedial` → `Load_remeidalRpt` → `get_both_structure_delivery_list_sample`)** exposes **genuine, individual sample-level laboratory testing records** containing:
- Sample ID (e.g. `U707456S34444007`, `U703141S28661408`)
- Laboratory name (e.g. `RDW&SD Water Quality Testing Lab Soundathi`)
- Sample collection date & testing/approval date (`DD/MM/YYYY`)
- GPS coordinates (`Lat_Long`, or `-/ -` when absent)
- Full parameter measurements with units (`Colour`, `Turbidity`, `pH`, `TDS`, `Total Alkalinity`, `Chloride`, `Fluoride`, `Nitrate`, `Sulphate`, `Calcium`, `Magnesium`, `Total Hardness`, `Iron`, `Conductivity`, etc.)
- Remedial action date & remarks (when applicable)

A reusable ingestion service was implemented in `src/lib/wqmisCollector.js`, wired into `src/lib/wqmisService.js`, `src/lib/supabaseDataLayer.js`, and `/api/wqmis/sync`, and verified end-to-end against both the live `ejalshakti.gov.in` portal and the live Supabase database.

---

## 2. Phase 1 — Reports Investigated

| Report | Portal Path | Filters | Financial Years | Granularity | Export Options |
|---|---|---|---|---|---|
| **WQ1** — PWS Infrastructure & Delivery Point | `/Report/Report_L` | FY, Month, State, District, Block, GP, Scheme/WTP/Storage/Delivery/Sample | `2025-2026` – `2026-2027` | Aggregate Plan vs Achieve counts | HTML-to-Excel (`GetExcelContent`), Print, PDF |
| **WQ2** — Remedial Action | `/Report/Report_remedial` | FY, State, District, Block, GP, Storage/Village/School/AWC, Scheme Type | `2025-2026` – `2026-2027` (plus earlier FYs via `globalFinYear.js`) | Summary counts → Village list → **Individual Sample-Level Lab Records** | Excel (`get_both_structure_delivery_list_sample_excel_print`), Print |
| **WQ3** — Laboratory Management & Accreditation | `/Report/Report_lab` | State, District, Lab Group, Chemical/Bact Parameters | Current | Aggregate lab counts → Lab directory list (Lab ID, Name, Group, NABL Status) | Excel (`get_report_lab_information_list_detail_excel_print`) |
| **WQ4** — Parameter-wise Lab Testing | `/Report/Report_p` | Parameter, FY, State, District, Block, GP | `2025-2026` – `2026-2027` | Aggregate counts → Source/Village list (`VillageName`, `Total`, `SourceId`, `SourceName`) | Excel (`get_report_parameter_wise_list_detail_excel_print`) |
| **WQ5** — FTK Testing | `/Report/rpt_ftk_testing_village` | FY, State, District, Block, GP, Village, HGJV, FTK/Lab, Household | `2024-2025` – `2026-2027` | Aggregate block/village counts (`Noofvillages`, `pH`, `FRC`, `Turbidity`, `TDS`, `TotalHardness`, `Nos_of_Sample_tested`) | Excel (`Get_rpt_ftk_testing_village_list_excel_print`) |
| **WQ6** — Contaminant-wise Details of Villages | `/Report/Contaminantwise` | N/A | N/A | Redirects to `/WQMIS/` home page (40,042 bytes); not publicly accessible | N/A |
| **L2** — Laboratory Testing Data | `/Report/Report_L2` | Same as WQ1 (`LoadRpt` → `get_rpt_dash`) | `2025-2026` – `2026-2027` | Aggregate Plan vs Achieve counts | Excel, Print |

---

## 3. Phase 2 — Verified Endpoints & Retrieval Mechanism

### Authentication & Session Requirements
- **No user login or CAPTCHA is required** for public reports (`WQ1`–`WQ5`, `L2`).
- `POST` endpoints require:
  1. Valid `ASP.NET_SessionId` / `__RequestVerificationToken` cookies obtained by `GET /WQMIS/Report/Report_remedial` (and `POST /WQMIS/Report/Load_remeidalRpt` with `type=1`).
  2. `X-Requested-With: XMLHttpRequest` and `Referer` header.
  3. DataTables server-side parameters (`draw`, `start`, `length`, `order[0][column]`, `order[0][dir]`, `search[value]`, `columns[1][data]`, `columns[1][name]`).
  4. Filter parameters encrypted using **AES-128-CBC** (PKCS7, key & IV = `8080808080808080`, Base64-encoded).

### Discovered Endpoints

1. **District Lookup**
   - **URL:** `POST https://ejalshakti.gov.in/WQMIS/Common/District_Bind_without_session`
   - **Payload:** `state_id` (AES), `__RequestVerificationToken`
   - **Response:** JSON array `[{ JJM_StateId, JJM_DistrictId, DistrictName, StateName }]`
   - **Granularity:** District metadata (31 districts returned for Karnataka, `state_id = 15`).

2. **WQ2 Summary (District/Block/GP Aggregates)**
   - **URL:** `POST https://ejalshakti.gov.in/WQMIS/Report/get_both_structure_delivery_remedial`
   - **Payload:** `fy`, `stid`, `dtid`, `blid`, `gpid`, `schemetype`, `typeid`, `delivery_point_check` (all AES) + DataTables params.
   - **Response:** JSON `{ draw, recordsFiltered, recordsTotal, data: [...] }`
   - **Granularity:** Aggregate village/structure tested, contaminated, and remedial counts.

3. **WQ2 Village Drilldown**
   - **URL:** `POST https://ejalshakti.gov.in/WQMIS/Report/get_both_structure_delivery_remedial_list_detail`
   - **Payload:** `p_type` (`6` = tested, `7` = contaminated, `8` = remedial), `finY`, `stid`, `dtid`, `blid`, `gpid`, `villid`, `schemetype`, `typeid`, `dp` (all AES) + DataTables params.
   - **Response:** JSON `{ draw, recordsFiltered, recordsTotal, data: [{ DistrictName, BlockName, PanchayatName, VillageName, StateId, DistrictId, BlockId, GramPanchayatId, VillageId, total_sample }] }`
   - **Granularity:** Village-level list with IDs for sample drilldown.

4. **WQ2 Individual Laboratory Sample Records**
   - **URL:** `POST https://ejalshakti.gov.in/WQMIS/Report/get_both_structure_delivery_list_sample`
   - **Payload:** `p_type`, `finY`, `stid`, `dtid`, `blid`, `gpid`, `villid`, `schemetype`, `typeid`, `dp`, `SourceId` (all AES) + DataTables params.
   - **Response:** JSON `{ draw, recordsFiltered, recordsTotal, data: [...] }` (Note: `recordsTotal` is `0` on this endpoint even when `data` is non-empty, so pagination terminates when `data.length === 0` or `data.length < length`).
   - **Granularity:** **Individual laboratory sample records** with Sample ID, Lab name, Collection date, Testing/Approval date, Lat/Long, and Parameter measurements + units.

5. **WQ4 Parameter-wise Summary & Village List**
   - **URLs:** `POST /Report/get_Report_Parameter_wise` and `POST /Report/get_report_parameter_wise_list_detail`
   - **Granularity:** Aggregate counts and village/source lists (`VillageName`, `Total`); does **not** return individual sample values or units.

6. **WQ5 FTK Village Testing**
   - **URL:** `POST /Report/Get_rpt_ftk_testing_village`
   - **Granularity:** Aggregate block/village FTK counts; kept strictly separate from laboratory sample records.

---

## 4. Phase 3–5 — Genuine Sample Retrieval & Supabase Persistence

### Sample Records Retrieved (Karnataka / Belagavi / FY 2025–2026)

Example retrieved & persisted sample record:
- **Sample ID:** `U707456S34444007`
- **Location:** Daderakoppa, Hirekumbi GP, Savadathi Block, Belagavi District, Karnataka (`VillageId: 144319`)
- **Coordinates:** `15.659637, 75.188776`
- **Water Source:** `Siddappa Vadakannavar Home`
- **Laboratory:** `RDW&SD Water Quality Testing Lab Soundathi`
- **Sample Collection Date:** `2026-01-20`
- **Sample Tested / Approved Date:** `2026-01-21`
- **Measured Parameters:**
  - `Total Hardness (As CaCO3)`: `761.000 mg/l`
  - `Nitrate (as NO3)`: `52.510 mg/l` (exceeds BIS IS 10500:2012 permissible limit of `45 mg/L`)
- **Contamination Status:** `contaminated`
- **Remedial Action:** `2026-04-08` — `"Ugaragol and Other 13 Vilalge MVS Sources has bee..."`

### Supabase Persistence Results (Verified Live)

| Table | Before Sync | After Batch 1 (`pType=7`) | After Batch 2 (`pType=6`) | Notes |
|---|---:|---:|---:|---|
| `wqmis_raw_records` | 0 | 1 | **9** | Preserves full raw JSON payload & endpoint metadata |
| `wqmis_normalized_records` | 0 | 1 | **9** | Missing parameters preserved as `NULL` |
| `water_quality_samples` | 125 | 126 | **134** | +9 genuine WQMIS lab samples (`sample_source = 'laboratory'`) |
| `water_quality_parameters` | 882 | 891 | **1011** | +129 parameter rows (9 core + additional measured params) |
| `locations` | 27 | 28 | **30** | +3 Karnataka village locations |
| `wqmis_sync_history` | 0 | 1 | **2** | Records sync status, counts, and actor |
| `wqmis_failed_imports` | 0 | 0 | **0** | Zero failed records |

---

## 5. Phase 7 — Verification Summary

1. **Public endpoint accessibility:** Verified `HTTP 200` on `Report_remedial`, `District_Bind_without_session`, `get_both_structure_delivery_remedial`, `get_both_structure_delivery_remedial_list_detail`, and `get_both_structure_delivery_list_sample`.
2. **Duplicate prevention & repeated synchronization:** Re-running `upsertWqmisRecords` on the same records returned `importedCount: 0, duplicateCount: 1, failedCount: 0`.
3. **RLS verification:** Anonymous insert probe on `wqmis_normalized_records` using `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` failed with `42501 permission denied for table wqmis_normalized_records`.
4. **Unit tests, lint, and build:**
   - `npm test`: **43/43 tests passed** across 10 suites.
   - `npm run lint`: **Passed** (0 errors).
   - `npm run build`: **Passed** (`next build` compiled cleanly).

---

## 6. Remaining Blockers & Notes

- **WQ6 (`Contaminantwise`):** Endpoint redirects to `/WQMIS/` on the government portal and is not publicly available.
- **Staff Auth for `/admin` UI:** Live Supabase has zero Auth users in `profiles`, so browser-based `/admin` login requires creating a staff/admin user in Supabase Auth first; automated/cron sync works via `CRON_SECRET` (`POST /api/wqmis/sync`).
- **Missing fields:** When WQMIS returns `"-/ -"` for `Lat_Long` or omits unmeasured parameters, EcoGene Watch stores `NULL` rather than fabricating coordinates, dates, or zero values.
