"use client";

import { useState } from "react";
import { REPORT_STATUSES } from "@/lib/schemas";
import { useLanguage } from "@/context/LanguageContext";

export function ReportReview() {
  const kn = useLanguage().lang === "kn";
  const [reports, setReports] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const titles = kn ? ["ಸಲ್ಲಿಸಲಾಗಿದೆ","ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ","ದೃಢೀಕರಿಸಲಾಗಿದೆ","ಪರಿಹರಿಸಲಾಗಿದೆ","ತಿರಸ್ಕರಿಸಲಾಗಿದೆ"]
    : ["Submitted","Under review","Verified","Resolved","Rejected"];

  async function refresh(change) {
    setFailed(false);
    setBusy(true);
    try {
      if (change) {
        const response = await fetch("/api/reports", {
          method:"PATCH", headers:{"Content-Type":"application/json"},
          body:JSON.stringify(change), signal:AbortSignal.timeout(15000),
        });
        if (!response.ok) throw Error();
      }
      const response = await fetch("/api/reports?scope=staff", {cache:"no-store", signal:AbortSignal.timeout(15000)});
      if (!response.ok) throw Error();
      setReports((await response.json()).reports);
    } catch {
      setReports(null);
      setFailed(true);
    } finally { setBusy(false); }
  }

  return <details className="eco-surface home-area-fields px-4">
    <summary>{kn ? "ನಿರ್ವಾಹಕರ ವರದಿ ಪರಿಶೀಲನೆ" : "Administrator review"}</summary>
    <button className="eco-page-action" disabled={busy} onClick={()=>refresh()}>
      {kn ? "ಖಾಸಗಿ ವರದಿಗಳನ್ನು ಪಡೆಯಿರಿ" : "Load private reports"}
    </button>
    {busy && <p role="status">{kn?"ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…":"Checking reports…"}</p>}
    {failed && <p role="alert">{kn?"ಸ್ಥಿತಿ ಖಚಿತವಾಗಿಲ್ಲ. ಮತ್ತೆ ಲಾಗಿನ್ ಮಾಡಿ ವರದಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.":"Status unconfirmed. Check your session and reload before retrying."}</p>}
    {reports?.length===0 && <p>{kn?"ವರದಿಗಳಿಲ್ಲ":"No reports yet."}</p>}
    {reports?.map(row=><article key={row.id} className="eco-figure my-3 break-words">
      <h3 className="font-semibold">{row.title}</h3>
      <p>{row.area} · {row.concern_date} · …{row.id.slice(-8)}</p>
      <p>{row.description}</p>
      <form key={row.status} className="flex flex-wrap gap-3 items-end mt-3" onSubmit={event=>{
        event.preventDefault();
        const status = new FormData(event.currentTarget).get("status");
        if (status!==row.status && window.confirm(kn?"ವರದಿಯ ಸ್ಥಿತಿ ಬದಲಿಸಬೇಕೇ?":"Update the status of this report?")) refresh({id:row.id, status});
      }}>
        <label className="eco-field">{kn?"ಸ್ಥಿತಿ":"Status"}
          <select name="status" className="eco-select" defaultValue={row.status}>
            {REPORT_STATUSES.map((status,i)=><option key={status} value={status}>{titles[i]}</option>)}
          </select>
        </label>
        <button disabled={busy} className="eco-page-action">{kn?"ಸ್ಥಿತಿ ಬದಲಿಸಿ":"Update status"}</button>
      </form>
    </article>)}
  </details>;
}
