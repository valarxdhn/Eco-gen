# PR #5 merge readiness

Status: **blocked pending production authorization and hosted verification**. The integration branch preserves the redesigned interface, master's WQ4 district section, and the existing data and API modules. PR #4 remains open.

The hosted migration ledger and schema differ. The scope migration and staff view are absent from the ledger and the hosted staff view is missing. The view-only repair is locally tested and reversible but must be reconciled with the full scope migration before any authorized application. The hosted anonymous government view returned five Delhi records. The existing scope migration excludes equivalent local fixtures while retaining service-role access. No hosted migration or data was changed.

The local demo sign-in and staff-read flow passed after correcting same-origin IPv4 handling. Demo-mode authorization and simulated records do not establish that hosted staff sign-in works. An authorized staging or hosted staff session is still needed.

WQ6/L1 has 31 stored district aggregates with no testing dates and its current source totals remain unreconciled. L2 has 1,991 distinct linked sample IDs in Yadgir across six blocks. Individual samples from the other 30 districts remain unverified. Aggregate reports and sample records remain separate.

Node 22 tests and production build passed. See [test results](FINAL_TEST_REPORT.md), [migration reconciliation](SUPABASE_MIGRATION_RECONCILIATION.md), and [coverage](WQ6_L1_L2_COVERAGE_REPORT.md). No merge or deployment is authorized by this report.
