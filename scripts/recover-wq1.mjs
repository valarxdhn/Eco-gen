import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { openReport } from "./wq1-report.mjs";
import { requireAdminSupabaseClient } from "../src/lib/supabase.js";

const scope = { state: "Karnataka", financial_year: "2026-2027", captured_on: "2026-12-08", report_type: "WQ1" };
const checkpoint = await readFile(process.argv[2], "utf8");
const root = path.join(path.dirname(process.argv[2]), "wq1-recovery-2026-12-08");
const ids = checkpoint.trim().split(/\r?\n/).slice(1).map(line => line.replaceAll('"', "").split(","))
  .filter(row => row[6] === "false").map(row => row[1]);
if (ids.length !== 16 || !ids.includes("196")) throw Error("Unexpected starting checkpoint");
if (new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname !== "ytbzwvtcptjdswrgumyz.supabase.co") throw Error("Unexpected Supabase project");
const db = requireAdminSupabaseClient();
const report = await openReport();
const detail = "wqmis_detail_snapshots";
const key = "state,financial_year,captured_on,report_type,test_mode,geographic_level,area_key";
const pct = (n, d) => d ? Number((100 * n / d).toFixed(2)) : 0;

function metrics(r) {
  const m = {};
  const copy = (key, field) => {
    if (!Number.isSafeInteger(r[field]) || r[field] < 0) throw Error("Invalid " + field);
    m[key] = r[field];
  };
  copy("sources", "totalsource");
  copy("schemes", "totalscheme");
  for (const [type, prefix, periods] of [["groundwater", "g", ["h1","h2"]], ["surface_water","s",["q1","q2","q3","q4"]]]) {
    copy(type + "_sources", prefix + "_total_sources");
    copy(type + "_annual_plan", prefix + "_test_plan");
    for (const season of ["pre","post"]) copy(type + "_" + season + "_monsoon", season + "_monsoon_" + (prefix === "g" ? "ground" : "surface"));
    let done = 0;
    for (const period of periods) {
      copy(type + "_" + period, period + "_test");
      done += r[period + "_test"];
      m[type + "_" + period + "_pct"] = pct(r[period + "_test"], m[type + "_sources"]);
    }
    m[type + "_achieved"] = done;
    m[type + "_achieved_pct"] = pct(done, m[type + "_annual_plan"]);
  }
  m.planned = m.groundwater_annual_plan + m.surface_water_annual_plan;
  m.achieved = m.groundwater_achieved + m.surface_water_achieved;
  m.achieved_pct = pct(m.achieved, m.planned);
  return m;
}

function reconcile(parent, children, label) {
  for (const [field, expected] of Object.entries(parent)) {
    if (field.endsWith("_pct")) continue;
    const actual = children.reduce((sum, child) => sum + child.metrics[field], 0);
    if (actual !== expected) throw Error(label + " " + field + ": " + actual + " vs " + expected);
  }
}

async function save(file, value) {
  const tmp = file + "." + process.pid + ".tmp";
  await writeFile(tmp, JSON.stringify(value));
  await rename(tmp, file);
}

async function stored(id) {
  const result = [];
  for (let start = 0; ; start += 500) {
    const {data,error} = await db.from(detail).select("*").match({...scope,test_mode:"all",district_id:id})
      .in("geographic_level",["gram_panchayat","village"]).order("geographic_level").order("area_key").range(start,start+499);
    if (error) throw Error(error.message);
    result.push(...data);
    if (data.length < 500) return result;
  }
}

async function recover(id) {
  const dir = path.join(root,id);
  await mkdir(dir,{recursive:true});
  async function fetchGroup(block = 0, gp = 0) {
    const file = path.join(dir,block + "-" + gp + ".json");
    let raw;
    try { raw = JSON.parse(await readFile(file,"utf8")); }
    catch (e) {
      if (e.code !== "ENOENT") throw e;
      raw = await report(id,block,gp);
      await save(file,raw);
    }
    return raw.map(r => {
      if (String(r.StateId) !== "15" || String(r.DistrictId) !== id ||
          (block && r.BlockId !== block) || (gp && r.GramPanchayatId !== gp) ||
          (!block && r.GramPanchayatId !== 0) || (!gp && r.VillageId !== 0)) throw Error("Hierarchy mismatch");
      const child = gp ? r.VillageId : block ? r.GramPanchayatId : r.BlockId;
      const name = (gp ? r.VillageName : block ? r.PanchayatName : r.BlockName)?.normalize("NFC").trim();
      if (!Number.isSafeInteger(child) || child <= 0 || !name) throw Error("Missing official ID or name");
      return { child, name, metrics:metrics(r) };
    });
  }
  const {data:parent,error} = await db.from("wqmis_district_snapshots").select("district,metrics").match({...scope,district_id:id}).single();
  if (error) throw Error(error.message);
  const blocks = await fetchGroup();
  // WQ1 displays schemes at district level and supplies zero in its block rows.
  const {schemes: districtSchemes,...additiveDistrictMetrics} = parent.metrics;
  if (blocks.some(b=>b.metrics.schemes)) reconcile({schemes:districtSchemes},blocks,id);
  reconcile(additiveDistrictMetrics,blocks,id);
  const records = new Map();
  let duplicates = 0;
  function add(level,block,gp,child) {
    const area_key = [id,block,gp,...(level === "village" ? [child.child] : [])].join("/");
    const row = {...scope,test_mode:"all",geographic_level:level,district_id:id,block_id:String(block),gram_panchayat_id:String(gp),
      area_name:child.name,area_key,metrics:child.metrics,source_url:"https://ejalshakti.gov.in/WQMIS/Report/Report_L"};
    if (records.has(area_key)) {
      if (!isDeepStrictEqual(row,records.get(area_key))) throw Error("Conflicting identity " + area_key);
      duplicates++;
    }
    records.set(area_key,row);
  }
  for (const block of blocks) {
    const gps = await fetchGroup(block.child);
    reconcile(block.metrics,gps,block.name);
    for (const gp of gps) {
      add("gram_panchayat",block.child,gp.child,gp);
      const villages = await fetchGroup(block.child,gp.child);
      reconcile(gp.metrics,villages,block.name + "/" + gp.name);
      for (const v of villages) add("village",block.child,gp.child,v);
    }
    console.log(parent.district,block.name,"validated");
  }
  function check(rows) {
    for (const row of rows) if (!isDeepStrictEqual(records.get(row.area_key),row)) throw Error("Stored row conflict: " + row.area_key);
  }
  const before = await stored(id);
  check(before);
  const present = new Set(before.map(r=>r.area_key));
  const missing = [...records.values()].filter(r=>!present.has(r.area_key));
  let inserted = 0;
  for (let start=0;start<missing.length;start+=200) {
    const {data,error} = await db.from(detail).upsert(missing.slice(start,start+200),{onConflict:key,ignoreDuplicates:true}).select("*");
    if (error) throw Error(error.message);
    check(data);
    inserted += data.length;
  }
  const after = await stored(id);
  check(after);
  if (after.length !== records.size) throw Error("Incomplete database read-back");
  const gpCount = after.filter(r=>r.geographic_level === "gram_panchayat").length;
  const result = {district:parent.district,id,panchayats:gpCount,villages:after.length-gpCount,inserted,updated:0,duplicates:duplicates+after.length-inserted};
  await save(path.join(dir,"verified.json"),result);
  console.log(JSON.stringify(result));
}
const errors = [];
for (const id of ["196",...ids.filter(id=>id !== "196")]) {
  const progress = path.join(root,id);
  try {
    await recover(id);
  } catch (error) {
    const failure = {id,error:error.message,failed_at:new Date().toISOString()};
    errors.push(failure);
    await mkdir(progress,{recursive:true});
    await save(path.join(progress,"failure.json"),failure);
    console.error("District",id,"failed:",error.message);
  }
}
if (errors.length) process.exitCode = 1;
