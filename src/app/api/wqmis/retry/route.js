import { NextResponse } from "next/server";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import { retryFailedWqmisImports } from "@/lib/wqmisService";

export async function POST() {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
  }

  try {
    const result = await retryFailedWqmisImports();
    await recordAuditLog({
      actor: session.email,
      actor_role: session.role,
      action: "wqmis_retry_failed",
      target_type: "wqmis_failed_imports",
      target_id: "batch",
      details: result,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[/api/wqmis/retry] error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to retry WQMIS imports" },
      { status: 500 }
    );
  }
}
