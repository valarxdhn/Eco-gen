import { NextResponse } from "next/server";
import { AlertUpdateSchema } from "@/lib/schemas";
import { getAdminSession, getStaffSession, recordAuditLog } from "@/lib/auth";
import { listAlerts, listPublishedAlerts, updateAlertStatus } from "@/lib/dataService";
import { classifyDatabaseError } from "@/lib/supabase";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;
    const limit = Math.max(1, Math.min(200, Math.trunc(Number(searchParams.get("limit"))) || 50));
    const internal = searchParams.get("scope") === "staff";
    if (internal && !(await getStaffSession())) {
      return NextResponse.json({ error: "Staff sign-in is required to view internal alerts." }, { status: 401 });
    }
    const alerts = await (internal ? listAlerts : listPublishedAlerts)({ status, limit });
    return NextResponse.json({ success: true, alerts }, { headers: { "Cache-Control": "private, no-store" } });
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
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Only administrators can update alerts." }, { status: 403 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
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

  const updated = await updateAlertStatus(parsed.data.id, parsed.data.status, session.email, parsed.data.publicly_approved);
  if (!updated) {
    return NextResponse.json({ error: "Alert not found" }, { status: 404 });
  }

  await recordAuditLog({
    actor: session.email,
    actor_role: session.role,
    action: `alert_${parsed.data.status}`,
    target_type: "alert",
    target_id: parsed.data.id,
    details: { status: parsed.data.status, publicly_approved: parsed.data.publicly_approved },
  });

  return NextResponse.json({ alert: updated });
}
