import test from "node:test";
import assert from "node:assert/strict";
import { evidence, districtIn } from "../src/lib/ecogene-ai/evidence.js";
import { listModels } from "../src/lib/ecogene-ai/modelRegistry.js";

test("district names and aliases resolve as complete words", () => {
  assert.deepEqual(districtIn("Look in Mysore, then Bengaluru Rural"), [
    "Mysuru",
    "Bengaluru Rural",
  ]);
  assert.deepEqual(districtIn("Udupian"), []);
});
test("catalog excludes providers disabled by Mithya", () => {
  assert.deepEqual(
    new Set(listModels().map((m) => m.providerId)),
    new Set(["gemini", "groq", "cloudflare", "openrouter"]),
  );
});
test("groundwater retrieval scopes the request and rejects an out-of-state row", async () => {
  const calls = [];
  const query = new Proxy(
    {},
    {
      get(_, method) {
        return (...args) => {
          calls.push([method, ...args]);
          if (method === "abortSignal")
            return {
              data: ["Karnataka", "Kerala"].map((state) => ({
                state,
                district: "Kodagu",
                village: "Test station",
                observed_at: "2020-01-01",
                unit: "m",
                measured_value: 0,
              })),
            };
          return query;
        };
      },
    },
  );
  const data = await evidence(
    "groundwater",
    "Kodagu",
    () => query,
    AbortSignal.timeout(1000),
  );
  assert.equal(data.records.length, 1);
  assert.equal(data.records[0].value, 0);
  assert.ok(
    calls.some(
      ([m, k, v]) => m === "ilike" && k === "state" && v === "Karnataka",
    ),
  );
  assert.ok(
    calls.some(([m, v]) => m === "or" && v === "district.ilike.Kodagu"),
  );
  assert.ok(calls.some(([m, n]) => m === "limit" && n === 3));
});
test("unavailable feeds, failed queries and general questions have distinct outcomes", async () => {
  function offline() {
    throw Error("offline");
  }
  assert.match(
    (await evidence("Latest rainfall", "Udupi", offline)).notes.join(),
    /No verified rainfall/,
  );
  assert.match(
    (await evidence("Groundwater", "Udupi", offline)).notes.join(),
    /could not be read/,
  );
  assert.match(
    (await evidence("What does TDS mean?", "Udupi", offline)).notes.join(),
    /General explanation/,
  );
});
