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

export const readGroundwaterSeries=publicSeriesReader();

// Separate caches prevent count-free pages from satisfying exact summary requests.
export const readRecentGroundwater=publicSeriesReader({capacity:2,requireCount:false});

export function groundwaterViewUrl(district,type) {
  if(district) return "/api/groundwater?district="+encodeURIComponent(district);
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
