import test from "node:test";
import assert from "node:assert/strict";
import {dailyLabResults,labSummary} from "../src/lib/labBrief.js";
import {levelResources,groundwaterSourceLink} from "../src/lib/nwdpGroundwater.js";
import {groundwaterRecords} from "../src/lib/ecogene-ai/observations.js";

const lab=(id,date,value,unit="mg/L")=>({
  sample_id:id,sample_source:"laboratory",source:"JJM_WQMIS",sample_tested_date:date,
  locations:{state:"Karnataka",district:"Mysore"},
  water_quality_parameters:[{parameter_name:"TDS",unit,measured_value:value}]
});

test("Brief keeps zero, excludes absent and wrong-unit readings, reversed dates, FTK and other sources",()=>{
  const r=lab("a","2026-01-01",0);
  const days=dailyLabResults([r,lab("b","2026-01-01",null),lab("c","2026-01-01",3,"ppm"),
    {...r,sample_id:"d",sample_collection_date:"2026-01-02"},
    {...r,source:"NWDP/CGWB"},{...r,sample_source:"ftk"},{...r,locations:{state:"Goa"}},
    lab("e","2026-01-02",4),lab("f","2026-01-02",6)]);
  const result=labSummary(days);
  assert.equal(result.samples,6);
  assert.equal(result.conflicts,1);
  assert.deepEqual(result.TDS,{sum:10,count:3});
  assert.equal(result.Turbidity.count,0);
  assert.equal(labSummary(days,"2026-01-01","2026-01-01").TDS.count,1);
  const none=labSummary(days,"2026-12-30","2026-12-31");
  assert.equal(none.first,undefined);
  assert.equal(none.latest,"2026-01-02");
  assert.throws(()=>dailyLabResults([r,r]),/Duplicate/);
});
test("Each level belongs to its own CGWB resource, including the later Yadgir series",()=>{
  const resources=levelResources.map(r=>({...r,link:groundwaterSourceLink("level",r)}));
  assert.equal(new Set(resources.map(r=>r.id)).size,2);
  const levels=resources.map((r,i)=>({dataset_id:r.id,station:{district:"Yadgir",station_name:"QA"},
    observed_at:i?"2024-01-05":"2018-01-05",measured_value:0,unit:"m"}));
  const evidence=groundwaterRecords({levels,sources:{level:{resources}}},{district:"Yadgir"});
  assert.deepEqual(evidence.map(r=>r.reference),resources.map(r=>r.link));
});
