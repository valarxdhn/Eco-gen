import { NextResponse } from "next/server";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import { parseGovCsvText } from "@/lib/govData";
import { upsertGovRecords } from "@/lib/dataService";
import { isDemoDataMode } from "@/lib/supabase";

const MAX_CSV_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request) {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (isDemoDataMode()) {
    return NextResponse.json({
      ok: true,
      demoActivity: true,
      source_agency: "Demo Government Source",
      totalRows: 0,
      skippedRows: 0,
      insertedCount: 0,
      duplicateCount: 0,
      message: "Demo Mode does not import files into the live database.",
    }, { status: 201 });
  }

  const contentType = request.headers.get("content-type") || "";
  let csvText = "";
  let sourceAgency = "CPCB / NWIC / JJM WQMIS";

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    sourceAgency = String(form.get("source_agency") || sourceAgency).trim();
    const file = form.get("file");
    if (!file || typeof file !== "object" || !("text" in file)) {
      return NextResponse.json({ error: "Please attach a CSV file." }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_CSV_BYTES) {
      return NextResponse.json(
        { error: "CSV file must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }
    csvText = await file.text();
  } else {
    try {
      const json = await request.json();
      csvText = String(json.csv || "");
      if (json.source_agency) sourceAgency = String(json.source_agency).trim();
    } catch {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }
  }

  const parsed = parseGovCsvText(csvText, { sourceAgency });
  if (parsed.records.length === 0) {
    return NextResponse.json(
      {
        error: "No valid water quality records found in CSV.",
        details: parsed.errors.slice(0, 10),
      },
      { status: 400 }
    );
  }

  try {
    const persisted = await upsertGovRecords(parsed.records, session.email);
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

    return NextResponse.json(
      {
        ok: true,
        source_agency: sourceAgency,
        totalRows: parsed.totalRows,
        skippedRows: parsed.errors.length,
        warnings: parsed.errors.slice(0, 10),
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
