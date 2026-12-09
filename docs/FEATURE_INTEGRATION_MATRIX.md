# Feature Integration Matrix — `main`

**Branch:** `main` (`75071563ce2528ce75ede87caafb655befbba0a7`)  
**Date:** 2026-12-09  

| Feature Area | Source Branch(es) | Key Files / Routes | Status in `main` |
|---|---|---|---|
| **Karnataka-First Scope & District Aliases** | `origin/codex/bengaluru-south-scope` (`e0f8c11`), `origin/master` | `supabase/karnataka_public_scope_repair.sql`, `tests/sql/karnataka_public_scope.sql`, `/districts`, `/districts/[districtId]` | Integrated |
| **UI Redesign & App Shell** | `origin/codex/ecogene-ui-redesign` (`994ea24`), `origin/codex/ecogene-merge-review` (`2cd81f1`) | `src/app/globals.css`, `src/components/AppShell.jsx`, `ReleaseLayout.jsx`, `public/images/karnataka-river.webp` | Integrated |
| **Overview, Analytics & Situation Brief** | `origin/codex/ecogene-merge-review` (`2cd81f1`), `origin/master` | `/`, `/analytics`, `/brief`, `DashboardClient.jsx`, `DistrictAnalytics.jsx`, `SituationBriefClient.jsx` | Integrated |
| **WQMIS & Government Water Data (WQ1–WQ6, L2)** | `origin/master` (`bc0a919`, `3d41485`), `origin/fix/wq4-historical-classification` | `/wqmis`, `/water-quality`, `/sources`, `/api/wqmis/*`, `/api/gov-data/*`, `/api/water-quality/samples` | Integrated |
| **Laboratories & Lab Records** | `origin/codex/ecogene-merge-review`, `origin/master` | `/laboratories`, `/lab-records`, `/api/government-laboratories/*`, `/api/lab-records` | Integrated |
| **Groundwater & Geographic Map (OSM)** | `origin/codex/ecogene-merge-review`, `origin/master` | `/groundwater`, `/map`, `GroundwaterDashboard.jsx`, `RiskMapInner.jsx`, `/api/groundwater`, `/api/osm/*` | Integrated |
| **Alerts, Community Reports & Monitoring** | `origin/codex/ecogene-merge-review`, `origin/master` | `/alerts`, `/reports`, `/monitoring`, `/education`, `/devices`, `/api/alerts`, `/api/reports`, `/api/correlations` | Integrated |
| **Security, Proxy Origin Hardening & Staff Auth** | `origin/master` (`77f4ced`), `origin/codex/ecogene-merge-review` (`52cd28d`, `2cd81f1`) | `src/proxy.js`, `/admin`, `/api/auth/session`, `/api/audit-logs`, `/api/settings` | Integrated |
| **Deployment Branch Guard & CI** | `origin/codex/bengaluru-south-scope`, `origin/codex/ecogene-merge-review` | `vercel.json`, `.github/workflows/ci.yml` | Integrated |
| **Local WIP Experiments (KWRIS / India Route / `ds/` UI)** | Local `fix/wq4-historical-classification` uncommitted WIP | `src/app/kwris/`, `src/app/india/`, `src/components/ds/`, `KWRIS_INTEGRATION_REPORT.md` | Preserved on `backup-local-wip-20261209` (`b41f261`), not merged into `main` |
