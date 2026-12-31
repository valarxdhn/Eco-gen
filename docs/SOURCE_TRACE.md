# EcoGene source trace

Static inventory of 156 source files. Follow pages through component imports and API handlers to the data access list. Lines include conditional and staff controls. Dynamic URLs, runtime authorization and actual rendering need separate tests. Entries default to NOT YET VERIFIED.

## App router

Route | File | Verbs | Local imports
--- | --- | --- | ---
/admin | src/app/admin/page.js | — | —
/ai | src/app/ai/page.js | — | @/components/EcoGeneChat, @/lib/karnatakaScope
/alerts | src/app/alerts/page.js | — | @/components/AlertsClient
/analytics | src/app/analytics/page.js | — | @/components/DistrictAnalytics, @/components/ReleaseLayout, @/lib/karnatakaScope, @/lib/wqmisPublished
/api/alerts/area | src/app/api/alerts/area/route.js | GET | @/lib/areaAlerts, @/lib/publicArea
/api/alerts | src/app/api/alerts/route.js | GET, PATCH | @/lib/auth, @/lib/dataService, @/lib/schemas, @/lib/supabase
/api/audit-logs | src/app/api/audit-logs/route.js | GET | @/lib/auth, @/lib/dataService
/api/auth/session | src/app/api/auth/session/route.js | DELETE, GET, POST | @/lib/auth, @/lib/supabase
/api/citizen-labs | src/app/api/citizen-labs/route.js | GET, PATCH, POST | @/lib/auth, @/lib/citizenLab, @/lib/rateLimit, @/lib/supabase, @/lib/upload
/api/correlations | src/app/api/correlations/route.js | GET | @/lib/auth, @/lib/correlation, @/lib/dataService
/api/devices | src/app/api/devices/route.js | GET, PATCH, POST | @/lib/auth, @/lib/dataService, @/lib/schemas, @/lib/supabase
/api/ecogene-ai | src/app/api/ecogene-ai/route.js | GET, POST | @/lib/areaAlerts, @/lib/ecogene-ai/citizenAnswer, @/lib/ecogene-ai/evidence, @/lib/karnatakaScope, @/lib/publicArea, @/lib/publicGroundwater, @/lib/supabase, @/lib/supabaseDataLayer
/api/gov-data/import | src/app/api/gov-data/import/route.js | POST | @/lib/auth, @/lib/dataService, @/lib/govData, @/lib/supabase
/api/gov-data | src/app/api/gov-data/route.js | GET | @/lib/dataService, @/lib/karnatakaScope, @/lib/performance, @/lib/supabase
/api/gov-data/sync | src/app/api/gov-data/sync/route.js | POST | @/lib/auth, @/lib/dataService, @/lib/govData, @/lib/schemas, @/lib/supabase
/api/government-laboratories | src/app/api/government-laboratories/route.js | GET | @/lib/governmentLabDirectory, @/lib/karnatakaScope, @/lib/supabase
/api/government-laboratories/sync | src/app/api/government-laboratories/sync/route.js | POST | @/lib/auth, @/lib/governmentLabDirectory, @/lib/supabase
/api/groundwater | src/app/api/groundwater/route.js | GET | @/lib/publicGroundwater
/api/health | src/app/api/health/route.js | GET | @/lib/healthProbe, @/lib/performance, @/lib/supabase
/api/ingest | src/app/api/ingest/route.js | POST | @/lib/dataService, @/lib/rateLimit, @/lib/schemas
/api/lab-records | src/app/api/lab-records/route.js | GET, PATCH, POST | @/lib/auth, @/lib/dataService, @/lib/schemas, @/lib/supabase, @/lib/upload
/api/osm/fetch | src/app/api/osm/fetch/route.js | POST | @/lib/auth, @/lib/overpassClient, @/lib/supabase
/api/osm/import | src/app/api/osm/import/route.js | POST | @/lib/auth, @/lib/osmService, @/lib/supabase
/api/osm/infrastructure | src/app/api/osm/infrastructure/route.js | GET | @/lib/karnatakaScope, @/lib/osmService, @/lib/supabase
/api/readings | src/app/api/readings/route.js | GET | @/lib/auth, @/lib/csv, @/lib/dataService, @/lib/karnatakaScope, @/lib/supabase
/api/reports/draft | src/app/api/reports/draft/route.js | POST | @/lib/rateLimit, @/lib/reportLetter, @/lib/supabase
/api/reports/photo-check | src/app/api/reports/photo-check/route.js | POST | @/lib/ecogene-ai/photoCheck, @/lib/upload
/api/reports | src/app/api/reports/route.js | GET, PATCH, POST | @/lib/auth, @/lib/dataService, @/lib/rateLimit, @/lib/reportBlocks, @/lib/reportLetter, @/lib/schemas, @/lib/supabase, @/lib/upload
/api/settings | src/app/api/settings/route.js | GET, PATCH | @/lib/auth, @/lib/dataService, @/lib/schemas, @/lib/supabase
/api/water-quality/samples | src/app/api/water-quality/samples/route.js | GET | @/lib/karnatakaScope, @/lib/localGroundwater, @/lib/localSampleCache, @/lib/sampleSnapshot, @/lib/supabase, @/lib/supabaseDataLayer
/api/wqmis/history | src/app/api/wqmis/history/route.js | GET | @/lib/auth, @/lib/wqmisService
/api/wqmis/import | src/app/api/wqmis/import/route.js | POST | @/lib/auth, @/lib/supabase, @/lib/wqmisFileParser, @/lib/wqmisNormalizer, @/lib/wqmisService
/api/wqmis/records | src/app/api/wqmis/records/route.js | GET | @/lib/karnatakaScope, @/lib/supabase, @/lib/wqmisService
/api/wqmis/retry | src/app/api/wqmis/retry/route.js | POST | @/lib/auth, @/lib/wqmisService
/api/wqmis/sync | src/app/api/wqmis/sync/route.js | POST | @/lib/auth, @/lib/karnatakaScope, @/lib/supabase, @/lib/wqmisCollector, @/lib/wqmisService
/brief | src/app/brief/page.js | — | @/components/SituationBriefClient
/devices | src/app/devices/page.js | — | @/components/DevicesClient
/districts/[districtId] | src/app/districts/[districtId]/page.js | — | @/components/ReleaseLayout, @/lib/karnatakaScope, @/lib/wqmisPublished
/districts | src/app/districts/page.js | — | @/components/DistrictCoverage, @/components/ReleaseLayout, @/lib/karnatakaScope, @/lib/wqmisPublished
/education | src/app/education/page.js | — | @/components/EducationClient
/groundwater | src/app/groundwater/page.js | — | @/components/GroundwaterRelease, @/components/ReleaseLayout, @/lib/karnatakaScope, @/lib/wqmisPublished
/lab-records | src/app/lab-records/page.js | — | @/components/LabRecordsClient
/laboratories | src/app/laboratories/page.js | — | ../../../data/official/wqmis-karnataka-lab-facilities.json, @/components/LabFinder, @/components/ReleaseLayout, @/lib/karnatakaScope, @/lib/wqmisPublished
/ | src/app/layout.js | — | @/components/AppShell, @/context/LanguageContext
/map | src/app/map/page.js | — | —
/monitoring | src/app/monitoring/page.js | — | —
/ | src/app/page.js | — | @/components/CitizenHome, @/lib/wqmisPublished
/reports | src/app/reports/page.js | — | @/components/ReportsClient, @/lib/reportBlocks
/research/map | src/app/research/map/page.js | — | @/components/RiskMapWrapper
/research | src/app/research/page.js | — | @/components/DistrictCoverage, @/components/ReleaseLayout, @/lib/karnatakaScope, @/lib/wqmisPublished
/sources | src/app/sources/page.js | — | @/components/ReleaseLayout, @/lib/karnatakaScope, @/lib/nwdpGroundwater, @/lib/wqmisPublished
/water-quality | src/app/water-quality/page.js | — | @/components/ReleaseLayout, @/components/WaterQualityResults, @/lib/karnatakaScope, @/lib/supabase, @/lib/wqmisPublished
/water-quality/review | src/app/water-quality/review/page.js | — | @/components/CitizenLabs, @/lib/supabase
/wqmis | src/app/wqmis/page.js | — | —

## Interface

File | Controls and lines | Literal paths | Local imports
--- | --- | --- | ---
src/app/error.js | button 7 | — | —
src/app/laboratories/page.js | details 17 summary 17 | /water-quality | ../../../data/official/wqmis-karnataka-lab-facilities.json, @/components/LabFinder, @/components/ReleaseLayout, @/lib/karnatakaScope, @/lib/wqmisPublished
src/app/research/page.js | a 62,99 Link 68,141,161 | /analytics, /api/readings, /brief, /groundwater, /laboratories, /research/map, /sources, /water-quality, /wqmis | @/components/DistrictCoverage, @/components/ReleaseLayout, @/lib/karnatakaScope, @/lib/wqmisPublished
src/components/AdditionalWaterDataAudit.jsx | a 38,39,40,41,71,72 | — | —
src/components/AdminClient.jsx | form 502,742,743,915,924,944,983,1068,1216 input 507,520,632,644,775,818,926,933,946,953,988,1001,1014,1071,1087,1103,1119,1135,1217,1225,1232,1240,1247,1254,1260 Button 529,555,662,671,730,789,828,837,918,939,961,964,1023,1039,1048,1149,1170,1185,1199,1201,1266,1281 a 549 select 597,616,749,761,781,861 | /api/audit-logs, /api/auth/session, /api/devices, /api/gov-data/import, /api/gov-data/sync, /api/government-laboratories/sync, /api/lab-records, /api/osm/fetch, /api/osm/import, /api/reports, /api/settings, /api/wqmis/history, /api/wqmis/import, /api/wqmis/retry, /api/wqmis/sync, /brief | @/components/StatusBadges, @/components/ui/button, @/lib/anomaly, @/lib/format, @/lib/karnatakaScope, @/lib/osmAreas
src/components/AlertsClient.jsx | Button 83,179,185,196 button 100 | /api/alerts, /api/auth/session, /api/correlations | @/components/DisclaimerBanner, @/components/StatusBadges, @/components/ui/button, @/lib/format, @/lib/publicDataPolicy
src/components/AnalyticsClient.jsx | Button 99,346,355 a 109 button 135 input 160,176,208 select 192 WaterTrendChart 262,277 | /api/readings | @/components/DisclaimerBanner, @/components/StatusBadges, @/components/WaterTrendChart, @/components/ui/button, @/context/LanguageContext, @/lib/format
src/components/AppShell.jsx | Link 31,47,66,81 a 44 button 51,75 details 62 summary 63 | /admin, /ai, /analytics, /devices, /districts, /groundwater, /images/ecogene-ai-mark, /images/ecogene-mark, /lab-records, /laboratories, /reports, /research, /sources, /sw, /water-quality | @/context/LanguageContext, @/lib/i18n
src/components/AreaAlerts.jsx | details 143,144 summary 143,144 button 153,163,180,181 Link 159,160 a 178 | /api/alerts/area, /laboratories, /reports | @/context/LanguageContext, @/lib/liveFlags
src/components/CitizenHome.jsx | button 130,439,521,525,528,533,538,583,690,796,825 form 416,807 input 428,815 select 465,480,501,710,756 a 544,613,634,770 Link 558,641,642,779,848 details 635,782 summary 635,782 | /ai, /api/alerts, /api/groundwater, /api/osm/infrastructure, /api/water-quality/samples, /data/karnataka-places, /images/ecogene-ai-mark, /laboratories, /reports, /water-quality | ./AreaAlerts, ./RiskMapInner, @/context/LanguageContext, @/data/householdPlaces.json, @/data/reservoirSites, @/lib/citizenAvailability, @/lib/citizenPlaces, @/lib/citizenWater, @/lib/karnatakaScope, @/lib/sampleEvidence
src/components/CitizenLabs.jsx | details 57 summary 58 form 59,109,121 input 62,63,64,65,66,67,69,70,71,72,73,110,111,112,122 button 74,113,123,124 a 119 | /api/auth/session, /api/citizen-labs | ./ReleaseLayout
src/components/DashboardClient.jsx | Button 200 Link 210,455,516,545,571,612 WaterTrendChart 520,549 | /alerts, /analytics, /api/alerts, /api/devices, /api/gov-data, /api/government-laboratories, /api/groundwater, /api/health, /api/lab-records, /api/osm/infrastructure, /api/readings, /api/reports, /api/settings, /api/water-quality/samples, /api/wqmis/records, /monitoring, /reports, /wqmis | @/components/AdditionalWaterDataAudit, @/components/DisclaimerBanner, @/components/GroundwaterDashboard, @/components/StatusBadges, @/components/WaterTrendChart, @/components/ui/button, @/context/LanguageContext, @/lib/format
src/components/DevicesClient.jsx | Button 54 | /api/devices, /api/readings | @/components/StatusBadges, @/components/ui/button, @/lib/format
src/components/DisclaimerBanner.jsx | — | — | @/context/LanguageContext
src/components/DistrictAnalytics.jsx | select 19,30 details 26,37,53 summary 26,37,54 BarChart 41 | — | ./ReleaseLayout, @/context/LanguageContext
src/components/DistrictCoverage.jsx | input 26 button 34 Link 40 | /districts/ | ./ReleaseLayout
src/components/EcoGeneChat.jsx | button 87,151,164 details 109 summary 110 form 158 textarea 161 | /api/ecogene-ai, /images/ecogene-ai-mark | ./EcoGeneChat.module.css, @/context/LanguageContext, @/lib/citizenAvailability
src/components/EducationClient.jsx | — | — | @/components/DisclaimerBanner, @/components/ReleaseLayout, @/context/LanguageContext
src/components/GroundwaterDashboard.jsx | ScatterChart 25 select 109,120,126,138 ObservationChart 114,132 BarChart 147 | — | ./ReleaseLayout, @/lib/citizenAvailability, @/lib/karnatakaScope
src/components/GroundwaterRelease.jsx | select 65,79,100 button 92 a 112 | /api/groundwater | ./GroundwaterDashboard, ./ReleaseLayout, ./RiskMapInner, @/context/LanguageContext, @/lib/citizenAvailability
src/components/LabFinder.jsx | select 14 a 20 Link 27 | /water-quality | @/context/LanguageContext
src/components/LabRecordsClient.jsx | Button 66 | /api/auth/session, /api/gov-data, /api/lab-records | @/components/StatusBadges, @/components/ui/button, @/lib/format
src/components/MonitoringClient.jsx | Button 103,142 input 119,156,162 select 168 Link 189 | /api/lab-records, /api/wqmis/records, /wqmis | @/components/DisclaimerBanner, @/components/StatusBadges, @/components/ui/button, @/context/LanguageContext, @/lib/format
src/components/NearbyChemistry.jsx | button 58 select 61 details 69 summary 70 | /api/groundwater | ./ReleaseLayout, @/lib/citizenWater, @/lib/karnatakaScope
src/components/ReleaseLayout.jsx | Link 17,29 a 23 | — | —
src/components/ReportPhotoCheck.jsx | — | — | —
src/components/ReportsClient.jsx | Link 276 Button 293,472,482,487 details 327 summary 328 a 329,477,485 form 333 select 336,344,414,463 input 350,365,382,400,451 textarea 433 | /api/reports, /api/reports/draft, /brief | @/components/StatusBadges, @/components/ui/button, @/context/LanguageContext, @/lib/submission
src/components/RiskMapInner.jsx | — | — | —
src/components/RiskMapWrapper.jsx | Button 242,269 select 288 input 306 | /api/devices, /api/gov-data, /api/groundwater, /api/osm/infrastructure, /api/readings, /api/reports | @/components/DisclaimerBanner, @/components/RiskMapInner, @/components/ui/button, @/lib/format, @/lib/osmAreas
src/components/SituationBriefClient.jsx | input 81,93 Button 102,123 | /api/alerts, /api/auth/session, /api/lab-records, /api/readings, /api/reports | @/components/DisclaimerBanner, @/components/ui/button, @/lib/format
src/components/StatusBadges.jsx | — | — | @/context/LanguageContext
src/components/ui/button.jsx | — | — | —
src/components/WaterQualityResults.jsx | input 108 button 112,115,145,181,221,223 select 120,126,132,138 Link 151,152,153,172,173 details 155,174,195 summary 156,174,196 | /ai, /api/water-quality/samples, /data/karnataka-places, /districts/, /groundwater, /laboratories, /reports | ../../data/official/wqmis-karnataka-lab-facilities.json, ./AreaAlerts, ./CitizenLabs, ./DistrictCoverage, ./NearbyChemistry, ./ReleaseLayout, @/context/LanguageContext, @/data/householdPlaces.json, @/lib/citizenAvailability, @/lib/citizenPlaces, @/lib/karnatakaScope, @/lib/sampleEvidence
src/components/WaterTrendChart.jsx | LineChart 58 | — | @/lib/format
src/components/WqmisClient.jsx | Button 131,141,204 form 168 select 178,320 input 188,196,275,284,293,302,311,338 | /api/wqmis/import, /api/wqmis/records | @/components/DisclaimerBanner, @/components/StatusBadges, @/components/ui/button, @/lib/format
src/components/WqmisDistrictSnapshot.jsx | details 100,160,186 summary 101,161,187 a 266,267,268,269,270,271 | — | ../../data/official/wqmis-karnataka-2026-27-wq4.json, ../../data/official/wqmis-karnataka-2026-27.json, @/lib/supabase

## Data access

File | Tables, buckets or views | Local imports
--- | --- | ---
src/app/api/citizen-labs/route.js | citizen_lab_reviews | @/lib/auth, @/lib/citizenLab, @/lib/rateLimit, @/lib/supabase, @/lib/upload
src/app/api/lab-records/route.js | lab-documents | @/lib/auth, @/lib/dataService, @/lib/schemas, @/lib/supabase, @/lib/upload
src/app/api/readings/route.js | staff_measurements | @/lib/auth, @/lib/csv, @/lib/dataService, @/lib/karnatakaScope, @/lib/supabase
src/app/api/reports/route.js | community-report-images | @/lib/auth, @/lib/dataService, @/lib/rateLimit, @/lib/reportBlocks, @/lib/reportLetter, @/lib/schemas, @/lib/supabase, @/lib/upload
src/app/api/wqmis/sync/route.js | wqmis_normalized_records | @/lib/auth, @/lib/karnatakaScope, @/lib/supabase, @/lib/wqmisCollector, @/lib/wqmisService
src/components/WqmisDistrictSnapshot.jsx | wqmis_detail_snapshots, wqmis_district_snapshots | ../../data/official/wqmis-karnataka-2026-27-wq4.json, ../../data/official/wqmis-karnataka-2026-27.json, @/lib/supabase
src/lib/anomaly.js | — | —
src/lib/areaAlerts.js | — | ./citizenPlaces.js, ./karnatakaScope.js, ./wqmisCollector.js
src/lib/auditWrite.js | audit_logs | —
src/lib/auth.js | profiles | ./auditWrite.js, ./demoStore.js, ./sessionToken.js, ./supabase.js
src/lib/citizenAvailability.js | — | —
src/lib/citizenLab.js | — | ../../public/data/karnataka-places.json, ./karnatakaScope.js, ./wqmisNormalizer.js
src/lib/citizenPlaces.js | — | ./karnatakaScope.js
src/lib/citizenWater.js | — | —
src/lib/correlation.js | — | —
src/lib/csv.js | — | —
src/lib/dataService.js | alerts, audit_logs, community_reports, devices, lab_records, sensor_readings, store_gov_batch, threshold_settings | ../data/demo/index.js, ./anomaly.js, ./demoStore.js, ./deviceStatus.js, ./karnatakaScope.js, ./notifications.js, ./performance.js, ./publicDataPolicy.js, ./supabase.js, ./supabaseDataLayer.js
src/lib/demoStore.js | — | ./anomaly.js, ./supabase.js
src/lib/deviceStatus.js | — | —
src/lib/ecogene-ai/aiRouter.js | — | ./modelRegistry.js, ./providerHealth.js, ./providerRegistry.js, ./responseHandler.js
src/lib/ecogene-ai/catalog.js | — | ./modelRegistry.js, ./providerHealth.js
src/lib/ecogene-ai/citizenAnswer.js | — | ../sampleEvidence.js, ./providers/groq.js
src/lib/ecogene-ai/evidence.js | — | ../../../data/official/wqmis-karnataka-lab-facilities.json, ../../data/reservoirSites.js, ../karnatakaScope.js, ../wqmisPublished.js
src/lib/ecogene-ai/modelRegistry.js | — | ./providerRegistry.js
src/lib/ecogene-ai/photoCheck.js | — | ../upload.js
src/lib/ecogene-ai/providerHealth.js | — | ./providerRegistry.js
src/lib/ecogene-ai/providerRegistry.js | — | ./providers/groq.js
src/lib/ecogene-ai/providers/cloudflare.js | — | ./openaiCompatible.js
src/lib/ecogene-ai/providers/gemini.js | — | —
src/lib/ecogene-ai/providers/groq.js | — | ./openaiCompatible.js
src/lib/ecogene-ai/providers/openaiCompatible.js | — | ../responseHandler.js
src/lib/ecogene-ai/providers/openrouter.js | — | ./openaiCompatible.js
src/lib/ecogene-ai/responseHandler.js | — | —
src/lib/format.js | — | —
src/lib/govData.js | — | ./csv.js, ./performance.js, ./wqmisFileParser.js
src/lib/governmentLabDirectory.js | government_lab_statistics, government_lab_syncs | ./performance.js
src/lib/healthProbe.js | — | —
src/lib/i18n.js | — | —
src/lib/karnatakaScope.js | — | —
src/lib/liveFlags.js | — | —
src/lib/localGroundwater.js | — | ./nwdpGroundwater.js
src/lib/localL2.js | — | ./citizenPlaces.js, ./karnatakaScope.js
src/lib/localSampleCache.js | — | ./localL2.js, ./sampleSnapshot.js
src/lib/notifications.js | — | —
src/lib/nwdpGroundwater.js | — | —
src/lib/osmAreas.js | — | —
src/lib/osmService.js | osm_water_infrastructure | ../data/demo/index.js, ./demoStore.js, ./karnatakaScope.js, ./supabase.js, ./wqmisService.js
src/lib/overpassClient.js | — | ./osmAreas.js, ./performance.js
src/lib/performance.js | — | —
src/lib/publicArea.js | water_quality_samples | @/data/householdAlerts.json, @/lib/areaAlerts, @/lib/karnatakaScope, @/lib/supabase
src/lib/publicDataPolicy.js | — | —
src/lib/publicGroundwater.js | groundwater_level_observations, water_quality_samples | @/lib/karnatakaScope, @/lib/localGroundwater, @/lib/nwdpGroundwater, @/lib/supabase
src/lib/rateLimit.js | ecogene_request_limit | ./supabase.js
src/lib/reportBlocks.js | — | ../../public/data/karnataka-places.json, ./karnatakaScope.js
src/lib/reportLetter.js | — | ./reportBlocks.js, ./schemas.js
src/lib/sampleEvidence.js | — | —
src/lib/sampleSnapshot.js | — | ./citizenPlaces.js, ./karnatakaScope.js
src/lib/schemas.js | — | —
src/lib/sessionToken.js | — | —
src/lib/staffList.js | — | ./auth.js, ./supabase.js
src/lib/submission.js | — | —
src/lib/supabase.js | — | —
src/lib/supabaseDataLayer.js | iot_sensor_readings, locations, sync_logs, water_infrastructure, water_quality_parameters, water_quality_samples, wqmis_normalized_records | ./karnatakaScope.js, ./supabase.js, ./wqmisNormalizer.js
src/lib/upload.js | — | —
src/lib/utils.js | — | —
src/lib/wqmisCollector.js | 8080808080808080 | ./performance.js, ./wqmisNormalizer.js
src/lib/wqmisFileParser.js | — | ./csv.js, ./wqmisNormalizer.js
src/lib/wqmisNormalizer.js | — | —
src/lib/wqmisPublished.js | — | ../../data/official/wqmis-karnataka-2026-12-08.json, ../../data/official/wqmis-karnataka-2026-27-wq4.json, ../../data/official/wqmis-karnataka-2026-27.json, ./karnatakaScope.js
src/lib/wqmisService.js | published_wqmis_normalized_records, sync_logs, wqmis_failed_imports, wqmis_normalized_records, wqmis_raw_records, wqmis_sync_history | ../data/demo/index.js, ./demoStore.js, ./karnatakaScope.js, ./supabase.js, ./supabaseDataLayer.js, ./wqmisNormalizer.js

## Scripts and automated checks

- scripts/audit-water-coverage.mjs
- scripts/check-l2-villages.mjs
- scripts/collect-local-l2.mjs
- scripts/import-local-karnataka.mjs
- scripts/import-local-wq2.mjs
- scripts/import-nwdp-groundwater.mjs
- scripts/import-wqmis-villages.js
- scripts/package-area-alerts.mjs
- scripts/reconcile-local-l2.mjs
- scripts/recover-wq1.mjs
- scripts/refresh-demo-samples.mjs
- scripts/stage-local-l2.mjs
- scripts/sync-wqmis-contaminated-samples.mjs
- scripts/sync-wqmis-districts.js
- scripts/sync-wqmis-l2-households.mjs
- scripts/sync-wqmis-parameters.mjs
- scripts/test-ingest-api.js
- scripts/verify-demo-auth.js
- scripts/verify-local-l2.mjs
- scripts/verify-public-api.js
- scripts/wq1-report.mjs
- scripts/wqmis-archive.mjs
- scripts/wqmis-l2-public.mjs
- tests/anomaly.test.js
- tests/areaAlerts.test.js
- tests/auth.test.js
- tests/citizenAvailability.test.js
- tests/citizenPlaces.test.js
- tests/citizenRecovery.test.js
- tests/citizenWater.test.js
- tests/demo.test.js
- tests/ecogeneAi.test.js
- tests/govData.test.js
- tests/governmentLabDirectory.test.js
- tests/healthAudit.test.js
- tests/karnatakaRelease.test.js
- tests/l2Coverage.test.js
- tests/labFacilityEvidence.test.js
- tests/localCoverage.test.js
- tests/nwdpGroundwater.test.js
- tests/osm.test.js
- tests/publicDataAccess.test.js
- tests/reportLetter.test.js
- tests/reportPhotoCheck.test.js
- tests/scheduledImport.test.js
- tests/sql/karnataka_public_scope.sql
- tests/sql/official_imports.sql
- tests/submission.test.js
- tests/upgrades.test.js
- tests/validation.test.js
- tests/wqmis.test.js
- .github/workflows/ci.yml
