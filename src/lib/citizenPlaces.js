import { canonicalDistrict } from "./karnatakaScope.js";
import {nativeDistricts} from "./ecogene-ai/district.js";
const kannadaNames = new Map(Object.entries(nativeDistricts).map(([name,d])=>[d.toLowerCase(),name]));

export const placeKey = value => (value || "").trim().toLowerCase();

function placeAdder(places, existing) {
  return function add(district, block = "", village = "", native = "") {
    const label = [village, block, district].filter(Boolean).join(" · ");
    const id = placeKey(label);
    if (places.has(id) || existing?.has(id)) return;
    const searchName = placeKey(village || block || district);
    native ||= kannadaNames.get(searchName) || "";
    places.set(id, { id, label, district, block, village, native, searchName, searchNative:placeKey(native) });
  };
}

function* directorySteps(directory, districts, additional) {
  const places = new Map();
  const add = placeAdder(places);
  for (const district of districts) add(district);
  for (const [name, blocks] of Object.entries(directory || {})) {
    const district = canonicalDistrict(name);
    if (!district || !districts.includes(district)) continue;
    for (const [block, villages] of Object.entries(blocks)) {
      add(district, block);
      for (const entry of villages) {
        const [village, native] = Array.isArray(entry) ? entry : [entry];
        add(district, block, village, native);
      }
      yield;
    }
  }
  let added=0;
  for (const [district,rawBlock,village] of additional) {
    if (++added % 200 === 0) yield;
    if (!districts.includes(district)) continue;
    const block = places.get(placeKey([rawBlock,district].join(" · ")))?.block || rawBlock;
    add(district,block);
    add(district,block,village);
  }
  return {places, list:[...places.values()]};
}

function appendSamples(base, sampleDistrict, samples) {
  if (!sampleDistrict || !samples.length) return base.list;
  const places = new Map();
  const add = placeAdder(places,base.places);
  for (const area of samples) {
    if (!area || !sampleDistrict) continue;
    const rawBlock = area.block?.trim() || "";
    const blockId = placeKey([rawBlock, sampleDistrict].join(" · "));
    const block = (base.places.get(blockId) || places.get(blockId))?.block || rawBlock;
    if (block) add(sampleDistrict, block);
    const village = (area.village || area.gram_panchayat)?.trim();
    if (village) add(sampleDistrict, block, village);
  }
  return places.size ? base.list.concat([...places.values()]) : base.list;
}

export function placeDirectory(directory, districts, sampleDistrict, samples, additional=[]) {
  const steps=directorySteps(directory,districts,additional);
  let step=steps.next();
  while (!step.done) step=steps.next();
  return appendSamples(step.value,sampleDistrict,samples);
}

// Only the public directory is shared. Keep location choices and sample extensions local.
let cached;
export function loadPlaceDirectory(districts,additional) {
  const key=JSON.stringify(districts);
  if (cached?.key===key && cached.additional===additional) return cached.pending;
  const pending=prepareDirectory(districts,additional).catch(error=>{
    if (cached?.pending===pending) cached=undefined;
    throw error;
  });
  cached={key,additional,pending};
  return pending;
}

async function prepareDirectory(districts,additional) {
  const response=await fetch("/data/karnataka-places.json",{signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw Error("Place directory unavailable");
  const data=await response.json();
  if (!data?.districts || !Object.keys(data.districts).length) throw Error("Missing districts");
  const steps=directorySteps(data.districts,districts,additional);
  let start=performance.now();
  for (let step=steps.next();;step=steps.next()) {
    if (step.done) {
      const base=step.value;
      return {withSamples:(district, samples)=>appendSamples(base,district,samples),list:base.list};
    }
    if (performance.now()-start>7) {
      if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
      else await new Promise(resolve=>setTimeout(resolve,0));
      start=performance.now();
    }
  }
}

export function findPlaces(places, input, district) {
  const term = placeKey(input);
  if (!term) return [];
  const exact = [], prefix = [], other = [];
  for (const place of places) {
    if (district && place.district !== district) continue;
    const native = place.searchNative ?? placeKey(place.native);
    const name = place.searchName ?? placeKey(place.village || place.block || place.district);
    if (name === term || native === term) {
      exact.push(place);
      if (exact.length===10) return exact;
    }
    else if (prefix.length<10 && (name.startsWith(term) || native.startsWith(term))) prefix.push(place);
    else if (other.length<10 && (place.id.includes(term) || native.includes(term))) other.push(place);
  }
  return [...exact, ...prefix, ...other].slice(0, 10);
}
