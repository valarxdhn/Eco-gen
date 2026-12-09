import { NextResponse } from "next/server";
import { listWqmisRecords } from "@/lib/wqmisService";
import { classifyDatabaseError } from "@/lib/supabase";
import { publicDistrict } from "@/lib/karnatakaScope";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const data = await listWqmisRecords({
        publicOnly: true,
        district: publicDistrict(searchParams),
        block: searchParams.get("block") || undefined,
        gramPanchayat: searchParams.get("gramPanchayat") || undefined,
        village: searchParams.get("village") || undefined,
        parameter: searchParams.get("parameter") || undefined,
        reportType: searchParams.get("reportType") || undefined,
        from: searchParams.get("from") || undefined,
        to: searchParams.get("to") || undefined,
        page: searchParams.get("page") ?? undefined,
        limit: searchParams.get("limit") ?? undefined,
      });

    return NextResponse.json(data);
  } catch (err) {
    console.error("[/api/wqmis/records] error:", err);
    const classified = classifyDatabaseError(err);
    return NextResponse.json({ error: classified.message, errorCode: classified.errorCode }, { status: classified.status });
  }
}
