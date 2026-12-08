import { NextResponse } from "next/server";
import { GovSyncRequestSchema } from "@/lib/schemas";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import { fetchDataGovInRecords } from "@/lib/govData";
import { upsertGovRecords } from "@/lib/dataService";
import { isDemoDataMode } from "@/lib/supabase";

export async function POST(request) {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
  }

  if (isDemoDataMode()) {
    return NextResponse.json({
      ok: true,
      demoActivity: true,
      rawTotal: 4,
      skippedCount: 0,
      insertedCount: 0,
      duplicateCount: 0,
      message: "Simulated data.gov.in sync. No external request or database write occurred.",
    });
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const resourceId =
    body.resource_id || process.env.DATA_GOV_IN_DEFAULT_RESOURCE_ID || "";

  const parsed = GovSyncRequestSchema.safeParse({
    ...body,
    resource_id: resourceId,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide a valid data.gov.in resource_id.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const apiKey = process.env.DATA_GOV_IN_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "DATA_GOV_IN_API_KEY is not configured on the server. Add it to .env.local or use the Official CSV Importer.",
      },
      { status: 503 }
    );
  }

  try {
    const fetched = await fetchDataGovInRecords({
      resourceId: parsed.data.resource_id,
      apiKey,
      offset: parsed.data.offset,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
      sourceAgency: parsed.data.source_agency,
      stateFilter: parsed.data.state_filter,
      districtFilter: parsed.data.district_filter,
    });

    if (!fetched.records.length) return NextResponse.json({ ok: false, status: "NO_DATA_AVAILABLE", rawTotal: fetched.rawTotal, skippedCount: fetched.skippedCount }, { status: 422 });

    const persisted = await upsertGovRecords(fetched.records, session.email);

    await recordAuditLog({
      actor: session.email,
      actor_role: session.role,
      action: "gov_data_synced",
      target_type: "gov_water_records",
      target_id: parsed.data.resource_id,
      details: {
        source_agency: parsed.data.source_agency,
        rawTotal: fetched.rawTotal,
        skippedCount: fetched.skippedCount,
        ...persisted,
      },
    });

    return NextResponse.json({
      ok: true,
      nextOffset: fetched.nextOffset,
      rawTotal: fetched.rawTotal,
      offset: fetched.offset,
      nextOffset: fetched.nextOffset,
      skippedCount: fetched.skippedCount,
      ...persisted,
    });
  } catch (err) {
    console.error("[/api/gov-data/sync] error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to sync data.gov.in dataset" },
      { status: 502 }
    );
  }
}
