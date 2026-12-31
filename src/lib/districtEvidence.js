import {canonicalDistrict, ACTIVE_WATER_SCOPE} from "./karnatakaScope.js";
import {districtCoverage,laboratoryDirectory} from "./wqmisPublished.js";
import evidence from "../../data/official/district-evidence-2026-12-31.json" with {type:"json"};
import facilities from "../../data/official/wqmis-karnataka-lab-facilities.json" with {type:"json"};

export function progress(planned,achieved){
  const valid=Number.isSafeInteger(planned) && planned>0 && Number.isSafeInteger(achieved) && achieved>=0;
  return valid ? {percentage:100*achieved/planned,difference:planned-achieved} : null;
}

export const evidenceDay=evidence.captured;
export const districtRows=districtCoverage.map(({id,name,WQ1,WQ2,WQ5})=>{
  const directory=laboratoryDirectory?.records.find(r=>r.district_id===id && canonicalDistrict(r.district)===name);
  const labs=facilities[id];
  const samples=evidence.fy===ACTIVE_WATER_SCOPE.financialYear &&
    evidence.samples.find(r=>canonicalDistrict(r.district)===name && r.method==="laboratory");
  const ground=Object.entries(evidence.groundwater).find(([d])=>canonicalDistrict(d)===name)?.[1];
  return {id,name,progress:progress(WQ1.planned,WQ1.achieved),planned:WQ1.planned,achieved:WQ1.achieved,
    storage:WQ2.storage_structures,tested:WQ2.storage_tested,flagged:WQ2.storage_contaminated,
    villages:WQ5.villages,visited:WQ5.villages_tested,
    labCount:directory?.metrics.laboratories ?? null,
    facilities:canonicalDistrict(labs?.district)===name?labs.facilities.map(x=>x.name):[],
    samples:samples || null, ground:ground || null};
});
