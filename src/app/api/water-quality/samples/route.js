import { NextResponse } from "next/server";
import { fetchWaterQualitySamples } from "@/lib/supabaseDataLayer";
import { classifyDatabaseError } from "@/lib/supabase";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 25));
    const sampleSource = searchParams.get("source") || undefined;
    const contaminationStatus = searchParams.get("status") || undefined;
    return NextResponse.json(await fetchWaterQualitySamples({ page, limit, sampleSource, contaminationStatus, publicOnly: true }));
  } catch (error) {
    const classified = classifyDatabaseError(error);
    return NextResponse.json({ error: classified.message, errorCode: classified.errorCode }, { status: classified.status });
  }
}
