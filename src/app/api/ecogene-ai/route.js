import { groundwaterResponse } from "@/lib/publicGroundwater";
import { publicArea } from "@/lib/publicArea";
import { alertArea } from "@/lib/areaAlerts";
import { answer,style } from "@/lib/ecogene-ai/citizenAnswer";
import { z } from "zod";
import {fetchWaterQualitySamples} from "@/lib/supabaseDataLayer";
import { publicReadClient, isDemoDataMode } from "@/lib/supabase";
import { evidence } from "@/lib/ecogene-ai/evidence";
import { classifyConversation, parameterOf } from "@/lib/ecogene-ai/question";
import { explain } from "@/lib/ecogene-ai/education";
import { groundwaterRecords, validSample } from "@/lib/ecogene-ai/observations";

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
  const intent = classifyConversation(body);
  const { lang, lookup, parameter } = intent;
  const t = (en,kn) => lang === "kn" ? kn : en;
  const send = (reply, records = [], kind = "information") =>
    Response.json({ reply, records, notes: [], kind, category:intent.category, lang },
      {headers:{"Cache-Control":"private, no-store"}});
  if (!lookup) return send(explain(intent), [], ["unknown","noRain"].includes(intent.topic)?"unavailable":"education");

  const {district, block, village} = intent.area;
  if (intent.ambiguous) return send(t("Which one of those districts should I check first?","ಮೊದಲು ಯಾವ ಜಿಲ್ಲೆಯ ಮಾಹಿತಿ ನೋಡಲಿ?"));
  if (!district && lookup === "LABORATORY_INFORMATION")
    return send(t("A water testing laboratory can test your sample. Open Laboratories to browse the directory. Confirm fees, which tests they offer and the sample container before travel. Tell me your Karnataka district for listings.",
      "ನೀರು ಪರೀಕ್ಷಾ ಪ್ರಯೋಗಾಲಯದಲ್ಲಿ ನಿಮ್ಮ ಮಾದರಿಯನ್ನು ಪರೀಕ್ಷಿಸಬಹುದು. ಪ್ರಯೋಗಾಲಯಗಳ ಪಟ್ಟಿಯಲ್ಲಿ ನೋಡಿ. ಹೋಗುವ ಮೊದಲು ಶುಲ್ಕ, ಪರೀಕ್ಷೆಗಳು ಮತ್ತು ಮಾದರಿಗೆ ಬೇಕಾದ ಪಾತ್ರೆಯ ವಿವರ ಕೇಳಿ. ಪಟ್ಟಿಗಾಗಿ ನಿಮ್ಮ ಜಿಲ್ಲೆಯ ಹೆಸರು ತಿಳಿಸಿ."));
  if (!district) return send(t("Which Karnataka district should I check for these records? You can type its name here.",
    "ಈ ದಾಖಲೆಗಳಿಗಾಗಿ ಕರ್ನಾಟಕದ ಯಾವ ಜಿಲ್ಲೆಯನ್ನು ಪರಿಶೀಲಿಸಲಿ? ಇಲ್ಲಿಯೇ ಜಿಲ್ಲೆಯ ಹೆಸರು ಬರೆಯಬಹುದು."));
  let area;
  try {
    area = alertArea(new URLSearchParams({district,block:block || "",village:village || ""}));
  } catch { return fail(t("Check the district, taluk and village.","ಜಿಲ್ಲೆ, ತಾಲ್ಲೂಕು ಮತ್ತು ಗ್ರಾಮದ ಹೆಸರು ಪರಿಶೀಲಿಸಿ."),400); }
  const scope = [area.village,area.block,district].filter(Boolean).join(" · ");
  if (lookup === "LABORATORY_INFORMATION") {
    const facts = await evidence("find labs",district,publicReadClient,req.signal);
    const rows = facts.records.filter(r=>r.facilityType && r.address);
    return send([district,...rows.map(r=>r.location+"  \n"+r.address),rows.length?
      t("WQMIS district directory. Confirm fees and sample acceptance with the lab.","WQMIS ಜಿಲ್ಲಾ ಪಟ್ಟಿ. ಶುಲ್ಕ ಮತ್ತು ಮಾದರಿ ಸ್ವೀಕಾರದ ಬಗ್ಗೆ ಪ್ರಯೋಗಾಲಯವನ್ನು ಸಂಪರ್ಕಿಸಿ."):
      t("No matching directory entries.","ಹೊಂದುವ ಪ್ರಯೋಗಾಲಯಗಳ ಮಾಹಿತಿ ಇಲ್ಲ.")].join("\n\n"),facts.records,rows.length?"directory":"unavailable");
  }
  const failed = () => send(scope+" · "+t("The data service could not be reached. Try again. Coverage is unknown.",
    "ಮಾಹಿತಿ ಪಡೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ. ದಾಖಲೆಗಳ ಲಭ್ಯತೆ ತಿಳಿದಿಲ್ಲ."),[],"unavailable");
  if (lookup === "GROUNDWATER_DATA") {
    const url = new URL(req.url);
    url.search = new URLSearchParams({...area,dataset:parameter?"quality":"level"}).toString();
    const result = await groundwaterResponse(new Request(url,{signal:req.signal}));
    const facts = result.ok ? await result.json() : {};
    if (!Array.isArray(parameter ? facts.quality : facts.levels)) return failed();
    const rows = groundwaterRecords(facts,area,parameter);
    if (!rows.length) return send(scope+" · "+t("No matching dated groundwater observations with units were found in the available CGWB / NWDP records.",
      "ಲಭ್ಯ CGWB / NWDP ದಾಖಲೆಗಳಲ್ಲಿ ದಿನಾಂಕ ಮತ್ತು ಘಟಕವಿರುವ ಹೊಂದುವ ಅಂತರ್ಜಲ ಅಳತೆಗಳಿಲ್ಲ."),[],"unavailable");
    return send([scope,parameter?t("Historical groundwater chemistry","ಹಿಂದಿನ ಅಂತರ್ಜಲದ ರಾಸಾಯನಿಕ ಅಳತೆಗಳು"):t("Historical groundwater levels","ಹಿಂದಿನ ಅಂತರ್ಜಲ ಮಟ್ಟಗಳು"),
      ...rows.map(r=>[r.location,r.date,r.parameter,r.value,r.unit,r.source].filter(v=>v!=null).join(" · ")),
      t("These station records cannot establish household drinking safety.","ಈ ಕೇಂದ್ರಗಳ ದಾಖಲೆಗಳಿಂದ ಮನೆಯ ನೀರಿನ ಸುರಕ್ಷತೆ ನಿರ್ಧರಿಸಲಾಗದು.")].join("\n\n"),rows,"observations");
  }
  const samplesRequest = isDemoDataMode()?null:fetchWaterQualitySamples({...area, publicOnly:true, limit:parameter?25:5,
    signal:AbortSignal.any([req.signal,AbortSignal.timeout(6500)])}).catch(()=>null);
  if (parameter) {
    const samples = await samplesRequest;
    if (!samples) return failed();
    const rows = samples.samples.filter(validSample).flatMap(row =>
      row.water_quality_parameters.filter(p=>parameterOf(p.parameter_name)===parameter &&
        p.unit?.trim() && Number.isFinite(p.measured_value)).map(p=>({
          district, location:row.locations?.village, date:row.sample_tested_date, source:"JJM WQMIS",
          reference:row.source_url, parameter:p.parameter_name, value:p.measured_value, unit:p.unit
        }))).slice(0,5);
    return send([scope, t("JJM WQMIS samples checked","ಪರಿಶೀಲಿಸಿದ JJM WQMIS ಮಾದರಿಗಳು")+" · "+samples.samples.length,
      ...(rows.length?rows.map(r=>[r.location,r.date,r.parameter,r.value,r.unit].filter(v=>v!=null).join(" · ")):
        [parameter+" · "+t("No usable dated measurement with a unit in these samples.","ಈ ಮಾದರಿಗಳಲ್ಲಿ ದಿನಾಂಕ ಮತ್ತು ಘಟಕವಿರುವ ಅಳತೆ ಸಿಗಲಿಲ್ಲ.")]),
      t("These records cannot confirm conditions at your tap.","ಈ ದಾಖಲೆಗಳಿಂದ ನಿಮ್ಮ ನಳ್ಳಿಯ ನೀರಿನ ಗುಣಮಟ್ಟ ಖಚಿತಪಡಿಸಲಾಗದು.")].join("\n\n"),rows,rows.length?"observations":"unavailable");
  }
  const [data,samples,layout] = await Promise.all([publicArea(area,req.signal).catch(()=>null),
    samplesRequest,style(lang,/what should|where|ಹೇಗೆ|ಏನು ಮಾಡ/i.test(last.content)?"action":"facts",req.signal)]);
  if (!data && !samples) return failed();
  const result = answer(area,data,lang,layout,samples);
  return send(result.reply,result.records,result.records.length?"observations":"unavailable");
}
