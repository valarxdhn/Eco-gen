"use client";

import Link from "next/link";
import {briefUnits,labSummary} from "@/lib/labBrief";
import {Label,LocalDay,useLanguage} from "@/context/LanguageContext";
import { useCallback, useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { formatLocalDateTime } from "@/lib/format";

function LabSection({labs,from,to,onDates,kn,retry}){
  const t=(en,ka)=>kn?ka:en;
  if(!labs) return <p role="alert">{t("JJM results could not be loaded.","JJM ಫಲಿತಾಂಶಗಳನ್ನು ಪಡೆಯಲಾಗಲಿಲ್ಲ.")} <Button onClick={retry}><Label>Retry</Label></Button></p>;
  const stats=labSummary(labs.days,from,to);
  return <section className="space-y-3">
    <h2 className="eco-card-title">{t("Drinking water · laboratory tests","ಕುಡಿಯುವ ನೀರು · ಪ್ರಯೋಗಾಲಯದ ಪರೀಕ್ಷೆಗಳು")}</h2>
    <p className="text-sm"><a className="underline" href="https://ejalshakti.gov.in/WQMIS/">JJM WQMIS</a>
      {labs.captured&&<> · {t("Local copy","ಸ್ಥಳೀಯ ಪ್ರತಿ")} <LocalDay value={labs.captured}/></>}
      {stats.first&&<> · {t("Test dates","ಪರೀಕ್ಷೆಯ ದಿನಾಂಕಗಳು")} <LocalDay value={stats.first}/>{stats.first!==stats.last&&<> – <LocalDay value={stats.last}/></>}</>}
    </p>
    {(from||to)&&<p className="text-sm">{t("Selected dates","ಆಯ್ದ ಅವಧಿ")} · {from||"…"} – {to||"…"}</p>}
    {stats.first?<div className="grid gap-4 sm:grid-cols-2">
      {Object.entries(briefUnits).map(([key,unit])=>{
        const {sum,count}=stats[key];
        return <div className="eco-figure" key={key}>
          <p className="text-sm font-semibold">{key==="TDS"?t("Mean TDS","ಸರಾಸರಿ TDS"):t("Mean turbidity","ಸರಾಸರಿ ಮಸುಕುತನ")}</p>
          <p className="text-xl font-bold">{count?(sum/count).toFixed(key==="TDS"?1:2)+" "+unit:t("No measured value","ಅಳತೆ ಲಭ್ಯವಿಲ್ಲ")}</p>
          <p className="text-sm">{t("Readings used","ಬಳಸಿದ ಮಾಪನಗಳು")} · {count} / {stats.samples} {t("samples","ಮಾದರಿಗಳು")}</p>
        </div>;
      })}
    </div>:<p role="status" className="eco-status">{t("No eligible JJM turbidity or TDS readings for these dates.","ಈ ಅವಧಿಗೆ ಅರ್ಹವಾದ JJM ಮಸುಕುತನ ಅಥವಾ TDS ಮಾಪನಗಳು ಲಭ್ಯವಿಲ್ಲ.")}
      {stats.latest&&<> {t("Latest available test","ಲಭ್ಯವಿರುವ ಇತ್ತೀಚಿನ ಪರೀಕ್ಷೆ")} · <LocalDay value={stats.latest}/></>}</p>}
    {stats.conflicts>0&&<p className="text-sm">{t("Excluded because testing predates collection","ಸಂಗ್ರಹಕ್ಕೂ ಮುನ್ನ ಪರೀಕ್ಷೆ ಎಂದು ದಾಖಲಾಗಿರುವುದರಿಂದ ಕೈಬಿಟ್ಟ ಮಾದರಿಗಳು")} · {stats.conflicts}</p>}
    <p className="text-sm">{t("Only measured values with matching units are averaged. The full archive is concentrated in Yadgir. These averages cannot establish household water safety.","ಸರಿಯಾದ ಘಟಕದ ಅಳತೆಗಳನ್ನು ಮಾತ್ರ ಸರಾಸರಿಗೆ ಬಳಸಲಾಗಿದೆ. ಸಂಗ್ರಹದಲ್ಲಿನ ಹೆಚ್ಚಿನ ಮಾದರಿಗಳು ಯಾದಗಿರಿ ಜಿಲ್ಲೆಯವು. ಈ ಸರಾಸರಿಯಿಂದ ಮನೆಯ ನೀರಿನ ಸುರಕ್ಷತೆ ನಿರ್ಧರಿಸಲಾಗದು.")}</p>
    <div className="no-print flex flex-wrap items-center gap-3 text-sm font-semibold">
      {!stats.first&&stats.latest&&<Button onClick={()=>onDates(stats.latest)}>{t("Show latest test day","ಇತ್ತೀಚಿನ ಪರೀಕ್ಷೆಯ ದಿನ ನೋಡಿ")}</Button>}
      {(from||to)&&<button type="button" className="min-h-11 underline" onClick={()=>onDates("")}>{t("All dates","ಎಲ್ಲ ದಿನಾಂಕಗಳು")}</button>}
      <Link className="underline" href="/water-quality?source=laboratory">{t("Browse lab samples","ಪ್ರಯೋಗಾಲಯದ ಮಾದರಿಗಳನ್ನು ನೋಡಿ")}</Link>
    </div>
  </section>;
}

export function SituationBriefClient() {
  const kn=useLanguage().lang==="kn";
  const [error, setError] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [retry,setRetry]=useState(0);
  const [summary, setSummary] = useState({
    govCount: 0,
    total: 0,
    staff: null,
    turbAvg: "—",
    tdsAvg: "—",
    generatedAt: "",
  });

  const loadBrief = useCallback(async signal => {
    setError("");
    setSummary(old=>({...old,generatedAt:""}));
    if(fromDate && toDate && fromDate>toDate){
      setError("Choose an end date on or after the start date.");
      return;
    }
    const params = new URLSearchParams({ source: "gov", limit: "200" });
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);
    const read = async path => {
      const response = await fetch(path, { signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "A dataset could not be retrieved.");
      return data;
    };
    try {
      const [government, session, labs] = await Promise.all([
        read("/api/readings?" + params).catch(()=>null), read("/api/auth/session").catch(() => null),
        read("/api/brief").catch(()=>null),
      ]);
      const staff = session?.authenticated ? await Promise.all([
        read("/api/alerts?scope=staff&limit=100"),
        read("/api/reports?scope=staff"),
        read("/api/lab-records?scope=staff"),
      ]).then(([alerts, reports, labs]) => ({
        alerts: alerts.alerts,
        reports: reports.reports,
        labRecords: labs.records.filter(record => record.verified),
      })).catch(() => ({ unavailable: true })) : null;
      if (signal?.aborted) return;
      if(!government && !labs) throw Error("A dataset could not be retrieved.");
      const rows = government?.readings || [];
      const mean = (key, decimals) => {
        const values = rows.map(row => row[key]).filter(Number.isFinite);
        return values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(decimals) : "—";
      };
      setSummary({
        govCount: rows.length,
        total: government?.total,
        labs,
        staff,
        turbAvg: mean("turbidity_ntu", 2),
        tdsAvg: mean("tds_ppm", 1),
        generatedAt: new Date().toISOString(),
      });
      setError("");
    } catch (error) {
      if (!signal?.aborted) setError(error.message);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void loadBrief(controller.signal);
    });
    return () => controller.abort();
  }, [loadBrief,retry]);

  return (
    <div className="eco-surface space-y-6 p-4 sm:p-6">
      <header className="border-b border-[#101C2C] pb-3">
        <h1 className="eco-page-title">
          <Label>Community water situation brief</Label>
        </h1>
        <p className="text-xs text-[#3D566B] mt-1">
          {summary.generatedAt && !error && <>{kn?"ಸಿದ್ಧಪಡಿಸಿದ ಸಮಯ":"Generated"} {formatLocalDateTime(summary.generatedAt,kn?"kn-IN":undefined)} · </>}
          <Label>Karnataka government measurements</Label>
        </p>
      </header>
      <div className="no-print flex flex-wrap items-end justify-between gap-3 border-b border-[#D5E0E8] pb-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label htmlFor="brief-from" className="block text-xs font-semibold mb-1">
              <Label>From (UTC)</Label>
            </label>
            <input
              id="brief-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="eco-select"
            />
          </div>
          <div>
            <label htmlFor="brief-to" className="block text-xs font-semibold mb-1">
              <Label>To (UTC)</Label>
            </label>
            <input
              id="brief-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="eco-select"
            />
          </div>
        </div>
        <Button
          type="button"
          onClick={() => window.print()}
          disabled={!summary.generatedAt || Boolean(error) || !summary.labs || summary.total===undefined}
          className="h-auto max-w-full whitespace-normal py-2 bg-[#101C2C] text-[#F5F7FA] text-xs"
        >
          <Printer className="h-4 w-4 mr-1.5" aria-hidden="true" />
          <Label>Print / Save Situation Brief (PDF)</Label>
        </Button>
      </div>



      {error && <p role="alert">{kn&&error==="A dataset could not be retrieved."?"ಮಾಹಿತಿ ಪಡೆಯಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.":<Label>{error}</Label>} <Button onClick={() => setRetry(n=>n+1)}><Label>Retry</Label></Button></p>}
      {!summary.generatedAt && !error && <p role="status"><Label>Loading the situation brief…</Label></p>}
      {summary.generatedAt && !error && <>
      <LabSection labs={summary.labs} from={fromDate} to={toDate} kn={kn} retry={()=>setRetry(n=>n+1)}
        onDates={day=>{setFromDate(day);setToDate(day)}}/>
      {summary.total===undefined&&<p role="alert">{kn?"ಇತರ ಸರ್ಕಾರಿ ಅಳತೆಗಳನ್ನು ಪಡೆಯಲಾಗಲಿಲ್ಲ.":"Other government readings could not be loaded."} <Button onClick={()=>setRetry(n=>n+1)}><Label>Retry</Label></Button></p>}
      {summary.total>0&&<>
      <p className="text-sm">{kn?"ಇತರ ಸರ್ಕಾರಿ ಅಳತೆಗಳು":"Other government measurements"} · {summary.govCount} / {summary.total}</p>
      <section className="grid gap-4 sm:grid-cols-2 text-xs">
        <div className="eco-figure">
          <div className="text-[#3D566B] font-semibold">{kn?"ಸರಾಸರಿ ಮಸುಕುತನ":"Mean Turbidity"}</div>
          <div className="text-lg font-bold text-[#101C2C] mt-1">{summary.turbAvg} NTU</div>
        </div>
        <div className="eco-figure">
          <div className="text-[#3D566B] font-semibold">{kn?"ಸರಾಸರಿ TDS":"Mean TDS"}</div>
          <div className="text-lg font-bold text-[#101C2C] mt-1">{summary.tdsAvg} ppm</div>
        </div>
      </section>
      </>}
      {summary.staff === null && <p className="text-sm"><Label>Private incident and laboratory records are unavailable.</Label></p>}
      {summary.staff?.unavailable && <p role="status" className="text-sm"><Label>Staff records are temporarily unavailable.</Label></p>}
      {summary.staff && !summary.staff.unavailable && <section className="grid gap-4 sm:grid-cols-2 text-xs" aria-label={kn?"ಸಿಬ್ಬಂದಿ ದಾಖಲೆಗಳು":"Staff records"}>
        <div className="eco-figure">
          <div className="text-[#3D566B] font-semibold"><Label>Alerts Logged</Label></div>
          <div className="text-lg font-bold text-[#101C2C] mt-1">
            {summary.staff.alerts.length}
          </div>
          <div className="text-[#3D566B]">
            {kn?"ಸಕ್ರಿಯ":"Active"} · {summary.staff.alerts.filter((a) => a.status === "active").length}
          </div>
        </div>
        <div className="eco-figure">
          <div className="text-[#3D566B] font-semibold"><Label>Reports &amp; Verified Lab</Label></div>
          <div className="text-lg font-bold text-[#101C2C] mt-1">
            {summary.staff.reports.length} / {summary.staff.labRecords.length}
          </div>
          <div className="text-[#3D566B]"><Label>Community / Lab Verified</Label></div>
        </div>
      </section>}
      </>}

      <DisclaimerBanner />
    </div>
  );
}
