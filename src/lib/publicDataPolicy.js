export const PUBLIC_GOVERNMENT_PORTALS = ["dpcc", "jjm_wqmis", "cpcb", "nwic", "data.gov.in"];
export const PUBLIC_SAMPLE_SOURCES = [
  "Delhi Pollution Control Committee Water Laboratory", "JJM_WQMIS", "NWDP/CGWB",
];
export const PUBLIC_ALERT_TYPES = ["threshold_crossing", "sudden_spike", "unusual_variation"];
export const PUBLIC_REPORT_CATEGORIES = [
  "Unusual water colour", "Unusual smell", "Visible particles", "Water supply concerns",
  "Other environmental concerns",
];

export function publicAlert(row) {
  if (row.publicly_approved !== true || !PUBLIC_ALERT_TYPES.includes(row.alert_type)) return null;
  return {
    id: row.id,
    severity: row.severity,
    alert_type: row.alert_type,
    status: row.status,
    recorded_at: row.recorded_at,
    explanation: "An administrator approved this water-quality alert for public display.",
  };
}

export function publicReport(row) {
  if (row.publicly_approved !== true || row.status !== "resolved" ||
      !PUBLIC_REPORT_CATEGORIES.includes(row.category)) return null;
  return {
    id: row.id,
    title: row.category,
    category: row.category,
    status: row.status,
    concern_date: row.concern_date?.slice(0, 7),
    description: "An administrator approved this resolved community concern for public display.",
  };
}

export function publicWqmisSync(sync) {
  if (!sync) return null;
  const { report_type, state, status, records_imported, duplicates_skipped, synced_at } = sync;
  return { report_type, state, status, records_imported, duplicates_skipped, synced_at };
}
