// Explicitly opt in for the isolated local preview with the December 2026 public archive.
import test from "node:test";
import assert from "node:assert/strict";
import {districtRows} from "../src/lib/districtEvidence.js";
import {matchesFilters} from "../src/lib/sampleExport.js";

test("Public preview serves only matching observations and keeps geographic aliases scoped",
  {skip:process.env.ECOGENE_VERIFY_PUBLIC_REPLAY!=="1"},async()=>{
    const get=async path=>{
      const res=await fetch("http://127.0.0.1:3189/api/"+path,{redirect:"error",signal:AbortSignal.timeout(15000)});
      assert.equal(res.status,200);
      return res.json();
    };
    for(const row of districtRows){
      const query=new URLSearchParams({district:row.name,source:"laboratory",from:"2026-04-01",to:"2027-03-31",limit:"5"});
      const data=await get("water-quality/samples?"+query);
      assert.equal(data.captured,"2026-12-31");
      assert.equal(data.total,row.samples?.samples??0);
      assert.ok(data.samples.every(s=>matchesFilters(s,query)));
    }
    const beer=await get("water-quality/samples?district=Yadgir&block=WADAGERA&village=BEERANAL&limit=100");
    assert.equal(beer.total,19);
    assert.ok(beer.samples.every(s=>s.unavailable_parameters.length>0));
    const quality=await get("groundwater?dataset=quality");
    assert.equal(quality.qualityTotal,120);
    const a=await get("groundwater?dataset=quality&district=Dakshin%20Kannada");
    const b=await get("groundwater?dataset=quality&district=Dakshina%20Kannada");
    assert.equal(a.qualityTotal,23);
    assert.deepEqual(a.quality,b.quality);
    assert.equal((await get("groundwater?dataset=level")).levelTotal,120);
  });
