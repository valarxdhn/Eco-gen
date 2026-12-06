import { NextResponse } from "next/server";
import { findCorrelatedIncidents } from "@/lib/correlation";
import {
  listAlerts,
  listDevices,
  listLabRecords,
  listReports,
} from "@/lib/dataService";

export async function GET() {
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

    return NextResponse.json({ correlations });
  } catch (err) {
    console.error("[/api/correlations] error:", err);
    return NextResponse.json(
      { error: "Failed to compute incident correlations" },
      { status: 500 }
    );
  }
}
