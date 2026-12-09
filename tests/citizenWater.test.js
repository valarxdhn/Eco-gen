import test from "node:test";
import assert from "node:assert/strict";
import {
  stationsFor,
  point,
  distanceKm,
  latestParameter,
} from "../src/lib/citizenWater.js";
import {
  CommunityReportCreateSchema,
  CommunityReportUpdateSchema,
} from "../src/lib/schemas.js";
test("nearby discovery merges station history, keeps zero, rejects missing coordinates and applies the radius", () => {
  assert.equal(point({ latitude: "", longitude: 0 }), null);
  assert.equal(point({ latitude: "abc", longitude: 0 }), null);
  assert.equal(distanceKm([13, 77], [13, 77]), 0);
  const station = {
    id: "a",
    station_name: "Test station",
    latitude: 13,
    longitude: 77,
  };
  const level = { station, measured_value: 0, observed_at: "2025-05-01" };
  const result = stationsFor(
    {
      levels: [
        level,
        { ...level, station: { ...station, id: "b", latitude: 17 } },
        { ...level, station: { ...station, id: "c", latitude: null } },
      ],
      quality: [{ station, sample_collection_date: "2024-01-01" }],
    },
    [13, 77],
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].levels[0].measured_value, 0);
  assert.equal(result[0].quality[0].day, "2024-01-01");
});
test("assistant chooses the latest tested sample for the requested parameter", () => {
  const reading = { parameter_name: "Fluoride", measured_value: 0 };
  const rows = ["2024-01-01", "2025-01-01"].map((day) => ({
    sample_tested_date: day,
    water_quality_parameters: [reading],
  }));
  assert.equal(
    latestParameter(rows, /fluoride/i).sample.sample_tested_date,
    "2025-01-01",
  );
  assert.equal(latestParameter(rows, /nitrate/i), undefined);
});
test("moderation supports five statuses and rejects invented submission dates", () => {
  for (const status of [
    "submitted",
    "under_review",
    "verified",
    "resolved",
    "rejected",
  ])
    assert.ok(
      CommunityReportUpdateSchema.safeParse({ id: "fixture", status }).success,
    );
  assert.equal(
    CommunityReportCreateSchema.safeParse({
      title: "Sample issue",
      description: "Fixture for validation",
      area: "Fixture village",
      concern_date: "2026-02-30",
      category: "Unusual smell",
    }).success,
    false,
  );
});
