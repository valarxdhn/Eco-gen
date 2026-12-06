function tokenizeArea(text = "") {
  const stop = new Set(["near", "ward", "area", "road", "street", "water", "point", "the", "and"]);
  return String(text)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 3 && !stop.has(tok));
}

function sharesAreaToken(a, b) {
  const tokA = tokenizeArea(a);
  const tokB = new Set(tokenizeArea(b));
  return tokA.some((t) => tokB.has(t));
}

/**
 * Correlate community concern reports with sensor alerts and verified lab records
 * occurring in the same area within +/- windowHours (default 48h).
 * Never labels correlations as confirmed contamination.
 */
export function findCorrelatedIncidents({
  reports = [],
  alerts = [],
  devices = [],
  labRecords = [],
  windowHours = 48,
} = {}) {
  const deviceLocMap = new Map(
    devices.map((d) => [d.device_id, d.location || d.name || d.device_id])
  );
  const maxMs = windowHours * 3600 * 1000;
  const correlations = [];

  for (const rep of reports) {
    const repTime = Date.parse(rep.created_at || rep.concern_date || "");
    if (!Number.isFinite(repTime)) continue;

    const matchedAlerts = alerts.filter((al) => {
      const alTime = Date.parse(al.recorded_at || "");
      if (!Number.isFinite(alTime) || Math.abs(alTime - repTime) > maxMs) return false;
      const devLoc = deviceLocMap.get(al.device_id) || al.device_id;
      return sharesAreaToken(rep.area, devLoc);
    });

    const matchedLab = labRecords.filter((lab) => {
      if (!lab.verified) return false;
      const labTime = Date.parse(lab.tested_at || "");
      if (!Number.isFinite(labTime) || Math.abs(labTime - repTime) > maxMs) return false;
      return sharesAreaToken(rep.area, `${lab.lab_name} ${lab.reference_info || ""}`);
    });

    if (matchedAlerts.length > 0 || matchedLab.length > 0) {
      correlations.push({
        id: `corr-${rep.id}`,
        area: rep.area,
        report: {
          id: rep.id,
          title: rep.title,
          category: rep.category,
          date: rep.concern_date,
          status: rep.status,
        },
        matchedAlerts: matchedAlerts.map((a) => ({
          id: a.id,
          device_id: a.device_id,
          parameter: a.parameter,
          severity: a.severity,
          recorded_at: a.recorded_at,
        })),
        matchedLabCount: matchedLab.length,
        timestamp: rep.created_at || rep.concern_date,
        note: "Temporal & area co-occurrence within 48h — requires verification; does not confirm contamination.",
      });
    }
  }

  return correlations.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}
