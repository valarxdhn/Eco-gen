"use client";

import { useEffect, useRef, useState } from "react";
import { FileDown, ShieldCheck } from "lucide-react";

const storageKey = "ecogene.saved-receipts.v1";
const validCode = /^EG(?:1|D)\.[a-z0-9-]{1,48}\.[\w-]{43}$/;

const stages = {
  submitted: ["Submitted", "ಸಲ್ಲಿಸಲಾಗಿದೆ", "EcoGene received the report. Review is pending.", "ವರದಿ ತಲುಪಿದೆ. ಪರಿಶೀಲನೆ ಇನ್ನೂ ಆರಂಭವಾಗಿಲ್ಲ."],
  under_review: ["Under review", "ಪರಿಶೀಲನೆ ನಡೆಯುತ್ತಿದೆ", "The team is checking your report.", "ತಂಡವು ನಿಮ್ಮ ವರದಿಯನ್ನು ಪರಿಶೀಲಿಸುತ್ತಿದೆ."],
  verified: ["Verified", "ದೃಢೀಕರಿಸಲಾಗಿದೆ", "The team verified the report. Resolution has not been recorded.", "ವರದಿಯನ್ನು ದೃಢೀಕರಿಸಲಾಗಿದೆ. ಸಮಸ್ಯೆ ಪರಿಹಾರವಾದ ಬಗ್ಗೆ ಇನ್ನೂ ದಾಖಲೆ ಇಲ್ಲ."],
  resolved: ["Resolved", "ಪರಿಹರಿಸಲಾಗಿದೆ", "An administrator marked the concern resolved.", "ನಿರ್ವಾಹಕರು ಸಮಸ್ಯೆ ಪರಿಹಾರವಾಗಿದೆ ಎಂದು ದಾಖಲಿಸಿದ್ದಾರೆ."],
  rejected: ["Rejected", "ತಿರಸ್ಕರಿಸಲಾಗಿದೆ", "The report was not accepted after review.", "ಪರಿಶೀಲನೆಯ ನಂತರ ವರದಿಯನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿಲ್ಲ."],
};

export function ReportTracker({ issued, kn }) {
  const t = (en, ka) => kn ? ka : en;
  const [saved, setSaved] = useState([]);
  const [storageError, setStorageError] = useState(false);
  const [code, setCode] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const request = useRef(null);
  const panel = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const data = JSON.parse(localStorage.getItem(storageKey) || "[]");
        if (Array.isArray(data)) setSaved(data.filter(v => typeof v === "string" && validCode.test(v)).slice(0, 20));
      } catch { setStorageError(true); }
    }, 0);
    return () => { clearTimeout(timer); request.current?.abort(); };
  }, []);

  function choose(value) {
    request.current?.abort();
    setBusy(false);
    setResult(null);
    setCode(value);
  }

  useEffect(() => {
    if (!issued.length) return;
    const timer = setTimeout(() => {
      choose(issued[0]);
      panel.current.open = true;
      panel.current.scrollIntoView({block:"start"});
    }, 0);
    return () => clearTimeout(timer);
  }, [issued]);

  function store(next) {
    try {
      if (next.length) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
      setSaved(next);
      setStorageError(false);
    } catch { setStorageError(true); }
  }

  const token = code.trim();
  const recent = [...new Set([...issued, ...saved])];
  const canKeep = issued.includes(token) || !!result?.status || saved.includes(token);
  async function check(event) {
    event.preventDefault();
    if (busy) return;
    if (!validCode.test(token)) { setResult({error:404}); return; }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch("/api/reports/track", {
        method:"POST", headers:{"X-EcoGene-Receipt":token}, cache:"no-store",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
      });
      const data = await response.json();
      if (!controller.signal.aborted) setResult(response.ok && Object.hasOwn(stages, data.status) ? data : {error:response.status || 503});
    } catch {
      if (!controller.signal.aborted) setResult({error:503});
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const stage = result?.status && stages[result.status];
  const date = value => new Date(value).toLocaleString(kn ? "kn-IN" : "en-IN", {dateStyle:"medium", timeStyle:"short", timeZone:"Asia/Kolkata"}) + " IST";
  return <details ref={panel} className="eco-surface home-area-fields px-4 receipt-panel">
    <summary><ShieldCheck className="inline mr-2" size={18} aria-hidden="true"/>{t("Track my report","ನನ್ನ ವರದಿಯ ಸ್ಥಿತಿ ನೋಡಿ")}</summary>
    <div className="space-y-3 text-sm">
      {issued.includes(token) && <p className="font-semibold" role="status">{t("Report received. Download your receipt before leaving.","ವರದಿ ತಲುಪಿದೆ. ಈ ಪುಟದಿಂದ ಹೊರಡುವ ಮೊದಲು ರಸೀದಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.")}</p>}
      <p>{t("Anyone with your code can check the status. Keep it private. Older ID-only receipts need staff assistance.","ಕೋಡ್ ಇರುವವರು ವರದಿಯ ಸ್ಥಿತಿ ನೋಡಬಹುದು. ಅದನ್ನು ಖಾಸಗಿಯಾಗಿ ಇಡಿ. ಹಳೆಯ ರಸೀದಿಯಲ್ಲಿ ಸಂಖ್ಯೆ ಮಾತ್ರ ಇದ್ದರೆ ಸಿಬ್ಬಂದಿಯ ನೆರವು ಪಡೆಯಿರಿ.")}</p>
      {recent.length > 0 && <label className="eco-field">{t("Recent and saved receipts","ಇತ್ತೀಚಿನ ಮತ್ತು ಉಳಿಸಿದ ರಸೀದಿಗಳು")}
        <select className="eco-select" value={recent.includes(token) ? token : ""} onChange={e=>choose(e.target.value)}>
          <option value="">{t("Enter another code","ಬೇರೆ ಕೋಡ್ ನಮೂದಿಸಿ")}</option>
          {recent.map(value => <option key={value} value={value}>…{value.split(".")[1].slice(-8)} · {saved.includes(value) ? t("Saved","ಉಳಿಸಲಾಗಿದೆ") : t("This visit","ಈ ಬಾರಿ")}</option>)}
        </select>
      </label>}
      <form onSubmit={check} className="space-y-3">
        <label className="eco-field">{t("Private tracking code","ಖಾಸಗಿ ಕೋಡ್")}
          <input className="eco-select" required autoComplete="off" spellCheck="false" maxLength={128} value={code} placeholder="EG1.…" onChange={e=>choose(e.target.value)}/>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="eco-action eco-action-primary" disabled={busy || !token}>{busy ? t("Checking…","ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…") : t("Check status","ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ")}</button>
          {canKeep && <>
            <a className="eco-page-action" download="EcoGene-receipt.txt" href={"data:text/plain;charset=utf-8,"+encodeURIComponent(t("EcoGene private tracking code","ಇಕೋಜೀನ್ ಖಾಸಗಿ ಕೋಡ್")+"\n"+token+"\n"+t("Use Track my report at","ವರದಿಯ ಸ್ಥಿತಿ ಇಲ್ಲಿ ನೋಡಿ")+" https://ecogene-watch.vercel.app/reports")}>
              <FileDown size={16} aria-hidden="true"/>{t("Download receipt","ರಸೀದಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ")}
            </a>
            {saved.includes(token) ? <button type="button" className="eco-page-action" onClick={()=>{store(saved.filter(v=>v!==token));choose("")}}>{t("Forget saved receipt","ಉಳಿಸಿದ ರಸೀದಿ ತೆಗೆದುಹಾಕಿ")}</button> :
              <button type="button" className="eco-page-action" disabled={saved.length >= 20} onClick={()=>store([token,...saved])}>{t("Save on this device","ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿ")}</button>}
          </>}
        </div>
      </form>
      {saved.length >= 20 && <p>{t("Remove a saved receipt to save another.","ಹೊಸ ರಸೀದಿ ಉಳಿಸಲು ಹಳೆಯದೊಂದನ್ನು ತೆಗೆದುಹಾಕಿ.")}</p>}
      {storageError && <p role="alert">{t("Device storage unavailable. Keep the downloaded receipt.","ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲು ಆಗಲಿಲ್ಲ. ಡೌನ್‌ಲೋಡ್ ಮಾಡಿದ ರಸೀದಿ ಇಟ್ಟುಕೊಳ್ಳಿ.")}</p>}
      {result?.error && <p role="alert">{result.error===404 ? t("Check the full tracking code on your receipt.","ರಸೀದಿಯಲ್ಲಿರುವ ಪೂರ್ಣ ಕೋಡ್ ಪರಿಶೀಲಿಸಿ.") : result.error===429 ? t("Please wait a minute and try again.","ಒಂದು ನಿಮಿಷ ಬಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.") : t("Status unavailable. Retry with the same code.","ಸ್ಥಿತಿ ಲಭ್ಯವಿಲ್ಲ. ಇದೇ ಕೋಡ್ ಬಳಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.")}</p>}
      {stage && <div className="eco-figure space-y-1" role="status">
        <strong className="text-lg text-emerald-900">{t(stage[0],stage[1])}</strong>
        <p>{t(stage[2],stage[3])}</p>
        <p>{t("Submitted","ಸಲ್ಲಿಸಿದ ಸಮಯ")} · {date(result.submitted)}</p>
        {result.reviewed && <p>{t("Last review","ಕೊನೆಯ ಪರಿಶೀಲನೆ")} · {date(result.reviewed)}</p>}
        <p>{t("EcoGene status only. This does not confirm government registration.","ಇದು ಇಕೋಜೀನ್‌ನಲ್ಲಿನ ಸ್ಥಿತಿ ಮಾತ್ರ. ಸರ್ಕಾರಿ ನೋಂದಣಿ ದೃಢಪಟ್ಟಿಲ್ಲ.")}</p>
      </div>}
    </div>
  </details>;
}
