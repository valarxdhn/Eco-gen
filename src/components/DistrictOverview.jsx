"use client";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {LocalDay,Label} from "@/context/LanguageContext";
import {ACTIVE_WATER_SCOPE as fy} from "@/lib/karnatakaScope";
import {matchesFilters,evidencePath} from "@/lib/sampleExport";

const card="min-w-0 space-y-2 rounded-xl border border-emerald-900/15 p-4";
const action="inline-flex min-h-11 items-center font-semibold underline underline-offset-4";

function CheckSamples({district,t}){
  const active=useRef(null);
  const [result,setResult]=useState({});
  useEffect(()=>()=>active.current?.abort(),[]);
  async function check(){
    active.current?.abort();
    const controller=new AbortController();
    active.current=controller;
    const timer=setTimeout(()=>controller.abort("timeout"),15000);
    setResult({loading:true});
    try{
      const params=new URLSearchParams({district,source:"laboratory",from:fy.from,to:fy.to,page:"1",limit:"5"});
      const res=await fetch("/api/water-quality/samples?"+params,{signal:controller.signal,cache:"no-store"});
      if(!res.ok) throw Error();
      const {samples,total,captured}=await res.json();
      if(!Number.isSafeInteger(total)||total<0||samples?.length!==Math.min(5,total)||
        !samples.every(s=>s.source==='JJM_WQMIS'&&matchesFilters(s,params)&&evidencePath(s))) throw Error();
      if(!controller.signal.aborted) setResult({samples,total,captured});
    }catch{
      if(!controller.signal.aborted||controller.signal.reason==="timeout") setResult({error:true});
    }finally{clearTimeout(timer);}
  }
  return <div className="border-t border-emerald-900/15" aria-live="polite">
    {result.loading?<p className="rounded bg-emerald-700/10 p-3 motion-safe:animate-pulse">{t("Checking published records…","ಪ್ರಕಟಿತ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…")}</p>:
      <button type="button" onClick={check} className={action}>{result.error?t("Retry","ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ"):t("Check published lab samples now","ಪ್ರಕಟಿತ ಪ್ರಯೋಗಾಲಯದ ಮಾದರಿಗಳನ್ನು ಈಗ ಪರಿಶೀಲಿಸಿ")}</button>}
    {result.error&&<p>{t("Could not check records. The dated snapshot is still available.","ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಹಿಂದಿನ ಮಾಹಿತಿ ಲಭ್ಯವಿದೆ.")}</p>}
    {result.samples&&<>{result.captured&&<p>{t("Local copy captured","ಸ್ಥಳೀಯ ಪ್ರತಿ ಪಡೆದ ದಿನಾಂಕ")} <LocalDay value={result.captured}/></p>}<p>{result.total?t("Published lab samples this financial year (JJM WQMIS)","ಈ ಆರ್ಥಿಕ ವರ್ಷದಲ್ಲಿ ಪ್ರಕಟಿತ ಪ್ರಯೋಗಾಲಯದ ಮಾದರಿಗಳು (JJM WQMIS)")+" · "+result.total:t("No lab records returned for this period. Try the laboratory directory.","ಈ ಅವಧಿಗೆ ಮಾದರಿಗಳು ದೊರೆತಿಲ್ಲ. ಪ್ರಯೋಗಾಲಯಗಳ ಪಟ್ಟಿಯನ್ನು ನೋಡಿ.")}</p>
      {result.samples.map(s=><div key={s.sample_id}><Link className={action} href={evidencePath(s)} prefetch={false}>{s.locations.village||district} · {s.sample_id} · <LocalDay value={s.sample_tested_date}/></Link></div>)}</>}
  </div>;
}

function GroundwaterCounts({district,t,n}){
  const [state,setState]=useState(null);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const control=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const res=await fetch("/api/groundwater?summary=1&district="+encodeURIComponent(district),{signal:control.signal});
        if(!res.ok) throw Error();
        const payload=await res.json();
        if(![payload.levelTotal,payload.qualityTotal].every(x=>Number.isSafeInteger(x)&&x>=0))throw Error();
        if(!control.signal.aborted)setState(payload);
      }catch{if(!control.signal.aborted)setState({error:true});}
    },250);
    return ()=>{clearTimeout(timer);control.abort()};
  },[district,attempt]);
  if(!state)return <p role="status">{t("Checking published totals…","ಪ್ರಕಟಿತ ದಾಖಲೆಗಳ ಸಂಖ್ಯೆ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…")}</p>;
  if(state.error)return <p role="status">{t("Could not refresh totals. Dated records below.","ಒಟ್ಟು ಸಂಖ್ಯೆ ಪಡೆಯಲಾಗಲಿಲ್ಲ. ಹಿಂದಿನ ದಾಖಲೆಗಳನ್ನು ಕೆಳಗೆ ನೋಡಿ.")} <button className={action} onClick={()=>{setState(null);retry(a=>a+1)}}><Label>Retry</Label></button></p>;
  return <p role="status" className="font-semibold">
    {state.lastSync?t("Local archive","ಸ್ಥಳೀಯ ಸಂಗ್ರಹ"):t("Published totals","ಪ್ರಕಟಿತ ದಾಖಲೆಗಳ ಒಟ್ಟು ಸಂಖ್ಯೆ")} · {t("Levels","ಮಟ್ಟ")} {n(state.levelTotal)} · {t("Chemistry","ರಾಸಾಯನಿಕ ಪರೀಕ್ಷೆಗಳು")} {n(state.qualityTotal)}
  </p>;
}

export function DistrictOverview({row:r,meta,kn}){
  const t=(en,ka)=>kn?ka:en;
  const n=x=>x==null?"—":x.toLocaleString(kn?"kn-IN":"en-IN");
  const q="?district="+encodeURIComponent(r.name);
  const labs="/laboratories"+q;
  const s=r.samples, e=s?.example;
  const [parameter,value,unit,status]=e?.reading||[];
  const sample=e&&evidencePath({...e,locations:{district:r.name,block:e.block,village:e.village}});
  const scale=Math.max(r.planned,r.achieved);
  const links=[
    ["/water-quality"+q+"&source=laboratory",t("View water-quality results","ನೀರಿನ ಪರೀಕ್ಷಾ ಫಲಿತಾಂಶ ನೋಡಿ")],
    ["/districts/"+r.id,t("Browse local data","ಸ್ಥಳೀಯ ಮಾಹಿತಿ ನೋಡಿ")],
    [labs,t("Find a testing lab","ಪ್ರಯೋಗಾಲಯ ಹುಡುಕಿ")],
    ["/reports"+q,t("Report a water problem","ನೀರಿನ ಸಮಸ್ಯೆ ತಿಳಿಸಿ")]
  ];
  return <article className="my-4 space-y-4 text-sm leading-relaxed" data-district={r.id}>
    <header aria-live="polite">
      <h2 className="text-2xl font-bold">{r.name} · <span className="whitespace-nowrap">{fy.financialYearLabel}</span></h2>
      <p>WQMIS · <a className="underline" href={meta.wq1}>WQ1</a> / <a className="underline" href={meta.wq2}>WQ2</a> / <a className="underline" href={meta.wq5}>WQ5</a> · {t("Snapshot","ದಾಖಲಿಸಿದ ದಿನಾಂಕ")} <LocalDay value={meta.captureDay}/></p>
    </header>
    <figure className={card+" bg-emerald-600/5"}>
      <h3 className="eco-card-title">{t("Source testing progress","ನೀರಿನ ಮೂಲಗಳ ಪರೀಕ್ಷೆಯ ಪ್ರಗತಿ")} · WQ1</h3>
      {r.progress?<p><strong className="text-2xl">{r.progress.percentage.toFixed(1)}%</strong> · {n(Math.abs(r.progress.difference))} {r.progress.difference<0?t("above target","ಗುರಿಗಿಂತ ಹೆಚ್ಚು"):t("remaining to target","ಗುರಿ ತಲುಪಲು ಬಾಕಿ")}</p>:<p>{t("Completion unavailable","ಪ್ರಗತಿಯ ಶೇಕಡಾವಾರು ಲಭ್ಯವಿಲ್ಲ")}</p>}
      {[[t("Tests planned","ಯೋಜಿತ ಪರೀಕ್ಷೆಗಳು"),r.planned,"bg-slate-500"],[t("Reported completed","ಪೂರ್ಣಗೊಂಡ ಪರೀಕ್ಷೆಗಳು"),r.achieved,"bg-emerald-700"]].map(([label,count,color])=>
        <div key={label}><div className="flex justify-between gap-2"><span>{label}</span><strong>{n(count)}</strong></div>
          {scale>0&&count!=null&&<div aria-hidden="true" className="h-3 rounded bg-emerald-900/10"><div className={"h-full rounded "+color} style={{width:(100*count/scale)+"%"}}/></div>}</div>)}
      <figcaption>{t("These counts describe testing activity. They cannot establish whether your household water is safe.","ಈ ಸಂಖ್ಯೆಗಳು ಎಷ್ಟು ಪರೀಕ್ಷೆಗಳು ನಡೆದಿವೆ ಎಂಬುದನ್ನು ತಿಳಿಸುತ್ತವೆ. ನಿಮ್ಮ ಮನೆಯ ನೀರು ಕುಡಿಯಲು ಸುರಕ್ಷಿತವೇ ಎಂದು ಇವುಗಳಿಂದ ನಿರ್ಧರಿಸಲಾಗದು.")}</figcaption>
    </figure>
    <nav aria-label={t("District services","ಜಿಲ್ಲೆಯ ಸೇವೆಗಳು")} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      {links.map(([url,label])=><Link key={url} prefetch={false} className="flex min-h-11 items-center justify-center rounded-lg bg-emerald-800 px-3 py-2 text-center font-semibold !text-white" href={url}>{label}</Link>)}
    </nav>
    <div className="grid gap-4 md:grid-cols-2">
      <section className={card}>
        <h3 className="eco-card-title">{t("Testing coverage","ಪರೀಕ್ಷೆಯ ವ್ಯಾಪ್ತಿ")}</h3>
        <p>WQ5 · {t("Villages tested across all methods","ಎಲ್ಲ ವಿಧಾನಗಳಿಂದ ಪರೀಕ್ಷೆ ನಡೆದ ಗ್ರಾಮಗಳು")} <strong>{n(r.visited)} / {n(r.villages)}</strong></p>
        <p>WQ2 · {t("Storage structures tested","ಪರೀಕ್ಷಿಸಿದ ನೀರು ಸಂಗ್ರಹಣಾ ಘಟಕಗಳು")} <strong>{n(r.tested)} / {n(r.storage)}</strong> · {t("Reported contaminated","ಕಲುಷಿತವೆಂದು ವರದಿಯಾದವು")} {n(r.flagged)}</p>
        <p>{t("Individual lab results are a separate dataset with limited coverage.","ಪ್ರತ್ಯೇಕ ಪ್ರಯೋಗಾಲಯದ ಫಲಿತಾಂಶಗಳ ವ್ಯಾಪ್ತಿ ಸೀಮಿತವಾಗಿದೆ.")}</p>
      </section>
      <section className={card}>
        <h3 className="eco-card-title">{t("Testing laboratories","ನೀರು ಪರೀಕ್ಷಾ ಪ್ರಯೋಗಾಲಯಗಳು")} · {n(r.labCount)}</h3>
        <p><a className="underline" href={meta.labLink}>WQMIS WQ3</a> · <LocalDay value={meta.laboratoryCapture}/></p>
        <ul>{r.facilities.slice(0,3).map(name=><li key={name}>{name}</li>)}</ul>
        {r.facilities.length>3&&<details>
          <summary className="cursor-pointer py-3">{t("More laboratories","ಇನ್ನಷ್ಟು ಪ್ರಯೋಗಾಲಯಗಳು")} · {n(r.facilities.length-3)}</summary>
          <ul>{r.facilities.slice(3).map(name=><li key={name}>{name}</li>)}</ul>
        </details>}
        <p>{t("Call before travelling to confirm fees, tests and sample acceptance.","ಹೋಗುವ ಮೊದಲು ಕರೆ ಮಾಡಿ ಶುಲ್ಕ, ಪರೀಕ್ಷೆಗಳು ಹಾಗೂ ಮಾದರಿ ಸ್ವೀಕಾರದ ಬಗ್ಗೆ ವಿಚಾರಿಸಿ.")}</p>
        <Link href={labs} prefetch={false} className={action}>{t("Check testing options","ಪರೀಕ್ಷೆಯ ಆಯ್ಕೆಗಳನ್ನು ನೋಡಿ")}</Link>
      </section>
      <section className={card}>
        <h3 className="eco-card-title">{t("Published lab results","ಪ್ರಕಟಿತ ಪ್ರಯೋಗಾಲಯದ ಫಲಿತಾಂಶಗಳು")}</h3>
        <p>JJM WQMIS · {t("Snapshot","ದಾಖಲಿಸಿದ ದಿನಾಂಕ")} <LocalDay value={meta.evidenceDay}/></p>
        {s?<><p>{t("Samples with at least one value and unit","ಕನಿಷ್ಠ ಒಂದು ಮೌಲ್ಯ ಮತ್ತು ಘಟಕ ಇರುವ ಮಾದರಿಗಳು")} <strong>{n(s.samples)}</strong> · {t("Villages","ಗ್ರಾಮಗಳು")} {n(s.villages)}</p>
          <p>{t("Testing period","ಪರೀಕ್ಷೆಯ ಅವಧಿ")} <LocalDay value={s.earliest}/>{s.earliest!==s.latest&&<> – <LocalDay value={s.latest}/></>}</p>
          {s.conflicts>0&&<p>{t("Collection after test date in source","ಮೂಲದಲ್ಲಿ ಪರೀಕ್ಷೆಯ ನಂತರದ ಸಂಗ್ರಹ ದಿನಾಂಕ ಇರುವ ಮಾದರಿಗಳು")} · {n(s.conflicts)}</p>}
          {e&&<div className="border-l-4 border-emerald-600 pl-3">
            <strong>{t("One example","ಒಂದು ಉದಾಹರಣೆ")} · {e.block} / {e.village}</strong>
            <p>{t("Collected","ಸಂಗ್ರಹ")} <LocalDay value={e.collected}/> · {t("Tested","ಪರೀಕ್ಷೆ")} <LocalDay value={e.tested}/></p>
            <p><Label>{parameter}</Label> · {value} {unit}</p>
            <p>{status==="exceeds_limit"?t("Source flags this reading above its limit.","ಮೂಲದ ಪ್ರಕಾರ ಈ ಮೌಲ್ಯ ಮಿತಿ ಮೀರಿದೆ."):status==="within_permissible"?t("Within the source’s permissible limit for this parameter.","ಮೂಲದ ಪ್ರಕಾರ ಈ ಅಂಶದ ಮೌಲ್ಯ ಅನುಮತಿಸಿದ ಮಿತಿಯಲ್ಲಿದೆ."):t("Source assessment unavailable.","ಮೂಲದಲ್ಲಿ ಮೌಲ್ಯಮಾಪನ ಲಭ್ಯವಿಲ್ಲ.")}</p>
            <p>{t("Complete readings","ಸಂಪೂರ್ಣ ಮಾಪನಗಳು")} {n(e.measured)} · {t("Value or unit missing","ಮೌಲ್ಯ ಅಥವಾ ಘಟಕ ಲಭ್ಯವಿಲ್ಲ")} {n(e.missing)}</p>
            {sample&&<Link className={action} href={sample} prefetch={false}>{t("View sample","ಮಾದರಿ ನೋಡಿ")} · {e.sample_id}</Link>}
          </div>}</>:<p>{t("No eligible lab sample in this snapshot for this year. Check other records or contact a lab.","ಈ ವರ್ಷದ ಈ ದಾಖಲೆಯಲ್ಲಿ ಅರ್ಹ ಪ್ರಯೋಗಾಲಯದ ಮಾದರಿ ಲಭ್ಯವಿಲ್ಲ. ಇತರ ದಾಖಲೆ ನೋಡಿ ಅಥವಾ ಪ್ರಯೋಗಾಲಯವನ್ನು ಸಂಪರ್ಕಿಸಿ.")}</p>}
        <CheckSamples district={r.name} t={t}/>
      </section>
      <section className={card}>
        <h3 className="eco-card-title">{t("Historical groundwater","ಹಿಂದಿನ ಅಂತರ್ಜಲ ಮಾಹಿತಿ")}</h3>
        <GroundwaterCounts district={r.name} t={t} n={n}/>
        <p>{t("Older CGWB records are grouped by present district where the recorded block identifies it. Other records retain the source district.","ಹಳೆಯ CGWB ದಾಖಲೆಗಳಲ್ಲಿ ತಾಲ್ಲೂಕು ಸ್ಪಷ್ಟವಾಗಿದ್ದರೆ ಇಂದಿನ ಜಿಲ್ಲೆಯಡಿ ತೋರಿಸಲಾಗಿದೆ. ಉಳಿದವು ಮೂಲ ದಾಖಲೆಯ ಜಿಲ್ಲೆಯಲ್ಲೇ ಇವೆ.")}</p>
        <p>CGWB / NWDP · {t("Snapshot","ದಾಖಲಿಸಿದ ದಿನಾಂಕ")} <LocalDay value={meta.evidenceDay}/></p>
        {["levels","quality"].map(key=>{
          const data=r.ground?.[key], last=data?.last;
          return <div key={key}><Link prefetch={false} className={action} href={"/groundwater"+q+"&dataset="+key}>{key==="levels"?t("Water levels","ಅಂತರ್ಜಲ ಮಟ್ಟ"):t("Chemistry","ರಾಸಾಯನಿಕ ಗುಣಗಳು")}</Link>
            {data?<><p>{t("Observations","ಮಾಪನಗಳು")} {n(data.rows)} · {t("Station IDs","ಮಾಪನ ಕೇಂದ್ರಗಳ ಗುರುತುಗಳು")} {n(data.stations)}</p>
              <p>{last.station} · <LocalDay value={last.date}/> · <Label>{last.name}</Label> {last.value} {last.unit!==last.name&&last.unit}</p></>:<p>{t("No record labelled with this district in the snapshot. Older district boundaries may differ.","ಈ ದಿನಾಂಕದ ಸಂಗ್ರಹದಲ್ಲಿ ಈ ಜಿಲ್ಲೆಯ ಹೆಸರಿನಲ್ಲಿ ದಾಖಲೆ ಇಲ್ಲ. ಹಿಂದಿನ ಜಿಲ್ಲಾ ಗಡಿಗಳು ಬೇರೆಯಾಗಿರಬಹುದು.")}</p>}</div>;
        })}
        <p>{t("Water depth cannot tell you whether water is drinkable.","ನೀರಿನ ಆಳದಿಂದ ಕುಡಿಯಲು ಯೋಗ್ಯವೇ ಎಂದು ತಿಳಿಯದು.")}</p>
      </section>
    </div>
  </article>;
}
