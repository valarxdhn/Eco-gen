import crypto from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { createAdminSupabaseClient, requireAdminSupabaseClient, publicReadClient, isSupabaseConfigured, isDemoDataMode, hashApiKey } from "./supabase.js";
import { getDemoStore, saveDemoStore } from "./demoStore.js";
import {
  demoDevices,
  demoReadings,
  demoGovernmentRecords,
  demoAlerts,
  demoCommunityReports,
  demoLaboratoryRecords,
  demoSettings,
  demoAuditLogs,
} from "../data/demo/index.js";
import { computeEffectiveDeviceStatus } from "./deviceStatus.js";
import { applyAlertCooldown, evaluateReadingAnomalies } from "./anomaly.js";
import { dispatchCriticalNotification } from "./notifications.js";
import { upsertRelationalGovBatch } from "./supabaseDataLayer.js";
import { measureSupabaseRequest } from "./performance.js";
import {
  PUBLIC_GOVERNMENT_PORTALS,
} from "./publicDataPolicy.js";
import { dayAfter, inKarnataka, invalidPublicFilter, publicDateRange, publicPagination, scopeKarnatakaQuery } from "./karnatakaScope.js";

function sanitizeDevice(device) {
  if (!device) return null;
  const { api_key_hash: _hidden, ...rest } = device;
  return {
    ...rest,
    effective_status: computeEffectiveDeviceStatus(device),
  };
}

export async function listDevices() {
  if (isDemoDataMode()) {
    return demoDevices.map(sanitizeDevice);
  }
  {
    const admin = requireAdminSupabaseClient();
    const { data, error } = await admin
      .from("devices")
      .select(
        "device_id, name, location, status, api_key_prefix, firmware_version, calibration_turbidity_offset, calibration_tds_offset, heartbeat_timeout_sec, last_seen_at, created_at"
      )
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data || []).map(sanitizeDevice);
  }
}

export async function getSettings() {
  if (isDemoDataMode()) return { ...demoSettings };
  const { data, error } = await requireAdminSupabaseClient()
    .from("threshold_settings").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateSettings(patch, actor) {
  const updated = {
    ...patch,
    updated_by: actor,
    updated_at: new Date().toISOString(),
  };
  if (isDemoDataMode()) {
    Object.assign(demoSettings, updated);
    demoAuditLogs.unshift({
      id: `audit-demo-${Date.now()}`,
      actor,
      actor_role: "admin",
      action: "demo_thresholds_updated",
      target_type: "demo_threshold_settings",
      target_id: "1",
      details: { ...patch, simulated: true },
      created_at: new Date().toISOString(),
      is_demo: true,
      source_type: "demo",
      verification_status: "simulated",
    });
    return { ...demoSettings };
  }

  if (isSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("threshold_settings")
      .update(updated)
      .eq("id", 1)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const store = getDemoStore();
  store.settings = { ...store.settings, ...updated };
  saveDemoStore();
  return store.settings;
}

export async function listReadings({
  deviceId,
  from,
  to,
  page = 1,
  limit = 25,
} = {}) {
  publicDateRange(from, to);
  const end = dayAfter(to);
  if (isDemoDataMode()) {
    let rows = [...demoReadings];
    if (deviceId) rows = rows.filter((r) => r.device_id === deviceId);
    if (from) rows = rows.filter((r) => Date.parse(r.recorded_at) >= Date.parse(from));
    if (to) rows = rows.filter((r) => end ? Date.parse(r.recorded_at) < Date.parse(end) : Date.parse(r.recorded_at) <= Date.parse(to));
    rows.sort((a, b) => Date.parse(b.recorded_at) - Date.parse(a.recorded_at));
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(500, Math.max(1, Number(limit) || 25));
    const start = (safePage - 1) * safeLimit;
    return {
      readings: rows.slice(start, start + safeLimit),
      total: rows.length,
      page: safePage,
      limit: safeLimit,
    };
  }
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(500, Math.max(1, Number(limit) || 25));

  {
    const admin = requireAdminSupabaseClient();
    let query = admin
      .from("sensor_readings")
      .select("*", { count: "exact" })
      .order("recorded_at", { ascending: false });

    if (deviceId) query = query.eq("device_id", deviceId);
    if (from) query = query.gte("recorded_at", from);
    if (to) query = end ? query.lt("recorded_at", end) : query.lte("recorded_at", to);

    const start = (safePage - 1) * safeLimit;
    const { data, count, error } = await measureSupabaseRequest(
      "sensor_readings", "select", query.range(start, start + safeLimit - 1)
    );
    if (error) throw error;
    return {
      readings: (data || []).map((r) => ({ ...r, data_source: "LIVE_ESP32" })),
      total: count || 0,
      page: safePage,
      limit: safeLimit,
    };
  }

}

export async function listGovRecords({
  agency,
  district,
  parameter,
  from,
  to,
  page = 1,
  limit = 25,
  publicOnly = true,
} = {}) {
  publicDateRange(from, to);
  const end = dayAfter(to);
  if (parameter && !["tds_ppm", "turbidity_ntu"].includes(parameter)) throw invalidPublicFilter("Unknown parameter.");
  const { page: safePage, limit: safeLimit } = publicPagination(page, limit, 500);
  const start = (safePage - 1) * safeLimit;
  const available = (row) => parameter ? Number.isFinite(row[parameter]) :
    Number.isFinite(row.turbidity_ntu) || Number.isFinite(row.tds_ppm);
  if (isDemoDataMode()) {
    let rows = demoGovernmentRecords.filter(row => (!publicOnly || inKarnataka(row, district)) && available(row));
    if (agency) rows = rows.filter((r) => r.source_agency === agency);
    if (from) rows = rows.filter((r) => Date.parse(r.sample_date) >= Date.parse(from));
    if (to) rows = rows.filter((r) => end ? Date.parse(r.sample_date) < Date.parse(end) : Date.parse(r.sample_date) <= Date.parse(to));
    rows.sort((a, b) => Date.parse(b.sample_date) - Date.parse(a.sample_date));
    return {
      records: rows.slice(start, start + safeLimit),
      total: rows.length,
      page: safePage,
      limit: safeLimit,
    };
  }

  {
    const client = publicOnly ? publicReadClient() : requireAdminSupabaseClient();
    let query = client
      .from(publicOnly ? "published_gov_water_records" : "gov_water_records")
      .select("id,source_agency,source_portal,resource_id,station_name,state,district,village,sample_date,turbidity_ntu,tds_ppm,imported_at,format_type", { count: "exact" })
      .in("source_portal", publicOnly ? PUBLIC_GOVERNMENT_PORTALS.filter(portal => !["dpcc", "jjm_wqmis"].includes(portal)) : PUBLIC_GOVERNMENT_PORTALS)
      .order("sample_date", { ascending: false }).order("id");

    if (publicOnly) query = scopeKarnatakaQuery(query, { district });
    query = parameter ? query.not(parameter, "is", null) : query.or("turbidity_ntu.not.is.null,tds_ppm.not.is.null");

    if (agency) query = query.eq("source_agency", agency);
    if (from) query = query.gte("sample_date", from);
    if (to) query = end ? query.lt("sample_date", end) : query.lte("sample_date", to);

    const { data, count, error } = await query.range(start, start + safeLimit - 1);
    if (error) throw error;
    return {
      records: (data || []).map((r) => ({
        ...r,
        recorded_at: r.sample_date,
        data_source: "OFFICIAL_GOV_DATA",
      })),
      total: count || 0,
      page: safePage,
      limit: safeLimit,
    };
  }

}

const governmentIdentity = row => JSON.stringify([
  row.source_agency, row.station_name, new Date(row.sample_date).toISOString(), row.resource_id || "",
  row.state || "", row.district || "", row.raw_payload?.sample_id || row.raw_payload?.source_record_id || "",
]);

async function verifyGovBatch(admin, batch) {
  const result = [];
  for (const agency of new Set(batch.map(row => row.source_agency))) {
    const expected = batch.filter(row => row.source_agency === agency);
    const stored = await Promise.all(["gov_water_records", "gov_additional_samples"].map(table =>
      admin.from(table)
        .select("id,source_agency,resource_id,station_name,sample_date,state,district,sample_id,tds_ppm,turbidity_ntu,raw_payload,raw_parameters")
        .eq("source_agency", agency).in("station_name", [...new Set(expected.map(row => row.station_name))])
        .in("sample_date", [...new Set(expected.map(row => row.sample_date))])
    ));
    if (stored.some(query => query.error)) throw stored.find(query => query.error).error;
    const actual = new Map(stored.flatMap(query => query.data || []).map(row => [governmentIdentity(row), row]));
    for (const row of expected) {
      const saved = actual.get(governmentIdentity(row));
      if (!saved || !isDeepStrictEqual(row.raw_payload, saved.raw_payload) ||
          ["tds_ppm", "turbidity_ntu"].some(key => (saved[key] ?? null) !== (row[key] ?? null))) {
        throw new Error("Stored government record does not match the source geography or measurements.");
      }
      result.push(saved);
    }
  }
  return result;
}

export async function upsertGovRecords(records, actor) {
  if (isDemoDataMode()) {
    return {
      insertedCount: 0,
      duplicateCount: 0,
      demoActivity: true,
      message: "Demo mode does not write government records to the database.",
    };
  }
  let insertedCount = 0;
  let duplicateCount = 0;

  if (isSupabaseConfigured()) {
    const admin = requireAdminSupabaseClient();
    const seen = new Map();
    const uniqueRows = [];
    for (const rec of records) {
      const key = governmentIdentity(rec);
      if (seen.has(key)) {
        if (!isDeepStrictEqual(seen.get(key), rec)) throw new Error("The import contains conflicting versions of the same observation.");
        duplicateCount++;
      } else {
        seen.set(key, rec);
        uniqueRows.push(rec);
      }
    }

    const batchSize = 20;
    const relational = { locations: 0, samples: 0, parameters: 0 };
    for (let i = 0; i < uniqueRows.length; i += batchSize) {
      const batch = uniqueRows.slice(i, i + batchSize);
      const { data, error } = await measureSupabaseRequest(
        "store_gov_batch", "rpc",
        admin.rpc("store_gov_batch", { entries: batch, actor, batch_id: crypto.randomUUID() })
      );
      if (error) throw error;
      const batchInserted = Number(data);
      if (!Number.isSafeInteger(batchInserted) || batchInserted < 0 || batchInserted > batch.length) {
        throw new Error("The government importer returned an invalid inserted count.");
      }
      insertedCount += batchInserted;
      duplicateCount += batch.length - batchInserted;
      const verified = await verifyGovBatch(admin, batch);
      const mirrored = await upsertRelationalGovBatch(admin, verified);
      relational.locations += mirrored.locations;
      relational.samples += mirrored.samples;
      relational.parameters += mirrored.parameters;
    }
    return { insertedCount, duplicateCount, relational };
  }

  throw Object.assign(new Error("Supabase is required to persist government imports."), { code: "ECOGENE_SERVER_DB_CONFIG" });
}

export async function listAlerts({ status, limit = 50 } = {}) {
  if (isDemoDataMode()) {
    let rows = [...demoAlerts];
    if (status) rows = rows.filter((a) => a.status === status);
    rows.sort((a, b) => Date.parse(b.recorded_at) - Date.parse(a.recorded_at));
    return rows.slice(0, limit);
  }
  {
    const admin = requireAdminSupabaseClient();
    let query = admin
      .from("alerts")
      .select("*")
      .order("recorded_at", { ascending: false })
      .limit(limit);
    if (status) query = query.eq("status", status);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

}

export async function listPublishedAlerts() {
  // Existing alerts have device identifiers but no verified state and district.
  return [];
}

export async function updateAlertStatus(id, status, actor, publiclyApproved) {
  const now = new Date().toISOString();
  const patch = {
    status,
    ...(publiclyApproved !== undefined ? { publicly_approved: publiclyApproved } : {}),
    ...(status === "acknowledged" ? { acknowledged_by: actor, acknowledged_at: now } : {}),
    ...(status === "resolved" ? { resolved_at: now } : {}),
  };
  if (isDemoDataMode()) {
    const idx = demoAlerts.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    demoAlerts[idx] = { ...demoAlerts[idx], ...patch };
    return demoAlerts[idx];
  }

  if (isSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("alerts")
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const store = getDemoStore();
  const idx = store.alerts.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  store.alerts[idx] = { ...store.alerts[idx], ...patch };
  return store.alerts[idx];
}

// Share in-memory demo submissions across route bundles without persisting personal details.
function demoReports() {
  return globalThis.__ecogeneDemoReports ??= [...demoCommunityReports];
}

export async function listReports({ status } = {}) {
  if (isDemoDataMode()) {
    let rows = [...demoReports()];
    if (status) rows = rows.filter((r) => r.status === status);
    rows.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return rows;
  }
  {
    const admin = requireAdminSupabaseClient();
    let query = admin
      .from("community_reports")
      .select("*")
      .order("created_at", { ascending: false });
    if (status) query = query.eq("status", status);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

}

export async function listPublishedReports() {
  // Area is user-entered text and cannot establish Karnataka provenance.
  return [];
}

export async function createReport({ submission_id, ...payload }) {
  const record = {
    id: submission_id || crypto.randomUUID(),
    ...payload,
    status: "submitted",
    review_notes: "",
    reviewed_by: null,
    reviewed_at: null,
    created_at: new Date().toISOString(),
  };
  if (isDemoDataMode()) {
    const demoRecord = {
      ...record,
      id: `report-demo-${Date.now()}`,
      priority: "Medium",
      reporter: "Simulated Community User",
      is_demo: true,
      source_type: "demo",
      verification_status: "simulated",
    };
    demoReports().unshift(demoRecord);
    return demoRecord;
  }

  const { data, error } = await requireAdminSupabaseClient().from("community_reports")
    .insert(record).select("id,status").single();
  if (error) throw error;
  return data;
}

export async function readReportProgress(id) {
  if (isDemoDataMode()) return demoReports().find(row => row.id === id);
  const { data, error } = await requireAdminSupabaseClient().from("community_reports")
    .select("status,created_at,reviewed_at").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateReportModeration(id, { status, review_notes, publicly_approved }, actor) {
  const patch = {
    status,
    ...(status !== "resolved" ? { publicly_approved: false } :
      publicly_approved !== undefined ? { publicly_approved } : {}),
    ...(review_notes !== undefined ? { review_notes } : {}),
    reviewed_by: actor,
    reviewed_at: new Date().toISOString(),
  };
  if (isDemoDataMode()) {
    const reports = demoReports();
    const idx = reports.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    reports[idx] = {
      ...reports[idx],
      ...patch,
      is_demo: true,
      source_type: "demo",
      verification_status: "simulated",
    };
    return reports[idx];
  }

  if (isSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("community_reports")
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const store = getDemoStore();
  const idx = store.reports.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  store.reports[idx] = { ...store.reports[idx], ...patch };
  return store.reports[idx];
}

export async function listLabRecords() {
  if (isDemoDataMode()) {
    return [...demoLaboratoryRecords].sort(
      (a, b) => Date.parse(b.tested_at) - Date.parse(a.tested_at)
    );
  }
  {
    const admin = requireAdminSupabaseClient();
    const { data, error } = await admin
      .from("lab_records")
      .select("*")
      .order("tested_at", { ascending: false });
    if (error) throw error;
    return data || [];
  }

}

export async function createLabRecord(payload, actor) {
  const record = {
    id: crypto.randomUUID(),
    ...payload,
    verified: false,
    verified_by: null,
    verified_at: null,
    created_by: actor,
    created_at: new Date().toISOString(),
  };
  if (isDemoDataMode()) {
    const demoRecord = {
      ...record,
      id: `lab-demo-${Date.now()}`,
      lab_name: payload.lab_name?.startsWith("Demo") ? payload.lab_name : `Demo ${payload.lab_name}`,
      verified: false,
      is_demo: true,
      source_type: "demo",
      verification_status: "simulated",
    };
    demoLaboratoryRecords.unshift(demoRecord);
    return demoRecord;
  }

  if (isSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("lab_records")
      .insert(record)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  getDemoStore().labRecords.unshift(record);
  saveDemoStore();
  return record;
}

export async function verifyLabRecord(id, verified, actor) {
  const patch = verified
    ? { verified: true, verified_by: actor, verified_at: new Date().toISOString() }
    : { verified: false, verified_by: null, verified_at: null };
  if (isDemoDataMode()) {
    const idx = demoLaboratoryRecords.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    demoLaboratoryRecords[idx] = {
      ...demoLaboratoryRecords[idx],
      ...patch,
      is_demo: true,
      source_type: "demo",
      verification_status: "simulated",
    };
    return demoLaboratoryRecords[idx];
  }

  if (isSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("lab_records")
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const store = getDemoStore();
  const idx = store.labRecords.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  store.labRecords[idx] = { ...store.labRecords[idx], ...patch };
  return store.labRecords[idx];
}

export async function authenticateDevice(deviceId, rawApiKey) {
  if (!rawApiKey) return null;
  if (isDemoDataMode()) {
    return demoDevices.find(
      (d) => d.device_id === deviceId && String(rawApiKey).startsWith("demo")
    ) || null;
  }
  const keyHash = hashApiKey(rawApiKey);

  if (isSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    let query = admin.from("devices").select("*").eq("api_key_hash", keyHash);
    if (deviceId) query = query.eq("device_id", deviceId);
    const { data } = await query.limit(1).single();
    return data || null;
  }

  const store = getDemoStore();
  return (
    store.devices.find(
      (d) => d.api_key_hash === keyHash && (!deviceId || d.device_id === deviceId)
    ) || null
  );
}

export async function ingestDeviceReadings(device, incomingReadings) {
  if (isDemoDataMode()) {
    return {
      insertedCount: 0,
      duplicateCount: 0,
      alertsCreated: 0,
      readings: [],
      alerts: [],
      demoActivity: true,
      message: "Demo mode does not accept or persist simulated hardware telemetry.",
    };
  }
  const settings = await getSettings();
  const { readings: recentReadings } = await listReadings({
    deviceId: device.device_id,
    limit: 5,
  });
  const recentAlerts = await listAlerts({ limit: 50 });

  const turbOffset = Number(device.calibration_turbidity_offset) || 0;
  const tdsOffset = Number(device.calibration_tds_offset) || 0;
  const nowIso = new Date().toISOString();

  const inserted = [];
  const skippedDuplicates = [];
  const emittedAlerts = [];

  for (const rawItem of incomingReadings) {
    const recordedAt = rawItem.recorded_at
      ? new Date(rawItem.recorded_at).toISOString()
      : nowIso;

    const calibratedTurb = Number((rawItem.turbidity_ntu + turbOffset).toFixed(2));
    const calibratedTds = Number((rawItem.tds_ppm + tdsOffset).toFixed(1));

    const readingRow = {
      id: crypto.randomUUID(),
      device_id: device.device_id,
      turbidity_ntu: calibratedTurb,
      tds_ppm: calibratedTds,
      raw_turbidity_ntu: rawItem.turbidity_ntu,
      raw_tds_ppm: rawItem.tds_ppm,
      recorded_at: recordedAt,
      ingested_at: nowIso,
    };

    if (isSupabaseConfigured()) {
      const admin = createAdminSupabaseClient();
      const { data, error } = await admin
        .from("sensor_readings")
        .upsert(readingRow, {
          onConflict: "device_id,recorded_at",
          ignoreDuplicates: true,
        })
        .select();
      if (error) throw error;
      if (!data || data.length === 0) {
        skippedDuplicates.push(recordedAt);
        continue;
      }
    } else {
      const store = getDemoStore();
      const dup = store.readings.some(
        (r) => r.device_id === device.device_id && r.recorded_at === recordedAt
      );
      if (dup) {
        skippedDuplicates.push(recordedAt);
        continue;
      }
      store.readings.unshift(readingRow);
    }

    inserted.push(readingRow);

    const candidates = evaluateReadingAnomalies(
      readingRow,
      [...inserted.slice(0, -1).reverse(), ...recentReadings],
      settings
    );
    const filtered = applyAlertCooldown(
      candidates,
      [...emittedAlerts, ...recentAlerts],
      settings.alert_cooldown_sec
    );

    for (const alertCand of filtered) {
      const alertRow = { id: crypto.randomUUID(), ...alertCand };
      if (isSupabaseConfigured()) {
        const admin = createAdminSupabaseClient();
        await admin.from("alerts").insert(alertRow);
      } else {
        getDemoStore().alerts.unshift(alertRow);
      }
      emittedAlerts.push(alertRow);
      if (alertRow.severity === "critical") {
        await dispatchCriticalNotification({
          title: `Critical Alert on ${alertRow.device_id} (${alertRow.parameter})`,
          body: alertRow.explanation,
          metadata: alertRow,
        });
      }
    }
  }

  if (isSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    await admin
      .from("devices")
      .update({ last_seen_at: nowIso, status: "online" })
      .eq("device_id", device.device_id);
  } else {
    const store = getDemoStore();
    const dIdx = store.devices.findIndex((d) => d.device_id === device.device_id);
    if (dIdx !== -1) {
      store.devices[dIdx] = {
        ...store.devices[dIdx],
        last_seen_at: nowIso,
        status: "online",
      };
    }
  }

  return {
    insertedCount: inserted.length,
    duplicateCount: skippedDuplicates.length,
    alertsCreated: emittedAlerts.length,
    readings: inserted,
    alerts: emittedAlerts,
  };
}

export async function createDeviceRecord(payload) {
  const rawKey = `egw_${crypto.randomBytes(18).toString("hex")}`;
  const device = {
    ...payload,
    status: "offline",
    api_key_hash: hashApiKey(rawKey),
    api_key_prefix: rawKey.slice(0, 8),
    last_seen_at: null,
    created_at: new Date().toISOString(),
  };
  if (isDemoDataMode()) {
    const demoRecord = {
      ...device,
      device_id: payload.device_id.startsWith("DEMO-") ? payload.device_id : `DEMO-${payload.device_id}`,
      api_key_prefix: "DEMO-DIS",
      is_demo: true,
      source_type: "demo",
      verification_status: "simulated",
      effective_status: "offline",
    };
    if (demoDevices.some((d) => d.device_id === demoRecord.device_id)) {
      throw new Error("Demo device ID already exists");
    }
    demoDevices.push(demoRecord);
    return {
      device: sanitizeDevice(demoRecord),
      rawApiKey: "demo-key-not-for-hardware",
    };
  }

  if (isSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    const { error } = await admin.from("devices").insert(device);
    if (error) throw error;
  } else {
    const store = getDemoStore();
    if (store.devices.some((d) => d.device_id === device.device_id)) {
      throw new Error("Device ID already exists");
    }
    store.devices.push(device);
    saveDemoStore();
  }

  return { device: sanitizeDevice(device), rawApiKey: rawKey };
}

export async function updateDeviceRecord({
  device_id,
  status,
  rotate_key,
  calibration_turbidity_offset,
  calibration_tds_offset,
  heartbeat_timeout_sec,
}) {
  let rawApiKey = null;
  const patch = {};
  if (status) patch.status = status;
  if (calibration_turbidity_offset !== undefined) {
    patch.calibration_turbidity_offset = calibration_turbidity_offset;
  }
  if (calibration_tds_offset !== undefined) {
    patch.calibration_tds_offset = calibration_tds_offset;
  }
  if (heartbeat_timeout_sec !== undefined) {
    patch.heartbeat_timeout_sec = heartbeat_timeout_sec;
  }
  if (rotate_key) {
    rawApiKey = `egw_${crypto.randomBytes(18).toString("hex")}`;
    patch.api_key_hash = hashApiKey(rawApiKey);
    patch.api_key_prefix = rawApiKey.slice(0, 8);
  }
  if (isDemoDataMode()) {
    const idx = demoDevices.findIndex((d) => d.device_id === device_id);
    if (idx === -1) return null;
    demoDevices[idx] = { ...demoDevices[idx], ...patch };
    return {
      device: sanitizeDevice(demoDevices[idx]),
      rawApiKey: rotate_key ? "demo-key-not-for-hardware" : null,
    };
  }

  if (isSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("devices")
      .update(patch)
      .eq("device_id", device_id)
      .select()
      .single();
    if (error) throw error;
    return { device: sanitizeDevice(data), rawApiKey };
  }

  const store = getDemoStore();
  const idx = store.devices.findIndex((d) => d.device_id === device_id);
  if (idx === -1) return null;
  store.devices[idx] = { ...store.devices[idx], ...patch };
  return { device: sanitizeDevice(store.devices[idx]), rawApiKey };
}

export async function listAuditLogs(limit = 50) {
  if (isDemoDataMode()) {
    return demoAuditLogs.slice(0, limit);
  }
  if (isSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data || [];
  }
  return getDemoStore().auditLogs.slice(0, limit);
}
