"use client";

import {Label,useLanguage} from "@/context/LanguageContext";
import { useCallback, useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { formatLocalDateTime } from "@/lib/format";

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
      const [government, session] = await Promise.all([
        read("/api/readings?" + params), read("/api/auth/session").catch(() => null),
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
      const rows = government.readings;
      const mean = (key, decimals) => {
        const values = rows.map(row => row[key]).filter(Number.isFinite);
        return values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(decimals) : "—";
      };
      setSummary({
        govCount: rows.length,
        total: government.total,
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
          disabled={!summary.generatedAt || Boolean(error)}
          className="h-auto max-w-full whitespace-normal py-2 bg-[#101C2C] text-[#F5F7FA] text-xs"
        >
          <Printer className="h-4 w-4 mr-1.5" aria-hidden="true" />
          <Label>Print / Save Situation Brief (PDF)</Label>
        </Button>
      </div>

      <header className="border-b border-[#101C2C] pb-3">
        <h1 className="eco-page-title">
          <Label>Community water situation brief</Label>
        </h1>
        <p className="text-xs text-[#3D566B] mt-1">
          {summary.generatedAt && !error && <>{kn?"ಸಿದ್ಧಪಡಿಸಿದ ಸಮಯ":"Generated"} {formatLocalDateTime(summary.generatedAt,kn?"kn-IN":undefined)} · </>}
          <Label>Karnataka government measurements</Label>
        </p>
      </header>

      {error && <p role="alert"><Label>{error}</Label> <Button onClick={() => setRetry(n=>n+1)}><Label>Retry</Label></Button></p>}
      {!summary.generatedAt && !error && <p role="status"><Label>Loading the situation brief…</Label></p>}
      {summary.generatedAt && !error && <>
      <p className="text-sm">{kn ? (summary.total ? `ಹೊಂದುವ ${summary.total} ದಾಖಲೆಗಳಲ್ಲಿ ${summary.govCount} ಅಳತೆಗಳನ್ನು ಸಾರಾಂಶಕ್ಕೆ ಬಳಸಲಾಗಿದೆ.` : "ಆಯ್ದ ಮಾನದಂಡಗಳಿಗೆ ಹೊಂದುವ ಸರ್ಕಾರಿ ಅಳತೆಗಳಿಲ್ಲ. JJM ಮಾದರಿಗಳಿಗೆ ನೀರಿನ ಗುಣಮಟ್ಟ ವಿಭಾಗ ನೋಡಿ.") : summary.total ? `Measurement summary uses ${summary.govCount} of ${summary.total} matching records.` : "No eligible government measurements for these filters. JJM sample results are listed separately under Water quality."}</p>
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
