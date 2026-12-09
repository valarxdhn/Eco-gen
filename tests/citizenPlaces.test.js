import assert from "node:assert/strict";
import test from "node:test";
import snapshot from "../public/data/karnataka-places.json" with { type: "json" };
import { canonicalDistrict } from "../src/lib/karnatakaScope.js";
import { findPlaces, placeDirectory } from "../src/lib/citizenPlaces.js";

test("an empty water feed still provides district, taluk and village selection", () => {
  const districts = Object.keys(snapshot.districts).map(canonicalDistrict);
  assert.equal(new Set(districts).size, 31);
  assert.ok(districts.every(Boolean));
  const places = placeDirectory(snapshot.districts, districts, "", []);
  const district = "Dakshina Kannada";
  const taluks = places.filter(p => p.district === district && p.block && !p.village);
  assert.equal(taluks.length, 9);
  const village = findPlaces(places, "102 Nekkilady", "")[0];
  assert.deepEqual([village.district, village.block], [district, "Kadaba"]);
  assert.equal(findPlaces(places, village.native, district)[0].id, village.id);
  assert.equal(findPlaces(places, "102 Nekkilady", "Bidar").length, 0);
});

test("published sample names extend directory choices and reuse matching taluk spelling", () => {
  const district = "Dakshina Kannada";
  const places = placeDirectory({ [district]: { Kadaba: ["A"] } }, [district], district,
    [{ block: "KADABA", village: "a" }, { block: "KADABA", village: "B" }]);
  assert.deepEqual(places.filter(p => p.village).map(p => [p.block, p.village]), [["Kadaba","A"], ["Kadaba","B"]]);
});
