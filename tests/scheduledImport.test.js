import test from "node:test";
import assert from "node:assert/strict";
import { openStore, importResource } from "../scripts/import-local-karnataka.mjs";

test("local import replays, incorporates corrections and rolls back invalid replacements",()=>{
  const db=openStore(":memory:");
  const header="State,District,Station,Agency,Data Acquisition Time,Groundwater Level Quarterly Manual (meter)";
  const row="Karnataka,Kolar,Fixture,CGWB,01-05-2025 00:00,0";
  const batch=values=>({csv:[header,...values].join("\n"),total:values.length});
  const read=()=>db.prepare("select record from observations").all().map(r=>JSON.parse(r.record).measured_value);
  try {
    assert.equal(importResource(db,"level",batch([row,row])).duplicates,1);
    assert.deepEqual(read(),[0]);
    assert.equal(importResource(db,"level",batch([row,row])).unchanged,true);
    assert.throws(()=>importResource(db,"level",batch([row,row.replace("Karnataka","Delhi")])),/geography/);
    assert.throws(()=>importResource(db,"level",{...batch([row]),total:2}),/Incomplete/);
    assert.deepEqual(read(),[0]);
    importResource(db,"level",batch([row.replace(/,0$/,",2")]));
    assert.deepEqual(read(),[2]);
  } finally {db.close();}
});
