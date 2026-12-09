import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fetchDataGovInRecords, normalizeGovRow, parseGovCsvText } from "../src/lib/govData.js";
import { parseWqmisUpload } from "../src/lib/wqmisFileParser.js";
import { parseCsvRecords } from "../src/lib/csv.js";

describe("official government data parsing & attribution", () => {
  it("shares CSV parsing across imports and preserves quoted multiline fields", () => {
    const text = '\uFEFF# Capture notes\r\nstation_name,sample_date,tds,remarks\r\n"Kolar\r\nIntake",2026-05-20,0,"Read once, then verified"';
    const parsed = parseGovCsvText(text);
    assert.equal(parsed.totalRows, 1);
    assert.equal(parsed.records[0].station_name, "Kolar\r\nIntake");
    assert.equal(parsed.records[0].tds_ppm, 0);
    assert.equal(parseGovCsvText('station,date,tds\n"#3 tap",2026-05-20,1').records[0].station_name, "#3 tap");
    assert.throws(() => parseCsvRecords("station,date,tds\nA,2026-05-20,1\nB,2026-05-20,2", 1), /exceeds the 1 row limit/);
    assert.deepEqual(parseWqmisUpload(Buffer.from(text), "fixture.csv").rows[0], parsed.records[0].raw_payload);
    assert.throws(() => parseGovCsvText('station,date,tds\n"unfinished'), /unterminated quoted field/);
    assert.throws(() => parseGovCsvText('station,date,tds,TDS\nKolar,2026-05-20,0,1'), /unique/);
    assert.throws(() => parseGovCsvText('station,date,tds\nKolar,2026-05-20,0,extra'), /more fields/);
    assert.equal(normalizeGovRow({ station: "Kolar", date: "2026-05-20", tds: "0x10" }, { sourceAgency: "Fixture" }), null);
  });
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
        sampling_date: "2025-05-02",
        turbidity: "4.1",
        total_dissolved_solids: "290",
      },
      { sourceAgency: "data.gov.in", resourceId: "res-123" }
    );
    assert.equal(normalizeGovRow({ station: "Test", year: "2025", tds: 5 }, { sourceAgency: "Test" }), null);
    assert.ok(row);
    assert.equal(row.station_name, "Ghatshila Station");
    assert.equal(row.resource_id, "res-123");
    assert.equal(row.sample_date, "2025-05-02T00:00:00.000Z");
  });

  it("requests the selected data.gov.in page and reports the next offset", async (t) => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });
    let requestedUrl;
    globalThis.fetch = async (url) => {
      requestedUrl = new URL(url);
      return Response.json({ records: [
        { station_name: "Test station", state: "Jharkhand", date: "2026-11-20", tds: "250" },
      ] });
    };
    const result = await fetchDataGovInRecords({
      resourceId: "resource-test", apiKey: "test-key", limit: 1, offset: 20,
    });
    assert.equal(requestedUrl.searchParams.get("offset"), "20");
    assert.equal(result.offset, 20);
    assert.equal(result.nextOffset, 21);
    assert.equal(result.records.length, 1);
  });
});
