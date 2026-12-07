# JJM WQMIS Data Extraction & Integration Report

**Project:** EcoGene Watch<br>
**Official Source:** `https://ejalshakti.gov.in/WQMIS/`<br>
**Report Portal:** `https://ejalshakti.gov.in/WQMIS/Main/report`<br>
**Verification Date:** 7 December 2026<br>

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
