import { alertArea } from "@/lib/areaAlerts";
import { publicArea } from "@/lib/publicArea";
const headers = { "Cache-Control":"private, no-store" };
export async function GET(request) {
  try {
    const params = new URL(request.url).searchParams;
    const example = params.size===1 && params.get("example")==="karnataka";
    const area = example ? {} : alertArea(params);
    const start=performance.now();
    const result=await publicArea(area,request.signal,example);
    return Response.json(result,{headers:{...headers,"Server-Timing":"area;dur="+(performance.now()-start).toFixed(1)}});
  } catch(error) {
    const invalid = error.code==="ECOGENE_PUBLIC_FILTER";
    return Response.json({error:invalid ? error.message : "Water alert data unavailable."},
      {status:invalid ? 400 : 503,headers});
  }
}
