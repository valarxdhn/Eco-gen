import { fetchGroundwaterBatch } from "../src/lib/nwdpGroundwater.js";
import { requireAdminSupabaseClient } from "../src/lib/supabase.js";

const [kind, offsetArg = "0", limitArg = "120", mode] = process.argv.slice(2);
if (process.argv.length > 6 || (mode !== undefined && mode !== "--write")) {
  console.error("Usage: node --env-file=.env.local scripts/import-nwdp-groundwater.mjs level|quality [offset] [limit] [--write]");
  process.exit(1);
}

try {
  const started = performance.now();
  const batch = await fetchGroundwaterBatch(kind, { offset: Number(offsetArg), limit: Number(limitArg) });
  const retrievedMs = Math.round(performance.now() - started);
  const dates = batch.records.map((record) => record.observedAt).sort();
  const summary = {
    dataset: batch.dataset.id, kind, offset: batch.offset, sourceTotal: batch.total,
    fetched: batch.fetched, accepted: batch.records.length, rejectedIds: batch.rejectedIds,
    unmappedMeasurements: batch.records.reduce((sum, record) => sum + (record.unmappedFields?.length || 0), 0),
    firstObservation: dates[0] ?? null, lastObservation: dates.at(-1) ?? null, retrievedMs,
  };
  if (mode === "--write") {
    if (!batch.fetched) throw new Error("NWDP returned an empty page. No import attempted.");
    const { data, error } = await requireAdminSupabaseClient().rpc("import_nwdp_groundwater", {
      p_kind: kind, p_dataset: batch.dataset.id, p_title: batch.dataset.title, p_offset: batch.offset,
      p_total: batch.total, p_rejected: batch.rejectedIds.length, p_records: batch.records,
    }).abortSignal(AbortSignal.timeout(20000));
    if (error) throw new Error(`Supabase batch failed (${error.code || "request failed"}): ${error.message}`);
    Object.assign(summary, data, { databaseMs: Math.round(performance.now() - started) - retrievedMs });
  }
  console.log(JSON.stringify(summary));
  if (batch.rejectedIds.length) process.exitCode = 2;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
