import { flagReadings } from "../src/lib/areaAlerts.js";
import assert from "node:assert/strict";
import { readFile, writeFile, rename, copyFile } from "node:fs/promises";
import { constants } from "node:fs";
import { normalizeHousehold, pilotRechecks } from "./wqmis-l2-public.mjs";
import { mergeLocalSamples, publicHouseholdSample } from "../src/lib/localL2.js";
import { ACTIVE_WATER_SCOPE, canonicalDistrict } from "../src/lib/karnatakaScope.js";
import { placeKey } from "../src/lib/citizenPlaces.js";

const root=process.argv[2]?.replace(/[\\/]+$/,"");
if (!root || !root.endsWith("statewide")) throw Error("Pass the statewide checkpoint directory");
const apply=process.argv.includes("--stage");
const read=async file=>JSON.parse(await readFile(file,"utf8"));
const optional=async file=>read(file).catch(e=>{ if(e.code!=="ENOENT") throw e; });
const reported=await read(root+"/summary.json");
const demo=".data/imports/l2-public.json";
const prior=await read(demo);
const base=await read(".data/imports/wqmis-samples.json");
const samples=[];
const results=[];
const incomplete=[];
const ids=new Set();
const key=r=>String(r.SampleId??"").trim();
const identity=r=>JSON.stringify([key(r),r.StateName,r.DistrictName,r.BlockName,r.Grampanchayat,r.Village,
  r.s_report_approval_action_time,r.sample_collection_time,r.chemical_parameter,r.bact_parameter]);
const sameRecords=(a,b)=>{
  const byId=new Map(a.map(r=>[key(r),identity(r)]));
  return a.length===b.length && b.every(r=>byId.get(key(r))===identity(r));
};

async function pages(path,block,status) {
  const rows=[];
  let total;
  do {
    const p=await read(path+block+"-"+status+"-"+rows.length+".json");
    total ??= Number(p.recordsTotal);
    assert(Number.isSafeInteger(total) && total>=0 && total===Number(p.recordsTotal) &&
      total===Number(p.recordsFiltered) && Array.isArray(p.data) && (p.data.length || !total),"Incomplete page");
    rows.push(...p.data);
  } while(rows.length<total);
  assert(rows.length===total && rows.every(r=>key(r)) && new Set(rows.map(key)).size===total,"Repeated or missing IDs");
  return rows;
}

assert.equal(new Set(reported.map(r=>canonicalDistrict(r.DistrictName))).size,31);
for (const d of reported) {
  const path=root+"/"+d.DistrictId+"/";
  try {
    const scope=await read(path+"scope.json");
    assert(d.StateId===15 && scope.district===d.DistrictName && scope.district_id===d.DistrictId &&
      canonicalDistrict(scope.district) && scope.financial_year===ACTIVE_WATER_SCOPE.financialYear &&
      scope.captured_on===root.split(/[\\/]/).at(-3) && scope.blocks.length>0,"District or date mismatch");
    const names=new Set(scope.blocks.map(b=>placeKey(b[1])));
    assert.equal(names.size,scope.blocks.length);
    assert.equal(scope.blocks.reduce((n,b)=>n+b[2],0),d.Sample_tested);
    assert.equal(scope.blocks.reduce((n,b)=>n+b[3],0),d.Samples_contaminated);
    const tested=await pages(path,0,6);
    const flagged=d.Samples_contaminated ? await pages(path,0,8) : [];
    assert([...tested,...flagged].every(r=>names.has(placeKey(r.BlockName))),"Unexpected block name");
    for (const [block,name,expected,expectedFlags] of scope.blocks) {
      const match=r=>placeKey(r.BlockName)===placeKey(name);
      const rows=tested.filter(match), alerts=flagged.filter(match);
      const flagIds=new Set(alerts.map(key));
      const log={district:scope.district,id:d.DistrictId,block,name,expected,actual:rows.length,
        expectedFlags,flags:alerts.length};
      results.push(log);
      try {
        if (pilotRechecks.has(scope.district_id+"/"+block) || await optional(path+block+"-6-0.json")) {
          const direct=await pages(path,block,6);
          log.rechecked=direct.length;
          assert(sameRecords(rows,direct),"District and direct lists disagree");
        }
        assert(rows.length===expected,"Tested count differs");
        assert(alerts.length===expectedFlags,"Flag count differs");
        assert(sameRecords(rows.filter(r=>flagIds.has(key(r))),alerts),"Flagged identities or readings differ");
        const data=rows.map(r=>{
          const normalized=normalizeHousehold(scope,r,name,flagIds.has(key(r)));
          if(!normalized.additional_parameters) return null;
          const sample=publicHouseholdSample(normalized,scope,name);
          if (sample && flagIds.has(key(r))) {
            sample.flagged=true;
            sample.findings=flagReadings(r.Contaminated_parameters);
          }
          return sample;
        }).filter(Boolean);
        if(data.some(r=>ids.has(r.sample_id))) throw Error("Duplicate sample across scopes");
        data.forEach(r=>ids.add(r.sample_id));
        samples.push(...data);
        log.numeric=data.length;
      } catch(e) { log.issue=e.message; }
    }
  } catch(e) { incomplete.push({district:d.DistrictName,reason:e.code==="ENOENT"?"Waiting for pages":e.message}); }
}

const captured=root.split(/[\\/]/).at(-3);
const next={captured,samples};
const retained=prior.samples.filter(r=>!ids.has(r.sample_id));
const candidate=mergeLocalSamples(next,{captured,samples:retained});
const combined=mergeLocalSamples(base,candidate);
const report={captured,results,incomplete,accepted:samples.length,retained:retained.length,
  total:combined.samples.length,fy:combined.samples.filter(r=>r.sample_tested_date>=ACTIVE_WATER_SCOPE.from &&
  r.sample_tested_date<=ACTIVE_WATER_SCOPE.to).length};
await writeFile(root+"/reconciliation.json",JSON.stringify(report,null,2));
console.log({districts:reported.length-incomplete.length,blocks:results.length,excluded:results.filter(r=>r.issue).length,
  accepted:report.accepted,retained:report.retained,total:report.total,fy:report.fy});
if (apply) {
  assert(!incomplete.length && reported.length===31 && results.length===234,"All district responses are required");
  assert(samples.length>=prior.samples.length,"Refusing a smaller import");
  for(const pair of pilotRechecks) assert(results.some(r=>r.id+"/"+r.block===pair &&
    Number.isSafeInteger(r.rechecked)),"Missing independent block recheck for "+pair);
  mergeLocalSamples(prior,next);
  assert(!retained.length || captured===prior.captured,"Cannot redate a prior sample");
  assert(new Set(candidate.samples.map(r=>r.sample_id)).size===candidate.samples.length);
  await copyFile(demo,root+"/prior-public.json",constants.COPYFILE_EXCL).catch(e=>{if(e.code!=="EEXIST") throw e;});
  const tmp=demo+"."+process.pid+".tmp";
  await writeFile(tmp,JSON.stringify({captured,alertCoverage:true,samples:candidate.samples}));
  await rename(tmp,demo);
}
