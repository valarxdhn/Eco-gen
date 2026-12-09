# EcoGene Watch repository stabilization

Audit date: 9 December 2026.

## 1. Git consolidation and workspace protection

| Reference | Audited tip | Relationship to the starting `master` |
| --- | --- | --- |
| `master`, `origin/master` | `f41bb65` | Same commit, GitHub default branch |
| `fix/audit-and-real-data-flow` and its remote | `6dd2ab3` | Ancestor, one master commit ahead, identical file tree |
| `fix/wq4-historical-classification` and its remote | `e38fb6d` | Ancestor, eight master commits ahead |
| `codex/ecogene-ui-redesign` and its remote | `994ea24` | Three redesign commits preserved in [draft PR #4](https://github.com/valarxdhn/Eco-gen/pull/4) |

Both stabilization feature branches were already fully incorporated through PR #3 and its ancestry. This pass required no merges or conflict resolution. The feature branches and four pre-stabilization recovery refs under `refs/archive/ecogene/pre-final-stabilization/` retain the original commits.

The original checkout had no staged, unstaged, or untracked changes. The reported local manifest edit and KWRIS report were absent in this checkout. The ignored `.env.local`, existing installation, and existing build output were kept in place. Lockfile and build checks used a temporary export of the staged tree.

## 2. File audit and organization

The [tracked-file inventory](TRACKED_FILE_AUDIT.md) records each file's role, dependencies, usage, classification, action, and rationale. It covers framework entry points, import references, configured assets and commands, manually operated scripts, and SQL entry points. An uncertain usage classification means the file was retained.

- `src/app/` contains App Router pages and APIs. Shared UI, contexts, data adapters, and explicit demo fixtures remain in `src/components/`, `src/context/`, `src/lib/`, and `src/data/`.
- `data/official/` holds source captures and provenance. `scripts/`, `tests/`, and `supabase/` hold operational tools, regression checks, and database history. Device firmware and agent skills retain their existing locations.
- The current WQMIS extraction report moved under `docs/`. Seven historical audits and implementation reports moved under `docs/history/`. Their findings were retained and the active references were updated.
- Removed `src/lib/dataProvider.js`. It re-exported existing services from a private package, with no application, script, test, or configuration caller. The underlying service modules are retained.
- No dependency, dataset, migration, bootstrap file, app route, or public asset was removed. `.env.example` remains tracked. Local environment files, dependencies, build output, coverage, Vercel metadata, and Supabase temporary metadata remain ignored.

## 3. Repairs

| Original problem | Root cause and repair |
| --- | --- |
| A legitimate first CSV field such as `"#3 tap"` disappeared, and oversized inputs were rejected only after accumulating rows. | Comment detection ignored whether the first field was quoted. The parser preserves quoted values and enforces the row limit while parsing. |
| An incoming WQMIS batch could attach records to the first district seen when two districts used the same source and village identifier. | Location deduplication tracked keys without geography. It now checks state and district before relational writes and validates persisted geography with the same comparison. Raw source identifiers are retained. |
| WQMIS coordinate strings outside real latitude and longitude ranges were accepted. | The parser now checks latitude and longitude bounds before accepting the coordinate. |

Regression coverage exercises all three cases. Dependency installation retained the checked-in manifest and lockfile. npm reported no known vulnerabilities in its audit. Some lint plugins bundled with the current Next.js ESLint configuration still declare peer ranges ending at ESLint 9. ESLint 10 ran successfully under Node.js 22. The package set was retained.

The registry reported patch updates for Next.js and its ESLint config (16.5.0 to 16.5.1), Tailwind CSS and its Turbopack adapter (4.3.3 to 4.3.5), and Radix UI (1.8.2 to 1.8.4), plus a minor Lucide update (1.88.0 to 1.89.0). The audited install used the lockfile versions.

## 4. Database and authorization

A blank local PostgreSQL-compatible instance applied the curated bootstrap baseline, initialization seed, and all ordered incremental migrations. The verification checked RLS on application tables, Karnataka-only anonymous publication, private sample-table denial, and service-role visibility. The official-import test persisted two distinct observations at the same station and timestamp, read them back individually, inserted zero rows on replay, and rejected a conflicting revision.

Hosted Supabase checks were read-only:

| Query | Result |
| --- | --- |
| Public Karnataka FY 2026–27 district snapshots captured 9 December | HTTP 206, 93 rows |
| Server-side Karnataka normalized WQMIS records | HTTP 206, 84 rows |
| Anonymous base sample access | HTTP 401, PostgreSQL `42501` |
| Server-side combined staff measurement view | HTTP 404, PostgREST `PGRST205` |

The combined staff view remains unavailable in the hosted schema. A separately approved migration and reconciliation of the hosted migration ledger are prerequisites for that staff feed. Hosted staff sign-in and hosted writes were outside this verification. No migration or production write was performed.

## 5. Data and provenance

- The checked-in 8 December WQMIS snapshot covers 31 Karnataka districts in each of WQ1, WQ2, and WQ5. The source reports 123,955 schemes and 132,612 sources in WQ1, 16,480 storage structures and 3,722 tested structures in WQ2, and 26,168 tested villages and 2,526,635 field tests in WQ5. These categories remain separate.
- Historical WQ4 classifications, reported sample identities, measured zero, and missing values remain distinct. Official measurements, field screening, report aggregates, and explicit simulated data retain their original paths and labels. No WQMIS block was relabelled as an independently verified taluk.
- Mixed-state tests verify that non-Karnataka data, including the retained Delhi record, stays out of public totals and exports. No dataset was replaced or imported to the hosted database.
- Open source gaps include WQ6/L1 acquisition, statewide L2 individual samples, and unresolved WQ1 block roll-ups. Additional government retrieval depends on the source portal and, for data.gov.in, a configured agency credential and resource ID. See the [source extraction report](WQMIS_DATA_EXTRACTION_REPORT.md).

## 6. Verification

| Check | Result |
| --- | --- |
| Dependencies | Pass. `npm ci` under Node.js 22.23.5, 0 known npm audit findings, and `npm ls --depth=0` successful. |
| Lint | Pass. `npm run lint` exited 0. |
| Type checking | N/A. JavaScript project with no standalone type-check script. |
| Tests | Pass. 63 passed, 0 failed or skipped. |
| Production build | Pass. `npm run build` exited 0 and generated 77 static pages, including all 31 district pages. |
| API checks | Pass. 29 fixture checks for scope, formats, pagination, validation, availability, and signed-out authorization. |
| Browser runtime | Pass. 18 page responses and the district 404. Chromium checked eight public layouts at 390, 768, and 1440 pixels, mobile keyboard navigation, district search and details, measured zero, and application console errors. External map tiles were outside this smoke test. |
| Database checks | Pass locally. Hosted public reads and anonymous denial verified. Hosted staff view unavailable. |
| Data integrity | Pass for checked-in report counts, normalization/classification regressions, and local import replay. Source acquisition gaps above remain open. |
| Git synchronization | Starting local and remote branch tips matched. Final synchronization is checked after pushing the verified stabilization commit. |

Vercel Git deployment for `master` and Supabase automatic migration and seed settings are disabled in the existing configuration. GitHub CI runs validation.
