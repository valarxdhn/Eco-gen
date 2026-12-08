import { NextResponse } from "next/server";
import { z } from "zod";
import { getStaffSession, recordAuditLog } from "@/lib/auth";
import { upsertOsmInfrastructure } from "@/lib/osmService";
import { isDemoDataMode } from "@/lib/supabase";

const OsmImportItemSchema = z.object({
  osm_id: z.number().int().positive(),
  osm_type: z.enum(["node", "way", "relation"]),
  name: z.string().max(300).default(""),
  infrastructure_type: z.enum([
    "water_well",
    "drinking_water",
    "water_tower",
    "reservoir",
    "spring",
    "waterway",
    "water_works",
    "storage_tank",
  ]),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  village: z.string().max(200).default(""),
  gram_panchayat: z.string().max(200).default(""),
  block: z.string().max(200).default(""),
  district: z.string().max(200).default(""),
  state: z.string().max(200).default(""),
  osm_tags: z.record(z.string(), z.unknown()).default({}),
  source: z.string().max(120).default("OpenStreetMap (Overpass API)"),
  retrieved_at: z.string().optional(),
});

const ImportOsmSchema = z.object({
  records: z.array(OsmImportItemSchema).min(1).max(2000),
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
      importedCount: 0,
      updatedCount: 0,
      totalStored: 4,
      message: "Demo infrastructure imports do not modify Supabase or OpenStreetMap.",
    }, { status: 201 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = ImportOsmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await upsertOsmInfrastructure(parsed.data.records);
    await recordAuditLog({
      actor: session.email,
      actor_role: session.role,
      action: "osm_infrastructure_imported",
      target_type: "osm_water_infrastructure",
      target_id: `${parsed.data.records[0]?.district || "custom"}`,
      details: result,
    });
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    console.error("[/api/osm/import] error:", err);
    return NextResponse.json(
      { error: "Failed to store OSM infrastructure records" },
      { status: 500 }
    );
  }
}
