import { NextResponse } from "next/server";
import { listGovRecords } from "@/lib/dataService";
import { classifyDatabaseError } from "@/lib/supabase";
import { elapsedMs, logPerformance, startTimer } from "@/lib/performance";

export async function GET(request) {
  const startedAt = startTimer();
  try {
    const { searchParams } = new URL(request.url);
    const agency = searchParams.get("agency") || undefined;
    const from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;
    const page = Number(searchParams.get("page")) || 1;
    const limit = Number(searchParams.get("limit")) || 25;

    const result = await listGovRecords({ agency, from, to, page, limit });
    logPerformance("api_route", { route: "/api/gov-data", status: "ok", duration_ms: elapsedMs(startedAt), records: result.total });
    return NextResponse.json(result);
  } catch (err) {
    logPerformance("api_route", { route: "/api/gov-data", status: "error", duration_ms: elapsedMs(startedAt) });
    console.error("[/api/gov-data GET] error:", err);
    const classified = classifyDatabaseError(err);
    return NextResponse.json(
      { error: classified.message, errorCode: classified.errorCode },
      { status: classified.status }
    );
  }
}
