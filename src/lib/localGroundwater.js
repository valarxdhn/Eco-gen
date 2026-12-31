import { existsSync } from "node:fs";
import { locateObservation } from "./groundwaterDistrict.js";
import { canonicalDistrict } from "./karnatakaScope.js";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { groundwaterDatasets, groundwaterSourceLink } from "./nwdpGroundwater.js";

export function readLocalGroundwater(district, limit, dataset = null, block, village) {
  const filename = path.join(process.cwd(),".data","imports","groundwater.sqlite");
  if (process.env.NODE_ENV !== "development" || !existsSync(filename)) return null;
  const db = new DatabaseSync(filename,{readOnly:true});
  try {
    db.exec("BEGIN");
    const feeds = db.prepare("SELECT kind,checked FROM feeds ORDER BY checked").all();
    if (feeds.length !== 2) return null;
    // Keep the read-only replay aligned with public grouping before pagination.
    db.function("cgwb_place", {deterministic:true}, (record,field)=>{
      const {station}=locateObservation(JSON.parse(record));
      return field==="district" ? canonicalDistrict(station?.district) : station?.[field]??null;
    });
    let where = district ? "kind=? AND cgwb_place(record,'district')=?" : "kind=?";
    const filters = [];
    for (const [field, value] of Object.entries({block, village})) {
      if (!value) continue;
      where += " AND cgwb_place(record, '" + field + "') = ? COLLATE NOCASE";
      filters.push(value);
    }
    const rows = db.prepare("SELECT record FROM observations WHERE " + where + " ORDER BY observed DESC,id LIMIT ?");
    const counts = db.prepare("SELECT count(*) AS count FROM observations WHERE " + where);
    const data = {lastSync:feeds[0].checked,sources:{}};
    for (const [kind,source] of Object.entries(groundwaterDatasets)) {
      if (dataset && dataset !== kind) continue;
      const args = district ? [kind,district,...filters] : [kind];
      data[kind === "level" ? "levels" : "quality"] = rows.all(...args,limit).map(row=>locateObservation(JSON.parse(row.record)));
      data[kind+"Total"] = counts.get(...args).count;
      data.sources[kind] = {title:source.title,link:groundwaterSourceLink(kind)};
    }
    return data;
  } finally { db.close(); }
}

export function readFlaggedVillageSamples(district) {
  const filename = path.join(process.cwd(),".data","imports","groundwater.sqlite");
  if (process.env.NODE_ENV !== "development" || !existsSync(filename)) return null;
  const db = new DatabaseSync(filename,{readOnly:true});
  try {
    db.exec("BEGIN");
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='village_import'").get()) return null;
    const latest=db.prepare("SELECT year,checked FROM village_import ORDER BY year DESC LIMIT 1").get();
    if (!latest) return null;
    const [start,end]=latest.year.split("-");
    const samples=db.prepare("SELECT record FROM village_samples WHERE district=? AND tested BETWEEN ? AND ? ORDER BY tested DESC,id")
      .all(district,start+"-04-01",end+"-03-31").map(row=>JSON.parse(row.record));
    return {...latest,samples};
  } finally { db.close(); }
}
