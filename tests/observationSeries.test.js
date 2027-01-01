import test from "node:test";
import assert from "node:assert/strict";
import {observationSeries} from "../src/lib/observationSeries.js";

const at=(year,value)=>({time:Date.UTC(year,0,1),value});
test("trend excludes missing readings and invalid dates but preserves zero",()=>{
  const points=[at(2024,1.2),at(2023,null),at(2022,0),{time:NaN,value:99}];
  const s=observationSeries(points);
  assert.deepEqual(s.rows,[at(2022,0),at(2024,1.2)]);
  assert.equal(s.min,0);
  assert.equal(s.difference,1.2);
  assert.equal(points[0].value,1.2);
  assert.deepEqual(observationSeries([at(2022,null)]).rows,[]);
});
test("date windows end at last reading and ambiguous comparisons stay unavailable",()=>{
  const points=[at(2018,9),at(2019,3),at(2024,1)];
  assert.equal(observationSeries(points,5).difference,-2);
  assert.equal(observationSeries(points,1).difference,null);
  assert.equal(observationSeries([...points,at(2024,0)]).difference,null);
});
