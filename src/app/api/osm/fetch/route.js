import { NextResponse } from "next/server";
import { z } from "zod";
import { getStaffSession } from "@/lib/auth";
import { fetchOverpassInfrastructure } from "@/lib/overpassClient";
import { isDemoDataMode } from "@/lib/supabase";

const FetchOsmSchema = z.object({
  bbox: z.array(z.number().finite()).length(4),
  categories: z.array(z.string()).default([]),
  state: z.string().max(100).default(""),
  district: z.string().max(100).default(""),
});

export async function POST(request) {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
  }

  if (isDemoDataMode()) {
    return NextResponse.json({
      ok: true,
      demoActivity: true,
      rawCount: 0,
      validCount: 0,
      invalidCount: 0,
      fromCache: false,
      endpoint: null,
      records: [],
      message: "Demo Mode uses centralized demo infrastructure. No Overpass request was made.",
    });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = FetchOsmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bounding box or category selection", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await fetchOverpassInfrastructure(parsed.data);
    return NextResponse.json({
      ok: true,
      rawCount: result.rawCount,
      validCount: result.records.length,
      invalidCount: result.invalid.length,
      fromCache: result.fromCache,
      endpoint: result.endpoint,
      records: result.records,
      invalid: result.invalid.slice(0, 20),
    });
  } catch (err) {
    console.error("[/api/osm/fetch] error:", err);
    return NextResponse.json(
      { error: err.message || "Overpass API request failed" },
      { status: 502 }
    );
  }
}
