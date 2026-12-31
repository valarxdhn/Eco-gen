import { stat, readFile } from "node:fs/promises";
import { mergeLocalSamples } from "./localL2.js";
import { snapshotPlaces } from "./sampleSnapshot.js";

// Development snapshots are atomically replaced. Parse once per revision, even on concurrent requests.
const baseFile = ".data/imports/wqmis-samples.json";
const detailFile = ".data/imports/l2-public.json";
let cache;
async function version(file) {
  try {
    const info = await stat(file, { bigint:true });
    return [info.ino,info.mtimeNs,info.size].join("-");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return "";
  }
}

async function load(file,hasDetails) {
  const base = JSON.parse(await readFile(file,"utf8"));
  const details = hasDetails ? JSON.parse(await readFile(detailFile,"utf8")) : null;
  const data = details ? mergeLocalSamples(base,details) : base;
  return { data, households:details?.alertCoverage ? details.samples : null, places:snapshotPlaces(data) };
}

export async function readDemoSamples(publicReplay=false) {
  if (process.env.NODE_ENV !== "development") return null;
  const file=publicReplay?".data/imports/public-replay.json":baseFile;
  const [base,detail] = await Promise.all([version(file),publicReplay?"":version(detailFile)]);
  if (!base) return null;
  const revision = file+"/"+base+"/"+detail;
  if (cache?.revision !== revision) {
    const pending = load(file,Boolean(detail)).catch(error=>{
      if (cache?.pending === pending) cache = undefined;
      throw error;
    });
    cache = {revision,pending};
  }
  return cache.pending;
}
