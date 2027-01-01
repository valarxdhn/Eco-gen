import test from "node:test";
import assert from "node:assert/strict";
import {publicSeriesReader} from "../src/lib/groundwaterReads.js";
import {reconcileQueue} from "../src/lib/submission.js";

test("Groundwater coalesces matching requests and only reuses the correct public series",async()=>{
  let calls=0,time=0;
  const read=publicSeriesReader({now:()=>time,ttl:30});
  const load=async()=>({data:[{id:++calls},{id:20}],count:1500});
  const area=["Mysuru",null,null];
  const [a,b]=await Promise.all([read(area,"level",1000,load),read(area,"level",1000,load)]);
  assert.equal(a,b);
  assert.equal(calls,1);
  const summary=await read(area,"level",1,load);
  assert.equal(summary.count,1500);
  assert.deepEqual(summary.data,[{id:1}]);
  await read(area,"quality",1000,load);
  await read(["Mysuru","Mysuru",null],"level",1000,load);
  await read(["Kolar",null,null],"level",1000,load);
  assert.equal(calls,4);
  time=31;
  await read(area,"level",1000,load);
  assert.equal(calls,5);
});

test("Transient failure retries once, denials do not retry and errors are never cached",async()=>{
  const read=publicSeriesReader();
  let calls=0;
  const query=fn=>read(["Kolar"],"level",1,fn);
  const down=()=>{calls++;return {status:503,error:{}}};
  assert.equal((await query(down)).status,503);
  assert.equal(calls,2);
  await query(()=>{calls++;return {error:{},status:403}});
  assert.equal(calls,3);
  const result=await query(()=>++calls===4?{status:0,error:{}}:{count:0,data:[]});
  assert.equal(calls,5);
  assert.equal(result.count,0);
});

test("Queue retains uncertain submissions, pauses conflicts and removes only confirmed deliveries",()=>{
  const rows=["confirmed","duplicate","offline","added"].map(submission_id=>({submission_id}));
  const next=reconcileQueue(rows,new Set(["confirmed"]),new Set(["duplicate"]));
  assert.deepEqual(next,[{submission_id:"duplicate",paused:true},rows[2],rows[3]]);
  assert.deepEqual(reconcileQueue(next,new Set(),new Set()),next);
});
