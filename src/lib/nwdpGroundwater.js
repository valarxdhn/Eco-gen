import { createHash } from "node:crypto";

export const NWDP_SOURCE = "NWDP/CGWB";
const BASE = "https://nwdp.nwic.gov.in";
export const groundwaterDatasets = {
  level: {
    id: "3dacbc24-b45c-4ffe-8099-f69728ca711b",
    packageId: "gwl-manual-quarterly-central-ground-water-board-department",
    title: "CGWB Karnataka quarterly groundwater level (1991–2020 resource)",
  },
  quality: {
    id: "cc81aa13-9628-4f64-aab7-7b414282a9fa",
    packageId: "ground-water-quality-manual-chemical-parameters-cgwb-f-gfg",
    title: "CGWB Karnataka manual groundwater chemistry (1961–2025 resource)",
  },
};

// Separate the read scope from the ingestion keys used by existing import jobs.
export const levelResources = [
  groundwaterDatasets.level,
  { ...groundwaterDatasets.level, id:"7b76b032-99a5-4725-8a5b-125346e7aebf",
    title:"CGWB Karnataka quarterly groundwater level (2021–2025 resource)" },
];

export function groundwaterSourceLink(kind, resource=groundwaterDatasets[kind]) {
  const { packageId, id } = resource;
  return `${BASE}/dataset/${packageId}/resource/${id}`;
}

const TIME_FIELD = "Data Acquisition Time";
const LEVEL_FIELD = "Groundwater Level Quarterly Manual (meter)";
const CHEMISTRY = [
  ["Potential of Hydrogen (pH)", "pH", "pH"],
  // The CSV header confirms µS/cm for this mangled DataStore field name.
  ["Electric Conductivity (I 1/4 S/cm)", "Electrical conductivity", "µS/cm"],
  ["Total Dissolved Solids (mg/L)", "Total dissolved solids", "mg/L"],
  ["Total Alkalinity (mg/L as CaCO3)", "Total alkalinity", "mg/L as CaCO₃"],
  ["Nitrate N (mgN/L)", "Nitrate as nitrogen", "mg N/L"],
  ["Total Hardness (mgCaCO3/L)", "Total hardness", "mg/L as CaCO₃"],
  ...["Carbonate", "Bicarbonate", "Chloride", "Sulphate", "Fluoride", "Calcium", "Magnesium",
    "Sodium", "Potassium", "Arsenic", "Manganese", "Copper", "Lead", "Zinc", "Nickel",
    "Cadmium", "Chromium"].map((name) => [`${name} (mg/L)`, name, "mg/L"]),
  ...["Phosphate", "Silica", "Iron", "Uranium"].map((name) => [`${name}(mg/L)`, name, "mg/L"]),
];

const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const clean = (value) => {
  const text = String(value ?? "").trim();
  return /^(?:-|na|n\/a|null|nil)?$/i.test(text) ? null : text;
};
function numeric(value) {
  const text = clean(value);
  if (text === null || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

export function parseAcquisitionTime(value) {
  const match = String(value ?? "").trim().match(/^(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2})$/);
  if (!match) return null;
  const [, day, month, year, hour, minute] = match;
  const result = `${year}-${month}-${day}T${hour}:${minute}:00`;
  const date = new Date(`${result}Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 19) !== result) return null;
  return result;
}

export function normalizeGroundwaterRecord(raw, kind) {
  if (!raw || typeof raw !== "object" || !Object.hasOwn(groundwaterDatasets, kind)) return null;
  const station = clean(raw.Station);
  const state = clean(raw.State);
  const district = clean(raw.District);
  const block = clean(raw.Block);
  const village = clean(raw.Village);
  const agency = clean(raw.Agency);
  const observedAt = parseAcquisitionTime(raw[TIME_FIELD]);
  if (!station || state !== "Karnataka" || agency !== "CGWB" || !observedAt) return null;

  const lat = numeric(raw.Latitude);
  const lon = numeric(raw.Longitude);
  const hasCoordinates = lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  const latitude = hasCoordinates ? lat : null;
  const longitude = hasCoordinates ? lon : null;
  const stationKey = hash([agency, station, state, district, block, village].map((value) => value?.toLowerCase())
    .concat(latitude, longitude));
  const record = { station, state, district, block, village, agency, observedAt, latitude, longitude, stationKey, raw };

  if (kind === "level") {
    const level = numeric(raw[LEVEL_FIELD]);
    return level === null ? null : { ...record, level, recordKey: hash([stationKey, observedAt, level]) };
  }

  const parameters = CHEMISTRY.flatMap(([field, name, unit]) => {
    const value = numeric(raw[field]);
    return value === null || value < 0 || (name === "pH" && value > 14) ? [] : [{ name, value, unit }];
  });
  if (!parameters.length) return null;
  const unmappedFields = CHEMISTRY.filter(([field, name]) =>
    clean(raw[field]) !== null && !parameters.some((parameter) => parameter.name === name)
  ).map(([field]) => field);
  return { ...record, parameters, unmappedFields,
    recordKey: hash([stationKey, observedAt, CHEMISTRY.map(([field]) => clean(raw[field]))]) };
}

export async function fetchGroundwaterBatch(kind, { offset = 0, limit = 120, fetchImpl = fetch } = {}) {
  if (!Object.hasOwn(groundwaterDatasets, kind) || !Number.isSafeInteger(offset) || offset < 0 ||
      !Number.isInteger(limit) || limit < 1 || limit > 200) throw new Error("Invalid NWDP dataset or batch range.");
  const dataset = groundwaterDatasets[kind];
  const url = new URL("/api/3/action/datastore_search", BASE);
  url.search = new URLSearchParams({ resource_id: dataset.id, offset, limit, sort: "_id asc" });
  const response = await fetchImpl(url, {
    signal: AbortSignal.timeout(15000), redirect: "error", headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`NWDP returned HTTP ${response.status}.`);
  const { success, result } = await response.json();
  const fields = new Set(result?.fields?.map((field) => field.id));
  const measurements = kind === "level" ? [LEVEL_FIELD] : CHEMISTRY.map(([field]) => field);
  if (!success || result?.resource_id !== dataset.id || !Array.isArray(result.records) ||
      !Number.isSafeInteger(result.total) || result.total < 0 ||
      result.records.length !== Math.min(limit, Math.max(0, result.total - offset)) ||
      !["Station", "Agency", "State", TIME_FIELD, ...measurements].every((field) => fields.has(field))) {
    throw new Error("NWDP returned an unexpected resource, schema, or page.");
  }
  const records = [];
  const rejectedIds = [];
  for (const raw of result.records) {
    const record = normalizeGroundwaterRecord(raw, kind);
    if (record) records.push(record);
    else rejectedIds.push(raw?._id ?? null);
  }
  return { dataset, kind, offset, total: result.total, fetched: result.records.length, records, rejectedIds };
}
