import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { requireAdminSupabaseClient } from "../src/lib/supabase.js";
import { enCriptedAES, initWqmisSession, normalizeWq2SampleRow, parseWqmisDmyDate, WQMIS_BASE_URL } from "../src/lib/wqmisCollector.js";
import { upsertRelationalWqmisBatch } from "../src/lib/supabaseDataLayer.js";

const { values: options } = parseArgs({ options: { scope: { type: "string" }, import: { type: "boolean" } } });
if (!options.scope) throw Error("Supply --scope with the household report's verified block totals");
const scope = JSON.parse(await readFile(options.scope, "utf8"));
const directory = path.dirname(options.scope);
const year = scope.financial_year;
const fy = /^(\d{4})-(\d{4})$/.exec(year ?? "");
const reportPath = "/Report/Labtesting_source_deleivery";
const endpoint = `${WQMIS_BASE_URL}/Report/Get_lab_source_list_details`;
if (!fy || Number(fy[1]) + 1 !== Number(fy[2]) || !/^\d{4}-\d{2}-\d{2}$/.test(scope.captured_on ?? "") ||
    scope.state !== "Karnataka" ||
    scope.category !== "Individual house tap water" || !Number.isSafeInteger(scope.district_id) ||
    !scope.district || !Array.isArray(scope.blocks) || !scope.blocks.length ||
    new Set(scope.blocks.map(([id]) => id)).size !== scope.blocks.length ||
    scope.blocks.some(([id, name, tested, contaminated]) => !name || !Number.isSafeInteger(id) ||
      !Number.isSafeInteger(tested) || !Number.isSafeInteger(contaminated) || contaminated < 0 || contaminated > tested)) {
  throw Error("Invalid L2 household totals");
}
const columns = ["0", "StateName", "DistrictName", "BlockName", "Grampanchayat", "Village", "sample_sourceName",
  "SampleId", "labname", "sample_collection_time", "s_report_approval_action_time", "Status",
  "Contaminated_parameters", "chemical_parameter", "bact_parameter", "Remedial_chem_remarks", "Remedial_bact_remarks"];
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
const text = value => String(value ?? "").normalize("NFC").trim();
const label = value => text(value).toLowerCase();
const sampleId = row => text(row.SampleId);
const pageSize = 100;
let session;

async function save(file, value) {
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`);
  await rename(temporary, file);
}

function readPage(page, expected, start, size) {
  if (Number(page.recordsTotal) !== expected || Number(page.recordsFiltered) !== expected || !Array.isArray(page.data) ||
      page.data.length === 0 || page.data.length > Math.min(size, expected - start)) {
    throw Error(`L2 offset ${start}: published count ${expected}, response totals ${page.recordsTotal}/${page.recordsFiltered}, page rows ${page.data?.length ?? "missing"}`);
  }
  return page.data;
}

async function fetchPage(block, status, start) {
  if (today !== scope.captured_on) throw Error("Missing a saved page for the historical capture");
  session ??= await initWqmisSession(reportPath, null);
  const body = new URLSearchParams({ draw: "1", start: String(start), length: String(pageSize), "order[0][column]": "1",
    "order[0][dir]": "asc", "search[value]": "", "search[regex]": "false" });
  columns.forEach((column, index) => {
    const properties = { data: column, name: index ? column : "", searchable: "false", orderable: "false",
      "search][value": "", "search][regex": "false" };
    for (const [key, value] of Object.entries(properties)) body.set(`columns[${index}][${key}]`, value);
  });
  for (const [key, value] of Object.entries({ currentstatus: status, fy: year, stid: 15, dtid: scope.district_id,
    blid: block, gpid: 0, villid: 0, catid: 3, subcatid: 1 })) body.set(key, enCriptedAES(value));
  await pause(350);
  const response = await fetch(endpoint, { method: "POST", body, redirect: "manual", signal: AbortSignal.timeout(45_000),
    headers: { Referer: session.referer, Cookie: session.cookieHeader, "X-Requested-With": "XMLHttpRequest" } });
  if (!response.ok) throw Error(`L2 sample endpoint returned HTTP ${response.status}`);
  return response.json();
}

async function collect(block, status, expected) {
  const rows = [];
  while (rows.length < expected) {
    const start = rows.length;
    const file = path.join(directory, `${block}-${status}-page${start}.json`);
    let page;
    try {
      page = JSON.parse(await readFile(file, "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      page = await fetchPage(block, status, start);
      readPage(page, expected, start, pageSize);
      await save(file, page);
    }
    rows.push(...readPage(page, expected, start, pageSize));
  }
  if (rows.length !== expected || new Set(rows.map(sampleId)).size !== expected || rows.some(row => !sampleId(row))) {
    throw Error("L2 sample IDs are missing or repeated");
  }
  return rows;
}

function normalize(row, blockName, isContaminated) {
  const testingDate = parseWqmisDmyDate(row.s_report_approval_action_time);
  const sampleDate = testingDate && new Date(testingDate);
  if (label(row.StateName) !== label(scope.state) || label(row.DistrictName) !== label(scope.district) ||
      label(row.BlockName) !== label(blockName) || !text(row.Village) || !text(row.Grampanchayat) ||
      label(row.Status) !== "tested in lab" || !testingDate || !Number.isFinite(sampleDate.getTime()) ||
      !sampleDate.toISOString().startsWith(testingDate) || testingDate < `${fy[1]}-04-01` || testingDate > `${fy[2]}-03-31`) {
    throw Error("L2 geographic scope, tested status or fiscal-year date disagrees with the report");
  }
  const remarks = [row.Remedial_chem_remarks, row.Remedial_bact_remarks].map(text).filter(Boolean).join("\n");
  const { record: measured } = normalizeWq2SampleRow({
    ...row, ParameterName: [row.chemical_parameter, row.bact_parameter].map(text).filter(Boolean).join(", "),
    remedial_action_remarks: remarks,
  }, { DistrictName: row.DistrictName, BlockName: row.BlockName, PanchayatName: row.Grampanchayat,
    VillageName: row.Village }, { state: scope.state, financialYear: year });
  return {
    ...measured, source: "JJM_WQMIS", report_type: "L2", source_record_id: `l2:${sampleId(row)}`, sample_id: sampleId(row),
    state: scope.state, district: text(row.DistrictName), block: text(row.BlockName), village: text(row.Village),
    gram_panchayat: text(row.Grampanchayat), laboratory_name: text(row.labname), testing_date: testingDate,
    sample_collection_date: parseWqmisDmyDate(row.sample_collection_time), financial_year: year,
    contamination_status: isContaminated ? "contaminated" : "unknown", remedial_action_remarks: remarks,
    raw_data: { report_type: "L2", endpoint, category: scope.category, financial_year: year,
      sample_row: Object.fromEntries(columns.slice(1).map(key => [key, row[key] ?? null])) },
  };
}

async function persist(db, batch) {
  const ids = batch.map(row => row.sample_id);
  const read = () => db.from("water_quality_samples").select("id,sample_id,source_record_id,sample_tested_date,sample_source,raw_data")
    .eq("source", "JJM_WQMIS").in("sample_id", ids);
  function verify(data) {
    const rows = new Map(data.map(row => [row.sample_id, row]));
    if (rows.size !== data.length) throw Error("More than one stored record exists for an L2 sample ID");
    for (const record of batch) {
      const row = rows.get(record.sample_id);
      if (row && (row.sample_tested_date !== record.testing_date || row.sample_source !== "laboratory" ||
        (row.source_record_id === record.source_record_id && !isDeepStrictEqual(row.raw_data, record.raw_data)))) {
        throw Error("Conflicting stored L2 sample identity or report content");
      }
    }
    return rows;
  }
  const before = await read();
  if (before.error) throw before.error;
  const existing = verify(before.data);
  // Replay our own rows as well so a run can repair missing linked parameter values.
  const write = batch.filter(record => !existing.has(record.sample_id) ||
    existing.get(record.sample_id).source_record_id === record.source_record_id);
  await upsertRelationalWqmisBatch(db, write);
  const after = await read();
  if (after.error) throw after.error;
  const stored = verify(after.data);
  if (stored.size !== batch.length) throw Error("Incomplete Supabase L2 read-back");
  const verifiedIds = [...stored.values()].filter(row => row.source_record_id.startsWith("l2:")).map(row => row.id);
  const { count, error } = verifiedIds.length
    ? await db.from("water_quality_parameters").select("id", { count: "exact", head: true }).in("sample_id", verifiedIds)
    : { count: 0 };
  if (error) throw error;
  return { inserted: stored.size - existing.size, verified: stored.size, previouslyPresent: existing.size,
    l2Rows: verifiedIds.length, parameterRows: count };
}

const db = options.import ? requireAdminSupabaseClient() : null;
const completed = [];
const failed = [];
const seen = new Set();
for (const [id, name, tested, contaminated] of scope.blocks) {
  try {
    const contaminatedRows = await collect(id, 8, contaminated);
    const contaminatedIds = new Set(contaminatedRows.map(sampleId));
    let records;
    try {
      const testedRows = await collect(id, 6, tested);
      const testedIds = new Set(testedRows.map(sampleId));
      if ([...contaminatedIds].some(sample => !testedIds.has(sample))) throw Error("Contaminated L2 IDs are absent from the tested list");
      records = testedRows.map(row => normalize(row, name, contaminatedIds.has(sampleId(row))));
    } catch (error) {
      failed.push({ block: name, scope: "tested", error: error.message });
      console.error(name, "tested:", error.message);
      records = contaminatedRows.map(row => normalize(row, name, true));
    }
    if (records.some(record => seen.has(record.sample_id))) throw Error("L2 sample ID is repeated across blocks");
    records.forEach(record => seen.add(record.sample_id));
    const result = { block: name, expected_tested: tested, expected_contaminated: contaminated,
      extracted: records.length, contaminated: contaminatedIds.size };
    await save(path.join(directory, `${id}-normalized.json`), records);
    if (db) {
      const totals = { inserted: 0, verified: 0, previouslyPresent: 0, l2Rows: 0, parameterRows: 0 };
      for (let start = 0; start < records.length; start += 100) {
        const counts = await persist(db, records.slice(start, start + 100));
        for (const key of Object.keys(totals)) totals[key] += counts[key];
      }
      Object.assign(result, totals);
    }
    completed.push(result);
    console.log(JSON.stringify(result));
  } catch (error) {
    failed.push({ block: name, error: error.message });
    console.error(name, error.message);
  }
  await save(path.join(directory, "verified.json"), { ...scope, completed, failed });
}
if (failed.length) process.exitCode = 1;
