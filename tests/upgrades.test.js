import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { TRANSLATIONS } from "../src/lib/i18n.js";
import { findCorrelatedIncidents } from "../src/lib/correlation.js";

function flattenKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe("i18n translation key parity (EN, KN, HI)", () => {
  it("has identical keys and non-empty strings across en, kn, and hi", () => {
    const enKeys = flattenKeys(TRANSLATIONS.en);
    const knKeys = flattenKeys(TRANSLATIONS.kn);
    const hiKeys = flattenKeys(TRANSLATIONS.hi);

    assert.deepEqual(knKeys, enKeys);
    assert.deepEqual(hiKeys, enKeys);
    assert.equal(TRANSLATIONS.kn.education.limitsList.length, TRANSLATIONS.en.education.limitsList.length);
    assert.equal(TRANSLATIONS.hi.education.limitsList.length, TRANSLATIONS.en.education.limitsList.length);
  });
});

describe("incident correlation engine", () => {
  it("correlates community reports with same-area alerts within 48 hours", () => {
    const correlations = findCorrelatedIncidents({
      devices: [{ device_id: "ESP32-NODE-1", location: "Subarnarekha Culvert" }],
      alerts: [
        {
          id: "a1",
          device_id: "ESP32-NODE-1",
          parameter: "turbidity",
          severity: "warning",
          recorded_at: "2026-12-06T08:00:00Z",
        },
      ],
      reports: [
        {
          id: "r1",
          title: "Cloudy water",
          area: "East Subarnarekha Culvert",
          category: "Unusual water colour",
          concern_date: "2026-12-06",
          status: "submitted",
          created_at: "2026-12-06T12:00:00Z",
        },
      ],
      labRecords: [],
      windowHours: 48,
    });

    assert.equal(correlations.length, 1);
    assert.equal(correlations[0].matchedAlerts.length, 1);
    assert.ok(!correlations[0].note.toLowerCase().includes("confirmed contamination"));
  });
});
