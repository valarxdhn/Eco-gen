import assert from "node:assert/strict";

const root = process.argv[2] || "http://localhost:3001";
async function read(path, expected = 200) {
  const response = await fetch(new URL(path, root), { signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, expected, path);
  return response.json();
}

const results = await Promise.all([
  read("/api/health"), read("/api/gov-data"), read("/api/wqmis/records?limit=1"),
  read("/api/lab-records"), read("/api/groundwater"), read("/api/readings?source=all&limit=1"),
]);
const [health, government, wqmis, labs, groundwater, combined] = results;
assert.equal(health.appDataMode, "live");
assert.equal(health.services.supabase, "CONNECTED");
assert.equal(health.services.schema, "CONNECTED");
assert.ok(government.total > 0, "Expected persisted official measurements");
assert.ok(combined.total >= government.total);
assert.ok(wqmis.records.length <= 1);
assert.ok(Array.isArray(labs.statistics));
assert.ok(Array.isArray(groundwater.stations));
for (const row of government.records) {
  assert.equal(row.data_source, "OFFICIAL_GOV_DATA");
  assert.ok(!("raw_payload" in row || "imported_by" in row));
}
await Promise.all(["alerts", "devices", "reports", "settings", "osm/infrastructure", "correlations"].map(route => read("/api/" + route)));
await Promise.all(["audit-logs", "wqmis/history", "reports?scope=staff", "lab-records?scope=staff", "devices?scope=staff"].map(route => read("/api/" + route, 401)));
await read("/api/readings?from=no-date", 400);
await read("/api/wqmis/records?from=2026-02-31", 400);
console.log(JSON.stringify({ government: government.total, wqmis: wqmis.total, laboratorySummaries: labs.statistics.length, groundwaterStations: groundwater.stations.length, services: health.services }, null, 2));
