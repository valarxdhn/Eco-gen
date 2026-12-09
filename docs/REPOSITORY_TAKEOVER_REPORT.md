# Repository status

Reviewed 9 December 2026 through the connected GitHub integration. The default branch is `master` at `bc0a919`. PR #4 is open and draft at `994ea24`, with 23 changed files and a conflict against master. The two existing fix branches are ancestors of master. The integration branch combines both histories without changing master. Vercel Git deployment is disabled for the integration branch in its branch configuration.

The repository uses Next.js App Router, server APIs, Supabase RLS-backed public views, official data captures, data collectors, and the Node test runner. The prior [file inventory](TRACKED_FILE_AUDIT.md) and [stabilization report](FINAL_REPOSITORY_STABILIZATION_REPORT.md) document the tracked structure and earlier repairs. The deployed application version was not independently established.

The main checkout had an existing modified completion report, which was preserved. No database migrations were applied and no production data was modified in this review.

The integration branch subsequently fixed same-origin requests to the local IPv4 address being rejected by the API proxy. Explicit `ECOGENE_APP_ORIGIN` continues to take precedence. A local demo authentication smoke check and database scope regression were added.

The follow-up adds separately reviewable policy repair and rollback candidates, a district-wise coverage matrix, and a [production-readiness report](PR5_FINAL_PRODUCTION_READINESS.md). These candidates have not been applied to the hosted project.
