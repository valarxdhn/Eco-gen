import { reversed } from "./sampleQuality.js";
export function point(place) {
  const values = [place?.latitude, place?.longitude];
  if (values.some((v) => v == null || String(v).trim() === "")) return null;
  const [lat, lng] = values.map(Number);
  return Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
    ? [lat, lng]
    : null;
}

export function distanceKm([a, b], [c, d]) {
  const rad = (n) => (n * Math.PI) / 180;
  const h =
    Math.sin(rad(c - a) / 2) ** 2 +
    Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function stationsFor(ground, origin) {
  const stations = new Map();
  for (const [field, dateKey] of [
    ["levels", "observed_at"],
    ["quality", "sample_collection_date"],
  ]) {
    for (const row of ground?.[field] || []) {
      const s = row.station;
      if (!s?.id) continue;
      if (!stations.has(s.id)) {
        const coords = point(s);
        stations.set(s.id, {
          ...s,
          coords,
          km: origin && coords ? distanceKm(origin, coords) : null,
          levels: [],
          quality: [],
        });
      }
      stations.get(s.id)[field].push({ ...row, day: row[dateKey] });
    }
  }
  return [...stations.values()]
    .filter((s) => !origin || (s.km !== null && s.km <= 25))
    .sort((a, b) =>
      origin
        ? a.km - b.km
        : String(a.station_name).localeCompare(String(b.station_name)),
    );
}

export function latestParameter(samples, name) {
  return samples.filter(s=>!reversed(s))
    .sort((a, b) =>
      String(b.sample_tested_date).localeCompare(String(a.sample_tested_date)),
    )
    .flatMap((sample) =>
      sample.water_quality_parameters
        .filter((p) => name.test(p.parameter_name))
        .map((parameter) => ({ sample, parameter })),
    )[0];
}

export const statusText = {
  within_acceptable: ["Within the acceptable range", "ಸ್ವೀಕಾರಾರ್ಹ ಮಿತಿಯಲ್ಲಿದೆ"],
  within_permissible: [
    "Above the acceptable limit, within the permissible limit",
    "ಸ್ವೀಕಾರಾರ್ಹ ಮಿತಿಗಿಂತ ಹೆಚ್ಚು, ಅನುಮತಿಸಲಾದ ಮಿತಿಯೊಳಗೆ",
  ],
  exceeds_limit: ["Outside the reference limit", "ಉಲ್ಲೇಖ ಮಿತಿಯ ಹೊರಗಿದೆ"],
  unknown: [
    "Reference comparison unavailable",
    "ಉಲ್ಲೇಖದೊಂದಿಗೆ ಹೋಲಿಕೆ ಲಭ್ಯವಿಲ್ಲ",
  ],
};

export function samplePlace(sample) {
  return [
    sample.locations?.village,
    sample.locations?.gram_panchayat,
    sample.locations?.block,
    sample.locations?.district,
  ]
    .filter(Boolean)
    .join(" · ");
}
