"use client";

import { useCallback, useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { formatLocalDateTime } from "@/lib/format";

export function SituationBriefClient() {
  const [error, setError] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [summary, setSummary] = useState({
    liveCount: 0,
    govCount: 0,
    alerts: [],
    reports: [],
    labRecords: [],
    turbAvg: "—",
    tdsAvg: "—",
    generatedAt: "",
  });

  const loadBrief = useCallback(async () => {
    const params = new URLSearchParams({ source: "all", limit: "200" });
    if (fromDate) params.set("from", new Date(`${fromDate}T00:00:00Z`).toISOString());
    if (toDate) params.set("to", new Date(`${toDate}T23:59:59Z`).toISOString());

    try {
    const [rRes, aRes, repRes, lRes] = await Promise.all([
      fetch(`/api/readings?${params.toString()}`),
      fetch("/api/alerts?limit=100"),
      fetch("/api/reports"),
      fetch("/api/lab-records"),
    ]);

    if (![rRes, aRes, repRes, lRes].every(res => res.ok)) throw new Error("One or more datasets could not be retrieved. The brief is unavailable.");
    setError("");
    const rJson = rRes.ok ? await rRes.json() : { readings: [] };
    const aJson = aRes.ok ? await aRes.json() : { alerts: [] };
    const repJson = repRes.ok ? await repRes.json() : { reports: [] };
    const lJson = lRes.ok ? await lRes.json() : { records: [] };

    const rows = rJson.readings || [];
    const liveRows = rows.filter((r) => r.data_source === "LIVE_ESP32");
    const govRows = rows.filter((r) => r.data_source === "OFFICIAL_GOV_DATA");

    const turbVals = rows.filter(r => r.turbidity_ntu != null).map((r) => Number(r.turbidity_ntu)).filter(Number.isFinite);
    const tdsVals = rows.filter(r => r.tds_ppm != null).map((r) => Number(r.tds_ppm)).filter(Number.isFinite);

    setSummary({
      liveCount: liveRows.length,
      govCount: govRows.length,
      alerts: aJson.alerts || [],
      reports: repJson.reports || [],
      labRecords: (lJson.records || []).filter((l) => l.verified),
      turbAvg: turbVals.length
        ? (turbVals.reduce((a, b) => a + b, 0) / turbVals.length).toFixed(2)
        : "—",
      tdsAvg: tdsVals.length
        ? (tdsVals.reduce((a, b) => a + b, 0) / tdsVals.length).toFixed(1)
        : "—",
      generatedAt: new Date().toISOString(),
    });
    } catch (e) { setError(e.message); }
  }, [fromDate, toDate]);

  useEffect(() => {
    const id = setTimeout(() => {
      loadBrief();
    }, 0);
    return () => clearTimeout(id);
  }, [loadBrief]);

  if (error) return <p role="alert">{error} <Button onClick={loadBrief}>Retry</Button></p>;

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
          Generated: {formatLocalDateTime(summary.generatedAt)} · Sources: LIVE ESP32 (
          {summary.liveCount} readings) &amp; OFFICIAL GOV DATA ({summary.govCount}{" "}
          records)
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-4 text-xs">
        <div className="rounded border border-[#D5E0E8] p-3">
          <div className="text-[#3D566B] font-semibold">Mean Turbidity</div>
          <div className="text-lg font-bold text-[#101C2C] mt-1">{summary.turbAvg} NTU</div>
          <div className="text-[#3D566B]">Reference limits: 1 / 5 NTU</div>
        </div>
        <div className="rounded border border-[#D5E0E8] p-3">
          <div className="text-[#3D566B] font-semibold">Mean TDS</div>
          <div className="text-lg font-bold text-[#101C2C] mt-1">{summary.tdsAvg} ppm</div>
          <div className="text-[#3D566B]">Reference limits: 500 / 2000 ppm</div>
        </div>
        <div className="rounded border border-[#D5E0E8] p-3">
          <div className="text-[#3D566B] font-semibold">Alerts Logged</div>
          <div className="text-lg font-bold text-[#101C2C] mt-1">
            {summary.alerts.length}
          </div>
          <div className="text-[#3D566B]">
            Active: {summary.alerts.filter((a) => a.status === "active").length}
          </div>
        </div>
        <div className="rounded border border-[#D5E0E8] p-3">
          <div className="text-[#3D566B] font-semibold">Reports &amp; Verified Lab</div>
          <div className="text-lg font-bold text-[#101C2C] mt-1">
            {summary.reports.length} / {summary.labRecords.length}
          </div>
          <div className="text-[#3D566B]">Community / Lab Verified</div>
        </div>
      </section>

      <DisclaimerBanner />
    </div>
  );
}
