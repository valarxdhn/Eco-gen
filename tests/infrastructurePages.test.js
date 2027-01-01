import test from "node:test";
import assert from "node:assert/strict";
import { loadInfrastructure } from "../src/lib/infrastructurePages.js";

const url = "/api/osm/infrastructure?limit=500&district=Belagavi&type=water_well";
function fixture(total, change = () => {}) {
  return async path => {
    const q = new URL(path, "https://example.org").searchParams;
    assert.equal(q.get("district"), "Belagavi");
    assert.equal(q.get("type"), "water_well");
    const page = Number(q.get("page"));
    const limit = Number(q.get("limit"));
    const start = (page - 1) * limit;
    const infrastructure = Array.from({length: Math.min(limit, total - start)}, (_, i) =>
      ({osm_type:"node", osm_id:start + i + 1}));
    const data = {page, limit, total, infrastructure};
    change(data);
    return {ok:true, json:async () => data};
  };
}

for (const total of [0, 1, 500, 525, 1000, 2506]) {
  test("map loads every page once for " + total + " features", async () => {
    const calls = [];
    const result = await loadInfrastructure(url, new AbortController().signal,
      fixture(total, data => calls.push(data.page)));
    assert.equal(calls.length, Math.max(1, Math.ceil(total/500)));
    assert.equal(result.infrastructure.length, total);
    assert.ok(result.infrastructure.every((row, i) => row.osm_id === i + 1));
  });
}

test("reject interrupted, overlapping and inconsistent results", async () => {
  const controller = new AbortController();
  for (const change of [d => d.infrastructure.pop(), d => d.total++, d => d.infrastructure[0].osm_id = 1]) {
    await assert.rejects(loadInfrastructure(url, controller.signal, fixture(525, d => d.page === 2 && change(d))));
  }
  await assert.rejects(loadInfrastructure(url, controller.signal, async () => ({ok:false})));
  await assert.rejects(loadInfrastructure(url, controller.signal, fixture(525, () => controller.abort())), {name:"AbortError"});
});
