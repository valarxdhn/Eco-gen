import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import XLSX from "xlsx";
import { requireAdminSupabaseClient } from "../src/lib/supabase.js";

const reports = {
  WQ1: {
    path: "Report_L",
    signature: "Number of Schemes",
    metrics: `schemes sources groundwater_sources groundwater_annual_plan groundwater_h1 groundwater_h1_pct groundwater_h2 groundwater_h2_pct groundwater_achieved groundwater_achieved_pct groundwater_pre_monsoon groundwater_post_monsoon surface_water_sources surface_water_annual_plan surface_water_q1 surface_water_q1_pct surface_water_q2 surface_water_q2_pct surface_water_q3 surface_water_q3_pct surface_water_q4 surface_water_q4_pct surface_water_achieved surface_water_achieved_pct surface_water_pre_monsoon surface_water_post_monsoon planned achieved achieved_pct`,
  },
  WQ2: {
    path: "Report_remedial",
    signature: "Storage structures",
    metrics: "storage_structures storage_tested storage_contaminated storage_remediated",
  },
  WQ5: {
    path: "rpt_ftk_testing_village",
    signature: "No. of villages",
    metrics: `villages villages_ph villages_frc villages_turbidity villages_tds villages_total_hardness villages_geogenic villages_tested ftk_utilised villages_without_ftk samples_tested members honorarium_per_test schools_with_demonstrations anganwadis_with_demonstrations`,
  },
};

const districts = `187:Bagalkote|190:Ballari|189:Belagavi|188:Bengaluru Rural|194:Bengaluru Urban|191:Bidar|212:Chamarajanagara|612:Chikkaballapura|193:Chikkamagaluru|213:Chitradurga|195:Dakshina Kannada|210:Davangere|196:Dharwad|208:Gadag|198:Hassan|209:Haveri|197:Kalaburagi|199:Kodagu|200:Kolar|207:Koppal|201:Mandya|202:Mysuru|203:Raichur|613:Ramanagara|204:Shivamogga|205:Tumakuru|211:Udupi|206:Uttara Kannada|822:Vijayanagar|192:Vijayapura|690:Yadgir`
  .split("|").map(entry => entry.split(":"));
const districtCodes = new Map(districts.map(([id, name]) => [name.toLowerCase(), id]));

function reconcileDistricts(records, totals, type) {
  const ids = new Set(records.map(record => record.district_id));
  const missing = districts.filter(([id]) => !ids.has(id)).map(([, name]) => name);
  if (missing.length || records.length !== districts.length) {
    throw new Error(`${type}: incomplete or duplicate district coverage (${missing.join(", ")})`);
  }
  const reconciled = reports[type].metrics.split(" ")
    .filter(key => !key.endsWith("_pct") && key !== "honorarium_per_test");
  for (const key of reconciled) {
    const sum = records.reduce((total, row) => total + row.metrics[key], 0);
    if (sum !== totals[key]) throw new Error(`${type}: ${key} districts sum to ${sum}; published total is ${totals[key]}`);
  }
  return reconciled;
}

function normalizeMetrics(row, keys, report) {
  return Object.fromEntries(keys.map((key, index) => {
    const raw = String(row[index + 2] ?? "").trim();
    if (key === "honorarium_per_test" && raw === "--") return [key, null];
    if (!/^\d+(?:,\d+)*(?:\.\d+)?$/.test(raw)) {
      throw new Error(`${report}: ${row[1]} has an invalid ${key} value`);
    }
    const value = Number(raw.replaceAll(",", ""));
    if (!Number.isFinite(value) || (!key.endsWith("_pct") && key !== "honorarium_per_test" && !Number.isSafeInteger(value))) {
      throw new Error(`${report}: ${row[1]} has an invalid ${key} number`);
    }
    return [key, value];
  }));
}

function normalizeExport(file, type) {
  const spec = reports[type];
  const workbook = XLSX.read(file, { type: "buffer" });
  if (workbook.SheetNames.length !== 1) throw new Error(`${type}: expected one district worksheet`);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", blankrows: false, raw: false });
  if (rows[0]?.[1] !== "District" || rows[0]?.[2] !== spec.signature) {
    throw new Error(`${type}: expected the Karnataka district table for ${spec.signature}`);
  }

  const keys = spec.metrics.split(" ");
  const totals = rows.filter(row => row[1] === "Total").map(row => normalizeMetrics(row, keys, type));
  if (!totals.length || totals.some(row => JSON.stringify(row) !== JSON.stringify(totals[0]))) {
    throw new Error(`${type}: missing or conflicting government totals`);
  }

  const byDistrict = new Map();
  let duplicates = 0;
  for (const row of rows.filter(row => /^\d+$/.test(row[0]))) {
    const district = row[1].trim();
    const district_id = districtCodes.get(district.toLowerCase());
    if (!district_id) throw new Error(`${type}: unexpected district ${district}`);
    const metrics = normalizeMetrics(row, keys, type);
    const previous = byDistrict.get(district_id);
    if (previous) {
      if (JSON.stringify(previous.metrics) !== JSON.stringify(metrics)) throw new Error(`${type}: conflicting ${district} rows`);
      duplicates++;
    } else {
      byDistrict.set(district_id, { district_id, district, metrics });
    }
  }
  const records = [...byDistrict.values()];
  const recorded = totals[0];
  return {
    source_url: `https://ejalshakti.gov.in/WQMIS/Report/${spec.path}`,
    sha256: createHash("sha256").update(file).digest("hex"),
    records,
    totals: recorded,
    reconciled: reconcileDistricts(records, recorded, type),
    duplicates,
  };
}

async function importReport(snapshot, type, report) {
  const db = requireAdminSupabaseClient();
  const rows = report.records.map(record => ({
    ...record,
    state: snapshot.state,
    financial_year: snapshot.financial_year,
    captured_on: snapshot.captured_on,
    report_type: type,
    source_url: report.source_url,
    source_sha256: report.sha256,
  }));
  const { error } = await db.from("wqmis_district_snapshots").upsert(rows, {
    onConflict: "state,financial_year,captured_on,report_type,district_id",
  });
  if (error) throw new Error(`${type}: Supabase import failed (${error.code}) ${error.message}`);

  const { data, error: verifyError } = await db.from("wqmis_district_snapshots")
    .select("district_id,district,metrics,source_sha256")
    .eq("state", snapshot.state).eq("financial_year", snapshot.financial_year)
    .eq("captured_on", snapshot.captured_on).eq("report_type", type);
  if (verifyError) throw new Error(`${type}: Supabase verification failed (${verifyError.code}) ${verifyError.message}`);
  const stored = new Map(data.map(record => [record.district_id, record]));
  if (stored.size !== rows.length || rows.some(row => {
    const actual = stored.get(row.district_id);
    return actual?.district !== row.district || actual?.source_sha256 !== report.sha256 ||
      Object.entries(row.metrics).some(([key, value]) => actual.metrics[key] !== value);
  })) throw new Error(`${type}: Supabase rows differ from the reconciled report`);
  console.log(`${type}: ${stored.size} district rows verified in Supabase`);
}

const { values: flags } = parseArgs({ options: {
  wq1: { type: "string" }, wq2: { type: "string" }, wq5: { type: "string" },
  "captured-on": { type: "string" }, "financial-year": { type: "string" },
  output: { type: "string" }, import: { type: "boolean" },
} });
const output = flags.output ?? "data/official/wqmis-karnataka-2026-27.json";
const capturedOn = flags["captured-on"];
const year = flags["financial-year"];
const fiscalYear = /^(\d{4})-(\d{4})$/.exec(year ?? "");
if (!/^\d{4}-\d{2}-\d{2}$/.test(capturedOn ?? "") || !Number.isFinite(Date.parse(capturedOn)) ||
    !new Date(capturedOn).toISOString().startsWith(capturedOn) || !fiscalYear ||
    Number(fiscalYear[2]) !== Number(fiscalYear[1]) + 1 || capturedOn < `${fiscalYear[1]}-04-01`) {
  throw new Error("Supply the export's capture date and selected financial year with --captured-on and --financial-year");
}
const snapshot = await readFile(output, "utf8").then(JSON.parse).catch(error => {
  if (error.code !== "ENOENT") throw error;
  return { state: "Karnataka", financial_year: year, captured_on: capturedOn, reports: {} };
});
if (snapshot.captured_on !== capturedOn || snapshot.financial_year !== year || snapshot.state !== "Karnataka") {
  throw new Error("The output already contains a different snapshot; specify a distinct --output path");
}

for (const type of Object.keys(reports)) {
  const source = flags[type.toLowerCase()];
  if (source) {
    snapshot.reports[type] = normalizeExport(await readFile(source), type);
    const temporary = `${output}.${process.pid}.tmp`;
    await writeFile(temporary, `${JSON.stringify(snapshot, null, 2)}\n`);
    await rename(temporary, output);
  }
  const report = snapshot.reports[type];
  if (!report) continue;
  const reconciled = reconcileDistricts(report.records, report.totals, type);
  console.log(`${type}: ${report.records.length} districts, ${reconciled.length} totals matched, ${report.duplicates} duplicate rows`);
}
if (!Object.keys(snapshot.reports).length) throw new Error("Supply at least one WQMIS export with --wq1, --wq2 or --wq5");
if (flags.import) {
  for (const type of Object.keys(reports)) {
    if (snapshot.reports[type]) await importReport(snapshot, type, snapshot.reports[type]);
  }
}
