import { inKarnataka } from "./karnatakaScope.js";
import { reversed } from "./sampleQuality.js";

export const briefUnits = {Turbidity:"NTU", TDS:"mg/L"};

function emptyDay(){
  return {samples:0, conflicts:0, TDS:{sum:0,count:0}, Turbidity:{sum:0,count:0}};
}

// Accumulate only public JJM laboratory samples. Keep each unit and denominator separate.
export function dailyLabResults(rows){
  const days=new Map(), seen=new Set();
  for(const row of rows){
    const date=row.sample_tested_date?.slice(0,10);
    if(row.source!=="JJM_WQMIS" || row.sample_source!=="laboratory" ||
       !row.sample_id || !inKarnataka(row.locations) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if(seen.has(row.sample_id)) throw Error("Duplicate sample in paginated results");
    seen.add(row.sample_id);
    if(!days.has(date)) days.set(date,emptyDay());
    const day=days.get(date);
    day.samples++;
    if(reversed(row)){day.conflicts++;continue;}
    for(const p of row.water_quality_parameters){
      const key=p.parameter_name;
      if(!Object.hasOwn(briefUnits,key) || p.unit?.trim()!==briefUnits[key] ||
        !Number.isFinite(p.measured_value) || p.measured_value<0) continue;
      day[key].sum+=p.measured_value;
      day[key].count++;
    }
  }
  return Array.from(days,([date,data])=>({date,...data})).sort((a,b)=>a.date.localeCompare(b.date));
}

export function labSummary(days,from,to){
  const result=emptyDay();
  for(const d of days){
    const measured=d.TDS.count || d.Turbidity.count;
    if(measured) result.latest=d.date;
    if((from && d.date<from)||(to && d.date>to)) continue;
    result.samples+=d.samples;
    result.conflicts+=d.conflicts;
    if(measured){
      result.first??=d.date;
      result.last=d.date;
    }
    for(const key of Object.keys(briefUnits)){
      result[key].sum+=d[key].sum;
      result[key].count+=d[key].count;
    }
  }
  return result;
}
