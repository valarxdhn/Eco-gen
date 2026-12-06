import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizeGovRow, parseGovCsvText } from "../src/lib/govData.js";

describe("official government data parsing & attribution", () => {
  it("parses CPCB / JJM CSV rows with quoted fields and maps columns", () => {
    const csv = [
      "station_name,district,state,sample_date,turbidity (ntu),tds (mg/l)",
      '"Subarnarekha Intake, Ward 4",East Singhbhum,Jharkhand,2026-11-20,3.2,275',
      '"Jadugoda Handpump B",East Singhbhum,Jharkhand,2026-11-21,1.8,310',
      "Incomplete Station,,Jharkhand,2026-11-21,-,-",
    ].join("\n");

    const parsed = parseGovCsvText(csv, { sourceAgency: "JJM WQMIS" });
    assert.equal(parsed.totalRows, 3);
    assert.equal(parsed.records.length, 2);
    assert.equal(parsed.errors.length, 1);
    assert.equal(parsed.records[0].source_agency, "JJM WQMIS");
    assert.equal(parsed.records[0].station_name, "Subarnarekha Intake, Ward 4");
    assert.equal(parsed.records[0].turbidity_ntu, 3.2);
    assert.equal(parsed.records[0].tds_ppm, 275);
  });

  it("normalizes data.gov.in heterogeneous record keys", () => {
    const row = normalizeGovRow(
      {
        sampling_location: "Ghatshila Station",
        state_name: "Jharkhand",
        district_name: "East Singhbhum",
        year: "2025",
        turbidity: "4.1",
        total_dissolved_solids: "290",
      },
      { sourceAgency: "data.gov.in", resourceId: "res-123" }
    );
    assert.ok(row);
    assert.equal(row.station_name, "Ghatshila Station");
    assert.equal(row.resource_id, "res-123");
    assert.equal(row.sample_date, "2025-01-01T00:00:00.000Z");
  });
});
