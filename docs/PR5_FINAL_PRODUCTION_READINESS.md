# PR #5 production readiness

Status: blocked pending authorized hosted security remediation and staff verification. No production data, schema, policies or migration ledger was modified.

## Database and security

The hosted ledger lacks the repository's district snapshot, detail snapshot and Karnataka scope entries. Snapshot tables exist, while the scope function, restrictive policies and staff view are absent. A direct anonymous request previously returned five Delhi rows from the published government view. The [reconciliation report](SUPABASE_MIGRATION_RECONCILIATION.md) records the ordering and object checks needed before changing the hosted database.

The [policy candidate](../supabase/karnataka_public_scope_repair.sql) and [staff-view candidate](../supabase/staff_measurements_repair.sql) were tested together on an isolated database. The policy test excluded five Delhi fixtures and ambiguous geography from anonymous and authenticated public reads. The service role retained access. Neither candidate has been applied to production. They overlap the original scope migration and require a reviewed migration-ledger and deployment strategy.

The [policy rollback](../supabase/karnataka_public_scope_rollback.sql) was verified locally and removes the new restrictions. It can restore public exposure to out-of-scope records. The staff-view rollback is documented in its candidate and must be reviewed for dependencies. Production execution or rollback requires explicit approval and post-change anonymous, authenticated, service-role and application verification.

## Staff and application

Local demo-mode sign-in, staff readings, logout, tampered-session rejection, anonymous denial and cross-origin denial passed again. Demo sessions and records are simulated. Hosted authentication, staff dashboard and private staff feed remain unverified.

The redesign retains the current WQ4 district table. Previous live read-only API and route checks used the actual hosted dataset. [Test results](FINAL_TEST_REPORT.md) distinguish those checks from local fixtures.

The current branch passed lint, 64 automated tests, the production build, and 18 route checks in local demo mode. The existing master preview passed 29 read-only API checks against hosted data. The integration branch had previously passed the same live checks. These results do not establish hosted staff access.

## Coverage and release

[District and block coverage](WQ6_L1_L2_COVERAGE_REPORT.md) shows 31 historical WQ6/L1 district aggregates with missing test dates and 1,991 distinct L2-linked samples in Yadgir. Source totals for WQ6/L1, statewide individual L2 coverage, and unresolved block discrepancies remain unverified. Aggregates are not sample measurements.

Review the candidate migrations and rollback in staging, reconcile the ledger, obtain an authorized staff test identity, verify hosted RLS and APIs, and obtain explicit approval before production changes, deployment or merge. PR #4 and PR #5 remain open.

## Next.js feedback

The feedback draft was corrected to describe scripted HTTP requests. The documentation describes `nextUrl` as an extended URL but does not establish the expected host normalization for this setup. The revised draft asks for clarification and has not been submitted.
