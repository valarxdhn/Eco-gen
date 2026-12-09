import { NextResponse } from "next/server";
import { requireAdminSupabaseClient } from "@/lib/supabase";
import { groundwaterDatasets, groundwaterSourceLink, NWDP_SOURCE } from "@/lib/nwdpGroundwater";
import { publicDistrict, scopeKarnatakaQuery } from "@/lib/karnatakaScope";

const MAX_OBSERVATIONS = 1000;
const STATION = "station:locations!inner(id,station_name,state,district,latitude,longitude)";

export async function GET(request) {
  try {
    const params = new URL(request.url).searchParams;
    const district = publicDistrict(params);
    const dataset = params.get("dataset");
    if (dataset !== null && !["level","quality"].includes(dataset))
      return NextResponse.json({error:"Unknown groundwater dataset."}, {status:400});
    const headers = {"Cache-Control":"private, max-age=45"};
    if (process.env.NODE_ENV === "development") {
      const { readLocalGroundwater } = await import("@/lib/localGroundwater");
      const staged = readLocalGroundwater(district, MAX_OBSERVATIONS, dataset);
      if (staged) return NextResponse.json(staged, {headers});
    }
    const db = requireAdminSupabaseClient();
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(6500)]);
    const [levels, quality] = await Promise.all([
      dataset === "quality" ? null : scopeKarnatakaQuery(db.from("groundwater_level_observations")
        .select(`id,observed_at,measured_value,unit,${STATION}`, { count: "exact" })
        .eq("dataset_id", groundwaterDatasets.level.id).not("measured_value", "is", null), { district, relation: "station" })
        .order("observed_at", { ascending: false }).order("id").limit(MAX_OBSERVATIONS).abortSignal(signal),
      dataset === "level" ? null : scopeKarnatakaQuery(db.from("water_quality_samples")
        .select(`id,sample_collection_date,${STATION},parameters:water_quality_parameters!inner(parameter_name,measured_value,unit)`, { count: "exact" })
        .eq("source", NWDP_SOURCE).like("source_record_id", `${groundwaterDatasets.quality.id}:%`)
        .not("parameters.measured_value", "is", null), { district, relation: "station" })
        .order("sample_collection_date", { ascending: false, nullsFirst: false }).order("id")
        .limit(MAX_OBSERVATIONS).abortSignal(signal),
    ]);
    if ((!levels || levels.error) && (!quality || quality.error)) throw new Error("Groundwater reads failed.");
    return NextResponse.json({
      levels: levels?.error ? null : levels?.data,
      quality: quality?.error ? null : quality?.data,
      levelTotal: levels?.error ? null : levels?.count,
      qualityTotal: quality?.error ? null : quality?.count,
      lastSync: null,
      sources: Object.fromEntries(Object.entries(groundwaterDatasets).map(([kind, source]) =>
        [kind, { title: source.title, link: groundwaterSourceLink(kind) }]
      )),
    }, {headers: levels?.error || quality?.error ? {"Cache-Control":"no-store"} : headers});
  } catch (error) {
    if (error.code === "ECOGENE_PUBLIC_FILTER") return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: "Published groundwater data could not be loaded." }, { status: 503 });
  }
}
