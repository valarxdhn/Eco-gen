import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import {
  normalizeWqmisRow,
  parseWq4Row,
  parseWq5Row,
  parseWq6Row,
} from "../src/lib/wqmisNormalizer.js";
import { parseWqmisUpload } from "../src/lib/wqmisFileParser.js";
import { upsertWqmisRecords } from "../src/lib/wqmisService.js";
import { enCriptedAES } from "../src/lib/wqmisCollector.js";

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
    assert.equal(res.record.contamination_status, "contaminated");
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
    assert.equal(norm.record.contamination_status, "safe");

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
    assert.equal(res.record.contamination_status, "safe");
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
    assert.equal(wq4.record.contamination_status, "contaminated");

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
    assert.equal(wq6.record.contamination_status, "contaminated");

    const encrypted = enCriptedAES("15");
    assert.equal(typeof encrypted, "string");
    assert.ok(encrypted.length > 8);
  });
});
