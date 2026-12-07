import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchGroundwaterBatch, groundwaterDatasets, normalizeGroundwaterRecord, parseAcquisitionTime } from "../src/lib/nwdpGroundwater.js";

const base = {
  _id: 1, SlNo: "1", Station: "Test fixture", State: "Karnataka", District: "Test district", Agency: "CGWB",
  Latitude: "", Longitude: "", "Data Acquisition Time": "05-11-2012 06:00",
};
const levelField = "Groundwater Level Quarterly Manual (meter)";

test("NWDP dates are day-first, preserve source time and reject rollover", () => {
  assert.equal(parseAcquisitionTime("05-11-2012 06:00"), "2012-11-05T06:00:00");
  assert.equal(parseAcquisitionTime("29-02-2020 00:00"), "2020-02-29T00:00:00");
  for (const invalid of ["29-02-2019 00:00", "31-04-2020 00:00", "31-01-2020 24:00", "0000-00-00", "03-04-2020"]) {
    assert.equal(parseAcquisitionTime(invalid), null);
  }
});

test("level validation preserves source zero and missing geography, rejects non-measurements and ignores row numbering for identity", () => {
  const raw = { ...base, [levelField]: "0" };
  const record = normalizeGroundwaterRecord(raw, "level");
  assert.equal(record.level, 0);
  assert.equal(record.latitude, null);
  assert.equal(record.longitude, null);
  assert.equal(record.raw, raw);
  assert.equal(record.parameters, undefined);
  assert.equal(record.recordKey, normalizeGroundwaterRecord({ ...raw, SlNo: "82", _id: 82 }, "level").recordKey);
  assert.equal(normalizeGroundwaterRecord({ ...raw, [levelField]: "NIL" }, "level"), null);
  assert.equal(normalizeGroundwaterRecord({ ...raw, Agency: "" }, "level"), null);
});

test("chemistry maps verified units and keeps blank and qualified measurements out of numeric trends", () => {
  const raw = {
    ...base, "Potential of Hydrogen (pH)": "7", "Electric Conductivity (I 1/4 S/cm)": "360",
    "Nitrate N (mgN/L)": "0.4", "Arsenic (mg/L)": "<0.005", "Total Dissolved Solids (mg/L)": "",
  };
  const record = normalizeGroundwaterRecord(raw, "quality");
  assert.deepEqual(record.parameters, [
    { name: "pH", value: 7, unit: "pH" },
    { name: "Electrical conductivity", value: 360, unit: "µS/cm" },
    { name: "Nitrate as nitrogen", value: 0.4, unit: "mg N/L" },
  ]);
  assert.deepEqual(record.unmappedFields, ["Arsenic (mg/L)"]);
  assert.equal(record.raw["Arsenic (mg/L)"], "<0.005");
});

test("fetch uses a bounded, deterministic DataStore page and validates the source envelope", async () => {
  const row = { ...base, [levelField]: "2.23" };
  const result = {
    resource_id: groundwaterDatasets.level.id, total: 3, fields: Object.keys(row).map((id) => ({ id })), records: [row],
  };
  const batch = await fetchGroundwaterBatch("level", { offset: 2, limit: 2, fetchImpl: async (url, options) => {
    assert.equal(url.origin, "https://nwdp.nwic.gov.in");
    assert.equal(url.searchParams.get("offset"), "2");
    assert.equal(url.searchParams.get("sort"), "_id asc");
    assert.equal(options.redirect, "error");
    assert.ok(options.signal instanceof AbortSignal);
    return Response.json({ success: true, result });
  } });
  assert.equal(batch.fetched, 1);
  assert.equal(batch.records[0].level, 2.23);
  await assert.rejects(fetchGroundwaterBatch("level", { fetchImpl: async () => new Response(null, { status: 503 }) }), /503/);
  await assert.rejects(fetchGroundwaterBatch("level", {
    offset: 2, fetchImpl: async () => Response.json({ success: true, result: { ...result, resource_id: "other" } }),
  }), /unexpected resource/);
  await assert.rejects(fetchGroundwaterBatch("level", { limit: 201 }), /Invalid/);
});
