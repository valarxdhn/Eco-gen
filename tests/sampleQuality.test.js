import {test} from "node:test";
import assert from "node:assert/strict";
import {samplePanel,reversed} from "../src/lib/sampleQuality.js";
import {canonicalDistrict,inKarnataka} from "../src/lib/karnatakaScope.js";
import {latestParameter} from "../src/lib/citizenWater.js";
import {buildReadingsCsv} from "../src/lib/csv.js";
import coverage from "../data/official/jjm-coverage-2026-12-31.json" with {type:"json"};

test("verified labels are exact and Karnataka scoped",()=>{
  assert.equal(canonicalDistrict("Dakshin Kannada"),"Dakshina Kannada");
  assert.equal(canonicalDistrict("VIJAYAPURA"),"Vijayapura");
  assert.equal(canonicalDistrict("Uttara Kannada"),"Uttara Kannada");
  assert(!inKarnataka({district:"Dakshin Kannada",state:"Kerala"}));
  assert.equal(canonicalDistrict("Dakshin"),null);
  assert.equal(new Set(coverage.districts.map(d=>canonicalDistrict(d.district))).size,12);
  assert.equal(coverage.districts.reduce((n,d)=>n+d.samples,0),2044);
});
test("measured zero survives missing values and blanks",()=>{
  const panel = [0,null,"",1].map((measured_value,i)=>({parameter_name:"X",measured_value,unit:i===3?" ":"mg/L"}));
  const row = samplePanel({panel,water_quality_parameters:panel});
  assert.deepEqual(row.water_quality_parameters,[panel[0]]);
  assert.deepEqual(row.unavailable_parameters.map(x=>x.reason),["value","value","unit"]);
  assert(!("panel" in row));
  assert.match(buildReadingsCsv([{tds_ppm:null,turbidity_ntu:0}]),/,0,NTU,,ppm/);
});
test("do not use reversed dates for most recent observations",()=>{
  const bad={sample_tested_date:"2026-09-30",sample_collection_date:"2026-10-03",water_quality_parameters:[{parameter_name:"pH"}]};
  assert(reversed(bad));
  assert.equal(latestParameter([bad],/pH/),undefined);
  assert.equal(bad.sample_tested_date,"2026-09-30");
});
