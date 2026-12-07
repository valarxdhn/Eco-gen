# Jal Shakti groundwater data integration

**Verified 7 December 2026.** The first live import is a bounded Karnataka pilot of Central Ground Water Board (CGWB) observations from the National Water Data Portal (NWDP). It covers 120 level observations and 120 chemistry samples. The pages were selected by NWDP row order and are an availability check, so they should not be interpreted as a representative statewide sample.

## 1. Jal Shakti Data Management System

The supplied [Groundwater Level Trends page](https://jalshakti-data.gov.in/groundwatermap?module=Groundwater+Level+trends) served the public HTML shell with controls and help text for all eight modules. The [older JSDV link](https://jalshakti-data.gov.in/JSDV/groundwatermap) redirected to the login page. The public shell showed a CSV control alongside resource-estimation controls. No stable public measurement API, reusable download URL, per-module export permissions or machine-use terms were verified for the map; the integration makes no requests to its internal services. The observations below describe what the module itself advertises.

| Module | Visible information and coverage | Integration decision |
|---|---|---|
| Ground Water Level | The help panel attributes its data to CGWB, CPCB, APWRIMS and other agencies and advertises 87,183 stations, 1993–2021. Map controls select state or basin and monthly, seasonal or yearly windows. | Use the separately published NWDP CGWB station observations in metres. The map's station count and wider geography are outside the pilot. |
| Ground Water Level Trends | The public shell offers administrative state, district and block filters and hydrological boundaries. The panel describes tracking groundwater levels over time. An underlying station feed and full coverage for this module were not independently established. | Plot the imported NWDP observations with source dates and station filters. |
| Ground Water Level Fluctuation | The page describes rises and falls between two observation periods and shows administrative and hydrological selectors. Dates, joined well identities and a downloadable fluctuation series were not verified. | Dashboard comparisons are calculated from imported station observations by month and year. They do not reproduce the portal's derived fluctuation series. |
| Variation of Ground Water Quality with respect to time and space | The help text describes physical, chemical and biological constituents, periodic measurement and the application of distinct use standards. It does not verify a complete raw measurement feed, historical coverage or named station export. | Use the separate NWDP CGWB chemistry resource, without inferring safety. |
| Litholog | The portal credits CGWB and advertises 8,177 bore locations in 30 states, including 601 in Karnataka. Its panel describes bore/well type, observation and drilling years, drill/construction depths and rock grouping. | Bore logs require their own record grain and a verified export. No records imported. |
| Characteristics of Aquifer | Visible options include transmissivity, storage coefficient, specific capacity and electrical conductivity with interpolation and contour controls. Displayed contours do not establish availability of underlying bore measurements. | No aquifer characteristic rows imported. [NWDP aquifer spread dataset](https://nwdp.nwic.gov.in/dataset/aquifer-spread-area) is a separate candidate for area, material and thickness. |
| Ground Water Resource Estimation | The panel credits CGWB and state departments, describes assessment exercises dating back to 1980, and shows state/district/taluka filters and assessment-year choices including 2017, 2020, 2022, 2023 and 2024. The official publication describes recharge, extractable resources, extraction and stages at assessment-unit level. | Keep assessment quantities separate from station observations. Dashboard has an explicit unavailable state pending a verified assessment export. [Official 2025 resource compilation](https://www.jalshakti-dowr.gov.in/static/uploads/2025/11/711d8d476bbf498cd90f8038e7371227.pdf) |
| Ground Water Drought Index | The public help describes a same-period reference built from at least 10 years of monthly or seasonal groundwater records. State/district/block and basin filters are shown. A published downloadable index series and its actual coverage were not verified. | The incomplete pilot cannot support an official drought indicator. No index values imported. |

## 2. Machine-readable NWDP sources

The two imported packages are marked `other-open` / **Other (Open)**, with `isopen: true` and no license URL in CKAN package metadata. Use source attribution. The license label alone does not identify a specific named license or provide terms for republishing entire archives. The public CKAN DataStore returned **HTTP 200 JSON** without login or an API key. Both original CSV URLs returned **HTTP 206 text/csv** for a 2,048-byte range request, and the sampled headers and first rows were inspected.

| Resource | Catalog period | DataStore rows observed | Verified contents / use |
|---|---|---:|---|
| [CGWB Karnataka manual quarterly levels](https://nwdp.nwic.gov.in/dataset/gwl-manual-quarterly-central-ground-water-board-department/resource/3dacbc24-b45c-4ffe-8099-f69728ca711b) | 1991–2020 | 104,781 | Station label, agency, state/district and LGD codes, tehsil/block/village, basin fields, coordinates, RL_MSL field, acquisition date/time, quarterly level in metres. Imported the first 120 observations. |
| [CGWB Karnataka manual chemistry](https://nwdp.nwic.gov.in/dataset/ground-water-quality-manual-chemical-parameters-cgwb-f-gfg/resource/cc81aa13-9628-4f64-aab7-7b414282a9fa) | 1961–2025 | 13,007 | Station and geography fields, coordinates, acquisition date/time and chemical parameters. Imported the first 120 samples. |
| [CGWB Karnataka more recent quarterly levels](https://nwdp.nwic.gov.in/dataset/gwl-manual-quarterly-central-ground-water-board-department/resource/7b76b032-99a5-4725-8a5b-125346e7aebf) | 2021–2025 | 18,851 | Sampled one actual row with the same measured column in metres. As a separate resource, it is outside the imported pilot window. |
| [CGWB Karnataka physical groundwater quality](https://nwdp.nwic.gov.in/dataset/ground-water-quality-manual-physical-parameters-cgwb/resource/03b7503d-fe91-497a-8900-65e5011a6221) | 1961–2025 | 10,664 | Temperature and turbidity columns are present. Both were NULL in the one row inspected. Measured coverage and temperature header encoding need review before import. |
| [Karnataka manual levels](https://nwdp.nwic.gov.in/dataset/ground-water-level-manual-daily-karnataka/resource/00ee62df-76d2-4431-85dd-a5da3bfc36f0) | 1971–2020 | 404,758 | Parent page says daily, resource says monthly. The sample has a station code, district/block, coordinates, date and level. Verify actual cadence and units for this resource before onboarding. |
| [Karnataka six-hourly telemetry](https://nwdp.nwic.gov.in/dataset/kwris-ground-water-telemetry-six-hourly-karnataka/resource/fd55abe4-e4b6-4134-ba2c-c4101a4a561b) | 2018–2020 | 822,503 | Public sample includes station code, geography, coordinates, local-looking timestamp and level. The package had no license ID and `isopen: false`, so it was not imported. |
| [CGWB telemetry](https://nwdp.nwic.gov.in/dataset/ground-water-level-telemetry-hourly-central-ground-water-board-cgwb) and [Karnataka Ground Water Department telemetry](https://nwdp.nwic.gov.in/dataset/ground-water-level-telemetry-hourly-karnataka-ground-water-department) | Resource dependent | Not measured | Catalog describes telemetry station timestamps and groundwater depth. Resource titles and parent titles differ in reporting interval. Neither catalog was onboarded. |

Verified endpoints:

- [Level JSON preview](https://nwdp.nwic.gov.in/api/3/action/datastore_search?resource_id=3dacbc24-b45c-4ffe-8099-f69728ca711b&limit=2) and [level CSV download](https://nwdp.nwic.gov.in/dataset/956add67-cba9-41a5-9d5c-96d73db44aef/resource/3dacbc24-b45c-4ffe-8099-f69728ca711b/download/gwl_manual_quarterly_cgwb_ka_1991_2020.csv).
- [Chemistry JSON preview](https://nwdp.nwic.gov.in/api/3/action/datastore_search?resource_id=cc81aa13-9628-4f64-aab7-7b414282a9fa&limit=2) and [chemistry CSV download](https://nwdp.nwic.gov.in/dataset/7bb1e7c7-bcc1-48bb-8bcd-32c19473804a/resource/cc81aa13-9628-4f64-aab7-7b414282a9fa/download/gwq_chemical_parameter_manual_cgwb_ka_1961_2025.csv).
- [Level package metadata](https://nwdp.nwic.gov.in/api/3/action/package_show?id=gwl-manual-quarterly-central-ground-water-board-department) and [chemistry package metadata](https://nwdp.nwic.gov.in/api/3/action/package_show?id=ground-water-quality-manual-chemical-parameters-cgwb-f-gfg). The importer selects one validated page per invocation using `limit`, `offset` and `sort=_id asc`.

The chemistry resource exposes pH, electrical conductivity, TDS, carbonate, bicarbonate, total alkalinity, chloride, nitrate as nitrogen, sulphate, phosphate, silica, fluoride, total hardness, calcium, magnesium, sodium, potassium, iron, arsenic, uranium, manganese, copper, lead, zinc, nickel, cadmium and chromium. The original CSV establishes **µS/cm** for conductivity, whose JSON header is misencoded. Nitrate remains **mg N/L** and hardness/alkalinity use **mg/L as CaCO₃**. Seventeen parameter/unit groups have actual numeric values in the pilot. Blank and qualified values remain available in raw data and do not become numeric zeros in charts. Numeric zeros supplied by the source are retained.

## 3. Supabase import and verification

| Table | Verified pilot result |
|---|---|
| `groundwater_level_observations` | 120 linked level observations at 5 stations in 5 districts. All 120 stored values match their raw values in metres. Imported date range: 1996-01-05 through 2020-11-30. |
| `water_quality_samples` | 120 linked CGWB chemistry samples at 20 stations in 12 districts. All retain raw rows and an `unknown` classification. Imported date range: 2000-05-25 through 2022-05-30. The catalog text still says 1961–2025. |
| `water_quality_parameters` | 867 numeric readings across 17 parameter/unit combinations. SQL matched 104 normalized pH values to their source fields. |
| `locations` | 22 distinct station locations across both series, in 14 source-named districts. All 22 have source coordinates. A deterministic location key uses normalized station label, geography and source coordinates because these two resources do not supply a station code. No coordinate or station-code inference is used. |
| `sync_logs` | Four successful transaction records. First level and chemistry batches each inserted 120. Rerunning each inserted 0 and recorded 120 duplicates. All four report zero rejected rows. |
| `gov_water_records` | The five original DPCC rows are still present. The relational chemistry tables already hold the required measurement structure, so a second NWDP copy was unnecessary. The 34 existing JJM laboratory infrastructure rows were also verified present. |

The level table has a location foreign key and source/dataset identity. The chemistry samples reuse existing location and parameter relationships. Source acquisition times are stored without an assumed offset, and the original text is kept in JSON. Chemistry acquisition date goes into the sample collection field, with no invented lab test date. Each insert transaction includes its successful or partial sync history. A network or transaction error exits with a message and no committed batch. The import procedure is invoker security with execution limited to the server role. Supabase SQL verified RLS on the new table, no direct anonymous SELECT grant and no authenticated RPC execution privilege.

First write timings were 886 ms NWDP and 1,346 ms Supabase for levels, and 1,305 ms NWDP and 1,204 ms Supabase for chemistry. These are individual request timings, including network, measured from the runner.

## 4. Dashboard and operations

The government groundwater section reads stored observations from `GET /api/groundwater` as an independent dashboard request. It includes station-level level and chemistry trends, district selection, annual same-month level comparisons, district station counts, the last import time, source links and a separate resource assessment state. Yearly comparisons average the station means for that month, and changes in which stations contributed can affect comparisons. The view is bounded to 1,000 recent rows per series and indicates when chart coverage is incomplete. The page does not contact NWDP.

A local production build served the dashboard HTML with the groundwater section (HTTP 200). Its groundwater API returned HTTP 200 in 1,896 ms with 120 level observations, 120 chemistry samples and 867 parameter readings. The dashboard's browser controls and chart rendering remain unverified because the browser access host was unavailable. `npm test` passed all 42 tests, and lint and the Next.js production build exited successfully.

The applied migration is `supabase/migrations/20261209_nwdp_groundwater.sql`. To preview a page or deliberately persist a verified page using the existing server-side Supabase configuration:

```powershell
node scripts/import-nwdp-groundwater.mjs level 0 120
node scripts/import-nwdp-groundwater.mjs quality 0 120
node --env-file=.env.local scripts/import-nwdp-groundwater.mjs level 0 120 --write
node --env-file=.env.local scripts/import-nwdp-groundwater.mjs quality 0 120 --write
```

## 5. Limits and remaining work

- Two CGWB pilot resources are imported. More complete historical, recent and national coverage needs separately validated resource adapters, a batch schedule and a decision on archive reuse terms. NWDP offset reads can shift between upstream revisions. Exact reruns deduplicate, but upstream corrected readings currently create distinct observations when the reported value changes. A bulk integration needs revision reconciliation and verified canonical station IDs.
- Resource estimation, fluctuation exports, litholog, aquifer properties, drought index and telemetry are outside the verified imports. Do not infer any of these from the level or chemistry pilot.
- The pilot observed no rejected records, abandoned transactions or upstream HTTP failures in the four write runs. Automated tests exercised dates, units, nulls and zero, duplicate identity, page boundaries, a mismatched resource and an HTTP 503. The old map path required login and is not used in the importer.
