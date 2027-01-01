import { NextResponse } from "next/server";
import { osmInfrastructurePage } from "@/lib/osmService";
import { classifyDatabaseError } from "@/lib/supabase";
import { publicDistrict, publicPagination } from "@/lib/karnatakaScope";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const district = publicDistrict(searchParams);
    const infrastructureType = searchParams.get("type") || undefined;
    const { page, limit } = publicPagination(searchParams.get("page"), searchParams.get("limit") ?? 500, 500);

    const { infrastructure, total } = await osmInfrastructurePage({
      page,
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
      total, page, limit,
      message:
        total === 0
          ? "No OSM water infrastructure records match this selection."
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
