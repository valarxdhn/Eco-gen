import { z } from "zod";

export const GovRecordNormalizedSchema = z.object({
  source_agency: z.string().min(1).max(120),
  resource_id: z.string().max(120).default(""),
  station_name: z.string().min(1).max(200),
  district: z.string().max(120).default(""),
  state: z.string().max(120).default(""),
  sample_date: z.string().datetime({ offset: true }),
  turbidity_ntu: z.number().finite().min(0).max(5000).nullable(),
  tds_ppm: z.number().finite().min(0).max(20000).nullable(),
  raw_payload: z.record(z.string(), z.unknown()).default({}),
});

function parseCsvRow(line) {
  const cells = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function toOptionalNumber(val) {
  if (val === null || val === undefined) return null;
  const str = String(val).trim();
  if (!str || str === "-" || str.toLowerCase() === "na" || str.toLowerCase() === "bdl") {
    return null;
  }
  const n = Number(str.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function toIsoDate(val) {
  if (!val) return null;
  const str = String(val).trim();
  if (/^\d{4}$/.test(str)) {
    return `${str}-01-01T00:00:00.000Z`;
  }
  const d = new Date(str);
  if (!Number.isNaN(d.getTime())) {
    return d.toISOString();
  }
  return null;
}

function pickField(obj, candidates) {
  const lowerMap = new Map(
    Object.entries(obj).map(([k, v]) => [k.trim().toLowerCase(), v])
  );
  for (const key of candidates) {
    if (lowerMap.has(key)) {
      const val = lowerMap.get(key);
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        return val;
      }
    }
  }
  return undefined;
}

export function normalizeGovRow(rawObj, { sourceAgency, resourceId = "" }) {
  const station = pickField(rawObj, [
    "station_name",
    "station",
    "location",
    "sampling_location",
    "village",
    "habitation",
    "source_location",
    "location_name",
  ]);
  const state = pickField(rawObj, ["state", "state_name"]) || "";
  const district = pickField(rawObj, ["district", "district_name"]) || "";
  const rawDate = pickField(rawObj, [
    "sample_date",
    "sampling_date",
    "date",
    "test_date",
    "tested_at",
    "recorded_at",
    "year",
  ]);

  const turbidity = toOptionalNumber(
    pickField(rawObj, ["turbidity_ntu", "turbidity", "turbidity (ntu)"])
  );
  const tds = toOptionalNumber(
    pickField(rawObj, [
      "tds_ppm",
      "tds",
      "total dissolved solids",
      "total_dissolved_solids",
      "tds (mg/l)",
      "tds (ppm)",
    ])
  );

  const isoDate = toIsoDate(rawDate);
  if (!station || !isoDate || (turbidity === null && tds === null)) {
    return null;
  }

  const parsed = GovRecordNormalizedSchema.safeParse({
    source_agency: sourceAgency,
    resource_id: resourceId,
    station_name: String(station).trim(),
    district: String(district).trim(),
    state: String(state).trim(),
    sample_date: isoDate,
    turbidity_ntu: turbidity,
    tds_ppm: tds,
    raw_payload: rawObj,
  });

  return parsed.success ? parsed.data : null;
}

/**
 * Parse official CPCB / NWIC / Jal Jeevan Mission (WQMIS) CSV text into
 * normalized government water quality records.
 *
 * @param {string} csvText
 * @param {{ sourceAgency?: string }} [opts]
 */
export function parseGovCsvText(csvText, { sourceAgency = "CPCB / NWIC / JJM WQMIS" } = {}) {
  if (typeof csvText !== "string" || !csvText.trim()) {
    return { records: [], errors: ["CSV content is empty."], totalRows: 0 };
  }

  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));

  if (lines.length < 2) {
    return {
      records: [],
      errors: ["CSV must contain a header row and at least one data row."],
      totalRows: 0,
    };
  }

  const headers = parseCsvRow(lines[0]);
  const records = [];
  const errors = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvRow(lines[i]);
    const rowObj = {};
    headers.forEach((h, idx) => {
      rowObj[h] = values[idx] ?? "";
    });
    const normalized = normalizeGovRow(rowObj, { sourceAgency });
    if (normalized) {
      records.push(normalized);
    } else {
      errors.push(`Row ${i + 1}: missing station, valid date, or turbidity/TDS value.`);
    }
  }

  return { records, errors, totalRows: lines.length - 1 };
}

/**
 * Fetch and normalize records from the official Government of India data.gov.in API.
 */
export async function fetchDataGovInRecords({
  resourceId,
  apiKey,
  limit = 50,
  sourceAgency = "data.gov.in",
  stateFilter,
  districtFilter,
}) {
  if (!apiKey) {
    throw new Error("DATA_GOV_IN_API_KEY is not configured on the server.");
  }
  if (!resourceId) {
    throw new Error("A valid data.gov.in resource_id is required.");
  }

  const url = new URL(
    `https://api.data.gov.in/resource/${encodeURIComponent(resourceId)}`
  );
  url.searchParams.set("api-key", apiKey);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", String(Math.min(200, Math.max(1, limit))));
  if (stateFilter) url.searchParams.set("filters[state_name]", stateFilter);
  if (districtFilter) url.searchParams.set("filters[district_name]", districtFilter);

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`data.gov.in responded with HTTP ${res.status}`);
  }

  const json = await res.json();
  const rawRecords = Array.isArray(json.records) ? json.records : [];
  const normalized = [];
  let skippedCount = 0;

  for (const raw of rawRecords) {
    const item = normalizeGovRow(raw, { sourceAgency, resourceId });
    if (item) normalized.push(item);
    else skippedCount++;
  }

  return {
    records: normalized,
    skippedCount,
    rawTotal: rawRecords.length,
  };
}
