// Only public, validated CGWB queries. Never share request signals or cache errors.
export function publicSeriesReader({now=Date.now,ttl=180000,capacity=12,requireCount=true}={}) {
  const recent=new Map(),pending=new Map();
  return function read(scope,kind,limit,load) {
    const key=JSON.stringify([scope,kind,limit]);
    const entry=recent.get(key);
    if(entry?.until>now()) return Promise.resolve(entry.value);
    if(limit===1){
      const full=recent.get(JSON.stringify([scope,kind,1000]));
      if(full?.until>now()) return Promise.resolve({...full.value,data:full.value.data.slice(0,1)});
    }
    if(pending.has(key))return pending.get(key);
    const task=Promise.resolve().then(async()=>{
      const start=now();
      let result;
      for(let attempt=0;attempt<2;attempt++){
        try {
          result=await load(AbortSignal.timeout(9500));
        } catch(error) {
          result={error,status:0};
        }
        if(!result.error){
          if(Array.isArray(result.data)&&(!requireCount || Number.isSafeInteger(result.count))){
            recent.delete(key);
            recent.set(key,{value:result,until:now()+ttl});
            if(recent.size>capacity)recent.delete(recent.keys().next().value);
          }
          return result;
        }
        if(attempt || now()-start>10000 ||
           !(result.status===0 || result.status>=500 || result.error.code==="57014")) break;
        await new Promise(resolve=>setTimeout(resolve,250));
      }
      return result;
    }).finally(()=>pending.delete(key));
    pending.set(key,task);
    return task;
  };
}

// Use the dataset-first time index only when the other archive cannot
// contribute to this page. Let Postgres break all ties and merge overlaps.
export async function recentLevelPage(ids, limit, load) {
  if(ids.length!==2) return load(ids,limit);
  const [page,head]=await Promise.all([load([ids[1]],limit),load([ids[0]],1)]);
  if(!page.error && !head.error && Array.isArray(page.data) && Array.isArray(head.data)){
    if(!head.data.length) return page;
    // Bootcamp returns ISO timestamps without timezone in both queries.
    const oldest=page.data.at(-1)?.observed_at;
    const other=head.data[0]?.observed_at;
    if(page.data.length===limit && oldest && other && other<oldest) return page;
  }
  return load(ids,limit);
}

export const readGroundwaterSeries=publicSeriesReader();

// Separate caches prevent count-free pages from satisfying exact summary requests.
export const readRecentGroundwater=publicSeriesReader({capacity:2,requireCount:false});

export function groundwaterViewUrl(district,type,block="",village="") {
  if(district) return "/api/groundwater?district="+encodeURIComponent(district)
    + (block ? "&block="+encodeURIComponent(block) : "")
    + (village ? "&village="+encodeURIComponent(village) : "");
  const dataset=type==="levels"?"level":type==="quality"?"quality":null;
  return "/api/groundwater?recent=1"+(dataset?"&dataset="+dataset:"");
}

export function addSeriesCounts(page,summary) {
  const next={...page,countsFailed:false};
  for(const [key,total] of [["levels","levelTotal"],["quality","qualityTotal"]]){
    if(!Array.isArray(page[key]))continue;
    if(Number.isSafeInteger(summary?.[total]) && summary[total]>=page[key].length) next[total]=summary[total];
    else next.countsFailed=true;
  }
  return next;
}
