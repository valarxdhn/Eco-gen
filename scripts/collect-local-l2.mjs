// Public household report only. Write checkpoints under the ignored local preview directory.
import { mkdir, writeFile, readFile, rename } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { initWqmisSession } from "../src/lib/wqmisCollector.js";
import { canonicalDistrict, ACTIVE_WATER_SCOPE } from "../src/lib/karnatakaScope.js";
import { householdTotals, fetchDetails, pilotRechecks } from "./wqmis-l2-public.mjs";

const day = new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata"}).format(new Date());
const year = ACTIVE_WATER_SCOPE.financialYear;
const dir = ".data/imports/coverage/"+day+"/"+year+"/statewide";
const known = new Map(JSON.parse(await readFile("data/official/wqmis-karnataka-2026-27.json"))
  .laboratory_testing_snapshot.records.map(r=>[Number(r.district_id),canonicalDistrict(r.district)]));
const session = await initWqmisSession("/Report/Labtesting_source_deleivery",null);
async function save(file,data) {
  await writeFile(file+".tmp",JSON.stringify(data));
  await rename(file+".tmp",file);
}
async function get(file,load) {
  try { return JSON.parse(await readFile(file)); }
  catch(e) { if(e.code!=="ENOENT") throw e; }
  const result = await load();
  await save(file,result);
  return result;
}
await mkdir(dir,{recursive:true});
const districts = await get(dir+"/summary.json",()=>householdTotals(session,year));
if(districts.length!==31 || districts.some(d=>!known.has(d.DistrictId) ||
    known.get(d.DistrictId)!==canonicalDistrict(d.DistrictName))) throw Error("Unexpected district roster");
const tasks=[];
for(const d of districts) {
  const id=d.DistrictId;
  const root=dir+"/"+id;
  await mkdir(root,{recursive:true});
  tasks.push(async()=>{
    const blocks=await get(root+"/blocks.json",()=>householdTotals(session,year,id));
    for(const field of ["Sample_tested","Samples_contaminated"])
      if(blocks.reduce((n,b)=>n+b[field],0)!==d[field]) throw Error("Block sum differs for "+id);
    await save(root+"/scope.json",{district_id:id,district:d.DistrictName,financial_year:year,captured_on:day,
      state:"Karnataka",category:"Individual house tap water",
      blocks:blocks.map(b=>[b.BlockId,b.BlockName,b.Sample_tested,b.Samples_contaminated])});
    for (const b of blocks.filter(r=>pilotRechecks.has(id+"/"+r.BlockId))) {
      tasks.unshift(()=>download(b.BlockId,6));
    }
  });
  async function download(block,status) {
    const pages=[];
    let start=0;
    do {
      const page=await get(root+"/"+block+"-"+status+"-"+start+".json",
        ()=>fetchDetails(session,year,id,block,status,start,500));
      if (!Array.isArray(page.data) || !Number.isSafeInteger(Number(page.recordsTotal)) ||
          Number(page.recordsTotal)!==Number(page.recordsFiltered) ||
          (pages.length && pages[0].recordsTotal!==page.recordsTotal) ||
          (!page.data.length && start<page.recordsTotal) || Number(page.recordsTotal)>10000) throw Error("Bad list "+id);
      pages.push(page);
      start+=page.data.length;
    } while(start<pages[0].recordsTotal);
    console.log(id,block,status,start);
  }
  if (!process.argv.includes("--totals-only")) {
    tasks.push(()=>download(0,6));
    if(d.Samples_contaminated) tasks.push(()=>download(0,8));
  }
}
let stopped=false;
async function worker(){
  while(tasks.length&&!stopped) {
    const task=tasks.shift();
    try { await task(); }
    catch(e) {
      console.error(e.message);
      if (/HTTP (429|403)/.test(e.message)) stopped=true;
      process.exitCode=1;
    }
    await wait(600);
  }
}
await Promise.all([worker(),worker()]);
