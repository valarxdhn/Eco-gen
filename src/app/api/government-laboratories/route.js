import { NextResponse } from "next/server";
import { classifyDatabaseError, requireAdminSupabaseClient } from "@/lib/supabase";
import { fetchLatestGovernmentLabStatistics } from "@/lib/governmentLabDirectory";

export async function GET() {
  try {
    const result = await fetchLatestGovernmentLabStatistics(requireAdminSupabaseClient());
    return NextResponse.json(result);
  } catch (error) {
    const classified = classifyDatabaseError(error);
    return NextResponse.json({ error: classified.message }, { status: classified.status });
  }
}
