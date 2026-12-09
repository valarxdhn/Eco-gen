import { NextResponse } from "next/server";
import { z } from "zod";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import { classifyDatabaseError, isDemoDataMode, requireAdminSupabaseClient } from "@/lib/supabase";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { collectWqmisReport } from "@/lib/wqmisCollector";
import {
  recordWqmisSyncHistory,
  upsertWqmisRecords,
} from "@/lib/wqmisService";

const SyncSchema = z.object({
  reportType: z.enum(["WQ2", "WQ4", "WQ5"]).default("WQ2"),
  financialYear: z.string().regex(/^\d{4}-\d{4}$/)
    .refine(year => Number(year.slice(5)) === Number(year.slice(0, 4)) + 1).default(ACTIVE_WATER_SCOPE.financialYear),
  state: z.string().trim().min(2).max(80).default(ACTIVE_WATER_SCOPE.state),
  district: z.string().max(80).optional().default(""),
  pType: z.enum(["6", "7", "8"]).default("7"),
  maxVillages: z.number().int().min(1).max(50).default(10),
  maxSamples: z.number().int().min(1).max(500).default(100),
  mode: z.enum(["manual", "scheduled"]).default("manual"),
});

export async function POST(request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization") || "";
  const session = cronSecret && authHeader === `Bearer ${cronSecret}`
    ? { email: "cron-scheduler", role: "admin" }
    : await getStaffSession();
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
      status: "success",
      message: "Simulated WQMIS sync completed in Demo Mode. No external request or database write occurred.",
      recordsFetched: 4,
      recordsImported: 0,
      duplicateCount: 0,
      failedCount: 0,
    });
  }
  let body;
  try {
    const text = await request.text();
    body = text.trim() ? JSON.parse(text) : {};
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = SyncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid sync parameters" }, { status: 400 });
  }

  const { reportType, financialYear, state, district, pType, maxVillages, maxSamples, mode } = parsed.data;

  try {
    const admin = requireAdminSupabaseClient();
    const { data: existingRows, error } = await admin
      .from("wqmis_normalized_records")
      .select("source_record_id")
      .eq("source", "JJM_WQMIS")
      .eq("report_type", reportType)
      .eq("financial_year", financialYear)
      .order("source_record_id")
      .limit(1000);
    if (error) throw error;
    const existingRecordIds = new Set((existingRows || []).map(row => row.source_record_id));

    const collected = await collectWqmisReport({
      reportType,
      financialYear,
      state,
      district,
      pType,
      maxVillages,
      maxSamples,
      existingRecordIds,
    });
    const persisted = collected.records.length || collected.failed.length
      ? await upsertWqmisRecords(collected.records, collected.failed)
      : { importedCount: 0, duplicateCount: 0, failedCount: 0 };

    const history = await recordWqmisSyncHistory({
      report_type: reportType,
      state,
      district,
      mode: "portal_" + mode,
      status: collected.failed.length && collected.status === "success" ? "partial" : collected.status,
      records_fetched: collected.records.length,
      records_imported: persisted.importedCount,
      duplicates_skipped: persisted.duplicateCount,
      failed_count: persisted.failedCount,
      error_message: collected.status !== "success" ? collected.message : "",
      triggered_by: session.email,
    });

    await recordAuditLog({
      actor: session.email,
      actor_role: session.role,
      action: "wqmis_sync",
      target_type: "wqmis_normalized_records",
      target_id: `${reportType}:${state}:${financialYear}`,
      details: {
        status: collected.status,
        failureReason: collected.failureReason,
        districtsDiscovered: collected.districtsDiscovered,
        ...persisted,
      },
    });

    return NextResponse.json({
      ok: collected.status === "success" && collected.failed.length === 0,
      status: collected.status,
      failureReason: collected.failureReason,
      financialYear,
      districtsDiscovered: collected.districtsDiscovered ?? 0,
      message: collected.message,
      pageUrl: collected.pageUrl,
      recordsFetched: collected.records.length,
      ...persisted,
      history,
    });
  } catch (err) {
    const classified = classifyDatabaseError(err);
    if (classified.errorCode === "supabase_auth_error") {
      return NextResponse.json({ error: classified.message, errorCode: classified.errorCode }, { status: classified.status });
    }
    try {
      await recordWqmisSyncHistory({
        report_type: reportType,
        state,
        district,
        mode: "portal_" + mode,
        status: "failed",
        records_fetched: 0,
        records_imported: 0,
        duplicates_skipped: 0,
        failed_count: 0,
        error_message: err.message || "WQMIS portal request failed",
        triggered_by: session.email,
      });
    } catch (historyErr) {
      console.error("[/api/wqmis/sync] failed to record sync history:", historyErr);
    }
    return NextResponse.json(
      { error: "WQMIS synchronization could not be completed." },
      { status: 502 }
    );
  }
}
