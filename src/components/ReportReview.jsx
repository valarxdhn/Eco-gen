"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { REPORT_STATUSES } from "@/lib/schemas";
import { useLanguage } from "@/context/LanguageContext";

function PrivateDetails({row,t}) {
  const [photo,setPhoto]=useState("");
  const [code,setCode]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  useEffect(()=>()=>{if(photo) URL.revokeObjectURL(photo);},[photo]);
  async function reveal(kind) {
    if (kind==="receipt" && !window.confirm(t("Only share this code after confirming the reporter’s identity. Continue?","ವರದಿದಾರರ ಗುರುತನ್ನು ದೃಢಪಡಿಸಿದ ಬಳಿಕವೇ ಕೋಡ್ ಹಂಚಿ. ಮುಂದುವರಿಸಬೇಕೇ?"))) return;
    setBusy(true);setError(false);
    try {
      const response=await fetch("/api/reports/review",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({id:row.id,kind}),cache:"no-store",signal:AbortSignal.timeout(15000)});
      if (!response.ok) throw Error();
      if (kind==="photo") setPhoto(URL.createObjectURL(await response.blob()));
      else setCode((await response.json()).code);
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  return <div className="mt-3 space-y-2 no-print">
    <div className="flex flex-wrap gap-2">
      {row.hasPhoto && <button className="eco-page-action" disabled={busy} onClick={()=>photo?setPhoto(""):reveal("photo")}>
        {photo?t("Hide photo","ಚಿತ್ರ ಮರೆಮಾಡಿ"):t("View private photo","ಖಾಸಗಿ ಚಿತ್ರ ನೋಡಿ")}</button>}
      <button className="eco-page-action" disabled={busy} onClick={()=>code?setCode(""):reveal("receipt")}>
        {code?t("Hide code","ಕೋಡ್ ಮರೆಮಾಡಿ"):t("Recover tracking code","ಟ್ರ್ಯಾಕಿಂಗ್ ಕೋಡ್ ಪಡೆಯಿರಿ")}</button>
    </div>
    {busy && <p role="status">{t("Loading…","ಲೋಡ್ ಆಗುತ್ತಿದೆ…")}</p>}
    {error && <p role="alert">{t("Unavailable. Check your session and try again.","ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಲಾಗಿನ್ ಮಾಡಿ ಪ್ರಯತ್ನಿಸಿ.")}</p>}
    {photo && <Image unoptimized src={photo} width={640} height={480} className="max-h-96 object-contain" alt={t("Photo attached to report","ವರದಿಯೊಂದಿಗೆ ನೀಡಿದ ಚಿತ್ರ")}/>}
    {code && <code className="block break-all select-all">{code}</code>}
  </div>;
}

async function loadQueue(signal) {
  const response=await fetch("/api/reports/review",{cache:"no-store",signal});
  if (!response.ok) throw Error();
  return (await response.json()).reports;
}

export function ReportReview({examples, dashboard=false}) {
  const kn=useLanguage().lang==="kn";
  const t=(en,ka)=>kn?ka:en;
  const practice=Array.isArray(examples);
  const [reports,setReports]=useState(examples ?? null);
  const [busy,setBusy]=useState(dashboard && !practice);
  const [message,setMessage]=useState("");
  const [status,setStatus]=useState("");
  const [search,setSearch]=useState("");
  const titles=kn?["ಸಲ್ಲಿಸಲಾಗಿದೆ","ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ","ದೃಢೀಕರಿಸಲಾಗಿದೆ","ಪರಿಹರಿಸಲಾಗಿದೆ","ತಿರಸ್ಕರಿಸಲಾಗಿದೆ"]:
    ["Submitted","Under review","Verified","Resolved","Rejected"];
  const title=value=>titles[REPORT_STATUSES.indexOf(value)] || value;
  useEffect(()=>{
    if (!dashboard || practice) return;
    const controller=new AbortController();
    loadQueue(AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]))
      .then(rows=>{if(!controller.signal.aborted)setReports(rows);})
      .catch(()=>{if(!controller.signal.aborted)setMessage("failed");})
      .finally(()=>{if(!controller.signal.aborted)setBusy(false);});
    return ()=>controller.abort();
  },[dashboard,practice]);

  async function refresh(change) {
    if (busy) return;
    setMessage("");
    if (!change) {setStatus("");setSearch("");}
    if (practice) {
      setReports(change ? reports.map(r=>r.id===change.id?{...r,status:change.status}:r):examples);
      setMessage(change?"updated":"reset");
      return;
    }
    setBusy(true);
    try {
      if (change) {
        const response=await fetch("/api/reports",{method:"PATCH",headers:{"Content-Type":"application/json"},
          body:JSON.stringify(change),signal:AbortSignal.timeout(15000)});
        if (!response.ok) throw Error();
      }
      setReports(await loadQueue(AbortSignal.timeout(15000)));
      if (change) setMessage("updated");
    } catch {setReports(null);setMessage("failed");}
    finally {setBusy(false);}
  }

  const rows=reports || [];
  const visible=rows.filter(row=>(!status || row.status===status) &&
    [row.title,row.area,row.id,row.category,row.concern_date,row.created_at?.slice(0,10)].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  const options=REPORT_STATUSES.map(value=><option key={value} value={value}>{title(value)}</option>);
  return <details open={dashboard} className="eco-surface home-area-fields px-4 pb-4 no-print">
    <summary>{practice?t("Practice queue","ಅಭ್ಯಾಸದ ವರದಿಗಳು"):t("Administrator review","ನಿರ್ವಾಹಕರ ವರದಿ ಪರಿಶೀಲನೆ")}</summary>
    {reports && <>
      <div className="trend-stats mb-4">
        <span>{t("Total","ಒಟ್ಟು")}<b>{rows.length}</b></span>
        {REPORT_STATUSES.map(value=><span key={value}>{title(value)}<b>{rows.filter(r=>r.status===value).length}</b></span>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 mb-3">
        <label className="eco-field">{t("Search reports","ವರದಿ ಹುಡುಕಿ")}
          <input type="search" className="eco-select" value={search} onChange={e=>setSearch(e.target.value)}
            placeholder={t("Place, category, ID or YYYY-MM-DD","ಸ್ಥಳ, ವರ್ಗ, ಸಂಖ್ಯೆ ಅಥವಾ YYYY-MM-DD")}/></label>
        <label className="eco-field">{t("Filter by status","ಸ್ಥಿತಿಯ ಪ್ರಕಾರ ಆಯ್ಕೆಮಾಡಿ")}
          <select className="eco-select" value={status} onChange={e=>setStatus(e.target.value)}>
            <option value="">{t("All statuses","ಎಲ್ಲ ಸ್ಥಿತಿಗಳು")}</option>{options}
          </select></label>
      </div>
    </>}
    <button className="eco-page-action" disabled={busy} onClick={()=>refresh()}>
      {practice?t("Reset demo","ಅಭ್ಯಾಸ ಮರುಹೊಂದಿಸಿ"):reports?t("Refresh reports","ಮತ್ತೆ ಪಡೆಯಿರಿ"):t("Load private reports","ಖಾಸಗಿ ವರದಿಗಳನ್ನು ಪಡೆಯಿರಿ")}
    </button>
    <p role="status" className="mt-2 text-sm">{busy?t("Checking reports…","ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…"):message==="updated"?
      (practice?t("Practice status changed on this page only.","ಈ ಪುಟದಲ್ಲಿ ಮಾತ್ರ ಸ್ಥಿತಿ ಬದಲಾಗಿದೆ."):t("Status updated.","ಸ್ಥಿತಿ ಬದಲಾಗಿದೆ.")):
      message==="reset"?t("Demo reset.","ಮರುಹೊಂದಿಸಲಾಗಿದೆ."):""}</p>
    {message==="failed" && <p role="alert">{t("Status unconfirmed. Check your session and reload before retrying.","ಸ್ಥಿತಿ ಖಚಿತವಾಗಿಲ್ಲ. ಮತ್ತೆ ಲಾಗಿನ್ ಮಾಡಿ ಪರಿಶೀಲಿಸಿ.")}</p>}
    {reports && !visible.length && <p>{t("No matching reports.","ಹೊಂದುವ ವರದಿಗಳಿಲ್ಲ.")}</p>}
    {visible.map(row=><article key={row.id} className="eco-figure my-3 break-words">
      <div className="flex flex-wrap justify-between gap-2 items-start">
        <h3 className="font-semibold">{row.title}</h3>
        <strong className="rounded-lg bg-emerald-50 px-3 py-1 text-sm text-emerald-900">{title(row.status)}</strong>
      </div>
      <p className="text-sm my-2">{row.area} · {row.category} · …{row.id.slice(-8)}</p>
      <p className="text-sm">{t("Concern date","ಘಟನೆಯ ದಿನಾಂಕ")} {row.concern_date} · {t("Submitted","ಸಲ್ಲಿಸಿದ ದಿನಾಂಕ")} {row.created_at?.slice(0,10)}</p>
      <p className="mt-2">{row.description}</p>
      <form key={row.status} className="flex flex-wrap gap-3 items-end mt-3" onSubmit={event=>{
        event.preventDefault();
        const next=new FormData(event.currentTarget).get("status");
        if (next!==row.status && (practice || window.confirm(t("Change this report to ","ವರದಿಯ ಸ್ಥಿತಿ ಬದಲಿಸಬೇಕೇ? ")+title(next)+"?"))) refresh({id:row.id,status:next});
      }}>
        <label className="eco-field">{t("Status","ಸ್ಥಿತಿ")}
          <select name="status" className="eco-select" defaultValue={row.status}>{options}</select>
        </label>
        <button disabled={busy} className="eco-page-action">{t("Update status","ಸ್ಥಿತಿ ಬದಲಿಸಿ")}</button>
      </form>
      {!practice && <PrivateDetails row={row} t={t}/>}
    </article>)}
  </details>;
}
