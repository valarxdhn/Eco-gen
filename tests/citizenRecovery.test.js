import test from "node:test";
import assert from "node:assert/strict";
import {style,quota,answer} from "../src/lib/ecogene-ai/citizenAnswer.js";
import {areaFindings} from "../src/lib/areaAlerts.js";
import {liveFlags} from "../src/lib/liveFlags.js";
import {districtIn} from "../src/lib/ecogene-ai/evidence.js";
import snapshot from "../src/data/householdAlerts.json" with {type:"json"};
const env={ECOGENE_CHAT_PROVIDER:"groq",GROQ_API_KEY:"fake",GROQ_MODEL:"test"};
const area={district:"Mysuru"};
test("no provider or Gemini alone never makes a request",async()=>{
  let calls=0;
  for(const settings of [{},{GEMINI_API_KEY:"test"},{GROQ_API_KEY:"fake"}])
    assert.equal(await style("kn","facts",undefined,settings,quota(1),{generateReply(){calls++;}}),"summary");
  assert.equal(calls,0);
});
test("provider quota, timeout, unexpected content and HTTP 429 use deterministic replies",async()=>{
  const limit=quota(1);
  let calls=0;
  const provider={async generateReply(input){
    calls++; assert.equal(input.timeoutMs,2500);
    assert.deepEqual(JSON.parse(input.messages[0].content),{lang:"kn",intent:"action"});
    return {reply:"steps"};
  }};
  assert.equal(await style("kn","action",undefined,env,limit,provider),"steps");
  assert.equal(await style("kn","action",undefined,env,limit,provider),"summary");
  assert.equal(calls,1);
  for(const result of [new Error("429"),new DOMException("timeout","TimeoutError"),{reply:"water is safe"}])
    assert.equal(await style("en","facts",undefined,env,quota(1),{async generateReply(){
      if(result instanceof Error)throw result;return result;
    }}),"summary");
});
test("offline and empty coverage never report a negative test",()=>{
  assert.match(answer(area,null,"en").reply,/unavailable/);
  assert.match(answer(area,{coverage:{count:0}},"en").reply,/No matching/);
  assert.deepEqual(districtIn("ಮೈಸೂರು ನೀರಿನ ಮಾಹಿತಿ"),["Mysuru"]);
});
test("Mysuru archive counts agree in both languages and contain no household identifiers",()=>{
  const rows=snapshot.records.Mysuru.map(([block,village,sample_id,sample_tested_date,sample_collection_date,laboratory_name,findings])=>({
    locations:{...area,block,village,state:"Karnataka"},sample_id,sample_tested_date,sample_collection_date,laboratory_name,findings,flagged:Boolean(findings),archived:true}));
  const data={...areaFindings(rows,area,"2026-12-31"),snapshotOnly:true,captured:snapshot.captured};
  assert.deepEqual(data.coverage,{count:148,latest:"2026-11-10"});
  assert.equal(data.alerts.length,11);
  for(const lang of ["kn","en"]){
    const result=answer(area,data,lang);
    assert.match(result.reply,/148/);assert.match(result.reply,/2026-11-10/);
    assert.match(result.reply,/2026-12-16/);assert.match(result.reply,/JJM WQMIS L2/);
    assert(!JSON.stringify(result).includes(data.alerts[0].id));
  }
});
test("archive cannot notify or consume a new live flag",()=>{
  const flag={id:"x",recent:true};
  const p=liveFlags(undefined,{alerts:[]}).previous;
  for(const data of [{alerts:[flag],snapshotOnly:true},{alerts:[{...flag,archived:true}]}]){
    const a=liveFlags(p,data);assert.equal(a.fresh.length,0);
    const b=liveFlags(a.previous,{alerts:[flag,flag]});assert.equal(b.fresh.length,1);
    assert.equal(liveFlags(b.previous,{alerts:[flag]}).fresh.length,0);
  }
});
test("adverse and conflicting measurements survive duplicates and row order",()=>{
  const row={locations:{state:"Karnataka",...area},sample_id:"a",sample_collection_date:"2026-12-14",sample_tested_date:"2026-12-15"};
  const rows=[row,...[1,2,2].map(value=>({...row,flagged:true,findings:[{name:"X",value,unit:"mg/L"}]}))];
  for(const input of [rows,rows.toReversed()]){
    const result=areaFindings(input,area,"2026-12-18");
    assert.equal(result.coverage.count,1);
    assert.deepEqual(result.alerts[0].readings.map(r=>r.value).sort(),[1,2]);
  }
});
test("published sample values preserve conflicting measurements but exclude private fields",()=>{
  const samples={total:1,samples:[{sample_tested_date:"2026-10-17",source:"JJM_WQMIS",sample_source:"laboratory",
    locations:{village:"Test",station_name:"PRIVATE"},sample_id:"PRIVATE",water_quality_parameters:
    [1,2].map(measured_value=>({parameter_name:"X",measured_value,unit:"mg/l"}))}]};
  const result=answer(area,null,"en","summary",samples);
  assert.deepEqual(result.records.map(r=>r.value),[1,2]);
  assert.match(result.reply,/2026-10-17/);
  assert(!JSON.stringify(result).includes("PRIVATE"));
});
