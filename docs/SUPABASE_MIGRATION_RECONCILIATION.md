# Supabase migration reconciliation

On 9 December 2026 the hosted ledger contained the eleven timestamped migrations from `20261208125530` through `20261208131834`. Repository versions `20261208145347`, `20261208151326`, and `20261209120000` were absent from the ledger. Both snapshot tables already exist, demonstrating that ledger entries alone cannot establish schema state. Older hosted entries use longer timestamps and differing names from several short-version repository files. These require definition-by-definition comparison before any ledger correction.

The hosted staff view and Karnataka restrictive policies are absent. Anonymous REST access to the government read model returned five Delhi rows and 47 Karnataka rows. Application filters passed, but the hosted public model lacks the intended boundary.

The [view-only candidate](../supabase/staff_measurements_repair.sql) was tested locally. A production correction requires independent review of the hosted schema, grants, policy definitions, dependencies, migration ordering and backup. The scope migration also creates the same view. Do not apply both unchanged or mark a version applied merely because a table exists. Review rollback effects and validate scoped anonymous access, service-role access, and application responses in staging before seeking production approval. No hosted changes were made.
