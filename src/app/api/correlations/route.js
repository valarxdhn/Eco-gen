import { NextResponse } from "next/server";
import { getStaffSession } from "@/lib/auth";
import { findCorrelatedIncidents } from "@/lib/correlation";
import {
  listAlerts,
  listDevices,
  listLabRecords,
  listReports,
} from "@/lib/dataService";

export async function GET() {
  if (!(await getStaffSession())) {
    return NextResponse.json({ error: "Staff sign-in is required to view internal incident correlations." }, { status: 401 });
  }
  try {
    const [reports, alerts, devices, labRecords] = await Promise.all([
      listReports(),
      listAlerts({ limit: 100 }),
      listDevices(),
      listLabRecords(),
    ]);

    const correlations = findCorrelatedIncidents({
      reports,
      alerts,
      devices,
      labRecords,
      windowHours: 48,
    });

    return NextResponse.json({ correlations }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("[/api/correlations] error:", err);
    return NextResponse.json(
      { error: "Failed to compute incident correlations" },
      { status: 500 }
    );
  }
}
