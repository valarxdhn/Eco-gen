import crypto from "node:crypto";
import { requireAdminSupabaseClient, isSupabaseConfigured, isDemoDataMode } from "./supabase.js";
import { getDemoStore, saveDemoStore } from "./demoStore.js";
import { listWqmisRecords } from "./wqmisService.js";
import { demoInfrastructure } from "../data/demo/index.js";

export async function upsertOsmInfrastructure(records = []) {
  if (isDemoDataMode()) {
    let importedCount = 0;
    let updatedCount = 0;
    for (const record of records) {
      const idx = demoInfrastructure.findIndex(
        (item) => item.osm_type === record.osm_type && Number(item.osm_id) === Number(record.osm_id)
      );
      if (idx >= 0) {
        demoInfrastructure[idx] = {
          ...demoInfrastructure[idx],
          ...record,
          last_updated_at: new Date().toISOString(),
          is_demo: true,
          source_type: "demo",
          verification_status: "simulated",
        };
        updatedCount++;
      } else {
        demoInfrastructure.unshift({
          ...record,
          id: `osm-demo-${record.osm_type}-${record.osm_id}`,
          source: "Demo infrastructure dataset — not OpenStreetMap",
          is_demo: true,
          source_type: "demo",
          verification_status: "simulated",
        });
        importedCount++;
      }
    }
    return {
      importedCount,
      updatedCount,
      totalStored: demoInfrastructure.length,
      demoActivity: true,
      message: "Demo infrastructure is not written to Supabase or OSM.",
    };
  }
  if (!Array.isArray(records) || records.length === 0) {
    return { importedCount: 0, updatedCount: 0, totalStored: 0 };
  }

  const nowIso = new Date().toISOString();
  let importedCount = 0;
  let updatedCount = 0;

  if (isSupabaseConfigured()) {
    const admin = requireAdminSupabaseClient();
    const batch = records.map((r) => ({
      id: crypto.randomUUID(),
      osm_id: Number(r.osm_id),
      osm_type: r.osm_type,
      name: r.name || "",
      infrastructure_type: r.infrastructure_type,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      village: r.village || "",
      gram_panchayat: r.gram_panchayat || "",
      block: r.block || "",
      district: r.district || "",
      state: r.state || "",
      osm_tags: r.osm_tags || {},
      source: r.source || "OpenStreetMap (Overpass API)",
      retrieved_at: r.retrieved_at || nowIso,
      last_updated_at: nowIso,
    }));

    // Chunk upserts in batches of 500 for large datasets
    for (let i = 0; i < batch.length; i += 500) {
      const slice = batch.slice(i, i + 500);
      const { data, error } = await admin
        .from("osm_water_infrastructure")
        .upsert(slice, { onConflict: "osm_type,osm_id" })
        .select("id");
      if (error) throw error;
      importedCount += data ? data.length : slice.length;
    }

    const { count } = await admin
      .from("osm_water_infrastructure")
      .select("id", { count: "exact", head: true });
    return { importedCount, updatedCount: 0, totalStored: count || importedCount };
  }

  const store = getDemoStore();
  if (!store.osmInfrastructure) store.osmInfrastructure = [];

  for (const r of records) {
    const idx = store.osmInfrastructure.findIndex(
      (x) => x.osm_type === r.osm_type && Number(x.osm_id) === Number(r.osm_id)
    );
    if (idx !== -1) {
      store.osmInfrastructure[idx] = {
        ...store.osmInfrastructure[idx],
        ...r,
        last_updated_at: nowIso,
      };
      updatedCount++;
    } else {
      store.osmInfrastructure.unshift({
        id: crypto.randomUUID(),
        ...r,
        last_updated_at: nowIso,
      });
      importedCount++;
    }
  }

  saveDemoStore();
  return {
    importedCount,
    updatedCount,
    totalStored: store.osmInfrastructure.length,
  };
}

export async function listOsmInfrastructure(options) {
  return (await osmInfrastructurePage(options)).infrastructure;
}

export async function osmInfrastructurePage({
  page = 1,
  state,
  district,
  infrastructureType,
  limit = 500,
  publicOnly = false,
} = {}) {
  const size = Math.min(2000, Number(limit) || 500);
  const start = (page - 1) * size;
  if (isDemoDataMode()) {
    let rows = [...demoInfrastructure];
    if (publicOnly) rows = rows.filter(row => inKarnataka(row, district));
    else {
      if (state) rows = rows.filter((r) => r.state?.toLowerCase().includes(state.toLowerCase()));
      if (district) rows = rows.filter((r) => r.district?.toLowerCase().includes(district.toLowerCase()));
    }
    if (infrastructureType) rows = rows.filter((r) => r.infrastructure_type === infrastructureType);
    return { infrastructure: rows.slice(start, start + size), total: rows.length };
  }
  {
    const admin = requireAdminSupabaseClient();
    let query = admin
      .from("osm_water_infrastructure")
      .select(publicOnly
        ? "id,osm_id,osm_type,name,infrastructure_type,latitude,longitude,village,gram_panchayat,block,district,state,source,retrieved_at"
        : "*", { count: "exact" })
      .order("retrieved_at", { ascending: false })
      .order("id")
      .range(start, start + size - 1);

    if (publicOnly) {
      query = scopeKarnatakaQuery(query, { district }).not("latitude", "is", null).not("longitude", "is", null)
        .gte("latitude", -90).lte("latitude", 90).gte("longitude", -180).lte("longitude", 180);
    } else {
      if (state) query = query.ilike("state", `%${state}%`);
      if (district) query = query.ilike("district", `%${district}%`);
    }
    if (infrastructureType) query = query.eq("infrastructure_type", infrastructureType);

    const result = await query;
    // PostgREST returns 416 for offsets past the last row. Recount with the
    // same filters, without returning a first-page feature on an empty page.
    const pastEnd = start > 0 && result.status === 416 && result.error?.code === "PGRST103";
    const { count, error } = pastEnd ? await query.range(0, 0) : result;
    if (error) throw error;
    if (!Number.isSafeInteger(count)) throw new Error("Infrastructure count unavailable");
    return { infrastructure: pastEnd ? [] : result.data || [], total: count };
  }
}

/**
 * Connect OSM infrastructure with JJM-WQMIS records strictly by exact village_code
 * or verified village + district name. Never assumes a nearby well is the source
 * of a lab sample, and separates unmatched WQMIS records.
 */
export async function matchOsmWithWqmis({ state, district } = {}) {
  const [osmRows, wqmisRes] = await Promise.all([
    listOsmInfrastructure({ state, district, limit: 500 }),
    listWqmisRecords({ state, district, limit: 200, publicOnly: true }),
  ]);

  const wqmisRows = wqmisRes.records || [];
  const matchedPairs = [];
  const unmatchedWqmis = [];

  for (const wq of wqmisRows) {
    const wqCode = (wq.village_code || "").trim().toLowerCase();
    const wqVil = (wq.village || "").trim().toLowerCase();
    const wqDist = (wq.district || "").trim().toLowerCase();

    const matchedInfra = osmRows.filter((osm) => {
      const osmCode = String(osm.osm_tags?.["lgd:code"] || osm.osm_tags?.village_code || "")
        .trim()
        .toLowerCase();
      if (wqCode && osmCode && wqCode === osmCode) return true;

      const osmVil = (osm.village || osm.name || "").trim().toLowerCase();
      const osmDist = (osm.district || "").trim().toLowerCase();
      return Boolean(wqVil && osmVil && osmVil.includes(wqVil) && (!wqDist || !osmDist || wqDist === osmDist));
    });

    if (matchedInfra.length > 0) {
      matchedPairs.push({
        wqmisId: wq.id,
        village: wq.village,
        district: wq.district,
        testing_date: wq.testing_date,
        contamination_status: wq.contamination_status,
        matchedInfraCount: matchedInfra.length,
        note: "Village-level geographic association only — does not confirm the mapped feature was the sampled source.",
      });
    } else {
      unmatchedWqmis.push({
        wqmisId: wq.id,
        village: wq.village,
        district: wq.district,
        testing_date: wq.testing_date,
        contamination_status: wq.contamination_status,
      });
    }
  }

  return {
    osmCount: osmRows.length,
    matchedPairs,
    unmatchedWqmis,
  };
}
import { inKarnataka, scopeKarnatakaQuery } from "./karnatakaScope.js";
