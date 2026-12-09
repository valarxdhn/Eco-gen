# Citizen experience inventory

Audited from master at 639d38d. The release homepage showed statewide WQMIS snapshots and a district directory. AppShell linked seven research pages. Analytics, laboratories, historical groundwater and chemistry, district and sample pages, data sources, WQMIS imports, raw records and CSV export already exist. The existing mobile navigation and language context support English, Kannada and Hindi, although release views are predominantly English.

The public samples API selects scoped published WQMIS measurements from samples, locations and parameters. Chemical classifications and limits are stored per parameter. CGWB groundwater level and chemistry observations have station coordinates. The public OSM endpoint supplies stored infrastructure. Leaflet already clusters points. KWRIS, verified rainfall observations, a PIN gazetteer and an AI model provider were not found. WQMIS counts of testing activity cannot establish household water quality.

The reports route already validates submissions and image signatures, rate-limits requests, uses a private photo bucket, and restricts moderation to authorized administrators. Public summaries omit private fields. Submission timestamps and UUIDs exist. The bootstrap status constraint supports submitted, under_review and resolved. Alerts have a separate public approval gate. The session routes and middleware protect staff actions.

## Local implementation and verification

The citizen home supports district name search, then taluk and village selection wherever WQMIS samples contain those fields. Geolocation is opt-in and computes distances to available CGWB stations within 25 km in the browser. The local report displays up to five recent WQMIS samples, their stored BIS comparisons, dated groundwater observations and source gaps. The map reuses the Leaflet component and its clustering. The assistant uses deterministic answers over the selected records. The research entry retains the former overview, advanced map, analytics and exports.

Report submission accepts a private photograph, caps request bytes, decodes and re-encodes the image without EXIF, awaits the shared rate limiter, and returns the tracking ID. The reviewed SQL adds verified and rejected to the status constraint. A disposable PostgreSQL rehearsal accepted all five states, rejected an invalid state and confirmed RLS remained enabled. Production application of this proposal is pending separate review.

The local production build generated 79 pages. Lint and all 68 automated tests passed. The public API verifier passed 29 checks with loopback fixtures. Submission receipts, invalid input and image rejection, and unauthorized moderation were exercised against the compiled routes. Chrome checks passed at 320, 390, 768 and 1440 pixels for search, taluk and village selection, language switching, layer switching, station selection, fluoride explanation, geolocation, report form validation, and PDF generation. Checks used synthetic observations exclusively in the test backend. Live KWRIS and rainfall, native-device GPS, real photo storage, and external tile delivery were not verified. PIN mapping is unavailable. Historic station coverage depends on records returned by the existing capped API. The report uses the browser's Print / Save PDF feature.

### New files

- src/app/research/page.js and src/app/research/map/page.js
- src/components/CitizenHome.jsx and src/lib/citizenWater.js
- tests/citizenWater.test.js
- supabase/review/community_report_statuses.sql
- docs/CITIZEN_EXPERIENCE.md

### Modified files

- package.json and package-lock.json
- src/app/page.js, src/app/globals.css and src/app/api/reports/route.js
- src/components/AdminClient.jsx, AppShell.jsx, ReportsClient.jsx, RiskMapInner.jsx and RiskMapWrapper.jsx
- src/context/LanguageContext.jsx
- src/lib/dataService.js, i18n.js, schemas.js and supabaseDataLayer.js
