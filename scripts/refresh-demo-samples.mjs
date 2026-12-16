// Refresh only the ignored local demo copy. Never writes to the hosted database.
import { mkdir, rename, writeFile, readFile } from "node:fs/promises";
import { mergeLocalSamples } from "../src/lib/localL2.js";
import { inKarnataka } from "../src/lib/karnatakaScope.js";

async function load(page) {
  const response = await fetch("https://ecogene-watch.vercel.app/api/water-quality/samples?limit=100&page=" + page,
    { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error("Sample page unavailable: " + page);
  return response.json();
}

const { samples, total } = await load(1);
for (let page = 2; page <= Math.ceil(total / 100); page++) {
  const result = await load(page);
  if (result.total !== total) throw new Error("Sample count changed. Retry the refresh.");
  samples.push(...result.samples);
}
if (!total || samples.length !== total || new Set(samples.map(s => s.id)).size !== total ||
    samples.some(s => !s.id || !inKarnataka(s.locations) || s.source !== "JJM_WQMIS")) {
  throw new Error("Incomplete or out-of-scope results. Existing snapshot preserved.");
}
await mkdir(".data/imports", { recursive: true });
const file = ".data/imports/wqmis-samples.json";
const extra = await readFile(".data/imports/l2-public.json","utf8").catch(e=>{ if(e.code!=="ENOENT") throw e; });
if (extra) mergeLocalSamples({samples},JSON.parse(extra));
const temporary = file + "." + process.pid;
await writeFile(temporary, JSON.stringify({ captured: new Date().toISOString(), samples }));
await rename(temporary, file);
console.log("Local Karnataka samples:", total);
