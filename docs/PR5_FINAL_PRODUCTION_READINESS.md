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

The hosted `profiles` table returned no rows during the latest read-only check. No authorized hosted staff account was available for a real sign-in, and the missing view returned `PGRST205` to both anonymous and service-role requests. No account was created. Both authenticated-user and staff-session access require verification in an authorized environment.

## Coverage and release

[District and block coverage](WQ6_L1_L2_COVERAGE_REPORT.md) shows 31 historical WQ6/L1 district aggregates with missing test dates and 1,991 distinct L2-linked samples in Yadgir. Source totals for WQ6/L1, statewide individual L2 coverage, and unresolved block discrepancies remain unverified. Aggregates are not sample measurements.

Review the candidate migrations and rollback in staging, reconcile the ledger, obtain an authorized staff test identity, verify hosted RLS and APIs, and obtain explicit approval before production changes, deployment or merge. PR #4 and PR #5 remain open.

## Next.js feedback

The feedback draft was corrected to describe scripted HTTP requests. The documentation describes `nextUrl` as an extended URL but does not establish the expected host normalization for this setup. The revised draft asks for clarification and has not been submitted.

## Latest source checks

The WQ6/L1 report request timed out. The L2 report page returned HTTP 200, but a reachable report page does not establish statewide individual-record coverage. Read-only hosted counts remain 31 WQ6 district rows with 31 distinct source IDs and missing testing dates, and 1,991 distinct L2-linked sample IDs in Yadgir. The [coverage report](WQ6_L1_L2_COVERAGE_REPORT.md) distinguishes these from other WQMIS sample records.

The latest Yadgir checkpoint replay exited with errors after two tested-list counts disagreed with the saved totals. No hosted import was requested. A current policy comparison found all 13 candidate policies absent and confirmed the hosted profiles table has zero rows. Anonymous access still returned five Delhi rows. Staff authentication, authenticated public-user requests and staff-view access therefore remain unresolved in the hosted environment.

## Public staff sign-in removed

At the project owner's request, the public navigation no longer offers staff sign-in and `/admin` redirects to the overview. Links that directed public users to administration were removed. Existing private API authorization and staff-related database objects remain protected for possible future use. Hosted staff authentication and the combined view have not been verified, but are not part of the current public workflow. The hosted public data scope gap remains a release blocker.
