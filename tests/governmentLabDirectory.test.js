import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  fetchGovernmentLabDataset,
  JJM_LAB_DATASET_TITLE,
  JJM_LAB_RESOURCE_ID,
  normalizeGovernmentLabRecords,
} from "../src/lib/governmentLabDirectory.js";

const row = (state, serial = "1") => ({
  sl__no_: serial,
  state_ut: state,
  no__of_drinking_water_quality_testing_labs___state: 1,
  no__of_drinking_water_quality_testing_labs___district__regional: "NA",
  no__of_drinking_water_quality_testing_labs___block_sub_division_mobile: 2,
  no__of_drinking_water_quality_testing_labs___wtp_facility_labs: null,
  no__of_drinking_water_quality_testing_labs___total: 3,
  total_no__of_accredited__recognized_labs___state: 1,
  total_no__of_accredited__recognized_labs___district__regional: null,
  total_no__of_accredited__recognized_labs___block_sub_division_mobile: "NA",
  total_no__of_accredited__recognized_labs___wtp_facility_labs: null,
  total_no__of_accredited__recognized_labs___total: 1,
});

function page(offset, records, total = 2) {
  return {
    index_name: JJM_LAB_RESOURCE_ID,
    title: JJM_LAB_DATASET_TITLE,
    total,
    count: records.length,
    offset,
    records,
  };
}

describe("JJM government laboratory infrastructure dataset", () => {
  it("preserves null cells and excludes the API total summary from State/UT records", () => {
    const parsed = normalizeGovernmentLabRecords([row("State A"), row("Total", "Total")]);
    assert.equal(parsed.records.length, 1);
    assert.equal(parsed.summaryRows, 1);
    assert.equal(parsed.records[0].lab_total_count, 3);
    assert.equal(parsed.records[0].lab_district_regional_count, null);
    assert.equal(parsed.records[0].lab_wtp_facility_count, null);
    assert.deepEqual(parsed.records[0].raw_record, row("State A"));
  });

  it("rejects duplicate State/UT rows and missing total counts", () => {
    const bad = row("State A");
    bad.no__of_drinking_water_quality_testing_labs___total = "unknown-value";
    const parsed = normalizeGovernmentLabRecords([row("State A"), row("state a", "2"), bad]);
    assert.equal(parsed.records.length, 1);
    assert.equal(parsed.rejected.length, 2);
  });

  it("paginates to the reported count and retains complete response pages", async () => {
    const requestedOffsets = [];
    const responsePages = [page(0, [row("State A", "1")]), page(1, [row("State B", "2")])];
    const dataset = await fetchGovernmentLabDataset({
      apiKey: "test-api-key",
      fetchImpl: async (url) => {
        const parsed = new URL(url);
        requestedOffsets.push(Number(parsed.searchParams.get("offset")));
        assert.equal(parsed.searchParams.get("api-key"), "test-api-key");
        return new Response(JSON.stringify(responsePages[requestedOffsets.length - 1]), { status: 200 });
      },
    });
    assert.deepEqual(requestedOffsets, [0, 1]);
    assert.equal(dataset.apiTotalRecords, 2);
    assert.equal(dataset.records.length, 2);
    assert.equal(dataset.rawResponse.pages.length, 2);
  });

  it("rejects a mismatched resource title rather than importing another dataset", async () => {
    const body = { ...page(0, [row("State A")]), title: "Other resource" };
    await assert.rejects(
      fetchGovernmentLabDataset({ apiKey: "test-api-key", fetchImpl: async () => new Response(JSON.stringify(body)) }),
      /title does not match/i
    );
  });
});
