import { canonicalDistrict, inKarnataka } from "./karnatakaScope.js";
import { placeKey } from "./citizenPlaces.js";

export function filterSnapshot({ samples, captured, householdCapture }, { page, limit, district, block, village, from, to, sample, sampleSource }) {
  const matches = samples.filter(row =>
    (!sample || row.sample_id===sample) && row.source === "JJM_WQMIS" && inKarnataka(row.locations, district) &&
    (!block || placeKey(row.locations.block) === placeKey(block)) &&
    (!village || placeKey(row.locations.village) === placeKey(village)) &&
    (!sampleSource || row.sample_source === sampleSource) &&
    (!from || row.sample_tested_date >= from.slice(0, 10)) &&
    (!to || row.sample_tested_date <= to.slice(0, 10)));
  const pageRows = matches.slice((page - 1) * limit, page * limit).map(row=>{
    if (!row.flagged) return row;
    const sample = {...row};
    delete sample.flagged;
    delete sample.findings;
    return sample;
  });
  return { samples: pageRows, total: matches.length, page, limit, captured, householdCapture };
}

export function snapshotPlaces({samples}) {
  const areas = new Map();
  for (const {locations:place,source} of samples) {
    if (source !== "JJM_WQMIS" || !inKarnataka(place) || !place.block?.trim() || !place.village?.trim()) continue;
    const district = canonicalDistrict(place.district);
    const block = place.block.trim(), village = place.village.trim();
    const key = placeKey([village,block,district].join(" · "));
    areas.set(key,{id:key,label:[village,block,district].join(" · "),district,block,village,native:"",published:true});
  }
  return [...areas.values()];
}
