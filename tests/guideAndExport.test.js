import {test} from "node:test";
import assert from "node:assert/strict";
import {classifyConversation} from "../src/lib/ecogene-ai/question.js";
import {explain} from "../src/lib/ecogene-ai/education.js";
import {sampleCsv,parseCsvRecords} from "../src/lib/csv.js";

const questions=[
  "What is pollution?",
  "What are the types of pollution?",
  "What is water pollution?",
  "What causes groundwater contamination?",
  "What is TDS?",
  "What is pH?",
  "How can I purify drinking water?",
  "How can I conserve water?",
  "What is the water quality in Mangaluru?",
  "What is the groundwater level in Mysuru?",
  "How can I test my drinking water?",
  "What is the difference between groundwater and surface water?",
  "What are the effects of polluted water?",
  "How does pollution affect agriculture?",
  "Explain water pollution in Kannada.",
  "What are its causes?",
  "How can I prevent it?",
  "What if water contains excessive nitrates?"
];
const ask=(...texts)=>classifyConversation({messages:texts.map(content=>({role:"user",content}))});
test("guide answers without district gates, local requests retain scope",()=>{
  const expected=["pollution","types","waterPollution","groundCauses","TDS","pH","treatment","conserve","WATER_QUALITY_DATA","GROUNDWATER_DATA","testing","compare","effects","agriculture","waterPollution","causes","prevent","highNitrate"];
  questions.forEach((q,i)=>{
    const intent=ask(...questions.slice(i>=15&&i<=16?14:i,i+1));
    assert.equal(intent.lookup||intent.topic,expected[i],q);
    if(i>=14&&i<=16)assert.match(explain(intent),/[ಅ-ಹ]/u);
    if(i===8)assert.equal(intent.area.block,"Mangaluru");
    if(i===9)assert.equal(intent.area.district,"Mysuru");
  });
  assert.equal(ask("How does groundwater contamination happen?").topic,"groundCauses");
  assert.equal(ask(questions[9],questions[15]).topic,"levelCauses");
  assert.equal(ask("ಮೈಸೂರಿನಲ್ಲಿ ಅಂತರ್ಜಲ ಮಟ್ಟ ಎಷ್ಟು?").area.district,"Mysuru");
  assert.equal(ask("What is pollution?", "What are its types?").topic,"types");
  assert.equal(ask("Show groundwater chemistry in Dakshin Kannada").lang,"en");
  assert.equal(ask("TDS ಎಂದರೇನು?").lang,"kn");
  assert.equal(ask("unrelated words").topic,"unknown");
});
test("sample export retains zero, missing status, conflict and source",()=>{
  const {rows}=parseCsvRecords(sampleCsv([{sample_id:"=x",source_url:"https://example.org",sample_collection_date:"2026-10-03",sample_tested_date:"2026-09-30",
    water_quality_parameters:[{parameter_name:"Iron",measured_value:0,unit:"mg/L"}],unavailable_parameters:[{name:"Arsenic",reason:"value"}]}]));
  assert.equal(rows[0].value,"0");
  assert.equal(rows[0].sample_id,"'=x");
  assert.equal(rows[1].value,"");
  assert.equal(rows[1].status,"missing value");
  assert.equal(rows[1].date_conflict,"yes");
  assert.equal(rows[1].source,"https://example.org");
});

test("asking how records are produced never requires a selected district",()=>{
  for(const [content,topic] of [
    ["What is a water quality report?","testMeaning"],
    ["How is groundwater level measured?","levelMeasurement"],
    ["What is groundwater recharge?","recharge"],
    ["What is a pollution alert?","alertMeaning"],
    ["What is a water sample?","sampleMeaning"],
    ["ನೀರಿನ ಮಾದರಿ ಎಂದರೇನು?","sampleMeaning"],
    ["ಅಂತರ್ಜಲ ಮಟ್ಟ ಹೇಗೆ ಅಳೆಯುತ್ತಾರೆ?","levelMeasurement"],
  ]) for(const district of [undefined,"Mysuru"]){
    const intent=classifyConversation({district,messages:[{role:"user",content}]});
    assert.equal(intent.topic,topic,content);
    assert.equal(intent.lookup,undefined);
    assert.notEqual(explain(intent),explain({topic:"unknown",lang:intent.lang}));
  }
  assert.equal(ask("What is the latest groundwater level?").lookup,"GROUNDWATER_DATA");
  assert.equal(ask("Show water samples in Mysuru").lookup,"WATER_QUALITY_DATA");
});
