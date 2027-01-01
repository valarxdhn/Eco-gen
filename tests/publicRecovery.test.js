import test from "node:test";
import assert from "node:assert/strict";
import {recentLevelPage,publicSeriesReader,groundwaterViewUrl,addSeriesCounts} from "../src/lib/groundwaterReads.js";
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

test("Statewide map loads only the active dataset and keeps scoped requests intact",()=>{
  assert.equal(groundwaterViewUrl("","levels"),"/api/groundwater?recent=1&dataset=level");
  assert.equal(groundwaterViewUrl("","quality"),"/api/groundwater?recent=1&dataset=quality");
  assert.equal(groundwaterViewUrl("","all"),"/api/groundwater?recent=1");
  assert.equal(groundwaterViewUrl("Bengaluru Rural","levels"),"/api/groundwater?district=Bengaluru%20Rural");
});

test("Unknown, inconsistent and zero counts stay distinct without removing plotted rows",()=>{
  const page={levels:[{id:1}],quality:[],recent:true};
  const merged=addSeriesCounts(page,{levelTotal:10,qualityTotal:0});
  assert.equal(merged.qualityTotal,0);
  assert.equal(merged.countsFailed,false);
  for(const totals of [undefined,{}, {levelTotal:0,qualityTotal:0}]){
    const result=addSeriesCounts(page,totals);
    assert.equal(result.countsFailed,true);
    assert.equal(result.levelTotal,undefined);
    assert.equal(result.levels,page.levels);
  }
});

test("A quick page never supplies an exact summary",async()=>{
  const page=publicSeriesReader({requireCount:false}),exact=publicSeriesReader();
  let calls=0;
  const query=async()=>({data:[{id:++calls}],count:null});
  await page([],"level",1000,query);
  await page([],"level",1000,query);
  assert.equal(calls,1);
  const result=await exact([],"level",1,async()=>({data:[],count:0}));
  assert.equal(result.count,0);
});

test("Indexed statewide page requires a full page strictly beyond the other archive",async()=>{
  const page={data:[{observed_at:"2024-03-01"},{observed_at:"2024-02-01"}]};
  const merged={data:[]};
  const head=date=>({data:[{observed_at:date}]});
  for(const [other,expected] of [[head("2020-01-01"),page],[{data:[]},page],
    [head("2024-02-01"),merged],[head("2024-04-01"),merged],[head(null),merged],[{error:true},merged]]){
    const query=async(ids,n)=>ids.length>1 ? merged : n===1 ? other : page;
    assert.equal(await recentLevelPage(["old","new"],2,query),expected);
    assert.equal(await recentLevelPage(["old","new"],3,query),other.data?.length===0?page:merged);
    assert.equal(await recentLevelPage(["old","new","third"],2,query),merged);
  }
});
