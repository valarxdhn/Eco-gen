import test from "node:test";
import assert from "node:assert/strict";
import { extraction, privateLabRow, publishedLab, validVillage } from "../src/lib/citizenLab.js";
import { filterSnapshot } from "../src/lib/sampleSnapshot.js";

const place = { district: "Bagalkote", block: "Ilkal", village: "Balakundi" };

test("rejects crossed district and village names", () => {
  assert.equal(validVillage(place), true);
  assert.equal(validVillage({ ...place, district: "Udupi" }), false);
  assert.equal(validVillage({ ...place, block: "toString" }), false);
});

test("exact matches precede pagination and never use nearby records", () => {
  const samples = [{ ...place, block: "Badami" }, { ...place, state: "Kerala" },
    { ...place, village: "" }, place].map((p, id) => ({
    source: "JJM_WQMIS", id, locations: { state: "Karnataka", ...p },
  }));
  const result = filterSnapshot({ samples }, { ...place, page: 1, limit: 1 });
  assert.equal(result.total, 1);
  assert.equal(result.samples[0].id, 3);
});

test("review projection strips documents and IDs, preserves zero, and avoids mismatched units", () => {
  const details = extraction.parse({ lab: "QA", report_number: "QA1", tested: "2025-01-01",
    readings: [{ parameter: "TDS", value: 0, unit: "mg/L" }, { parameter: "Iron", value: 2, unit: "ug/L" }] });
  const row = privateLabRow(place, details, Buffer.from("test"), "image/png");
  const copy = privateLabRow(place, details, Buffer.from("copy"), "image/png");
  assert.equal(row.report_hash, copy.report_hash);
  assert.notEqual(row.document_hash, copy.document_hash);
  const result = publishedLab(row);
  assert.deepEqual(Object.keys(result), ["lab", "tested", "readings"]);
  assert.equal(result.readings[0].value, 0);
  assert.ok(result.readings[0].reference);
  assert.equal(result.readings[1].reference, null);
  assert.equal(extraction.safeParse({ ...details, readings: [] }).success, false);
});
