import { NextResponse } from "next/server";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import { parseWqmisUpload } from "@/lib/wqmisFileParser";
import { normalizeWqmisRow } from "@/lib/wqmisNormalizer";
import {
  recordWqmisSyncHistory,
  upsertWqmisRecords,
} from "@/lib/wqmisService";
import { isDemoDataMode } from "@/lib/supabase";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request) {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await request.formData();
  const action = String(form.get("action") || "commit");
  const reportType = String(form.get("reportType") || "WQ4");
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

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = parseWqmisUpload(buffer, file.name || "wqmis.csv");

    if (parsed.rows.length === 0) {
      return NextResponse.json(
        { error: "No tabular rows could be extracted from the uploaded file." },
        { status: 400 }
      );
    }

    if (action === "preview") {
      return NextResponse.json({
        format: parsed.format,
        headers: parsed.headers,
        suggestedMapping: parsed.suggestedMapping,
        totalRows: parsed.rows.length,
        previewRows: parsed.rows.slice(0, 10),
      });
    }

    let columnMapping = parsed.suggestedMapping;
    if (typeof mappingRaw === "string" && mappingRaw.trim()) {
      try {
        columnMapping = JSON.parse(mappingRaw);
      } catch {
        return NextResponse.json({ error: "Invalid columnMapping JSON" }, { status: 400 });
      }
    }

    const normalized = [];
    const failed = [];
    for (const row of parsed.rows) {
      const out = normalizeWqmisRow(row, {
        reportType,
        stateFallback,
        columnMapping,
      });
      if (out.ok) normalized.push(out.record);
      else failed.push({ report_type: reportType, raw_data: row, error_message: out.error });
    }

    const persisted = await upsertWqmisRecords(normalized, failed, session.email);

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

    return NextResponse.json(
      {
        ok: true,
        format: parsed.format,
        totalRows: parsed.rows.length,
        imported: persisted.importedCount,
        duplicates_skipped: persisted.duplicateCount,
        failed_rows: persisted.failedCount,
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
