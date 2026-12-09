import { NextResponse } from "next/server";
import { classifyDatabaseError, requireAdminSupabaseClient } from "@/lib/supabase";
import { fetchLatestGovernmentLabStatistics } from "@/lib/governmentLabDirectory";
import { ACTIVE_WATER_SCOPE, publicDistrict } from "@/lib/karnatakaScope";

export async function GET(request) {
  try {
    if (publicDistrict(new URL(request.url).searchParams)) {
      return NextResponse.json({ error: "This laboratory report covers Karnataka at state level." }, { status: 400 });
    }
    const result = await fetchLatestGovernmentLabStatistics(requireAdminSupabaseClient(), { state: ACTIVE_WATER_SCOPE.state });
    return NextResponse.json(result);
  } catch (error) {
    const classified = classifyDatabaseError(error);
    return NextResponse.json({ error: classified.message }, { status: classified.status });
  }
}
