import { canonicalDistrict } from "./karnatakaScope.js";
import {nativeDistricts} from "./ecogene-ai/district.js";
const kannadaNames = new Map(Object.entries(nativeDistricts).map(([name,d])=>[d.toLowerCase(),name]));

export const placeKey = value => (value || "").trim().toLowerCase();

export function placeDirectory(directory, districts, sampleDistrict, samples, additional=[]) {
  const places = new Map();
  function add(district, block = "", village = "", native = "") {
    native ||= kannadaNames.get((village || block || district).toLowerCase()) || "";
    const label = [village, block, district].filter(Boolean).join(" · ");
    const id = placeKey(label);
    if (!places.has(id)) places.set(id, { id, label, district, block, village, native });
  }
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
    }
  }
  for (const [district,rawBlock,village] of additional) {
    if (!districts.includes(district)) continue;
    const block = places.get(placeKey([rawBlock,district].join(" · ")))?.block || rawBlock;
    add(district,block);
    add(district,block,village);
  }
  for (const area of samples) {
    if (!area || !sampleDistrict) continue;
    const rawBlock = area.block?.trim() || "";
    const block = places.get(placeKey([rawBlock, sampleDistrict].join(" · ")))?.block || rawBlock;
    if (block) add(sampleDistrict, block);
    const village = (area.village || area.gram_panchayat)?.trim();
    if (village) add(sampleDistrict, block, village);
  }
  return [...places.values()];
}

export function findPlaces(places, input, district) {
  const term = placeKey(input);
  if (!term) return [];
  const exact = [], prefix = [], other = [];
  for (const place of places) {
    if (district && place.district !== district) continue;
    const native = placeKey(place.native);
    const name = placeKey(place.village || place.block || place.district);
    if (name === term || native === term) exact.push(place);
    else if (name.startsWith(term) || native.startsWith(term)) prefix.push(place);
    else if (place.id.includes(term) || native.includes(term)) other.push(place);
  }
  return [...exact, ...prefix, ...other].slice(0, 10);
}
