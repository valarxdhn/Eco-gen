import { NextResponse } from "next/server";
import { fetchWaterQualitySamples } from "@/lib/supabaseDataLayer";
import { isSupabaseAdminConfigured, isDemoDataMode, classifyDatabaseError } from "@/lib/supabase";
import { invalidPublicFilter, publicDateRange, publicDistrict, publicPagination } from "@/lib/karnatakaScope";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const sample = searchParams.get("sample");
    if (["district","block","village","sample","source","from","to","page","limit"].some(key=>searchParams.getAll(key).length>1)
      || (sample!==null && !/^[a-z0-9._:-]{1,150}$/i.test(sample)))
      throw invalidPublicFilter("Choose one valid value per filter.");
    const district = publicDistrict(searchParams);
    if (searchParams.get("report") === "local-wq2") {
      if (process.env.NODE_ENV !== "development" || !district) return NextResponse.json({error:"Local district preview required."},{status:404});
      const { readFlaggedVillageSamples } = await import("@/lib/localGroundwater");
      const report = readFlaggedVillageSamples(district);
      return report ? NextResponse.json(report,{headers:{"Cache-Control":"no-store"}}) :
        NextResponse.json({error:"Verified local snapshot unavailable."},{status:503});
    }
    const placesOnly = searchParams.get("report") === "local-places";
    if (placesOnly && !isDemoDataMode()) return NextResponse.json({error:"Local preview only."},{status:404});
    const { page, limit } = publicPagination(searchParams.get("page"), searchParams.get("limit"), 100);
    const sampleSource = searchParams.get("source") || undefined;
    if (sampleSource && !["laboratory", "ftk"].includes(sampleSource)) throw invalidPublicFilter("Unknown test method.");
    const block = searchParams.get("block")?.trim();
    const village = searchParams.get("village")?.trim();
    if ((block && !district) || (village && !block) ||
        [block, village].some(name => name && (name.length > 150 || name.includes("*")))) {
      throw invalidPublicFilter("Choose a district, then a taluk and village.");
    }
    const from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;
    publicDateRange(from, to);
    // Local public replay is explicitly provisioned, never a fallback for failed live requests.
    const replay = process.env.NODE_ENV === "development" && !isDemoDataMode() && !isSupabaseAdminConfigured();
    if (isDemoDataMode() || replay) {
      const { readDemoSamples } = await import("@/lib/localSampleCache");
      const snapshot = await readDemoSamples(replay);
      if (snapshot) {
        if (placesOnly) return NextResponse.json({places:snapshot.places});
        const { filterSnapshot } = await import("@/lib/sampleSnapshot");
        return NextResponse.json(filterSnapshot(snapshot.data,{page,limit,district,block,village,from,to,sample,sampleSource}));
      }
    }
    if (placesOnly) return NextResponse.json({places:[]});
    return NextResponse.json(await fetchWaterQualitySamples({ page, limit, district, block, village, from, to, sample, sampleSource, publicOnly: true }));
  } catch (error) {
    const classified = classifyDatabaseError(error);
    return NextResponse.json({ error: classified.message, errorCode: classified.errorCode }, { status: classified.status });
  }
}
