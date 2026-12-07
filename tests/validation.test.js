import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CommunityReportCreateSchema,
  IngestPayloadSchema,
} from "../src/lib/schemas.js";
import { computeEffectiveDeviceStatus } from "../src/lib/deviceStatus.js";
import {
  ALLOWED_REPORT_IMAGE_MIMES,
  MAX_REPORT_IMAGE_BYTES,
  sanitizeFilename,
  validateUploadFile,
  validateUploadSignature,
} from "../src/lib/upload.js";
import { buildReadingsCsv } from "../src/lib/csv.js";
import { classifyDatabaseError } from "../src/lib/supabase.js";

describe("schemas, device status, uploads, and CSV export", () => {
  it("checks upload signatures instead of trusting MIME labels", async () => {
    const pdf = { type: "application/pdf", arrayBuffer: async () => Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d]).buffer };
    const mislabeled = { type: "image/png", arrayBuffer: async () => Uint8Array.from([0x25, 0x50, 0x44, 0x46]).buffer };
    assert.equal(await validateUploadSignature(pdf), true);
    assert.equal(await validateUploadSignature(mislabeled), false);
  });

  it("validates single and batched ingest payloads", () => {
    assert.equal(
      IngestPayloadSchema.safeParse({
        device_id: "ESP32-SIM-01",
        turbidity_ntu: 2.5,
        tds_ppm: 250,
      }).success,
      true
    );
    assert.equal(
      IngestPayloadSchema.safeParse({
        device_id: "ESP32-SIM-01",
        readings: [
          { turbidity_ntu: 2.1, tds_ppm: 245, recorded_at: "2026-12-06T10:00:00Z" },
        ],
      }).success,
      true
    );
  });

  it("rejects invalid community reports", () => {
    const res = CommunityReportCreateSchema.safeParse({
      title: "Hi",
      description: "Too short",
      area: "A",
      concern_date: "invalid-date",
      category: "Invalid Category",
    });
    assert.equal(res.success, false);
  });

  it("computes online, offline, and inactive device status from heartbeat", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    assert.equal(
      computeEffectiveDeviceStatus(
        { status: "online", heartbeat_timeout_sec: 300, last_seen_at: "2026-12-06T11:57:00Z" },
        now
      ),
      "online"
    );
    assert.equal(
      computeEffectiveDeviceStatus(
        { status: "online", heartbeat_timeout_sec: 300, last_seen_at: "2026-12-06T11:50:00Z" },
        now
      ),
      "offline"
    );
    assert.equal(
      computeEffectiveDeviceStatus(
        { status: "inactive", heartbeat_timeout_sec: 300, last_seen_at: "2026-12-06T11:59:00Z" },
        now
      ),
      "inactive"
    );
  });

  it("sanitizes filenames and enforces MIME and size limits", () => {
    assert.equal(sanitizeFilename("../../Evil File (1).PNG"), "evil_file_1_.png");
    assert.equal(
      validateUploadFile(
        { name: "photo.png", type: "image/png", size: 1024 },
        ALLOWED_REPORT_IMAGE_MIMES,
        MAX_REPORT_IMAGE_BYTES
      ).ok,
      true
    );
    assert.equal(
      validateUploadFile(
        { name: "script.exe", type: "application/x-msdownload", size: 1024 },
        ALLOWED_REPORT_IMAGE_MIMES,
        MAX_REPORT_IMAGE_BYTES
      ).ok,
      false
    );
  });

  it("exports CSV with units, UTC timestamps, and LIVE vs OFFICIAL GOV indicator", () => {
    const csv = buildReadingsCsv([
      {
        device_id: "ESP32-NODE-01",
        recorded_at: "2026-12-06T10:00:00.000Z",
        turbidity_ntu: 2.4,
        tds_ppm: 255,
        data_source: "LIVE_ESP32",
      },
      {
        source_agency: "JJM WQMIS",
        station_name: "Ward 4",
        state: "Jharkhand",
        sample_date: "2026-11-20T00:00:00.000Z",
        turbidity_ntu: 3.1,
        tds_ppm: 280,
        data_source: "OFFICIAL_GOV_DATA",
      },
    ]);
    assert.ok(csv.includes("turbidity_unit"));
    assert.ok(csv.includes("2026-12-06T10:00:00.000Z"));
    assert.ok(csv.includes("LIVE_ESP32"));
    assert.ok(csv.includes("OFFICIAL_GOV_DATA"));
    assert.ok(csv.includes("Not a replacement for certified laboratory testing"));
  });

  it("classifies Supabase database errors accurately", () => {
    const missingTable = classifyDatabaseError({
      code: "PGRST205",
      message: "Could not find the table",
    });
    assert.equal(missingTable.errorCode, "missing_table");
    assert.equal(missingTable.status, 503);

    const missingColumn = classifyDatabaseError({
      code: "42703",
      message: "column does not exist",
    });
    assert.equal(missingColumn.errorCode, "missing_column");
    assert.equal(missingColumn.status, 503);
    assert.equal(
      classifyDatabaseError({ code: "42501", message: "row-level security policy" }).errorCode,
      "rls_denied"
    );
    assert.equal(
      classifyDatabaseError({ message: "Invalid API key" }).errorCode,
      "supabase_auth_error"
    );
    assert.equal(
      classifyDatabaseError({ message: "TypeError: fetch failed" }).errorCode,
      "db_connection_error"
    );
  });
});
