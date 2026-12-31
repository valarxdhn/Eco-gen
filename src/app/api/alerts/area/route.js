import { alertArea } from "@/lib/areaAlerts";
import { publicArea } from "@/lib/publicArea";
const headers = { "Cache-Control":"private, no-store" };
export async function GET(request) {
  try {
    const params = new URL(request.url).searchParams;
    const example = params.size===1 && params.get("example")==="karnataka";
    const area = example ? {} : alertArea(params);
    return Response.json(await publicArea(area, request.signal, example),{headers});
  } catch(error) {
    const invalid = error.code==="ECOGENE_PUBLIC_FILTER";
    return Response.json({error:invalid ? error.message : "Water alert data unavailable."},
      {status:invalid ? 400 : 503,headers});
  }
}
