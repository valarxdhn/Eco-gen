import { mkdir, writeFile, readFile, rename } from "node:fs/promises";
import { enCriptedAES, WQMIS_BASE_URL, initWqmisSession, getKarnatakaVillageReport } from "../src/lib/wqmisCollector.js";
import { canonicalDistrict } from "../src/lib/karnatakaScope.js";
import { householdTotals } from "./wqmis-l2-public.mjs";

const day = new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Kolkata"}).format(new Date());
const first = Number(day.slice(0,4)) - Number(day.slice(5,7) < "04");
const root = ".data/imports/coverage/" + day;
const districts = JSON.parse(await readFile("data/official/wqmis-karnataka-2026-27.json")).laboratory_testing_snapshot.records;
const names = new Map(districts.map(r=>[Number(r.district_id),canonicalDistrict(r.district)]));
async function save(name,value) {
  const dest = root + "/" + name;
  await mkdir(dest.slice(0,dest.lastIndexOf("/")),{recursive:true});
  await writeFile(dest+".tmp",JSON.stringify(value,null,2));
  await rename(dest+".tmp",dest);
}
const session = await initWqmisSession("/Report/Labtesting_source_deleivery",null);
for (const start of [first,first-1,first-2]) {
  const year = start+"-"+(start+1);
  const rows = await householdTotals(session,year);
  if (rows.some(r=>!names.get(r.DistrictId) || names.get(r.DistrictId)!==canonicalDistrict(r.DistrictName))) throw Error("District mismatch");
  const summary = rows.map(r=>({id:r.DistrictId,name:r.DistrictName,tested:r.Sample_tested,flagged:r.Samples_contaminated}));
  await save(year+"/l2.json",summary);
  console.log(year,"L2",summary.reduce((n,r)=>n+r.tested,0));
  if (start===first) await save("scope.json",{state:"Karnataka",captured_on:day,financial_year:year,
    reports:{WQ1:{records:summary.map(r=>({district_id:String(r.id),district:r.name}))}}});
  if (start===first) for (const row of summary) {
    try {
      const blocks = (await householdTotals(session,year,row.id)).map(b=>[b.BlockId,b.BlockName,b.Sample_tested,b.Samples_contaminated]);
      if (!blocks.length || blocks.some(([id,name])=>!Number.isSafeInteger(id)||id<=0||!name) ||
          blocks.reduce((n,b)=>n+b[2],0)!==row.tested || blocks.reduce((n,b)=>n+b[3],0)!==row.flagged)
        throw Error("Unreconciled blocks");
      await save(year+"/"+row.id+"/scope.json",{captured_on:day,financial_year:year,state:"Karnataka",
        category:"Individual house tap water",district_id:row.id,district:row.name,blocks});
      console.log(row.name,blocks.length);
    } catch(e) { console.error(row.name,e.message); process.exitCode=1; }
  }
  const villages = await getKarnatakaVillageReport(year);
  if (new Set(villages.map(r=>r.DistrictId)).size!==31 || villages.some(r=>r.StateId!==15 ||
      !names.get(r.DistrictId)||names.get(r.DistrictId)!==canonicalDistrict(r.DistrictName))) throw Error("WQ2 scope mismatch");
  await save(year+"/wq2.json",villages.map(r=>({id:r.DistrictId,tested:r.Noofvillagestested,flagged:r.Noofvillagescontaminated,remediated:r.NoofvillagesRemedial})));
}

// WQ5 FTK / laboratory district totals and WQ6 PWS reports. Never interpret counts as readings.
const fy = first+"-"+(first+1);
for (const mode of [6,2,1]) {
  const six = mode === 6;
  const source = await initWqmisSession("/Report/"+(six?"Contaminantwise":"rpt_ftk_testing_village"),null);
  const body = new URLSearchParams();
  if (!six) {
    const columns = ["0","","Noofvillages","pH","FRC","Turbidity","TDS","TotalHardness","Ar_Fl_Ni_Iron_cont",
      "pH_FRC_TDS_Hardn_As_F_Fe_Nitrate","Nos_of_Non_Expired_FTK","Nos_of_Villages_FTK_testing_not_carried",
      "Nos_of_Sample_tested","Nos_of_AWC_workers_Asha_women_VWSC_women_SHG_members",
      "Amount_of_nominal_AWC_workers_Asha_women_VWSC_women_SHG_members","Nos_of_schools_where_FTK_tests_demonstrated",
      "Nos_Of_AWCs_where_FTK_tests_demonstrated"];
    columns.forEach((data,i)=>{
      const props = {data,name:i===0?"":i===1?"StateName":data,searchable:i===0,orderable:i<=1,"search][value":"","search][regex":false};
      for(const [k,v] of Object.entries(props)) body.set("columns["+i+"]["+k+"]",v);
    });
    for(const [k,v] of Object.entries({draw:1,start:0,length:50,"order[0][column]":1,"order[0][dir]":"asc",
      "search[value]":"","search[regex]":false})) body.set(k,v);
  }
  const filters = six ? {cpage:1,st:15,dt:0,bl:0,gp:0,vill:0,fy,IsPws:1,SchemeId:0,SampleType:0} :
    {finY:fy,stid:15,dtid:0,blid:0,gpid:0,villid:0,type_hgjv:0,type_ftkLab:mode,type_household:0};
  for (const [key,value] of Object.entries(filters)) body.set(key,enCriptedAES(value));
  const res = await fetch(WQMIS_BASE_URL+"/Report/"+(six?"GetContaminantwiseData?"+body:"Get_rpt_ftk_testing_village"),{
    method:six?"GET":"POST",body:six?undefined:body,headers:{Referer:source.referer,Cookie:source.cookieHeader,
      "X-Requested-With":"XMLHttpRequest"},signal:AbortSignal.timeout(45000),redirect:"manual"});
  if(!res.ok) throw Error("Summary HTTP "+res.status);
  const result = await res.json();
  const rows = six ? result.Contaminantwise : result.data;
  if(rows?.length!==31 || new Set(rows.map(r=>six?r.StateId:r.DistrictId)).size!==31 || rows.some(r=>{
    const id=six?r.StateId:r.DistrictId;
    return !names.has(id) || names.get(id)!==canonicalDistrict(six?r.State:r.DistrictName) || (!six && r.StateId!==15);
  })) throw Error("Invalid WQ5/WQ6 geography");
  await save(fy+"/mode"+mode+".json",rows);
}
