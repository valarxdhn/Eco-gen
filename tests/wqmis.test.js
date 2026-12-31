import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import {
  normalizeWqmisRow,
  parseWq4Row,
  parseWq5Row,
  parseWq6Row,
  mergeWq4SampleRows,
} from "../src/lib/wqmisNormalizer.js";
import { parseWqmisUpload } from "../src/lib/wqmisFileParser.js";
import { upsertWqmisRecords } from "../src/lib/wqmisService.js";
import {
  enCriptedAES,
  parseWqmisParameterString,
  parseWqmisLatLong,
  parseWqmisDmyDate,
  normalizeWq2SampleRow,
} from "../src/lib/wqmisCollector.js";

const completeWq4Sample = (bacteriologicalResult, status = "Pass") => ({
  State: "Karnataka",
  District: "Mysuru",
  Village: "Hunsur",
  "Sample ID": "WQ4-REGRESSION-01",
  "Sample Date": "2026-01-15",
  Result: status,
  pH: "7.2",
  TDS: "300",
  Turbidity: "0.5",
  Fluoride: "0.5",
  Nitrate: "10",
  Arsenic: "0.001",
  Iron: "0.1",
  Chloride: "40",
  "Residual Chlorine": "0.3",
  ...(bacteriologicalResult === undefined
    ? {}
    : { "Bacteriological Result": bacteriologicalResult }),
});

const mergedWq4Rows = (bacteriologicalResults = []) => {
  const measurements = [
    ["pH", "7.2"],
    ["TDS", "300"],
    ["Turbidity", "0.5"],
    ["Fluoride", "0.5"],
    ["Nitrate", "10"],
    ["Arsenic", "0.001"],
    ["Iron", "0.1"],
    ["Chloride", "40"],
    ["Residual Chlorine", "0.3"],
  ];
  return measurements.map(([parameter, value], index) => ({
    State: "Karnataka",
    District: "Mysuru",
    Village: "Hunsur",
    "Sample ID": "WQ4-MERGED-REGRESSION-01",
    "Sample Date": "2026-01-15",
    Parameter: parameter,
    "Observed Value": value,
    Result: "Pass",
    ...(bacteriologicalResults[index] === undefined
      ? {}
      : { "Bacteriological Result": bacteriologicalResults[index] }),
  }));
};

process.env.NEXT_PUBLIC_APP_DATA_MODE = "demo";

describe("WQMIS normalization & file parsing", () => {
  it("preserves NULL for missing parameters and never converts missing to zero", () => {
    const res = normalizeWqmisRow(
      {
        State: "Karnataka",
        District: "Mysuru",
        Village: "Hunsur",
        "Sample Date": "15/11/2026",
        pH: "7.2",
        TDS: "-",
        Turbidity: "",
        Fluoride: "1.8",
      },
      { reportType: "WQ4" }
    );

    assert.equal(res.ok, true);
    assert.equal(res.record.state, "Karnataka");
    assert.equal(res.record.district, "Mysuru");
    assert.equal(res.record.testing_date, "2026-11-15");
    assert.equal(res.record.ph, 7.2);
    assert.equal(res.record.tds, null);
    assert.equal(res.record.turbidity, null);
    assert.equal(res.record.fluoride, 1.8);
    assert.equal(res.record.arsenic, null);
    assert.equal(res.record.contamination_status, "unknown");
  });

  it("does not classify a row with a SAFE label but no measurements as safe", () => {
    const result = normalizeWqmisRow(
      { State: "Karnataka", District: "Mysuru", Village: "Hunsur", TDS: "280", Result: "Safe" },
      { reportType: "WQ5" }
    );
    assert.equal(result.ok, true);
    assert.equal(result.record.contamination_status, "unknown");
  });

  it("merges long-format WQ4 parameter rows by stable sample identity", () => {
    const rows = [
      { State: "Delhi", District: "North", Village: "Station A", "Sample ID": "S-42", "Sample Date": "2020-07-01", Parameter: "pH", "Observed Value": "7.1" },
      { State: "Delhi", District: "North", Village: "Station A", "Sample ID": "S-42", "Sample Date": "2020-07-01", Parameter: "TDS", "Observed Value": "600" },
    ].map((row) => normalizeWqmisRow(row, { reportType: "WQ4" }));
    assert.ok(rows.every((row) => row.ok));
    const merged = mergeWq4SampleRows(rows.map((row) => row.record));
    assert.equal(merged.length, 1);
    assert.equal(merged[0].ph, 7.1);
    assert.equal(merged[0].tds, 600);
    assert.equal(merged[0].turbidity, null);
    assert.equal(merged[0].contamination_status, "unknown");
    assert.equal(merged[0].raw_data.source_rows.length, 2);
  });

  it("requires a complete measured panel and official result before classifying safe", () => {
    const result = normalizeWqmisRow({
      State: "Karnataka", District: "Mysuru", Village: "Hunsur", Result: "Safe",
      pH: "7.1", TDS: "280", Turbidity: "0.5", Fluoride: "0.4", Nitrate: "5",
      Arsenic: "0.001", Iron: "0.1", Chloride: "40", "Residual Chlorine": "0.3",
      "Bacteriological Result": "Not detected",
    }, { reportType: "WQ5" });
    assert.equal(result.ok, true);
    assert.equal(result.record.contamination_status, "safe");
  });

  it("classifies WQ4 bacterial evidence conservatively for a complete single-row panel", () => {
    const cases = [
      ["pending", "Pending", "unknown"],
      ["missing", undefined, "unknown"],
      ["unrecognized", "Not yet confirmed by the lab", "unknown"],
      ["conflicting", "Negative; pending confirmation", "unknown"],
      ["confirmed detected", "E. coli detected", "contaminated"],
      ["known-good negative", "Not detected", "safe"],
    ];

    for (const [label, resultText, expected] of cases) {
      const result = normalizeWqmisRow(completeWq4Sample(resultText), { reportType: "WQ4" });
      assert.equal(result.ok, true, `${label} sample should normalize`);
      assert.equal(result.record.contamination_status, expected, label);
      assert.equal(result.record.raw_data.Result, "Pass", `${label} source status is preserved`);
    }
  });

  it("applies the same WQ4 bacterial rule after merging parameter rows", () => {
    const cases = [
      ["pending", ["Pending"], "unknown"],
      ["missing", [], "unknown"],
      ["unrecognized", ["Not yet confirmed by the lab"], "unknown"],
      ["mixed recognized and unrecognized", ["Negative", "Review code X"], "unknown"],
      ["conflicting", ["Not detected", "Pending confirmation"], "unknown"],
      ["confirmed detected", ["Not detected", "E. coli detected"], "contaminated"],
      ["known-good negative", ["Not detected"], "safe"],
    ];

    for (const [label, bacterialResults, expected] of cases) {
      const normalized = mergedWq4Rows(bacterialResults).map((row) =>
        normalizeWqmisRow(row, { reportType: "WQ4" })
      );
      assert.ok(normalized.every((result) => result.ok), `${label} rows should normalize`);
      const [merged] = mergeWq4SampleRows(normalized.map((result) => result.record));
      assert.equal(merged.contamination_status, expected, label);
      assert.equal(merged.raw_data.source_rows[0].Result, "Pass", `${label} source status is preserved`);
      assert.equal(merged.tds, 300, `${label} numeric zero/missing handling does not alter values`);
    }
  });

  it("retains adverse measurements from any WQ4 row with the same sample ID", () => {
    const row = completeWq4Sample("Not detected");
    const normal = parseWq4Row(row).record;
    const adverse = parseWq4Row({ ...row, "Residual Chlorine": "2" }).record;
    assert.equal(adverse.contamination_status, "contaminated");
    for (const rows of [[normal, adverse], [adverse, normal]]) {
      assert.equal(mergeWq4SampleRows(rows)[0].contamination_status, "contaminated");
    }
  });

  it("keeps a measured zero distinct from a missing WQ4 value", () => {
    const zero = normalizeWqmisRow(
      { ...completeWq4Sample("Not detected"), TDS: "0" },
      { reportType: "WQ4" }
    );
    const missing = normalizeWqmisRow(
      { ...completeWq4Sample("Not detected"), TDS: "-" },
      { reportType: "WQ4" }
    );

    assert.equal(zero.record.tds, 0);
    assert.equal(zero.record.contamination_status, "safe");
    assert.equal(missing.record.tds, null);
    assert.equal(missing.record.contamination_status, "unknown");
  });

  it("parses WQMIS ExportToExcel HTML-table .xls files", () => {
    const html = `
      <html><body><table>
        <tr><th>State</th><th>District</th><th>Village</th><th>Turbidity</th><th>TDS</th><th>Sample Date</th></tr>
        <tr><td>Karnataka</td><td>Mandya</td><td>Maddur</td><td>2.1</td><td>310</td><td>2026-11-10</td></tr>
      </table></body></html>
    `;
    const parsed = parseWqmisUpload(Buffer.from(html, "utf8"), "wq4_export.xls");
    assert.equal(parsed.format, "html-excel");
    assert.equal(parsed.rows.length, 1);
    assert.equal(parsed.suggestedMapping.state, "State");
    assert.equal(parsed.suggestedMapping.turbidity, "Turbidity");
  });

  it("preserves uncertainty, negation, units and valid calendar dates", () => {
    const sample = { State: "Karnataka", pH: 7, "Bacteriological result": "not detected" };
    assert.equal(parseWq4Row(sample).record.contamination_status, "unknown");
    assert.equal(parseWq4Row({ ...sample, "Sample Date": "31/02/2025" }).ok, false);
    assert.equal(parseWq4Row({ ...sample, Parameter: "Arsenic", Value: 5, Unit: "µg/L" }).record.arsenic, 0.005);
    assert.equal(parseWq4Row({ ...sample, Parameter: "TDS", Value: 5, Unit: "NTU" }).ok, false);
  });

  it("parses binary .xlsx workbooks", () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      { State: "Karnataka", District: "Hassan", Village: "Belur", pH: 7.4, TDS: 280 },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, "WQ4");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    const parsed = parseWqmisUpload(buf, "hassan.xlsx");
    assert.equal(parsed.format, "xlsx");
    assert.equal(parsed.rows.length, 1);
    assert.equal(parsed.rows[0].District, "Hassan");
  });

  it("rejects a truncated XLSX archive before workbook parsing", () => {
    assert.throws(() => parseWqmisUpload(Buffer.from([0x50, 0x4b, 0x03, 0x04]), "broken.xlsx"), /archive is malformed/i);
  });

  it("prevents duplicate WQMIS records on repeated upserts", async () => {
    const uniqueSample = `KA-UDP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const norm = normalizeWqmisRow(
      {
        State: "Karnataka",
        District: "Udupi",
        Village: "Karkala",
        Sample_ID: uniqueSample,
        "Sample Date": "2026-11-18",
        TDS: "320",
      },
      { reportType: "WQ4" }
    );
    assert.equal(norm.ok, true);
    assert.equal(norm.record.contamination_status, "unknown");

    const first = await upsertWqmisRecords([norm.record], []);
    assert.equal(first.importedCount, 1);
    assert.equal(first.duplicateCount, 0);

    const second = await upsertWqmisRecords([norm.record], []);
    assert.equal(second.importedCount, 0);
    assert.equal(second.duplicateCount, 1);
  });

  it("maps AIKosh JJM and CPCB header aliases with units", () => {
    const res = normalizeWqmisRow(
      {
        "State Name": "Karnataka",
        "District Name": "Dakshina Kannada",
        "Block Name": "Bantwal",
        "Gram Panchayat Name": "Kalladka",
        "Village Name": "Golthamajalu",
        "LGD Code": "618221",
        "Date of Testing": "01/12/2026",
        "Total Dissolved Solids (mg/L)": "245",
        "Turbidity (NTU)": "0.8",
        "pH Value": "7.1",
      },
      { reportType: "WQ4" }
    );
    assert.equal(res.ok, true);
    assert.equal(res.record.block, "Bantwal");
    assert.equal(res.record.gram_panchayat, "Kalladka");
    assert.equal(res.record.village_code, "618221");
    assert.equal(res.record.testing_date, "2026-12-01");
    assert.equal(res.record.tds, 245);
    assert.equal(res.record.turbidity, 0.8);
    assert.equal(res.record.ph, 7.1);
    assert.equal(res.record.contamination_status, "unknown");
  });

  it("parses WQ4 long-format, WQ5 FTK, and WQ6 contaminant rows distinctly", () => {
    const wq4 = parseWq4Row({
      State: "Karnataka",
      District: "Kolar",
      Village: "Bangarapet",
      "Sample ID": "LAB-KLR-101",
      Parameter: "Fluoride",
      "Observed Value": "1.9",
    });
    assert.equal(wq4.ok, true);
    assert.equal(wq4.record.report_type, "WQ4");
    assert.equal(wq4.record.fluoride, 1.9);
    assert.equal(wq4.record.contamination_status, "unknown");

    const wq5 = parseWq5Row({
      State: "Karnataka",
      District: "Mandya",
      Village: "Srirangapatna",
      "Sample ID": "FTK-MDY-202",
      pH: "7.3",
      TDS: "290",
    });
    assert.equal(wq5.ok, true);
    assert.equal(wq5.record.report_type, "WQ5");
    assert.equal(wq5.record.water_source_type, "FTK Field Test");

    const wq6 = parseWq6Row({
      State: "Karnataka",
      District: "Raichur",
      Village: "Sindhanur",
      "Contaminant Category": "Arsenic",
    });
    assert.equal(wq6.ok, true);
    assert.equal(wq6.record.report_type, "WQ6");
    assert.equal(wq6.record.arsenic, null);
    assert.equal(wq6.record.contamination_status, "unknown");

    const encrypted = enCriptedAES("15");
    assert.equal(typeof encrypted, "string");
    assert.ok(encrypted.length > 8);
  });

  it("parses WQ2 ParameterName strings, Lat_Long, DD/MM/YYYY dates, and normalizes genuine sample rows", () => {
    const params = parseWqmisParameterString(
      " Colour (Hazen units) : 5.000, Turbidity (NTU) : 0.800, pH (NA) : 8.050, TDS (mg/l) : 530.000, Chloride (as Cl) (mg/l) : 94.610, Nitrate (as NO3) (mg/l) : 52.510"
    );
    assert.equal(params.length, 6);
    assert.equal(params[2].name, "pH");
    assert.equal(params[2].unit, "");
    assert.equal(params[2].numericValue, 8.05);
    assert.equal(params[4].name, "Chloride (as Cl)");
    assert.equal(params[4].unit, "mg/l");
    assert.equal(params[4].numericValue, 94.61);

    assert.deepEqual(parseWqmisLatLong("15.659637/ 75.188776"), {
      latitude: 15.659637,
      longitude: 75.188776,
    });
    assert.deepEqual(parseWqmisLatLong("-/ -"), { latitude: null, longitude: null });
    assert.deepEqual(parseWqmisLatLong("91/75.1"), { latitude: null, longitude: null });
    assert.deepEqual(parseWqmisLatLong("14/-181"), { latitude: null, longitude: null });
    assert.equal(parseWqmisDmyDate("20/01/2026"), "2026-01-20");
    assert.equal(parseWqmisDmyDate(""), null);

    const norm = normalizeWq2SampleRow(
      {
        SampleId: "U707456S34444007",
        HabitationName: "Daderakoppa",
        sample_sourceName: "Public Standpost",
        labname: "RDW&SD Water Quality Testing Lab Soundathi",
        sample_collection_time: "20/01/2026",
        s_report_approval_action_time: "21/01/2026",
        Lat_Long: "15.659637/ 75.188776",
        ParameterName: " Total Hardness (As CaCO3) (mg/l) : 761.000, Nitrate (as NO3) (mg/l) : 52.510",
        remedial_action_date: "08/04/2026",
        remedial_action_remarks: "MVS source switched",
      },
      {
        DistrictName: "Belagavi",
        BlockName: "Savadathi",
        PanchayatName: "Hirekumbi",
        VillageName: "Daderakoppa",
        VillageId: 144319,
      },
      { state: "Karnataka", financialYear: "2025-2026", pType: "7" }
    );
    assert.equal(norm.ok, true);
    assert.equal(norm.record.report_type, "WQ2");
    assert.equal(norm.record.source_record_id, "wq2:U707456S34444007");
    assert.equal(norm.record.sample_collection_date, "2026-01-20");
    assert.equal(norm.record.testing_date, "2026-01-21");
    assert.equal(norm.record.nitrate, 52.51);
    assert.equal(norm.record.ph, null);
    assert.equal(norm.record.contamination_status, "contaminated");
    assert.equal(norm.record.latitude, 15.659637);
    assert.equal(norm.record.longitude, 75.188776);

    const emptyNorm = normalizeWq2SampleRow(
      { SampleId: "U000", ParameterName: "" },
      { DistrictName: "Belagavi" },
      { state: "Karnataka", financialYear: "2025-2026", pType: "6" }
    );
    assert.equal(emptyNorm.ok, false);
  });
});

it("keeps conflicting WQ4 readings unresolved across permutations and repeats", () => {
  const base = completeWq4Sample("Not detected");
  const first = parseWq4Row(base).record;
  const second = parseWq4Row({ ...base, TDS: "310" }).record;
  for (const rows of [[first, second, first], [second, first, second]]) {
    const [row] = mergeWq4SampleRows(rows);
    assert.equal(row.tds, null);
    assert.equal(row.contamination_status, "unknown");
    assert.deepEqual(row.raw_data.conflicting_fields, ["tds"]);
    assert.equal(row.raw_data.source_rows.length, 3);
  }
  assert.equal(mergeWq4SampleRows([first, first])[0].tds, 300);
  assert.notEqual(parseWq4Row({...base, Result: "Not safe"}).record.contamination_status, "safe");
});
