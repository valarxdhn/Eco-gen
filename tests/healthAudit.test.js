import { it } from "node:test";
import assert from "node:assert/strict";
import { matchesProjectHost } from "../src/lib/supabase.js";

it("reports only the intended HTTPS project origin as a match", () => {
  const expected = "https://ytbzwvtcptjdswrgumyz.supabase.co";
  assert.equal(matchesProjectHost(expected), true);
  for (const value of [undefined, "", expected + ".example.org", expected.replace("https", "http")]) {
    assert.equal(matchesProjectHost(value), false);
  }
});

import { writeAudit } from "../src/lib/auditWrite.js";
import { sampleEvidence } from "../src/lib/sampleEvidence.js";

it("does not report audit success when a database insert returns an error", async () => {
  const client = result => ({ from: () => ({ insert: async () => result }) });
  await assert.rejects(writeAudit(client({error:{message:"private"}}), {}), /^Error: Audit write failed$/);
  const entry = { action: "test" };
  assert.equal(await writeAudit(client({error:null}), entry), entry);
});

it("keeps an adverse finding alongside conflicts in both languages", () => {
  const ok = {parameter_name:"TDS",unit:"mg/L",measured_value:1,result_status:"within_acceptable"};
  const flagged = {...ok,measured_value:2100,result_status:"exceeds_limit"};
  const evaluate = (values,lang) => sampleEvidence({water_quality_parameters:values},lang);
  for (const values of [[ok,flagged],[flagged,ok]]) {
    assert.match(evaluate(values,"en"),/Concern found.*TDS.*Conflicting.*Not enough/);
    assert.match(evaluate(values,"kn"),/ಗಮನಿಸಬೇಕಾದ.*TDS.*ವ್ಯತ್ಯಾಸ/);
  }
  assert.match(evaluate([ok],"en"),/Not enough/);
  assert.match(evaluate([],"en"),/Not enough/);
});

import { probeRead } from "../src/lib/healthProbe.js";

it("health retries temporary failures only once and respects its deadline", async () => {
  const signal = new AbortController().signal;
  const ok = {status:200,data:[],error:null};
  for (const status of [0,502,503,504]) {
    let calls = 0;
    assert.equal(await probeRead(() => ++calls === 1 ? {status,error:{}} : ok, signal), ok);
    assert.equal(calls,2);
  }
  for (const status of [200,400,401,403,404,429,503]) {
    let calls = 0;
    await probeRead(() => { calls++; return status === 200 ? ok : {status,error:{}}; },signal);
    assert.equal(calls,status === 503 ? 2 : 1);
  }
  await assert.rejects(probeRead(()=>assert.fail(),AbortSignal.abort()),{name:"AbortError"});
});
