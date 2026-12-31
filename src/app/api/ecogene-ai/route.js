import { groundwaterResponse } from "@/lib/publicGroundwater";
import { publicArea } from "@/lib/publicArea";
import { alertArea } from "@/lib/areaAlerts";
import { answer,style } from "@/lib/ecogene-ai/citizenAnswer";
import { z } from "zod";
import {fetchWaterQualitySamples} from "@/lib/supabaseDataLayer";
import { publicReadClient, isDemoDataMode } from "@/lib/supabase";
import { evidence, districtIn } from "@/lib/ecogene-ai/evidence";
import { canonicalDistrict } from "@/lib/karnatakaScope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const fail = (error, status) => Response.json({ error }, { status });
const input = z
  .object({
    lang:z.enum(["en","kn"]).optional(),
    block:z.string().max(150).optional(),
    village:z.string().max(150).optional(),
    model: z.string().max(100).optional(),
    district: z.string().max(64).optional(),
    messages: z
      .array(
        z
          .object({
            role: z.enum(["user", "assistant"]),
            content: z.string().trim().min(1).max(2000),
          })
          .strict(),
      )
      .min(1)
      .max(7),
  })
  .strict();
let windowStart = 0,
  used = 0;
export async function GET(){
  return Response.json({models:[{id:"evidence",name:"EcoGene"}]},{headers:{"Cache-Control":"no-store"}});
}
export async function POST(req) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail("Use a JSON question.", 415);
  if (Date.now() - windowStart >= 60000) {
    windowStart = Date.now();
    used = 0;
  }
  if (++used > 20)
    return fail("Too many questions. Try again in a minute.", 429);
  let body;
  try {
    const reader = req.body.getReader(),
      chunks = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 24000) {
        await reader.cancel();
        return fail("Conversation is too long.", 413);
      }
      chunks.push(value);
    }
    body = input.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch {
    return fail("Enter a valid, shorter conversation.", 400);
  }
  const last = body.messages.at(-1);
  if (
    last.role !== "user" ||
    body.messages.some((m, i) => m.role !== (i % 2 ? "assistant" : "user"))
  )
    return fail("Invalid conversation order.", 400);
  const mentioned = districtIn(last.content);
  if (
    mentioned.length > 1 ||
    (body.district && !canonicalDistrict(body.district))
  )
    return fail("Choose one Karnataka district.", 400);
  const q=last.content;
  const lang=body.lang==="kn"||/[\u0c80-\u0cff]/.test(q)?"kn":"en";
  const t=(en,kn)=>lang==="kn"?kn:en;
  const send=(reply,records=[])=>Response.json({reply,records,notes:[]},{headers:{"Cache-Control":"private, no-store"}});
  const district=mentioned[0] || canonicalDistrict(body.district) || districtIn(body.messages.at(-3)?.content || "")[0];
  if(!district)return send(t("Select a district on the homepage or include its name.","ಮುಖಪುಟದಲ್ಲಿ ಜಿಲ್ಲೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ಜಿಲ್ಲೆಯ ಹೆಸರು ಬರೆಯಿರಿ."));
  const same=district===canonicalDistrict(body.district);
  let area;
  try{
    area=alertArea(new URLSearchParams({district,block:same?body.block||"":"",village:same?body.village||"":""}));
  }catch{return fail("Invalid area",400);}
  if(/lab(?:orator|s?\b)|ಪ್ರಯೋಗಾಲಯ|where.*test/i.test(q)&&!/result|reading|sample|ಫಲಿತಾಂಶ/i.test(q)){
    const facts=await evidence("find labs",district,publicReadClient,req.signal);
    const rows=facts.records.filter(r=>r.facilityType&&r.address);
    return send([district,...rows.map(r=>r.location+"  \n"+r.address),rows.length?t("WQMIS directory. Confirm fees and sample acceptance with the lab.","WQMIS ಪಟ್ಟಿ. ಶುಲ್ಕ ಮತ್ತು ಮಾದರಿ ಸ್ವೀಕಾರದ ಬಗ್ಗೆ ಪ್ರಯೋಗಾಲಯವನ್ನು ಸಂಪರ್ಕಿಸಿ."):t("No matching directory entries.","ಹೊಂದುವ ಪ್ರಯೋಗಾಲಯಗಳ ಮಾಹಿತಿ ಇಲ್ಲ.")].join("\n\n"),facts.records);
  }
  if(/rainfall|ಮಳೆ/i.test(q))return send(t("No verified rainfall feed is connected.","ದೃಢೀಕೃತ ಮಳೆ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ."));
  if(/ground\s?water|ಅಂತರ್ಜಲ/i.test(q)){
    const url=new URL(req.url);
    url.search=new URLSearchParams({...area,dataset:"level"}).toString();
    const result=await groundwaterResponse(new Request(url,{signal:req.signal}));
    const facts=result.ok?await result.json():{};
    const rows=(facts.levels||[]).filter(r=>r.station?.district && canonicalDistrict(r.station.district)===district &&
      r.observed_at && r.unit && Number.isFinite(r.measured_value)).slice(0,3).map(r=>({
      location:r.station.station_name,district,date:r.observed_at.slice(0,10),value:r.measured_value,
      unit:r.unit,source:"CGWB / NWDP",reference:facts.sources?.level?.link
    }));
    return rows.length?send([district,t("Historical groundwater levels. These do not measure drinking water quality.","ಹಿಂದಿನ ಅಂತರ್ಜಲ ಮಟ್ಟಗಳು. ಇವು ಕುಡಿಯುವ ನೀರಿನ ಗುಣಮಟ್ಟದ ಅಳತೆಯಲ್ಲ."),...rows.map(r=>[r.location,r.date,r.value,r.unit,r.source].join(" · "))].join("\n\n"),rows):send(t("No verified groundwater level available.","ದೃಢೀಕೃತ ಅಂತರ್ಜಲ ಮಟ್ಟ ಲಭ್ಯವಿಲ್ಲ."));
  }
  if(!/water|quality|test|tap|flag|alert|safe|sample|drink|ನೀರ|ನಳ್ಳಿ|ಪರೀಕ್ಷ|ಎಚ್ಚರಿಕೆ|ಮಾದರಿ|ಸುರಕ್ಷಿತ/i.test(q))
    return send(t("Ask about tap samples, groundwater levels or labs.","ನಳ್ಳಿ ಮಾದರಿ, ಅಂತರ್ಜಲ ಮಟ್ಟ ಅಥವಾ ಪ್ರಯೋಗಾಲಯಗಳ ಬಗ್ಗೆ ಕೇಳಿ."));
  const [data,samples,layout]=await Promise.all([publicArea(area,req.signal).catch(()=>null),
    isDemoDataMode()?null:fetchWaterQualitySamples({...area,publicOnly:true,limit:5,
      signal:AbortSignal.any([req.signal,AbortSignal.timeout(6500)])}).catch(()=>null),
    style(lang,/what should|where|ಹೇಗೆ|ಏನು ಮಾಡ/i.test(q)?"action":"facts",req.signal)]);
  const result=answer(area,data,lang,layout,samples);
  return send(result.reply,result.records);
}
