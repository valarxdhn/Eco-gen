import { NextResponse } from "next/server";
import { z } from "zod";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import { isDemoDataMode, isSupabaseConfigured, requireAdminSupabaseClient } from "@/lib/supabase";
import { collectWqmisReport } from "@/lib/wqmisCollector";
import {
  recordWqmisSyncHistory,
  upsertWqmisRecords,
} from "@/lib/wqmisService";

const SyncSchema = z.object({
  reportType: z.enum(["WQ2", "WQ4", "WQ5"]).default("WQ2"),
  financialYear: z.string().min(4).max(15).default("2025-2026"),
  state: z.string().min(2).max(80).default("Karnataka"),
  district: z.string().max(80).optional().default(""),
  pType: z.enum(["6", "7", "8"]).default("7"),
  maxVillages: z.number().int().min(1).max(50).default(10),
  maxSamples: z.number().int().min(1).max(500).default(100),
  mode: z.enum(["manual", "scheduled"]).default("manual"),
});

export async function POST(request) {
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
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization") || "";
  const isCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

  const session = isCron
    ? { email: "cron-scheduler", role: "admin" }
    : await getStaffSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    // Allow empty body with defaults
  }

  const parsed = SyncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid sync parameters" }, { status: 400 });
  }

  const { reportType, financialYear, state, district, pType, maxVillages, maxSamples, mode } = parsed.data;

  try {
    let existingRecordIds = null;
    if (isSupabaseConfigured()) {
      const admin = requireAdminSupabaseClient();
      const { data: existingRows } = await admin
        .from("wqmis_normalized_records")
        .select("source_record_id")
        .eq("source", "JJM_WQMIS")
        .eq("report_type", reportType)
        .limit(5000);
      if (Array.isArray(existingRows) && existingRows.length > 0) {
        existingRecordIds = new Set(existingRows.map((row) => row.source_record_id));
      }
    }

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
    const persisted = await upsertWqmisRecords(
      collected.records,
      collected.failed,
      session.email
    );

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
      { error: err.message || "WQMIS synchronization failed" },
      { status: 502 }
    );
  }
}
