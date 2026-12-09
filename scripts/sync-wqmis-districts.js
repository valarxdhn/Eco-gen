import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import XLSX from "xlsx";
import { requireAdminSupabaseClient } from "../src/lib/supabase.js";
import { archiveWqmisRows } from "./wqmis-archive.mjs";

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
  WQ3: {
    path: "Report_lab",
    signature: "District level labs",
    metrics: "district_labs accredited_district_labs block_labs accredited_block_labs subdivisional_labs accredited_subdivisional_labs mobile_labs accredited_mobile_labs regional_labs regional_as_district_labs accredited_regional_labs accredited_regional_as_district_labs wtp_labs accredited_wtp_labs laboratories accredited_laboratories districts_without_district_lab",
  },
  L2: {
    path: "Labtesting_source_deleivery",
    signature: "No. of Samples Submitted online",
    districtHeader: "District name",
    metrics: "samples_submitted submitted_not_received samples_received received_not_tested samples_tested chemical_tests bacteriological_tests inconclusive contaminated chemical_contamination bacteriological_contamination remediated chemical_remediation bacteriological_remediation",
  },
};
const deliveryScopes = { village: "Villages", school: "Schools", anganwadi: "Anganwadi centres" };
for (const [scope, signature] of Object.entries(deliveryScopes)) {
  reports[`WQ2-${scope}`] = {
    path: reports.WQ2.path, signature, metrics: "delivery_points tested contaminated remediated",
  };
}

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

function reconcileWq5Modes(snapshot) {
  const all = snapshot.reports.WQ5;
  const { ftk, lab } = snapshot.wq5_modes ?? {};
  if (!all || !ftk || !lab) return;
  const ftkCounts = new Map(ftk.records.map(row => [row.district_id, row.metrics.samples_tested]));
  const labCounts = new Map(lab.records.map(row => [row.district_id, row.metrics.samples_tested]));
  for (const { district_id, district, metrics } of all.records) {
    if (metrics.samples_tested !== ftkCounts.get(district_id) + labCounts.get(district_id)) {
      throw new Error(`WQ5: All sample count differs from FTK + Lab for ${district}`);
    }
  }
  console.log("WQ5: All sample counts equal FTK + Lab in all 31 districts");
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
  const sheets = workbook.SheetNames.map(name => XLSX.utils.sheet_to_json(workbook.Sheets[name], {
    header: 1, defval: "", blankrows: false, raw: false,
  }));
  const [rows, sourcePage] = sheets;
  if (sheets.length !== 1 && !(type === "L2" && sheets.length === 2 && sourcePage.length === 2 &&
      sourcePage[0][0]?.trim() === "Source: https://ejalshakti.gov.in" &&
      sourcePage[1][1]?.startsWith("Report Printed On "))) {
    throw new Error(`${type}: unexpected worksheet layout`);
  }
  if (rows[0]?.[1] !== (spec.districtHeader ?? "District") || rows[0]?.[2] !== spec.signature) {
    throw new Error(`${type}: expected the Karnataka district table for ${spec.signature}`);
  }

  const keys = spec.metrics.split(" ");
  const totals = rows.filter(row => row[1] === "Total" || row[0] === "Total")
    .map(row => normalizeMetrics(row, keys, type));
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

async function importReport(snapshot, type, report, mode) {
  const db = requireAdminSupabaseClient();
  const scope = {
    state: snapshot.state,
    financial_year: snapshot.financial_year,
    captured_on: snapshot.captured_on,
    report_type: type,
    ...(mode ? { test_mode: mode, geographic_level: "district" } : {}),
  };
  const rows = report.records.map(({ district_id, district, metrics }) => ({
    ...scope, district_id, metrics, source_url: report.source_url,
    ...(mode ? { area_name: district, area_key: district_id } : { district, source_sha256: report.sha256 }),
  }));
  const table = mode ? "wqmis_detail_snapshots" : "wqmis_district_snapshots";
  const identity = mode ? "area_key" : "district_id";
  const label = mode ? `${type} ${mode.toUpperCase()}` : type;
  const { data: inserted, error } = await db.from(table).upsert(rows, {
    onConflict: [...Object.keys(scope), identity].join(","),
    ignoreDuplicates: true,
  }).select(identity);
  if (error) throw new Error(`${label}: Supabase import failed (${error.code}) ${error.message}`);

  const { data, error: verifyError } = await db.from(table)
    .select(Object.keys(rows[0]).join(",")).match(scope);
  if (verifyError) throw new Error(`${label}: Supabase verification failed (${verifyError.code}) ${verifyError.message}`);
  const stored = new Map(data.map(record => [record[identity], record]));
  if (stored.size !== rows.length || rows.some(({ metrics, ...row }) => {
    const actual = stored.get(row[identity]);
    return !actual || Object.entries(row).some(([key, value]) => actual[key] !== value) ||
      Object.entries(metrics).some(([key, value]) => actual.metrics[key] !== value);
  })) throw new Error(`${label}: Supabase rows differ from the reconciled report`);
  console.log(`${label}: ${stored.size} district rows verified in Supabase, ${inserted.length} inserted, ${stored.size - inserted.length} already present`);
}

async function archiveDistrictReport(snapshot, type, report, { identity, scope, financialYear }) {
  const rows = report.records.map(record => ({
    source_record_id: `${identity}:${snapshot.state}:${snapshot.captured_on}:${record.district_id}`,
    raw_data: {
      ...record, state: snapshot.state, captured_on: snapshot.captured_on, scope,
      ...(financialYear && { financial_year: financialYear }),
      source_url: report.source_url, source_sha256: report.sha256,
    },
  }));
  const { verified, inserted, existing } = await archiveWqmisRows(type, rows);
  console.log(`${type} (${scope}): ${verified} archive rows verified in Supabase, ${inserted} inserted, ${existing} already present`);
}

const { values: flags } = parseArgs({ options: {
  wq1: { type: "string" }, wq2: { type: "string" }, wq5: { type: "string" },
  wq3: { type: "string" }, l2: { type: "string" }, "wq5-ftk": { type: "string" }, "wq5-lab": { type: "string" },
  "wq2-village": { type: "string" }, "wq2-school": { type: "string" }, "wq2-anganwadi": { type: "string" },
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

const districtTypes = ["WQ1", "WQ2", "WQ5"];
const modes = ["ftk", "lab"];
snapshot.wq5_modes ??= {};
snapshot.wq2_delivery ??= {};
const jobs = [
  ...districtTypes.map(type => ({ type, flag: type.toLowerCase(), target: snapshot.reports, key: type })),
  ...modes.map(mode => ({ type: "WQ5", flag: `wq5-${mode}`, target: snapshot.wq5_modes, key: mode, mode })),
  ...Object.keys(deliveryScopes).map(key => ({
    type: `WQ2-${key}`, flag: `wq2-${key}`, target: snapshot.wq2_delivery, key,
  })),
  { type: "WQ3", flag: "wq3", target: snapshot, key: "laboratory_snapshot" },
  { type: "L2", flag: "l2", target: snapshot, key: "laboratory_testing_snapshot" },
];
for (const { type, flag, target, key } of jobs) {
  if (flags[flag]) target[key] = normalizeExport(await readFile(flags[flag]), type);
  const report = target[key];
  if (!report) continue;
  const reconciled = reconcileDistricts(report.records, report.totals, type);
  console.log(`${flag.toUpperCase()}: ${report.records.length} districts, ${reconciled.length} totals matched, ${report.duplicates} duplicate rows`);
}
if (!jobs.some(({ target, key }) => target[key])) throw new Error("Supply at least one WQMIS district workbook");
reconcileWq5Modes(snapshot);
if (jobs.some(({ flag }) => flags[flag])) {
  const temporary = `${output}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(snapshot, null, 2)}\n`);
  await rename(temporary, output);
}
if (flags.import) {
  for (const { type, target, key, mode } of jobs) {
    if (districtTypes.includes(type) && target[key]) await importReport(snapshot, type, target[key], mode);
  }
  if (snapshot.laboratory_snapshot) {
    await archiveDistrictReport(snapshot, "WQ3", snapshot.laboratory_snapshot, {
      identity: "district-directory", scope: "current district laboratory directory",
    });
  }
  for (const [key, report] of Object.entries(snapshot.wq2_delivery)) {
    await archiveDistrictReport(snapshot, "WQ2", report, {
      identity: `district-delivery-${key}:${year}`, scope: `${deliveryScopes[key]} delivery points`, financialYear: year,
    });
  }
}
