import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { getKarnatakaVillageReport } from "../src/lib/wqmisCollector.js";
import { canonicalDistrict } from "../src/lib/karnatakaScope.js";

export async function importFlaggedVillageSamples(db) {
  const day = new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata"}).format(new Date());
  const startYear = Number(day.slice(0,4)) - Number(Number(day.slice(5,7)) < 4);
  const year = startYear + "-" + (startYear+1);
  const rows = await getKarnatakaVillageReport(year);
  const records = rows.map(r=>{
    if (r.StateId !== 15 || !canonicalDistrict(r.DistrictName) || !Number.isSafeInteger(r.DistrictId) ||
        !Number.isSafeInteger(r.Noofvillagescontaminated) || r.Noofvillagescontaminated < 0) throw Error("Invalid district summary");
    return {district:r.DistrictName,district_id:String(r.DistrictId),metrics:{contaminated:r.Noofvillagescontaminated}};
  });
  if (new Set(records.map(r=>canonicalDistrict(r.district))).size !== 31 ||
      new Set(records.map(r=>r.district_id)).size !== 31) throw Error("Ambiguous Karnataka geography");
  const total=records.reduce((n,r)=>n+r.metrics.contaminated,0);
  const dir=await mkdtemp(path.join(os.tmpdir(),"ecogene-wq2-import-"));
  try {
    const file=path.join(dir,"scope.json");
    await writeFile(file,JSON.stringify({state:"Karnataka",captured_on:day,financial_year:year,
      wq2_delivery:{village:{records,totals:{contaminated:total}}}}));
    // The collector validates each district's village and sample totals before returning.
    const collector=fileURLToPath(new URL("./sync-wqmis-contaminated-samples.mjs",import.meta.url));
    await promisify(execFile)(process.execPath,[collector,"--snapshot",file,"--output",dir],{windowsHide:true,maxBuffer:8*1024*1024,timeout:45*60*1000});
    const samples=[];
    const ids=new Set();
    for(const district of records.filter(r=>r.metrics.contaminated)) {
      const report=JSON.parse(await readFile(path.join(dir,year,day,"WQ2-contaminated-samples",district.district_id+".json"),"utf8"));
      for(const r of report.records) {
        if(canonicalDistrict(r.district)!==canonicalDistrict(district.district) || ids.has(r.source_record_id)) throw Error("Conflicting location or sample ID");
        ids.add(r.source_record_id);
        const parameters=r.additional_parameters.filter(p=>p.unit && Number.isFinite(p.numericValue)).map(p=>({name:p.name,unit:p.unit,value:p.numericValue}));
        if(parameters.length) samples.push({id:r.source_record_id,district:canonicalDistrict(r.district),block:r.block,village:r.village,
          tested:r.testing_date,parameters});
      }
    }
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec("CREATE TABLE IF NOT EXISTS village_samples(id TEXT PRIMARY KEY, district TEXT, tested TEXT, record TEXT); CREATE TABLE IF NOT EXISTS village_import(year TEXT PRIMARY KEY,checked TEXT)");
      // Preserve prior financial years; replace only this report's reconciled current snapshot.
      db.prepare("DELETE FROM village_samples WHERE tested BETWEEN ? AND ?").run(startYear+"-04-01",(startYear+1)+"-03-31");
      const insert=db.prepare("INSERT INTO village_samples VALUES(?,?,?,?)");
      for(const row of samples) insert.run(row.id,row.district,row.tested,JSON.stringify(row));
      db.prepare("INSERT OR REPLACE INTO village_import VALUES(?,?)").run(year,new Date().toISOString());
      db.exec("COMMIT");
    } catch(error) { db.exec("ROLLBACK"); throw error; }
    return {kind:"WQ2 flagged villages",year,villages:total,sourceSamples:ids.size,publishedSamples:samples.length};
  } finally { await rm(dir,{recursive:true,force:true}); }
}
