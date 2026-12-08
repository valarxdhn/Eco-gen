import { NextResponse } from "next/server";
import { listOsmInfrastructure, matchOsmWithWqmis } from "@/lib/osmService";
import { classifyDatabaseError } from "@/lib/supabase";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const state = searchParams.get("state") || undefined;
    const district = searchParams.get("district") || undefined;
    const infrastructureType = searchParams.get("type") || undefined;
    const limit = Number(searchParams.get("limit")) || 500;

    const infrastructure = await listOsmInfrastructure({
      state,
      district,
      infrastructureType,
      limit,
    });

    let wqmisCorrelation = { matchedPairs: [], unmatchedWqmis: [], osmCount: infrastructure.length };
    let correlationUnavailable = false;
    try {
      wqmisCorrelation = await matchOsmWithWqmis({ state, district });
    } catch {
      correlationUnavailable = true;
    }

    return NextResponse.json({
      success: true,
      infrastructure: infrastructure.map(({ osm_tags, ...row }) => ({
        ...row,
        osm_tags: Object.fromEntries(
          Object.entries(osm_tags || {}).filter(([key]) => ["man_made", "amenity", "water", "drinking_water", "operational_status"].includes(key))
        ),
      })),
      total: infrastructure.length,
      message:
        infrastructure.length === 0
          ? "No OSM water infrastructure records stored yet."
          : undefined,
      wqmisCorrelation,
      correlationUnavailable,
    });
  } catch (err) {
    console.error("[/api/osm/infrastructure] error:", err);
    const classified = classifyDatabaseError(err);
    return NextResponse.json(
      {
        success: false,
        errorCode: classified.errorCode,
        error: classified.message,
      },
      { status: classified.status }
    );
  }
}
