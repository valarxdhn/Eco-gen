# EcoGene Watch

EcoGene Watch helps Karnataka residents, researchers and water-program staff find published water measurements, understand coverage, and report local concerns. It combines official source records with a searchable interface and preserves observation dates and source attribution. Station measurements and field screening cannot certify household drinking-water safety.

This document describes **master**, GitHub's default branch. The [live EcoGene site](https://ecogene-watch.vercel.app/) uses **main**. Master already includes the citizen homepage, research map and AI through the merge of main in PR #8. The separate presentation branch and local UI work are outside this revision.

## Architecture

```mermaid
flowchart LR
  Browser --> Pages["Next.js pages and client components"]
  Pages --> Snapshots["Tracked WQMIS coverage snapshots"]
  Pages --> Routes["Next.js route handlers"]
  Pages --> Map["Leaflet and OpenStreetMap tiles"]
  Routes --> Validation["Validation, role and Karnataka scope checks"]
  Validation --> DB["Supabase Postgres and published views"]
  Validation --> Auth["Supabase Auth and profiles"]
  Validation --> Files["Private report and lab Storage"]
  Official["WQMIS, NWDP, data.gov.in and Overpass"] --> Collectors["Collectors and operator scripts"]
  Collectors --> DB
  Devices["Authorized devices"] --> Routes
```

Next.js App Router uses server components for layouts and published pages. Client components handle filters, charts, map interactions and forms. `src/proxy.js` checks public scope and browser request origins. Next.js handlers use Zod and select public, session-bound or privileged server clients according to each route. Privileged credentials belong only on the server.

## Technology and repository layout

| Location | Purpose |
|---|---|
| [src/app](src/app) | Page routes, metadata, global CSS and [API handlers](src/app/api). |
| [src/components](src/components) | Navigation, report forms, station maps, chart components, dashboard sections and shared controls. Some staff components exist without an active staff page route. |
| [src/context](src/context), [src/lib](src/lib), [src/data](src/data) | Language state, queries/auth/validation/import helpers, and explicitly simulated demo fixtures. |
| [data/official](data/official), [public](public) | Dated government snapshots and archival CSV, app manifest, river image and service worker. The Delhi archive is outside Karnataka public scope. |
| [supabase](supabase) | SQL reference schema, baseline, bootstrap, migration history and repair SQL. |
| [scripts](scripts), [firmware](firmware) | NWDP and WQMIS import/sync, recovery and verification tools, and ESP32 reference firmware. |
| [tests](tests), [.github/workflows](.github/workflows) | Node tests, separate SQL assertions and GitHub Actions. |
| [docs](docs), [.agents](.agents) | Operational notes, historical audits and workspace guidance. |
| Root configuration | [package.json](package.json), [package-lock.json](package-lock.json), [next.config.mjs](next.config.mjs), [vercel.json](vercel.json), [jsconfig.json](jsconfig.json), ESLint and component configuration. |

The stack is Next.js **16.5.0**, React **19.3.1**, JavaScript/JSX, Tailwind CSS **4.3.3**, Radix UI, Lucide, Leaflet **1.9.x**, Recharts **3.x**, Zod **4.x**, Sharp **0.35.6** and SheetJS **0.20.3**. Supabase JS **2.x** and SSR **0.12.x** connect Postgres, Auth and Storage. The lockfile resolves npm dependencies. GitHub CI uses Node **22** and the linked Vercel project uses Node **26.x**.

## Features and routes

| Routes | What is available on master |
|---|---|
| `/`, `/districts`, `/districts/[districtId]` | Search for a local water report from the citizen homepage, or open district pages to review dated WQMIS summaries. District coverage totals and sample counts have different meanings. |
| `/water-quality`, `/analytics` | Filter individual samples by district and method, inspect their values and dates, and compare planned versus achieved tests. |
| `/groundwater`, `/map` | District-filtered level and chemistry stations, coordinate-based markers, clustering and selected-station measurements. Charts include station trends, annual comparisons and district station distribution. `/map` redirects to the citizen map. |
| `/research`, `/research/map` | District coverage overview and advanced Leaflet map with available government, groundwater, OSM, device and community layers. Coverage varies by source. |
| `/laboratories`, `/sources`, `/education` | Government laboratory directory, provenance and coverage notes, and scientific interpretation guidance. |
| `/reports`, `/brief` | Citizen submissions with general area, date, category, description and optional image. Eligible text submissions can be queued offline. View published summaries and export the situation brief. A receipt identifies an EcoGene submission. |
| `/alerts`, `/devices`, `/lab-records` | Alerts, sensor management and laboratory interfaces backed by role-checked routes. |
| `/admin`, `/monitoring`, `/wqmis` | Redirect to the homepage, water quality and sources respectively. |

**Coverage limits.** Master has historical groundwater monitoring, with no imported resource assessment for recharge or abstraction. The citizen homepage includes a small documented dam register and separate rainfall availability messaging. Reservoir storage/release and verified rainfall measurements are unavailable in that interface. No direct KWRIS integration was found in either inspected branch. Development-only SQLite imports do not populate hosted Supabase.

## Data sources and flow

```mermaid
flowchart LR
  Source["Official measurements and reports"] --> Check["Validate source, date, units and geography"]
  Check --> Normalize["Normalize and retain source identity"]
  Normalize --> Store["Relational observations and import history"]
  Store --> Publish["Published projections and scoped API queries"]
  Publish --> UI["Tables, charts and station map"]
  Snapshot["Reviewed district coverage snapshots"] --> UI
```

| Source | Integration, format and access |
|---|---|
| [JJM WQMIS](https://ejalshakti.gov.in/WQMIS) | `wqmisPublished.js` reads tracked report snapshots. `wqmisCollector.js`, `wqmisFileParser.js` and `wqmisNormalizer.js` collect or ingest government reports. Requests specify a financial year, report type and geography. Spreadsheet and CSV inputs are mapped to normalized samples with source IDs and import history. WQ2/WQ4/WQ5 sync is protected by an administrator session or the optional cron bearer credential. |
| [NWDP](https://nwdp.nwic.gov.in/) / CGWB | `nwdpGroundwater.js` consumes CKAN DataStore JSON with resource ID, offset and limit. It checks the returned resource and page, parses acquisition time and normalizes levels and chemistry. The [operator importer](scripts/import-nwdp-groundwater.mjs) stores records in Supabase. |
| [Data.gov.in](https://www.data.gov.in/) | Government observations and the JJM laboratory directory use server-side resource API requests. Inputs include resource ID, API key, JSON format and page controls. `govData.js` and `governmentLabDirectory.js` validate and classify results or upstream failures. Directory statistics represent a dated report. |
| [OSM](https://www.openstreetmap.org/copyright) / Overpass | Leaflet loads OSM tiles. The server uses bounded Overpass requests to discover infrastructure. Discovery and storage are separate operations. Published features retain OSM IDs, source and available coordinates. |

Public sample filtering uses recognized Karnataka districts and the active FY 2026–27 scope. Historical groundwater uses its own resource dates. A sample can have multiple measured parameters and a station can have many observations. Missing values stay unavailable. Invalid source rows can be rejected or recorded for review. Data release dates, snapshot capture dates and import times can differ. The repository provides scripts and sync routes but establishes no recurring hosted import schedule on master. A separate Windows scheduled local import writes the ignored SQLite snapshot when installed. See [local import operations](docs/LOCAL_SCHEDULED_WATER_IMPORTS.md).

## API reference

All paths are under `/api`. The [handlers](src/app/api) and `src/lib/schemas.js` define exact request validation. Routes typically return JSON errors with an `error` message and sometimes an `errorCode`. Expect 400 for invalid input, 401/403 for access failures, and 429 or 5xx when limits or dependencies fail.

| Endpoint and method | Contract |
|---|---|
| GET `health` | Health summary with `ok`, `supabaseStatus`, configuration booleans and app mode. |
| GET `water-quality/samples` | Optional district, from/to dates, laboratory or FTK source, page and limit. Returns sample rows and total. |
| GET `groundwater` | Optional district and `dataset=level` or `dataset=quality`. Omitting the dataset requests both. Returns applicable `levels`, `quality`, per-series totals and source links. Up to 1,000 observations per series. A failed individual series may be null. |
| GET `gov-data`, `readings`, `wqmis/records`, `wqmis/history`, `government-laboratories`, `osm/infrastructure` | Published government and device measurements, records/sync history, laboratory directory and infrastructure. Filters vary by handler. Staff scopes where available require a session. |
| GET/POST/PATCH `reports` | Public summaries or staff records. Submit title, description, general area, concern date, category and optional multipart image. Successful submission returns a report ID and status. Administrator moderation has a separate schema. |
| GET/POST/DELETE `auth/session` | Inspect session, sign in and sign out using Supabase Auth or explicitly enabled local demo auth. |
| GET/POST/PATCH `devices`, POST `ingest` | Device directory, registration and updates, and telemetry ingestion. Ingest accepts turbidity and TDS with device authentication via `x-device-key` or bearer header. Batched measurements require acquisition timestamps. |
| GET/PATCH `alerts`, `settings`; GET/POST/PATCH `lab-records`; GET `audit-logs`, `correlations` | Role-aware alert, threshold, private laboratory, audit and analysis operations. |
| POST `gov-data/import`, `gov-data/sync`, `government-laboratories/sync`, `osm/fetch`, `osm/import`, `wqmis/import`, `wqmis/sync`, `wqmis/retry` | Restricted operator routes for uploads, discovery, sync and recovery. WQMIS sync accepts WQ2/WQ4/WQ5, financial year, district and bounded village/sample limits. Use staging for write tests. |

## AI and image verification

[EcoGene AI setup](docs/ECOGENE_AI.md) and the [provider integration audit](docs/ECOGENE_AI_INTEGRATION_AUDIT.md) provide operational detail. The assistant is on the citizen homepage. `GET /api/ecogene-ai` exposes available allowlisted models. POST accepts bounded conversation messages and an optional district/model and returns a reply, evidence records and notes. The default is selected server-side from available providers. Adapters cover Gemini, Groq, Cloudflare Workers AI and OpenRouter subject to configuration. The server retrieves a limited set of published Karnataka observations and supplies grounding instructions and provenance. The model cannot issue SQL or invoke database tools. Gemini text uses bounded generation and upstream failures produce public error messages.

`POST /api/reports/photo-check` accepts a multipart photo, category and description. The server validates and re-encodes the photo and uses Gemini 3.5 Flash-Lite for advisory visual relevance. It returns status, reason and observations. Near-uniform images can return uncertain locally, and transient errors can be retried once. Relevance is separate from report submission and cannot establish chemical contamination. The app supports uploading a report image through the regular report route.

## Database and privacy

See [schema.sql](supabase/schema.sql), [bootstrap.psql](supabase/bootstrap.psql), [migrations](supabase/migrations) and [SQL assertions](tests/sql). Bootstrap requires a compatible isolated Supabase PostgreSQL environment with the expected extensions and Auth/Storage schemas. Automatic migration and seed execution are disabled in [config.toml](supabase/config.toml).

- `locations` stores source/location identifiers, geographic names and optional numeric coordinates. `water_quality_samples.location_id` links to locations and `water_quality_parameters.sample_id` links to samples. Parameters carry numeric measurements, units and available reference limits. `groundwater_level_observations` carries location, dataset, timestamp, numeric reading and unit.
- Raw and normalized WQMIS tables preserve lineage and structured observations. Sync logs and import failure records support review. Device records, sensor readings, government references and OSM features have distinct storage and access paths.
- Supabase Auth users map to `profiles` and application roles. RLS, grants and published projections constrain client reads. Report photos and laboratory uploads use private storage controls. Admin-only actions are checked server-side. The scope helper applies Karnataka state and recognized district aliases at the API boundary.
- Queries use published read models and bounded relational reads. Groundwater joins observations to location and parameter records. Sample routes paginate. Public responses omit protected operational fields. Use a general landmark and avoid personal information in a public report.
- Hosted connectivity can be verified through health and scoped API reads. The complete hosted migration ledger, every live grant/policy and storage rules cannot be established by these smoke checks.


## Windows installation

Install Git, Node.js 22 or the matching Vercel runtime and npm. Open PowerShell in the project folder.

```powershell
git clone https://github.com/valarxdhn/Eco-gen.git
Set-Location Eco-gen
git switch master
npm.cmd ci
Copy-Item .env.example .env.local
```

Fill in your development or staging settings using [.env.example](.env.example). Start the app with `npm.cmd run dev` and open [localhost:3000](http://localhost:3000). If busy, use `npm.cmd run dev -- --port 3001`.

| Variable names | Scope |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public project URL and publishable key. `NEXT_PUBLIC_SUPABASE_ANON_KEY` is a legacy alternative. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only. Required for full hosted health and the master groundwater route. |
| `NEXT_PUBLIC_APP_DATA_MODE`, `ECOGENE_ALLOW_DEMO_MODE`, `ECOGENE_ADMIN_SECRET` | Live is the default. For isolated development fixtures, set mode to demo and enable demo. The admin secret signs local demo sessions. |
| `DATA_GOV_IN_API_KEY`, `DATA_GOV_IN_DEFAULT_RESOURCE_ID`, `CRON_SECRET` | Optional server-side government source and authorized sync configuration. |
| `OVERPASS_API_URL`, `OVERPASS_API_URLS`, `ECOGENE_APP_ORIGIN`, `ECOGENE_TRUSTED_IP_HEADER` | Optional Overpass and request-origin settings. Configure the IP header only behind a trusted proxy. |
| `ALERT_WEBHOOK_URL`, `RESEND_API_KEY`, `ALERT_RECIPIENT_EMAIL` | Optional server-side alert delivery settings. |
| `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Optional server-only AI provider settings. Gemini supplies the photo check. A development-only dotenv path can be configured with `ECOGENE_AI_ENV_FILE`. |

Store private credentials in local ignored environment files or protected Vercel settings. A Preview can use the same Supabase instance as Production, so verify the target before running any writing workflow.

## Testing and quality assurance

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run start
```

From another PowerShell window, check a running instance.

```powershell
Invoke-RestMethod http://localhost:3000/api/health
Invoke-RestMethod 'http://localhost:3000/api/groundwater?district=Kodagu'
Invoke-RestMethod 'http://localhost:3000/api/water-quality/samples?limit=1'
```

[GitHub Actions](.github/workflows/ci.yml) runs npm ci, lint, the Node test runner and build. Tests cover validation, auth, demo isolation, anomalies, WQMIS, government import, groundwater, OSM and public scoping. The [SQL checks](tests/sql) run separately against a compatible staging database. Browser smoke tests should check navigation, mobile layout, district filtering, map datasets and marker details. Verify protected routes using appropriate staging roles and test report or import writes only on staging. With AI configured, exercise a sourced chat prompt and the photo relevance endpoint when credentials are configured.

## Branch and release workflow

The repository is [valarxdhn/Eco-gen](https://github.com/valarxdhn/Eco-gen). **master** is GitHub's default and documentation target. **main** is Vercel's production branch. **codex/ecogene-presentation** is a separate review branch. The linked Vercel project is `ecogene-watch`, with the Next.js preset and application at repository root. [vercel.json](vercel.json) disables Git-triggered master deployments.

1. Fetch both branches and compare their commits before starting. Branch from the intended base. Review a normal merge or focused cherry-pick to synchronize branches while retaining shared history.
2. Run checks, then open a scoped PR. For an exact clean checkout preview, link the existing project with `vercel link` and run `vercel deploy --environment preview`. Keep credentials scoped to the intended environment. Confirm the build revision and Ready status before testing.
3. With explicit production approval, merge a reviewed release to `main` and check the linked production deployment and live URL. Confirm health, samples, district scoping, map and configured AI.
4. To roll back a release, use the Vercel project deployment history to restore a known-good deployment. Coordinate any corresponding Git revert so a future main build stays aligned. Database changes have their own review and recovery workflow.
[valarxdhn/Vercel](https://ecogene-watch.vercel.app/)
## Troubleshooting and roadmap

| Symptom | What to check |
|---|---|
| Missing environment or auth errors | Check the URL and keys refer to the same intended Supabase project. Keep the service-role key on the server. |
| Tiles appear with few or no markers | Check the district, API counts, station IDs and stored coordinates. Coverage depends on what was imported, and the endpoint caps its observation window. |
| Samples appear missing | Check financial year, date, district and method. Review successful and failed import history. |
| Upload or sync rejected | Check file format, size, validation details, access role and source availability. Use staging fixtures. |
| Preview redirects to Vercel sign-in | Use an account allowed by deployment protection. |
| AI route is missing or reports no provider | Check the branch and environment. The routes require a configured provider in that environment. |

Future work includes bringing the branches into alignment, expanding reviewed hosted groundwater coverage, validating resource assessments and adding official rainfall or reservoir observations. Direct KWRIS access and recurring hosted imports require separate implementation and verification.
