const ISO = (date) => new Date(`${date}T12:00:00.000Z`).toISOString();

const demoMeta = (extra = {}) => ({
  is_demo: true,
  source_type: "demo",
  verification_status: "simulated",
  created_at: ISO("2026-11-28"),
  updated_at: ISO("2026-12-05"),
  ...extra,
});

export const demoLocations = [
  { id: "loc-001", state: "Karnataka", district: "Dakshina Kannada", block: "Mangaluru", gram_panchayat: "Kotekar", village: "Bolar", village_code: "DEMO-29001", latitude: 12.8615, longitude: 74.8436, ...demoMeta() },
  { id: "loc-002", state: "Karnataka", district: "Udupi", block: "Brahmavar", gram_panchayat: "Shiroor", village: "Kapu", village_code: "DEMO-29002", latitude: 13.2141, longitude: 74.7973, ...demoMeta() },
  { id: "loc-003", state: "Karnataka", district: "Chikkamagaluru", block: "Mudigere", gram_panchayat: "Belavadi", village: "Hiremagalur", village_code: "DEMO-29003", latitude: 13.3289, longitude: 75.7741, ...demoMeta() },
  { id: "loc-004", state: "Karnataka", district: "Kodagu", block: "Madikeri", gram_panchayat: "Nalluru", village: "Suntikoppa", village_code: "DEMO-29004", latitude: 12.4585, longitude: 75.8181, ...demoMeta() },
];

export const demoLaboratoryRecords = [
  {
    id: "lab-demo-001",
    parameter: "TDS",
    result_value: "1184",
    unit: "mg/L",
    tested_at: "2026-12-02",
    lab_name: "Demo Laboratory 01",
    reference_info: "SIM-LAB-2026-001",
    document_path: null,
    document_mime: null,
    verified: true,
    verified_by: "demo-administrator",
    verified_at: ISO("2026-12-03"),
    created_by: "demo-administrator",
    created_at: ISO("2026-12-02"),
    state: "Karnataka",
    district: "Dakshina Kannada",
    village: "Bolar",
    financial_year: "2026-2027",
    ...demoMeta(),
  },
  {
    id: "lab-demo-002",
    parameter: "Fluoride",
    result_value: "1.8",
    unit: "mg/L",
    tested_at: "2026-12-01",
    lab_name: "Demo Laboratory 02",
    reference_info: "SIM-LAB-2026-002",
    document_path: null,
    document_mime: null,
    verified: true,
    verified_by: "demo-administrator",
    verified_at: ISO("2026-12-02"),
    created_by: "demo-administrator",
    created_at: ISO("2026-12-01"),
    state: "Karnataka",
    district: "Udupi",
    village: "Kapu",
    financial_year: "2026-2027",
    ...demoMeta(),
  },
  {
    id: "lab-demo-003",
    parameter: "Turbidity",
    result_value: "0.7",
    unit: "NTU",
    tested_at: "2026-11-29",
    lab_name: "Demo Laboratory 03",
    reference_info: "SIM-LAB-2026-003",
    document_path: null,
    document_mime: null,
    verified: false,
    verified_by: null,
    verified_at: null,
    created_by: "demo-administrator",
    created_at: ISO("2026-11-29"),
    state: "Karnataka",
    district: "Chikkamagaluru",
    village: "Hiremagalur",
    financial_year: "2026-2027",
    ...demoMeta(),
  },
  {
    id: "lab-demo-004",
    parameter: "Arsenic",
    result_value: "0.009",
    unit: "mg/L",
    tested_at: "2026-11-27",
    lab_name: "Demo Laboratory 04",
    reference_info: "SIM-LAB-2026-004",
    document_path: null,
    document_mime: null,
    verified: true,
    verified_by: "demo-administrator",
    verified_at: ISO("2026-11-28"),
    created_by: "demo-administrator",
    created_at: ISO("2026-11-27"),
    state: "Karnataka",
    district: "Kodagu",
    village: "Suntikoppa",
    financial_year: "2026-2027",
    ...demoMeta(),
  },
];

export const demoGovernmentRecords = [
  { id: "gov-demo-001", source_agency: "Demo Government Source", resource_id: "DEMO-GOV-001", station_name: "Demo Station - Bolar", district: "Dakshina Kannada", state: "Karnataka", sample_date: ISO("2026-12-02"), turbidity_ntu: 1.2, tds_ppm: 1184, village: "Bolar", source_portal: "demo", format_type: "SIMULATED_CSV", is_contaminated: true, imported_by: "demo-administrator", imported_at: ISO("2026-12-03"), recorded_at: ISO("2026-12-02"), data_source: "DEMO_GOV_DATA", raw_payload: {}, raw_parameters: { ph: 7.4, tds: 1184, turbidity: 1.2, fluoride: 0.9, nitrate: 28, arsenic: 0.009, iron: 0.2, chloride: 310 }, ...demoMeta() },
  { id: "gov-demo-002", source_agency: "Demo Government Source", resource_id: "DEMO-GOV-001", station_name: "Demo Station - Kapu", district: "Udupi", state: "Karnataka", sample_date: ISO("2026-12-01"), turbidity_ntu: 0.8, tds_ppm: 620, village: "Kapu", source_portal: "demo", format_type: "SIMULATED_CSV", is_contaminated: true, imported_by: "demo-administrator", imported_at: ISO("2026-12-02"), recorded_at: ISO("2026-12-01"), data_source: "DEMO_GOV_DATA", raw_payload: {}, raw_parameters: { ph: 7.8, tds: 620, turbidity: 0.8, fluoride: 1.8, nitrate: 34, arsenic: 0.006, iron: 0.4, chloride: 270 }, ...demoMeta() },
  { id: "gov-demo-003", source_agency: "Demo Government Source", resource_id: "DEMO-GOV-001", station_name: "Demo Station - Hiremagalur", district: "Chikkamagaluru", state: "Karnataka", sample_date: ISO("2026-11-29"), turbidity_ntu: 0.7, tds_ppm: 410, village: "Hiremagalur", source_portal: "demo", format_type: "SIMULATED_CSV", is_contaminated: false, imported_by: "demo-administrator", imported_at: ISO("2026-11-30"), recorded_at: ISO("2026-11-29"), data_source: "DEMO_GOV_DATA", raw_payload: {}, raw_parameters: { ph: 7.2, tds: 410, turbidity: 0.7, fluoride: 0.6, nitrate: 18, arsenic: 0.004, iron: 0.1, chloride: 95 }, ...demoMeta() },
  { id: "gov-demo-004", source_agency: "Demo Government Source", resource_id: "DEMO-GOV-001", station_name: "Demo Station - Suntikoppa", district: "Kodagu", state: "Karnataka", sample_date: ISO("2026-11-27"), turbidity_ntu: 0.5, tds_ppm: 286, village: "Suntikoppa", source_portal: "demo", format_type: "SIMULATED_CSV", is_contaminated: false, imported_by: "demo-administrator", imported_at: ISO("2026-11-28"), recorded_at: ISO("2026-11-27"), data_source: "DEMO_GOV_DATA", raw_payload: {}, raw_parameters: { ph: 7.1, tds: 286, turbidity: 0.5, fluoride: 0.4, nitrate: 12, arsenic: 0.009, iron: 0.2, chloride: 48 }, ...demoMeta() },
];

const deviceLocations = {
  "DEMO-ESP32-001": "Bolar, Dakshina Kannada",
  "DEMO-ESP32-002": "Kapu, Udupi",
  "DEMO-ESP32-003": "Hiremagalur, Chikkamagaluru",
};

export const demoDevices = [
  { device_id: "DEMO-ESP32-001", name: "Demo Coastal Node 01", location: deviceLocations["DEMO-ESP32-001"], status: "online", api_key_prefix: "DEMO001", firmware_version: "demo-v1", calibration_turbidity_offset: 0, calibration_tds_offset: 0, heartbeat_timeout_sec: 300, last_seen_at: ISO("2026-12-06"), effective_status: "online", ...demoMeta() },
  { device_id: "DEMO-ESP32-002", name: "Demo Coastal Node 02", location: deviceLocations["DEMO-ESP32-002"], status: "offline", api_key_prefix: "DEMO002", firmware_version: "demo-v1", calibration_turbidity_offset: 0.1, calibration_tds_offset: 5, heartbeat_timeout_sec: 300, last_seen_at: ISO("2026-12-03"), effective_status: "offline", ...demoMeta() },
  { device_id: "DEMO-ESP32-003", name: "Demo Hill Node 03", location: deviceLocations["DEMO-ESP32-003"], status: "online", api_key_prefix: "DEMO003", firmware_version: "demo-v1", calibration_turbidity_offset: 0, calibration_tds_offset: 0, heartbeat_timeout_sec: 300, last_seen_at: ISO("2026-12-06"), effective_status: "online", ...demoMeta() },
];

export const demoReadings = [
  { id: "reading-demo-001", device_id: "DEMO-ESP32-001", turbidity_ntu: 1.8, tds_ppm: 720, raw_turbidity_ntu: 1.8, raw_tds_ppm: 720, recorded_at: ISO("2026-12-06"), ingested_at: ISO("2026-12-06"), data_source: "DEMO_SIMULATED_SENSOR", is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "reading-demo-002", device_id: "DEMO-ESP32-001", turbidity_ntu: 1.5, tds_ppm: 705, raw_turbidity_ntu: 1.5, raw_tds_ppm: 705, recorded_at: ISO("2026-12-05"), ingested_at: ISO("2026-12-05"), data_source: "DEMO_SIMULATED_SENSOR", is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "reading-demo-003", device_id: "DEMO-ESP32-002", turbidity_ntu: 6.2, tds_ppm: 1040, raw_turbidity_ntu: 6.2, raw_tds_ppm: 1040, recorded_at: ISO("2026-12-05"), ingested_at: ISO("2026-12-05"), data_source: "DEMO_SIMULATED_SENSOR", is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "reading-demo-004", device_id: "DEMO-ESP32-003", turbidity_ntu: 0.6, tds_ppm: 390, raw_turbidity_ntu: 0.6, raw_tds_ppm: 390, recorded_at: ISO("2026-12-06"), ingested_at: ISO("2026-12-06"), data_source: "DEMO_SIMULATED_SENSOR", is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "reading-demo-005", device_id: "DEMO-ESP32-001", turbidity_ntu: 1.1, tds_ppm: 682, raw_turbidity_ntu: 1.1, raw_tds_ppm: 682, recorded_at: ISO("2026-12-04"), ingested_at: ISO("2026-12-04"), data_source: "DEMO_SIMULATED_SENSOR", is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "reading-demo-006", device_id: "DEMO-ESP32-003", turbidity_ntu: 0.5, tds_ppm: 374, raw_turbidity_ntu: 0.5, raw_tds_ppm: 374, recorded_at: ISO("2026-12-04"), ingested_at: ISO("2026-12-04"), data_source: "DEMO_SIMULATED_SENSOR", is_demo: true, source_type: "demo", verification_status: "simulated" },
];

export const demoAlerts = [
  { id: "alert-demo-001", device_id: "DEMO-ESP32-002", alert_type: "threshold_crossing", parameter: "turbidity", severity: "critical", status: "active", explanation: "Simulated turbidity measurement exceeded the illustrative 5 NTU threshold.", reading_value: "6.2 NTU", recorded_at: ISO("2026-12-05"), is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "alert-demo-002", device_id: "DEMO-ESP32-002", alert_type: "threshold_crossing", parameter: "tds", severity: "warning", status: "acknowledged", explanation: "Simulated TDS value exceeded the illustrative warning threshold.", reading_value: "1040 ppm", recorded_at: ISO("2026-12-05"), acknowledged_by: "demo-administrator", acknowledged_at: ISO("2026-12-05"), is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "alert-demo-003", device_id: "DEMO-ESP32-001", alert_type: "sudden_spike", parameter: "both", severity: "warning", status: "resolved", explanation: "Illustrative sudden turbidity and TDS change; requires field verification.", reading_value: "Turbidity 1.8 NTU · TDS 720 ppm", recorded_at: ISO("2026-12-04"), resolved_at: ISO("2026-12-05"), is_demo: true, source_type: "demo", verification_status: "simulated" },
];

export const demoCommunityReports = [
  { id: "report-demo-001", title: "Discolouration near coastal supply point", description: "Demonstration report describing a brief yellow colour in supplied water.", area: "Bolar, Dakshina Kannada", concern_date: "2026-12-04", category: "Unusual water colour", status: "under_review", priority: "High", review_notes: "Illustrative admin review in progress.", language_code: "en", reporter: "Simulated Community User", created_at: ISO("2026-12-04"), is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "report-demo-002", title: "Temporary visible particles", description: "Demonstration report of particles observed after pipeline maintenance.", area: "Kapu, Udupi", concern_date: "2026-12-02", category: "Visible particles", status: "submitted", priority: "Medium", review_notes: "", language_code: "en", reporter: "Simulated Community User", created_at: ISO("2026-12-02"), is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "report-demo-003", title: "Odd smell from public tap", description: "Demonstration concern reported for a public tap near the village office.", area: "Hiremagalur, Chikkamagaluru", concern_date: "2026-11-30", category: "Unusual smell", status: "resolved", priority: "Medium", review_notes: "Illustrative resolution recorded.", language_code: "en", reporter: "Simulated Community User", created_at: ISO("2026-11-30"), is_demo: true, source_type: "demo", verification_status: "simulated" },
];

export const demoInfrastructure = [
  { id: "osm-demo-001", osm_id: 900001, osm_type: "node", name: "Demo Public Drinking Point", infrastructure_type: "drinking_water", latitude: 12.865, longitude: 74.846, village: "Bolar", gram_panchayat: "Kotekar", block: "Mangaluru", district: "Dakshina Kannada", state: "Karnataka", osm_tags: { name: "Demo Public Drinking Point", demonstration: "true" }, source: "Demo infrastructure dataset — not OpenStreetMap", retrieved_at: ISO("2026-12-05"), last_updated_at: ISO("2026-12-05"), is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "osm-demo-002", osm_id: 900002, osm_type: "node", name: "Demo Village Water Well", infrastructure_type: "water_well", latitude: 13.218, longitude: 74.801, village: "Kapu", gram_panchayat: "Shiroor", block: "Brahmavar", district: "Udupi", state: "Karnataka", osm_tags: { name: "Demo Village Water Well", demonstration: "true" }, source: "Demo infrastructure dataset — not OpenStreetMap", retrieved_at: ISO("2026-12-05"), is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "osm-demo-003", osm_id: 900003, osm_type: "way", name: "Demo Reservoir", infrastructure_type: "reservoir", latitude: 13.325, longitude: 75.778, village: "Hiremagalur", gram_panchayat: "Belavadi", block: "Mudigere", district: "Chikkamagaluru", state: "Karnataka", osm_tags: { name: "Demo Reservoir", demonstration: "true" }, source: "Demo infrastructure dataset — not OpenStreetMap", retrieved_at: ISO("2026-12-05"), is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "osm-demo-004", osm_id: 900004, osm_type: "node", name: "Demo Water Tank", infrastructure_type: "storage_tank", latitude: 12.462, longitude: 75.821, village: "Suntikoppa", gram_panchayan: "Nalluru", block: "Madikeri", district: "Kodagu", state: "Karnataka", osm_tags: { name: "Demo Water Tank", demonstration: "true" }, source: "Demo infrastructure dataset — not OpenStreetMap", retrieved_at: ISO("2026-12-05"), is_demo: true, source_type: "demo", verification_status: "simulated" },
];

export const demoWqmisRecords = [
  { id: "wq-demo-001", source: "DEMO_WQMIS", report_type: "WQ4", source_record_id: "DEMO-WQ4-001", state: "Karnataka", district: "Dakshina Kannada", block: "Mangaluru", gram_panchayat: "Kotekar", village: "Bolar", village_code: "DEMO-29001", water_source_type: "Demonstration borewell", sample_id: "SIM-WQ4-001", laboratory_name: "Demo Laboratory 01", testing_date: "2026-12-02", ph: 7.4, tds: 1184, turbidity: 1.2, fluoride: 0.9, nitrate: 28, arsenic: 0.009, iron: 0.2, chloride: 310, residual_chlorine: null, bacteriological_result: "Not simulated", contamination_status: "contaminated", raw_data: {}, imported_at: ISO("2026-12-03"), is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "wq-demo-002", source: "DEMO_WQMIS", report_type: "WQ4", source_record_id: "DEMO-WQ4-002", state: "Karnataka", district: "Udupi", block: "Brahmavar", gram_panchayat: "Shiroor", village: "Kapu", village_code: "DEMO-29002", water_source_type: "Demonstration piped supply", sample_id: "SIM-WQ4-002", laboratory_name: "Demo Laboratory 02", testing_date: "2026-12-01", ph: 7.8, tds: 620, turbidity: 0.8, fluoride: 1.8, nitrate: 34, arsenic: 0.006, iron: 0.4, chloride: 270, residual_chlorine: null, bacteriological_result: "Not simulated", contamination_status: "contaminated", raw_data: {}, imported_at: ISO("2026-12-02"), is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "wq-demo-003", source: "DEMO_WQMIS", report_type: "WQ4", source_record_id: "DEMO-WQ4-003", state: "Karnataka", district: "Chikkamagaluru", block: "Mudigere", gram_panchayat: "Belavadi", village: "Hiremagalur", village_code: "DEMO-29003", water_source_type: "Demonstration spring", sample_id: "SIM-WQ4-003", laboratory_name: "Demo Laboratory 03", testing_date: "2026-11-29", ph: 7.2, tds: 410, turbidity: 0.7, fluoride: 0.6, nitrate: 18, arsenic: 0.004, iron: 0.1, chloride: 95, residual_chlorine: null, bacteriological_result: "Not simulated", contamination_status: "safe", raw_data: {}, imported_at: ISO("2026-11-30"), is_demo: true, source_type: "demo", verification_status: "simulated" },
  { id: "wq-demo-004", source: "DEMO_WQMIS", report_type: "WQ5", source_record_id: "DEMO-WQ5-001", state: "Karnataka", district: "Kodagu", block: "Madikeri", gram_panchayat: "Nalluru", village: "Suntikoppa", village_code: "DEMO-29004", water_source_type: "Demonstration well", sample_id: "SIM-WQ5-001", laboratory_name: "Demonstration FTK", testing_date: "2026-11-27", ph: 7.1, tds: 286, turbidity: 0.5, fluoride: 0.4, nitrate: 12, arsenic: 0.009, iron: 0.2, chloride: 48, residual_chlorine: null, bacteriological_result: "Negative (simulated)", contamination_status: "safe", raw_data: {}, imported_at: ISO("2026-11-28"), is_demo: true, source_type: "demo", verification_status: "simulated" },
];

export const demoWqmisSyncHistory = [
  { id: "sync-demo-001", report_type: "WQ5", state: "Karnataka", district: "", mode: "demo_activity", status: "success", records_fetched: 4, records_imported: 4, duplicates_skipped: 0, failed_count: 0, error_message: "", triggered_by: "demo-administrator", synced_at: ISO("2026-12-05"), is_demo: true, source_type: "demo", verification_status: "simulated" },
];

export const demoWqmisFailedImports = [];

export const demoSettings = {
  id: 1,
  turbidity_warning_ntu: 5,
  turbidity_critical_ntu: 15,
  turbidity_spike_delta_ntu: 4,
  tds_warning_ppm: 500,
  tds_critical_ppm: 1000,
  tds_spike_delta_ppm: 150,
  alert_cooldown_sec: 300,
  default_heartbeat_timeout_sec: 300,
  updated_by: "demo-administrator",
  updated_at: ISO("2026-12-05"),
  is_demo: true,
  source_type: "demo",
  verification_status: "simulated",
};

export const demoAuditLogs = [
  { id: "audit-demo-001", actor: "demo-administrator", actor_role: "admin", action: "demo_sync_history_viewed", target_type: "demo_activity", target_id: "WQ5", details: { simulated: true }, created_at: ISO("2026-12-05"), is_demo: true, source_type: "demo", verification_status: "simulated" },
];
