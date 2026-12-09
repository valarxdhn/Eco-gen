# Git Branch Audit — EcoGene Watch

**Repository:** `https://github.com/valarxdhn/Eco-gen.git`  
**Owner:** `valarxdhn`  
**Audit Date:** 2026-12-09  

## 1. Remote & Default Branch State (Pre-Consolidation)

- **GitHub `default_branch` (via GitHub API):** `master` (`visibility: public`)
- **Local `origin/HEAD`:** `origin/fix/audit-and-real-data-flow`

## 2. Branch Comparison Report

Baseline for comparison: `origin/fix/audit-and-real-data-flow` (`6dd2ab3a90e4b71e6596e9e1ccc8e323400b2ec`).

| Branch | Latest Commit | Ahead / Behind (vs `6dd2ab3`) | Unique Changes / Important Features | Status |
|---|---|---|---|---|
| `origin/master` | `77f4cedf1a5a5f1ec52671043ad518cd76036955` | Ahead 4 (`f41bb65`, `3d41485`, `bc0a919`, `77f4ced`) | WQ4 district report coverage (`bc0a919`), WQMIS import stabilization & audit (`3d41485`), local security checks, `src/proxy.js` host-header hardening & repair candidates (`77f4ced`). | Consolidated into `main` (ancestor of `e0f8c11`) |
| `origin/codex/bengaluru-south-scope` | `e0f8c1114819b4be92f5dfb9daa97da04aeac672` | Ahead 5 (built on `origin/master` `77f4ced` + `e0f8c11`) | Recognizes `Bengaluru South` and `Bangalore South` aliases in Karnataka scope, SQL repair script (`supabase/karnataka_public_scope_repair.sql`), and SQL tests (`tests/sql/karnataka_public_scope.sql`). | Consolidated into `main` (base of `main`) |
| `origin/codex/ecogene-ui-redesign` | `994ea2448ca74ff3061d2b1c5bf0437d6e7a8298` | Ahead 4 (`f41bb65`, `7637e0b`, `a05b5f0`, `994ea24`) | UI redesign (`src/app/globals.css`, `AppShell.jsx`, redesigned pages/components, `public/images/karnataka-river.webp`) and `vercel.json` deployment disable rule. | Consolidated into `main` via `origin/codex/ecogene-merge-review` |
| `origin/codex/ecogene-merge-review` | `2cd81f14fbd31b4513aa63caf65f3f925b70c060` | Ahead 12 | Merges `origin/codex/ecogene-ui-redesign` + `bc0a919` + readiness/verification commits (`0be06d0`..`2cd81f1`), L2 testing date range, staff sign-in fix & public staff sign-in removal, docs (`PR5_*.md`, `UI_REDESIGN_INTEGRATION_REPORT.md`, `WQ6_L1_L2_COVERAGE_REPORT.md`, etc.). Lacked `77f4ced` and `e0f8c11`. | Consolidated into `main` (merged into `main`) |
| `origin/fix/audit-and-real-data-flow` | `6dd2ab3a90e4b71e6596e9e1ccc8e323400b2ec` | Baseline (0 / 0) | Merged PR #2 (`master` -> `fix/audit-and-real-data-flow`) and PR #3 (`-> master`). | Fully superseded by `main` |
| `origin/fix/wq4-historical-classification` | `e38fb6d80ba5f0b7f80eaf2358e0a0cd943f2f50` | Ahead 0, Behind 7 | Merged via PR #1 (`Require confirmed bacterial results for historical WQ4 sample classification`). | Fully superseded by `main` |
| `master` (local) | `de7e59ed26b533dd663433e9076cab93d3c1873f` | Ahead 0, Behind 10 | Initial Create Next App commit only. | Preserved via `backup-master-initial` |
| `fix/audit-and-real-data-flow` (local) | `beaf9f7b5bde0f391e17892bfea537cd12b79481` | Ahead 0, Behind 8 | Pre-PR #2 local branch. | Superseded by `origin/fix/audit-and-real-data-flow` and `main` |
| `fix/wq4-historical-classification` (local) | `e38fb6d80ba5f0b7f80eaf2358e0a0cd943f2f50` | Ahead 0, Behind 7 | Contained 42 uncommitted/untracked local WIP files (`KWRIS_INTEGRATION_REPORT.md`, `src/app/kwris/`, `src/app/india/`, `src/components/ds/`, etc.) built prior to PR #2/#3/#4/#5. | Preserved safely on `backup-local-wip-20261209` (`b41f261`) |

## 3. Pull Requests Inspected

| PR | State | Source Branch | Target Branch | Notes |
|---|---|---|---|---|
| #1 | Closed / Merged | `fix/wq4-historical-classification` (`e38fb6d`) | `fix/audit-and-real-data-flow` | Historical WQ4 bacterial classification rules. |
| #2 | Closed / Merged | `master` (`99da768`) | `fix/audit-and-real-data-flow` | Synced `master` into `fix/audit-and-real-data-flow`. |
| #3 | Closed / Merged | `fix/audit-and-real-data-flow` (`6dd2ab3`) | `master` | Brought real data flow & audit fixes into `master`. |
| #4 | Open | `codex/ecogene-ui-redesign` (`994ea24`) | `master` | UI redesign; already included in `codex/ecogene-merge-review` and now in `main`. |
| #5 | Open | `codex/ecogene-merge-review` (`2cd81f1`) | `master` | Redesign integration & readiness; now merged into `main`. |

## 4. Recoverable Backup References Created

All branches were preserved without history rewriting or deletion:

- `backup-master-initial` -> `de7e59ed26b533dd663433e9076cab93d3c1873f`
- `backup-origin-master-20261209` -> `77f4cedf1a5a5f1ec52671043ad518cd76036955`
- `backup-origin-fix-audit-20261209` -> `6dd2ab3a90e4b71e6596e9e1ccc8e323400b2ec`
- `backup-origin-codex-merge-review-20261209` -> `2cd81f14fbd31b4513aa63caf65f3f925b70c060`
- `backup-origin-codex-bengaluru-south-20261209` -> `e0f8c1114819b4be92f5dfb9daa97da04aeac672`
- `backup-origin-codex-ui-redesign-20261209` -> `994ea2448ca74ff3061d2b1c5bf0437d6e7a8298`
- `backup-local-wip-20261209` -> `b41f261e3c2e035dd473f7cd3bd980568d9c046a`

## 5. Branches Safe to Archive or Remove Later

After verifying `main` and updating GitHub's default branch to `main`, the following branches can be reviewed for archival/cleanup (not deleted in this task):
- `origin/codex/bengaluru-south-scope` (fully in `main`)
- `origin/codex/ecogene-ui-redesign` (fully in `main`, PR #4 can be closed)
- `origin/codex/ecogene-merge-review` (fully in `main`, PR #5 can be closed)
- `origin/fix/audit-and-real-data-flow` (fully in `main`)
- `origin/fix/wq4-historical-classification` (fully in `main`)
- Keep `origin/master` as a recoverable reference until the team confirms `main` is the active default branch.
