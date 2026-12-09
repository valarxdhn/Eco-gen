# Bengaluru South and Karnataka security review

## District alias

The Karnataka district administration states that Ramanagara district was renamed Bengaluru South on 23 May 2025. [Official district history](https://bengalurusouth.nic.in/en/about-district/). Existing WQMIS records retain their original labels. Public filters treat Ramanagara, Ramanagar, Bengaluru South and Bangalore South as the same district, and database queries search all four labels while continuing to require Karnataka.

The original scope migration remains unchanged. A new incremental migration updates its existing scope function for fresh and already-migrated installations. It refuses to run if the scope function is absent. The separate, unapplied security-repair candidate includes the same aliases for a project where the scope objects are absent.

## Hosted security review

Read-only inspection found that the hosted migration ledger lacks the Karnataka scope migration, the scope function and staff view are absent, and none of the 13 restrictive policy names exists. An anonymous direct request previously returned five Delhi records through the published government view. Application filters do not replace database enforcement.

The candidate `supabase/karnataka_public_scope_repair.sql` creates a Karnataka allowlist function and restrictive policies without deleting rows, disabling RLS, or broadening public grants. It intentionally fails if an object already exists. The separate `supabase/staff_measurements_repair.sql` candidate creates a service-role-only invoker-security view. Neither has been applied to the hosted database.

The original `20261209120000_karnataka_public_water_scope.sql` migration overlaps both candidates. Do not replay the original and candidates together. Before any deployment, compare the hosted definitions, grants, ledger and dependencies, review a single ordered migration strategy in staging, and obtain explicit approval. The incremental alias migration expects an existing scope function and must follow whichever reviewed scope installation is chosen. `CREATE OR REPLACE FUNCTION` retains existing function privileges; inspect the deployed function and grants before replacing it.

The provided policy rollback removes the restrictive policies and can re-expose out-of-state rows. The staff-view candidate includes a separate view rollback, subject to a dependency check. Both require explicit approval and post-change verification. Re-run anonymous, authenticated, staff and service-role checks in a safe environment, and verify that five historical Delhi rows remain stored but inaccessible to anonymous readers.

No production changes, migration-ledger edits, data writes, or deployments were performed during this work.

## Verification

- Node 22 installation, lint and 65 automated tests passed. The production build generated 77 pages.
- On an isolated PostgreSQL-compatible bootstrap, the original scope migration followed by the alias upgrade passed the public-scope regression. Anonymous and authenticated roles saw the Karnataka fixtures for both new labels, the Delhi and ambiguous fixtures stayed excluded, and service-role access remained available.
- The separate policy and staff-view candidates passed the same role checks when the original scope migration was omitted. The policy rollback was exercised in the isolated fixture and restored the earlier broader access. The alias upgrade also refused to create an absent function.
- A local production preview using read-only hosted data returned HTTP 200 and equal totals for `Bengaluru South` and `Ramanagara` in the WQMIS, government-data and sample APIs. All three totals were zero for the tested scope. A Delhi state override returned 400. The 29-check public API smoke test passed.
