import { NextResponse } from "next/server";
import { requireAdminSupabaseClient } from "@/lib/supabase";
import { groundwaterDatasets, groundwaterSourceLink, levelResources, NWDP_SOURCE } from "@/lib/nwdpGroundwater";
import { publicDistrict } from "@/lib/karnatakaScope";

import {readGroundwaterSeries,readRecentGroundwater,recentLevelPage} from "./groundwaterReads.js";
import {groundwaterScope,locateObservation} from "./groundwaterDistrict.js";

const MAX_OBSERVATIONS = 1000;
const STATION = "station:locations!inner(id,station_name,state,district,block,village,latitude,longitude)";

export async function groundwaterResponse(request, allowLocal=false) {
  try {
    const params = new URL(request.url).searchParams;
    const district = publicDistrict(params);
    const block = params.get("block")?.trim();
    const village = params.get("village")?.trim();
    if (((block || village) && !district) || (village && !block)) return NextResponse.json({error:"Choose a district first."},{status:400});
    if ([block,village].some(value=>value && (value.length>150 || value.includes("*")))) return NextResponse.json({error:"Invalid groundwater location."},{status:400});
    function scope(query) {
      query = groundwaterScope(query,district,block);
      if (village) query = query.ilike("station.village", village.replace(/[\\%_]/g, "\\$&"));
      return query;
    }
    const dataset = params.get("dataset");
    if (dataset !== null && !["level","quality"].includes(dataset))
      return NextResponse.json({error:"Unknown groundwater dataset."}, {status:400});
    const limit = params.get("summary")==="1" ? 1 : MAX_OBSERVATIONS;
    // Only the statewide map opts into a count-free first page. Default API callers
    // and district/village filters continue to get an exact count in one response.
    const recent=!district && limit===MAX_OBSERVATIONS && params.get("recent")==="1";
    const options=recent ? {} : {count:"exact"};
    const headers = {"Cache-Control":"private, max-age=45"};
    if (allowLocal && process.env.NODE_ENV === "development") {
      const { readLocalGroundwater } = await import("@/lib/localGroundwater");
      const staged = readLocalGroundwater(district, limit, dataset, block, village);
      if (staged) return NextResponse.json(staged, {headers});
    }
    const db = requireAdminSupabaseClient();
    if(!district && allowLocal && process.env.NODE_ENV==="production"){
      headers["Vercel-CDN-Cache-Control"]="public, s-maxage=180, stale-while-revalidate=60";
    }
    const area=[district,block||null,village||null];
    const read=recent ? readRecentGroundwater : readGroundwaterSeries;
    function loadLevels(signal) {
      const ids=levelResources.map(resource=>resource.id);
      function query(resources,size) {
        const rows=db.from("groundwater_level_observations")
          .select(`id,dataset_id,observed_at,measured_value,unit,${STATION}`,options)
          .not("measured_value","is",null);
        const filtered=resources.length===1 ? rows.eq("dataset_id",resources[0]) : rows.in("dataset_id",resources);
        return scope(filtered).order("observed_at",{ascending:false}).order("id").limit(size).abortSignal(signal);
      }
      return recent ? recentLevelPage(ids,limit,query) : query(ids,limit);
    }
    const [levels, quality] = await Promise.all([
      dataset === "quality" ? null : read(area,"level",limit,loadLevels),
      dataset === "level" ? null : read(area,"quality",limit,signal=>scope(db.from("water_quality_samples")
        .select(`id,sample_collection_date,${STATION},parameters:water_quality_parameters!inner(parameter_name,measured_value,unit)`, options)
        .eq("source", NWDP_SOURCE).like("source_record_id", `${groundwaterDatasets.quality.id}:%`)
        .not("parameters.measured_value", "is", null))
        .order("sample_collection_date", { ascending: false, nullsFirst: false }).order("id")
        .limit(limit).abortSignal(signal)),
    ]);
    if ((!levels || levels.error) && (!quality || quality.error)) throw new Error("Groundwater reads failed.");
    return NextResponse.json({
      levels: levels?.error ? null : levels?.data?.map(locateObservation),
      quality: quality?.error ? null : quality?.data?.map(locateObservation),
      levelTotal: levels?.error ? null : levels?.count,
      qualityTotal: quality?.error ? null : quality?.count,
      ...(recent && {recent:true}),
      lastSync: null,
      sources: Object.fromEntries(Object.entries(groundwaterDatasets).map(([kind, source]) =>
        [kind, { title: source.title, link: groundwaterSourceLink(kind),
        ...(kind==="level" && {resources:levelResources.map(r=>({id:r.id,title:r.title,link:groundwaterSourceLink(kind,r)}))}) }]
      )),
    }, {headers: levels?.error || quality?.error ? {"Cache-Control":"no-store"} : headers});
  } catch (error) {
    if (error.code === "ECOGENE_PUBLIC_FILTER") return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: "Published groundwater data could not be loaded." }, { status: 503 });
  }
}
