import { elapsedMs, logPerformance, startTimer } from "./performance.js";

export const JJM_LAB_RESOURCE_ID = "99fa324c-86e8-474d-83c7-f9cf89103dbb";
export const JJM_LAB_DATASET_TITLE = "State/UT-wise Details of Water Quality Testing Laboratories under Jal Jeevan Mission (JJM) as on 04-02-2026";
export const JJM_LAB_REPORTING_DATE = "2026-02-04";
const API_BASE = "https://api.data.gov.in/resource";
const PAGE_SIZE = 200;
const MAX_DATASET_ROWS = 10000;

const FIELD_MAP = {
  lab_state_count: "no__of_drinking_water_quality_testing_labs___state",
  lab_district_regional_count: "no__of_drinking_water_quality_testing_labs___district__regional",
  lab_block_subdivision_mobile_count: "no__of_drinking_water_quality_testing_labs___block_sub_division_mobile",
  lab_wtp_facility_count: "no__of_drinking_water_quality_testing_labs___wtp_facility_labs",
  lab_total_count: "no__of_drinking_water_quality_testing_labs___total",
  accredited_state_count: "total_no__of_accredited__recognized_labs___state",
  accredited_district_regional_count: "total_no__of_accredited__recognized_labs___district__regional",
  accredited_block_subdivision_mobile_count: "total_no__of_accredited__recognized_labs___block_sub_division_mobile",
  accredited_wtp_facility_count: "total_no__of_accredited__recognized_labs___wtp_facility_labs",
  accredited_total_count: "total_no__of_accredited__recognized_labs___total",
};

function countValue(value) {
  if (value === null || value === undefined || String(value).trim() === "" || /^(na|n\/a|-)$/i.test(String(value).trim())) return null;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 0) return undefined;
  return number;
}

function intMeta(value, field) {
  const parsed = countValue(value);
  if (parsed === undefined) throw new Error(`data.gov.in returned an invalid ${field}.`);
  return parsed;
}

export function normalizeGovernmentLabRecords(rawRecords = []) {
  const records = [];
  const rejected = [];
  let summaryRows = 0;
  const seenStates = new Set();

  rawRecords.forEach((rawRecord, index) => {
    const stateUt = String(rawRecord?.state_ut ?? "").trim();
    const serial = String(rawRecord?.sl__no_ ?? "").trim();
    if (stateUt.toLowerCase() === "total" || serial.toLowerCase() === "total") {
      summaryRows += 1;
      return;
    }
    if (!stateUt) {
      rejected.push({ row: index + 1, reason: "Missing State/UT." });
      return;
    }
    const stateKey = stateUt.toLocaleLowerCase("en-IN");
    if (seenStates.has(stateKey)) {
      rejected.push({ row: index + 1, reason: `Duplicate State/UT row: ${stateUt}.` });
      return;
    }
    const normalized = { state_ut: stateUt, source_record_number: countValue(rawRecord?.sl__no_) };
    let invalidCount = false;
    for (const [target, source] of Object.entries(FIELD_MAP)) {
      const value = countValue(rawRecord[source]);
      if (value === undefined) {
        rejected.push({ row: index + 1, reason: `Invalid numeric count for ${stateUt} (${source}).` });
        invalidCount = true;
        break;
      }
      normalized[target] = value;
    }
    if (invalidCount) return;
    if (normalized.lab_total_count === null) {
      rejected.push({ row: index + 1, reason: `Missing total laboratory count for ${stateUt}.` });
      return;
    }
    seenStates.add(stateKey);
    records.push({ ...normalized, raw_record: rawRecord });
  });

  return { records, rejected, summaryRows };
}

/** Fetch this verified infrastructure resource, preserving every page and its metadata. */
export async function fetchGovernmentLabDataset({
  apiKey = process.env.DATA_GOV_IN_API_KEY,
  resourceId = process.env.DATA_GOV_IN_DEFAULT_RESOURCE_ID || JJM_LAB_RESOURCE_ID,
  fetchImpl = fetch,
} = {}) {
  if (!apiKey) throw new Error("DATA_GOV_IN_API_KEY is not configured on the server.");
  if (resourceId !== JJM_LAB_RESOURCE_ID) throw new Error("This importer only accepts the verified JJM laboratory resource ID.");

  const pages = [];
  let offset = 0;
  let expectedTotal = null;
  let metadata = null;
  while (expectedTotal === null || offset < expectedTotal) {
    if (offset >= MAX_DATASET_ROWS) throw new Error("The laboratory resource exceeded the 10,000-row safety limit.");
    const url = new URL(`${API_BASE}/${encodeURIComponent(resourceId)}`);
    url.searchParams.set("api-key", apiKey);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", String(PAGE_SIZE));
    url.searchParams.set("offset", String(offset));
    const startedAt = startTimer();
    let response;
    try {
      response = await fetchImpl(url.toString(), {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(15000),
      });
    } catch (error) {
      logPerformance("government_request", { route: "data.gov.in_jjm_labs", status: "error", timeout: error?.name === "TimeoutError", duration_ms: elapsedMs(startedAt) });
      throw error;
    }
    logPerformance("government_request", { route: "data.gov.in_jjm_labs", status: response.ok ? "ok" : "http_error", http_status: response.status, duration_ms: elapsedMs(startedAt), attempt: pages.length + 1 });
    if (!response.ok) throw new Error(`data.gov.in responded with HTTP ${response.status}.`);

    let body;
    try { body = await response.json(); } catch { throw new Error("data.gov.in returned invalid JSON."); }
    if (!body || !Array.isArray(body.records)) throw new Error("The dataset response does not contain a records array.");
    if (String(body.index_name || resourceId) !== resourceId) throw new Error("The API response resource ID does not match the configured dataset.");
    if (offset === 0) {
      if (body.title !== JJM_LAB_DATASET_TITLE) throw new Error("The data.gov.in resource title does not match the verified JJM laboratory dataset.");
      metadata = Object.fromEntries(Object.entries(body).filter(([key]) => key !== "records"));
      expectedTotal = intMeta(body.total, "dataset total");
    } else if (intMeta(body.total, "dataset total") !== expectedTotal) {
      throw new Error("The dataset total changed during pagination; refusing an inconsistent import.");
    }
    pages.push({ offset, metadata: Object.fromEntries(Object.entries(body).filter(([key]) => key !== "records")), records: body.records });
    if (offset + body.records.length >= expectedTotal) break;
    if (body.records.length === 0) throw new Error("data.gov.in pagination ended before all reported records were retrieved.");
    offset += body.records.length;
  }

  const rawRecords = pages.flatMap((page) => page.records);
  if (rawRecords.length !== expectedTotal) {
    throw new Error(`Retrieved ${rawRecords.length} records, but data.gov.in reported ${expectedTotal}.`);
  }
  const normalized = normalizeGovernmentLabRecords(rawRecords);
  return {
    source: "data.gov.in",
    resourceId,
    datasetTitle: JJM_LAB_DATASET_TITLE,
    reportingDate: JJM_LAB_REPORTING_DATE,
    apiRecordCount: rawRecords.length,
    apiTotalRecords: expectedTotal,
    metadata,
    rawResponse: { pages },
    records: normalized.records,
    rejected: normalized.rejected,
    summaryRows: normalized.summaryRows,
  };
}

export async function persistGovernmentLabDataset(admin, dataset) {
  if (!admin) throw new Error("A privileged Supabase client is required to persist government laboratory data.");
  if (!dataset.records.length) throw new Error("No valid State/UT laboratory records are available to persist.");
  const startedAt = new Date().toISOString();
  const { data: sync, error: syncInsertError } = await admin.from("government_lab_syncs").insert({
    source: dataset.source,
    resource_id: dataset.resourceId,
    dataset_title: dataset.datasetTitle,
    reporting_date: dataset.reportingDate,
    status: "running",
    api_total_records: dataset.apiTotalRecords,
    api_record_count: dataset.apiRecordCount,
    state_record_count: dataset.records.length,
    summary_rows_count: dataset.summaryRows,
    rejected_count: dataset.rejected.length,
    dataset_metadata: dataset.metadata,
    raw_response: dataset.rawResponse,
  }).select("id").single();
  if (syncInsertError) throw new Error(`Could not create laboratory sync history: ${syncInsertError.message}`);

  try {
    const states = dataset.records.map((record) => record.state_ut);
    const { data: existingRows, error: existingError } = await admin.from("government_lab_statistics")
      .select("state_ut, raw_record")
      .eq("resource_id", dataset.resourceId)
      .eq("reporting_date", dataset.reportingDate)
      .in("state_ut", states);
    if (existingError) throw new Error(`Could not check existing State/UT rows: ${existingError.message}`);
    const existingByState = new Map((existingRows || []).map((row) => [row.state_ut, row.raw_record]));
    let insertedCount = 0;
    let updatedCount = 0;
    let duplicateCount = 0;
    const now = new Date().toISOString();
    const rows = dataset.records.map((record) => {
      const priorRaw = existingByState.get(record.state_ut);
      if (priorRaw === undefined) insertedCount += 1;
      else if (JSON.stringify(priorRaw) === JSON.stringify(record.raw_record)) duplicateCount += 1;
      else updatedCount += 1;
      return {
        ...record,
        sync_id: sync.id,
        source: dataset.source,
        resource_id: dataset.resourceId,
        dataset_title: dataset.datasetTitle,
        reporting_date: dataset.reportingDate,
        dataset_metadata: dataset.metadata,
        imported_at: now,
        updated_at: now,
      };
    });
    const { data: savedRows, error: upsertError } = await admin.from("government_lab_statistics")
      .upsert(rows, { onConflict: "resource_id,reporting_date,state_ut" })
      .select("state_ut");
    if (upsertError) throw new Error(`Laboratory statistics persistence failed: ${upsertError.message}`);
    if ((savedRows || []).length !== rows.length) {
      throw new Error(`Supabase returned ${savedRows?.length || 0} saved rows for ${rows.length} valid State/UT records.`);
    }
    const { data: verified, error: verificationError } = await admin.from("government_lab_statistics")
      .select("state_ut,lab_total_count,accredited_total_count").eq("sync_id", sync.id);
    if (verificationError) throw verificationError;
    const stored = new Map((verified || []).map(row => [row.state_ut, row]));
    if (stored.size !== rows.length || rows.some(row => {
      const saved = stored.get(row.state_ut);
      return !saved || saved.lab_total_count !== row.lab_total_count || saved.accredited_total_count !== row.accredited_total_count;
    })) throw new Error("Stored laboratory statistics did not match the source totals.");
    const totalLaboratories = dataset.records.reduce((total, row) => total + row.lab_total_count, 0);
    const totalAccredited = dataset.records.reduce((total, row) => total + (row.accredited_total_count ?? 0), 0);
    const completedAt = new Date().toISOString();
    const { error: completeError } = await admin.from("government_lab_syncs").update({
      status: dataset.rejected.length ? "partial" : "success",
      completed_at: completedAt,
      inserted_count: insertedCount,
      updated_count: updatedCount,
      duplicate_count: duplicateCount,
      total_laboratories: totalLaboratories,
      total_accredited_laboratories: totalAccredited,
      rejected_records: dataset.rejected,
    }).eq("id", sync.id);
    if (completeError) throw new Error(`Laboratory rows saved, but sync history completion failed: ${completeError.message}`);
    logPerformance("government_lab_import", { route: "data.gov.in_jjm_labs", status: "success", duration_ms: Math.max(0, Date.now() - Date.parse(startedAt)), records: dataset.apiRecordCount, rows: savedRows.length, imported: insertedCount, duplicates: duplicateCount, failed: dataset.rejected.length });
    return {
      syncId: sync.id,
      apiRecordCount: dataset.apiRecordCount,
      stateRecordCount: rows.length,
      summaryRowsCount: dataset.summaryRows,
      insertedCount,
      updatedCount,
      duplicateCount,
      rejectedCount: dataset.rejected.length,
      rejected: dataset.rejected,
      totalLaboratories,
      totalAccreditedLaboratories: totalAccredited,
      completedAt,
      status: dataset.rejected.length ? "partial" : "success",
    };
  } catch (error) {
    await admin.from("government_lab_syncs").update({
      status: "failed",
      completed_at: new Date().toISOString(),
      error_message: String(error?.message || "Unknown import failure").slice(0, 1000),
    }).eq("id", sync.id);
    throw error;
  }
}

export async function fetchLatestGovernmentLabStatistics(admin, { state } = {}) {
  if (!admin) throw new Error("A privileged Supabase client is required to read government laboratory statistics.");
  const { data: sync, error: syncError } = await admin.from("government_lab_syncs")
    .select("id,source,resource_id,dataset_title,reporting_date,status,completed_at")
    .eq("status", "success")
    .order("completed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (syncError) throw syncError;
  if (!sync) return { sync: null, records: [], summary: null };
  let query = admin.from("government_lab_statistics")
    .select("id,state_ut,lab_state_count,lab_district_regional_count,lab_block_subdivision_mobile_count,lab_wtp_facility_count,lab_total_count,accredited_state_count,accredited_district_regional_count,accredited_block_subdivision_mobile_count,accredited_wtp_facility_count,accredited_total_count")
    .eq("sync_id", sync.id)
    .order("lab_total_count", { ascending: false })
    .order("state_ut", { ascending: true });
  if (state) query = query.ilike("state_ut", state);
  const { data: records, error: rowsError } = await query;
  if (rowsError) throw rowsError;
  const saved = records || [];
  if (!saved.length) return { sync: null, records: [], summary: null };
  return {
    sync,
    records: saved,
    summary: {
      totalLaboratories: saved.reduce((sum, row) => sum + row.lab_total_count, 0),
      totalAccreditedLaboratories: saved.every(row => row.accredited_total_count === null)
        ? null : saved.reduce((sum, row) => sum + (row.accredited_total_count ?? 0), 0),
      statesAndUnionTerritories: saved.length,
      statesMissingAccreditedTotal: saved.filter((row) => row.accredited_total_count === null).length,
      categories: Object.fromEntries([
        "lab_state_count", "lab_district_regional_count", "lab_block_subdivision_mobile_count", "lab_wtp_facility_count",
        "accredited_state_count", "accredited_district_regional_count", "accredited_block_subdivision_mobile_count", "accredited_wtp_facility_count",
      ].map((key) => [key, {
        reportedTotal: saved.reduce((sum, row) => sum + (row[key] ?? 0), 0),
        missingStates: saved.filter((row) => row[key] === null).length,
      }])),
    },
  };
}
