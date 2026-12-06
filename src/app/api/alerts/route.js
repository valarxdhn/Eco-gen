import { NextResponse } from "next/server";
import { AlertUpdateSchema } from "@/lib/schemas";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import { listAlerts, updateAlertStatus } from "@/lib/dataService";
import { classifyDatabaseError } from "@/lib/supabase";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;
    const limit = Math.min(200, Number(searchParams.get("limit")) || 50);
    const alerts = await listAlerts({ status, limit });
    return NextResponse.json({ success: true, alerts });
  } catch (err) {
    console.error("[/api/alerts GET] error:", err);
    const classified = classifyDatabaseError(err);
    return NextResponse.json(
      { success: false, errorCode: classified.errorCode, error: classified.message },
      { status: classified.status }
    );
  }
}

export async function PATCH(request) {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = AlertUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid alert update payload" }, { status: 400 });
  }

  const updated = await updateAlertStatus(parsed.data.id, parsed.data.status, session.email);
  if (!updated) {
    return NextResponse.json({ error: "Alert not found" }, { status: 404 });
  }

  await recordAuditLog({
    actor: session.email,
    actor_role: session.role,
    action: `alert_${parsed.data.status}`,
    target_type: "alert",
    target_id: parsed.data.id,
    details: { status: parsed.data.status },
  });

  return NextResponse.json({ alert: updated });
}
