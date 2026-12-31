// Enable a source only after its provenance, sample reads and citizen UI pass review.
// A temporary request failure or an empty district must never change these flags.
const released = Object.freeze({
  quality:true, levels:true, reservoir:true,
  rain:false, infra:false, resourceAssessment:false,
});
export const isReleased = key => released[key] === true;

// Public reads only. Each component owns a bounded, in-memory cache, keyed by
// the entire query (including location, source, dataset and page).
export function remember(cache, key, data, checked=Date.now()) {
  const record={url:key,path:key,data,checked};
  cache.delete(key);
  cache.set(key,record);
  if(cache.size>4) cache.delete(cache.keys().next().value);
  return record;
}
export function unavailable(cache,key){
  return {...cache.get(key),url:key,path:key,failed:true,error:true};
}
export function retainGroundwater(previous, incoming) {
  const result={...incoming};
  const stale=[];
  for(const key of ["levels","quality"]){
    if(incoming[key]!==null || !previous?.[key]?.length) continue;
    stale.push(key);
    result[key]=previous[key];
    const type=key==="levels"?"level":"quality";
    result[type+"Total"]=previous[type+"Total"];
    result.sources={...result.sources,[type]:previous.sources?.[type]};
  }
  return {data:result,stale};
}
