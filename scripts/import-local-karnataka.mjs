import { createHash } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { importFlaggedVillageSamples } from "./import-local-wq2.mjs";
import { DatabaseSync } from "node:sqlite";
import { parseCsvRecords } from "../src/lib/csv.js";
import { canonicalDistrict } from "../src/lib/karnatakaScope.js";
import { groundwaterDatasets, normalizeGroundwaterRecord } from "../src/lib/nwdpGroundwater.js";

const portal = "https://nwdp.nwic.gov.in";
const store = fileURLToPath(new URL("../.data/imports/", import.meta.url));

async function official(url) {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(90000) });
  if (response.status !== 200) throw new Error("Unexpected government HTTP status " + response.status);
  return response;
}

export async function downloadResource(dataset) {
  const meta = await (await official(portal + "/api/3/action/resource_show?id=" + dataset.id)).json();
  if (!meta.success || meta.result?.id !== dataset.id) throw new Error("Resource identity mismatch");
  const file = new URL(meta.result.url);
  if (file.origin !== portal || !file.pathname.includes("/resource/" + dataset.id + "/download/")) {
    throw new Error("Unexpected government download location");
  }
  const count = await (await official(portal + "/api/3/action/datastore_search?limit=0&resource_id=" + dataset.id)).json();
  if (!count.success || count.result?.resource_id !== dataset.id || !Number.isSafeInteger(count.result.total) || count.result.total <= 0) {
    throw new Error("Source count unavailable");
  }
  return {csv:await (await official(file)).text(), total:count.result.total};
}

export function importResource(db, kind, {csv,total}) {
  const dataset = groundwaterDatasets[kind];
  const digest = createHash("sha256").update(csv).digest("hex");
  const checked = new Date().toISOString();
  db.exec("BEGIN IMMEDIATE");
  try {
    const previous = db.prepare("SELECT * FROM feeds WHERE kind=?").get(kind);
    if (previous?.digest === digest && previous.total === total && db.prepare("SELECT json_type(record, '$.station.block') AS field FROM observations WHERE kind=? LIMIT 1").get(kind)?.field) {
      db.prepare("UPDATE feeds SET checked=? WHERE kind=?").run(checked,kind);
      db.exec("COMMIT");
      return {kind, unchanged:true, total};
    }
    const {headers,rows} = parseCsvRecords(csv,500000);
    if (!total || rows.length !== total || !["State","District","Station","Agency","Data Acquisition Time",
      kind === "level" ? "Groundwater Level Quarterly Manual (meter)" : "Potential of Hydrogen (pH)"].every(k=>headers.includes(k))) {
      throw new Error("Incomplete download or unexpected source columns");
    }
    db.prepare("DELETE FROM observations WHERE kind=?").run(kind);
    const save = db.prepare("INSERT INTO observations VALUES(?,?,?,?,?) ON CONFLICT(kind,id) DO NOTHING");
    let accepted = 0, excluded = 0, duplicates = 0;
    for (const raw of rows) {
      if (raw.State !== "Karnataka" || raw.Agency !== "CGWB") throw new Error("Source geography or agency changed");
      if (kind === "quality") raw["Electric Conductivity (I 1/4 S/cm)"] = raw["Electric Conductivity (μS/cm)"] ?? raw["Electric Conductivity (µS/cm)"] ?? raw["Electric Conductivity (I 1/4 S/cm)"];
      const r = normalizeGroundwaterRecord(raw,kind);
      const district = canonicalDistrict(raw.District);
      if (!r || !district) { excluded++; continue; }
      const station = {id:r.stationKey,station_name:r.station,state:r.state,district:r.district,block:r.block ?? null,village:r.village ?? null,latitude:r.latitude,longitude:r.longitude};
      const record = kind === "level"
        ? {id:r.recordKey,station,observed_at:r.observedAt,measured_value:r.level,unit:"m"}
        : {id:r.recordKey,station,sample_collection_date:r.observedAt.slice(0,10),parameters:r.parameters.map(p=>({parameter_name:p.name,measured_value:p.value,unit:p.unit}))};
      if (save.run(kind,r.recordKey,district,r.observedAt,JSON.stringify(record)).changes) accepted++; else duplicates++;
    }
    if (!accepted) throw new Error("No verified Karnataka observations");
    db.prepare("INSERT OR REPLACE INTO feeds VALUES(?,?,?,?,?,?)").run(kind,dataset.id,digest,total,accepted,checked);
    db.exec("COMMIT");
    return {kind,total,accepted,excluded,duplicates};
  } catch (error) { db.exec("ROLLBACK"); throw error; }
}

export function openStore(filename) {
  const db = new DatabaseSync(filename);
  db.exec("PRAGMA busy_timeout=15000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS feeds(kind TEXT PRIMARY KEY,resource TEXT,digest TEXT,total INTEGER,accepted INTEGER,checked TEXT); CREATE TABLE IF NOT EXISTS observations(kind TEXT,id TEXT,district TEXT,observed TEXT,record TEXT,PRIMARY KEY(kind,id)); CREATE INDEX IF NOT EXISTS observation_date ON observations(kind,observed DESC,id); CREATE INDEX IF NOT EXISTS district_date ON observations(kind,district,observed DESC,id)");
  return db;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  mkdirSync(store,{recursive:true});
  const db = openStore(path.join(store,"groundwater.sqlite"));
  try {
    for (const [kind,dataset] of Object.entries(groundwaterDatasets)) {
      try { console.log(JSON.stringify(importResource(db,kind,await downloadResource(dataset)))); }
      catch (error) { console.error(kind + ": " + error.message); process.exitCode=1; }
    }
    try { console.log(JSON.stringify(await importFlaggedVillageSamples(db))); }
    catch (error) { console.error("WQ2 import failed",error.code ?? error.name); process.exitCode=1; }
  } finally { db.close(); }
  // Only refresh an existing local demo. No Supabase credentials or hosted writes.
  if (path.resolve(process.cwd(),".data","imports") === path.resolve(store)) {
    if (existsSync(path.join(store,"wqmis-samples.json"))) {
      try { await import("./refresh-demo-samples.mjs"); }
      catch (error) { console.error("Public sample refresh failed",error.message); process.exitCode=1; }
    }
  }
}
