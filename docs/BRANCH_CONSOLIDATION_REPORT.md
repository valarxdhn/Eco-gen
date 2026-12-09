# Branch Consolidation Report — Canonical `main`

**Consolidation Commit on `main`:** `75071563ce2528ce75ede87caafb655befbba0a7`  
**Date:** 2026-12-09  

## 1. Consolidation Strategy

1. Created recoverable backup refs for all local/remote branches and committed the 42 pre-existing uncommitted/untracked local WIP files onto `backup-local-wip-20261209` (`b41f261e3c2e035dd473f7cd3bd980568d9c046a`).
2. Checked out `main` from `origin/codex/bengaluru-south-scope` (`e0f8c1114819b4be92f5dfb9daa97da04aeac672`), which already contained `origin/master` (`77f4cedf1a5a5f1ec52671043ad518cd76036955`).
3. Merged `origin/codex/ecogene-merge-review` (`2cd81f14fbd31b4513aa63caf65f3f925b70c060`) with `--no-commit --no-ff`, bringing in PR #4 (`origin/codex/ecogene-ui-redesign`) and PR #5 (`origin/codex/ecogene-merge-review`).
4. Resolved all 4 merge conflicts without discarding functionality.
5. Verified lint, unit tests, and production build, then pushed `main` to `origin/main` without force-pushing or rewriting history.

## 2. Conflicts Encountered and Resolutions

| File | Conflict Cause | Resolution Applied |
|---|---|---|
| `src/proxy.js` | `HEAD` (`77f4ced`) restricted `host` header trust to local development (`localhost`/`127.0.0.1` when `NODE_ENV !== "production"`), whereas `codex/ecogene-merge-review` trusted any `host` header when `ECOGENE_APP_ORIGIN` was unset. | Kept `HEAD` (`77f4ced`) security hardening. |
| `vercel.json` | `HEAD` disabled auto-deploy for `codex/bengaluru-south-scope`, while `codex/ecogene-merge-review` disabled `codex/ecogene-merge-review` and `codex/ecogene-ui-redesign`. | Combined both lists so `codex/bengaluru-south-scope`, `codex/ecogene-merge-review`, `codex/ecogene-ui-redesign`, `fix/audit-and-real-data-flow`, and `master` all have `deploymentEnabled: false`, leaving `main` as the active deployment branch. |
| `supabase/karnataka_public_scope_repair.sql` | `HEAD` (`e0f8c11`) included `'bengaluru south'` and `'bangalore south'` district aliases. | Kept `HEAD` (`e0f8c11`) with both aliases included. |
| `tests/sql/karnataka_public_scope.sql` | `HEAD` (`e0f8c11`) included Bengaluru South / Bangalore South SQL test fixtures and assertions (`<> 3` public rows, `<> 9` staff rows). | Kept `HEAD` (`e0f8c11`) in all 4 conflict blocks. |

## 3. Files Integrated in Merge Commit `7507156`

From `origin/codex/ecogene-merge-review` into `origin/codex/bengaluru-south-scope`:
- **Docs added:** `docs/FINAL_TEST_REPORT.md`, `docs/PR5_FINAL_PRODUCTION_READINESS.md`, `docs/PR5_MERGE_READINESS_REPORT.md`, `docs/REDESIGN_MERGE_READINESS.md`, `docs/REPOSITORY_TAKEOVER_REPORT.md`, `docs/STAFF_VIEW_FIX_REPORT.md`, `docs/SUPABASE_MIGRATION_RECONCILIATION.md`, `docs/UI_REDESIGN_INTEGRATION_REPORT.md`, `docs/WQ6_L1_L2_COVERAGE_REPORT.md`
- **Assets added:** `public/images/karnataka-river.webp`
- **App routes updated:** `src/app/admin/page.js`, `src/app/analytics/page.js`, `src/app/districts/[districtId]/page.js`, `src/app/districts/page.js`, `src/app/globals.css`, `src/app/groundwater/page.js`, `src/app/laboratories/page.js`, `src/app/page.js`, `src/app/sources/page.js`, `src/app/water-quality/page.js`
- **Components updated:** `AlertsClient.jsx`, `AppShell.jsx`, `DashboardClient.jsx`, `DistrictAnalytics.jsx`, `DistrictCoverage.jsx`, `EducationClient.jsx`, `GroundwaterDashboard.jsx`, `GroundwaterRelease.jsx`, `LabRecordsClient.jsx`, `MonitoringClient.jsx`, `ReleaseLayout.jsx`, `ReportsClient.jsx`, `RiskMapInner.jsx`, `SituationBriefClient.jsx`, `WaterQualityResults.jsx`, `WqmisClient.jsx`
- **Config updated:** `vercel.json`

## 4. Note on `backup-local-wip-20261209`

The local `fix/wq4-historical-classification` working tree contained 42 uncommitted/untracked files (`KWRIS_INTEGRATION_REPORT.md`, `src/app/kwris/`, `src/app/india/`, `src/components/ds/`, etc.) created prior to PRs #2–#5. Those files were preserved on `backup-local-wip-20261209` (`b41f261`) rather than blindly merged over the newer redesigned `main` architecture.

## 5. Manual GitHub Actions Still Required

Because `gh` CLI is not authenticated in this environment (`gh auth status` failed), the following GitHub repository settings could not be changed automatically:
1. **Set GitHub Default Branch to `main`:** In GitHub Web UI -> `Settings` -> `Branches` -> switch default branch from `master` to `main`.
2. **Reconcile Open PRs (#4 and #5):** Close PR #4 (`codex/ecogene-ui-redesign` -> `master`) and PR #5 (`codex/ecogene-merge-review` -> `master`) as superseded by `main`, or retarget them if desired.
