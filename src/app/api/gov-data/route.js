import { NextResponse } from "next/server";
import { listGovRecords } from "@/lib/dataService";
import { classifyDatabaseError } from "@/lib/supabase";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const agency = searchParams.get("agency") || undefined;
    const from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;
    const page = Number(searchParams.get("page")) || 1;
    const limit = Number(searchParams.get("limit")) || 25;

    const result = await listGovRecords({ agency, from, to, page, limit });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[/api/gov-data GET] error:", err);
    const classified = classifyDatabaseError(err);
    return NextResponse.json(
      { error: classified.message, errorCode: classified.errorCode },
      { status: classified.status }
    );
  }
}
