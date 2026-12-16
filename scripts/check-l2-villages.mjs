// Local-only spot check. Pick one nonempty block per district, with a bounded page count.
import { readFile, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
const root = process.argv[2];
const retry = process.argv.includes("--alternate");
if (!root) throw Error("Pass the FY directory produced by audit-water-coverage.mjs");
const run = promisify(execFile);
const script = fileURLToPath(new URL("./sync-wqmis-l2-households.mjs", import.meta.url));
for (const row of JSON.parse(await readFile(root+"/l2.json"))) {
  const dir = root+"/"+row.id;
  try {
    const scope = JSON.parse(await readFile(dir+"/scope.json"));
    if (scope.district_id !== row.id || scope.district !== row.name) throw Error("District mismatch");
    if (retry) {
      const first = JSON.parse(await readFile(dir+"/pilot-result.json"));
      if (!first.failed.length) continue;
    }
    const chosen = scope.blocks.filter(b=>b[2]>0).sort((a,b)=>a[2]-b[2])[retry ? 1 : 0];
    if (!chosen || chosen[2]>300) throw Error("No small positive block");
    const name = retry ? "alternate" : "pilot";
    const file = dir+"/"+name+".json";
    await writeFile(file,JSON.stringify({...scope,blocks:[chosen]}));
    try {
      await run(process.execPath,[script,"--scope",file],{windowsHide:true,timeout:180000});
    } finally {
      const result = JSON.parse(await readFile(dir+"/"+name+"-result.json"));
      if (result.blocks.length===1 && result.blocks[0][0]===chosen[0]) {
        console.log(row.name,chosen[1],result.completed[0]?.extracted,result.failed.length);
      }
    }
  } catch (e) { console.error(row.name,e.code ?? "unverified"); process.exitCode=1; }
}
