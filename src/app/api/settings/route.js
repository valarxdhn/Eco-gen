import { NextResponse } from "next/server";
import { ThresholdSettingsSchema } from "@/lib/schemas";
import { getAdminSession, recordAuditLog } from "@/lib/auth";
import { getSettings, updateSettings } from "@/lib/dataService";
import { classifyDatabaseError } from "@/lib/supabase";

export async function GET() {
  try {
    const settings = await getSettings();
    const publicSettings = settings && Object.fromEntries(
      Object.keys(ThresholdSettingsSchema.shape).map((key) => [key, settings[key]])
    );
    return NextResponse.json({ settings: publicSettings });
  } catch (error) {
    const classified = classifyDatabaseError(error);
    return NextResponse.json({ error: classified.message }, { status: classified.status });
  }
}

export async function PATCH(request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
