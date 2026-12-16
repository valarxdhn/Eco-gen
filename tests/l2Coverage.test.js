import { snapshotPlaces } from "../src/lib/sampleSnapshot.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { publicHouseholdSample, mergeLocalSamples } from "../src/lib/localL2.js";

const scope = { district:"Bagalkote",state:"Karnataka",category:"Individual house tap water",
  financial_year:"2026-2027",captured_on:"2026-12-16" };
const sample = { ...scope, source:"JJM_WQMIS",report_type:"L2",sample_id:"QA",source_record_id:"l2:QA",
  village:"Test village",gram_panchayat:"Test GP",block:"ILKAL",testing_date:"2026-07-22",
  raw_data:{remarks:"private"}, water_source_type:"private",
  additional_parameters:[{name:"TDS",numericValue:0,unit:"mg/L"},{name:"Iron",numericValue:null,unit:"mg/L"}] };
const row = publicHouseholdSample(sample,scope,"Ilkal");

test("household projection omits free text and preserves measured zero",()=>{
  assert.equal(JSON.stringify(row).includes("private"),false);
  assert.equal(row.water_quality_parameters.length,1);
  assert.equal(row.water_quality_parameters[0].measured_value,0);
  assert.equal(publicHouseholdSample({...sample,additional_parameters:[]},scope,"Ilkal"),null);
});

test("L2 rejects mismatched scope, future approvals and different financial years",()=>{
  for (const changes of [{district:"Yadgir"},{state:"Kerala"},{block:"Badami"},{village:""},
    {testing_date:"2026-03-31"},{testing_date:"2026-12-17"},{sample_id:"wrong"}])
    assert.throws(()=>publicHouseholdSample({...sample,...changes},scope,"Ilkal"));
});

test("existing sample wins across reports and conflicting places block staging",()=>{
  const original={...row,id:"existing"};
  assert.deepEqual(mergeLocalSamples({samples:[original]},{samples:[row]}).samples,[original]);
  assert.throws(()=>mergeLocalSamples({samples:[original]},
    {samples:[{...row,locations:{...row.locations,village:"other"}}]}));
});

test("published place search excludes out-of-state rows and private details",()=>{
  const places = snapshotPlaces({samples:[row,row,{...row,locations:{...row.locations,state:"Goa",village:"elsewhere"}}]});
  assert.equal(places.length,1);
  assert.equal(places[0].village,"Test village");
  assert.equal(places[0].sample_id,undefined);
});
