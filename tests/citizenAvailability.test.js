import test from "node:test";
import assert from "node:assert/strict";
import {isReleased,remember,unavailable,retainGroundwater} from "../src/lib/citizenAvailability.js";

test("only reviewed sources are discoverable, independent of current availability",()=>{
  for(const key of ["rain","infra","resourceAssessment","newFeed","constructor"]) assert.equal(isReleased(key),false);
  for(const key of ["levels","quality","reservoir"]) assert.equal(isReleased(key),true);
});
test("a failure retains only a previously successful response for the exact query",()=>{
  const cache=new Map();
  const key="/samples?district=Mysuru&page=1";
  const samples=[{sample_tested_date:"2026-11-10"}];
  remember(cache,key,{samples},123);
  assert.deepEqual(unavailable(cache,key).data.samples,samples);
  assert.equal(unavailable(cache,key).checked,123);
  assert.equal(unavailable(cache,key).failed,true);
  for(const url of [key+"0",key+"&village=X","/samples?district=Hassan&page=1"])
    assert.equal(unavailable(cache,url).data,undefined);
  remember(cache,key,{samples:[]},150);
  assert.deepEqual(unavailable(cache,key).data.samples,[]);
});
test("only failed groundwater series use older observations, never missing coverage",()=>{
  const previous={levels:[{observed_at:"2019-01-01"}],quality:[{}],levelTotal:1,sources:{level:{title:"original"}}};
  const incoming={levels:null,quality:[],sources:{}};
  const {data,stale}=retainGroundwater(previous,incoming);
  assert.deepEqual(stale,["levels"]);
  assert.deepEqual(data.levels,previous.levels);
  assert.equal(data.sources.level.title,"original");
  assert.deepEqual(data.quality,[]);
  assert.equal(incoming.levels,null);
  assert.equal(retainGroundwater(null,incoming).data.levels,null);
});
