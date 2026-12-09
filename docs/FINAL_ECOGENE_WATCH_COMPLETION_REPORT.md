# EcoGene Watch integration audit

Status: verified integration with outstanding external dependencies on 9 December 2026. The prior [stabilization report](FINAL_REPOSITORY_STABILIZATION_REPORT.md) and [file inventory](TRACKED_FILE_AUDIT.md) record the preceding implementation and verification.

## Git and interface

The starting `master` and `origin/master` were both at `3d41485`. The audit and historical-classification branches are ancestors of master. The redesign branch contains three unique commits and is associated with an open draft pull request. Its visual changes have not been integrated because the current task requires preserving the existing interface. All branches and newly created local recovery refs are retained.

## Available datasets

| Dataset | Source and geography | Checked-in records | Status |
| --- | --- | ---: | --- |
| WQMIS 8 December district snapshot | Jal Jeevan Mission, Karnataka | 31 districts in each of WQ1, WQ2 and WQ5 | Used by published district services |
| WQMIS 9 December district snapshot | Jal Jeevan Mission, Karnataka | 31 districts in each of WQ1, WQ2 and WQ5 | Used by published district services |
| WQMIS WQ4 parameter snapshot | Jal Jeevan Mission, Karnataka | 16 parameter entries, each with 31 district rows | District pages display source and village counts after validating geography and totals |
| DPCC Bawana historical measurements | Delhi Pollution Control Committee, Delhi | 5 observations | Preserved outside Karnataka public results |
| KWRIS telemetry | Karnataka groundwater telemetry, NWDP reference | No dataset found in checkout | Unavailable for verified integration |

The [NWDP KWRIS resource page](https://nwdp.nwic.gov.in/dataset/kwris-ground-water-telemetry-six-hourly-karnataka/resource/fd55abe4-e4b6-4134-ba2c-c4101a4a561b) lists the 2018–2020 CSV with no license provided. The earlier source audit reported that its package was marked `isopen: false`. No KWRIS records were imported.

## Verification and outstanding work

The automated suite passed 64 tests with no failures or skips. Lint and the production build passed. A local request to the Kolar district page returned HTTP 200 and included the WQ4 section and a parameter from the snapshot. With a local read-only mixed-state fixture, 29 API checks passed, 18 routes and a missing-district response passed, and Chromium checks passed at 390, 768, and 1440 pixels for public navigation, district search, details, and measured zero. The production build generated 77 pages.

The local PostgreSQL bootstrap and RLS checks passed. A local government-import test read back two distinct observations, confirmed zero new rows on replay, and rejected a conflicting revision. Read-only hosted Supabase checks returned 93 district snapshot rows and 84 normalized Karnataka records. Anonymous sample-table access was denied. The hosted `staff_measurements` view remains unavailable, so the staff feed requires an approved migration and reconciliation with the hosted migration ledger.

WQ6/L1 acquisition, statewide L2 individual samples, WQ1 block roll-up reconciliation, authenticated hosted workflows, live agency acquisition, and broader documentation consolidation remain open. The redesign branch contains unique work. All branches are retained. No hosted database writes were performed.
