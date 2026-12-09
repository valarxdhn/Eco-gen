# EcoGene Watch consolidation report

## Branch audit and recovery

The checkout started on `fix/audit-and-real-data-flow` at `277e90f`, with no staged or modified tracked files. The Supabase CLI cache under `supabase/.temp/` was untracked. The initial clone tracked only one branch, which explained why a normal fetch did not display the WQ4 branch.

| Reference verified before consolidation | Tip or status | Result |
| --- | --- | --- |
| Local `fix/audit-and-real-data-flow` | `277e90f` | Retained unchanged |
| Remote `origin/fix/audit-and-real-data-flow` | `277e90f` | Used as the consolidated parent |
| Remote `origin/fix/wq4-historical-classification` | `e38fb6d` | Already an ancestor through merge `b8089b7` |
| Local `fix/wq4-historical-classification` | Missing initially | Recreated as a tracking branch at `e38fb6d` |
| Local `master` and remote `origin/master` | Missing initially | Created from the consolidated ancestry |

The WQ4 tip had zero commits outside the release history. The release had five commits outside the WQ4 tip, covering government data workflows, district source captures, WQ1 and L2 recovery, and the Karnataka-first dashboard. The end-to-end branch diff changed 115 files with zero file deletions. Consolidation required no conflict resolution or repeated merge.

Four local recovery refs were saved under `refs/archive/ecogene/pre-consolidation/`. They hold the original release tip `277e90f`, WQ4 tip `e38fb6d`, the pre-rebase audit commit `7980ce1`, and the earlier release commit `ab7bf36`. The latter two were found in reflogs and retained for recovery. The pre-rebase workflow was compared to the integrated history and the earlier release commit differed from the final release by the deployment safeguards.

## Repairs and cleanup

| Finding | Repair |
| --- | --- |
| The public smoke script expected old health, laboratory, and groundwater response shapes and treated an anonymous 401 as a failure. | Updated its checks for the current contracts, Karnataka geography, protected routes, invalid filters, and CSV export. Empty official datasets are valid responses. |
| Permissive date parsing accepted impossible calendar dates. Inclusive query bounds at midnight excluded records later on a date-only end date. | Public date filters now validate the calendar. Date-only end bounds cover the entire UTC day. Explicit timestamp bounds retain timestamp precision. |
| The situation brief depended on several unrelated requests and showed private dataset access as zero counts. The staff sign-in page initially rendered a demo banner before the session resolved. | The brief uses official government observations for its public summary and labels the count it uses. Staff incident and lab summaries load separately for signed-in staff. The lab page avoids private queries for signed-out visitors. Demo guidance appears after the server confirms demo mode. |
| Government and WQMIS CSV importers split files into physical lines. Multiline fields were corrupted and overlapping column names silently replaced values. | Both importers share a bounded CSV parser, preserve multiline values and measured zero, and report malformed or ambiguous input. |
| The scheduled WQMIS handler treated malformed JSON as defaults and could start with the previous financial year. | The handler checks authorization and input, uses the active financial year, checks database availability before contacting the portal, and handles failed lookup requests explicitly. Historical year options remain available in Admin. |
| The fresh-project bootstrap ended before the WQMIS snapshot tables and the Karnataka read policies. | The ordered bootstrap now includes those scripts. Groundwater tables and incident approval constraints already exist in the baseline. Existing migration files and production migration history are preserved. |
| Missing public database configuration surfaced as a generic query failure, and health probing could wait on an unresponsive backend. | Missing credentials now produce the existing unavailable response, and the health request has a bounded database probe. Uncaught page errors have a retry screen. |

Removed files are `public/file.svg`, `public/globe.svg`, `public/next.svg`, `public/vercel.svg`, and `public/window.svg`. Each was an unreferenced Create Next App starter graphic. The tracked manifest, favicon, and service worker remain. The unused direct `pg` dependency was removed after checking application imports, scripts, tests, and configuration. The project uses Supabase clients for application queries and `psql` for optional SQL checks. ESLint 10 was kept because the older ESLint release was marked unsupported by npm. Next.js’s current ESLint plugin peer-range warnings remain, with lint enforced. Source files and routes stayed in their existing folders. The ignore rule for Supabase link metadata preserves the cache on disk.

## Database and data integrity

- The checked-in WQMIS snapshots retain all 31 Karnataka districts and the original report identities. Historical data, classification rules, source files, recovery scripts, and migrations are retained.
- The WQ4 regression tests distinguish confirmed bacterial results, negated results, and inconclusive reports. The app keeps screening results, government measurements, and laboratory observations separate. Demo records are explicit local fixtures. The tracked app contains no active AI prediction pipeline.
- WQMIS village, gram panchayat, block, and district fields retain their original reported labels and identifiers. Karnataka block data does not establish a statewide taluk crosswalk.
- The database bootstrap was executed against an empty local PostgreSQL fixture with Auth and Storage schema stubs. It created the snapshot and staff read models, retained RLS on all public tables, excluded out-of-state rows from anonymous reads, denied private raw reads, and allowed the service role to read both historical and current observations.
- Read-only hosted Supabase checks found 93 rows across the 9 December WQ1, WQ2, and WQ5 district snapshots and 84 normalized Karnataka WQMIS source rows. The anonymous base-sample read returned permission code `42501`. The `staff_measurements` release view is still absent from the hosted schema, so the combined staff feed depends on a separately approved migration.
- A separate local SQL test wrote two government observations at the same station and timestamp, verified their individual values, replayed the batch with zero inserts, and rejected a conflicting revision. Unit tests cover WQMIS measurement and aggregate separation, database read-back, and missing dates and measurements.
- A scan of 406 historical text blobs from the preserved refs found no matches for the checked credential formats. Secret values were excluded from the scan output. Upload signature and archive size validation, staff authorization, write-origin checks, and role policies remain in place.

## Reproduction and external dependencies

Local verification used Node.js 22 and a clean lockfile install. The test suite passed 62 tests. The production build generated 77 pages, including the 31 district routes. The runtime smoke checks passed for 29 API responses and 18 page routes plus the missing-district response. Browser checks covered keyboard navigation, phone and tablet layouts, district search, original geography labels, measured zero, charts, map layers, and signed-out brief and lab access.

Run `npm ci`, `npm run lint`, `npm test`, and `npm run build` with Node.js 22. The project is JavaScript and has no separate type-check script. Start the local build and run `node scripts/verify-public-api.js http://localhost:3001` against a fixture or authorized staging environment. Use `supabase/bootstrap.psql` only on an empty disposable, provisioned database.

Authenticated hosted workflows require a provisioned staff identity. Fresh government acquisition depends on portal access and, for data.gov.in, a configured agency API key and resource ID. Previous extraction gaps include WQ6/L1 availability, statewide L2 individual samples, and unreconciled WQ1 block roll-ups. Hosted Supabase migration history still requires reconciliation before production rollout. Production changes remain separate from branch verification.
