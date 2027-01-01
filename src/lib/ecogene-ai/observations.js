import { canonicalDistrict } from "../karnatakaScope.js";
import { parameterOf } from "./question.js";

export function validDate(value) {
  const day = typeof value === "string" && value.split("T")[0];
  return Boolean(day && /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0,10) === day && day <= new Date().toISOString().slice(0,10));
}

export function validSample(row) {
  return validDate(row.sample_tested_date) && (!row.sample_collection_date ||
    validDate(row.sample_collection_date) && row.sample_collection_date.slice(0,10) <= row.sample_tested_date.slice(0,10));
}

export function groundwaterRecords(facts, area, parameter) {
  const kind = parameter ? "quality" : "level";
  const rows = parameter ? facts.quality : facts.levels;
  return rows.flatMap(row => {
    const date = parameter ? row.sample_collection_date : row.observed_at;
    if (!validDate(date) || canonicalDistrict(row.station?.district) !== area.district) return [];
    return (parameter ? row.parameters || [] : [row]).filter(p =>
      Number.isFinite(p.measured_value) && p.unit?.trim() &&
      (!parameter || p.parameter_name?.trim() && (parameter === "chemistry" || parameterOf(p.parameter_name) === parameter))
    ).map(p => ({
      location:row.station.station_name, district:area.district, date:date.slice(0,10),
      parameter:p.parameter_name, value:p.measured_value, unit:p.unit, source:"CGWB / NWDP",
      reference:facts.sources?.[kind]?.resources?.find(r=>r.id===row.dataset_id)?.link ?? facts.sources?.[kind]?.link
    }));
  }).slice(0,3);
}
