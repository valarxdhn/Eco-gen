import { NextResponse } from "next/server";
import { fetchWaterQualitySamples } from "@/lib/supabaseDataLayer";
import { classifyDatabaseError } from "@/lib/supabase";
import { invalidPublicFilter, publicDateRange, publicDistrict, publicPagination } from "@/lib/karnatakaScope";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const district = publicDistrict(searchParams);
    if (searchParams.get("report") === "local-wq2") {
      if (process.env.NODE_ENV !== "development" || !district) return NextResponse.json({error:"Local district preview required."},{status:404});
      const { readFlaggedVillageSamples } = await import("@/lib/localGroundwater");
      const report = readFlaggedVillageSamples(district);
      return report ? NextResponse.json(report,{headers:{"Cache-Control":"no-store"}}) :
        NextResponse.json({error:"Verified local snapshot unavailable."},{status:503});
    }
    const { page, limit } = publicPagination(searchParams.get("page"), searchParams.get("limit"), 100);
    const sampleSource = searchParams.get("source") || undefined;
    if (sampleSource && !["laboratory", "ftk"].includes(sampleSource)) throw invalidPublicFilter("Unknown test method.");
    const from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;
    publicDateRange(from, to);
    return NextResponse.json(await fetchWaterQualitySamples({ page, limit, district, from, to, sampleSource, publicOnly: true }));
  } catch (error) {
    const classified = classifyDatabaseError(error);
    return NextResponse.json({ error: classified.message, errorCode: classified.errorCode }, { status: classified.status });
  }
}
