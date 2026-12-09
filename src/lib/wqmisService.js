import crypto from "node:crypto";
import { isSupabaseConfigured, isDemoDataMode, requireAdminSupabaseClient } from "./supabase.js";
import { getDemoStore, saveDemoStore } from "./demoStore.js";
import { BIS_LIMITS, normalizeWqmisRow } from "./wqmisNormalizer.js";
import { upsertRelationalWqmisBatch } from "./supabaseDataLayer.js";
import {
  demoWqmisRecords,
  demoWqmisSyncHistory,
  demoWqmisFailedImports,
} from "../data/demo/index.js";

const BATCH_SIZE = 500;

function chunkArray(items, size = BATCH_SIZE) {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function formatSupabaseError(err) {
  if (!err) return "Unknown Supabase error";
  const msg = err.message || String(err);
  if (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("Could not find the table") ||
    msg.includes("does not exist")
  ) {
    return `Supabase schema table missing (${msg}). Run supabase/schema.sql in the Supabase SQL Editor.`;
  }
  return msg;
}

function isMissingColumnError(err) {
  const msg = err?.message || "";
  return err?.code === "42703" || err?.code === "PGRST204" || msg.includes("Could not find the");
}

function buildGovMirrorRow(r, nowIso, triggeredBy) {
  const stationName =
    [r.village, r.block, r.district].filter(Boolean).join(", ") ||
    r.state ||
    "JJM WQMIS Station";
  const sampleDate = r.testing_date
    ? new Date(`${r.testing_date}T00:00:00Z`).toISOString()
    : nowIso;
  const rawParameters = {
    ph: r.ph ?? null,
    tds: r.tds ?? null,
    turbidity: r.turbidity ?? null,
    fluoride: r.fluoride ?? null,
    nitrate: r.nitrate ?? null,
    arsenic: r.arsenic ?? null,
    iron: r.iron ?? null,
    chloride: r.chloride ?? null,
    residual_chlorine: r.residual_chlorine ?? null,
  };
  return {
    id: crypto.randomUUID(),
    source_agency: r.source || "JJM_WQMIS",
    resource_id: r.report_type || "CSV",
    station_name: stationName,
    district: r.district || "",
    state: r.state || "",
    sample_date: sampleDate,
    turbidity_ntu: r.turbidity ?? null,
    tds_ppm: r.tds ?? null,
    raw_payload: r.raw_data || {},
    imported_by: triggeredBy || "wqmis-import",
    imported_at: nowIso,
    source_portal: (r.source || "jjm_wqmis").toLowerCase(),
    format_type: r.report_type || "CSV",
    block: r.block || "",
    gram_panchayat: r.gram_panchayat || "",
    village: r.village || "",
    lgd_code: r.village_code || "",
    sample_id: r.sample_id || "",
    source_type: r.water_source_type || "",
    is_contaminated: r.contamination_status === "contaminated",
    raw_parameters: rawParameters,
    sync_batch_id: r.source_record_id || "",
  };
}

export async function upsertWqmisRecords(normalizedRecords = [], failedRows = [], triggeredBy = "wqmis-import") {
  if (isDemoDataMode()) {
    let importedCount = 0;
    let duplicateCount = 0;
    for (const record of normalizedRecords) {
      const exists = demoWqmisRecords.some(
        (item) =>
          item.source === record.source &&
          item.report_type === record.report_type &&
          item.source_record_id === record.source_record_id
      );
      if (exists) {
        duplicateCount++;
      } else {
        demoWqmisRecords.unshift({
          ...record,
          id: `wq-demo-${Date.now()}-${demoWqmisRecords.length}`,
          imported_at: new Date().toISOString(),
          is_demo: true,
          source_type: "demo",
          verification_status: "simulated",
        });
        importedCount++;
      }
    }
    return {
      importedCount,
      duplicateCount,
      failedCount: failedRows.length,
      demoActivity: true,
      message: "Demo mode does not write WQMIS imports to the database.",
    };
  }
  const nowIso = new Date().toISOString();
  let importedCount = 0;
  let duplicateCount = 0;
  const failedCount = failedRows.length;
  const relational = { locations: 0, samples: 0, parameters: 0 };

  // Deduplicate within the same upload batch so Postgres ON CONFLICT never sees duplicates in one statement
  const seenKeys = new Set();
  const uniqueRecords = [];
  for (const r of normalizedRecords) {
    const key = `${r.source}|${r.report_type}|${r.source_record_id}`;
    if (seenKeys.has(key)) {
      duplicateCount++;
    } else {
      seenKeys.add(key);
      uniqueRecords.push(r);
    }
  }

  if (isSupabaseConfigured()) {
    const admin = requireAdminSupabaseClient();

    if (uniqueRecords.length > 0) {
      for (const batch of chunkArray(uniqueRecords, BATCH_SIZE)) {
        const rawBatch = batch.map((r) => ({
          id: crypto.randomUUID(),
          source: r.source,
          report_type: r.report_type,
          source_record_id: r.source_record_id,
          raw_data: r.raw_data,
          imported_at: nowIso,
        }));
        const { error: rawErr } = await admin.from("wqmis_raw_records").upsert(rawBatch, {
          onConflict: "source,report_type,source_record_id",
          ignoreDuplicates: true,
        });
        if (rawErr) throw new Error(formatSupabaseError(rawErr));

        const normBatch = batch.map((r) => ({
          id: crypto.randomUUID(),
          source: r.source,
          report_type: r.report_type,
          source_record_id: r.source_record_id,
          state: r.state || "",
          district: r.district || "",
          block: r.block || "",
          gram_panchayat: r.gram_panchayat || "",
          village: r.village || "",
          village_code: r.village_code || "",
          water_source_type: r.water_source_type || "",
          sample_id: r.sample_id || "",
          laboratory_name: r.laboratory_name || "",
          testing_date: r.testing_date || null,
          financial_year: r.financial_year || null,
          sample_collection_date: r.sample_collection_date || null,
          ph: r.ph ?? null,
          tds: r.tds ?? null,
          turbidity: r.turbidity ?? null,
          fluoride: r.fluoride ?? null,
          nitrate: r.nitrate ?? null,
          arsenic: r.arsenic ?? null,
          iron: r.iron ?? null,
          chloride: r.chloride ?? null,
          residual_chlorine: r.residual_chlorine ?? null,
          bacteriological_result: r.bacteriological_result ?? null,
          contamination_status: r.contamination_status || "unknown",
          acceptable_limit:
            r.acceptable_limit !== null && r.acceptable_limit !== undefined && r.acceptable_limit !== "" && Number.isFinite(Number(r.acceptable_limit))
              ? Number(r.acceptable_limit)
              : null,
          permissible_limit:
            r.permissible_limit !== null && r.permissible_limit !== undefined && r.permissible_limit !== "" && Number.isFinite(Number(r.permissible_limit))
              ? Number(r.permissible_limit)
              : null,
          raw_data: r.raw_data || {},
          imported_at: nowIso,
          last_updated_at: nowIso,
        }));
        const { data, error: normErr } = await admin
          .from("wqmis_normalized_records")
          .upsert(normBatch, {
            onConflict: "source,report_type,source_record_id",
            ignoreDuplicates: true,
          })
          .select("id");
        if (normErr) throw new Error(formatSupabaseError(normErr));

        const batchImported = data ? data.length : 0;
        importedCount += batchImported;
        duplicateCount += batch.length - batchImported;

        // Mirror into gov_water_records so Dashboard, Analytics, Lab Records, and Risk Map update immediately
        const govRows = batch.map((r) => buildGovMirrorRow(r, nowIso, triggeredBy));
        const { error: govErr } = await admin.from("gov_water_records").upsert(govRows, {
          onConflict: "source_agency,station_name,sample_date",
          ignoreDuplicates: true,
        });
        if (govErr && isMissingColumnError(govErr)) {
          const coreGovRows = govRows.map(
            ({
              source_portal: _sp,
              format_type: _ft,
              block: _b,
              gram_panchayat: _gp,
              village: _v,
              lgd_code: _lgd,
              sample_id: _sid,
              source_type: _st,
              is_contaminated: _ic,
              raw_parameters: _rp,
              sync_batch_id: _sb,
              ...core
            }) => core
          );
          const { error: coreGovError } = await admin.from("gov_water_records").upsert(coreGovRows, {
            onConflict: "source_agency,station_name,sample_date",
            ignoreDuplicates: true,
          });
          if (coreGovError) throw new Error(`Government mirror persistence failed: ${formatSupabaseError(coreGovError)}`);
        } else if (govErr) {
          throw new Error(`Government mirror persistence failed: ${formatSupabaseError(govErr)}`);
        }

        // Populate relational locations -> water_quality_samples -> water_quality_parameters.
        // Fail the import visibly; a rerun repairs already persisted stages idempotently.
        const mirrored = await upsertRelationalWqmisBatch(admin, batch);
        relational.locations += mirrored.locations;
        relational.samples += mirrored.samples;
        relational.parameters += mirrored.parameters;
      }
    }

    if (failedRows.length > 0) {
      for (const failedBatch of chunkArray(failedRows, BATCH_SIZE)) {
        const { error: failErr } = await admin.from("wqmis_failed_imports").insert(
          failedBatch.map((f) => ({
            id: crypto.randomUUID(),
            report_type: f.report_type || "WQ4",
            raw_data: f.raw_data || {},
            error_message: f.error_message || "Normalization error",
            retried: false,
            created_at: nowIso,
          }))
        );
        if (failErr) throw new Error(formatSupabaseError(failErr));
      }
    }

    return { importedCount, duplicateCount, failedCount, relational };
  }

  const store = getDemoStore();
  if (!store.wqmisNormalized) store.wqmisNormalized = [];
  if (!store.wqmisRaw) store.wqmisRaw = [];
  if (!store.wqmisFailed) store.wqmisFailed = [];
  if (!store.govRecords) store.govRecords = [];

  for (const r of uniqueRecords) {
    const exists = store.wqmisNormalized.some(
      (x) =>
        x.source === r.source &&
        x.report_type === r.report_type &&
        x.source_record_id === r.source_record_id
    );
    if (exists) {
      duplicateCount++;
    } else {
      store.wqmisRaw.unshift({
        id: crypto.randomUUID(),
        source: r.source,
        report_type: r.report_type,
        source_record_id: r.source_record_id,
        raw_data: r.raw_data,
        imported_at: nowIso,
      });
      store.wqmisNormalized.unshift({
        id: crypto.randomUUID(),
        ...r,
        imported_at: nowIso,
        last_updated_at: nowIso,
      });
      const govRow = buildGovMirrorRow(r, nowIso, triggeredBy);
      const govDup = store.govRecords.some(
        (g) =>
          g.source_agency === govRow.source_agency &&
          g.station_name === govRow.station_name &&
          g.sample_date === govRow.sample_date
      );
      if (!govDup) store.govRecords.unshift(govRow);
      importedCount++;
    }
  }

  for (const f of failedRows) {
    store.wqmisFailed.unshift({
      id: crypto.randomUUID(),
      report_type: f.report_type || "WQ4",
      raw_data: f.raw_data || {},
      error_message: f.error_message || "Normalization error",
      retried: false,
      created_at: nowIso,
    });
  }

  saveDemoStore();
  return { importedCount, duplicateCount, failedCount, relational };
}

export async function recordWqmisSyncHistory(entry) {
  const row = {
    id: crypto.randomUUID(),
    ...entry,
    synced_at: new Date().toISOString(),
  };
  if (isDemoDataMode()) {
    demoWqmisSyncHistory.unshift({
      ...row,
      id: `sync-demo-${Date.now()}`,
      mode: "demo_activity",
      is_demo: true,
      source_type: "demo",
      verification_status: "simulated",
    });
    return demoWqmisSyncHistory[0];
  }

  if (isSupabaseConfigured()) {
    const admin = requireAdminSupabaseClient();
    const { error } = await admin.from("wqmis_sync_history").insert(row);
    if (error) throw new Error(formatSupabaseError(error));

    // Best-effort mirror to unified sync_logs table
    await admin.from("sync_logs").insert({
      id: row.id,
      source_portal: entry.mode?.includes("csv") ? "csv_import" : "jjm_wqmis",
      report_type: entry.report_type || "WQ4",
      state: entry.state || "",
      district: entry.district || "",
      status: entry.status || "success",
      records_imported: entry.records_imported || 0,
      duplicates_skipped: entry.duplicates_skipped || 0,
      failed_rows: entry.failed_count || 0,
      error_message: entry.error_message || "",
      triggered_by: entry.triggered_by || "system",
      synced_at: row.synced_at,
    });
    return row;
  }

  const store = getDemoStore();
  if (!store.wqmisSyncHistory) store.wqmisSyncHistory = [];
  store.wqmisSyncHistory.unshift(row);
  saveDemoStore();
  return row;
}

export async function listWqmisSyncHistory(limit = 20) {
  if (isDemoDataMode()) {
    return demoWqmisSyncHistory.slice(0, limit);
  }
  if (isSupabaseConfigured()) {
    const admin = requireAdminSupabaseClient();
    const { data, error } = await admin
      .from("wqmis_sync_history")
      .select("*")
      .order("synced_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(formatSupabaseError(error));
    return data || [];
  }
  return (getDemoStore().wqmisSyncHistory || []).slice(0, limit);
}

export async function retryFailedWqmisImports() {
  if (isDemoDataMode()) {
    return {
      attempted: 0,
      recovered: 0,
      remainingFailed: demoWqmisFailedImports.length,
      demoActivity: true,
      message: "Demo mode has no live failed-import queue.",
    };
  }
  let failedItems = [];
  if (isSupabaseConfigured()) {
    const admin = requireAdminSupabaseClient();
    const { data, error } = await admin
      .from("wqmis_failed_imports")
      .select("*")
      .eq("retried", false)
      .limit(200);
    if (error) throw new Error(formatSupabaseError(error));
    failedItems = data || [];
  } else {
    failedItems = (getDemoStore().wqmisFailed || []).filter((f) => !f.retried);
  }

  const normalized = [];
  const stillFailed = [];
  for (const item of failedItems) {
    const res = normalizeWqmisRow(item.raw_data, { reportType: item.report_type });
    if (res.ok) normalized.push(res.record);
    else stillFailed.push(item);
  }

  const persisted = await upsertWqmisRecords(normalized, []);

  if (isSupabaseConfigured()) {
    const admin = requireAdminSupabaseClient();
    const recoveredSourceIds = new Set(normalized.map((r) => r.source_record_id));
    for (const item of failedItems) {
      const itemRes = normalizeWqmisRow(item.raw_data, { reportType: item.report_type });
      if (itemRes.ok && recoveredSourceIds.has(itemRes.record.source_record_id)) {
        await admin
          .from("wqmis_failed_imports")
          .update({ retried: true })
          .eq("id", item.id);
      }
    }
  } else {
    const stillFailedIds = new Set(stillFailed.map((item) => item.id));
    for (const item of failedItems) {
      if (!stillFailedIds.has(item.id)) item.retried = true;
    }
    saveDemoStore();
  }

  return {
    attempted: failedItems.length,
    recovered: persisted.importedCount,
    remainingFailed: stillFailed.length,
  };
}

export async function listWqmisRecords({
  state,
  district,
  block,
  gramPanchayat,
  village,
  parameter,
  reportType,
  from,
  to,
  page = 1,
  limit = 25,
  publicOnly = false,
} = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 25));

  let allRows = [];
  if (isDemoDataMode()) {
    allRows = [...demoWqmisRecords];
    if (state) allRows = allRows.filter((r) => r.state?.toLowerCase().includes(state.toLowerCase()));
    if (district) allRows = allRows.filter((r) => r.district?.toLowerCase().includes(district.toLowerCase()));
    if (block) allRows = allRows.filter((r) => r.block?.toLowerCase().includes(block.toLowerCase()));
    if (gramPanchayat) {
      allRows = allRows.filter((r) =>
        r.gram_panchayat?.toLowerCase().includes(gramPanchayat.toLowerCase())
      );
    }
    if (village) allRows = allRows.filter((r) => r.village?.toLowerCase().includes(village.toLowerCase()));
    if (reportType) allRows = allRows.filter((r) => r.report_type === reportType);
    if (from) allRows = allRows.filter((r) => r.testing_date && r.testing_date >= from.slice(0, 10));
    if (to) allRows = allRows.filter((r) => r.testing_date && r.testing_date <= to.slice(0, 10));
  } else {
    if (publicOnly || isSupabaseConfigured()) {
      const admin = requireAdminSupabaseClient();
      const pageSize = 1000;
      const maxRows = 20000;
      for (let offset = 0; offset < maxRows; offset += pageSize) {
        let query = admin
          .from("wqmis_normalized_records")
          .select(publicOnly
            ? "id,source,state,district,block,gram_panchayat,village,sample_id,sample_source,sample_collection_date,sample_tested_date,financial_year,test_status,contamination_status,testing_date,report_type,village_code,water_source_type,ph,tds,turbidity,fluoride,nitrate,arsenic,iron,chloride,residual_chlorine,bacteriological_result"
            : "*")
          .order("testing_date", { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (publicOnly) query = query.eq("source", "JJM_WQMIS");
        if (state) query = query.ilike("state", `%${state}%`);
        if (district) query = query.ilike("district", `%${district}%`);
        if (block) query = query.ilike("block", `%${block}%`);
        if (gramPanchayat) query = query.ilike("gram_panchayat", `%${gramPanchayat}%`);
        if (village) query = query.ilike("village", `%${village}%`);
        if (reportType) query = query.eq("report_type", reportType);
        if (from) query = query.gte("testing_date", from);
        if (to) query = query.lte("testing_date", to);
        const { data, error } = await query;
        if (error) throw error;
        const chunk = data || [];
        allRows.push(...chunk);
        if (chunk.length < pageSize) break;
      }
    } else {
      allRows = [...(getDemoStore().wqmisNormalized || [])];
      if (state) allRows = allRows.filter((r) => r.state.toLowerCase().includes(state.toLowerCase()));
      if (district) allRows = allRows.filter((r) => r.district.toLowerCase().includes(district.toLowerCase()));
      if (block) allRows = allRows.filter((r) => r.block.toLowerCase().includes(block.toLowerCase()));
      if (gramPanchayat) {
        allRows = allRows.filter((r) =>
          r.gram_panchayat.toLowerCase().includes(gramPanchayat.toLowerCase())
        );
      }
      if (village) allRows = allRows.filter((r) => r.village.toLowerCase().includes(village.toLowerCase()));
      if (reportType) allRows = allRows.filter((r) => r.report_type === reportType);
      if (from) allRows = allRows.filter((r) => r.testing_date && r.testing_date >= from);
      if (to) allRows = allRows.filter((r) => r.testing_date && r.testing_date <= to);
      allRows.sort((a, b) => (b.testing_date || "").localeCompare(a.testing_date || ""));
    }
  }

  if (parameter) {
    const pKey = parameter.toLowerCase();
    allRows = allRows.filter((r) => r[pKey] !== null && r[pKey] !== undefined);
  }

  // Aggregated dashboard metrics (strictly separating Lab vs FTK vs Contaminant reports)
  const villageSet = new Set();
  const contaminatedVillages = new Set();
  const safeLabVillages = new Set();
  const labSampleIds = new Set();
  const ftkSampleIds = new Set();
  const uniqueSampleIds = new Set();
  const districtMap = new Map();
  const trendMap = new Map();
  const paramContam = {
    ph: 0,
    tds: 0,
    turbidity: 0,
    fluoride: 0,
    nitrate: 0,
    arsenic: 0,
    iron: 0,
    chloride: 0,
  };
  const paramMeasured = {
    ph: 0,
    tds: 0,
    turbidity: 0,
    fluoride: 0,
    nitrate: 0,
    arsenic: 0,
    iron: 0,
    chloride: 0,
  };

  for (const r of allRows) {
    const sampleKey = r.sample_id || r.source_record_id || r.id;
    uniqueSampleIds.add(sampleKey);
    if (r.report_type === "WQ5") ftkSampleIds.add(sampleKey);
    else if (r.report_type !== "WQ6") labSampleIds.add(sampleKey);

    const vKey = `${r.state}|${r.district}|${r.village_code || r.village}`;
    if (r.village) villageSet.add(vKey);
    if (r.contamination_status === "contaminated" && r.village) {
      contaminatedVillages.add(vKey);
    } else if (r.contamination_status === "safe" && r.village && r.report_type !== "WQ5" && r.report_type !== "WQ6") {
      safeLabVillages.add(vKey);
    }

    const dName = r.district || "Unspecified";
    if (!districtMap.has(dName)) {
      districtMap.set(dName, { district: dName, samples: 0, labSamples: 0, ftkSamples: 0, contaminated: 0, safe: 0 });
    }
    const dStat = districtMap.get(dName);
    dStat.samples++;
    if (r.report_type === "WQ5") dStat.ftkSamples++;
    else if (r.report_type !== "WQ6") dStat.labSamples++;
    if (r.contamination_status === "contaminated") dStat.contaminated++;
    if (r.contamination_status === "safe") dStat.safe++;

    const monthKey = r.testing_date ? String(r.testing_date).slice(0, 7) : "Undated";
    if (!trendMap.has(monthKey)) {
      trendMap.set(monthKey, { month: monthKey, labSamples: 0, ftkSamples: 0, contaminated: 0 });
    }
    const tStat = trendMap.get(monthKey);
    if (r.report_type === "WQ5") tStat.ftkSamples++;
    else if (r.report_type !== "WQ6") tStat.labSamples++;
    if (r.contamination_status === "contaminated") tStat.contaminated++;

    for (const pKey of Object.keys(paramMeasured)) {
      if (r[pKey] !== null && r[pKey] !== undefined) paramMeasured[pKey]++;
    }

    if (r.turbidity !== null && r.turbidity > BIS_LIMITS.turbidity.permissible) paramContam.turbidity++;
    if (r.tds !== null && r.tds > BIS_LIMITS.tds.permissible) paramContam.tds++;
    if (r.fluoride !== null && r.fluoride > BIS_LIMITS.fluoride.permissible) paramContam.fluoride++;
    if (r.nitrate !== null && r.nitrate > BIS_LIMITS.nitrate.permissible) paramContam.nitrate++;
    if (r.arsenic !== null && r.arsenic > BIS_LIMITS.arsenic.permissible) paramContam.arsenic++;
    if (r.iron !== null && r.iron > BIS_LIMITS.iron.permissible) paramContam.iron++;
    if (r.chloride !== null && r.chloride > BIS_LIMITS.chloride.permissible) paramContam.chloride++;
    if (r.ph !== null && (r.ph < 6.5 || r.ph > 8.5)) paramContam.ph++;
  }

  for (const cv of contaminatedVillages) {
    safeLabVillages.delete(cv);
  }

  const start = (safePage - 1) * safeLimit;
  const visibleRows = allRows.slice(start, start + safeLimit);
  const records = publicOnly && !isDemoDataMode() ? visibleRows : visibleRows.map((r) => ({
    ...r,
    sample_collection_date: r.sample_collection_date || r.raw_data?.sample_collection_date || null,
    financial_year: r.financial_year || r.raw_data?.financial_year || "",
    latitude: r.latitude ?? r.raw_data?.latitude ?? null,
    longitude: r.longitude ?? r.raw_data?.longitude ?? null,
    remedial_action_date: r.remedial_action_date || r.raw_data?.remedial_action_date || null,
    remedial_action_remarks: r.remedial_action_remarks || r.raw_data?.remedial_action_remarks || "",
    additional_parameters: r.additional_parameters || r.raw_data?.additional_parameters || [],
  }));
  return {
    records,
    total: allRows.length,
    page: safePage,
    limit: safeLimit,
    summary: {
      totalVillages: villageSet.size,
      totalSamples: uniqueSampleIds.size,
      labSamples: labSampleIds.size,
      ftkSamples: ftkSampleIds.size,
      contaminatedVillages: contaminatedVillages.size,
      safeVillages: safeLabVillages.size,
      districtStats: Array.from(districtMap.values()),
      parameterContamination: paramContam,
      parameterMeasurements: paramMeasured,
      historicalTrends: Array.from(trendMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
    },
  };
}
