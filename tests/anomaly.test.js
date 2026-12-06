import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_THRESHOLDS,
  applyAlertCooldown,
  evaluateReadingAnomalies,
} from "../src/lib/anomaly.js";

describe("anomaly & sensor-fault detection", () => {
  it("returns no alerts for normal readings within thresholds", () => {
    const reading = {
      device_id: "ESP32-SIM-01",
      turbidity_ntu: 2.1,
      tds_ppm: 240,
      recorded_at: "2026-12-06T10:00:00Z",
      is_simulated: true,
    };
    const prev = [{ turbidity_ntu: 2.0, tds_ppm: 235 }];
    const alerts = evaluateReadingAnomalies(reading, prev, DEFAULT_THRESHOLDS);
    assert.equal(alerts.length, 0);
  });

  it("flags negative or disconnected sensor readings as sensor_fault", () => {
    const reading = {
      device_id: "ESP32-SIM-01",
      turbidity_ntu: -3.2,
      tds_ppm: 0,
      recorded_at: "2026-12-06T10:05:00Z",
      is_simulated: true,
    };
    const alerts = evaluateReadingAnomalies(reading, [], DEFAULT_THRESHOLDS);
    assert.ok(alerts.some((a) => a.alert_type === "sensor_fault" && a.parameter === "turbidity"));
    assert.ok(alerts.some((a) => a.alert_type === "sensor_fault" && a.parameter === "tds"));
  });

  it("detects threshold crossings and sudden spikes without claiming confirmed contamination", () => {
    const reading = {
      device_id: "ESP32-SIM-01",
      turbidity_ntu: 16.5,
      tds_ppm: 620,
      recorded_at: "2026-12-06T10:10:00Z",
      is_simulated: true,
    };
    const prev = [{ turbidity_ntu: 2.2, tds_ppm: 250 }];
    const alerts = evaluateReadingAnomalies(reading, prev, DEFAULT_THRESHOLDS);

    assert.ok(alerts.some((a) => a.alert_type === "threshold_crossing" && a.severity === "critical"));
    assert.ok(alerts.some((a) => a.alert_type === "sudden_spike" && a.parameter === "turbidity"));
    assert.ok(alerts.some((a) => a.alert_type === "sudden_spike" && a.parameter === "tds"));
    for (const a of alerts) {
      assert.ok(!a.explanation.toLowerCase().includes("confirmed contamination"));
    }
  });

  it("debounces repeated alerts within the cooldown window", () => {
    const baseTime = Date.parse("2026-12-06T10:00:00Z");
    const existing = [
      {
        device_id: "ESP32-SIM-01",
        alert_type: "threshold_crossing",
        parameter: "turbidity",
        recorded_at: new Date(baseTime).toISOString(),
      },
    ];
    const withinCooldown = [
      {
        device_id: "ESP32-SIM-01",
        alert_type: "threshold_crossing",
        parameter: "turbidity",
        recorded_at: new Date(baseTime + 60_000).toISOString(),
      },
    ];
    const afterCooldown = [
      {
        device_id: "ESP32-SIM-01",
        alert_type: "threshold_crossing",
        parameter: "turbidity",
        recorded_at: new Date(baseTime + 400_000).toISOString(),
      },
    ];

    assert.equal(applyAlertCooldown(withinCooldown, existing, 300).length, 0);
    assert.equal(applyAlertCooldown(afterCooldown, existing, 300).length, 1);
  });
});
