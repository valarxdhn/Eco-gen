import { NextResponse } from "next/server";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import { isDemoDataMode, requireAdminSupabaseClient } from "@/lib/supabase";
import { fetchGovernmentLabDataset, persistGovernmentLabDataset } from "@/lib/governmentLabDirectory";

export async function POST() {
  if (isDemoDataMode()) return NextResponse.json({ error: "Government synchronization requires live mode." }, { status: 403 });
  const session = await getStaffSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!process.env.DATA_GOV_IN_API_KEY) {
    return NextResponse.json({ error: "DATA_GOV_IN_API_KEY is not configured on the server." }, { status: 503 });
  }

  try {
    const dataset = await fetchGovernmentLabDataset();
    const result = await persistGovernmentLabDataset(requireAdminSupabaseClient(), dataset);
    await recordAuditLog({
      actor: session.email,
      actor_role: session.role,
      action: "government_laboratory_dataset_synced",
      target_type: "government_lab_statistics",
      target_id: result.syncId,
      details: {
        resource_id: dataset.resourceId,
        api_record_count: result.apiRecordCount,
        state_record_count: result.stateRecordCount,
        summary_rows_count: result.summaryRowsCount,
        inserted_count: result.insertedCount,
        updated_count: result.updatedCount,
        duplicate_count: result.duplicateCount,
        rejected_count: result.rejectedCount,
      },
    });
    return NextResponse.json({ ok: result.status === "success", ...result }, { status: result.status === "success" ? 200 : 207 });
  } catch (error) {
    console.error("[/api/government-laboratories/sync] error:", error);
    return NextResponse.json({ error: error.message || "Government laboratory sync failed." }, { status: 502 });
  }
}
