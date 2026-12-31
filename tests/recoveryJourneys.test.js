import test from "node:test";
import assert from "node:assert/strict";
import {classifyConversation} from "../src/lib/ecogene-ai/question.js";
import {explain} from "../src/lib/ecogene-ai/education.js";
import {placeDirectory,findPlaces} from "../src/lib/citizenPlaces.js";
import {verifiedPlace,comparePage,savePlace} from "../src/lib/selectedPlace.js";
import {areaFindings} from "../src/lib/areaAlerts.js";
import {evidencePath,filteredSamples,matchesFilters} from "../src/lib/sampleExport.js";
import {filterSnapshot} from "../src/lib/sampleSnapshot.js";
import {parseCsvRecords,sampleCsv} from "../src/lib/csv.js";

const ask=(...turns)=>classifyConversation({messages:turns.map(content=>({role:"user",content}))});
test("household, education and translated follow-ups do not request records",()=>{
  for(const [q,key] of [
    ["Is my drinking water safe?","household"],["What is groundwater contamination?","groundPollution"],
    ["What does high nitrate mean?","highNitrate"],["How can I test water at home?","homeCheck"],
    ["What should I do if my water contains excessive contaminants?","household"],
    ["My water is clear, so it must be safe, right?","household"],["ನೀರಿನ ಗುಣಮಟ್ಟ ಎಂದರೇನು?","quality"]
  ]){
    const result=ask(q);
    assert.equal(result.lookup,undefined,q);
    assert.equal(result.topic,key,q);
    assert.match(explain(ask(q,"Explain this in simple Kannada.")),/[ಅ-೯]/);
  }
  assert.match(explain(ask("Is my drinking water safe?","Can you explain your previous answer?")),/looking/);
  assert.equal(ask("What is the water quality in Mangaluru?").lookup,"WATER_QUALITY_DATA");
});
const place={district:"Mysuru",block:"Mysuru",village:""};
test("native district search and stale selections",()=>{
  const places=placeDirectory({Mysuru:{Mysuru:[]}},["Mysuru"],"",[]);
  assert.equal(findPlaces(places,"ಮೈಸೂರು")[0].id,findPlaces(places,"Mysuru")[0].id);
  assert.equal(verifiedPlace({...place,village:"unknown"},places),null);
});
const sample={sample_id:"A1",locations:{state:"Karnataka",...place},source:"JJM_WQMIS",
  sample_collection_date:"2026-12-11",sample_tested_date:"2026-12-12",
  water_quality_parameters:[{parameter_name:"TDS",measured_value:0,unit:"mg/L"}]};
test("recent denominator excludes duplicates, archives and chronology conflicts",()=>{
  const result=areaFindings([sample,sample,{...sample,sample_id:"B",archived:true},
    {...sample,sample_id:"C",sample_collection_date:"2026-12-13"}],place,"2026-12-20");
  assert.equal(result.recentCount,1);
  assert.equal(result.coverage.count,3);
});
test("sample link and archive filter preserve identity and hierarchy",()=>{
  const url=new URL(evidencePath(sample),"https://local.invalid");
  const filtered=filterSnapshot({samples:[sample,{...sample,sample_id:"B"}]},
    {...Object.fromEntries(url.searchParams),page:1,limit:12});
  assert.equal(filtered.total,1);
  assert.equal(filtered.samples[0].sample_id,"A1");
});
test("filtered download refuses cohort drift and records query metadata",async()=>{
  const page={samples:[sample],total:1,limit:12,page:1};
  const read=async()=>Response.json(page);
  const data=await filteredSamples("/api/water-quality/samples?district=Mysuru",page,null,read);
  const {rows}=parseCsvRecords(sampleCsv(data,"district=Mysuru","2026-12-31","digest"));
  assert.equal(rows[0].value,"0");
  assert.equal(rows[0].filters,"district=Mysuru");
  await assert.rejects(filteredSamples("/",{...page,total:2},null,read));
});
test("no comparison storage without saving a place, forget deletes baseline",()=>{
  const values=new Map();
  globalThis.localStorage={setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k)??null,removeItem:k=>values.delete(k)};
  globalThis.sessionStorage=globalThis.localStorage;
  try{
    assert.equal(comparePage(place,[sample],true),null);
    savePlace(place);
    assert.deepEqual(comparePage(place,[sample],true),{first:true});
    assert.deepEqual(comparePage(place,[sample]),{added:0,changed:0,left:0});
    assert.equal(comparePage(place,[{...sample,water_quality_parameters:[]}]).changed,1);
    savePlace(null);
    assert.equal(values.size,0);
  }finally{delete globalThis.localStorage;delete globalThis.sessionStorage}
});

test("reject broadened scope and mismatched shared identity",()=>{
  const q=new URLSearchParams("district=Mysuru&block=mysuru&village=Abbalathi");
  assert.equal(matchesFilters(sample,q),false);
  q.delete("village");
  assert.equal(matchesFilters(sample,q),true);
  q.set("sample","B");
  assert.equal(matchesFilters(sample,q),false);
  q.delete("sample");q.set("district","Yadgir");
  assert.equal(matchesFilters(sample,q),false);
});

test("reject out-of-period samples and retain source IDs across year changes",()=>{
  const filters=new URLSearchParams("district=Mysuru&from=2027-04-01");
  assert.equal(matchesFilters(sample,filters),false);
  assert.equal(matchesFilters(sample,new URL(evidencePath(sample),"https://local.invalid").searchParams),true);
});

test("Simple follow-ups rephrase guidance in the requested language without fetching local records",()=>{
  for (const question of ["How can I test water at home?","What does high nitrate mean?","What is groundwater contamination?","What is TDS?","What is pH?","What is water pollution?","What is pollution?"]){
    for(const language of ["English","Kannada"]){
      const follow=ask(question,"Explain this in simple "+language+".");
      assert.equal(ask(question,"Explain this in simple Kannada.","Explain this in simple English.").lang,"en");
      assert.equal(follow.topic,ask(question).topic);
      assert.equal(follow.lookup,undefined);
      assert.notEqual(explain(follow),explain({...follow,simple:false}));
      assert.equal(/[ಅ-೯]/u.test(explain(follow)),language==="Kannada");
    }
  }
});
