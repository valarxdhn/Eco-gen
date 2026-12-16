import assert from "node:assert/strict";
import test from "node:test";
import { alertArea, areaFindings, flagReadings, exampleFinding, widerAreas } from "../src/lib/areaAlerts.js";

const area={district:"Kalaburagi",block:"Chitapur",village:"Shivanagar"};
const row={sample_id:"test",flagged:true,sample_tested_date:"2026-12-15",sample_collection_date:"2026-11-17",
  locations:{...area,state:"Karnataka"},raw_data:"private",findings:[]};
const get=rows=>areaFindings(rows,area,"2026-12-16");

test("district, block and village are mandatory in order, Karnataka only",()=>{
  for(const bad of ["","district=Goa","district=Udupi&state=Goa","district=Bagalkote&village=X","district=Udupi&block=*"])
    assert.throws(()=>alertArea(new URLSearchParams(bad)));
  assert.deepEqual(alertArea(new URLSearchParams(area)),area);
  for(const wrong of [{state:"Goa"},{district:"Udupi"},{block:"other"},{village:""},{village:"other"}])
    assert.equal(get([{...row,locations:{...row.locations,...wrong}}]).covered,false);
});

test("only flagged samples are displayed, with no duplicate IDs or private data",()=>{
  assert.deepEqual(get([{...row,flagged:false}]).alerts,[]);
  assert.equal(get([{...row,flagged:false}]).covered,true);
  const {alerts}=get([row,row]);
  assert.equal(alerts.length,1);
  assert.equal(alerts[0].recent,true);
  assert(!JSON.stringify(alerts).includes("private"));
});

test("old or undated collections never produce a recent warning",()=>{
  for(const day of ["2026-11-16",null,"2026-12-16"])
    assert.equal(get([{...row,sample_collection_date:day}]).alerts[0].recent,false);
  assert.equal(get([{...row,sample_tested_date:"2026-12-17"}]).alerts.length,0);
});

test("only numeric flagged fields with units or pH are displayed",()=>{
  assert.deepEqual(flagReadings(" E. coli (CFU/100 ml) : 6.000, Iron (mg/L) : missing, unknown : 4"),
    [{name:"E. coli",unit:"CFU/100 ml",value:6}]);
});

test("coverage counts distinct tests and separates parent areas from local flags",()=>{
  const elsewhere={...row,sample_id:"another",locations:{...row.locations,village:"Other"}};
  const samples=[row,row,elsewhere];
  assert.deepEqual(get(samples).coverage,{count:1,latest:row.sample_tested_date});
  assert.deepEqual(widerAreas(area).map(parent=>areaFindings(samples,parent,"2026-12-16").coverage.count),[2,2]);
  assert.deepEqual(widerAreas({district:area.district}),[]);
  assert.equal(get([elsewhere]).alerts.length,0);
});

test("examples must be real flagged Karnataka results with readings, never private fields",()=>{
  const sample={...row,findings:[{name:"Test",value:1,unit:"mg/L"}]};
  const example=rows=>exampleFinding(rows,"2026-12-16");
  assert.equal(example([row,{...sample,flagged:false},{...sample,locations:{...row.locations,state:"Goa"}}]),null);
  assert.equal(example([sample]).id,row.sample_id);
  assert.equal(example([sample]).raw_data,undefined);
  assert.equal(example([{...sample,sample_collection_date:"2026-05-01"}]).recent,false);
});
