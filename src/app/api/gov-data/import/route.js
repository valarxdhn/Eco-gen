import { NextResponse } from "next/server";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import { parseGovCsvText, parseGovUpload } from "@/lib/govData";
import { upsertGovRecords } from "@/lib/dataService";
import { isDemoDataMode } from "@/lib/supabase";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request) {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") || "";
  const startedAt = performance.now();
  let parsed;
  let action = "commit";
  let sourceAgency = "CPCB / NWIC / JJM WQMIS";

  if (contentType.includes("multipart/form-data")) {
    let form;
    try { form = await request.formData(); } catch {
      return NextResponse.json({ error: "The multipart upload could not be read." }, { status: 400 });
    }
    action = String(form.get("action") || "commit");
    sourceAgency = String(form.get("source_agency") || sourceAgency).trim();
    if (!sourceAgency || sourceAgency.length > 120) return NextResponse.json({ error: "Source agency must be 1–120 characters." }, { status: 400 });
    const file = form.get("file");
    if (!file || typeof file !== "object" || !("arrayBuffer" in file)) {
      return NextResponse.json({ error: "Please attach a CSV or XLSX file." }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "File must be between 1 byte and 10 MB." },
        { status: 400 }
      );
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const name = String(file.name || "").toLowerCase();
    if ((!name.endsWith(".csv") && !name.endsWith(".xlsx")) ||
        (name.endsWith(".xlsx") && !(buffer[0] === 0x50 && buffer[1] === 0x4b)) ||
        (name.endsWith(".csv") && buffer.includes(0))) {
      return NextResponse.json({ error: "The file content does not match a supported CSV/XLSX file." }, { status: 400 });
    }
    try { parsed = parseGovUpload(buffer, file.name, { sourceAgency }); } catch (err) {
      return NextResponse.json({ error: err.message || "The upload could not be parsed." }, { status: 400 });
    }
  } else {
    try {
      const json = await request.json();
      if (json.source_agency) sourceAgency = String(json.source_agency).trim();
      if (!sourceAgency || sourceAgency.length > 120) return NextResponse.json({ error: "Source agency must be 1–120 characters." }, { status: 400 });
      parsed = parseGovCsvText(String(json.csv || ""), { sourceAgency });
    } catch {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }
  }

  if (!parsed) return NextResponse.json({ error: "Import data could not be parsed." }, { status: 400 });
  if (parsed.records.length === 0) {
    return NextResponse.json(
      {
        error: "No valid water quality records found in CSV.",
        details: parsed.errors.slice(0, 10),
      },
      { status: 400 }
    );
  }

  if (action === "preview") {
    return NextResponse.json({
      ok: true,
      preview: true,
      format: parsed.format || "csv",
      source_agency: sourceAgency,
      totalRows: parsed.totalRows,
      validRows: parsed.records.length,
      skippedRows: parsed.errors.length,
      rows: parsed.records.slice(0, 10).map(({ raw_payload, ...record }) => ({ ...record, source_fields: raw_payload })),
      warnings: parsed.errors.slice(0, 10),
      duration_ms: Math.round(performance.now() - startedAt),
    });
  }
  if (action !== "commit") return NextResponse.json({ error: "Unsupported import action." }, { status: 400 });
  if (isDemoDataMode()) {
    return NextResponse.json({
      ok: true, demoActivity: true, source_agency: "Demo Government Source", totalRows: parsed.totalRows,
      skippedRows: parsed.errors.length, insertedCount: 0, duplicateCount: 0, relational: null,
      message: "Demo Mode validated the file but did not write it to the live database.",
    }, { status: 201 });
  }

  try {
    const persistenceStartedAt = performance.now();
    const persisted = await upsertGovRecords(parsed.records, session.email);
    const persistenceDurationMs = Math.round(performance.now() - persistenceStartedAt);
    await recordAuditLog({
      actor: session.email,
      actor_role: session.role,
      action: "gov_csv_imported",
      target_type: "gov_water_records",
      target_id: sourceAgency,
      details: {
        totalRows: parsed.totalRows,
        skippedRows: parsed.errors.length,
        ...persisted,
      },
    });

    console.info(JSON.stringify({ event: "government_file_import", duration_ms: Math.round(performance.now() - startedAt), persistence_duration_ms: persistenceDurationMs, rows: parsed.totalRows, valid_rows: parsed.records.length, inserted: persisted.insertedCount, duplicates: persisted.duplicateCount, format: parsed.format || "csv" }));
    return NextResponse.json(
      {
        ok: true,
        source_agency: sourceAgency,
        totalRows: parsed.totalRows,
        skippedRows: parsed.errors.length,
        warnings: parsed.errors.slice(0, 10),
        format: parsed.format || "csv",
        relational: persisted.relational,
        persistence_duration_ms: persistenceDurationMs,
        ...persisted,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[/api/gov-data/import] error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to store imported records" },
      { status: 500 }
    );
  }
}
