# Staff measurement view

The combined staff API queries `public.staff_measurements`. The hosted view is missing, while its government, additional-sample and sensor tables and required columns exist with RLS enabled. The repository's Karnataka scope migration defines the view, and that migration is absent from the hosted ledger.

The [candidate repair](../supabase/staff_measurements_repair.sql) creates an invoker-security view and grants select only to the service role. Its explicit `CREATE VIEW` fails when a view already exists, avoiding accidental replacement. Rollback is documented in the file and requires checking dependencies first. It was exercised against a local PostgreSQL-compatible bootstrap, including anonymous denial and service-role reads. It has not been applied to the hosted project. Full authenticated staff workflows remain unverified.
