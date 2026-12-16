// Compare the local API to the deduplicated files, including blocks with zero observations.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ACTIVE_WATER_SCOPE as fy, canonicalDistrict, inKarnataka } from "../src/lib/karnatakaScope.js";
import { mergeLocalSamples } from "../src/lib/localL2.js";
import { placeKey } from "../src/lib/citizenPlaces.js";

const port = Number(process.argv[3] || "3047");
assert(Number.isInteger(port) && port>0 && port<=65535);
const origin = "http://localhost:"+port;
const options = { redirect:"error", signal:AbortSignal.timeout(240000) };
assert.equal((await (await fetch(origin+"/api/auth/session",options)).json()).demo,true,"Local demo required");
const read = async file => JSON.parse(await readFile(file,"utf8"));
const path = process.argv[2];
const report = await read(path+"/reconciliation.json");
assert.equal(report.incomplete.length,0);
const snapshot = mergeLocalSamples(await read(".data/imports/wqmis-samples.json"),await read(".data/imports/l2-public.json"));
const rows = snapshot.samples.filter(r=>r.sample_tested_date>=fy.from && r.sample_tested_date<=fy.to);
assert.equal(rows.length,report.fy);
assert.equal(new Set(rows.map(row=>row.sample_id)).size,rows.length);
assert(rows.every(r=>inKarnataka(r.locations) && !r.raw_data && !r.water_source_type &&
  !r.locations.sample_sourceName && r.water_quality_parameters.length>0));
const query = async params => {
  const res = await fetch(origin+"/api/water-quality/samples?"+new URLSearchParams({from:fy.from,to:fy.to,limit:100,...params}),options);
  assert.equal(res.status,200);
  return res.json();
};
const districts = new Set(rows.map(r=>canonicalDistrict(r.locations.district)));
assert.equal(districts.size,31);
let displayed=0;
for (const district of districts) {
  const expected = rows.filter(r=>inKarnataka(r.locations,district));
  const ids = new Set(expected.map(r=>r.sample_id));
  for(let page=1;page<=Math.ceil(expected.length/100);page++) {
    const result = await query({district,page});
    assert.equal(result.total,expected.length);
    for (const row of result.samples) {
      assert(inKarnataka(row.locations,district) && ids.delete(row.sample_id),"Wrong or duplicate sample in "+district);
      displayed++;
    }
  }
  assert.equal(ids.size,0);
}
assert.equal(displayed,rows.length);
for (const item of report.results) {
  const district=canonicalDistrict(item.district);
  const expected=rows.filter(r=>inKarnataka(r.locations,district)&&placeKey(r.locations.block)===placeKey(item.name));
  const result=await query({district,block:item.name,limit:1});
  assert.equal(result.total,expected.length,item.name);
}
const exact=await query({district:"Bagalkote",block:"Ilkal",village:"Balakundi"});
assert.equal(exact.total,4);
assert(exact.samples.every(r=>placeKey(r.locations.village)==="balakundi"&&placeKey(r.locations.block)==="ilkal"));
const locations=await query({report:"local-places"});
console.log({displayed,districts:districts.size,blocks:report.results.length,balakundi:exact.total,placeNames:locations.places.length});
