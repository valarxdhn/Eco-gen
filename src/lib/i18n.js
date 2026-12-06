export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "hi", label: "हिन्दी" },
];

export const TRANSLATIONS = {
  en: {
    brandSubtitle: "Community Water Telemetry",
    nav: {
      dashboard: "Dashboard",
      monitoring: "Water Quality",
      analytics: "Historical Analytics",
      map: "Risk Map",
      alerts: "Alerts & Faults",
      reports: "Community Reports",
      labRecords: "Lab Records",
      wqmis: "JJM WQMIS Data",
      devices: "IoT Devices",
      education: "Education & Scope",
      admin: "Administration",
    },
    provenance: {
      title: "Data Provenance",
      body: "Displays LIVE ESP32 telemetry when physical hardware is connected, alongside attributed Official Gov Data (data.gov.in / CPCB / JJM).",
    },
    status: {
      normal: "Normal",
      warning: "Warning",
      critical: "Critical",
      online: "Online",
      offline: "Offline",
      inactive: "Inactive",
      awaitingHardware: "Awaiting Physical ESP32 Hardware",
      liveEsp32: "LIVE ESP32",
      officialGov: "OFFICIAL GOV DATA",
      liveTelemetryNominal: "Live Telemetry Nominal",
      warningActive: "Warning Active",
      criticalAttention: "Critical Attention",
    },
    disclaimer: {
      title: "Preliminary Monitoring Scope:",
      body: "EcoGene Watch tracks physical turbidity (NTU) and Total Dissolved Solids (ppm) for community awareness. Sensor readings alone cannot certify drinking-water safety and do not detect radiation, DNA damage, or specific chemical/biological contaminants. Always rely on certified laboratory testing for safety decisions.",
    },
    dashboard: {
      title: "Monitoring Dashboard",
      subtitle:
        "Live ESP32 telemetry paired with attributed Official Government baseline datasets (UTC stored, displayed in local time).",
      refresh: "Refresh",
      reportConcern: "Report Concern",
      overallStatus: "Overall Status",
      latestTurbidity: "Latest Turbidity",
      latestTds: "Latest TDS",
      deviceConnectivity: "Device Connectivity",
      turbidityPlain: "Water cloudiness from tiny suspended particles (NTU)",
      tdsPlain: "Dissolved salts and minerals in the water (ppm)",
      recentAlerts: "Recent Alerts & Sensor Faults",
      recentReports: "Recent Community Reports",
      viewAll: "View all",
      noAlerts:
        "No hardware alerts recorded. Alerts trigger automatically when live ESP32 readings cross thresholds or exhibit sensor faults.",
      noReports: "No community reports submitted yet.",
    },
    reports: {
      title: "Community Concern Reporting",
      subtitle:
        "Report visible water changes or supply concerns in your area. Please use a general area or landmark rather than an exact home address.",
      formTitle: "Submit a Community Observation",
      fieldTitle: "Report Title",
      fieldTitlePlaceholder: "e.g., Cloudy water near east handpump",
      fieldArea: "General Area / Landmark",
      fieldAreaPlaceholder: "e.g., Ward 4 Canal Culvert (avoid exact home address)",
      fieldDate: "Observation Date",
      fieldCategory: "Category",
      fieldDescription: "Description",
      fieldDescriptionPlaceholder:
        "Describe what you observed (colour, smell, how long it lasted).",
      fieldImage: "Optional Photo (JPEG, PNG, WebP · max 3 MB)",
      submitBtn: "Submit Community Report",
      submittingBtn: "Submitting...",
      successOnline: "Community concern submitted for review.",
      savedOffline:
        "Saved offline — will automatically submit when your internet connection returns.",
      offlinePendingBanner: "offline report(s) waiting to sync",
      syncNow: "Sync Now",
      listTitle: "Submitted Reports",
      categories: {
        "Unusual water colour": "Unusual water colour",
        "Unusual smell": "Unusual smell",
        "Visible particles": "Visible particles",
        "Water supply concerns": "Water supply concerns",
        "Other environmental concerns": "Other environmental concerns",
      },
      statuses: {
        submitted: "Submitted",
        under_review: "Under Review",
        resolved: "Resolved",
      },
    },
    bis: {
      toggleLabel: "Show BIS IS 10500:2012 Benchmarks",
      note: "BIS IS 10500:2012 benchmarks (Turbidity: 1 NTU acceptable / 5 NTU permissible; TDS: 500 ppm acceptable / 2000 ppm permissible) are shown for reference only. Meeting these limits alone does not certify drinking-water potability without full laboratory testing.",
    },
    education: {
      title: "Education, Scientific Scope & Limitations",
      subtitle:
        "Plain-language guide to what EcoGene Watch measures, why community participation matters, and the strict scientific boundaries of this prototype.",
      turbidityTitle: "1. What is Turbidity (NTU)?",
      turbidityBody:
        "Turbidity measures how cloudy or muddy water looks because of tiny suspended particles like silt, clay, or runoff, measured in NTU. Sudden cloudiness after rain or discharge is an early sign to inspect the water source.",
      tdsTitle: "2. What is TDS (ppm)?",
      tdsBody:
        "TDS (Total Dissolved Solids) measures the amount of dissolved salts and minerals in water in parts per million (ppm). A sudden jump shows dissolved mineral levels changed, though a sensor cannot name the exact chemical.",
      communityTitle: "3. Why Community Participation Matters",
      communityBody:
        "Lab tests happen only occasionally. When residents report unusual water colour, smell, or sediment alongside sensor data, communities can spot problems early and request timely official lab testing.",
      sensorVsLabTitle: "4. Sensor Check vs. Certified Lab Test",
      sensorVsLabBody:
        "A quick sensor check gives an early warning only. A certified laboratory test is required to confirm whether water is actually safe to drink.",
      limitsTitle: "Strict Scientific Limitations & Future Scope",
      limitsLead:
        "In regions with environmental risk histories such as Jadugoda, transparent monitoring is essential. However, EcoGene Watch is strictly a preliminary turbidity and TDS screening tool:",
      limitsList: [
        "It does NOT detect radiation or radioactive contamination (in Jadugoda or elsewhere).",
        "It does NOT detect DNA damage, specific toxic chemicals, or all biological germs.",
        "Turbidity and TDS readings alone cannot certify that water is safe to drink.",
        "An alert indicates an unusual sensor change—not confirmed contamination.",
        "Future Scope: Radiological monitoring and additional chemical sensors are planned for later hardware stages.",
      ],
    },
  },

  kn: {
    brandSubtitle: "ಸಮುದಾಯ ನೀರಿನ ಗುಣಮಟ್ಟ ಮಾಹಿತಿ",
    nav: {
      dashboard: "ಮುಖಪುಟ",
      monitoring: "ನೀರಿನ ಗುಣಮಟ್ಟ",
      analytics: "ಹಳೆಯ ದಾಖಲೆಗಳು",
      map: "ಪ್ರದೇಶದ ನಕ್ಷೆ",
      alerts: "ಎಚ್ಚರಿಕೆಗಳು",
      reports: "ಜನರ ದೂರುಗಳು",
      labRecords: "ಲ್ಯಾಬ್ ವರದಿಗಳು",
      wqmis: "JJM WQMIS ಮಾಹಿತಿ",
      devices: "ಸಾಧನಗಳ ಸ್ಥಿತಿ",
      education: "ಮಾಹಿತಿ ಮತ್ತು ಮಿತಿಗಳು",
      admin: "ನಿರ್ವಹಣೆ (Admin)",
    },
    provenance: {
      title: "ಮಾಹಿತಿಯ ಮೂಲ",
      body: "ಭೌತಿಕ ESP32 ಸಾಧನ ಸಂಪರ್ಕವಾದಾಗ ನೇರ ಮಾಹಿತಿ (LIVE ESP32) ಮತ್ತು ಸರ್ಕಾರಿ ಜಾಲತಾಣಗಳ (data.gov.in / CPCB / JJM) ಅಧಿಕೃತ ದಾಖಲೆಗಳನ್ನು ತೋರಿಸುತ್ತದೆ.",
    },
    status: {
      normal: "ಸಾಮಾನ್ಯ",
      warning: "ಎಚ್ಚರಿಕೆ",
      critical: "ತೀವ್ರ ಎಚ್ಚರಿಕೆ",
      online: "ಸಂಪರ್ಕದಲ್ಲಿದೆ",
      offline: "ಸಂಪರ್ಕ ಕಡಿತವಾಗಿದೆ",
      inactive: "ನಿಷ್ಕ್ರಿಯ",
      awaitingHardware: "ESP32 ಸಾಧನದ ಸಂಪರ್ಕಕ್ಕೆ ಕಾಯುತ್ತಿದೆ",
      liveEsp32: "ನೇರ ESP32 ಮಾಹಿತಿ",
      officialGov: "ಅಧಿಕೃತ ಸರ್ಕಾರಿ ಮಾಹಿತಿ",
      liveTelemetryNominal: "ನೇರ ಮಾಹಿತಿ ಸಾಮಾನ್ಯವಾಗಿದೆ",
      warningActive: "ಎಚ್ಚರಿಕೆ ಸಕ್ರಿಯವಾಗಿದೆ",
      criticalAttention: "ತಕ್ಷಣದ ಗಮನ ಅಗತ್ಯ",
    },
    disclaimer: {
      title: "ಪ್ರಾಥಮಿಕ ಪರಿಶೀಲನೆಯ ಮಿತಿ:",
      body: "EcoGene Watch ಕೇವಲ ನೀರಿನ ಮಬ್ಬುತನ (NTU) ಮತ್ತು ಕರಗಿರುವ ಉಪ್ಪಿನಾಂಶ (TDS ppm) ಮಾತ್ರ ತೋರಿಸುತ್ತದೆ. ಈ ಸೆನ್ಸರ್ ಅಂಕಿಅಂಶಗಳಿಂದ ಮಾತ್ರ ನೀರು ಕುಡಿಯಲು ಸುರಕ್ಷಿತವೇ ಎಂದು ಹೇಳಲು ಸಾಧ್ಯವಿಲ್ಲ. ವಿಕಿರಣ, ಡಿಎನ್‌ಎ ಹಾನಿ ಅಥವಾ ರಾಸಾಯನಿಕ/ಸೂಕ್ಷ್ಮಾಣು ವಿಷವನ್ನು ಇದು ಪತ್ತೆಹಚ್ಚುವುದಿಲ್ಲ. ಕುಡಿಯುವ ನೀರಿನ ಸುರಕ್ಷತೆಗೆ ಅಧಿಕೃತ ಲ್ಯಾಬ್ ಪರೀಕ್ಷೆಯೇ ಅಂತಿಮ.",
    },
    dashboard: {
      title: "ನೀರಿನ ಗುಣಮಟ್ಟದ ಮುಖಪುಟ",
      subtitle:
        "ನೇರ ESP32 ಸಾಧನದ ಮಾಹಿತಿ ಮತ್ತು ಅಧಿಕೃತ ಸರ್ಕಾರಿ ದಾಖಲೆಗಳ ವಿವರ (ನಿಮ್ಮ ಸ್ಥಳೀಯ ಸಮಯದಲ್ಲಿ ತೋರಿಸಲಾಗಿದೆ).",
      refresh: "ನವೀಕರಿಸಿ",
      reportConcern: "ದೂರು ಸಲ್ಲಿಸಿ",
      overallStatus: "ಒಟ್ಟಾರೆ ಸ್ಥಿತಿ",
      latestTurbidity: "ಇತ್ತೀಚಿನ ಮಬ್ಬುತನ (Turbidity)",
      latestTds: "ಇತ್ತೀಚಿನ ಕರಗಿದ ಖನಿಜಾಂಶ (TDS)",
      deviceConnectivity: "ಸಾಧನಗಳ ಸಂಪರ್ಕ",
      turbidityPlain: "ನೀರಿನ ಮಬ್ಬುತನ — ನೀರಿನಲ್ಲಿ ಕಾಣುವ ಮಣ್ಣು ಅಥವಾ ಸಣ್ಣ ಕಣಗಳ ಪ್ರಮಾಣ (NTU)",
      tdsPlain: "ನೀರಿನಲ್ಲಿ ಕರಗಿರುವ ಉಪ್ಪು ಮತ್ತು ಖನಿಜಾಂಶಗಳ ಪ್ರಮಾಣ (ppm)",
      recentAlerts: "ಇತ್ತೀಚಿನ ಎಚ್ಚರಿಕೆಗಳು",
      recentReports: "ಜನರ ಇತ್ತೀಚಿನ ದೂರುಗಳು",
      viewAll: "ಎಲ್ಲ ನೋಡಿ",
      noAlerts:
        "ಯಾವುದೇ ಎಚ್ಚರಿಕೆಗಳಿಲ್ಲ. ಸಾಧನದ ಮೌಲ್ಯ ಮಿತಿ ಮೀರಿದಾಗ ಇಲ್ಲಿ ತಾನಾಗಿಯೇ ಕಾಣಿಸುತ್ತದೆ.",
      noReports: "ಇನ್ನೂ ಯಾವುದೇ ದೂರುಗಳು ದಾಖಲಾಗಿಲ್ಲ.",
    },
    reports: {
      title: "ಸಮುದಾಯದ ನೀರಿನ ದೂರು ಸಲ್ಲಿಕೆ",
      subtitle:
        "ನಿಮ್ಮ ಬಡಾವಣೆಯ ನೀರಿನಲ್ಲಿ ಬದಲಾವಣೆ ಕಂಡರೆ ಇಲ್ಲಿ ತಿಳಿಸಿ. ಮನೆಯ ನಿಖರ ವಿಳಾಸದ ಬದಲು ಹತ್ತಿರದ ಲ್ಯಾಂಡ್‌ಮಾರ್ಕ್ ಅಥವಾ ವಾರ್ಡ್ ಹೆಸರು ಬರೆಯಿರಿ.",
      formTitle: "ಹೊಸ ದೂರು ದಾಖಲಿಸಿ",
      fieldTitle: "ದೂರಿನ ಶೀರ್ಷಿಕೆ",
      fieldTitlePlaceholder: "ಉದಾ: ಪೂರ್ವ ಬೋರ್‌ವೆಲ್ ಬಳಿ ಮಣ್ಣು ಮಿಶ್ರಿತ ನೀರು",
      fieldArea: "ಪ್ರದೇಶ / ಹತ್ತಿರದ ಗುರುತು (Landmark)",
      fieldAreaPlaceholder: "ಉದಾ: ವಾರ್ಡ್ 4 ಕಾಲುವೆ ಹತ್ತಿರ (ಮನೆ ವಿಳಾಸ ಬೇಡ)",
      fieldDate: "ಕಂಡುಬಂದ ದಿನಾಂಕ",
      fieldCategory: "ಸಮಸ್ಯೆಯ ವಿಧ",
      fieldDescription: "ವಿವರಣೆ",
      fieldDescriptionPlaceholder:
        "ನೀರಿನ ಬಣ್ಣ, ವಾಸನೆ ಅಥವಾ ಎಷ್ಟು ಹೊತ್ತು ಹೀಗಿತ್ತು ಎಂಬುದನ್ನು ಸರಳವಾಗಿ ಬರೆಯಿರಿ.",
      fieldImage: "ಫೋಟೋ ಇದ್ದರೆ ಸೇರಿಸಿ (JPEG, PNG, WebP · ಗರಿಷ್ಠ 3 MB)",
      submitBtn: "ದೂರು ಕಳುಹಿಸಿ",
      submittingBtn: "ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...",
      successOnline: "ನಿಮ್ಮ ದೂರು ಯಶಸ್ವಿಯಾಗಿ ದಾಖಲಾಗಿದೆ.",
      savedOffline:
        "ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ — ಇಂಟರ್ನೆಟ್ ಬಂದ ತಕ್ಷಣ ತಾನಾಗಿಯೇ ಸಲ್ಲಿಕೆಯಾಗುತ್ತದೆ.",
      offlinePendingBanner: "ಆಫ್‌ಲೈನ್ ದೂರು(ಗಳು) ಕಳುಹಿಸಲು ಬಾಕಿ ಇವೆ",
      syncNow: "ಈಗಲೇ ಕಳುಹಿಸಿ",
      listTitle: "ದಾಖಲಾದ ದೂರುಗಳು",
      categories: {
        "Unusual water colour": "ನೀರಿನ ಬಣ್ಣದಲ್ಲಿ ಬದಲಾವಣೆ",
        "Unusual smell": "ನೀರಿನಲ್ಲಿ ಕೆಟ್ಟ ವಾಸನೆ",
        "Visible particles": "ನೀರಿನಲ್ಲಿ ಕಣ್ಣಿಗೆ ಕಾಣುವ ಕಸ/ಕಣಗಳು",
        "Water supply concerns": "ನೀರು ಸರಬರಾಜು ತೊಂದರೆ",
        "Other environmental concerns": "ಇತರೆ ಪರಿಸರ ಸಮಸ್ಯೆಗಳು",
      },
      statuses: {
        submitted: "ಸಲ್ಲಿಕೆಯಾಗಿದೆ",
        under_review: "ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ",
        resolved: "ಪರಿಹಾರವಾಗಿದೆ",
      },
    },
    bis: {
      toggleLabel: "BIS IS 10500:2012 ಭಾರತೀಯ ಮಾನದಂಡ ತೋರಿಸಿ",
      note: "BIS IS 10500:2012 ಮಿತಿಗಳು (ಮಬ್ಬುತನ: 1 NTU ಸ್ವೀಕಾರಾರ್ಹ / 5 NTU ಗರಿಷ್ಠ; TDS: 500 ppm ಸ್ವೀಕಾರಾರ್ಹ / 2000 ppm ಗರಿಷ್ಠ) ಕೇವಲ ಮಾರ್ಗದರ್ಶನಕ್ಕಾಗಿ ಮಾತ್ರ. ಇವು ಸರಿ ಇದ್ದರೂ, ಪೂರ್ಣ ಲ್ಯಾಬ್ ಪರೀಕ್ಷೆಯಿಲ್ಲದೆ ನೀರು ಕುಡಿಯಲು ಸುರಕ್ಷಿತವೆಂದು ಖಚಿತಪಡಿಸಲಾಗದು.",
    },
    education: {
      title: "ನೀರಿನ ಪರೀಕ್ಷೆ ಮಾಹಿತಿ ಮತ್ತು ಮಿತಿಗಳು",
      subtitle:
        "ಈ ವ್ಯವಸ್ಥೆ ಏನನ್ನು ಅಳೆಯುತ್ತದೆ, ಜನರ ಸಹಭಾಗಿತ್ವ ಏಕೆ ಮುಖ್ಯ ಮತ್ತು ಇದರ ವೈಜ್ಞಾನಿಕ ಮಿತಿಗಳೇನು ಎಂಬುದರ ಸರಳ ವಿವರಣೆ.",
      turbidityTitle: "1. ಮಬ್ಬುತನ (Turbidity - NTU) ಎಂದರೇನು?",
      turbidityBody:
        "ನೀರಿನಲ್ಲಿ ತೇಲುವ ಸಣ್ಣ ಮಣ್ಣು, ಹೂಳು ಅಥವಾ ಕಸದ ಕಣಗಳಿಂದ ನೀರು ಎಷ್ಟು ಮಬ್ಬಾಗಿದೆ ಎಂಬುದನ್ನು NTU ನಲ್ಲಿ ಅಳೆಯಲಾಗುತ್ತದೆ. ಮಳೆಯ ನಂತರ ನೀರು ಮಬ್ಬಾದರೆ ತಕ್ಷಣ ಗಮನಿಸಲು ಇದು ಸಹಾಯಕ.",
      tdsTitle: "2. TDS (ppm) ಎಂದರೇನು?",
      tdsBody:
        "ನೀರಿನಲ್ಲಿ ಕರಗಿರುವ ಉಪ್ಪು ಮತ್ತು ಖನಿಜಾಂಶಗಳ ಒಟ್ಟು ಪ್ರಮಾಣವನ್ನು ppm ನಲ್ಲಿ ಅಳೆಯಲಾಗುತ್ತದೆ. ಇದರ ಮಟ್ಟ ಹಠಾತ್ ಹೆಚ್ಚಾದರೆ ನೀರಿನಲ್ಲಿ ಕರಗಿದ ಅಂಶಗಳು ಬದಲಾಗಿವೆ ಎಂದು ತಿಳಿಯುತ್ತದೆ, ಆದರೆ ಯಾವ ರಾಸಾಯನಿಕ ಎಂದು ಸೆನ್ಸರ್ ಹೇಳುವುದಿಲ್ಲ.",
      communityTitle: "3. ಜನರ ಸಹಭಾಗಿತ್ವ ಏಕೆ ಮುಖ್ಯ?",
      communityBody:
        "ಲ್ಯಾಬ್ ಪರೀಕ್ಷೆಗಳನ್ನು ಪ್ರತಿದಿನ ಮಾಡಲಾಗುವುದಿಲ್ಲ. ಬಣ್ಣ, ವಾಸನೆ ಅಥವಾ ಕಣಗಳ ಬಗ್ಗೆ ಸ್ಥಳೀಯರು ದೂರು ನೀಡಿದಾಗ, ಸಮಸ್ಯೆಯನ್ನು ಬೇಗ ಗುರುತಿಸಿ ಲ್ಯಾಬ್ ಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸಲು ಸಹಾಯವಾಗುತ್ತದೆ.",
      sensorVsLabTitle: "4. ಸೆನ್ಸರ್ ಪರೀಕ್ಷೆ ಮತ್ತು ಲ್ಯಾಬ್ ಪರೀಕ್ಷೆಯ ವ್ಯತ್ಯಾಸ",
      sensorVsLabBody:
        "ಸೆನ್ಸರ್ ಪರೀಕ್ಷೆ ತಕ್ಷಣದ ಪ್ರಾಥಮಿಕ ಎಚ್ಚರಿಕೆ ಮಾತ್ರ; ನೀರು ಕುಡಿಯಲು ಯೋಗ್ಯವೇ ಎಂಬುದನ್ನು ಅಧಿಕೃತ ಪ್ರಯೋಗಾಲಯ (Lab) ಪರೀಕ್ಷೆಯಿಂದ ಮಾತ್ರ ದೃಢಪಡಿಸಬಹುದು.",
      limitsTitle: "ವೈಜ್ಞಾನಿಕ ಮಿತಿಗಳು ಮತ್ತು ಮುಂದಿನ ಯೋಜನೆ",
      limitsLead:
        "ಜಾಡುಗೋಡದಂತಹ ಪ್ರದೇಶಗಳಲ್ಲಿ ಪರಿಸರದ ಬಗ್ಗೆ ಎಚ್ಚರಿಕೆ ಅಗತ್ಯ. ಆದರೆ EcoGene Watch ಕೇವಲ ಪ್ರಾಥಮಿಕ ಮಬ್ಬುತನ ಮತ್ತು TDS ಪರಿಶೀಲನೆಗೆ ಮಾತ್ರ:",
      limitsList: [
        "ಇದು ವಿಕಿರಣ (Radiation) ಅಥವಾ ವಿಕಿರಣಶೀಲ ಮಾಲಿನ್ಯವನ್ನು ಪತ್ತೆಹಚ್ಚುವುದಿಲ್ಲ.",
        "ಇದು ಡಿಎನ್‌ಎ ಹಾನಿ, ನಿರ್ದಿಷ್ಟ ವಿಷಕಾರಿ ರಾಸಾಯನಿಕಗಳು ಅಥವಾ ಎಲ್ಲಾ ರೋಗಾಣುಗಳನ್ನು ಪತ್ತೆಹಚ್ಚುವುದಿಲ್ಲ.",
        "ಮಬ್ಬುತನ ಮತ್ತು TDS ಅಂಕಿಅಂಶಗಳಿಂದ ಮಾತ್ರ ನೀರು ಕುಡಿಯಲು ಸುರಕ್ಷಿತ ಎಂದು ಪ್ರಮಾಣೀಕರಿಸಲಾಗದು.",
        "ಎಚ್ಚರಿಕೆ ಸಂದೇಶವು ಅಸಹಜ ಬದಲಾವಣೆಯನ್ನು ಮಾತ್ರ ಸೂಚಿಸುತ್ತದೆ, ಮಾಲಿನ್ಯ ದೃಢಪಟ್ಟಿದೆ ಎಂದಲ್ಲ.",
        "ಮುಂದಿನ ಯೋಜನೆ: ವಿಕಿರಣ ಮತ್ತು ಹೆಚ್ಚುವರಿ ರಾಸಾಯನಿಕ ಸೆನ್ಸರ್‌ಗಳನ್ನು ಮುಂದಿನ ಹಂತದಲ್ಲಿ ಸೇರಿಸಲಾಗುವುದು.",
      ],
    },
  },

  hi: {
    brandSubtitle: "सामुदायिक जल निगरानी मंच",
    nav: {
      dashboard: "डैशबोर्ड",
      monitoring: "पानी की गुणवत्ता",
      analytics: "पुराना डेटा व ग्राफ़",
      map: "जोखिम नक्शा (Map)",
      alerts: "अलर्ट और खराबी",
      reports: "जन शिकायतें",
      labRecords: "लैब रिपोर्ट",
      wqmis: "JJM WQMIS डेटा",
      devices: "ESP32 डिवाइस",
      education: "जानकारी और सीमाएं",
      admin: "एडमिन पैनल",
    },
    provenance: {
      title: "डेटा का स्रोत",
      body: "हार्डवेयर जुड़ने पर लाइव ESP32 रीडिंग (LIVE ESP32) और भारत सरकार के आधिकारिक डेटा (data.gov.in / CPCB / JJM) को अलग-अलग दिखाता है।",
    },
    status: {
      normal: "सामान्य",
      warning: "चेतावनी",
      critical: "गंभीर चेतावनी",
      online: "ऑनलाइन",
      offline: "ऑफलाइन",
      inactive: "निष्क्रिय",
      awaitingHardware: "ESP32 डिवाइस जुड़ने का इंतज़ार",
      liveEsp32: "लाइव ESP32",
      officialGov: "आधिकारिक सरकारी डेटा",
      liveTelemetryNominal: "लाइव स्थिति सामान्य है",
      warningActive: "चेतावनी सक्रिय है",
      criticalAttention: "तुरंत ध्यान देने की ज़रूरत",
    },
    disclaimer: {
      title: "शुरुआती जांच की सीमाएं:",
      body: "EcoGene Watch केवल पानी का गंदलापन (NTU) और घुले हुए नमक/खनिज (TDS ppm) की शुरुआती जांच करता है। केवल इन नंबरों से यह पक्का नहीं होता कि पानी पीने लायक है। यह रेडिएशन, DNA नुकसान या किसी खास केमिकल/बीमारी के कीटाणु की जांच नहीं करता। पीने के पानी के लिए मान्यता प्राप्त लैब टेस्ट ही मान्य है।",
    },
    dashboard: {
      title: "जल निगरानी डैशबोर्ड",
      subtitle:
        "लाइव ESP32 सेंसर डेटा और आधिकारिक सरकारी बेसलाइन डेटा (आपके स्थानीय समय के अनुसार)।",
      refresh: "ताज़ा करें",
      reportConcern: "शिकायत दर्ज करें",
      overallStatus: "कुल स्थिति",
      latestTurbidity: "ताज़ा गंदलापन (Turbidity)",
      latestTds: "ताज़ा घुले खनिज (TDS)",
      deviceConnectivity: "डिवाइस कनेक्शन",
      turbidityPlain: "पानी का गंदलापन — पानी में दिखने वाली मिट्टी या छोटे कणों की मात्रा (NTU)",
      tdsPlain: "पानी में घुले हुए नमक और खनिज की मात्रा (ppm)",
      recentAlerts: "हाल के अलर्ट और सेंसर खराबी",
      recentReports: "लोगों की हाल की शिकायतें",
      viewAll: "सभी देखें",
      noAlerts:
        "अभी कोई अलर्ट नहीं है। लाइव रीडिंग सीमा पार करने पर अलर्ट अपने आप दिखेगा।",
      noReports: "अभी तक कोई सामुदायिक शिकायत दर्ज नहीं हुई है।",
    },
    reports: {
      title: "पानी की समस्या की रिपोर्ट करें",
      subtitle:
        "अगर आपके इलाके के पानी का रंग, गंध या सप्लाई बदली हुई लगे तो यहाँ बताएं। घर का पूरा पता लिखने के बजाय मोहल्ले या किसी पहचान की जगह (Landmark) का नाम लिखें।",
      formTitle: "नई शिकायत दर्ज करें",
      fieldTitle: "समस्या का शीर्षक",
      fieldTitlePlaceholder: "जैसे: पूर्वी हैंडपंप के पास मटमैला पानी",
      fieldArea: "इलाका / पहचान की जगह (Landmark)",
      fieldAreaPlaceholder: "जैसे: वार्ड 4 नहर पुलिया के पास (घर का पता न लिखें)",
      fieldDate: "देखने की तारीख",
      fieldCategory: "समस्या का प्रकार",
      fieldDescription: "विवरण",
      fieldDescriptionPlaceholder:
        "पानी का रंग, गंध या यह समस्या कब से है, आसान शब्दों में लिखें।",
      fieldImage: "फोटो जोड़ें (वैकल्पिक: JPEG, PNG, WebP · अधिकतम 3 MB)",
      submitBtn: "रिपोर्ट भेजें",
      submittingBtn: "भेजा जा रहा है...",
      successOnline: "आपकी रिपोर्ट जांच के लिए दर्ज कर ली गई है।",
      savedOffline:
        "ऑफलाइन सेव हो गई — इंटरनेट आते ही अपने आप भेज दी जाएगी।",
      offlinePendingBanner: "ऑफलाइन रिपोर्ट भेजने के लिए बाकी हैं",
      syncNow: "अभी भेजें",
      listTitle: "दर्ज की गई रिपोर्ट्स",
      categories: {
        "Unusual water colour": "पानी का रंग अलग दिखना",
        "Unusual smell": "पानी से अजीब गंध आना",
        "Visible particles": "पानी में मिट्टी या कण दिखना",
        "Water supply concerns": "पानी की सप्लाई की समस्या",
        "Other environmental concerns": "अन्य पर्यावरणीय समस्या",
      },
      statuses: {
        submitted: "दर्ज की गई",
        under_review: "जांच जारी है",
        resolved: "समाधान हो गया",
      },
    },
    bis: {
      toggleLabel: "BIS IS 10500:2012 भारतीय मानक रेखाएं दिखाएं",
      note: "BIS IS 10500:2012 मानक (गंदलापन: 1 NTU स्वीकार्य / 5 NTU अधिकतम; TDS: 500 ppm स्वीकार्य / 2000 ppm अधिकतम) केवल तुलना के लिए हैं। इन सीमाओं के अंदर होने का मतलब यह नहीं कि बिना लैब जांच के पानी पीने योग्य है।",
    },
    education: {
      title: "जानकारी, वैज्ञानिक दायरा और सीमाएं",
      subtitle:
        "EcoGene Watch क्या मापता है, लोगों की भागीदारी क्यों ज़रूरी है, और इस शुरुआती सिस्टम की सीमाएं क्या हैं।",
      turbidityTitle: "1. गंदलापन (Turbidity - NTU) क्या है?",
      turbidityBody:
        "पानी में तैरती मिट्टी या बारीक कणों की वजह से पानी कितना धुंधला दिखता है, इसे NTU में मापा जाता है। बारिश के बाद अचानक गंदलापन बढ़ना सतर्क होने का शुरुआती संकेत है।",
      tdsTitle: "2. TDS (ppm) क्या है?",
      tdsBody:
        "पानी में घुले हुए नमक और खनिजों की कुल मात्रा को ppm में मापा जाता है। अचानक बढ़ोतरी बताती है कि घुले तत्व बदले हैं, लेकिन सेंसर यह नहीं बता सकता कि कौन सा केमिकल घुला है।",
      communityTitle: "3. समुदाय की भागीदारी क्यों ज़रूरी है?",
      communityBody:
        "लैब टेस्ट रोज़ नहीं होते। जब लोग पानी के रंग या गंध की रिपोर्ट करते हैं, तो सेंसर डेटा के साथ मिलकर समस्या को जल्दी पकड़ा जा सकता है और सही समय पर लैब जांच कराई जा सकती है।",
      sensorVsLabTitle: "4. सेंसर जांच और लैब टेस्ट में अंतर",
      sensorVsLabBody:
        "सेंसर की जांच सिर्फ शुरुआती संकेत देती है; पानी पीने लायक है या नहीं, यह पक्का करने के लिए मान्यता प्राप्त लैब टेस्ट ज़रूरी है।",
      limitsTitle: "सख्त वैज्ञानिक सीमाएं और भविष्य की योजना",
      limitsLead:
        "जादूगोड़ा जैसे संवेदनशील इलाकों में पारदर्शी निगरानी बहुत ज़रूरी है, लेकिन EcoGene Watch अभी केवल शुरुआती गंदलापन और TDS जांच उपकरण है:",
      limitsList: [
        "यह रेडिएशन या रेडियोधर्मी प्रदूषण (जादूगोड़ा या कहीं और) का पता नहीं लगाता।",
        "यह DNA नुकसान, किसी खास ज़हरीले केमिकल या सभी बैक्टीरिया की जांच नहीं करता।",
        "केवल Turbidity और TDS से पानी को पीने के लिए सुरक्षित नहीं माना जा सकता।",
        "अलर्ट का मतलब सिर्फ असामान्य बदलाव है, पक्का प्रदूषण नहीं।",
        "भविष्य की योजना: आगे के चरणों में रेडिएशन और अन्य केमिकल सेंसर जोड़े जाएंगे।",
      ],
    },
  },
};
