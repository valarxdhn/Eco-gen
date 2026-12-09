import { NextResponse } from "next/server";
import { listOsmInfrastructure } from "@/lib/osmService";
import { classifyDatabaseError } from "@/lib/supabase";
import { publicDistrict, publicPagination } from "@/lib/karnatakaScope";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const district = publicDistrict(searchParams);
    const infrastructureType = searchParams.get("type") || undefined;
    const { limit } = publicPagination(1, searchParams.get("limit") ?? 500, 500);

    const infrastructure = await listOsmInfrastructure({
      district,
      infrastructureType,
      limit,
      publicOnly: true,
    });

    return NextResponse.json({
      success: true,
      infrastructure: infrastructure.map(({ id, osm_id, osm_type, name, district, state, latitude, longitude,
        infrastructure_type, retrieved_at, source }) => ({
        id, osm_id, osm_type, name, district, state, latitude, longitude, infrastructure_type, retrieved_at, source,
      })),
      total: infrastructure.length,
      message:
        infrastructure.length === 0
          ? "No OSM water infrastructure records stored yet."
          : undefined,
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
