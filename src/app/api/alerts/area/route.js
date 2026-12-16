import { alertArea, areaFindings, flagReadings, widerAreas, exampleFinding } from "@/lib/areaAlerts";
import { ACTIVE_WATER_SCOPE, scopeKarnatakaQuery } from "@/lib/karnatakaScope";
import { isDemoDataMode, requireAdminSupabaseClient } from "@/lib/supabase";

const headers = { "Cache-Control":"private, no-store" };

import snapshot from "@/data/householdAlerts.json";

function archived(district) {
  return Object.entries(snapshot.records).flatMap(([name,records])=>{
    if (district && name!==district) return [];
    return records.filter(r=>district || r.length>4).map(
      ([block,village,sample_id,sample_tested_date,sample_collection_date,laboratory_name,findings])=>({
        locations:{state:"Karnataka",district:name,block,village},sample_id,sample_tested_date,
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

export async function GET(request) {
  try {
    const params = new URL(request.url).searchParams;
    const example = params.size===1 && params.get("example")==="karnataka";
    const area = example ? {} : alertArea(params);
    const today = new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata"}).format(new Date());
    let rows = archived(area.district);
    let captured = snapshot.captured;
    let snapshotOnly = false;
    if (isDemoDataMode()) {
      const {readDemoSamples} = await import("@/lib/localSampleCache");
      const local = await readDemoSamples();
      if (local?.households) {
        rows = local.households;
        captured = local.data.householdCapture;
      }
    } else if (!example) {
      try {
        const live = await publishedDistrict(area.district,today,AbortSignal.any([request.signal,AbortSignal.timeout(12000)]));
        const merged = new Map(rows.map(row=>[row.sample_id,row]));
        for(const row of live) {
          const prior=merged.get(row.sample_id);
          if (!prior || row.contamination_status==="safe" || (row.flagged && row.findings.length)) {
            merged.set(row.sample_id,row);
          }
        }
        rows = [...merged.values()];
      } catch {
        snapshotOnly = true;
      }
    }
    if (example) return Response.json({example:exampleFinding(rows,today)},{headers});
    const result = areaFindings(rows,area,today);
    const wider = widerAreas(area).map(parent=>({...parent,...areaFindings(rows,parent,today).coverage}));
    return Response.json({...result,wider,captured,snapshotOnly},{headers});
  } catch(error) {
    const invalid = error.code==="ECOGENE_PUBLIC_FILTER";
    return Response.json({error:invalid ? error.message : "Water alert data unavailable."},
      {status:invalid ? 400 : 503,headers});
  }
}
