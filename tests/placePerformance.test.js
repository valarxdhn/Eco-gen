import test from "node:test";
import assert from "node:assert/strict";
import snapshot from "../public/data/karnataka-places.json" with {type:"json"};
import { canonicalDistrict } from "../src/lib/karnatakaScope.js";
import { loadPlaceDirectory, placeDirectory, findPlaces } from "../src/lib/citizenPlaces.js";

test("directory retries, shares simultaneous reads, preserves ranking and keeps sample additions local", async t=>{
  const districts=Object.keys(snapshot.districts).map(canonicalDistrict);
  const extra=[];
  let calls=0;
  t.mock.method(globalThis,"fetch",async()=>++calls===1 ? {ok:false} : {ok:true,json:async()=>snapshot});
  await assert.rejects(loadPlaceDirectory(districts,extra));
  const [home,quality]=await Promise.all([loadPlaceDirectory(districts,extra),loadPlaceDirectory(districts,extra)]);
  assert.equal(calls,2);
  assert.equal(home,quality);
  const reference=placeDirectory(snapshot.districts,districts,"",[]);
  assert.equal(home.list.length,reference.length);
  for(const term of ["M","Mysuru","ಮೈಸೂರು","102 Nekkilady","BENGALURU","a","dakshina"]) {
    const match=term.toLowerCase();
    const rank=p=>[p.village||p.block||p.district,p.native].map(x=>x.toLowerCase());
    const exact=[],prefix=[],other=[];
    for(const p of reference) {
      const names=rank(p);
      if(names.includes(match)) exact.push(p.id);
      else if(names.some(s=>s.startsWith(match))) prefix.push(p.id);
      else if(p.id.includes(match)||names[1].includes(match)) other.push(p.id);
    }
    assert.deepEqual(findPlaces(home.list,term,"").map(p=>p.id),exact.concat(prefix,other).slice(0,10));
  }
  const extended=home.withSamples("Mysuru",[{block:"Test block",village:"Test locality"}]);
  assert.equal(extended.length,quality.list.length+2);
  assert.equal(findPlaces(quality.list,"Test locality","").length,0);
});

test("home and groundwater share district URLs without broadening village searches",async()=>{
  const {groundwaterViewUrl}=await import("../src/lib/groundwaterReads.js");
  assert.equal(groundwaterViewUrl("Mysuru","levels","",""),groundwaterViewUrl("Mysuru","quality"));
  assert.equal(groundwaterViewUrl("Yadgir","levels","WADAGERA","BEERANAL"),
    "/api/groundwater?district=Yadgir&block=WADAGERA&village=BEERANAL");
});
