import { NextResponse } from "next/server";
import { DeviceCreateSchema, DeviceUpdateSchema } from "@/lib/schemas";
import { getAdminSession, getStaffSession, recordAuditLog } from "@/lib/auth";
import { classifyDatabaseError, isDemoDataMode } from "@/lib/supabase";
import {
  createDeviceRecord,
  listDevices,
  updateDeviceRecord,
} from "@/lib/dataService";

export async function GET(request) {
  try {
    if (!isDemoDataMode()) {
      const { searchParams } = new URL(request.url);
      if (searchParams.get("scope") !== "staff") return NextResponse.json({ devices: [], access: "staff_only" });
      if (!(await getStaffSession())) {
        return NextResponse.json({ error: "Staff sign-in is required to view device details." }, { status: 401 });
      }
    }
    const devices = await listDevices();
    return NextResponse.json({ devices }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("[/api/devices GET] error:", err);
    const classified = classifyDatabaseError(err);
    return NextResponse.json({ error: classified.message }, { status: classified.status });
  }
}

export async function POST(request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = DeviceCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await createDeviceRecord(parsed.data);
    await recordAuditLog({
      actor: session.email,
      actor_role: session.role,
      action: "device_created",
      target_type: "device",
      target_id: parsed.data.device_id,
      details: { is_simulated: parsed.data.is_simulated },
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || "Failed to create device" },
      { status: 400 }
    );
  }
}

export async function PATCH(request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = DeviceUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid device update" }, { status: 400 });
  }

  const result = await updateDeviceRecord(parsed.data);
  if (!result) {
    return NextResponse.json({ error: "Device not found" }, { status: 404 });
  }

  await recordAuditLog({
    actor: session.email,
    actor_role: session.role,
    action: parsed.data.rotate_key ? "device_key_rotated" : "device_updated",
    target_type: "device",
    target_id: parsed.data.device_id,
    details: { status: parsed.data.status, rotate_key: Boolean(parsed.data.rotate_key) },
  });

  return NextResponse.json(result);
}
