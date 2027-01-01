import test from "node:test";
import assert from "node:assert/strict";
import {districtRows,progress} from "../src/lib/districtEvidence.js";
import {districtReports,laboratoryDirectory} from "../src/lib/wqmisPublished.js";
import {canonicalDistrict} from "../src/lib/karnatakaScope.js";
import {reportBlocks} from "../src/lib/reportBlocks.js";

test("Every dashboard row matches the district in all four WQMIS reports and reporting form",()=>{
  assert.equal(new Set(districtRows.map(r=>r.id)).size,31);
  for(const r of districtRows){
    const read=report=>report.records.find(x=>x.district_id===r.id).metrics;
    const one=read(districtReports.WQ1),two=read(districtReports.WQ2),five=read(districtReports.WQ5);
    assert.deepEqual([r.planned,r.achieved,r.storage,r.tested,r.flagged,r.visited,r.villages,r.labCount],
      [one.planned,one.achieved,two.storage_structures,two.storage_tested,two.storage_contaminated,five.villages_tested,five.villages,read(laboratoryDirectory).laboratories]);
    assert.equal(r.facilities.length,r.labCount);
    assert.ok(reportBlocks[r.name]?.length);
    if(r.samples){
      assert.equal(canonicalDistrict(r.samples.example.district),r.name);
      assert.ok(r.samples.earliest>="2026-04-01" && r.samples.latest<="2026-12-31");
      assert.ok(Number.isFinite(r.samples.example.reading[1])&&r.samples.example.reading[2]);
    }
  }
});
test("District scope and captured totals stay distinct",()=>{
  const get=name=>districtRows.find(r=>r.name===canonicalDistrict(name));
  assert.equal(get("Bellary").progress.percentage.toFixed(1),"42.2");
  assert.equal(get("Ballari").progress.difference,2182);
  assert.equal(get("Mysore").samples.samples,12);
  assert.equal(get("Dakshin Kannada").ground.quality.rows,732);
  assert.equal(get("Bagalkote").samples,null);
  assert.equal(get("Bagalkote").ground.levels.rows,2891);
  assert.equal(get("Bagalkote").ground.quality.rows,272);
  for(const [name,levels,quality] of [["Yadgir",2898,227],["Chikkaballapura",2027,174],["Ramanagara",2805,279],["Vijayanagar",3050,194]]) {
    assert.deepEqual([get(name).ground.levels.rows,get(name).ground.quality.rows],[levels,quality]);
  }
  assert.equal(districtRows.reduce((sum,r)=>sum+(r.samples?.samples??0),0),2035);
  for(const [type,total] of [["levels",123467],["quality",13007]])assert.equal(districtRows.reduce((sum,r)=>sum+(r.ground?.[type]?.rows??0),0),total);
});
test("Progress never fills missing observations or divides by zero",()=>{
  for(const pair of [[null,0],[0,5],[10,null],[10,-1]])assert.equal(progress(...pair),null);
  assert.deepEqual(progress(10,0),{percentage:0,difference:10});
  assert.deepEqual(progress(10,12),{percentage:120,difference:-2});
});
