# Bootcamp and district dashboard verification

Branch `fix/isolated-staging-district-dashboard` based on the existing recovery tree. The Git branch is local. No Supabase branch, new subscription, commit, push or deployment. The existing live Bootcamp main database was used for read-only checks only. The user requested one existing project. A separate hosted free project was rejected at the two-project limit. No paid branch was started.

## Decision

**Not ready for unrestricted production release.** The public preview is usable for review. Its isolated files cover published data only. No isolated Supabase database exists here. A local replay cannot establish RLS, staff access, session revocation, moderation, recovery or upload privacy.

## Dashboard

Previously the selector read only planned and achieved fields and rendered a sentence. The existing WQMIS comparisons are retained under Compare all districts. The server now joins snapshots by canonical district identity and sends small district summaries. Links preserve scope, including the report form. A new selection remounts the panel, cancels the prior on-demand public lookup and discards its result. A failed lookup offers retry while leaving dated evidence visible. The selected name or official ID works on reload. A zero or missing target has no calculated percentage.

- [Ballari](http://127.0.0.1:3189/analytics?district=190) · WQ1 1,594 / 3,776 = 42.2%, gap 2,182. WQ2 134 of 369 storage structures tested. WQ5 270 of 272 villages. WQ3 two listed labs. The example has two complete readings and eight unavailable parameters. Source assessment for the displayed E. coli value is unknown. No household safety verdict.
- [Mysuru](http://127.0.0.1:3189/analytics?district=Mysuru) · 4,712 / 9,900, 12 eligible samples.
- [Dakshina Kannada](http://127.0.0.1:3189/analytics?district=Dakshina%20Kannada) · 23 historic chemistry observations across three stations. No eligible lab samples in this period.
- [Bagalkote](http://127.0.0.1:3189/analytics?district=Bagalkote) · aggregate testing and facilities available. No matching individual results or groundwater archive rows. This does not establish that no testing occurred.
- [Before](ux-evidence/analytics-before.png) · [After](ux-evidence/analytics-after.png) · [Kannada mobile](ux-evidence/analytics-kn.png)

## Evidence and limits

WQ1, WQ2 and WQ5 from data/official/wqmis-karnataka-2026-12-08.json, WQ3 from wqmis-karnataka-2026-27.json captured 9 December 2026, names from wqmis-karnataka-lab-facilities.json. These are dated reports with links to the government source. No fees, services or acceptance terms verified. No inference about household safety from testing activity.

31 December 2026 public capture. The deployed sample API returned 2,044 unique JJM lab records in 21 pages and 19,193 readings. The FY 2026–27 selection through capture contains 2,035 samples in 11 districts. Nine earlier tests excluded from this period. One dated example per represented district, selected by latest reported testing date then ID. A flagged or permissible status is the stored status. No independent comparison. Each example was cross-checked against the public response. No ranking of district water quality. NWDP archive counts include historical observations outside this financial year. Station identity and reported dates are retained. No live sensor claims.

Local ignored files .data/imports/public-replay.json and .data/imports/groundwater.sqlite hold public records only. Sample replay is available in development with the explicit file and no configured admin connection, independently of demo mode. The production-mode build without credentials returned 503 for both APIs. No retry against a production target on failure. The archive is local to this worktree, static and outside Git. A fresh checkout needs its own verified data source. The deployed API lacked unavailable parameter metadata. Read-only Bootcamp queries recovered missing parameter names by public sample ID. All 8,156 lacked numbers, including 2,044 arsenic entries. No values imputed. CSV reconstruction produced 27,349 parameter rows including 2,594 numeric zeroes. The 13 conflicting samples retained warnings in both languages on individual evidence links and a conflict field in the export. This does not certify every third-party source or downstream visualization.

## Bootcamp boundaries

26 ledger entries vs 31 local SQL files. [Object comparison](MIGRATION_RECONCILIATION.md) remains applicable. Confirmed absence of staff_measurements and citizen_lab_reviews. RLS enabled on locations, water_quality_samples, water_quality_parameters, community_reports, lab_records, gov_additional_samples, gov_water_records and sensor_readings. No anonymous table SELECT on the five latter operational tables. Two private buckets detected. Catalog checks are insufficient to certify private object access. No writes, policy changes, migration replay, private documents or real reports.

Keep private laboratory review disabled. Test the existing view definition, anonymous denial, permitted staff reads, expired and revoked access, report idempotency, attachment denial, moderation and receipt recovery on a separately isolated database before enabling these paths. No shared database schema qualifies as full isolation for Auth and Storage. No Docker runtime was available for a full local Supabase stack. Do not apply five scripts based on file counts.

## Files in this increment

- src/app/analytics/page.js, src/components/DistrictAnalytics.jsx, src/components/DistrictOverview.jsx, src/lib/districtEvidence.js, data/official/district-evidence-2026-12-31.json
- src/app/reports/page.js, src/components/ReportsClient.jsx
- src/app/api/water-quality/samples/route.js, src/lib/localSampleCache.js
- src/lib/ecogene-ai/education.js, src/lib/ecogene-ai/question.js, tests/recoveryJourneys.test.js. Short bilingual explanations for seven more topics and switching back to simple English. Bounded educational assistance only.
- tests/districtDashboard.test.js, tests/districtPreview.test.js, scripts/district-browser.js
- docs/STAGING_AND_DISTRICT_REPORT.md, docs/FINAL_RELEASE_REPORT.md and the three linked screenshots.

Previous recovery edits remain in the worktree. No new application dependencies.

## Reproduction queries

Read-only district counts and example selection against Bootcamp. Only the laboratory cohort is used.

```sql
with samples as (
select lower(l.district) as district, w.sample_id,w.sample_source,w.sample_tested_date::date as tested,w.sample_collection_date::date as collected, l.block,l.village, count(*) filter(where p.measured_value is null or nullif(trim(p.unit),'') is null) as missing
from water_quality_samples w join locations l on l.id=w.location_id join water_quality_parameters p on p.sample_id=w.id
where w.source='JJM_WQMIS' and w.sample_source in ('ftk','laboratory') and lower(l.state)='karnataka' and w.sample_id<>'' and w.sample_tested_date between '2026-04-01' and '2026-12-31'
group by 1,2,3,4,5,6,7 having count(*) filter(where p.measured_value is not null and nullif(trim(p.unit),'') is not null)>0)
select district,sample_source as method,count(*) as samples,count(distinct (lower(block),lower(village))) filter(where block<>'' and village<>'') as villages,min(tested) as earliest,max(tested) as latest,count(*) filter(where collected>tested) as conflicts,sum(missing) as incomplete from samples group by 1,2 order by 1,2;

with latest as (select distinct on (lower(l.district)) lower(l.district) district,w.id,w.sample_id,w.sample_tested_date tested,w.sample_collection_date collected,l.block,l.village
from water_quality_samples w join locations l on l.id=w.location_id
where w.source='JJM_WQMIS' and w.sample_source='laboratory' and lower(l.state)='karnataka' and w.sample_id<>'' and w.sample_tested_date between '2026-04-01' and '2026-12-31'
and exists (select 1 from water_quality_parameters p where p.sample_id=w.id and measured_value is not null and nullif(trim(unit),'') is not null)
order by lower(l.district),w.sample_tested_date desc,w.id)
select district,s.sample_id,tested,collected,block,village, count(*) filter(where p.measured_value is null or nullif(trim(p.unit),'') is null) missing, count(*) filter(where p.measured_value is not null and nullif(trim(p.unit),'') is not null) measured,
(jsonb_agg(jsonb_build_array(parameter_name,measured_value,unit,result_status) order by case when result_status in ('exceeds_limit','within_permissible') then 0 else 1 end,parameter_name) filter(where p.measured_value is not null and nullif(trim(p.unit),'') is not null and nullif(trim(parameter_name),'') is not null))->0 as reading
from latest s join water_quality_parameters p on s.id=p.sample_id group by 1,2,3,4,5,6 order by 1;
```

## Verification results

- PASS · npm run lint and npm run build. With 3189 running and ECOGENE_VERIFY_PUBLIC_REPLAY=1, npm test passed 130/130 with zero skipped. Without the opt-in, the local archive integration test skips.
- PASS · Run node scripts/district-browser.js with the directory containing an installed playwright-core as its first argument, using local Chrome and a production build on 127.0.0.1:3193. Verified 31 selections, 124 scoped action URLs, Ballari's four destinations, alias reload, expandable chart and 31 table rows, laboratory expansion, delayed failure on rapid switching, retry, and both languages. Also ran scripts/recovery-browser.js with a public Beeranal capture. Keyboard search, place persistence, scoped CSV, shared sample, Kannada text zoom, brief, anonymous session and household guidance passed.
- PASS within scope · Chrome scan on 22 paths in English and Kannada at 320, 360, 375, 390, 430, 768, 1024, 1366 and 1920 px. No document overflow or uncaught browser exceptions. 21 HTTP 200s and the expected disabled /water-quality/review 404. This scan checks layout and route access, not every action. At 360px the actual dev server opened Ballari's two-reading example with eight unavailable values and the Dakshina Kannada chemistry archive. Replayed positive and empty public responses for the four linked districts.
- PARTIAL · E5, E8, E13 and E16–20, E22 and E24 retain limitations in the previous implementation report. Extra date, translation, responsive and laboratory checks do not prove all surfaces, native Kannada quality, contact verification, production latency or authenticated transitions.
- BLOCKED · E10 and E14. No staff migration or private report write authorized on live main. Full role and storage tests need isolation. No deployment performed.
