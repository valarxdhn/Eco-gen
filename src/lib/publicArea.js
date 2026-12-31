import { areaFindings, flagReadings, widerAreas, exampleFinding } from "@/lib/areaAlerts";
import { ACTIVE_WATER_SCOPE, scopeKarnatakaQuery } from "@/lib/karnatakaScope";
import { isDemoDataMode, requireAdminSupabaseClient } from "@/lib/supabase";



import snapshot from "@/data/householdAlerts.json";

function archived(district) {
  return Object.entries(snapshot.records).flatMap(([name,records])=>{
    if (district && name!==district) return [];
    return records.filter(r=>district || r.length>4).map(
      ([block,village,sample_id,sample_tested_date,sample_collection_date,laboratory_name,findings])=>({
        locations:{state:"Karnataka",district:name,block,village},archived:true,sample_id,sample_tested_date,
        sample_collection_date,laboratory_name,findings,flagged:Boolean(findings)
      }));
  });
}

async function publishedDistrict(district,today,signal) {
  const client = requireAdminSupabaseClient();
  const rows = [];
  for(let start=0; ;start+=500) {
    const query=client.from("water_quality_samples")
      .select("sample_id,sample_collection_date,sample_tested_date,laboratory_name,contamination_status,parameters:raw_data->sample_row->>Contaminated_parameters,locations!inner(state,district,block,village)")
      .eq("source","JJM_WQMIS").eq("sample_source","laboratory").like("source_record_id","l2:%")
      .not("sample_id","is",null).neq("sample_id","")
      .gte("sample_tested_date",ACTIVE_WATER_SCOPE.from)
      .lte("sample_tested_date",today<ACTIVE_WATER_SCOPE.to ? today : ACTIVE_WATER_SCOPE.to);
    const {data,error}=await scopeKarnatakaQuery(query,{district,relation:"locations"})
      .order("id").range(start,start+499).abortSignal(signal);
    if(error) throw error;
    for(const row of data) rows.push({...row,flagged:row.contamination_status==="contaminated",
      findings:flagReadings(row.parameters || "")});
    if(data.length<500) return rows;
  }
}

export async function publicArea(area,signal,example=false) {
    const today = new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata"}).format(new Date());
    let rows = archived(area.district);
    let captured = snapshot.captured;
    let snapshotOnly = true;
    let liveCount=null;
    if (!example && !isDemoDataMode()) {
      try {
        const live = await publishedDistrict(area.district,today,AbortSignal.any([signal,AbortSignal.timeout(12000)]));
        rows = [...live, ...rows];
        liveCount=areaFindings(live,area,today).coverage.count;
        snapshotOnly = !liveCount;
      } catch {
        snapshotOnly = true;
      }
    }
    if (example) return {example:exampleFinding(rows,today)};
    const result = areaFindings(rows,area,today);
    const wider = widerAreas(area).map(parent=>({...parent,...areaFindings(rows,parent,today).coverage}));
    return {...result,wider,captured,snapshotOnly,liveCount};
}
