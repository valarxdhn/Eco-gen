# Redesign merge readiness

Review date 9 December 2026. **Not ready for merge.** PR #4 remains draft and open. No production database changes were made.

## Git and review checkout

- Base `master` was `bc0a919`. The redesign tip was `994ea24`. Master has two commits beyond their common ancestor and the redesign has three.
- The PR changes 23 files, including public page and staff-component styling, navigation, district and measurement displays, one image, and the redesign branch's deployment setting.
- GitHub reports a conflict in the district page. The isolated `codex/ecogene-merge-review` worktree has a staged resolution retaining the redesigned header and current master's WQ4 district table. The merge is not committed, pushed, or merged into master.
- The existing main checkout's modified completion report remains untouched.

## Hosted database and migration ledger

The hosted ledger contains the eleven timestamped migrations from `20261208125530` through `20261208131834`. Repository migrations `20261208145347_wqmis_district_snapshots`, `20261208151326_wqmis_detail_snapshots`, and `20261209120000_karnataka_public_water_scope` are absent from that ledger. Both snapshot tables already exist, so ledger absence does not prove their contents or definitions match the repository. Older repository migrations use short versions and names while hosted entries include longer timestamps and different names. Their equivalence needs object-by-object verification before ledger repair or deployment.

The hosted `staff_measurements` view is absent and the three source tables exist with RLS enabled and the columns needed by the proposed view. The separate [candidate repair](../supabase/staff_measurements_repair.sql) creates only that view with invoker security, grants the service role access, and documents rollback. A local blank-database bootstrap followed by dropping and recreating the view with this candidate passed anonymous-denial and service-role-read checks. It was not applied to hosted Supabase. The later Karnataka scope migration also creates the view, so a deployment must reconcile this overlap and migration ordering rather than replay both unchanged.

The hosted Karnataka restrictive policies from `20261209120000` are absent. A direct anonymous request to `published_gov_water_records` returned five Delhi rows and 47 Karnataka rows. Application API scope tests passed, but the public database model itself does not enforce the intended Karnataka boundary. This is a release blocker. The candidate view repair does not address that broader policy gap.

## Data coverage

- WQ6/L1 has 31 stored Karnataka aggregate rows across 31 districts. All lack testing dates. The official route timed out in the preceding read-only check, and earlier source comparisons showed discrepancies for seven of 16 parameter totals.
- L2 district aggregates in the checked-in 9 December workbook cover 31 districts and report 216,150 samples tested. They are aggregate counts.
- Hosted L2-linked individual records total 1,991 distinct sample IDs, all in Yadgir across six blocks and 252 distinct block/panchayat/village combinations. None of these rows lacks a testing date or location. Their 26,789 linked parameter rows include 18,977 numeric measurements.
- A previous saved-page replay found 1,992 Yadgir records including one sample already stored under another source identity. Two block tested-list counts did not reconcile, so only their contaminated lists were retained. Statewide individual L2 coverage and fresh WQ6/L1 source totals remain unverified.

## Verification

The isolated checkout passed `npm ci` under Node 22, lint, 64 tests, and the production build. Using the configured hosted project for read-only application calls, 29 API checks passed, 18 page routes returned successfully, three unsupported state overrides returned 400, and the Kolar district page rendered the retained WQ4 section. A browser check of the redesigned Yadgir water-quality page displayed 1,992 matching samples with source dates. The API check reported 35 WQMIS measurements, 120 groundwater level observations, 97 groundwater chemistry samples, and 2,044 published sample results. These counts reflect the checked project and scope at the time of testing.

Signed-out authorization checks passed. Signed-in staff authentication and staff feeds were not verified with an authorized staff session. The missing hosted view prevents verification of the combined staff feed. Browser testing did not cover every layout and interaction in this pass. The prior fixture-based responsive checks are documented in the stabilization report.

## Required before approval

1. Reconcile hosted schema objects and ledger with the repository, including restrictive Karnataka policies and the staff view. Review a deployment and rollback plan separately.
2. Verify signed-in staff authentication and staff workflows in an authorized staging environment or with an authorized staff session.
3. Update the PR branch from master using the reviewed resolution and run CI. Review the full final diff and repeat browser checks before requesting merge approval.
4. Keep WQ6/L1 source discrepancies and incomplete individual L2 coverage visible until independently reconciled.
