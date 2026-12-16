import { readFile, writeFile, rename } from "node:fs/promises";
import { publicHouseholdSample, mergeLocalSamples } from "../src/lib/localL2.js";
import { canonicalDistrict } from "../src/lib/karnatakaScope.js";
const dir = process.argv[2];
if (!dir) throw Error("Pass the FY folder from audit-water-coverage.mjs");
const read = async name => JSON.parse(await readFile(name,"utf8"));
const samples = [];
const seen = new Set();
let captured;
for (const district of await read(dir+"/l2.json")) {
  const path = dir+"/"+district.id+"/";
  const scope = await read(path+"scope.json");
  captured ??= scope.captured_on;
  if (scope.district_id!==district.id || scope.captured_on!==captured || scope.district!==district.name ||
      scope.blocks.reduce((sum,b)=>sum+b[2],0)!==district.tested) throw Error("Invalid district scope");
  for (const name of ["verified.json","pilot-result.json","alternate-result.json"]) {
    const check = await read(path+name).catch(e=>{ if(e.code!=="ENOENT") throw e; });
    if (!check) continue;
    if (check.district_id!==district.id || check.captured_on!==captured || check.financial_year!==scope.financial_year)
      throw Error("Unmatched collection date or scope");
    for (const result of check.completed) {
      const block = scope.blocks.find(b=>b[1]===result.block);
      if (!block || check.failed.some(f=>f.block===result.block) || !result.extracted ||
          result.extracted!==block[2] || result.contaminated!==block[3]) continue;
      const key = district.id+":"+block[0];
      if (seen.has(key)) continue;
      const rows = await read(path+block[0]+"-normalized.json");
      if (rows.length!==block[2] || new Set(rows.map(r=>r.sample_id)).size!==rows.length ||
          rows.filter(r=>r.contamination_status==="contaminated").length!==block[3]) throw Error("Unverified block");
      samples.push(...rows.map(r=>publicHouseholdSample(r,scope,block[1])).filter(Boolean));
      seen.add(key);
    }
  }
}
if (!samples.length || new Set(samples.map(r=>r.sample_id)).size!==samples.length) throw Error("Empty or overlapping sample lists");
const base = await read(".data/imports/wqmis-samples.json");
const merged = mergeLocalSamples(base,{captured,samples});
const file = ".data/imports/l2-public.json";
const previous = await read(file).catch(e=>{ if(e.code!=="ENOENT") throw e; });
const ids = new Set(samples.map(s=>s.sample_id));
if(previous?.samples.some(r=>!ids.has(r.sample_id))) throw Error("Would drop prior samples. Review before replacing.");
await writeFile(file+".tmp",JSON.stringify({captured,samples}));
await rename(file+".tmp",file);
console.log({blocks:seen.size,staged:samples.length,merged:merged.samples.length,
  districts:new Set(merged.samples.map(r=>canonicalDistrict(r.locations.district))).size});
