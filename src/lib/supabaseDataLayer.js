import { samplePanel } from "./sampleQuality.js";
import crypto from "node:crypto";
import { requireAdminSupabaseClient } from "./supabase.js";
import { BIS_LIMITS } from "./wqmisNormalizer.js";
import { scopeKarnatakaQuery } from "./karnatakaScope.js";

function wqmisLocationKey(record) {
  return record.village_code || crypto.createHash("sha256")
    .update(`${record.state}|${record.district}|${record.block}|${record.gram_panchayat}|${record.village}`)
    .digest("hex").slice(0, 24);
}

function sameDistrict(left, right) {
  return left.state?.trim().toLowerCase() === right.state?.trim().toLowerCase() &&
    left.district?.trim().toLowerCase() === right.district?.trim().toLowerCase();
}

const PARAM_SPECS = [
  { key: "ph", name: "pH", unit: "pH", acceptable: 6.5, permissible: 8.5 },
  { key: "tds", name: "TDS", unit: "mg/L", acceptable: BIS_LIMITS.tds.acceptable, permissible: BIS_LIMITS.tds.permissible },
  { key: "turbidity", name: "Turbidity", unit: "NTU", acceptable: BIS_LIMITS.turbidity.acceptable, permissible: BIS_LIMITS.turbidity.permissible },
  { key: "fluoride", name: "Fluoride", unit: "mg/L", acceptable: BIS_LIMITS.fluoride.acceptable, permissible: BIS_LIMITS.fluoride.permissible },
  { key: "nitrate", name: "Nitrate", unit: "mg/L", acceptable: BIS_LIMITS.nitrate.acceptable, permissible: BIS_LIMITS.nitrate.permissible },
  { key: "arsenic", name: "Arsenic", unit: "mg/L", acceptable: BIS_LIMITS.arsenic.acceptable, permissible: BIS_LIMITS.arsenic.permissible },
  { key: "iron", name: "Iron", unit: "mg/L", acceptable: BIS_LIMITS.iron.acceptable, permissible: BIS_LIMITS.iron.permissible },
  { key: "chloride", name: "Chloride", unit: "mg/L", acceptable: BIS_LIMITS.chloride.acceptable, permissible: BIS_LIMITS.chloride.permissible },
];

const GOVERNMENT_PARAMETER_SPECS = [
  { name: "pH", key: ["pH", "ph"], unit: "pH", acceptable: 6.5, permissible: 8.5, kind: "ph" },
  { name: "TDS", key: ["tds_ppm", "TDS (mg/l)", "TDS", "tds"], unit: "mg/L", acceptable: 500, permissible: 2000 },
  { name: "Turbidity", key: ["turbidity_ntu", "turbidity (NTU)", "Turbidity"], unit: "NTU", acceptable: 1, permissible: 5 },
];

function rawValue(payload, keys) {
  for (const key of keys) {
    if (payload && payload[key] !== undefined && payload[key] !== null) return payload[key];
  }
  return null;
}

function nullableMeasuredNumber(value) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const text = String(value).trim();
  if (/^(nil|n\.a\.?|na|n\/a|bdl|nd|-)$/i.test(text)) return null;
  const number = Number(text.replace(/,/g, ""));
  return Number.isFinite(number) ? number : null;
}

/** Map independently verified government rows into the relational sample graph. */
export async function upsertRelationalGovBatch(admin, records = []) {
  if (!admin) throw new Error("A privileged Supabase client is required for government data mapping.");
  if (!records.length) return { locations: 0, samples: 0, parameters: 0 };
  if (records.some(row => !row.id)) throw new Error("Government records must be read back before sample mapping.");

  const now = new Date().toISOString();
  const locations = [...new Map(records.map((record) => {
    const externalId = crypto.createHash("sha256")
      .update(`${record.source_agency}|${record.station_name}`)
      .digest("hex").slice(0, 32);
    return [`${record.source_agency}|${externalId}`, {
      id: crypto.randomUUID(),
      state: record.state || "",
      district: record.district || "",
      station_name: record.station_name,
      source: record.source_agency,
      external_id: externalId,
      updated_at: now,
    }];
  })).values()];
  const { error: locationWriteError } = await admin.from("locations")
    .upsert(locations, { onConflict: "source,external_id", ignoreDuplicates: true });
  if (locationWriteError) throw new Error(`Government location mapping failed: ${locationWriteError.message}`);

  const locationSources = [...new Set(locations.map((location) => location.source))];
  const locationIdByKey = new Map();
  for (const source of locationSources) {
    const externalIds = locations.filter((location) => location.source === source).map((location) => location.external_id);
    const { data, error } = await admin.from("locations")
      .select("id, source, external_id")
      .eq("source", source)
      .in("external_id", externalIds);
    if (error) throw new Error(`Government location resolution failed: ${error.message}`);
    for (const location of data || []) locationIdByKey.set(`${location.source}|${location.external_id}`, location.id);
  }
  const externalIdByStation = new Map(locations.map((location) => [`${location.source}|${location.station_name}`, location.external_id]));
  const samples = records.map((record) => {
    const externalId = externalIdByStation.get(`${record.source_agency}|${record.station_name}`);
    const locationId = locationIdByKey.get(`${record.source_agency}|${externalId}`);
    if (!locationId) throw new Error(`No saved location ID for ${record.source_agency}/${record.station_name}.`);
    return {
      id: crypto.randomUUID(),
      location_id: locationId,
      source: record.source_agency,
      source_record_id: `gov-water-record:${record.id}`,
      sample_id: record.sample_id || "",
      sample_source: "government_csv",
      sample_tested_date: new Date(record.sample_date).toISOString().slice(0, 10),
      contamination_status: "unknown",
      contaminated_parameters: [],
      raw_data: { gov_water_record_id: record.id, raw_payload: record.raw_payload || {}, raw_parameters: record.raw_parameters || {} },
      updated_at: now,
    };
  });
  const { error: sampleWriteError } = await admin.from("water_quality_samples")
    .upsert(samples, { onConflict: "source,source_record_id", ignoreDuplicates: true });
  if (sampleWriteError) throw new Error(`Government sample mapping failed: ${sampleWriteError.message}`);

  const sampleSources = [...new Set(samples.map((sample) => sample.source))];
  const sampleIds = new Map();
  for (const source of sampleSources) {
    const ids = samples.filter((sample) => sample.source === source).map((sample) => sample.source_record_id);
    const { data, error } = await admin.from("water_quality_samples")
      .select("id, source, source_record_id")
      .eq("source", source)
      .in("source_record_id", ids);
    if (error) throw new Error(`Government sample ID resolution failed: ${error.message}`);
    for (const sample of data || []) sampleIds.set(`${sample.source}|${sample.source_record_id}`, sample.id);
  }
  const parameters = [];
  for (const record of records) {
    const payload = { ...(record.raw_payload || {}), ...(record.raw_parameters || {}) };
    const sampleId = sampleIds.get(`${record.source_agency}|gov-water-record:${record.id}`);
    if (!sampleId) throw new Error(`No relational sample found for government record ${record.id}.`);
    for (const spec of GOVERNMENT_PARAMETER_SPECS) {
      const measured = nullableMeasuredNumber(rawValue(payload, spec.key));
      let resultStatus = "unknown";
      if (measured !== null) {
        resultStatus = spec.kind === "ph"
          ? measured >= 6.5 && measured <= 8.5 ? "within_acceptable" : "exceeds_limit"
          : measured <= spec.acceptable ? "within_acceptable"
            : measured <= spec.permissible ? "within_permissible" : "exceeds_limit";
      }
      parameters.push({
        id: crypto.randomUUID(), sample_id: sampleId, parameter_name: spec.name,
        measured_value: measured, unit: spec.unit, acceptable_limit: spec.acceptable,
        permissible_limit: spec.permissible, result_status: resultStatus,
      });
    }
  }
  const { error: parameterWriteError } = await admin.from("water_quality_parameters")
    .upsert(parameters, { onConflict: "sample_id,parameter_name", ignoreDuplicates: true });
  if (parameterWriteError) throw new Error(`Government parameter mapping failed: ${parameterWriteError.message}`);
  return { locations: locations.length, samples: samples.length, parameters: parameters.length };
}

export async function fetchLocations({ state, district, village, page = 1, limit = 50 } = {}) {
  const admin = requireAdminSupabaseClient();
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
  const start = (safePage - 1) * safeLimit;

  let query = admin
    .from("locations")
    .select("*", { count: "exact" })
    .order("state", { ascending: true })
    .order("district", { ascending: true })
    .range(start, start + safeLimit - 1);
  if (state) query = query.ilike("state", `%${state}%`);
  if (district) query = query.ilike("district", `%${district}%`);
  if (village) query = query.ilike("village", `%${village}%`);

  const { data, count, error } = await query;
  if (error) throw error;
  return { locations: data || [], total: count || 0, page: safePage, limit: safeLimit };
}

export async function fetchWaterQualitySamples({
  sample,
  sampleSource,
  contaminationStatus,
  district,
  block,
  village,
  from,
  to,
  page = 1,
  limit = 25,
  publicOnly = false,
  signal,
} = {}) {
  const admin = requireAdminSupabaseClient();
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 25));
  const start = (safePage - 1) * safeLimit;

  let query = admin
    .from("water_quality_samples")
    .select(publicOnly
      ? "id,sample_id,source,source_record_id,sample_source,laboratory_name,sample_collection_date,sample_tested_date,locations!inner(station_name,state,district,block,gram_panchayat,village),water_quality_parameters!inner(id,parameter_name,unit,measured_value,acceptable_limit,permissible_limit,result_status),panel:water_quality_parameters(parameter_name,measured_value,unit)"
      : "*, locations(*), water_quality_parameters(*)", { count: "exact" })
    .order(publicOnly ? "sample_tested_date" : "sample_collection_date", { ascending: false, nullsFirst: false })
    .order("id");
  if (sample) query = query.eq("sample_id", sample);
  if (sampleSource) query = query.eq("sample_source", sampleSource);
  if (publicOnly) {
    query = scopeKarnatakaQuery(query, { district, relation: "locations" })
      .eq("source", "JJM_WQMIS").in("sample_source", ["laboratory", "ftk"])
      .not("sample_id", "is", null).neq("sample_id", "").not("sample_tested_date", "is", null)
      .not("water_quality_parameters.measured_value", "is", null)
      .not("water_quality_parameters.unit", "is", null).neq("water_quality_parameters.unit", "");
  }
  for (const [field, value] of Object.entries({ block, village })) {
    if (value) query = query.ilike("locations." + field, value.replace(/[\\%_*]/g, "\\$&"));
  }
  if (from) query = query.gte("sample_tested_date", from.slice(0, 10));
  if (to) query = query.lte("sample_tested_date", to.slice(0, 10));
  if (contaminationStatus) query = query.eq("contamination_status", contaminationStatus);

  if (signal || publicOnly) query = query.abortSignal(signal || AbortSignal.timeout(9000));
  const { data, count, error } = await query.range(start, start + safeLimit - 1);
  if (error) throw error;
  const samples = publicOnly ? (data || []).map(({ source_record_id, ...row }) => ({
    ...samplePanel(row),
    source_url: "https://ejalshakti.gov.in/WQMIS/Report/" + (
      source_record_id?.startsWith("l2:") ? "Labtesting_source_deleivery" :
      source_record_id?.startsWith("wq2:") ? "Report_remedial" :
      row.sample_source === "ftk" ? "rpt_ftk_testing_village" : "../"
    ),
  })) : data || [];
  return { samples, total: count || 0, page: safePage, limit: safeLimit };
}

export async function fetchParameterResults({ sampleId, parameterName, page = 1, limit = 50 } = {}) {
  const admin = requireAdminSupabaseClient();
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
  const start = (safePage - 1) * safeLimit;

  let query = admin
    .from("water_quality_parameters")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(start, start + safeLimit - 1);
  if (sampleId) query = query.eq("sample_id", sampleId);
  if (parameterName) query = query.ilike("parameter_name", `%${parameterName}%`);

  const { data, count, error } = await query;
  if (error) throw error;
  return { parameters: data || [], total: count || 0, page: safePage, limit: safeLimit };
}

export async function fetchIotReadings({ deviceId, from, to, page = 1, limit = 50 } = {}) {
  const admin = requireAdminSupabaseClient();
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
  const start = (safePage - 1) * safeLimit;

  let query = admin
    .from("iot_sensor_readings")
    .select("*", { count: "exact" })
    .order("recorded_at", { ascending: false })
    .range(start, start + safeLimit - 1);
  if (deviceId) query = query.eq("device_id", deviceId);
  if (from) query = query.gte("recorded_at", from);
  if (to) query = query.lte("recorded_at", to);

  const { data, count, error } = await query;
  if (error) throw error;
  return { readings: data || [], total: count || 0, page: safePage, limit: safeLimit };
}

export async function fetchWaterInfrastructure({ infrastructureType, page = 1, limit = 100 } = {}) {
  const admin = requireAdminSupabaseClient();
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(500, Math.max(1, Number(limit) || 100));
  const start = (safePage - 1) * safeLimit;

  let query = admin
    .from("water_infrastructure")
    .select("*, locations(*)", { count: "exact" })
    .order("last_verified_at", { ascending: false })
    .range(start, start + safeLimit - 1);
  if (infrastructureType) query = query.eq("infrastructure_type", infrastructureType);

  const { data, count, error } = await query;
  if (error) throw error;
  return { infrastructure: data || [], total: count || 0, page: safePage, limit: safeLimit };
}

export async function fetchContaminatedSamples({ page = 1, limit = 50 } = {}) {
  return fetchWaterQualitySamples({ contaminationStatus: "contaminated", page, limit });
}

export async function fetchDistrictStatistics({ state } = {}) {
  const admin = requireAdminSupabaseClient();
  let query = admin
    .from("wqmis_normalized_records")
    .select("state, district, contamination_status, report_type")
    .limit(10000);
  if (state) query = query.ilike("state", `%${state}%`);
  const { data, error } = await query;
  if (error) throw error;

  const map = new Map();
  for (const r of data || []) {
    const key = `${r.state || ""}|${r.district || "Unspecified"}`;
    if (!map.has(key)) {
      map.set(key, {
        state: r.state || "",
        district: r.district || "Unspecified",
        samples: 0,
        contaminated: 0,
        safe: 0,
      });
    }
    const row = map.get(key);
    row.samples++;
    if (r.contamination_status === "contaminated") row.contaminated++;
    if (r.contamination_status === "safe") row.safe++;
  }
  return Array.from(map.values());
}

export async function fetchVillageStatistics({ state, district } = {}) {
  const admin = requireAdminSupabaseClient();
  let query = admin
    .from("wqmis_normalized_records")
    .select("state, district, village, village_code, contamination_status")
    .limit(10000);
  if (state) query = query.ilike("state", `%${state}%`);
  if (district) query = query.ilike("district", `%${district}%`);
  const { data, error } = await query;
  if (error) throw error;

  const map = new Map();
  for (const r of data || []) {
    if (!r.village) continue;
    const key = `${r.state}|${r.district}|${r.village_code || r.village}`;
    if (!map.has(key)) {
      map.set(key, {
        state: r.state,
        district: r.district,
        village: r.village,
        village_code: r.village_code || "",
        samples: 0,
        contaminated: 0,
      });
    }
    const row = map.get(key);
    row.samples++;
    if (r.contamination_status === "contaminated") row.contaminated++;
  }
  return Array.from(map.values());
}

export async function fetchSyncLogs({ limit = 25 } = {}) {
  const admin = requireAdminSupabaseClient();
  const { data, error } = await admin
    .from("sync_logs")
    .select("*")
    .order("synced_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

/**
 * Idempotently mirrors WQMIS samples into relational tables. Each stage is
 * checked and failures are thrown so callers cannot report a complete import.
 * The REST API does not provide a multi-table transaction; reruns repair a
 * partially completed batch by resolving all persisted IDs before proceeding.
 */
export function isWqmisMeasurement(record) {
  if (!["WQ2", "WQ4", "WQ5", "L2"].includes(record.report_type) || !record.sample_id?.trim() ||
      !record.state?.trim() || !record.district?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(record.testing_date)) return false;
  const date = new Date(`${record.testing_date}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === record.testing_date &&
    (PARAM_SPECS.some(parameter => Number.isFinite(record[parameter.key])) ||
      (Array.isArray(record.additional_parameters) && record.additional_parameters.some(parameter => Number.isFinite(parameter.numericValue))));
}

export async function upsertRelationalWqmisBatch(admin, normalizedRecords = []) {
  if (!admin) throw new Error("A privileged Supabase client is required for relational persistence.");
  normalizedRecords = normalizedRecords.filter(isWqmisMeasurement);
  if (normalizedRecords.length === 0) return { locations: 0, samples: 0, parameters: 0 };
  for (const record of normalizedRecords) {
    if (!record.source || !record.report_type || !record.source_record_id) {
      throw new Error("Relational persistence requires source, report type, and stable source record ID.");
    }
  }
  const nowIso = new Date().toISOString();

  // 1. Upsert distinct locations
  const locRows = [];
  const seenLoc = new Map();
  for (const r of normalizedRecords) {
    const extId = wqmisLocationKey(r);
    const key = `${r.source}|${extId}`;
    const prior = seenLoc.get(key);
    if (prior && !sameDistrict(prior, r)) {
      throw new Error(`WQMIS location ${extId} was reported in conflicting states or districts.`);
    }
    if (!prior) {
      seenLoc.set(key, r);
      locRows.push({
        id: crypto.randomUUID(),
        state: r.state || "",
        district: r.district || "",
        block: r.block || "",
        gram_panchayat: r.gram_panchayat || "",
        village: r.village || "",
        latitude: r.latitude ?? null,
        longitude: r.longitude ?? null,
        source: r.source || "JJM_WQMIS",
        external_id: extId,
        updated_at: nowIso,
      });
    }
  }

  const { error: locErr } = await admin
    .from("locations")
    .upsert(locRows, { onConflict: "source,external_id", ignoreDuplicates: true });
  if (locErr) throw new Error(`Location persistence failed: ${locErr.message}`);

  const locationSources = [...new Set(locRows.map((row) => row.source))];
  const locationIdsBySource = new Map();
  for (const source of locationSources) {
    const externalIds = locRows.filter((row) => row.source === source).map((row) => row.external_id);
    const { data: storedLocs, error: locationReadError } = await admin
    .from("locations")
      .select("id, external_id, source, state, district")
      .eq("source", source)
      .in("external_id", externalIds);
    if (locationReadError) throw new Error(`Location resolution failed: ${locationReadError.message}`);
    for (const location of storedLocs || []) {
      locationIdsBySource.set(`${location.source}|${location.external_id}`, location);
    }
  }
  for (const location of locRows) {
    const stored = locationIdsBySource.get(`${location.source}|${location.external_id}`);
    if (!stored || !sameDistrict(stored, location)) {
      throw new Error(`Stored location does not match the source geography for ${location.external_id}.`);
    }
  }

  // 2. Upsert water_quality_samples
  const sampleRows = normalizedRecords.map((r) => {
    const extId = wqmisLocationKey(r);
    const contaminatedParams = PARAM_SPECS.filter((p) => {
      const v = r[p.key];
      if (v === null || v === undefined) return false;
      return p.key === "ph" ? v < 6.5 || v > 8.5 : v > p.permissible;
    }).map((p) => p.name);

    return {
      id: crypto.randomUUID(),
      location_id: locationIdsBySource.get(`${r.source || "JJM_WQMIS"}|${extId}`).id,
      source: r.source || "JJM_WQMIS",
      source_record_id: r.source_record_id,
      sample_id: r.sample_id || "",
      sample_source: r.report_type === "WQ5" ? "ftk" : "laboratory",
      laboratory_name: r.laboratory_name || "",
      sample_collection_date: r.sample_collection_date || null,
      sample_tested_date: r.testing_date || null,
      financial_year: r.financial_year || "",
      contamination_status: r.contamination_status || "unknown",
      contaminated_parameters: contaminatedParams,
      remarks: r.remedial_action_remarks || "",
      raw_data: r.raw_data || {},
      updated_at: nowIso,
    };
  });

  const { error: sErr } = await admin
    .from("water_quality_samples")
    .upsert(sampleRows, { onConflict: "source,source_record_id", ignoreDuplicates: true });
  if (sErr) throw new Error(`Sample persistence failed: ${sErr.message}`);

  const sampleSources = [...new Set(sampleRows.map((row) => row.source))];
  const sampleIdsBySourceId = new Map();
  for (const source of sampleSources) {
    const sourceRecordIds = sampleRows.filter((row) => row.source === source).map((row) => row.source_record_id);
    const { data: storedSamples, error: sampleReadError } = await admin
      .from("water_quality_samples")
      .select("id, source_record_id, sample_id, location_id, sample_tested_date")
      .eq("source", source)
      .in("source_record_id", sourceRecordIds);
    if (sampleReadError) throw new Error(`Sample ID resolution failed: ${sampleReadError.message}`);
    for (const sample of storedSamples || []) sampleIdsBySourceId.set(`${source}|${sample.source_record_id}`, sample);
  }
  for (const sample of sampleRows) {
    const stored = sampleIdsBySourceId.get(`${sample.source}|${sample.source_record_id}`);
    if (!stored || stored.sample_id !== sample.sample_id || stored.sample_tested_date !== sample.sample_tested_date ||
        stored.location_id !== sample.location_id) {
      throw new Error(`Stored sample does not match ${sample.source_record_id}.`);
    }
  }

  // 3. Upsert water_quality_parameters (NULL preserved for missing measurements)
  const paramRows = [];
  for (const r of normalizedRecords) {
    const sampleUuid = sampleIdsBySourceId.get(`${r.source || "JJM_WQMIS"}|${r.source_record_id}`).id;
    const seenParamNames = new Set();
    for (const p of PARAM_SPECS) {
      const val = r[p.key] ?? null;
      let resultStatus = "unknown";
      if (val !== null) {
        if (p.key === "ph") {
          resultStatus = val >= 6.5 && val <= 8.5 ? "within_acceptable" : "exceeds_limit";
        } else if (val <= p.acceptable) {
          resultStatus = "within_acceptable";
        } else if (val <= p.permissible) {
          resultStatus = "within_permissible";
        } else {
          resultStatus = "exceeds_limit";
        }
      }
      seenParamNames.add(p.name.toLowerCase());
      paramRows.push({
        id: crypto.randomUUID(),
        sample_id: sampleUuid,
        parameter_name: p.name,
        measured_value: val,
        unit: p.unit,
        acceptable_limit: p.acceptable,
        permissible_limit: p.permissible,
        result_status: resultStatus,
      });
    }
    if (Array.isArray(r.additional_parameters)) {
      for (const extra of r.additional_parameters) {
        const cleanName = String(extra?.name || "").trim();
        if (!cleanName || seenParamNames.has(cleanName.toLowerCase())) continue;
        // Skip core aliases already stored above
        const lower = cleanName.toLowerCase();
        if (
          lower === "ph" || lower.startsWith("tds") || lower.startsWith("turbidity") ||
          lower.startsWith("fluoride") || lower.startsWith("nitrate") || lower.startsWith("arsenic") ||
          lower.startsWith("iron") || lower.startsWith("chloride")
        ) continue;
        seenParamNames.add(lower);
        paramRows.push({
          id: crypto.randomUUID(),
          sample_id: sampleUuid,
          parameter_name: cleanName,
          measured_value: extra.numericValue ?? null,
          unit: String(extra.unit || ""),
          acceptable_limit: null,
          permissible_limit: null,
          result_status: "unknown",
        });
      }
    }
  }

  if (paramRows.length > 0) {
    const { error: parameterError } = await admin
      .from("water_quality_parameters")
      .upsert(paramRows, { onConflict: "sample_id,parameter_name", ignoreDuplicates: true });
    if (parameterError) throw new Error(`Parameter persistence failed: ${parameterError.message}`);
    const sampleIds = [...new Set(paramRows.map(row => row.sample_id))];
    const parameterKey = row => JSON.stringify([row.sample_id, row.parameter_name]);
    const actual = new Map();
    for (let offset = 0; offset < sampleIds.length; offset += 10) {
      const { data, error } = await admin.from("water_quality_parameters")
        .select("sample_id,parameter_name,measured_value,unit").in("sample_id", sampleIds.slice(offset, offset + 10));
      if (error) throw error;
      for (const row of data || []) actual.set(parameterKey(row), row);
    }
    if (paramRows.some(row => {
      const stored = actual.get(parameterKey(row));
      return !stored || stored.measured_value !== row.measured_value || stored.unit !== row.unit;
    })) throw new Error("Stored WQMIS parameter values did not match the import.");
  }
  return {
    locations: locRows.length,
    samples: sampleRows.length,
    parameters: paramRows.length,
  };
}
