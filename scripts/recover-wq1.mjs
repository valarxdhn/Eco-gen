import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { openReport } from "./wq1-report.mjs";
import { requireAdminSupabaseClient } from "../src/lib/supabase.js";

const { values: options } = parseArgs({ options: {
  "captured-on": { type: "string" }, "financial-year": { type: "string" },
  "checkpoint-dir": { type: "string" }, district: { type: "string", multiple: true },
  "verify-panchayat-totals": { type: "boolean" },
} });
const capturedOn = options["captured-on"];
const year = options["financial-year"];
const fy = /^(\d{4})-(\d{4})$/.exec(year ?? "");
if (!/^\d{4}-\d{2}-\d{2}$/.test(capturedOn ?? "") || !Number.isFinite(Date.parse(capturedOn)) ||
    !new Date(capturedOn).toISOString().startsWith(capturedOn) || !fy || Number(fy[2]) !== Number(fy[1]) + 1 ||
    capturedOn < `${fy[1]}-04-01` || options.district?.some(id => !/^\d+$/.test(id))) {
  throw Error("Supply --captured-on YYYY-MM-DD and --financial-year YYYY-YYYY, optionally with repeatable --district IDs");
}
const scope = { state: "Karnataka", financial_year: year, captured_on: capturedOn, report_type: "WQ1" };
const root = path.join(options["checkpoint-dir"] ?? ".data/wqmis", year, capturedOn, "WQ1");
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
if (new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname !== "ytbzwvtcptjdswrgumyz.supabase.co") throw Error("Unexpected Supabase project");
const db = requireAdminSupabaseClient();
let report;
const { data: districtRows, error: districtError } = await db.from("wqmis_district_snapshots")
  .select("district_id,district,metrics").match(scope).order("district_id");
if (districtError) throw Error(districtError.message);
if (districtRows.length !== 31) throw Error(`Expected a reconciled WQ1 district snapshot, found ${districtRows.length} districts`);
const selected = new Set(options.district ?? districtRows.map(row => row.district_id));
const districts = districtRows.filter(row => selected.has(row.district_id));
if (selected.size !== districts.length) throw Error("A requested district ID is absent from the verified WQ1 snapshot");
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
      .in("geographic_level",["block","gram_panchayat","village"]).order("geographic_level").order("area_key").range(start,start+499);
    if (error) throw Error(error.message);
    result.push(...data);
    if (data.length < 500) return result;
  }
}

async function recover(parent) {
  const id = parent.district_id;
  const dir = path.join(root,id);
  await mkdir(dir,{recursive:true});
  let duplicates = 0;
  async function fetchGroup(block = 0, gp = 0) {
    const file = path.join(dir,block + "-" + gp + ".json");
    let raw;
    try { raw = JSON.parse(await readFile(file,"utf8")); }
    catch (e) {
      if (e.code !== "ENOENT") throw e;
      if (today !== capturedOn) throw Error(`Missing saved report for ${block}/${gp}. The live portal cannot supply a historical capture date.`);
      report ??= await openReport(year);
      raw = await report(id,block,gp);
      await save(file,raw);
    }
    const children = new Map();
    for (const r of raw) {
      if (String(r.StateId) !== "15" || String(r.DistrictId) !== id ||
          (block && r.BlockId !== block) || (gp && r.GramPanchayatId !== gp) ||
          (!block && r.GramPanchayatId !== 0) || (!gp && r.VillageId !== 0)) throw Error("Hierarchy mismatch");
      const child = gp ? r.VillageId : block ? r.GramPanchayatId : r.BlockId;
      const name = (gp ? r.VillageName : block ? r.PanchayatName : r.BlockName)?.normalize("NFC").trim();
      if (!Number.isSafeInteger(child) || child <= 0 || !name) throw Error("Missing official ID or name");
      const row = { child, name, metrics: metrics(r) };
      const previous = children.get(child);
      if (previous) {
        if (!isDeepStrictEqual(previous, row)) throw Error("Conflicting geographic ID " + child);
        duplicates++;
      }
      children.set(child, row);
    }
    return [...children.values()];
  }
  const blocks = await fetchGroup();
  // WQ1 displays schemes at district level and supplies zero in its block rows.
  const {schemes: districtSchemes,...additiveDistrictMetrics} = parent.metrics;
  if (blocks.some(b=>b.metrics.schemes)) reconcile({schemes:districtSchemes},blocks,id);
  reconcile(additiveDistrictMetrics,blocks,id);
  const records = new Map();
  const failures = [];
  const blockMismatches = [];
  const directlyVerified = new Set();
  function add(level,block,gp,child,directOnly = false) {
    const area_key = [id, block, ...(gp ? [gp] : []), ...(level === "village" ? [child.child] : [])].join("/");
    const row = {...scope,test_mode:"all",geographic_level:level,district_id:id,block_id:String(block),gram_panchayat_id:gp ? String(gp) : null,
      area_name:child.name,area_key,metrics:directOnly ? {...child.metrics, block_rollup_verified:false} : child.metrics,
      source_url:"https://ejalshakti.gov.in/WQMIS/Report/Report_L"};
    if (records.has(area_key)) {
      if (!isDeepStrictEqual(row,records.get(area_key))) throw Error("Conflicting identity " + area_key);
      duplicates++;
    }
    records.set(area_key,row);
    if (directOnly) directlyVerified.add(area_key);
  }
  for (const block of blocks) {
    add("block",block.child,null,block);
    let gps;
    try {
      gps = await fetchGroup(block.child);
    } catch (error) {
      failures.push({ block: block.name, error: error.message });
      continue;
    }
    let directOnly = false;
    try {
      reconcile(block.metrics,gps,block.name);
    } catch (error) {
      blockMismatches.push({ block: block.name, block_id: block.child, error: error.message });
      if (!options["verify-panchayat-totals"]) continue;
      directOnly = true;
    }
    for (const gp of gps) {
      if (!directOnly) add("gram_panchayat",block.child,gp.child,gp);
      try {
        const villages = await fetchGroup(block.child,gp.child);
        reconcile(gp.metrics,villages,block.name + "/" + gp.name);
        if (directOnly) add("gram_panchayat",block.child,gp.child,gp,true);
        for (const v of villages) add("village",block.child,gp.child,v,directOnly);
      } catch (error) {
        failures.push({ block: block.name, panchayat: gp.name, error: error.message });
      }
    }
    console.log(parent.district,block.name,"checked");
  }
  function check(rows) {
    for (const row of rows) if (!isDeepStrictEqual(records.get(row.area_key),row)) throw Error("Stored row conflict: " + row.area_key);
  }
  const verifiedRows = rows => failures.length || blockMismatches.length
    ? rows.filter(row => records.has(row.area_key)) : rows;
  const before = verifiedRows(await stored(id));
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
  const after = verifiedRows(await stored(id));
  check(after);
  if (after.length !== records.size) throw Error("Incomplete database read-back");
  const gpCount = after.filter(r=>r.geographic_level === "gram_panchayat").length;
  const result = {district:parent.district,id,blocks:blocks.length,panchayats:gpCount,
    villages:after.filter(r=>r.geographic_level === "village").length,inserted,updated:0,
    duplicates:duplicates+after.length-inserted,failures,block_mismatches:blockMismatches,
    direct_panchayat_rows:after.filter(row=>directlyVerified.has(row.area_key) && row.geographic_level === "gram_panchayat").length,
    direct_village_rows:after.filter(row=>directlyVerified.has(row.area_key) && row.geographic_level === "village").length};
  await save(path.join(dir,options["verify-panchayat-totals"] ? "verified-direct-panchayats.json" : "verified.json"),result);
  console.log(JSON.stringify(result));
  return failures.length + blockMismatches.length;
}
const errors = [];
for (const district of districts) {
  const id = district.district_id;
  const progress = path.join(root,id);
  try {
    if (await recover(district)) process.exitCode = 1;
  } catch (error) {
    const failure = {id,error:error.message,failed_at:new Date().toISOString()};
    errors.push(failure);
    await mkdir(progress,{recursive:true});
    await save(path.join(progress,"failure.json"),failure);
    console.error("District",id,"failed:",error.message);
  }
}
if (errors.length) process.exitCode = 1;
