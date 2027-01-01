import test from "node:test";
import assert from "node:assert/strict";
import {issueReceipt, receiptId, publicProgress} from "../src/lib/reportReceipt.js";

test("private codes are bound to report, mode and server key", t => {
  const id="01234567-0123-4567-890a-0123456789ab";
  const old=process.env.REPORT_SIGNING_SECRET;
  t.after(()=>{if (old===undefined) delete process.env.REPORT_SIGNING_SECRET; else process.env.REPORT_SIGNING_SECRET=old;});
  process.env.REPORT_SIGNING_SECRET="a".repeat(32);
  const code=issueReceipt(id);
  assert.equal(receiptId(code),id);
  for(const wrong of [id, code.replace("0123","1123"),code+"x",null,"",issueReceipt("report-demo-1",true)]) assert.equal(receiptId(wrong),null);
  assert.equal(receiptId(code,true),null);
  process.env.REPORT_SIGNING_SECRET="b".repeat(32);
  assert.equal(receiptId(code),null);
});

test("tracking exposes only known states and dates",()=>{
  for (const status of ["submitted","under_review","verified","rejected","resolved"]) {
    assert.deepEqual(publicProgress({status,created_at:"2026-01-01",photo_url:"private",review_notes:"private",reporter:"private"}),
      {status,submitted:"2026-01-01",reviewed:null});
  }
  assert.equal(publicProgress({status:"internal"}),null);
  assert.equal(publicProgress(null),null);
});
