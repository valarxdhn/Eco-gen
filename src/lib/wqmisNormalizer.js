import crypto from "node:crypto";

export const BIS_LIMITS = {
  ph: { acceptable: "6.5 - 8.5", permissible: "No relaxation" },
  tds: { acceptable: 500, permissible: 2000, unit: "mg/L (ppm)" },
  turbidity: { acceptable: 1, permissible: 5, unit: "NTU" },
  fluoride: { acceptable: 1.0, permissible: 1.5, unit: "mg/L" },
  nitrate: { acceptable: 45, permissible: 45, unit: "mg/L" },
  arsenic: { acceptable: 0.01, permissible: 0.05, unit: "mg/L" },
  iron: { acceptable: 0.3, permissible: 1.0, unit: "mg/L" },
  chloride: { acceptable: 250, permissible: 1000, unit: "mg/L" },
  residual_chlorine: { acceptable: 0.2, permissible: 1.0, unit: "mg/L" },
};

const FIELD_SYNONYMS = {
  state: ["state", "state name", "statename"],
  district: ["district", "district name", "districtname"],
  block: ["block", "block name", "blockname", "taluka", "taluk", "mandal", "subdistrict"],
  gram_panchayat: ["gram panchayat", "gram panchayat name", "gp", "gp name", "panchayat"],
  village: ["village", "village name", "habitation", "habitation name", "location", "station name", "station"],
  village_code: ["village code", "lgd code", "census code", "village lgd code"],
  water_source_type: ["water source type", "source type", "scheme type", "source", "water source"],
  sample_id: ["sample id", "sample no", "sample number", "lab sample id"],
  laboratory_name: ["laboratory name", "lab name", "laboratory", "lab"],
  testing_date: [
    "testing date",
    "date of testing",
    "test date",
    "sample date",
    "date",
    "tested on",
    "sampling date",
    "sample collection date",
  ],
  ph: ["ph", "p.h", "ph value"],
  tds: ["tds", "total dissolved solids", "tds ppm", "tds mg/l", "dissolved solids"],
  turbidity: ["turbidity", "turbidity ntu"],
  fluoride: ["fluoride", "f"],
  nitrate: ["nitrate", "no3"],
  arsenic: ["arsenic", "as"],
  iron: ["iron", "fe"],
  chloride: ["chloride", "cl"],
  residual_chlorine: ["residual chlorine", "free chlorine", "chlorine"],
  bacteriological_result: [
    "bacteriological result",
    "bacteriological",
    "e.coli",
    "ecoli",
    "coliform",
    "total coliform",
    "h2s",
  ],
  contamination_status: ["contamination status", "status", "result status", "contamination", "is contaminated", "ftk result", "result"],
  parameter_name: ["parameter", "parameter name", "chemical parameter", "test parameter", "contaminant", "contaminant category"],
  observed_value: ["observed value", "measured value", "value", "test value", "concentration", "reading"],
  unit: ["unit", "measurement unit"],
  acceptable_limit_col: ["acceptable limit", "bis acceptable limit"],
  permissible_limit_col: ["permissible limit", "bis permissible limit"],
};

function normalizeHeaderKey(header) {
  return String(header || "")
    .trim()
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[_\s]+/g, " ")
    .trim();
}

export function suggestColumnMapping(headers = []) {
  const mapping = {};
  for (const h of headers) {
    const exactLower = String(h).trim().toLowerCase().replace(/[_\s]+/g, " ");
    const strippedLower = normalizeHeaderKey(h);
    for (const [targetField, aliases] of Object.entries(FIELD_SYNONYMS)) {
      if (mapping[targetField]) continue;
      if (aliases.includes(exactLower) || aliases.includes(strippedLower)) {
        mapping[targetField] = h;
        break;
      }
    }
  }
  return mapping;
}

function toNullableNumber(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s === "-" || s === "--" || /^(na|n\/a|bdl|nd|null)$/i.test(s)) {
    return null;
  }
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function toNullableDate(val) {
  if (!val) return null;
  const s = String(val).trim();
  if (!s) return null;
  // Support DD/MM/YYYY or DD-MM-YYYY common in Indian gov reports
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, dd, mm, yyyy] = dmy;
    const day = `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
    const parsed = new Date(day);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day ? day : null;
  }
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    const day = d.toISOString().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s) && s !== day) return null;
    return day;
  }
  return null;
}

function classifyBacteriologicalResult(value) {
  const result = String(value ?? "").trim().toLowerCase();
  if (!result) return "unresolved";

  // Strip explicit negation before looking for positive/detected indicators so
  // phrases such as "not detected" are not treated as adverse results.
  const withoutNegatedTerms = result
    .replace(/\bnot\s+(?:detected|present|positive|found)\b/g, " ")
    .replace(/\bnon[-\s]?detectable\b/g, " ")
    .replace(/\bnot\s+negative\b/g, " ");
  if (/\b(?:positive|present|detected|found|fail(?:ed|ure)?)\b/.test(withoutNegatedTerms)) {
    return "adverse";
  }

  const negativeResult = /^(?:(?:e\.?\s*coli|(?:total )?coliforms?)\s*[:=-]?\s+)?(?:negative|absent|not\s+(?:detected|present|positive|found)|non[-\s]?detectable)$/;
  return result.split(/[|;]/).every((part) => negativeResult.test(part.trim()))
    ? "negative"
    : "unresolved";
}

function deriveContaminationStatus(norm, rawStatus) {
  const bacteriologicalStatus = classifyBacteriologicalResult(norm.bacteriological_result);
  const completeParameterPanel = [
    norm.ph, norm.tds, norm.turbidity, norm.fluoride, norm.nitrate,
    norm.arsenic, norm.iron, norm.chloride, norm.residual_chlorine,
  ].every(Number.isFinite) && bacteriologicalStatus === "negative";
  const lowerStatus = String(rawStatus || "").toLowerCase();
  const saysSafe = /^(?:safe|within(?: limits?)?|pass(?:ed)?)$/.test(lowerStatus.trim());
  if (/\b(?:contaminated|unsafe|fail(?:ed)?)\b/.test(lowerStatus.replace(/\bnot\s+contaminated\b/g, ""))) {
    return "contaminated";
  }

  if (bacteriologicalStatus === "adverse") return "contaminated";

  const exceeded =
    (norm.turbidity !== null && norm.turbidity > BIS_LIMITS.turbidity.permissible) ||
    (norm.tds !== null && norm.tds > BIS_LIMITS.tds.permissible) ||
    (norm.fluoride !== null && norm.fluoride > BIS_LIMITS.fluoride.permissible) ||
    (norm.nitrate !== null && norm.nitrate > BIS_LIMITS.nitrate.permissible) ||
    (norm.arsenic !== null && norm.arsenic > BIS_LIMITS.arsenic.permissible) ||
    (norm.iron !== null && norm.iron > BIS_LIMITS.iron.permissible) ||
    (norm.chloride !== null && norm.chloride > BIS_LIMITS.chloride.permissible) ||
    (norm.report_type === "WQ4" && norm.residual_chlorine > BIS_LIMITS.residual_chlorine.permissible) ||
    (norm.ph !== null && (norm.ph < 6.5 || norm.ph > 8.5));

  // A numeric screening flag in a partial panel is not a sample classification.
  if (exceeded) return completeParameterPanel ? "contaminated" : "unknown";
  if (completeParameterPanel && saysSafe) return "safe";

  // A partial or parameter-wise result cannot establish sample safety.
  return "unknown";
}

function mapParameterNameToField(paramName) {
  const p = String(paramName || "").trim().toLowerCase();
  if (!p) return null;
  if (p === "ph" || p.includes("p.h")) return "ph";
  if (p.includes("tds") || p.includes("dissolved solids")) return "tds";
  if (p.includes("turbidity")) return "turbidity";
  if (p.includes("fluoride") || p === "f") return "fluoride";
  if (p.includes("nitrate") || p === "no3") return "nitrate";
  if (p.includes("arsenic") || p === "as") return "arsenic";
  if (p.includes("iron") || p === "fe") return "iron";
  if (p.includes("chloride") || p === "cl") return "chloride";
  if (p.includes("residual chlorine") || p.includes("free chlorine")) return "residual_chlorine";
  return null;
}

function buildBaseRecord(rawRow, { reportType, stateFallback, columnMapping }) {
  const headers = Object.keys(rawRow || {});
  const map = columnMapping || suggestColumnMapping(headers);
  const read = (field) => {
    const col = map[field];
    if (col && rawRow[col] !== undefined) return rawRow[col];
    return rawRow[field];
  };

  const state = String(read("state") || stateFallback || "").trim();
  const district = String(read("district") || "").trim();
  const block = String(read("block") || "").trim();
  const gram_panchayat = String(read("gram_panchayat") || "").trim();
  const village = String(read("village") || "").trim();
  const village_code = String(read("village_code") || "").trim();
  const sample_id = String(read("sample_id") || "").trim();
  const rawDate = read("testing_date");
  const testing_date = toNullableDate(rawDate);
  if (String(rawDate ?? "").trim() && !testing_date) return { ok: false, error: "Invalid test date." };

  if (!state && !district && !village) {
    return { ok: false, error: "Row lacks state, district, and village identifiers." };
  }

  return {
    ok: true,
    read,
    record: {
      source: "JJM_WQMIS",
      report_type: reportType,
      state: state || "Unspecified",
      district,
      block,
      gram_panchayat,
      village,
      village_code,
      water_source_type: String(read("water_source_type") || "").trim(),
      sample_id,
      laboratory_name: String(read("laboratory_name") || "").trim(),
      testing_date,
      ph: toNullableNumber(read("ph")),
      tds: toNullableNumber(read("tds")),
      turbidity: toNullableNumber(read("turbidity")),
      fluoride: toNullableNumber(read("fluoride")),
      nitrate: toNullableNumber(read("nitrate")),
      arsenic: toNullableNumber(read("arsenic")),
      iron: toNullableNumber(read("iron")),
      chloride: toNullableNumber(read("chloride")),
      residual_chlorine: toNullableNumber(read("residual_chlorine")),
      bacteriological_result: read("bacteriological_result")
        ? String(read("bacteriological_result")).trim()
        : null,
      acceptable_limit: String(read("acceptable_limit_col") || "BIS IS 10500:2012").trim(),
      permissible_limit: String(read("permissible_limit_col") || "BIS IS 10500:2012").trim(),
      raw_data: rawRow,
    },
  };
}

function finalizeRecordId(normalized, extraSeed = "") {
  const locationIdentity = [normalized.state, normalized.district, normalized.block,
    normalized.gram_panchayat, normalized.village_code || normalized.village].join("|");
  const identitySeed = normalized.report_type === "WQ4"
    ? [normalized.report_type, locationIdentity, normalized.sample_id || "no-sample-id",
        normalized.testing_date || "no-test-date", normalized.laboratory_name || "no-lab"].join("|")
    : normalized.sample_id
      ? `${normalized.report_type}|${normalized.sample_id}|${extraSeed}`
      : `${normalized.report_type}|${locationIdentity}|${normalized.testing_date || ""}|${extraSeed}|${JSON.stringify(
          [normalized.ph, normalized.tds, normalized.turbidity, normalized.fluoride, normalized.iron]
        )}`;

  normalized.source_record_id = crypto
    .createHash("sha256")
    .update(identitySeed)
    .digest("hex")
    .slice(0, 32);
  return normalized;
}

/**
 * WQ4: Parameter-wise Laboratory Testing parser.
 * Handles both wide-table and parameter-wise (long) rows, preserving NULLs.
 */
export function parseWq4Row(rawRow, ctx = {}) {
  const base = buildBaseRecord(rawRow, { ...ctx, reportType: "WQ4" });
  if (!base.ok) return base;
  const { record, read } = base;

  const paramName = read("parameter_name");
  const observedVal = toNullableNumber(read("observed_value"));
  const targetField = mapParameterNameToField(paramName);
  if (targetField && record[targetField] === null && observedVal !== null) {
    const unit = String(read("unit") ?? "").normalize("NFKC").toLowerCase().replace(/\s/g, "");
    const concentration = !["ph", "turbidity"].includes(targetField);
    if (unit && !(targetField === "ph" ? ["ph", "na"].includes(unit) : targetField === "turbidity"
      ? unit === "ntu" : ["mg/l", "mg/litre", "μg/l", "ug/l", "ppm"].includes(unit))) {
      return { ok: false, error: "The measurement unit does not match the parameter." };
    }
    record[targetField] = concentration && ["μg/l", "ug/l"].includes(unit) ? observedVal / 1000 : observedVal;
  }

  const hasMeasuredParameter = [
    record.ph, record.tds, record.turbidity, record.fluoride, record.nitrate,
    record.arsenic, record.iron, record.chloride, record.residual_chlorine,
  ].some((value) => value !== null);
  if (!hasMeasuredParameter) {
    return { ok: false, error: "WQ4 row has no measured water-quality parameter." };
  }
  record.contamination_status = deriveContaminationStatus(record, read("contamination_status"));
  record._officialSafeClaim = String(read("contamination_status") || "");
  return { ok: true, record: finalizeRecordId(record) };
}

/** Merge WQ4 long-format parameter rows into one measured sample per stable identity. */
export function mergeWq4SampleRows(records = []) {
  const grouped = new Map();
  const measurementFields = ["ph", "tds", "turbidity", "fluoride", "nitrate", "arsenic", "iron", "chloride", "residual_chlorine"];
  for (const record of records) {
    const key = `${record.source}|${record.report_type}|${record.source_record_id}`;
    const current = grouped.get(key);
    if (!current) {
      grouped.set(key, {
        ...record,
        _conflicts: new Set(),
        _sourceRows: [record.raw_data],
        _officialSafeClaims: [record._officialSafeClaim || ""],
        _bacteriologicalResults: record.bacteriological_result ? [record.bacteriological_result] : [],
      });
      continue;
    }
    for (const field of measurementFields) {
      if (record[field] == null || current._conflicts.has(field)) continue;
      if (current[field] == null) current[field] = record[field];
      else if (current[field] !== record[field]) {
        current._conflicts.add(field);
        current[field] = null; // Never choose one of several reported values.
      }
    }
    if (record.bacteriological_result) current._bacteriologicalResults.push(record.bacteriological_result);
    if (record.contamination_status === "contaminated") current.contamination_status = "contaminated";
    current._sourceRows.push(record.raw_data);
    current._officialSafeClaims.push(record._officialSafeClaim || "");
  }
  return [...grouped.values()].map((record) => {
    const rawRows = record._sourceRows;
    const safeClaims = record._officialSafeClaims;
    const bacterialResults = [...new Set(record._bacteriologicalResults.map((result) => String(result).trim()).filter(Boolean))];
    const conflicts = [...record._conflicts].sort();
    delete record._conflicts;
    delete record._sourceRows;
    delete record._officialSafeClaims;
    delete record._bacteriologicalResults;
    delete record._officialSafeClaim;
    record.bacteriological_result = bacterialResults.length ? bacterialResults.join(" | ") : null;
    if (record.contamination_status !== "contaminated") {
      record.contamination_status = deriveContaminationStatus(record, [...new Set(safeClaims.filter(Boolean))].join(" "));
    }
    record.raw_data = { source_rows: rawRows, ...(conflicts.length ? { conflicting_fields: conflicts } : {}) };
    return record;
  });
}

/**
 * WQ5: FTK (Field Test Kit) Testing parser.
 */
export function parseWq5Row(rawRow, ctx = {}) {
  const base = buildBaseRecord(rawRow, { ...ctx, reportType: "WQ5" });
  if (!base.ok) return base;
  const { record, read } = base;
  if (!record.water_source_type) record.water_source_type = "FTK Field Test";
  record.contamination_status = deriveContaminationStatus(record, read("contamination_status"));
  return { ok: true, record: finalizeRecordId(record, "FTK") };
}

/**
 * WQ6: Contaminant-wise Village Details parser.
 * Preserves contaminant category metadata without fabricating numeric measurements.
 */
export function parseWq6Row(rawRow, ctx = {}) {
  const base = buildBaseRecord(rawRow, { ...ctx, reportType: "WQ6" });
  if (!base.ok) return base;
  const { record, read } = base;
  const contaminantCategory = String(read("parameter_name") || "").trim();
  if (contaminantCategory && !record.water_source_type) {
    record.water_source_type = `Contaminant: ${contaminantCategory}`;
  }
  const rawStatus = read("contamination_status");
  if (rawStatus) {
    record.contamination_status = deriveContaminationStatus(record, rawStatus);
  } else {
    record.contamination_status = deriveContaminationStatus(record, null);
  }
  return { ok: true, record: finalizeRecordId(record, contaminantCategory || "WQ6") };
}

/**
 * Normalize a raw WQMIS row using the report-specific parser (WQ4, WQ5, WQ6, or fallback).
 * Preserves NULL for missing parameters (never converts missing to 0).
 */
export function normalizeWqmisRow(
  rawRow,
  { reportType = "WQ4", stateFallback = "", columnMapping = null } = {}
) {
  if (reportType === "WQ4") return parseWq4Row(rawRow, { stateFallback, columnMapping });
  if (reportType === "WQ5") return parseWq5Row(rawRow, { stateFallback, columnMapping });
  if (reportType === "WQ6") return parseWq6Row(rawRow, { stateFallback, columnMapping });

  const base = buildBaseRecord(rawRow, { reportType, stateFallback, columnMapping });
  if (!base.ok) return base;
  base.record.contamination_status = deriveContaminationStatus(
    base.record,
    base.read("contamination_status")
  );
  return { ok: true, record: finalizeRecordId(base.record, reportType) };
}
