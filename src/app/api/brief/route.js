import { requireAdminSupabaseClient, isSupabaseAdminConfigured, isDemoDataMode } from "@/lib/supabase";
import { scopeKarnatakaQuery } from "@/lib/karnatakaScope";
import { dailyLabResults, briefUnits } from "@/lib/labBrief";

// Only anonymous daily totals leave the server. No household or private lab data.
export async function GET(request){
  try{
    if(process.env.NODE_ENV==="development" && (!isSupabaseAdminConfigured() || isDemoDataMode())){
      const {readDemoSamples}=await import("@/lib/localSampleCache");
      const snapshot=await readDemoSamples(!isDemoDataMode());
      if(snapshot) return Response.json({days:dailyLabResults(snapshot.data.samples),captured:snapshot.data.captured});
    }
    const db=requireAdminSupabaseClient();
    const signal=AbortSignal.any([request.signal,AbortSignal.timeout(12000)]);
    const rows=[];
    let total;
    do {
      const query=db.from("water_quality_samples")
        .select("sample_id,source,sample_source,sample_tested_date,sample_collection_date,locations!inner(state,district),water_quality_parameters(parameter_name,measured_value,unit)",{count:"exact"})
        .eq("source","JJM_WQMIS").eq("sample_source","laboratory")
        .not("sample_id","is",null).neq("sample_id","").not("sample_tested_date","is",null)
        .in("water_quality_parameters.parameter_name",Object.keys(briefUnits));
      const {data,count,error}=await scopeKarnatakaQuery(query,{relation:"locations"})
        .order("id").range(rows.length,rows.length+999).abortSignal(signal);
      if(error || !Number.isSafeInteger(count) || (total!==undefined && count!==total) ||
         !Array.isArray(data) || (!data.length && rows.length<count)) throw Error("Incomplete result");
      total=count;
      rows.push(...data);
    }while(rows.length<total);
    return Response.json({days:dailyLabResults(rows)},{
      headers:{"Cache-Control":"public, max-age=60, s-maxage=300"}
    });
  }catch{
    return Response.json({error:"Lab summary unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
