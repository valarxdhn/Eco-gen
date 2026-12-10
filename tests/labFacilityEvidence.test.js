import test from "node:test";
import assert from "node:assert/strict";
import facilities from "../data/official/wqmis-karnataka-lab-facilities.json" with { type: "json" };
import { laboratoryDirectory } from "../src/lib/wqmisPublished.js";
import { districtIn, evidence } from "../src/lib/ecogene-ai/evidence.js";

test("lab questions return the WQMIS facilities and addresses for each of the 31 districts", async () => {
  assert.equal(laboratoryDirectory.records.length, 31);
  for (const row of laboratoryDirectory.records) {
    const question = "Where can I get my water tested in " + row.district + "?";
    const [district] = districtIn(question);
    assert.ok(district);
    const result = await evidence(question, district, assert.fail);
    const labs = result.records.filter(item => item.address);
    const directory = facilities[row.district_id];
    assert.equal(labs.length, row.metrics.laboratories);
    assert.ok(labs.every(lab => lab.facilityType));
    if (district === "Udupi") assert.equal(labs[0].facilityType, "DISTRICT LEVEL");
    assert.ok(labs.every(lab => lab.district === district && lab.reference === directory.reference));
    assert.deepEqual(labs.map(lab => [lab.location, lab.address]), directory.facilities.map(lab => [lab.name, lab.address]));
  }
});
