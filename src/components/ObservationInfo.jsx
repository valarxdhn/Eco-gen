"use client";
import {useEffect,useRef,useState} from "react";
import {Label,LocalDay} from "@/context/LanguageContext";
import {sampleCsv} from "@/lib/csv";
import {filteredSamples,evidencePath} from "@/lib/sampleExport";
import {reversed} from "@/lib/sampleQuality";
import {parameterOf} from "@/lib/ecogene-ai/question";
import {explain} from "@/lib/ecogene-ai/education";

export function ObservationInfo({row,kn,capture}) {
  const href=evidencePath(row);
  const [copied,setCopied]=useState(false);
  const date=row.sample_collection_date?.slice(0,10);
  const today=new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Kolkata"});
  const age=(Date.parse(today)-Date.parse(date))/86400000;
  const known=Boolean(row.sample_tested_date && row.sample_tested_date.slice(0,10)<=today) && !reversed(row) && Number.isFinite(age) && age>=0;
  return <div className="text-sm my-2">
    <p>{row.source} · {known?(age<30?(kn?"ಕಳೆದ 30 ದಿನಗಳು":"Collected within 30 days"):(kn?"ಹಿಂದಿನ ಮಾದರಿ":"Historical sample")):(kn?"ದಿನಾಂಕ ಪರಿಶೀಲಿಸಿ":"Recency uncertain")}</p>
    <p>{kn?"ದಾಖಲೆ ಪಡೆದ ದಿನ":"Capture date"} · {capture?<LocalDay value={capture}/>:(kn?"ಲಭ್ಯವಿಲ್ಲ":"Unavailable")}</p>
    <p>{kn?"ಮಾನದಂಡದ ಆವೃತ್ತಿ ದೃಢಪಟ್ಟಿಲ್ಲ. ತೋರಿಸಿದ ಮಿತಿಗಳು ಮೂಲ ದಾಖಲೆಯವು. ಸುರಕ್ಷತೆಯನ್ನು ನಿರ್ಧರಿಸಲಾಗಿಲ್ಲ.":"Limits and flags are source information. Standard edition unverified. Independent safety assessment unavailable."}</p>
    {href && <div className="flex flex-wrap items-center gap-2">
      <a className="underline" href={href}>{kn?"ಈ ಮಾದರಿಯ ಕೊಂಡಿ":"Public sample link"}</a>
      <button className="eco-page-action" onClick={async()=>{
        try {await navigator.clipboard.writeText(new URL(href,location.origin).href);setCopied(true)}
        catch {setCopied("manual")}
      }}>{kn?"ಕೊಂಡಿ ನಕಲಿಸಿ":"Copy link"}</button>
      <span role="status">{copied===true?(kn?"ನಕಲಾಗಿದೆ":"Copied"):copied?(kn?"ಕೊಂಡಿಯನ್ನು ನೇರವಾಗಿ ನಕಲಿಸಿ":"Copy the public link manually"):""}</span>
    </div>}
    <details><summary>{kn?"ಅಳತೆಗಳ ಅರ್ಥ ಮತ್ತು ಮೂಲ":"Measurements and provenance"}</summary>
      <p>{kn?"ತಿದ್ದುಪಡಿ ಇತಿಹಾಸ ಲಭ್ಯವಿಲ್ಲ. ಕೊಂಡಿ ಈಗ ಲಭ್ಯವಿರುವ ದಾಖಲೆಯನ್ನು ತೆರೆಯುತ್ತದೆ.":"Revision history unavailable. The link opens the currently published record."}</p>
      {row.water_quality_parameters.map(p=>{
        const topic=parameterOf(p.parameter_name);
        return topic && <p key={p.id}><strong><Label>{p.parameter_name}</Label> ({p.unit})</strong> · {explain({topic,lang:kn?"kn":"en"})}</p>
      })}
      <p>{kn?"ಮಾಹಿತಿ ಇಲ್ಲದಿದ್ದರೆ ಪ್ರಮಾಣ ತಿಳಿದಿಲ್ಲ. ನಿಮ್ಮ ನೀರನ್ನು ಪರೀಕ್ಷಿಸಲು ಪ್ರಯೋಗಾಲಯವನ್ನು ಸಂಪರ್ಕಿಸಿ.":"Missing means unknown. Ask a laboratory about testing your own supply."}</p>
    </details>
  </div>;
}

export function SampleDownload({url,data,kn}){
  const controller=useRef(null);
  const [status,setStatus]=useState("");
  const busy=status==="loading";
  useEffect(()=>()=>controller.current?.abort(),[]);
  async function download(all){
    if(controller.current) return;
    const request=controller.current=new AbortController();
    setStatus("loading");
    try{
      const rows=all?await filteredSamples(url,data,AbortSignal.any([request.signal,AbortSignal.timeout(120000)])):data.samples;
      const params=new URL(url,location.origin).searchParams;
      if(all){params.delete("page");params.delete("limit")}
      const raw=sampleCsv(rows);
      const hash=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw))),x=>x.toString(16).padStart(2,"0")).join(""):"";
      if(request.signal.aborted) return;
      const csv=sampleCsv(rows,params.toString(),new Date().toISOString(),hash);
      const a=document.createElement("a");
      a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
      a.download="water-samples-"+(all?"filtered":"page-"+data.page)+".csv";
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),10000);
      setStatus(rows.length+(kn?" ಮಾದರಿಗಳು":" samples")+" · "+rows.reduce((n,r)=>n+r.water_quality_parameters.length+(r.unavailable_parameters?.length||0),0)+(kn?" ಅಂಶಗಳು":" parameter rows"));
    }catch{setStatus(kn?"ಡೌನ್‌ಲೋಡ್ ಆಗಲಿಲ್ಲ. ಪುಟವನ್ನು ಮತ್ತೆ ತೆರೆಯಿರಿ.":"Download incomplete. Refresh results and retry.")}
    finally{controller.current=null}
  }
  return <div className="mb-3">
    <button disabled={busy} className="eco-page-action" onClick={()=>download(false)}>{kn?"ಈ ಪುಟದ ಮಾದರಿಗಳ CSV ಪಡೆಯಿರಿ":"Download samples on this page (CSV)"} · {data.samples.length}</button>
    <button disabled={busy} className="eco-page-action" onClick={()=>download(true)}>{kn?"ಆಯ್ದ ಎಲ್ಲಾ ಮಾದರಿಗಳ CSV":"All filtered samples (CSV)"} · {data.total}</button>
    {busy && <button onClick={()=>controller.current?.abort()}>{kn?"ರದ್ದುಮಾಡಿ":"Cancel"}</button>}
    <p role="status">{busy?(kn?"ದಾಖಲೆಗಳನ್ನು ಪಡೆಯಲಾಗುತ್ತಿದೆ…":"Retrieving records…"):status}</p>
    <details className="text-sm"><summary>{kn?"CSV ಕಾಲಮ್‌ಗಳ ವಿವರಣೆ":"CSV dictionary and eligibility"}</summary>
      {kn?"ಪ್ರತಿ ಸಾಲಿಗೆ ಒಂದು ಅಂಶ. sample_id ಮಾದರಿ ಸಂಖ್ಯೆ. value ಅಳತೆ, unit ಘಟಕ. ಖಾಲಿ ಎಂದರೆ ಮಾಹಿತಿ ಇಲ್ಲ. status ಕಾರಣ ತಿಳಿಸುತ್ತದೆ. date_conflict ಎಂದರೆ ಪರೀಕ್ಷೆ ಸಂಗ್ರಹಕ್ಕಿಂತ ಮೊದಲು ದಾಖಲಾಗಿದೆ. filters ಆಯ್ಕೆಗಳು, retrieved_utc ಪಡೆದ ಸಮಯ, cohort_sha256 ಕಡತದ ಆವೃತ್ತಿ.":"Public JJM results with a reported test date and measured parameters. One row per parameter. sample_id groups rows. source links to the report. method identifies the test. value uses the original unit. Blank is unknown, see status. date_conflict marks testing before collection. filters records the query by test date. retrieved_utc is export time. cohort_sha256 identifies the exported readings before metadata. Live records may change."}
    </details>
  </div>;
}
