import { ACTIVE_WATER_SCOPE, inKarnataka, invalidPublicFilter, publicDistrict } from "./karnatakaScope.js";
import { placeKey } from "./citizenPlaces.js";
import { parseWqmisParameterString } from "./wqmisCollector.js";

export function alertArea(params) {
  const district = publicDistrict(params);
  const block = params.get("block")?.trim() || "";
  const village = params.get("village")?.trim() || "";
  if (!district || (village && !block) || ["district","block","village"].some(k=>params.getAll(k).length>1) ||
      [village,block].some(s=>s.length>150 || s.includes("*"))) {
    throw invalidPublicFilter("Select one Karnataka district, then a block and village.");
  }
  return { district, block, village };
}

// Show only numeric findings named by the source. Never expose its free-text household descriptions.
export function flagReadings(text) {
  return parseWqmisParameterString(text).filter(p=>Number.isFinite(p.numericValue) &&
    (p.unit || p.name==="pH")).map(p=>({name:p.name,value:p.numericValue,unit:p.unit || "pH"}));
}

export function areaFindings(samples, area, today) {
  const cutoff = new Date(Date.parse(today)-29*86400000).toISOString().slice(0,10);
  const found = new Map();
  const ids = new Set(), recentIds = new Set();
  let latest = null;
  for (const s of samples) {
    const p = s.locations;
    const tested = s.sample_tested_date;
    if (!area.district || !inKarnataka(p,area.district) || !s.sample_id || !tested ||
        tested < ACTIVE_WATER_SCOPE.from || tested > ACTIVE_WATER_SCOPE.to || tested > today ||
        (area.block && placeKey(area.block)!==placeKey(p.block)) ||
        (area.village && placeKey(area.village)!==placeKey(p.village))) continue;
    ids.add(s.sample_id);
    if ((!s.sample_collection_date || s.sample_collection_date <= tested) && (!latest || tested > latest)) latest = tested;
    if (!s.archived && s.sample_collection_date >= cutoff && s.sample_collection_date <= tested)
      recentIds.add(s.sample_id);
    if (!s.flagged) continue;
    const collected = s.sample_collection_date;
    const prior=found.get(s.sample_id);
    const readings=[...new Map([...(prior?.readings || []), ...(s.findings || [])]
      .map(row=>[JSON.stringify(row),row])).values()];
    const archived=Boolean(s.archived);
    if (prior && ((!prior.archived && archived) || (prior.archived===archived && prior.tested>tested))) {
      if(prior.tested===tested && prior.archived===archived) prior.readings=readings;
      continue;
    }
    found.set(s.sample_id,{id:s.sample_id, district:p.district,block:p.block,village:p.village,
      tested,collected, recent:Boolean(collected && collected>=cutoff && collected<=tested),
      archived, readings:prior && (prior.tested!==tested || prior.archived!==archived) ? s.findings || [] : readings, lab:s.laboratory_name});
  }
  const alerts = [...found.values()].sort((a,b)=>Number(b.recent)-Number(a.recent) ||
    b.tested.localeCompare(a.tested) || a.id.localeCompare(b.id));
  return {recentCount:recentIds.size, windowStart:cutoff, windowEnd:today, covered:ids.size>0,coverage:{count:ids.size,latest},alerts,year:ACTIVE_WATER_SCOPE.financialYearLabel};
}


// Parent summaries describe coverage only. Never merge their alerts into a narrower selection.
export function widerAreas({district,block,village}) {
  const areas = [];
  if (village) areas.push({district,block});
  if (block) areas.push({district});
  return areas;
}

export function exampleFinding(rows,today) {
  const candidates = rows.filter(s=>s.flagged && s.locations?.village && s.locations.block &&
    inKarnataka(s.locations) && s.findings?.length);
  const sorted = candidates.sort((a,b)=>String(b.sample_tested_date).localeCompare(String(a.sample_tested_date)));
  let historical = null;
  for (const sample of sorted) {
    const [result] = areaFindings([sample],sample.locations,today).alerts;
    if (result?.recent) return result;
    if (result && !historical) historical = result;
  }
  return historical;
}
