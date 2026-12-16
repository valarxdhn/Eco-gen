import { canonicalDistrict, inKarnataka } from "./karnatakaScope.js";
import { placeKey } from "./citizenPlaces.js";

// The government source description may contain a resident's name. Keep an explicit allowlist.
export function publicHouseholdSample(row, scope, block) {
  const district = canonicalDistrict(scope.district);
  if (!district || scope.state !== "Karnataka" || scope.category !== "Individual house tap water" ||
      !inKarnataka(row, district) || row.report_type !== "L2" || row.source !== "JJM_WQMIS" ||
      !row.sample_id || row.source_record_id !== "l2:"+row.sample_id || !row.village?.trim() ||
      !row.gram_panchayat?.trim() || !block || placeKey(row.block)!==placeKey(block) ||
      row.financial_year !== scope.financial_year || !/^\d{4}-\d{2}-\d{2}$/.test(row.testing_date) ||
      row.testing_date < scope.financial_year.slice(0,4)+"-04-01" ||
      row.testing_date > scope.financial_year.slice(-4)+"-03-31" || row.testing_date > scope.captured_on)
    throw Error("Inconsistent household sample");
  const parameters = row.additional_parameters.filter(p => p.name && Number.isFinite(p.numericValue) &&
    (p.unit || p.name === "pH")).map((p,i)=>({id:row.source_record_id+":"+i,
      parameter_name:p.name,unit:p.unit || "pH",measured_value:p.numericValue}));
  if (!parameters.length) return null;
  return { id:row.source_record_id, sample_id:row.sample_id, source:row.source, sample_source:"laboratory",
    source_url:"https://ejalshakti.gov.in/WQMIS/Report/Labtesting_source_deleivery",
    locations:{state:"Karnataka",district,block:row.block,gram_panchayat:row.gram_panchayat,village:row.village},
    laboratory_name:row.laboratory_name,sample_collection_date:row.sample_collection_date,
    sample_tested_date:row.testing_date,water_quality_parameters:parameters };
}

export function mergeLocalSamples(base, extra) {
  const existing = new Map(base.samples.map(row=>[row.sample_id,row]));
  const samples = [...base.samples];
  for (const row of extra.samples) {
    const prior = existing.get(row.sample_id);
    if (prior) {
      if (row.sample_tested_date!==prior.sample_tested_date ||
          canonicalDistrict(row.locations.district)!==canonicalDistrict(prior.locations.district) ||
          ["block","village","gram_panchayat"].some(k=>placeKey(row.locations[k])!==placeKey(prior.locations[k])))
        throw Error("Different locations or dates for the same sample");
      continue;
    }
    existing.set(row.sample_id,row);
    samples.push(row);
  }
  samples.sort((a,b)=>b.sample_tested_date.localeCompare(a.sample_tested_date)||a.id.localeCompare(b.id));
  return {...base,samples,householdCapture:extra.captured};
}
