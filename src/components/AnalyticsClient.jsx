"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { DataSourceBadge } from "@/components/StatusBadges";
import { WaterTrendChart } from "@/components/WaterTrendChart";
import { useLanguage } from "@/context/LanguageContext";
import { formatLocalDateTime } from "@/lib/format";

function computeSummary(rows, key) {
  if (!rows.length) return { min: "—", max: "—", avg: "—" };
  const vals = rows.map((r) => r[key]).filter(Number.isFinite);
  if (!vals.length) return { min: "—", max: "—", avg: "—" };
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return { min: min.toFixed(2), max: max.toFixed(2), avg: avg.toFixed(2) };
}

export function AnalyticsClient() {
  const { t } = useLanguage();
  const [showBis, setShowBis] = useState(true);
  const [rangePreset, setRangePreset] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sourceFilter, setSourceFilter] = useState("gov");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ readings: [], total: 0, page: 1, limit: 15 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const buildQueryString = useCallback(
    (forCsv = false) => {
      const params = new URLSearchParams();
      params.set("source", sourceFilter);
      if (sourceFilter === "live") params.set("scope", "staff");
      if (!forCsv) {
        params.set("page", String(page));
        params.set("limit", "15");
      } else {
        params.set("format", "csv");
      }

      if (fromDate) {
        params.set("from", new Date(`${fromDate}T00:00:00Z`).toISOString());
      } else if (rangePreset !== "all") {
        params.set("preset", rangePreset);
      }
      if (toDate) {
        params.set("to", new Date(`${toDate}T23:59:59Z`).toISOString());
      }
      return params.toString();
    },
    [fromDate, page, rangePreset, sourceFilter, toDate]
  );

  const loadReadings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/readings?${buildQueryString(false)}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Failed to load analytics readings.");
      setData(json);
    } catch (err) {
      setError(err.message || "Error loading analytics.");
    } finally {
      setLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    const id = setTimeout(() => {
      loadReadings();
    }, 0);
    return () => clearTimeout(id);
  }, [loadReadings]);

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / (data.limit || 15)));
  const turbSummary = computeSummary(data.readings, "turbidity_ntu");
  const tdsSummary = computeSummary(data.readings, "tds_ppm");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#101C2C]">
            Historical Analytics &amp; Export
          </h1>
          <p className="mt-1 text-sm text-[#3D566B]">
            Filter historical turbidity and TDS series, review summary statistics, and
            export UTC-stamped CSV datasets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={loadReadings}
            disabled={loading}
            className="border-[#52718A] bg-white text-[#101C2C]"
          >
            <RefreshCw className="h-4 w-4 mr-1.5" aria-hidden="true" />
            Refresh
          </Button>
          <a
            href={`/api/readings?${buildQueryString(true)}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#101C2C] px-3 text-sm font-medium text-[#F5F7FA]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </a>
        </div>
      </div>

      <DisclaimerBanner compact />

      {/* Filters */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <span className="block text-xs font-semibold text-[#3D566B] mb-1">
              Window Preset
            </span>
            <div className="flex rounded-md border border-[#D5E0E8] overflow-hidden">
              {[
                { id: "daily", label: "24h" },
                { id: "weekly", label: "7d" },
                { id: "monthly", label: "30d" },
                { id: "all", label: "All" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setRangePreset(p.id);
                    setFromDate("");
                    setToDate("");
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold ${
                    rangePreset === p.id && !fromDate
                      ? "bg-[#101C2C] text-[#F5F7FA]"
                      : "bg-white text-[#101C2C] hover:bg-[#F5F7FA]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="from-date" className="block text-xs font-semibold text-[#3D566B] mb-1">
              From (UTC Date)
            </label>
            <input
              id="from-date"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#C6D5E0] bg-white px-2.5 py-1.5 text-xs text-[#101C2C]"
            />
          </div>

          <div>
            <label htmlFor="to-date" className="block text-xs font-semibold text-[#3D566B] mb-1">
              To (UTC Date)
            </label>
            <input
              id="to-date"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#C6D5E0] bg-white px-2.5 py-1.5 text-xs text-[#101C2C]"
            />
          </div>

          <div>
            <label htmlFor="source-filter" className="block text-xs font-semibold text-[#3D566B] mb-1">
              Data Source
            </label>
            <select
              id="source-filter"
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#C6D5E0] bg-white px-2.5 py-1.5 text-xs text-[#101C2C]"
            >
              <option value="all">All Sources (Live + Official Gov)</option>
              <option value="live">Live ESP32 Hardware Only</option>
              <option value="gov">Official Gov Data Only</option>
            </select>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#101C2C] pb-1.5">
            <input
              type="checkbox"
              checked={showBis}
              onChange={(e) => setShowBis(e.target.checked)}
              className="h-4 w-4 accent-[#16B8B0]"
            />
            {t.bis.toggleLabel}
          </label>
        </div>
        <p className="mt-2.5 text-xs text-[#3D566B]">{t.bis.note}</p>
      </section>

      {error && (
        <div role="alert" className="rounded-lg border border-red-700 bg-red-50 p-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-[#3D566B]">
            Turbidity Summary (Page)
          </div>
          <div className="mt-2 text-sm text-[#101C2C]">
            Min: <strong>{turbSummary.min}</strong> · Avg: <strong>{turbSummary.avg}</strong> · Max:{" "}
            <strong>{turbSummary.max}</strong> NTU
          </div>
        </div>
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-[#3D566B]">
            TDS Summary (Page)
          </div>
          <div className="mt-2 text-sm text-[#101C2C]">
            Min: <strong>{tdsSummary.min}</strong> · Avg: <strong>{tdsSummary.avg}</strong> · Max:{" "}
            <strong>{tdsSummary.max}</strong> ppm
          </div>
        </div>
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-[#3D566B]">
            Matched Records
          </div>
          <div className="mt-2 text-lg font-bold text-[#101C2C]">
            {data.total} reading(s)
          </div>
        </div>
      </section>

      {/* Historical Charts */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-base font-semibold text-[#101C2C]">
            Historical Turbidity (NTU)
          </h2>
          <WaterTrendChart
            readings={data.readings}
            dataKey="turbidity_ntu"
            label="Turbidity"
            unit="NTU"
            showBisBenchmarks={showBis}
            bisAcceptable={1}
            bisPermissible={5}
            strokeColor="#16B8B0"
          />
        </div>
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-base font-semibold text-[#101C2C]">
            Historical TDS (ppm)
          </h2>
          <WaterTrendChart
            readings={data.readings}
            dataKey="tds_ppm"
            label="TDS"
            unit="ppm"
            showBisBenchmarks={showBis}
            bisAcceptable={500}
            bisPermissible={2000}
            strokeColor="#101C2C"
          />
        </div>
      </section>

      {/* Paginated Data Table */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#D5E0E8] px-5 py-3">
          <h2 className="text-base font-semibold text-[#101C2C]">Telemetry Records</h2>
          <span className="text-xs text-[#3D566B]">
            Page {data.page} of {totalPages}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FA] text-[#3D566B] uppercase">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Timestamp (Local)</th>
                <th className="px-4 py-2.5 font-semibold">Device ID</th>
                <th className="px-4 py-2.5 font-semibold">Turbidity (NTU)</th>
                <th className="px-4 py-2.5 font-semibold">TDS (ppm)</th>
                <th className="px-4 py-2.5 font-semibold">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D5E0E8]">
              {data.readings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[#3D566B]">
                    No readings match the current filter.
                  </td>
                </tr>
              ) : (
                data.readings.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 text-[#101C2C]">
                      {formatLocalDateTime(r.recorded_at || r.sample_date)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[#101C2C]">
                      {r.device_id || r.station_name}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#101C2C]">
                      {r.turbidity_ntu ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#101C2C]">
                      {r.tds_ppm ?? "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <DataSourceBadge
                        source={r.data_source || "LIVE_ESP32"}
                        agency={r.source_agency}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-[#D5E0E8] px-5 py-3">
          <Button
            type="button"
            variant="outline"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="border-[#52718A] text-xs"
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
            className="border-[#52718A] text-xs"
          >
            Next
          </Button>
        </div>
      </section>
    </div>
  );
}
