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
    "# EcoGene Watch water measurements. Not a replacement for certified laboratory testing.";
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

export function parseCsvTable(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '"') {
      if (quoted && input[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && ch === ",") { row.push(cell.trim()); cell = ""; }
    else if (!quoted && (ch === "\n" || ch === "\r")) {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(Boolean) && !row[0].startsWith("#")) rows.push(row);
      row = []; cell = "";
    } else cell += ch;
  }
  if (quoted) throw new Error("CSV contains an unterminated quoted field.");
  row.push(cell.trim());
  if (row.some(Boolean) && !row[0].startsWith("#")) rows.push(row);
  return rows;
}

export function parseCsvRecords(text, limit) {
  const [headers = [], ...values] = parseCsvTable(text);
  if (values.length > limit) throw new Error(`File exceeds the ${limit} row limit.`);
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
