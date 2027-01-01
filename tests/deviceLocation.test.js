import test from "node:test";
import assert from "node:assert/strict";
import { requestDeviceLocation } from "../src/lib/deviceLocation.js";

function search(t) {
  t.mock.timers.enable({apis:["setTimeout"]});
  const controller = new AbortController();
  const results = [];
  let receive, error, cleared = 0;
  const geo = {
    watchPosition(ok, fail, options) {
      receive = ok;
      error = fail;
      assert.equal(options.maximumAge, 0);
      assert.equal(options.enableHighAccuracy, true);
      return 0;
    },
    clearWatch(id) { assert.equal(id, 0); cleared++; }
  };
  const record = value => results.push(value);
  requestDeviceLocation(geo, record, record, controller.signal);
  return {
    send(latitude, longitude, accuracy, timestamp = Date.now()) {
      receive({coords:{latitude, longitude, accuracy}, timestamp});
    },
    error, controller, results, cleared:()=>cleared
  };
}

test("a sharper Mangaluru fix replaces the initial Bengaluru estimate", t=>{
  const s=search(t);
  s.send(12.97,77.59,1000);
  assert.equal(s.results.length,0);
  s.send(12.87,74.84,15);
  assert.equal(s.results[0].coords.longitude,74.84);
  s.send(12.97,77.59,5);
  assert.equal(s.results.length,1);
  assert.equal(s.cleared(),1);
});

test("stale readings are ignored and a single fresh reading settles",t=>{
  const s=search(t);
  s.send(12.97,77.59,1,Date.now()-60000);
  s.send(12.87,74.84,500);
  t.mock.timers.tick(8000);
  assert.equal(s.results[0].coords.longitude,74.84);
  assert.equal(s.cleared(),1);
});

test("conflicting cities cannot silently select a station area",t=>{
  const s=search(t);
  s.send(12.97,77.59,60);
  s.send(12.87,74.84,50);
  t.mock.timers.tick(8000);
  assert.deepEqual(s.results,["uncertain"]);
});

for(const action of ["denied","cancel","timeout","uncertain"]) {
  test("stop location watch on "+action,t=>{
    const s=search(t);
    if(action==="cancel") s.controller.abort();
    if(action==="denied") s.error({code:1});
    if(action==="uncertain") s.send(12.97,77.59,20000);
    t.mock.timers.tick(25000);
    assert.deepEqual(s.results,action==="cancel"?[]:[action]);
    assert.equal(s.cleared(),1);
  });
}

test("a 5 km Windows estimate must not select a city on its own", t=>{
  const s=search(t);
  s.send(12.97,77.59,5000);
  t.mock.timers.tick(8000);
  assert.deepEqual(s.results,["uncertain"]);
  assert.equal(s.cleared(),1);
});

test("a precise second reading can replace the 5 km estimate", t=>{
  const s=search(t);
  s.send(12.97,77.59,5000);
  t.mock.timers.tick(5000);
  s.send(12.87,74.84,20);
  assert.equal(s.results[0].coords.longitude,74.84);
  assert.equal(s.cleared(),1);
});
