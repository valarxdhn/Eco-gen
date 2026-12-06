# EcoGene Watch Implementation Report

Date: 2026-12-06

## 1. Features Repaired

- Added support for `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, while retaining legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` support.
- Added explicit Supabase configuration status reporting.
- Disabled all local demo persistence and demo authentication in production.
- Kept demo persistence and demo admin authentication available only for local development with `ECOGENE_ALLOW_DEMO_MODE=true` or unit-test execution.
- Removed fake-data fallback from unconfigured production execution.
- Fixed `/api/wqmis/records` so an unavailable sync-history table no longer prevents normalized WQMIS records from loading.
- Protected `/api/wqmis/history` with staff authentication.
- Added safer WQMIS failed-import retry behavior: only successfully normalized failures are marked retried.
- Added clear missing-table/missing-column handling to government, laboratory, report, and OSM API responses.
- Verified live WQMIS WQ1-WQ6 behavior.
- Verified live bounded Overpass retrieval.
- Disabled Next.js Cache Components and Partial Prefetching because they conflict with dynamic API routes in this application.
- Added a consolidated idempotent database reconciliation migration for owner review and manual execution.

## 2. Files Modified

- `src/lib/supabase.js`
- `src/lib/demoStore.js`
- `src/lib/auth.js`
- `src/app/api/auth/session/route.js`
- `src/app/api/health/route.js`
- `src/app/api/wqmis/records/route.js`
- `src/app/api/wqmis/history/route.js`
- `src/app/api/wqmis/retry/route.js`
- `src/app/api/wqmis/sync/route.js`
- `src/lib/wqmisService.js`
- `src/app/api/lab-records/route.js`
- `src/app/api/reports/route.js`
- `src/app/api/gov-data/route.js`
- `src/app/api/readings/route.js`
- `src/app/api/alerts/route.js`
- `src/app/api/osm/infrastructure/route.js`
- `.env.example`
- `package.json`
- `next.config.mjs`
- `supabase/migrations/20261206_ecogene_live_reconciliation.sql`
- `ECOGENE_WATCH_IMPLEMENTATION_REPORT.md`

No existing `.env.local` file was overwritten.

## 3. Database Changes Required

The live database was checked read-only. It exposes only:

- `gov_water_records`
- `wqmis_normalized_records`

Both returned zero rows. The live `wqmis_normalized_records` table was confirmed with the missing WQMIS columns. The live `gov_water_records` table is missing the application extension columns:

- `source_portal`
- `format_type`
- `block`
- `gram_panchayat`
- `village`
- `lgd_code`
- `sample_id`
- `source_type`
- `is_contaminated`
- `raw_parameters`
- `sync_batch_id`

The other application tables were not exposed in the live schema.

Apply after review:

`supabase/migrations/20261206_ecogene_live_reconciliation.sql`

The migration is idempotent and:

- Does not drop tables.
- Does not truncate or overwrite records.
- Does not fabricate records.
- Reconciles `gov_water_records` extension columns.
- Creates required WQMIS, locations, sample, IoT, OSM, reporting, lab, device, alert, settings, audit, and profile tables.
- Adds indexes and constraints.
- Adds profile provisioning for `auth.users`.
- Adds staff and public RLS policies.
- Creates private Supabase Storage buckets for lab documents and community report images.
- Reloads the PostgREST schema cache.

This migration was **not executed**.

## 4. Database Changes Already Applied

The following live database changes were provided as already applied and were not repeated:

- Public read-only RLS policy on `gov_water_records`.
- Public read-only WQMIS policy on `wqmis_normalized_records`.
- Public write privileges revoked on both tables.
- Public execution of `rls_auto_enable()` revoked.

The live table and column checks used read-only REST queries. No live database inserts, updates, deletes, migrations, or RLS changes were performed by this implementation.

## 5. API Fixes

### Verified

- `GET /api/health`: 200, Supabase connected, publishable key and service-role configuration detected.
- `GET /api/gov-data?limit=25`: 200, empty result set.
- `GET /api/wqmis/records?limit=25`: 200 after history fallback fix, empty result set.
- `GET /api/auth/session`: 200, unauthenticated viewer response.
- Protected `GET /api/wqmis/history`: 401 without staff session.
- Key pages `/`, `/wqmis`, `/map`, and `/admin`: production build returned 200.

### Missing-table behavior

Before migration:

- Community reports, labs, and OSM infrastructure return clear missing-schema errors.
- WQMIS sync history is optional for `/api/wqmis/records` and no longer blocks normalized records.

### Authorization

- WQMIS sync history is now staff-protected.
- WQMIS retry remains staff-protected.
- Existing privileged routes continue to use `getStaffSession()`.
- Production demo authentication is disabled.

## 6. Security Improvements

- The publishable key is the browser-safe key.
- The service-role key remains server-only and is not included in `.env.example` values.
- Production cannot use the signed demo admin cookie or JSON demo persistence.
- Supabase staff authorization uses profile roles rather than user metadata.
- The reconciliation migration adds profile provisioning and staff RLS helpers.
- Private Storage buckets are included in the migration.
- Public write access is not granted to government or normalized WQMIS records.

Remaining manual security work:

- Apply the migration.
- Create at least one Supabase Auth user and set that user's profile role to `admin` or `moderator`.
- Confirm Storage bucket policies and signed document access.
- Add production security headers and CSP.
- Rotate credentials if the service-role key has ever been committed or exposed.

## 7. Data-Source Verification

### JJM WQMIS

Verified through direct live collector execution:

- WQ1: live portal district discovery worked; report extraction required browser/Excel fallback.
- WQ2: live portal district discovery worked; report extraction required browser/Excel fallback.
- WQ3: live portal district discovery worked; report extraction required browser/Excel fallback.
- WQ4: live portal district discovery worked; report extraction required browser/Excel fallback.
- WQ5: live extraction succeeded with 2 public rows.
- WQ6: live report request timed out.

Therefore:

- WQ5 has verified live extraction.
- WQ1-WQ4 have verified portal access but not automated row extraction.
- WQ6 requires retry or bulk import.
- Automated WQMIS retrieval must not be reported as complete for WQ1-WQ4 or WQ6.

The bulk Excel/CSV import remains the reliable fallback for report types that cannot be extracted.

### OpenStreetMap

Verified directly with a bounded Bengaluru bbox:

- Raw Overpass results: 3
- Normalized valid infrastructure records: 3
- Live endpoint: `https://overpass-api.de/api/interpreter`
- Cache: not used on first request

Overpass is operational for the tested query. It remains geographic infrastructure data, not proof of water quality.

### data.gov.in

The integration code remains implemented, but no API key or resource ID is configured locally.

It is **not verified live**.

Required:

- `DATA_GOV_IN_API_KEY`
- `DATA_GOV_IN_DEFAULT_RESOURCE_ID` or request `resource_id`

No successful live government data import was claimed.

## 8. Tests Performed

- Unit tests: 24/24 passing.
- ESLint: passing.
- Production build: passing.
- Live Supabase read-only table checks: passed.
- Live Supabase public API health: passed.
- Live government API with empty table: passed.
- Live WQMIS normalized API with empty table: passed.
- Live WQMIS history protection: 401 as expected.
- Live page smoke tests: `/`, `/wqmis`, `/map`, `/admin` returned 200.
- Live WQMIS collector WQ1-WQ6: tested.
- Live Overpass bounded query: passed.
- Live data.gov.in: not tested because credentials/resource ID are unavailable.
- Database migration: not executed.

## 9. Remaining Limitations

- The live Supabase database still lacks the application tables beyond the two confirmed public tables.
- Live WQ1-WQ4 and WQ6 collection requires manual import or further portal automation.
- No real records exist in the two live government tables.
- No live IoT, lab, report, alert, or OSM tables exist until the migration is applied.
- data.gov.in is unverified.
- Staff profile provisioning requires manual or migration-executed auth trigger verification.
- Storage upload/download behavior requires storage migration application and browser/API tests.
- Browser automation was unavailable in this implementation session.
- RLS policy behavior for authenticated staff and public users was not executed against the live database.
- No migration was executed against production.

## 10. Exact Manual Steps Required

1. Review `supabase/migrations/20261206_ecogene_live_reconciliation.sql`.
2. Apply it from the Supabase SQL Editor or an authorized migration workflow.
3. Re-run `supabase/migrations/20261206_verify_schema.sql`.
4. Confirm the WQMIS normalized and government record public-read policies remain unchanged.
5. Create/authenticate a Supabase Auth user.
6. Set the corresponding `public.profiles.role` to `admin` or `moderator`.
7. Verify Storage buckets and policies:
   - `lab-documents`
   - `community-report-images`
8. Configure `DATA_GOV_IN_API_KEY` and a valid default resource ID if data.gov.in imports are required.
9. Download/export WQMIS WQ1-WQ4 or WQ6 data and use the staff bulk CSV/Excel importer.
10. Import genuine WQ5 live or exported data only after validating the source, date, parameter units, and village identifiers.
11. Do not classify a village as safe unless verified records, testing date, sample type, and parameter coverage justify that conclusion.
