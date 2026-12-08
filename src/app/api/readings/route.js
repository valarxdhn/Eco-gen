import { NextResponse } from "next/server";
import { listGovRecords, listReadings } from "@/lib/dataService";
import { classifyDatabaseError, publicReadClient, isDemoDataMode } from "@/lib/supabase";
import { buildReadingsCsv } from "@/lib/csv";
import { getStaffSession } from "@/lib/auth";
import { isDemoDataMode } from "@/lib/supabase";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const internal = searchParams.get("scope") === "staff";
    if (internal && !(await getStaffSession())) {
      return NextResponse.json({ error: "Staff sign-in is required to view private telemetry." }, { status: 401 });
    }
    const canReadLive = internal || isDemoDataMode();
    const deviceId = searchParams.get("deviceId") || undefined;
    const source = searchParams.get("source") || "all"; // live | gov | all
    const preset = searchParams.get("preset") || undefined;
    let from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;

    if (from && Number.isNaN(Date.parse(from))) {
      return NextResponse.json(
        { success: false, errorCode: "invalid_filter", error: "Invalid 'from' date filter." },
        { status: 400 }
      );
    }
    if (to && Number.isNaN(Date.parse(to))) {
      return NextResponse.json(
        { success: false, errorCode: "invalid_filter", error: "Invalid 'to' date filter." },
        { status: 400 }
      );
    }
    if (from && to && Date.parse(from) > Date.parse(to)) {
      return NextResponse.json(
        { success: false, errorCode: "invalid_filter", error: "'from' date must be before 'to' date." },
        { status: 400 }
      );
    }

    if (!from && preset && preset !== "all") {
      const days = preset === "daily" ? 1 : preset === "weekly" ? 7 : 30;
      from = new Date(Date.now() - days * 86400 * 1000).toISOString();
    }

    const format = searchParams.get("format") || "json";
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = format === "csv" ? 500 : Math.min(200, Number(searchParams.get("limit")) || 25);

    if (!["all", "live", "gov"].includes(source) || !Number.isInteger(page) || !Number.isInteger(limit) || limit < 1) return NextResponse.json({ error: "Invalid source or pagination." }, { status: 400 });

    let combined = [];
    let total = 0;

    if (source === "live") {
      if (!canReadLive) return NextResponse.json({ readings: [], total: 0, access: "staff_only" });
      const liveRes = await listReadings({ deviceId, from, to, page, limit });
      combined = liveRes.readings;
      total = liveRes.total;
    } else if (source === "gov" || !canReadLive) {
      const govRes = await listGovRecords({ from, to, page, limit });
      combined = govRes.records;
      total = govRes.total;
    } else if (!isDemoDataMode()) {
      let query = publicReadClient().from("published_measurements").select("*", { count: "exact" })
        .order("recorded_at", { ascending: false }).order("data_source").order("id");
      if (from) query = query.gte("recorded_at", from);
      if (to) query = query.lte("recorded_at", to);
      if (deviceId) query = query.eq("device_id", deviceId);
      const start = (page - 1) * limit;
      const { data, count } = await query.range(start, start + limit - 1).throwOnError();
      combined = data;
      total = count;
    } else {
      const [liveRes, govRes] = await Promise.all([
        listReadings({ deviceId, from, to, page: 1, limit: 500 }),
        listGovRecords({ from, to, page: 1, limit: 500 }),
      ]);
      const allRows = [...liveRes.readings, ...govRes.records].sort(
        (a, b) =>
          Date.parse(b.recorded_at || b.sample_date) -
          Date.parse(a.recorded_at || a.sample_date)
      );
      total = allRows.length;
      const start = (page - 1) * limit;
      combined = allRows.slice(start, start + limit);
    }

    if (format === "csv") {
      const csv = buildReadingsCsv(combined);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Cache-Control": "private, no-store",
          "Content-Disposition": `attachment; filename="ecogene-water-data-${new Date()
            .toISOString()
            .slice(0, 10)}.csv"`,
        },
      });
    }

    const hasDeviceReadings = combined.some((r) => r.data_source === "LIVE_ESP32");

    return NextResponse.json({
      success: true,
      readings: combined,
      data: combined,
      total,
      page,
      limit,
      source,
      hasDeviceReadings,
      message:
        combined.length === 0
          ? "No telemetry readings available yet."
          : undefined,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("[/api/readings] error:", err);
    const classified = classifyDatabaseError(err);
    return NextResponse.json(
      {
        success: false,
        errorCode: classified.errorCode,
        error: classified.message,
      },
      { status: classified.status }
    );
  }
}
