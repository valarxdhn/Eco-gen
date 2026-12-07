import { NextResponse } from "next/server";
import { requireAdminSupabaseClient } from "@/lib/supabase";
import { groundwaterDatasets, groundwaterSourceLink, NWDP_SOURCE } from "@/lib/nwdpGroundwater";

const MAX_OBSERVATIONS = 1000;
const STATION = "station:locations(id,station_name,state,district,latitude,longitude)";

export async function GET(request) {
  try {
    const db = requireAdminSupabaseClient();
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(6500)]);
    const [levels, quality, sync] = await Promise.all([
      db.from("groundwater_level_observations")
        .select(`id,observed_at,measured_value,unit,${STATION}`, { count: "exact" })
        .eq("dataset_id", groundwaterDatasets.level.id)
        .order("observed_at", { ascending: false }).order("id").limit(MAX_OBSERVATIONS).abortSignal(signal),
      db.from("water_quality_samples")
        .select(`id,sample_collection_date,${STATION},parameters:water_quality_parameters(parameter_name,measured_value,unit)`, { count: "exact" })
        .eq("source", NWDP_SOURCE).like("source_record_id", `${groundwaterDatasets.quality.id}:%`)
        .order("sample_collection_date", { ascending: false, nullsFirst: false }).order("id")
        .limit(MAX_OBSERVATIONS).abortSignal(signal),
      db.from("sync_logs").select("report_type,completed_at,status")
        .eq("source_portal", "NWDP").in("status", ["success", "partial"])
        .order("completed_at", { ascending: false }).limit(1).maybeSingle().abortSignal(signal),
    ]);
    if (levels.error && quality.error) throw new Error("Groundwater reads failed.");
    return NextResponse.json({
      levels: levels.error ? null : levels.data,
      quality: quality.error ? null : quality.data,
      levelTotal: levels.error ? null : levels.count,
      qualityTotal: quality.error ? null : quality.count,
      lastSync: sync.data?.completed_at ?? null,
      sources: Object.fromEntries(Object.entries(groundwaterDatasets).map(([kind, source]) =>
        [kind, { title: source.title, link: groundwaterSourceLink(kind) }]
      )),
    });
  } catch {
    return NextResponse.json({ error: "Published groundwater data could not be loaded." }, { status: 503 });
  }
}
