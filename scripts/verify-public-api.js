import assert from "node:assert/strict";

const root = process.argv[2] || "http://localhost:3001";
let checks = 0;

async function read(path, expected = 200, options) {
  const response = await fetch(new URL(path, root), { ...options, signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, expected, path);
  checks++;
  return response.headers.get("content-type")?.includes("application/json") ? response.json() : response.text();
}

const [health, government, wqmis, labs, groundwater, combined, samples] = await Promise.all([
  read("/api/health"),
  read("/api/gov-data?limit=1"),
  read("/api/wqmis/records?limit=1"),
  read("/api/government-laboratories"),
  read("/api/groundwater"),
  read("/api/readings?source=all&limit=1"),
  read("/api/water-quality/samples?limit=1"),
]);
assert.equal(health.appDataMode, "live");
assert.equal(health.supabaseStatus, "connected");
assert.equal(typeof government.total, "number");
assert.equal(combined.total, government.total);
assert.ok(wqmis.records.length <= 1 && samples.samples.length <= 1);
assert.ok(Array.isArray(labs.records));
assert.ok(Array.isArray(groundwater.levels) || Array.isArray(groundwater.quality));
const geography = [
  ...government.records, ...wqmis.records, ...combined.readings,
  ...samples.samples.map(row => row.locations), ...(groundwater.levels || []).map(row => row.station),
  ...(groundwater.quality || []).map(row => row.station),
];
for (const row of geography) {
  assert.equal(row.state.toLowerCase(), "karnataka");
  assert.ok(row.district);
  assert.ok(!("raw_payload" in row || "imported_by" in row || "api_key_hash" in row));
}
for (const row of government.records) assert.equal(row.data_source, "OFFICIAL_GOV_DATA");
for (const row of labs.records) assert.equal(row.state_ut.toLowerCase(), "karnataka");

const [publicLabs, publicDevices] = await Promise.all([read("/api/lab-records"), read("/api/devices")]);
assert.deepEqual(publicLabs, { records: [], access: "staff_only" });
assert.deepEqual(publicDevices, { devices: [], access: "staff_only" });
await Promise.all(["alerts", "reports", "settings", "osm/infrastructure", "auth/session"].map(route => read("/api/" + route)));
await Promise.all(["audit-logs", "wqmis/history", "reports?scope=staff", "lab-records?scope=staff", "devices?scope=staff", "correlations", "readings?scope=staff"]
  .map(route => read("/api/" + route, 401)));
await Promise.all([
  "/api/readings?from=no-date", "/api/wqmis/records?from=2026-02-31",
  "/api/gov-data?district=Kolar&district=Mandya", "/api/groundwater?state=Delhi",
  "/api/water-quality/samples?page=0",
].map(path => read(path, 400)));
await read("/api/wqmis/sync", 401, { method: "POST" });
await read("/api/reports", 403, { method: "POST", headers: { Origin: "https://untrusted.example" } });
const csv = await read("/api/readings?source=gov&format=csv&district=Kolar&limit=1");
assert.match(csv, /source_or_device_id/);
assert.doesNotMatch(csv, /Bawana|Delhi/i);

console.log(JSON.stringify({ checks, government: government.total, wqmis: wqmis.total,
  districtLabStatistics: labs.records.length, groundwaterLevels: groundwater.levelTotal,
  groundwaterChemistry: groundwater.qualityTotal, sampleResults: samples.total }, null, 2));
