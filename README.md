# EcoGene Watch

EcoGene Watch is a software-only water-quality information platform. It brings together government water-quality records, laboratory results, community reports, and mapped water infrastructure. Physical sensors and ESP32 devices are not required for current operation.

## What it includes

- Dashboard, monitoring, analytics, reports, alerts, laboratory records, community reports, administration, and map views.
- [JJM WQMIS](https://www.ejalshakti.gov.in/WQMIS/Main/report) report handling for WQ1 through WQ6. The collector reports when a report needs an official CSV/Excel export and manual import.
- CSV, XLSX, and WQMIS HTML-Excel parsing, column mapping, validation, duplicate handling, and import summaries.
- A [data.gov.in](https://www.data.gov.in/) resource API integration. Configure an API key and a real resource ID; the application does not invent a default dataset.
- OpenStreetMap Overpass infrastructure retrieval. Infrastructure locations are not evidence that a water sample was tested.
- Supabase Auth, PostgreSQL persistence, row-level security, audit records, and private document buckets.

## Architecture

The Next.js App Router serves the dashboard and API routes. Route handlers call JavaScript services for WQMIS collection, government API retrieval, normalization, imports, mapping, and database access. Supabase stores raw source records separately from normalized water-quality records so imports remain traceable.

The app defaults to live mode. A missing source or database connection produces an unavailable or empty state. Demo fixtures are available for tests and explicit local previews. Production always resolves to live mode. District report counts, individual tests, and field screening retain separate source labels and units.

## Local setup

Use Node.js 22 or newer.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Set these values in `.env.local` before expecting live database features to work:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Existing Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser-safe Supabase key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for privileged route operations; never use a `NEXT_PUBLIC_` prefix |
| `NEXT_PUBLIC_APP_DATA_MODE` | Keep set to `live` |
| `DATA_GOV_IN_API_KEY` | API key from the Open Government Data Platform India |
| `DATA_GOV_IN_DEFAULT_RESOURCE_ID` | A real resource ID copied from the dataset’s API details |
| `CRON_SECRET` | Secret for scheduled WQMIS sync requests |
| `OVERPASS_API_URL` | Optional Overpass endpoint; defaults to the public interpreter |

Open [http://localhost:3000](http://localhost:3000). Without Supabase credentials, the interface still starts but database-backed routes report that the database is not configured. Do not copy real secrets into `README.md` or commit `.env.local`.

The Supabase project already has an applied migration history. Review the live schema and migration history before applying any local SQL file; do not run `supabase/init.sql` or replay historical migrations against the existing project.

## Government data

### JJM WQMIS

The official WQMIS portal exposes six public report formats. Automated extraction depends on each report’s current response and session behavior. When a collector returns `fallback_required`, export the relevant official report and use the WQMIS import flow. A successful HTTP response alone does not mean records were extracted or saved.

The WQMIS dashboard includes the Karnataka district snapshot captured on 8 December 2026. To refresh district aggregates, select Karnataka and the intended financial year in the portal. Download the district tables for WQ1 water-supply scheme sources, WQ2 remedial action for storage structures, and WQ5 FTK testing. The workbook tables omit the selected year, so use the year shown in the portal when recording the capture.

```sh
node scripts/sync-wqmis-districts.js --captured-on 2026-12-08 --financial-year 2026-2027 --wq1 WQ1.xls --wq2 WQ2.xls --wq5 WQ5.xls
```

The script checks coverage and additive totals and saves each verified report before processing the next. Use the same output path to resume a capture and `--output` to store a different capture. To copy a saved capture to Supabase, apply the `wqmis_district_snapshots` migration and rerun with `node --env-file=.env.local`, the same capture arguments, and `--import`. Source workbook flags can be omitted on a resumed import. The import upserts by report, district, and capture date, then reads back each district to check its metrics and source hash.

### data.gov.in

The integration requires a valid API key and a dataset resource ID. Dataset fields differ, so confirm the resource’s API details and map its fields before syncing. No default resource ID or successful live import is claimed until those values are configured and persistence is verified.

### Spreadsheet imports

Administrators can import government CSV or Excel exports through the preview, mapping, validation, and import flow. Invalid rows are reported instead of being counted as successful imports. The importer preserves source rows for traceability.

## Authentication and administration

Application roles are stored in `public.profiles` (`viewer`, `staff`, `moderator`, or `admin`). Create the user through Supabase Auth, then provision the role through a trusted administrative workflow. Do not use user-editable metadata to grant staff access. Keep the service-role key server-side.

Both Storage buckets, `lab-documents` and `community-report-images`, are private. Review their access policies and upload restrictions before enabling production uploads.

## Development checks

```powershell
npm run lint
npm test
npm run build
```

GitHub Actions runs the same lint, unit-test, and production-build commands on pushes and pull requests.

Run `node scripts/verify-public-api.js http://localhost:3001` against a running live-mode fixture or authorized staging app. The smoke check verifies Karnataka scope, date validation, private endpoints, and response formats. It accepts empty datasets and sends no application writes.

## Deployment

Deploy the Next.js project to Vercel or another Node.js host. Set the server-side Supabase service-role key, browser-safe Supabase URL/key, `NEXT_PUBLIC_APP_DATA_MODE=live`, and any government API/cron values in the host’s environment settings. Apply only reviewed migrations after comparing them to the live migration history. Configure scheduled syncs with `CRON_SECRET`, then verify health, authentication, RLS, storage, source retrieval, and persistence in the target environment.

Repository configuration keeps Vercel auto-deployments disabled for `master` and `fix/audit-and-real-data-flow`. Supabase automatic migrations and seeding are disabled in `supabase/config.toml`. Production release and migration approval happen separately from GitHub CI.

## Local live verification

See the [stabilization report](docs/FINAL_REPOSITORY_STABILIZATION_REPORT.md) and [tracked-file inventory](docs/TRACKED_FILE_AUDIT.md) for current verification. Earlier decisions and service observations remain in the [consolidation report](docs/CONSOLIDATION_REPORT.md) and [remediation report](docs/REMEDIATION_STATUS.md). The [WQMIS extraction report](docs/WQMIS_DATA_EXTRACTION_REPORT.md) records source coverage and the [historical archive](docs/history/) contains previous implementation and source audits.

For an empty Supabase staging project, use `psql -f supabase/bootstrap.psql` with a privileged staging connection. This transaction creates the baseline, initializes threshold configuration, and applies the ordered incremental migrations. It stops if public tables already exist. Existing projects require ledger reconciliation and incremental migrations.

The instance on port 3001 uses the existing Supabase project. Its public routes use the publishable key with RLS. Staff mutations require a trusted server-only service role and a staff session. Obtain both keys from the project's Supabase API Keys settings. Obtain the optional data.gov.in key from your OGD account and the resource ID from the individual dataset's API page.

After editing the ignored .env.local file, stop the server, run npm run build and run npm run start -- --hostname localhost --port 3001. For development, restart npm run dev after edits. The dashboard lists the last service check. WQMIS connectivity describes portal access. Ingestion checks for persisted rows and the latest logged sync failure.

For authentic government data, sign in as an administrator in Admin, select the CSV / Excel importer, enter the issuing agency and upload the official export. Supply each data worksheet with station_name, sample_date (YYYY-MM-DD) and at least one measurement, such as TDS (mg/l) or turbidity (NTU). Inspect the inserted, duplicate and rejected row counts. WQMIS exports use the separate report-specific preview and mapping controls.

The five historical Delhi groundwater observations in data/official/dpcc-bawana-2020-07-01.csv are transcribed from the [DPCC Water Laboratory report, page 36](https://www.dpcc.delhigovt.nic.in/uploads/common/1c5e967ee6fa16da0252cbbe9d36f9a2.pdf#page=36). Each row preserves the source URL and date. NIL turbidity remains unquantified.

## EcoGene AI

The citizen homepage includes a water-information chat with selectable providers and dated public records. See the [setup and source coverage](docs/ECOGENE_AI.md) and [Mithya integration audit](docs/ECOGENE_AI_INTEGRATION_AUDIT.md).
