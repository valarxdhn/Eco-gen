import crypto from "node:crypto";
import { requireAdminSupabaseClient } from "./supabase.js";
import { BIS_LIMITS } from "./wqmisNormalizer.js";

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
  sampleSource,
  contaminationStatus,
  page = 1,
  limit = 25,
} = {}) {
  const admin = requireAdminSupabaseClient();
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 25));
  const start = (safePage - 1) * safeLimit;

  let query = admin
    .from("water_quality_samples")
    .select("*, locations(*)", { count: "exact" })
    .order("sample_tested_date", { ascending: false })
    .range(start, start + safeLimit - 1);
  if (sampleSource) query = query.eq("sample_source", sampleSource);
  if (contaminationStatus) query = query.eq("contamination_status", contaminationStatus);

  const { data, count, error } = await query;
  if (error) throw error;
  return { samples: data || [], total: count || 0, page: safePage, limit: safeLimit };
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
 * Best-effort relational mirror into locations, water_quality_samples, and water_quality_parameters.
 * Preserves NULL for unmeasured parameters.
 */
export async function upsertRelationalWqmisBatch(admin, normalizedRecords = []) {
  if (!admin || normalizedRecords.length === 0) return;
  const nowIso = new Date().toISOString();

  // 1. Upsert distinct locations
  const locRows = [];
  const seenLoc = new Set();
  for (const r of normalizedRecords) {
    const extId =
      r.village_code ||
      crypto
        .createHash("sha256")
        .update(`${r.state}|${r.district}|${r.block}|${r.gram_panchayat}|${r.village}`)
        .digest("hex")
        .slice(0, 24);
    const key = `${r.source}|${extId}`;
    if (!seenLoc.has(key)) {
      seenLoc.add(key);
      locRows.push({
        id: crypto.randomUUID(),
        state: r.state || "",
        district: r.district || "",
        block: r.block || "",
        gram_panchayat: r.gram_panchayat || "",
        village: r.village || "",
        source: r.source || "JJM_WQMIS",
        external_id: extId,
        updated_at: nowIso,
      });
    }
  }

  const { error: locErr } = await admin
    .from("locations")
    .upsert(locRows, { onConflict: "source,external_id", ignoreDuplicates: true });
  if (locErr) return; // Table not yet migrated; non-blocking

  const { data: storedLocs } = await admin
    .from("locations")
    .select("id, external_id")
    .in(
      "external_id",
      locRows.map((l) => l.external_id)
    );
  const locIdByExt = new Map((storedLocs || []).map((l) => [l.external_id, l.id]));

  // 2. Upsert water_quality_samples
  const sampleRows = normalizedRecords.map((r) => {
    const extId =
      r.village_code ||
      crypto
        .createHash("sha256")
        .update(`${r.state}|${r.district}|${r.block}|${r.gram_panchayat}|${r.village}`)
        .digest("hex")
        .slice(0, 24);
    const contaminatedParams = PARAM_SPECS.filter((p) => {
      const v = r[p.key];
      if (v === null || v === undefined) return false;
      return p.key === "ph" ? v < 6.5 || v > 8.5 : v > p.permissible;
    }).map((p) => p.name);

    return {
      id: crypto.randomUUID(),
      location_id: locIdByExt.get(extId) || null,
      source: r.source || "JJM_WQMIS",
      source_record_id: r.source_record_id,
      sample_id: r.sample_id || "",
      sample_source:
        r.report_type === "WQ5"
          ? "ftk"
          : r.report_type === "WQ6"
            ? "contaminant_summary"
            : "laboratory",
      laboratory_name: r.laboratory_name || "",
      sample_tested_date: r.testing_date || null,
      contamination_status: r.contamination_status || "unknown",
      contaminated_parameters: contaminatedParams,
      raw_data: r.raw_data || {},
      updated_at: nowIso,
    };
  });

  const { data: insertedSamples, error: sErr } = await admin
    .from("water_quality_samples")
    .upsert(sampleRows, { onConflict: "source,source_record_id", ignoreDuplicates: true })
    .select("id, source_record_id");
  if (sErr || !insertedSamples?.length) return;

  const sampleUuidBySourceId = new Map(insertedSamples.map((s) => [s.source_record_id, s.id]));

  // 3. Upsert water_quality_parameters (NULL preserved for missing measurements)
  const paramRows = [];
  for (const r of normalizedRecords) {
    const sampleUuid = sampleUuidBySourceId.get(r.source_record_id);
    if (!sampleUuid) continue;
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
  }

  if (paramRows.length > 0) {
    await admin
      .from("water_quality_parameters")
      .upsert(paramRows, { onConflict: "sample_id,parameter_name", ignoreDuplicates: true });
  }
}
