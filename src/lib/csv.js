import {reversed} from "./sampleQuality.js";
function escapeCsvCell(value) {
  const raw = value == null ? "" : String(value);
  const str = typeof value === "string" && /^[\s]*[=+@-]/.test(raw) ? "'" + raw : raw;
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Build a CSV export string for Live ESP32 and/or Official Government water records
 * with units, source/device ID, UTC ISO-8601 timestamps, and explicit attribution.
 *
 * @param {Array<Object>} rows
 * @returns {string}
 */
export function buildReadingsCsv(rows = []) {
  const disclaimer =
    "# EcoGene water measurements. Not a replacement for certified laboratory testing.";
  const headers = [
    "source_or_device_id",
    "recorded_at_utc",
    "turbidity_ntu",
    "turbidity_unit",
    "tds_ppm",
    "tds_unit",
    "data_source",
    "agency_or_location",
    "state",
    "district",
    "village",
  ];

  const csvRows = rows.map((r) => {
    const isGov = r.data_source === "OFFICIAL_GOV_DATA" || Boolean(r.source_agency);
    const ts = r.recorded_at || r.sample_date;
    return [
      isGov ? r.resource_id || r.source_agency : r.device_id,
      ts && Number.isFinite(Date.parse(ts)) ? new Date(ts).toISOString() : "",
      r.turbidity_ntu ?? "",
      "NTU",
      r.tds_ppm ?? "",
      "ppm",
      isGov ? "OFFICIAL_GOV_DATA" : "LIVE_ESP32",
      isGov
        ? `${r.source_agency} — ${r.station_name}${r.state ? `, ${r.state}` : ""}`
        : r.device_id,
      r.state,
      r.district,
      r.village,
    ];
  });

  return [
    disclaimer,
    headers.join(","),
    ...csvRows.map((row) => row.map(escapeCsvCell).join(",")),
  ].join("\n");
}

export function parseCsvTable(text, maxRecords = Infinity) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  let quotedFirstField = false;
  const finishRow = () => {
    row.push(cell.trim());
    if (row.some(Boolean) && (quotedFirstField || !row[0].startsWith("#"))) {
      if (rows.length > maxRecords) throw new Error(`File exceeds the ${maxRecords} row limit.`);
      rows.push(row);
    }
    row = [];
    cell = "";
    quotedFirstField = false;
  };
  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '"') {
      if (quoted && input[i + 1] === '"') { cell += '"'; i++; }
      else {
        if (!quoted && !row.length && !cell.trim()) quotedFirstField = true;
        quoted = !quoted;
      }
    } else if (!quoted && ch === ",") { row.push(cell.trim()); cell = ""; }
    else if (!quoted && (ch === "\n" || ch === "\r")) {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      finishRow();
    } else cell += ch;
  }
  if (quoted) throw new Error("CSV contains an unterminated quoted field.");
  finishRow();
  return rows;
}

export function parseCsvRecords(text, limit) {
  const [headers = [], ...values] = parseCsvTable(text, limit);
  if (!values.length) return { headers: [], rows: [] };
  if (headers.some(header => !header) || new Set(headers.map(header => header.toLowerCase())).size !== headers.length) {
    throw new Error("CSV column names must be non-empty and unique.");
  }
  const rows = values.map((row, index) => {
    if (row.length > headers.length) throw new Error(`CSV record ${index + 1} contains more fields than the header.`);
    return Object.fromEntries(headers.map((header, column) => [header, row[column] ?? ""]));
  });
  return { headers, rows };
}

export function sampleCsv(samples,filters='',retrieved='',version='') {
  const rows=[["sample_id","source","method","district","block","village","collection_date","reported_test_date","date_conflict","parameter","value","unit","status","filters","retrieved_utc","cohort_sha256","dataset","source_status","reference_assessment"]];
  for (const sample of samples) {
    const place=sample.locations || sample.location || {};
    const fields=[sample.sample_id,sample.source_url,sample.sample_source,place.district,place.block,place.village,
      sample.sample_collection_date,sample.sample_tested_date,reversed(sample)?"yes":"no"];
    for (const p of sample.water_quality_parameters) {
      const complete=Number.isFinite(p.measured_value) && p.unit?.trim() && p.parameter_name?.trim();
      rows.push([...fields,p.parameter_name,complete?p.measured_value:"",p.unit,complete?"measured":"unavailable",filters,retrieved,version,sample.source,p.result_status,"not independently assessed"]);
    }
    for (const p of sample.unavailable_parameters || []) rows.push([...fields,p.name,"","","missing "+p.reason,filters,retrieved,version,sample.source,"","unavailable"]);
  }
  return rows.map(row=>row.map(escapeCsvCell).join(",")).join("\r\n");
}
