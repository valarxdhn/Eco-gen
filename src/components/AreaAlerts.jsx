"use client";

import {LocalDay} from "@/context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import { liveFlags } from "@/lib/liveFlags";
import Link from "next/link";
import { Bell, BellOff, TriangleAlert } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

const report = "https://ejalshakti.gov.in/WQMIS/Report/Labtesting_source_deleivery";

export function AreaAlerts({district,block="",village="",onArea}) {
  if (!district) return null;
  const query = new URLSearchParams({district,block,village}).toString();
  return <Watch onArea={onArea} key={query} query={query} area={[village,block,district].filter(Boolean).join(" · ")} />;
}

function Watch({query,area,onArea}) {
  const {lang} = useLanguage();
  const kn = lang==="kn";
  const t = (en,ka)=>kn?ka:en;
  const [data,setData] = useState();
  const [error,setError] = useState(false);
  const [checking,setChecking] = useState(true);
  const [notice,setNotice] = useState("off");
  const [showExample,setShowExample] = useState(false);
  const [example,setExample] = useState();
  useEffect(()=>{
    if (!showExample) return;
    const controller = new AbortController();
    fetch("/api/alerts/area?example=karnataka",{
      cache:"no-store",signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])
    }).then(res=>{
      if (!res.ok) throw Error();
      return res.json();
    }).then(result=>{ if (!controller.signal.aborted) setExample(result.example); })
      .catch(()=>{ if (!controller.signal.aborted) setExample(false); });
    return ()=>controller.abort();
  },[showExample]);
  const enabled = useRef(false);
  const refresh = useRef(null);
  useEffect(()=>{
    const controller = new AbortController();
    let busy=false;
    let previous;
    let last=0;
    async function check() {
      if (busy || controller.signal.aborted) return;
      busy=true;
      last=Date.now();
      setChecking(true);
      try {
        const res = await fetch("/api/alerts/area?"+query,{cache:"no-store",
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(18000)])});
        if (!res.ok) throw Error();
        const result=await res.json();
        if (controller.signal.aborted) return;
        const {previous:next,fresh}=liveFlags(previous,result);
        previous=next;
        // Preserve a successful live check when the API can only return its archive.
        // Watch remounts on every scope change, so these results cannot cross locations.
        const offline=result.snapshotOnly && result.liveCount===null;
        const checked=new Date();
        setData(last=>offline && last && !last.snapshotOnly ? last : {...result,checked});
        setError(offline);
        if (enabled.current && fresh.length) {
          try {
            new Notification("EcoGene", {body:kn?"ಹೊಸ ನೀರಿನ ಪರೀಕ್ಷೆಯ ಎಚ್ಚರಿಕೆ. ವಿವರಗಳಿಗೆ EcoGene ತೆರೆಯಿರಿ.":"New water quality flag. Open EcoGene for the test details."});
          } catch {
            enabled.current=false;
            setNotice("unavailable");
          }
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        busy=false;
        if (!controller.signal.aborted) setChecking(false);
      }
    }
    const tick=()=>{ if (!document.hidden && Date.now()-last>=300000) check(); };
    refresh.current=check;
    const initial=setTimeout(check,0);
    const timer=setInterval(tick,300000);
    document.addEventListener("visibilitychange",tick);
    return ()=>{
      controller.abort();
      clearTimeout(initial);
      clearInterval(timer);
      document.removeEventListener("visibilitychange",tick);
    };
  },[query,kn]);

  async function toggle() {
    if (enabled.current) {
      enabled.current=false;
      setNotice("off");
      return;
    }
    setNotice("asking");
    try {
      if (!window.isSecureContext || !("Notification" in window)) throw Error();
      const permission=await Notification.requestPermission();
      enabled.current=permission==="granted";
      setNotice(enabled.current?"on":"denied");
    } catch { setNotice("unavailable"); }
  }

  const recent = data?.alerts.filter(r=>!error && r.recent && !r.archived && !data.snapshotOnly) || [];
  const older = data?.alerts.filter(r=>error || !r.recent || r.archived || data.snapshotOnly) || [];
  const Icon = recent.length ? TriangleAlert : Bell;
  function item(row) {
    return <div key={row.id} className="border-t border-black/15 py-3 text-sm break-words">{row.collected > row.tested && <strong>{t("Date conflict. Confirm with the laboratory.","ದಿನಾಂಕಗಳಲ್ಲಿ ವ್ಯತ್ಯಾಸವಿದೆ. ಪ್ರಯೋಗಾಲಯದಲ್ಲಿ ಖಚಿತಪಡಿಸಿ.")} </strong>}{row.archived && <strong>{t("Archived sample","ಹಿಂದಿನ ಮಾದರಿ")} · </strong>}
      <strong>{[row.village,row.block,row.district].filter(Boolean).join(" · ")}</strong>
      <p>{t("Tested","ಪರೀಕ್ಷೆ")} <LocalDay value={row.tested}/> {row.collected && <> · {t("Collected","ಸಂಗ್ರಹ")} <LocalDay value={row.collected}/></>}</p>
      {row.readings.map((r,i)=><div key={i}>{r.name} <strong>{r.value} {r.unit}</strong></div>)}
      {!row.readings.length && <p>{t("Parameter details unavailable.","ಮಾಪನದ ವಿವರಗಳು ಲಭ್ಯವಿಲ್ಲ.")}</p>}
      <p>{row.lab} · {t("Sample","ಮಾದರಿ")} {row.id}</p>
    </div>;
  }

  return <section id="alerts" aria-label={t("Water pollution alerts","ಜಲ ಮಾಲಿನ್ಯ ಎಚ್ಚರಿಕೆಗಳು")}
    className={"no-print my-4 rounded-xl border p-4 sm:p-5 "+(recent.length?"border-amber-400 bg-amber-50 text-amber-950":"border-slate-300 bg-white text-slate-900")}>
    <h2 className="flex items-center gap-2 text-lg font-bold"><Icon size={20} aria-hidden="true" />
      {t("Water pollution alerts","ಜಲ ಮಾಲಿನ್ಯ ಎಚ್ಚರಿಕೆಗಳು")}</h2>
    <p className="font-semibold">{area}</p>
    <div role="status" aria-live="polite" className="my-2">
      {checking && !data && t("Checking laboratory results…","ಪರೀಕ್ಷಾ ಫಲಿತಾಂಶಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…")}
      {error && <p className="font-semibold text-red-800">{t("Could not refresh alerts. Any results shown are from the last check.","ಎಚ್ಚರಿಕೆಗಳನ್ನು ನವೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ. ಹಿಂದಿನ ಫಲಿತಾಂಶಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ.")}</p>}
      {data && !error && <div className="font-semibold">
        {data.coverage.latest && <p>{t("Latest reported test","ಇತ್ತೀಚಿನ ಪರೀಕ್ಷೆ")} · <LocalDay value={data.coverage.latest}/></p>}
        {Number.isInteger(data.recentCount) && <>
          <p>{t("Published tap samples collected in the past 30 days, excluding archive","ಹಿಂದಿನ ಸಂಗ್ರಹ ಹೊರತುಪಡಿಸಿ ಕಳೆದ 30 ದಿನಗಳ ನಳ್ಳಿ ಮಾದರಿಗಳು")} · {data.recentCount}
          {" / "}{data.coverage.count} {t("samples including archive","ಹಿಂದಿನ ದಾಖಲೆಗಳೂ ಸೇರಿದಂತೆ")}</p>
          {data.recentCount===0 && <strong>{t("No recent samples in the available non-archive records","ಲಭ್ಯ ಹೊಸ ದಾಖಲೆಗಳಲ್ಲಿ ಇತ್ತೀಚಿನ ಮಾದರಿಗಳಿಲ್ಲ")}</strong>}
        </>}
      </div>}
      {data && <p className="font-bold">{!error && !data.snapshotOnly && recent.some(row=>!row.archived)
        ? t("Concern found in a recent tap sample","ಇತ್ತೀಚಿನ ನಳ್ಳಿ ಮಾದರಿಯಲ್ಲಿ ಸಮಸ್ಯೆ ಕಂಡುಬಂದಿದೆ")
        : t("Not enough evidence about your current supply","ನಿಮ್ಮ ಈಗಿನ ನೀರಿನ ಬಗ್ಗೆ ಸಾಕಷ್ಟು ಮಾಹಿತಿ ಇಲ್ಲ")}</p>}
      {data?.snapshotOnly && !error && <p>{t("Historical snapshot only. No matching observation in the current feed.","ಹಿಂದಿನ ದಾಖಲೆಗಳು ಮಾತ್ರ. ಹೊಸ ಫಲಿತಾಂಶಗಳು ಲಭ್ಯವಿಲ್ಲ.")}</p>}
      {data && !error && !data.snapshotOnly && data.recentCount!==0 && (!data.covered ? t("No household tap tests found here for this reporting year. Water quality is unknown.","ಲಭ್ಯವಿರುವ ದಾಖಲೆಗಳಲ್ಲಿ ಹೊಂದುವ ಮನೆಯ ನಳ್ಳಿ ಪರೀಕ್ಷೆಗಳಿಲ್ಲ.") :
        recent.length ? <strong>{recent.length} {t(recent.length === 1 ? "flagged tap sample collected in the last 30 days" : "flagged tap samples collected in the last 30 days","ಕಳೆದ 30 ದಿನಗಳಲ್ಲಿ ಸಂಗ್ರಹಿಸಿದ ಕಲುಷಿತವೆಂದು ಗುರುತಿಸಿದ ನಳ್ಳಿ ಮಾದರಿಗಳು")}</strong> :
        t("No recent flags in available records. Recent tests may be missing.","ಕಳೆದ 30 ದಿನಗಳಲ್ಲಿ ಸಂಗ್ರಹಿಸಿದ ಮಾದರಿಗಳಿಗೆ ಎಚ್ಚರಿಕೆ ಕಂಡುಬಂದಿಲ್ಲ. ಇತ್ತೀಚಿನ ಪರೀಕ್ಷೆಗಳು ಲಭ್ಯವಿಲ್ಲದಿರಬಹುದು."))}
    </div>
    {data?.coverage?.count>0 && <p className="text-sm">
      {t("Tap samples including archive","ಹಿಂದಿನ ದಾಖಲೆ ಸೇರಿ ನಳ್ಳಿ ಮಾದರಿಗಳು")} · <strong>{data.coverage.count}</strong>
      {data.liveCount!=null && <> · {t("Matching L2 database samples","ದತ್ತಸಂಚಯದಲ್ಲಿ ಹೊಂದುವ ಮಾದರಿಗಳು")} {data.liveCount}</>}

    </p>}
    {recent.slice(0,2).map(item)}
    {recent.length>2 && <details><summary className="cursor-pointer py-2">{t("More recent flags","ಇನ್ನಷ್ಟು ಎಚ್ಚರಿಕೆಗಳು")} ({recent.length-2})</summary>{recent.slice(2).map(item)}</details>}
    {older.length>0 && <details><summary className="cursor-pointer py-2 font-semibold">{t("Previous, archived or undated flags","ಹಳೆಯ ಎಚ್ಚರಿಕೆಗಳು ಅಥವಾ ಸಂಗ್ರಹದ ದಿನಾಂಕ ಲಭ್ಯವಿಲ್ಲ")} ({older.length})</summary>{older.map(item)}</details>}
    {data && !recent.length && <>
      {data.wider?.length>0 && <div className="my-3 rounded-lg bg-slate-50 p-3 text-sm">
        <h3 className="font-semibold">{t("Wider area coverage","ವಿಸ್ತೃತ ಪ್ರದೇಶದ ಪರೀಕ್ಷೆಗಳು")}</h3>
        <p>{t("These totals cover the whole block or district. They do not describe your tap.","ಇವು ಇಡೀ ತಾಲ್ಲೂಕು ಅಥವಾ ಜಿಲ್ಲೆಯ ಒಟ್ಟು ಸಂಖ್ಯೆಗಳು. ನಿಮ್ಮ ನಳ್ಳಿಯ ಫಲಿತಾಂಶಗಳಲ್ಲ.")}</p>
        {data.wider.map(parent=><div key={parent.block || "district"} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 py-2">
          <div>{parent.block || parent.district} · {parent.block?t("Block","ತಾಲ್ಲೂಕು"):t("District","ಜಿಲ್ಲೆ")}
            <p>{t("Tap samples","ನಳ್ಳಿ ಮಾದರಿಗಳು")} · <strong>{parent.count}</strong>{parent.latest && " · "+t("Latest test","ಇತ್ತೀಚಿನ ಪರೀಕ್ಷೆ")+" "+parent.latest}</p>
          </div>
          {parent.count>0 && onArea && <button type="button" className="eco-page-action" onClick={()=>onArea(parent)}>
            {parent.block?t("View block results","ತಾಲ್ಲೂಕಿನ ಫಲಿತಾಂಶ ನೋಡಿ"):t("View district results","ಜಿಲ್ಲೆಯ ಫಲಿತಾಂಶ ನೋಡಿ")}
          </button>}
        </div>)}
      </div>}
      <div className="my-3 flex flex-wrap items-center gap-3">
        <Link href="/laboratories" className="eco-page-action">{t("Find a water testing lab","ನೀರಿನ ಪರೀಕ್ಷಾ ಪ್ರಯೋಗಾಲಯ ಹುಡುಕಿ")}</Link>
        <Link href="/reports" className="eco-page-action">{t("Report a water problem","ನೀರಿನ ಸಮಸ್ಯೆ ತಿಳಿಸಿ")}</Link>
      </div>
    </>}
    <button type="button" className="my-2 py-2 text-sm font-semibold text-sky-800 underline" aria-expanded={showExample}
      onClick={()=>{setExample(undefined);setShowExample(!showExample);}}>
      {showExample?t("Close example","ಉದಾಹರಣೆ ಮುಚ್ಚಿ"):t("See a real Karnataka alert example","ಕರ್ನಾಟಕದ ನೈಜ ಎಚ್ಚರಿಕೆಯ ಉದಾಹರಣೆ ನೋಡಿ")}
    </button>
    {showExample && <aside className="mb-3 rounded-lg border border-sky-200 bg-sky-50 p-4 text-sky-950" role="status">
      <h3 className="font-semibold">{t("Example only · Karnataka","ಉದಾಹರಣೆ ಮಾತ್ರ · ಕರ್ನಾಟಕ")}</h3>
      <p className="mb-2 text-sm">{t("This published sample is shown for demonstration. Your selected area and notifications are unchanged.","ಈ ಪ್ರಕಟಿತ ಮಾದರಿ ಪ್ರದರ್ಶನಕ್ಕಾಗಿ ಮಾತ್ರ. ನಿಮ್ಮ ಆಯ್ಕೆ ಮತ್ತು ಸೂಚನೆಗಳು ಬದಲಾಗಿಲ್ಲ.")}</p>
      {example ? <>
        <strong>{example.recent?t("Recent flagged sample","ಇತ್ತೀಚಿನ ಎಚ್ಚರಿಕೆ"):t("Historical or undated flag","ಹಳೆಯ ಅಥವಾ ದಿನಾಂಕವಿಲ್ಲದ ಎಚ್ಚರಿಕೆ")}</strong>
        {item(example)}
      </> : example===undefined?t("Loading example…","ಉದಾಹರಣೆ ಪಡೆಯಲಾಗುತ್ತಿದೆ…"):t("No example available right now.","ಸದ್ಯ ಉದಾಹರಣೆ ಲಭ್ಯವಿಲ್ಲ.")}
    </aside>}
    {data?.captured && <p className="text-sm">{t("Household test snapshot","ನಳ್ಳಿ ನೀರಿನ ಪರೀಕ್ಷಾ ದಾಖಲೆ")} · {data.captured}
      {data.snapshotOnly && <strong> · {t("Showing archived tests only.","ನವೀಕರಣ ಲಭ್ಯವಿಲ್ಲ. ಹಿಂದಿನ ಪರೀಕ್ಷೆಗಳು ಮಾತ್ರ.")}</strong>}
    </p>}
    <p className="text-sm"><a href={report} className="underline">JJM WQMIS L2</a> {data?.year} · {t("Partial coverage. These tests cannot confirm current drinking water safety. Check with your local water supplier for current advice.","ಭಾಗಶಃ ಮಾಹಿತಿ. ಈ ಪರೀಕ್ಷೆಗಳು ಇಂದಿನ ಕುಡಿಯುವ ನೀರಿನ ಸುರಕ್ಷತೆಯನ್ನು ಖಚಿತಪಡಿಸುವುದಿಲ್ಲ. ಸ್ಥಳೀಯ ನೀರು ಸರಬರಾಜು ಇಲಾಖೆಯನ್ನು ಸಂಪರ್ಕಿಸಿ.")}</p>
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button type="button" className="eco-page-action" disabled={checking} onClick={()=>refresh.current?.()}>{checking?t("Checking…","ಪರಿಶೀಲನೆ…"):t("Check alerts","ಎಚ್ಚರಿಕೆ ಪರಿಶೀಲಿಸಿ")}</button>
      {data && <button type="button" className="eco-page-action" disabled={notice==="asking"} onClick={toggle}>
        {notice==="on"?<BellOff size={15}/>:<Bell size={15}/>}
        {notice==="on"?t("Turn notifications off","ಸೂಚನೆ ನಿಲ್ಲಿಸಿ"):t("Notify me of new flags","ಹೊಸ ಎಚ್ಚರಿಕೆ ತಿಳಿಸಿ")}
      </button>}
    </div>
    <p className="mt-2 text-sm">{data && t("Checked ","ಪರಿಶೀಲನೆ ")}{data?.checked.toLocaleTimeString(kn?"kn-IN":"en-IN",{hour:"2-digit",minute:"2-digit"})} {t("Checks every 5 minutes while visible. Notifications apply to this selection until you change it or leave the page.","ಪುಟ ತೆರೆದಿರುವಾಗ ಪ್ರತಿ 5 ನಿಮಿಷಕ್ಕೆ ಪರಿಶೀಲನೆ. ಆಯ್ಕೆ ಬದಲಿಸಿದರೆ ಅಥವಾ ಪುಟದಿಂದ ಹೊರಬಂದರೆ ಸೂಚನೆಗಳು ನಿಲ್ಲುತ್ತವೆ.")}</p>
    {["denied","unavailable"].includes(notice) && <p role="status">{t("Browser notifications unavailable. Alerts still appear here.","ಬ್ರೌಸರ್ ಸೂಚನೆಗಳು ಲಭ್ಯವಿಲ್ಲ. ಎಚ್ಚರಿಕೆಗಳು ಇಲ್ಲಿಯೇ ಕಾಣಿಸುತ್ತವೆ.")}</p>}
  </section>;
}
