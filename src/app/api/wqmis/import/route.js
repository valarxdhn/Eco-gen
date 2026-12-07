import { NextResponse } from "next/server";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import { MAX_WQMIS_IMPORT_ROWS, parseWqmisUpload } from "@/lib/wqmisFileParser";
import { mergeWq4SampleRows, normalizeWqmisRow } from "@/lib/wqmisNormalizer";
import {
  recordWqmisSyncHistory,
  upsertWqmisRecords,
} from "@/lib/wqmisService";
import { isDemoDataMode } from "@/lib/supabase";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

function validateWqmisFile(file) {
  const filename = String(file.name || "").toLowerCase();
  if (!/\.(csv|xls|xlsx)$/.test(filename)) return "Upload a .csv, .xls, or .xlsx file.";
  const mime = String(file.type || "").toLowerCase();
  const allowedMime = new Set([
    "", "application/octet-stream", "text/csv", "application/csv", "text/plain",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ]);
  if (!allowedMime.has(mime)) return "The file MIME type is not supported.";
  return null;
}

function normalizeRows(rows, options) {
  const normalized = [];
  const failed = [];
  for (const row of rows) {
    const out = normalizeWqmisRow(row, options);
    if (out.ok) normalized.push(out.record);
    else failed.push({ report_type: options.reportType, raw_data: row, error_message: out.error });
  }
  const samples = options.reportType === "WQ4" ? mergeWq4SampleRows(normalized) : normalized;
  return { samples, failed };
}

export async function POST(request) {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "The multipart upload could not be read." }, { status: 400 });
  }
  const action = String(form.get("action") || "commit");
  const reportType = String(form.get("reportType") || "WQ4");
  if (reportType !== "WQ4") {
    return NextResponse.json(
      { error: "Only WQ4 parameter-level laboratory results are stored as sample records. WQ1–WQ3, WQ5, and WQ6 contain infrastructure, management, or village summaries." },
      { status: 400 }
    );
  }
  const stateFallback = String(form.get("state") || "Karnataka");
  const mappingRaw = form.get("columnMapping");
  const file = form.get("file");

  if (!file || typeof file !== "object" || !("arrayBuffer" in file)) {
    return NextResponse.json({ error: "Please attach a WQMIS Excel or CSV file." }, { status: 400 });
  }

  if (action === "commit" && isDemoDataMode()) {
    return NextResponse.json({
      ok: true,
      demoActivity: true,
      format: "demo",
      totalRows: 0,
      imported: 0,
      duplicates_skipped: 0,
      failed_rows: 0,
      message: "Demo Mode does not import uploaded files into the live database.",
    }, { status: 201 });
  }
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "File size must be between 1 byte and 10 MB." }, { status: 400 });
  }
  const fileValidationError = validateWqmisFile(file);
  if (fileValidationError) return NextResponse.json({ error: fileValidationError }, { status: 400 });

  try {
    const startedAt = performance.now();
    const buffer = Buffer.from(await file.arrayBuffer());
    const lowerName = String(file.name || "").toLowerCase();
    const startsWithZipSignature = buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;
    const isHtmlExcel = /<table|<html/i.test(buffer.slice(0, 512).toString("utf8"));
    const isOleExcel = buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
    if ((lowerName.endsWith(".xlsx") && !startsWithZipSignature) ||
        (lowerName.endsWith(".xls") && !isHtmlExcel && !isOleExcel) ||
        (lowerName.endsWith(".csv") && buffer.includes(0))) {
      return NextResponse.json({ error: "The file content does not match its extension." }, { status: 400 });
    }
    const parsed = parseWqmisUpload(buffer, file.name || "wqmis.csv");

    if (parsed.rows.length === 0) {
      return NextResponse.json(
        { error: "No tabular rows could be extracted from the uploaded file." },
        { status: 400 }
      );
    }

    let columnMapping = parsed.suggestedMapping;
    if (typeof mappingRaw === "string" && mappingRaw.trim()) {
      try {
        columnMapping = JSON.parse(mappingRaw);
        if (!columnMapping || typeof columnMapping !== "object" || Array.isArray(columnMapping) ||
            Object.values(columnMapping).some((value) => typeof value !== "string" || !parsed.headers.includes(value))) {
          return NextResponse.json({ error: "Column mapping must reference headers in the uploaded file." }, { status: 400 });
        }
      } catch {
        return NextResponse.json({ error: "Invalid columnMapping JSON" }, { status: 400 });
      }
    }

    const normalizedResult = normalizeRows(parsed.rows, { reportType, stateFallback, columnMapping });
    const normalized = normalizedResult.samples;
    const failed = normalizedResult.failed;

    if (action === "preview") {
      console.info(JSON.stringify({ event: "wqmis_import_preview", duration_ms: Math.round(performance.now() - startedAt), rows: parsed.rows.length, samples: normalized.length, failed: failed.length, format: parsed.format }));
      return NextResponse.json({
        format: parsed.format,
        headers: parsed.headers,
        suggestedMapping: parsed.suggestedMapping,
        totalRows: parsed.rows.length,
        validSamples: normalized.length,
        failedRows: failed.length,
        mergedParameterRows: Math.max(0, parsed.rows.length - failed.length - normalized.length),
        previewRows: normalized.slice(0, 10),
        validationErrors: failed.slice(0, 10).map((row) => row.error_message),
      });
    }

    if (action !== "commit") return NextResponse.json({ error: "Unsupported import action." }, { status: 400 });
    if (parsed.rows.length > MAX_WQMIS_IMPORT_ROWS) return NextResponse.json({ error: "File exceeds the row limit." }, { status: 400 });

    const persistenceStartedAt = performance.now();

    const persisted = await upsertWqmisRecords(normalized, failed, session.email);
    const persistenceDurationMs = Math.round(performance.now() - persistenceStartedAt);

    await recordWqmisSyncHistory({
      report_type: reportType,
      state: stateFallback,
      district: "",
      mode: `bulk_import_${parsed.format}`,
      status:
        failed.length > 0 && normalized.length > 0
          ? "partial"
          : normalized.length > 0
            ? "success"
            : "failed",
      records_fetched: parsed.rows.length,
      records_imported: persisted.importedCount,
      duplicates_skipped: persisted.duplicateCount,
      failed_count: persisted.failedCount,
      error_message: failed.length > 0 ? `${failed.length} row(s) failed normalization` : "",
      triggered_by: session.email,
    });

    await recordAuditLog({
      actor: session.email,
      actor_role: session.role,
      action: "wqmis_bulk_import",
      target_type: "wqmis_normalized_records",
      target_id: `${reportType}:${file.name || "upload"}`,
      details: { format: parsed.format, totalRows: parsed.rows.length, ...persisted },
    });

    console.info(JSON.stringify({ event: "wqmis_import", duration_ms: Math.round(performance.now() - startedAt), persistence_duration_ms: persistenceDurationMs, rows: parsed.rows.length, samples: normalized.length, imported: persisted.importedCount, duplicates: persisted.duplicateCount, failed: persisted.failedCount, format: parsed.format }));
    return NextResponse.json(
      {
        ok: true,
        format: parsed.format,
        totalRows: parsed.rows.length,
        imported: persisted.importedCount,
        duplicates_skipped: persisted.duplicateCount,
        failed_rows: persisted.failedCount,
        relational: persisted.relational,
        persistence_duration_ms: persistenceDurationMs,
        ...persisted,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[/api/wqmis/import] error:", err);
    return NextResponse.json(
      {
        error:
          err?.message ||
          "Failed to store WQMIS records in database. Check Supabase configuration and schema.",
      },
      { status: 500 }
    );
  }
}
