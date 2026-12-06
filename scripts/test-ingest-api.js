/**
 * EcoGene Watch — Lightweight /api/ingest Integration Test Script
 * Strictly for automated API verification (requires a provisioned device_id + key).
 * Do not persist test payloads as real environmental monitoring data.
 */

const INGEST_URL = process.env.ECOGENE_INGEST_URL || "http://localhost:3000/api/ingest";
const DEVICE_ID = process.env.ECOGENE_TEST_DEVICE_ID;
const API_KEY = process.env.ECOGENE_TEST_DEVICE_KEY;

async function main() {
  if (!DEVICE_ID || !API_KEY) {
    console.error(
      "Set ECOGENE_TEST_DEVICE_ID and ECOGENE_TEST_DEVICE_KEY to run the /api/ingest integration check."
    );
    process.exit(1);
  }

  const res = await fetch(INGEST_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-device-key": API_KEY,
    },
    body: JSON.stringify({
      device_id: DEVICE_ID,
      turbidity_ntu: 2.3,
      tds_ppm: 245,
      recorded_at: new Date().toISOString(),
    }),
  });

  const json = await res.json();
  console.log(`[test-ingest-api] HTTP ${res.status}:`, JSON.stringify(json));
  if (!res.ok) process.exit(1);
}

main().catch((err) => {
  console.error("[test-ingest-api] Error:", err.message);
  process.exit(1);
});
