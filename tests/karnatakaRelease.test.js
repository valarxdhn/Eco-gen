import assert from "node:assert/strict";
import { test } from "node:test";
import snapshot from "../data/official/wqmis-karnataka-2026-12-08.json" with { type: "json" };
import wq4Snapshot from "../data/official/wqmis-karnataka-2026-27-wq4.json" with { type: "json" };
import { buildReadingsCsv } from "../src/lib/csv.js";
import { listGovRecords } from "../src/lib/dataService.js";
import { canonicalDistrict, dayAfter, inKarnataka, publicDateRange, publicDistrict, scopeKarnatakaQuery } from "../src/lib/karnatakaScope.js";
import { fetchWaterQualitySamples, isWqmisMeasurement, upsertRelationalWqmisBatch } from "../src/lib/supabaseDataLayer.js";
import { districtCoverage, districtReports, laboratoryDirectory, laboratoryTesting, loadDistrictReports, loadWq4Parameters } from "../src/lib/wqmisPublished.js";
import { upsertWqmisRecords } from "../src/lib/wqmisService.js";

const places = [
  { id: "outside", state: "Delhi", district: "Kolar", station_name: "Bawana DPCC" },
  { id: "missing", state: "", district: "Kolar", station_name: "Missing state" },
  { id: "unknown", state: "Karnataka", district: "", station_name: "Missing district" },
  { id: "inside1", state: "KARNATAKA", district: "Kolar", station_name: "Kolar monitoring site" },
  { id: "inside2", state: "Karnataka", district: "Kolar", station_name: "Kolar second site" },
  { id: "other", state: "Karnataka", district: "Mysore", station_name: "Mysuru monitoring site" },
];

test("Bengaluru South and Ramanagara select the same district without rewriting source names", () => {
  const params = new URLSearchParams("district=Bengaluru%20South&district=Ramanagara");
  assert.equal(publicDistrict(params), "Ramanagara");
  assert.equal(canonicalDistrict("Bangalore South"), "Ramanagara");
  assert.equal(inKarnataka({ state: "Karnataka", district: "Bengaluru South" }, "Ramanagara"), true);
  assert.equal(inKarnataka({ state: "Delhi", district: "Bengaluru South" }, "Ramanagara"), false);
  const query = {
    ilike(column, value) { assert.equal(column, "state"); assert.equal(value, "Karnataka"); return this; },
    or(filter) {
      assert.equal(filter, "district.ilike.Ramanagara,district.ilike.Ramanagar,district.ilike.Bengaluru South,district.ilike.Bangalore South");
      return this;
    },
  };
  assert.equal(scopeKarnatakaQuery(query, { district: publicDistrict(params) }), query);
});

test("WQ4 district reports reject inconsistent totals and geography", () => {
  assert.equal(loadWq4Parameters(wq4Snapshot)?.parameters.length, 16);
  const altered = structuredClone(wq4Snapshot);
  altered.parameters[0].records[0].metrics.sources++;
  assert.equal(loadWq4Parameters(altered), null);
  const wrongDistrict = structuredClone(wq4Snapshot);
  wrongDistrict.parameters[0].records[0].district = "Delhi";
  assert.equal(loadWq4Parameters(wrongDistrict), null);
});

test("WQMIS relational persistence rejects a reused village ID across districts before a relational write", async () => {
  const admin = { from: () => assert.fail("Invalid geographic batches must not reach the relational tables") };
  const first = {
    source: "JJM_WQMIS", source_record_id: "source-a", report_type: "WQ2",
    testing_date: "2026-05-20", sample_id: "sample-a", tds: 0,
    state: "Karnataka", district: "Kolar", village_code: "fixture-42",
  };
  const second = { ...first, source_record_id: "source-b", sample_id: "sample-b", district: "Mandya" };
  await assert.rejects(upsertRelationalWqmisBatch(admin, [first, second]), /conflicting states or districts/);
});

test("water filters reject invalid calendar dates and include the final whole UTC day", async t => {
  for (const date of ["2026", "2026-02-31", "2025-02-29", "2026-01-01T24:00:00Z", "9 Dec 2026", "2026-02-31T15:00:00+05:30"]) {
    assert.throws(() => publicDateRange(date), { code: "ECOGENE_PUBLIC_FILTER" });
  }
  assert.doesNotThrow(() => publicDateRange("2024-02-29", "2024-02-29"));
  assert.doesNotThrow(() => publicDateRange("2026-04-30T23:59:59.999Z", "2026-04-30"));
  assert.throws(() => publicDateRange("2026-05-01", "2026-04-30"), { code: "ECOGENE_PUBLIC_FILTER" });
  assert.equal(dayAfter("2026-04-30"), "2026-05-01T00:00:00.000Z");
  installReadFixture(t, url => {
    assert.equal(url.searchParams.get("sample_date"), "lt.2026-05-01T00:00:00.000Z");
    return [];
  });
  await listGovRecords({ to: "2026-04-30" });
});

function configureFixtureCredentials(t) {
  for (const [name, value] of Object.entries({
    NEXT_PUBLIC_APP_DATA_MODE: "live", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55492",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture", SUPABASE_SERVICE_ROLE_KEY: "sb_secret_fixture",
  })) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => previous === undefined ? delete process.env[name] : process.env[name] = previous);
  }
}

function installReadFixture(t, handler) {
  configureFixtureCredentials(t);
  t.mock.method(globalThis, "fetch", async (target, options) => {
    const url = new URL(target);
    const offset = Number(url.searchParams.get("offset")) || 0;
    const limit = Number(url.searchParams.get("limit")) || 100;
    assert.equal(new Headers(options.headers).get("prefer"), "count=exact");
    const eligible = handler(url, options);
    return new Response(JSON.stringify(eligible.slice(offset, offset + limit)), {
      headers: { "Content-Type": "application/json", "Content-Range": `${offset}-${Math.min(eligible.length, offset + limit) - 1}/${eligible.length}` },
    });
  });
}

test("unsupported state and ambiguous districts fail closed, including duplicate query parameters", () => {
  for (const query of ["state=Delhi", "state=Karnataka&state=Delhi", "district=Bawana", "district=Kolar&district=Mandya"]) {
    assert.throws(() => publicDistrict(new URLSearchParams(query)), { code: "ECOGENE_PUBLIC_FILTER" });
  }
  assert.equal(publicDistrict(new URLSearchParams("state=karnataka&district=Mysore")), "Mysuru");
  assert.deepEqual(places.filter(row => inKarnataka(row)).map(row => row.id), ["inside1", "inside2", "other"]);
});

test("WQMIS aggregate imports stay in report tables and verify their read-back on every run", async t => {
  configureFixtureCredentials(t);
  const record = { source: "JJM_WQMIS", report_type: "WQ6", source_record_id: "district-aggregate",
    state: "Karnataka", district: "Kolar", raw_data: { reportedAffectedVillages: 1 } };
  const sample = { ...record, report_type: "WQ2", sample_id: "confirmed", testing_date: "2026-05-11", tds: 0 };
  assert.equal(isWqmisMeasurement(sample), true);
  assert.equal(isWqmisMeasurement({ ...sample, testing_date: "2026-02-30" }), false);
  assert.equal(isWqmisMeasurement({ ...sample, report_type: "WQ6" }), false);
  const tables = new Map([["wqmis_raw_records", new Map()], ["wqmis_normalized_records", new Map()]]);
  let mismatch = false;
  t.mock.method(globalThis, "fetch", async (target, options) => {
    const url = new URL(target);
    const name = url.pathname.split("/").at(-1);
    assert.ok(tables.has(name), `Unexpected write to ${name}`);
    const table = tables.get(name);
    let data;
    if (options.method === "POST") {
      data = JSON.parse(options.body).filter(row => !table.has(row.source_record_id));
      for (const row of data) table.set(row.source_record_id, row);
    } else {
      assert.equal(url.searchParams.get("source"), "eq.JJM_WQMIS");
      assert.equal(url.searchParams.get("source_record_id"), "in.(district-aggregate)");
      data = [...table.values()].map(row => mismatch && name === "wqmis_normalized_records" ? { ...row, district: "Bawana" } : row);
    }
    return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });
  });
  assert.deepEqual(await upsertWqmisRecords([record, record]), {
    importedCount: 1, duplicateCount: 1, failedCount: 0, relational: { locations: 0, samples: 0, parameters: 0 },
  });
  const replay = await upsertWqmisRecords([record]);
  assert.equal(replay.importedCount, 0);
  assert.equal(replay.duplicateCount, 1);
  mismatch = true;
  await assert.rejects(upsertWqmisRecords([record]), /does not match the source/);
});

test("legacy government pages, totals and CSV use the approved Karnataka query before slicing", async t => {
  installReadFixture(t, url => {
    assert.equal(url.pathname, "/rest/v1/published_gov_water_records");
    assert.equal(url.searchParams.get("state"), "ilike.Karnataka");
    assert.ok(url.searchParams.getAll("or").includes("(district.ilike.Kolar)"));
    assert.ok(url.searchParams.getAll("or").some(value => value.includes("turbidity_ntu.not.is.null")));
    return places.filter(row => row.state.toLowerCase() === "karnataka" && row.district === "Kolar")
      .map(row => ({ ...row, source_agency: "Fixture agency", sample_date: "2026-05-01T00:00:00Z", tds_ppm: 100 }));
  });
  const first = await listGovRecords({ district: "Kolar", limit: 1 });
  const second = await listGovRecords({ district: "Kolar", page: 2, limit: 1 });
  assert.equal(first.total, 2);
  assert.equal(second.total, 2);
  assert.deepEqual([...first.records, ...second.records].map(row => row.id), ["inside1", "inside2"]);
  const csv = buildReadingsCsv([...first.records, ...second.records]);
  assert.match(csv, /Kolar monitoring site/);
  assert.doesNotMatch(csv, /Delhi|Bawana|Mysuru|Missing/i);
});

test("sample pages use an inner location join with Karnataka filters before count and range", async t => {
  installReadFixture(t, url => {
    assert.equal(url.pathname, "/rest/v1/water_quality_samples");
    assert.match(url.searchParams.get("select"), /locations!inner\(/);
    assert.match(url.searchParams.get("select"), /water_quality_parameters!inner\(/);
    assert.equal(url.searchParams.get("locations.state"), "ilike.Karnataka");
    assert.equal(url.searchParams.get("locations.or"), "(district.ilike.Kolar)");
    assert.equal(url.searchParams.get("water_quality_parameters.measured_value"), "not.is.null");
    return places.filter(row => row.state.toLowerCase() === "karnataka" && row.district === "Kolar")
      .map(row => ({ id: row.id, locations: row, source_record_id: `l2:${row.id}` }));
  });
  const result = await fetchWaterQualitySamples({ publicOnly: true, district: "Kolar", page: 2, limit: 1 });
  assert.equal(result.total, 2);
  assert.equal(result.samples[0].id, "inside2");
  assert.match(result.samples[0].source_url, /Labtesting_source_deleivery$/);
  assert.equal("source_record_id" in result.samples[0], false);
});

test("WQMIS published totals reconcile across 31 districts and missing values invalidate an aggregate", () => {
  assert.equal(districtCoverage.length, 31);
  assert.deepEqual([districtReports.WQ1.totals.achieved, districtReports.WQ2.totals.storage_tested,
    districtReports.WQ5.totals.samples_tested], [116620, 3722, 2526635]);
  assert.equal(laboratoryDirectory.totals.laboratories, 102);
  assert.equal(laboratoryTesting.totals.samples_tested, 216150);
  const altered = structuredClone(snapshot);
  altered.reports.WQ2.records[0].metrics.storage_tested = null;
  assert.equal(loadDistrictReports(altered), null);
  altered.reports.WQ2.records[0] = { ...snapshot.reports.WQ2.records[0], district: "Bawana" };
  assert.equal(loadDistrictReports(altered), null);
});
