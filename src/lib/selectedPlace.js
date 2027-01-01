import {canonicalDistrict} from "./karnatakaScope.js";
import {placeKey} from "./citizenPlaces.js";

const key = "ecogene:public-area:v1";

export function hasSavedPlace() {
  try { return Boolean(localStorage.getItem(key)); } catch { return false; }
}

export function readPlace() {
  try {
    const values = JSON.parse(sessionStorage.getItem(key) ?? localStorage.getItem(key));
    if (!Array.isArray(values) || values.length!==3 ||
      values.some(v=>typeof v!=="string" || v.length>150 || /[*<>]/.test(v))) return null;
    const [raw,block,village] = values;
    const district = canonicalDistrict(raw);
    if (!district || village && !block) return null;
    return {district,block,village};
  } catch { return null; }
}

export function rememberPlace({district,block="",village=""}) {
  try {
    if (!district) sessionStorage.setItem(key,"null");
    else sessionStorage.setItem(key, JSON.stringify([district,block,village]));
  } catch { /* The current page remains usable with storage disabled. */ }
}

export function verifiedPlace(saved, places) {
  if (!saved) return null;
  return places.find(p=>p.district===saved.district && placeKey(p.block)===placeKey(saved.block)
    && placeKey(p.village)===placeKey(saved.village)) || null;
}

export function savePlace(place) {
  try {
    localStorage.removeItem(key+":comparison");
    if (place) localStorage.setItem(key, JSON.stringify([place.district,place.block || "",place.village || ""]));
    else {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    }
    return true;
  } catch { return false; }
}

// The feed has no revision/published timestamps. Compare only a user-approved
// snapshot of the displayed rows. Never infer publication or correction events.
export function comparePage(place,rows,save=false) {
  try{
    const area=JSON.stringify([place.district,place.block || "",place.village || ""]);
    if(localStorage.getItem(key)!==area) return null;
    const previous=JSON.parse(localStorage.getItem(key+":comparison"));
    const current=rows.map(r=>[r.sample_id, JSON.stringify([r.sample_tested_date,r.sample_collection_date,
      r.water_quality_parameters.map(p=>[p.parameter_name,p.measured_value,p.unit,p.result_status]).sort(),
      (r.unavailable_parameters||[]).map(p=>[p.name,p.reason]).sort()])]);
    if(save) localStorage.setItem(key+":comparison",JSON.stringify({area,current}));
    if(previous?.area!==area) return {first:true};
    const before=new Map(previous.current);
    return {added:current.filter(([id])=>!before.has(id)).length,
      changed:current.filter(([id,value])=>before.has(id)&&before.get(id)!==value).length,
      left:previous.current.filter(([id])=>!current.some(([key])=>key===id)).length};
  }catch{return null}
}
