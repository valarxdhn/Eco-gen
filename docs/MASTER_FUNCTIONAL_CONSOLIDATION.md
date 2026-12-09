# Master functional consolidation

Review date 9 December 2026. Starting master and origin/master were at `bc0a919`, and GitHub already used master as its default branch.

| Reference | Review outcome |
| --- | --- |
| `fix/wq4-historical-classification` | Its tip is already an ancestor of master. Historical classification remains in the application and tests. |
| `fix/audit-and-real-data-flow` | Its tip is already an ancestor of master. Its ingestion and Karnataka release work are retained. |
| PR #4, `codex/ecogene-ui-redesign` | Three unique redesign commits. Kept separate because visual redesign is outside this task. |
| PR #5, `codex/ecogene-merge-review` | Contains the redesign, master integration, documented hosted blockers, local authentication work and SQL repair candidates. The design and public staff-entry removal remain on the review branch. |

This change carries the local sign-in origin fix into master only for non-production loopback requests. An explicit `ECOGENE_APP_ORIGIN` retains precedence, and production origin behavior remains unchanged. It also carries the local demo authentication check, isolated Karnataka scope regression, and separately reviewable policy, rollback and staff-view candidates. The candidates are not automatic migrations. They overlap the existing Karnataka scope migration and require hosted ledger reconciliation before any authorized deployment.

The original checkout's modified `docs/FINAL_ECOGENE_WATCH_COMPLETION_REPORT.md` was preserved. Historical datasets, database migrations, authentication and API routes remain present. No hosted database changes are part of this work.

The hosted public government read model returned five Delhi records to an anonymous request. The Karnataka scope function and staff view are absent from the hosted project. The existing migration ledger differs from the repository. These remain production blockers requiring review and explicit approval. Hosted staff sign-in is unverified; the hosted profiles table returned no rows. WQ6/L1 source totals and statewide individual L2 coverage are incomplete. See the [extraction report](WQMIS_DATA_EXTRACTION_REPORT.md) and the integration branch's production-readiness report for prior evidence.

Node 22 `npm ci`, lint, 64 tests and the production build passed. The clean install reported existing ESLint peer-range warnings and zero known npm vulnerabilities. An isolated demo-mode test exercised sign-in, staff readings, session tampering, logout and cross-origin denial. Separate local PostgreSQL-compatible tests applied both candidate repairs, excluded five Delhi fixtures and ambiguous geography from anonymous and authenticated published reads, preserved service-role reads, and exercised policy rollback. Rollback restored the earlier broad public access.

The built master preview passed 29 API checks and 18 page-route checks against read-only hosted data. The checks reported 35 WQMIS records, 120 groundwater levels, 97 groundwater chemistry records and 2,044 published sample results. These checks do not verify hosted staff authentication or production writes.
