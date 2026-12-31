import {inKarnataka} from "./karnatakaScope.js";

export function matchesFilters(row,params) {
  const place=row.locations;
  const date=row.sample_tested_date?.slice(0,10);
  if((params.get("from") && (!date || date<params.get("from"))) ||
     (params.get("to") && (!date || date>params.get("to")))) return false;
  if(!inKarnataka(place,params.get("district"))) return false;
  for(const key of ["block","village"]){
    const name=params.get(key);
    if(name && name.trim().toLowerCase()!==place[key]?.trim().toLowerCase()) return false;
  }
  return (!params.get("sample") || params.get("sample")===row.sample_id) &&
    (!params.get("source") || params.get("source")===row.sample_source);
}

// Fetch serially so one user's download cannot fan out across the database.
export async function filteredSamples(url,current,signal,read=fetch) {
  const params=new URL(url,"https://local.invalid").searchParams;
  params.set("limit","100");
  const rows=[], ids=new Set();
  for(let page=1; rows.length<current.total;page++){
    params.set("page",String(page));
    const res=await read("/api/water-quality/samples?"+params,{signal,cache:"no-store"});
    if(!res.ok) throw Error("Read failed");
    const batch=await res.json();
    if(batch.page!==page || batch.total!==current.total || !batch.samples?.length) throw Error("Cohort changed");
    for(const row of batch.samples){
      if(!matchesFilters(row,params) || !row.sample_id || ids.has(row.sample_id)) throw Error("Invalid scope or duplicate identity");
      ids.add(row.sample_id);
      rows.push(row);
    }
  }
  if(rows.length!==current.total || current.samples.some((r,i)=>r.sample_id!==rows[(current.page-1)*current.limit+i]?.sample_id))
    throw Error("Scope changed");
  return rows;
}

export function evidencePath(row){
  const {district,block,village}=row.locations || {};
  if(!district || !/^[a-z0-9._:-]{1,150}$/i.test(row.sample_id || "")) return null;
  const params=new URLSearchParams({district,sample:row.sample_id});
  if(block) params.set("block",block);
  if(block && village) params.set("village",village);
  return "/water-quality?"+params;
}
