import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  demoLaboratoryRecords,
  demoGovernmentRecords,
  demoDevices,
  demoReadings,
  demoAlerts,
  demoCommunityReports,
  demoInfrastructure,
  demoWqmisRecords,
} from "../src/data/demo/index.js";
import { getAppDataMode } from "../src/lib/supabase.js";

describe("centralized demo data", () => {
  it("defaults to live mode when no mode is configured", () => {
    const previousMode = process.env.NEXT_PUBLIC_APP_DATA_MODE;
    const previousNodeEnv = process.env.NODE_ENV;
    delete process.env.NEXT_PUBLIC_APP_DATA_MODE;
    process.env.NODE_ENV = "development";
    assert.equal(getAppDataMode(), "live");
    if (previousMode === undefined) delete process.env.NEXT_PUBLIC_APP_DATA_MODE;
    else process.env.NEXT_PUBLIC_APP_DATA_MODE = previousMode;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  });

  it("forces live mode in production even when demo is configured", () => {
    const previousMode = process.env.NEXT_PUBLIC_APP_DATA_MODE;
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NEXT_PUBLIC_APP_DATA_MODE = "demo";
    process.env.NODE_ENV = "production";
    assert.equal(getAppDataMode(), "live");
    if (previousMode === undefined) delete process.env.NEXT_PUBLIC_APP_DATA_MODE;
    else process.env.NEXT_PUBLIC_APP_DATA_MODE = previousMode;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  });

  it("keeps demo mode available only as an explicit non-production setting", () => {
    const previousMode = process.env.NEXT_PUBLIC_APP_DATA_MODE;
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NEXT_PUBLIC_APP_DATA_MODE = "demo";
    process.env.NODE_ENV = "development";
    assert.equal(getAppDataMode(), "demo");
    if (previousMode === undefined) delete process.env.NEXT_PUBLIC_APP_DATA_MODE;
    else process.env.NEXT_PUBLIC_APP_DATA_MODE = previousMode;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  });

  it("marks every demo collection as simulated", () => {
    const collections = [
      demoLaboratoryRecords,
      demoGovernmentRecords,
      demoDevices,
      demoReadings,
      demoAlerts,
      demoCommunityReports,
      demoInfrastructure,
      demoWqmisRecords,
    ];

    for (const collection of collections) {
      assert.ok(collection.length > 0);
      for (const record of collection) {
        assert.equal(record.is_demo, true);
        assert.equal(record.source_type, "demo");
        assert.equal(record.verification_status, "simulated");
      }
    }
  });

  it("keeps demo laboratory and government measurements internally consistent", () => {
    const labTds = demoLaboratoryRecords.find((record) => record.parameter === "TDS");
    const govBolar = demoGovernmentRecords.find((record) => record.village === "Bolar");
    assert.equal(labTds.result_value, "1184");
    assert.equal(govBolar.tds_ppm, 1184);
  });
});
