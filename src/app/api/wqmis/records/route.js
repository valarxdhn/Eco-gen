import { NextResponse } from "next/server";
import { listWqmisRecords, listWqmisSyncHistory } from "@/lib/wqmisService";
import { classifyDatabaseError } from "@/lib/supabase";
import { publicWqmisSync } from "@/lib/publicDataPolicy";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const data = await listWqmisRecords({
        publicOnly: true,
        state: searchParams.get("state") || undefined,
        district: searchParams.get("district") || undefined,
        block: searchParams.get("block") || undefined,
        gramPanchayat: searchParams.get("gramPanchayat") || undefined,
        village: searchParams.get("village") || undefined,
        parameter: searchParams.get("parameter") || undefined,
        reportType: searchParams.get("reportType") || undefined,
        from: searchParams.get("from") || undefined,
        to: searchParams.get("to") || undefined,
        page: Number(searchParams.get("page")) || 1,
        limit: Number(searchParams.get("limit")) || 25,
      });

    let lastSync = null;
    try {
      const history = await listWqmisSyncHistory(5);
      lastSync = publicWqmisSync(history.find((entry) => entry.status === "success" || entry.status === "partial"));
    } catch (historyErr) {
      console.warn(
        "[/api/wqmis/records] sync history unavailable:",
        historyErr?.message || historyErr
      );
    }

    return NextResponse.json({
      ...data,
      lastSync,
    });
  } catch (err) {
    console.error("[/api/wqmis/records] error:", err);
    const classified = classifyDatabaseError(err);
    return NextResponse.json({ error: classified.message, errorCode: classified.errorCode }, { status: classified.status });
  }
}
