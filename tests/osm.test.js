import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildOverpassQuery,
  extractElementCoordinates,
  normalizeOverpassElements,
  validateBbox,
} from "../src/lib/overpassClient.js";
import { upsertOsmInfrastructure } from "../src/lib/osmService.js";

process.env.NEXT_PUBLIC_APP_DATA_MODE = "demo";

describe("OpenStreetMap Overpass client & geographic processing", () => {
  it("validates bounding boxes and rejects planet-scale queries", () => {
    assert.equal(validateBbox([12.8, 74.8, 13.1, 75.2]).ok, true);
    assert.equal(validateBbox([13.5, 74.8, 13.1, 75.2]).ok, false);
    assert.equal(validateBbox([-80, -170, 80, 170]).ok, false);
  });

  it("extracts coordinates for nodes, way centers, and geometry centroids", () => {
    assert.deepEqual(
      extractElementCoordinates({ type: "node", id: 1, lat: 12.91, lon: 74.85 }),
      { latitude: 12.91, longitude: 74.85 }
    );
    assert.deepEqual(
      extractElementCoordinates({ type: "way", id: 2, center: { lat: 12.95, lon: 74.9 } }),
      { latitude: 12.95, longitude: 74.9 }
    );
    assert.deepEqual(
      extractElementCoordinates({
        type: "way",
        id: 3,
        geometry: [
          { lat: 12.0, lon: 75.0 },
          { lat: 14.0, lon: 77.0 },
        ],
      }),
      { latitude: 13.0, longitude: 76.0 }
    );
    assert.equal(extractElementCoordinates({ type: "way", id: 4 }), null);
  });

  it("builds valid Overpass QL and normalizes elements while preserving tags", () => {
    const q = buildOverpassQuery({
      bbox: [12.8, 74.8, 13.0, 75.0],
      categories: ["water_well", "drinking_water"],
    });
    assert.ok(q.includes("[out:json][timeout:90];"));
    assert.ok(q.includes('node["man_made"="water_well"](12.8,74.8,13,75);'));
    assert.ok(q.includes("out center;"));

    const { records, invalid } = normalizeOverpassElements(
      [
        {
          type: "node",
          id: 1001,
          lat: 12.9141,
          lon: 74.856,
          tags: { amenity: "drinking_water", name: "Pump A" },
        },
        { type: "way", id: 1002, tags: { man_made: "water_well" } }, // missing coords
      ],
      { state: "Karnataka", district: "Dakshina Kannada" }
    );

    assert.equal(records.length, 1);
    assert.equal(invalid.length, 1);
    assert.equal(records[0].infrastructure_type, "drinking_water");
    assert.equal(records[0].osm_tags.amenity, "drinking_water");
  });

  it("prevents duplicates on repeated OSM infrastructure upserts", async () => {
    const item = {
      osm_id: 900000 + Math.floor(Math.random() * 90000),
      osm_type: "node",
      name: "Test Well",
      infrastructure_type: "water_well",
      latitude: 12.91,
      longitude: 74.85,
      district: "Dakshina Kannada",
      state: "Karnataka",
      osm_tags: { man_made: "water_well" },
    };

    const first = await upsertOsmInfrastructure([item]);
    assert.equal(first.importedCount, 1);

    const second = await upsertOsmInfrastructure([item]);
    assert.equal(second.importedCount, 0);
    assert.equal(second.updatedCount, 1);
  });
});
