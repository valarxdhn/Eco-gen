import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { requireAdminSupabaseClient } from "../src/lib/supabase.js";
import { collectWqmisReport } from "../src/lib/wqmisCollector.js";
import { upsertWqmisRecords } from "../src/lib/wqmisService.js";

const { values } = parseArgs({ options: {
  snapshot: { type: "string" }, output: { type: "string" }, import: { type: "boolean" },
} });
if (!values.snapshot || !values.output) {
  throw Error("Supply --snapshot with the WQ2 village delivery workbook bundle and --output with a checkpoint directory");
}
const snapshot = JSON.parse(await readFile(values.snapshot, "utf8"));
const year = snapshot.financial_year;
const capturedOn = snapshot.captured_on;
const fy = /^(\d{4})-(\d{4})$/.exec(year ?? "");
const report = snapshot.wq2_delivery?.village;
if (!fy || Number(fy[2]) !== Number(fy[1]) + 1 || !/^\d{4}-\d{2}-\d{2}$/.test(capturedOn) ||
    snapshot.state !== "Karnataka" || report?.records.length !== 31 ||
    report.records.reduce((sum, row) => sum + row.metrics.contaminated, 0) !== report.totals.contaminated) {
  throw Error("Expected a reconciled Karnataka WQ2 village delivery report");
}
const output = path.join(values.output, year, capturedOn, "WQ2-contaminated-samples");
await mkdir(output, { recursive: true });
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
const districts = report.records.filter(row => row.metrics.contaminated > 0);

async function save(file, value) {
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`);
  await rename(temporary, file);
}

function verify(result, district) {
  const expectedVillages = district.metrics.contaminated;
  if (result.status !== "success" || result.financialYear !== year || result.villagesProcessed !== expectedVillages ||
      result.failed.length || result.districtsDiscovered !== 31) {
    throw Error(`${result.message} Expected ${expectedVillages} villages. ${result.failed.map(row => row.error_message).join(" ")}`);
  }
  const byVillage = new Map();
  const sourceIds = new Set();
  for (const row of result.records) {
    const village = row.raw_data?.village_row;
    const sourceRow = row.raw_data?.sample_row;
    if (row.financial_year !== year || village?.StateId !== 15 || String(village.DistrictId) !== district.district_id ||
        String(village.VillageId) !== row.village_code || row.contamination_status !== "contaminated" ||
        !Number.isSafeInteger(village.total_sample) || village.total_sample < 1 ||
        !row.sample_id || sourceRow?.SampleId !== row.sample_id || sourceIds.has(row.source_record_id) ||
        !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(row.testing_date) ||
        row.testing_date < `${fy[1]}-04-01` || row.testing_date > `${fy[2]}-03-31`) {
      throw Error("Sample identity, geography, year or source count failed validation");
    }
    const counts = byVillage.get(row.village_code) ?? { expected: village.total_sample, actual: 0 };
    if (counts.expected !== village.total_sample) throw Error("Inconsistent source totals for a village");
    counts.actual++;
    byVillage.set(row.village_code, counts);
    sourceIds.add(row.source_record_id);
  }
  if (byVillage.size !== expectedVillages || [...byVillage.values()].some(counts => counts.expected !== counts.actual)) {
    throw Error("Contaminated village or sample counts differ from the government reports");
  }
}

const db = values.import ? requireAdminSupabaseClient() : null;
const completed = [];
const failed = [];
for (const district of districts) {
  const file = path.join(output, `${district.district_id}.json`);
  try {
    let result;
    try {
      result = JSON.parse(await readFile(file, "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      if (today !== capturedOn) throw Error("A historical capture needs a saved village sample report");
      result = await collectWqmisReport({ district: district.district, financialYear: year, pType: "7",
        maxVillages: district.metrics.contaminated + 1, maxSamples: Number.POSITIVE_INFINITY });
      verify(result, district);
      await save(file, result);
    }
    verify(result, district);
    const summary = { district: district.district, villages: result.villagesProcessed, extracted: result.records.length };
    if (db) {
      const stored = await upsertWqmisRecords(result.records, [], "wqmis-verified-district-sync");
      const ids = result.records.map(row => row.source_record_id);
      const [{ data: records, error: readError }, { data: samples, error: sampleError }] = await Promise.all([
        db.from("wqmis_normalized_records").select("source_record_id,sample_id,village_code,testing_date,financial_year")
          .eq("source", "JJM_WQMIS").eq("report_type", "WQ2").in("source_record_id", ids),
        db.from("water_quality_samples").select("source_record_id").eq("source", "JJM_WQMIS").in("source_record_id", ids),
      ]);
      if (readError || sampleError) throw Error((readError ?? sampleError).message);
      const byId = new Map(records.map(row => [row.source_record_id, row]));
      if (records.length !== ids.length || samples.length !== ids.length || result.records.some(row =>
        ["sample_id", "village_code", "testing_date", "financial_year"].some(key => byId.get(row.source_record_id)?.[key] !== row[key])
      )) throw Error("Supabase read-back differs from the checked samples");
      summary.verified = samples.length;
      summary.inserted = stored.importedCount;
      summary.duplicates = stored.duplicateCount;
    }
    completed.push(summary);
    console.log(JSON.stringify(summary));
  } catch (error) {
    failed.push({ district: district.district, error: error.message });
    console.error(`${district.district}: ${error.message}`);
  }
}
await save(path.join(output, "summary.json"), { financial_year: year, captured_on: capturedOn,
  expected_villages: report.totals.contaminated, completed, failed });
if (failed.length) process.exitCode = 1;
