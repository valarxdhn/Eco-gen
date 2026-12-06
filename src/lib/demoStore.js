import fs from "node:fs";
import path from "node:path";
import { DEFAULT_THRESHOLDS } from "./anomaly.js";

const STORE_FILE = path.join(process.cwd(), ".data", "ecogene-local.json");

function defaultStore() {
  return {
    devices: [],
    readings: [],
    govRecords: [],
    wqmisRaw: [],
    wqmisNormalized: [],
    wqmisSyncHistory: [],
    wqmisFailed: [],
    osmInfrastructure: [],
    alerts: [],
    reports: [],
    labRecords: [],
    settings: {
      id: 1,
      ...DEFAULT_THRESHOLDS,
      updated_by: "system_init",
      updated_at: new Date().toISOString(),
    },
    auditLogs: [],
  };
}

function loadFromDisk() {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
      return { ...defaultStore(), ...parsed };
    }
  } catch {
    // Fall back to empty store on corrupt local file
  }
  return defaultStore();
}

export function getDemoStore() {
  const appDataMode =
    String(process.env.NEXT_PUBLIC_APP_DATA_MODE || "").toLowerCase() ||
    (process.env.NODE_ENV === "production" ? "live" : "demo");
  if (appDataMode === "live") {
    throw new Error(
      "Live mode requires configured Supabase/APIs. Demo data is isolated and cannot be used as a live fallback."
    );
  }
  const demoAllowed =
    process.env.NODE_ENV !== "production" &&
    (
      process.env.ECOGENE_ALLOW_DEMO_MODE === "true" ||
      process.env.npm_lifecycle_event === "test" ||
      Boolean(process.env.NODE_TEST_CONTEXT)
    );
  if (!demoAllowed) {
    throw new Error(
      "Local demo persistence is disabled. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY before using EcoGene Watch."
    );
  }
  if (!globalThis.__ecogeneCleanStore) {
    globalThis.__ecogeneCleanStore = loadFromDisk();
  }
  return globalThis.__ecogeneCleanStore;
}

export function saveDemoStore() {
  try {
    const store = getDemoStore();
    fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), "utf8");
  } catch {
    // Ignore disk write errors in read-only serverless environments
  }
}
