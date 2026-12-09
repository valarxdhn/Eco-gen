"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { formatLocalDateTime } from "@/lib/format";

export function SituationBriefClient() {
  const [error, setError] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [summary, setSummary] = useState({
    govCount: 0,
    total: 0,
    staff: null,
    turbAvg: "—",
    tdsAvg: "—",
    generatedAt: "",
  });

  const loadBrief = useCallback(async signal => {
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
  }, [loadBrief]);

  return (
    <div className="space-y-6 bg-white p-6 rounded-lg border border-[#D5E0E8]">
      <div className="no-print flex flex-wrap items-end justify-between gap-3 border-b border-[#D5E0E8] pb-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label htmlFor="brief-from" className="block text-xs font-semibold mb-1">
              From (UTC)
            </label>
            <input
              id="brief-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded border border-[#C6D5E0] px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor="brief-to" className="block text-xs font-semibold mb-1">
              To (UTC)
            </label>
            <input
              id="brief-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded border border-[#C6D5E0] px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>
        <Button
          type="button"
          onClick={() => window.print()}
          disabled={!summary.generatedAt || Boolean(error)}
          className="bg-[#101C2C] text-[#F5F7FA] text-xs"
        >
          <Printer className="h-4 w-4 mr-1.5" aria-hidden="true" />
          Print / Save Situation Brief (PDF)
        </Button>
      </div>

      <header className="border-b border-[#101C2C] pb-3">
        <h1 className="text-xl font-bold text-[#101C2C]">
          EcoGene Watch — Community Water Situation Brief
        </h1>
        <p className="text-xs text-[#3D566B] mt-1">
          {summary.generatedAt && <>Generated {formatLocalDateTime(summary.generatedAt)} · </>}
          Karnataka government measurements
        </p>
      </header>

      {error && <p role="alert">{error} <Button onClick={() => loadBrief()}>Retry</Button></p>}
      {!summary.generatedAt && !error && <p role="status">Loading the situation brief…</p>}
      {summary.generatedAt && !error && <>
      <p className="text-sm">Measurement summary uses {summary.govCount} of {summary.total} matching records.</p>
      <section className="grid gap-4 sm:grid-cols-2 text-xs">
        <div className="rounded border border-[#D5E0E8] p-3">
          <div className="text-[#3D566B] font-semibold">Mean Turbidity</div>
          <div className="text-lg font-bold text-[#101C2C] mt-1">{summary.turbAvg} NTU</div>
        </div>
        <div className="rounded border border-[#D5E0E8] p-3">
          <div className="text-[#3D566B] font-semibold">Mean TDS</div>
          <div className="text-lg font-bold text-[#101C2C] mt-1">{summary.tdsAvg} ppm</div>
        </div>
      </section>
      {summary.staff === null && <p className="text-sm"><Link href="/admin" className="underline">Staff sign-in</Link> is required to see incident and laboratory records.</p>}
      {summary.staff?.unavailable && <p role="status" className="text-sm">Staff records are temporarily unavailable.</p>}
      {summary.staff && !summary.staff.unavailable && <section className="grid gap-4 sm:grid-cols-2 text-xs" aria-label="Staff records">
        <div className="rounded border border-[#D5E0E8] p-3">
          <div className="text-[#3D566B] font-semibold">Alerts Logged</div>
          <div className="text-lg font-bold text-[#101C2C] mt-1">
            {summary.staff.alerts.length}
          </div>
          <div className="text-[#3D566B]">
            Active: {summary.staff.alerts.filter((a) => a.status === "active").length}
          </div>
        </div>
        <div className="rounded border border-[#D5E0E8] p-3">
          <div className="text-[#3D566B] font-semibold">Reports &amp; Verified Lab</div>
          <div className="text-lg font-bold text-[#101C2C] mt-1">
            {summary.staff.reports.length} / {summary.staff.labRecords.length}
          </div>
          <div className="text-[#3D566B]">Community / Lab Verified</div>
        </div>
      </section>}
      </>}

      <DisclaimerBanner />
    </div>
  );
}
