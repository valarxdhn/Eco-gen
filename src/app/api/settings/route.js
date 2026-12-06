import { NextResponse } from "next/server";
import { ThresholdSettingsSchema } from "@/lib/schemas";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import { getSettings, updateSettings } from "@/lib/dataService";

export async function GET() {
  const settings = await getSettings();
  return NextResponse.json({ settings });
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

  const parsed = ThresholdSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid threshold configuration", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const settings = await updateSettings(parsed.data, session.email);
  await recordAuditLog({
    actor: session.email,
    actor_role: session.role,
    action: "thresholds_updated",
    target_type: "threshold_settings",
    target_id: "1",
    details: parsed.data,
  });

  return NextResponse.json({ settings });
}
