import { NextResponse } from "next/server";
import { getStaffSession } from "@/lib/auth";
import { listAuditLogs } from "@/lib/dataService";

export async function GET() {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const logs = await listAuditLogs(100);
  return NextResponse.json({ logs });
}
