import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import XLSX from "xlsx";
import { requireAdminSupabaseClient } from "../src/lib/supabase.js";

const STATE = "Karnataka";
const URL = "https://ejalshakti.gov.in/WQMIS/Report/Report_L";
const keys = ["sources", "groundwater_sources", "groundwater_annual_plan", "groundwater_h1",
  "groundwater_h2", "groundwater_achieved", "surface_water_sources", "surface_water_annual_plan",
  "surface_water_q1", "surface_water_q2", "surface_water_q3", "surface_water_q4",
  "surface_water_achieved", "planned", "achieved"];

const nameKey = name => name.normalize("NFC").trim().replaceAll(/\s+/g, " ").toLowerCase();
const sourceFlags = cells => cells.map(value => value === "Yes" ? 1 : 0);
const blankMetrics = () => Object.fromEntries(keys.map(key => [key, 0]));

async function readPages(query) {
  const size = 500;
  const rows = [];
  for (let offset = 0; ; offset += size) {
    const { data, error } = await query().order("area_key").range(offset, offset + size - 1);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < size) return rows;
  }
}

function addSource(metrics, category, flags) {
  const groundwater = category === "Ground Water";
  const [h1, h2, q1, q2, q3, q4] = flags;
  const plan = groundwater ? 2 : 4;
  const achieved = groundwater ? h1 + h2 : q1 + q2 + q3 + q4;
  metrics.sources++;
  metrics.planned += plan;
  metrics.achieved += achieved;
  if (groundwater) {
    metrics.groundwater_sources++;
    metrics.groundwater_annual_plan += plan;
    metrics.groundwater_h1 += h1;
    metrics.groundwater_h2 += h2;
    metrics.groundwater_achieved += achieved;
  } else {
    metrics.surface_water_sources++;
    metrics.surface_water_annual_plan += plan;
    metrics.surface_water_q1 += q1;
    metrics.surface_water_q2 += q2;
    metrics.surface_water_q3 += q3;
    metrics.surface_water_q4 += q4;
    metrics.surface_water_achieved += achieved;
  }
}

async function main() {
  const [capturedOn, ...filenames] = process.argv.slice(2);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(capturedOn ?? "") || !filenames.length) {
    throw new Error("Usage: node --env-file=.env.local scripts/import-wqmis-villages.js YYYY-MM-DD workbook.xls [workbook.xls ...]");
  }
  const db = requireAdminSupabaseClient();
  const completed = [];
  for (const filename of filenames) {
    try {
      completed.push(await importWorkbook(db, capturedOn, filename));
    } catch (error) {
      console.error(`${filename}: ${error.message}`);
      process.exitCode = 1;
    }
  }
  for (const report of completed) console.log(JSON.stringify(report));
}

async function importWorkbook(db, capturedOn, filename) {
  const bytes = await readFile(filename);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const workbook = XLSX.read(bytes, { type: "buffer" });
  if (workbook.SheetNames.length !== 1) throw new Error("Expected a single official source worksheet");
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {
    header: 1, blankrows: false, defval: "", raw: false,
  });
  const heading = rows.shift()?.[0] ?? "";
  const metadata = /List of source\s+Financial Year: (\d{4}-\d{4})\|\| State: Karnataka\|\| District: ([^|]+)\|\| Source Type: Both\(Ground Water & Surface Water\)/i.exec(heading);
  if (!metadata) throw new Error("Expected an official Karnataka district export covering both source types");
  const [, year, districtName] = metadata;
  const { data: district, error: districtError } = await db.from("wqmis_district_snapshots")
    .select("district_id,metrics").eq("state", STATE).eq("financial_year", year)
    .eq("captured_on", capturedOn).eq("report_type", "WQ1").ilike("district", districtName.trim()).single();
  if (districtError) throw new Error(districtError.message);

  const query = level => db.from("wqmis_detail_snapshots").select("area_key,district_id,block_id,gram_panchayat_id,area_name,metrics")
    .eq("state", STATE).eq("financial_year", year).eq("captured_on", capturedOn)
    .eq("report_type", "WQ1").eq("test_mode", "all").eq("district_id", district.district_id)
    .eq("geographic_level", level);
  const [blocks, panchayats, villages] = await Promise.all(["block", "gram_panchayat", "village"]
    .map(level => readPages(() => query(level))));
  const blockByName = new Map(blocks.map(block => [nameKey(block.area_name), block]));
  const gpByName = new Map(panchayats.map(gp => [`${gp.block_id}/${nameKey(gp.area_name)}`, gp]));
  const villageByName = new Map(villages.map(v => [`${v.gram_panchayat_id}/${nameKey(v.area_name)}`, v]));
  const grouped = new Map();
  const parentTotals = new Map();
  const seen = new Set();
  const districtTotals = blankMetrics();

  for (const row of rows) {
    const [blockName, gpName, villageName, , , category, sourceId] = row;
    const flags = row.slice(9, 15);
    if (!blockName || !gpName || !villageName || !/^\d+$/.test(sourceId) || seen.has(sourceId) ||
        !["Ground Water", "Surface Water"].includes(category) || flags.length !== 6 ||
        flags.some(flag => !["Yes", "No", ""].includes(flag))) throw new Error(`Invalid or repeated source row ${sourceId}`);
    seen.add(sourceId);
    const values = sourceFlags(flags);
    addSource(districtTotals, category, values);
    const block = blockByName.get(nameKey(blockName));
    const gp = gpByName.get(`${block?.block_id}/${nameKey(gpName)}`);
    if (!gp) throw new Error(`Missing verified panchayat ${blockName} / ${gpName}`);
    const parent = parentTotals.get(gp.gram_panchayat_id) ?? blankMetrics();
    addSource(parent, category, values);
    parentTotals.set(gp.gram_panchayat_id, parent);
    const groupKey = `${gp.gram_panchayat_id}/${nameKey(villageName)}`;
    const village = grouped.get(groupKey) ?? { gp, name: villageName, metrics: blankMetrics() };
    addSource(village.metrics, category, values);
    grouped.set(groupKey, village);
  }
  if (keys.some(key => districtTotals[key] !== district.metrics[key])) {
    throw new Error(`The district source aggregates did not match WQ1: ${keys.filter(key => districtTotals[key] !== district.metrics[key]).join(", ")}`);
  }
  const rejected = new Map();
  for (const gp of panchayats) {
    const totals = parentTotals.get(gp.gram_panchayat_id) ?? blankMetrics();
    const mismatches = keys.filter(key => totals[key] !== gp.metrics[key]);
    if (mismatches.length) rejected.set(gp.gram_panchayat_id, {
      block: blocks.find(block => block.block_id === gp.block_id)?.area_name,
      panchayat: gp.area_name,
      metrics: mismatches,
      export_sources: totals.sources,
      report_sources: gp.metrics.sources,
    });
  }

  const verified = [...grouped].filter(([, village]) => !rejected.has(village.gp.gram_panchayat_id));
  const inserts = verified.map(([key, village]) => {
    const existing = villageByName.get(key);
    return {
      state: STATE, financial_year: year, captured_on: capturedOn, report_type: "WQ1", test_mode: "all",
      geographic_level: "village", district_id: district.district_id, block_id: village.gp.block_id,
      gram_panchayat_id: village.gp.gram_panchayat_id,
      area_key: existing?.area_key ?? `${village.gp.area_key}/${village.name}`,
      area_name: existing?.area_name ?? village.name,
      metrics: { ...existing?.metrics, ...village.metrics, source_export_sha256: sha256 }, source_url: URL,
    };
  });
  for (let index = 0; index < inserts.length; index += 200) {
    const { error } = await db.from("wqmis_detail_snapshots").upsert(inserts.slice(index, index + 200), {
      onConflict: "state,financial_year,captured_on,report_type,test_mode,geographic_level,area_key",
    });
    if (error) throw new Error(error.message);
  }
  const stored = await readPages(() => query("village"));
  const readBack = new Map(stored.map(row => [row.area_key, row.metrics]));
  for (const row of inserts) {
    if (Object.entries(row.metrics).some(([key, value]) => readBack.get(row.area_key)?.[key] !== value)) {
      throw new Error(`Supabase verification failed for ${row.area_name}`);
    }
  }
  return {
    district: districtName.trim(), source_rows: seen.size, blocks: blocks.length,
    verified_panchayats: panchayats.length - rejected.size, rejected_panchayats: [...rejected.values()],
    village_rows: grouped.size, verified_village_rows: inserts.length,
    verified_sources: inserts.reduce((sum, row) => sum + row.metrics.sources, 0), sha256,
  };
}

await main();
