import { NextResponse } from "next/server";
import { listWqmisRecords, listWqmisSyncHistory } from "@/lib/wqmisService";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const data = await listWqmisRecords({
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
      lastSync = history[0] || null;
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
    return NextResponse.json(
      { error: err?.message || "Failed to load WQMIS records" },
      { status: 500 }
    );
  }
}
