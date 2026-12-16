// Export only public locations, coverage identifiers and verified findings. No raw household descriptions.
import {readFile,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {inKarnataka,ACTIVE_WATER_SCOPE} from "../src/lib/karnatakaScope.js";
import {placeDirectory,placeKey} from "../src/lib/citizenPlaces.js";
const {samples,captured,alertCoverage}=JSON.parse(await readFile(".data/imports/l2-public.json","utf8"));
assert(alertCoverage && /^\d{4}-\d{2}-\d{2}$/.test(captured));
const districts=[...new Set(samples.map(s=>s.locations.district))];
assert.equal(districts.length,31);
const directory=JSON.parse(await readFile("public/data/karnataka-places.json","utf8"));
const known=new Set(placeDirectory(directory.districts,districts,"",[]).map(p=>p.id));
const missing=[], records={}, ids=new Set();
for (const s of samples) {
  const {district,block,village}=s.locations;
  assert(inKarnataka(s.locations) && block && village && s.source==="JJM_WQMIS" &&
    s.sample_source==="laboratory" && s.id==="l2:"+s.sample_id && /^[a-zA-Z0-9-]+$/.test(s.sample_id) &&
    !ids.has(s.sample_id) && s.sample_tested_date>=ACTIVE_WATER_SCOPE.from &&
    s.sample_tested_date<=ACTIVE_WATER_SCOPE.to && s.sample_tested_date<=captured);
  ids.add(s.sample_id);
  const key=placeKey([village,block,district].join(" · "));
  if (!known.has(key)) {
    missing.push([district,block,village]);
    known.add(key);
  }
  const entry=[block,village,s.sample_id,s.sample_tested_date];
  if (s.flagged) entry.push(s.sample_collection_date,s.laboratory_name,
    s.findings.map(({name,value,unit})=>({name,value,unit})));
  (records[district]??=[]).push(entry);
}
await writeFile("src/data/householdAlerts.json",JSON.stringify({captured,records})+"\n");
await writeFile("src/data/householdPlaces.json",JSON.stringify(missing)+"\n");
console.log({captured,samples:ids.size,additionalPlaces:missing.length});
