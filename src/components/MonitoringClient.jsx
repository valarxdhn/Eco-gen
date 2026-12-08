"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FlaskConical, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { DataSourceBadge, LabVerifiedBadge } from "@/components/StatusBadges";
import { useLanguage } from "@/context/LanguageContext";
import { formatLocalDateTime } from "@/lib/format";

const PARAM_CARDS = [
  { key: "ph", label: "pH", unit: "", acceptable: "6.5 – 8.5", permissible: "No relaxation" },
  { key: "tds", label: "TDS", unit: "mg/L", acceptable: "500", permissible: "2000" },
  { key: "turbidity", label: "Turbidity", unit: "NTU", acceptable: "1", permissible: "5" },
  { key: "fluoride", label: "Fluoride", unit: "mg/L", acceptable: "1.0", permissible: "1.5" },
  { key: "nitrate", label: "Nitrate", unit: "mg/L", acceptable: "45", permissible: "45" },
  { key: "arsenic", label: "Arsenic", unit: "mg/L", acceptable: "0.01", permissible: "0.05" },
  { key: "iron", label: "Iron", unit: "mg/L", acceptable: "0.3", permissible: "1.0" },
  { key: "chloride", label: "Chloride", unit: "mg/L", acceptable: "250", permissible: "1000" },
];

export function MonitoringClient() {
  const { t } = useLanguage();
  const [showBis, setShowBis] = useState(true);
  const [wqmisData, setWqmisData] = useState({
    records: [],
    total: 0,
    summary: { totalVillages: 0, totalSamples: 0, contaminatedVillages: 0, safeVillages: 0 },
  });
  const [labRecords, setLabRecords] = useState([]);
  const [district, setDistrict] = useState("");
  const [village, setVillage] = useState("");
  const [parameter, setParameter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "50", page: "1" });
      if (district) params.set("district", district);
      if (village) params.set("village", village);
      if (parameter) params.set("parameter", parameter);

      const [wqRes, labRes] = await Promise.all([
        fetch(`/api/wqmis/records?${params.toString()}`),
        fetch("/api/lab-records"),
      ]);

      const [wqJson, labJson] = await Promise.all([
        wqRes.json().catch(() => ({})),
        labRes.json().catch(() => ({})),
      ]);

      if (!wqRes.ok) {
        throw new Error(wqJson.error || "Unable to load official JJM WQMIS laboratory records.");
      }

      setWqmisData(wqJson);
      if (labRes.ok) {
        setLabRecords(labJson.records || []);
      }
    } catch (err) {
      setError(err.message || "Error loading official water quality data.");
    } finally {
      setLoading(false);
    }
  }, [district, village, parameter]);

  useEffect(() => {
    const id = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  const records = wqmisData.records || [];
  const labOnlyRecords = records.filter((r) => r.report_type !== "WQ5");
  const latestOfficial = labOnlyRecords[0] || records[0] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#101C2C]">
              Water Quality Monitoring (Official Lab &amp; WQMIS)
            </h1>
            <DataSourceBadge
              source="OFFICIAL_GOV_DATA"
              agency={latestOfficial ? `${latestOfficial.source} (${latestOfficial.report_type})` : "JJM WQMIS & Certified Labs"}
            />
          </div>
          <p className="mt-1 text-sm text-[#3D566B]">
            Official laboratory water-quality measurements (pH, TDS, turbidity, fluoride,
            nitrate, arsenic, iron, chloride). Physical ESP32 IoT monitoring is an optional
            future module and is not required.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={loadData}
          disabled={loading}
          className="border-[#52718A] bg-white text-[#101C2C]"
        >
          <RefreshCw className="h-4 w-4 mr-1.5" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <DisclaimerBanner />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D5E0E8] bg-white px-4 py-2.5 text-xs">
        <label className="inline-flex items-center gap-2 font-semibold text-[#101C2C]">
          <input
            type="checkbox"
            checked={showBis}
            onChange={(e) => setShowBis(e.target.checked)}
            className="h-4 w-4 accent-[#16B8B0]"
          />
          {t.bis.toggleLabel}
        </label>
        <span className="text-[#3D566B]">{t.bis.note}</span>
      </div>

      {loading && (
        <div role="status" className="rounded-lg border border-[#D5E0E8] bg-white p-3 text-sm text-[#3D566B]">
          Loading official laboratory and JJM WQMIS records from database...
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-700 bg-red-50 p-3 text-sm text-red-900"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            onClick={loadData}
            className="border-red-700 bg-white text-red-900 text-xs"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Filters */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <input
            placeholder="Filter by District (e.g. Dakshina Kannada)"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
          />
          <input
            placeholder="Filter by Village"
            value={village}
            onChange={(e) => setVillage(e.target.value)}
            className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
          />
          <select
            value={parameter}
            onChange={(e) => setParameter(e.target.value)}
            className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
          >
            <option value="">All Parameters</option>
            {PARAM_CARDS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {!loading && !error && records.length === 0 && labRecords.length === 0 && (
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-5 text-sm text-[#3D566B] space-y-2">
          <p className="font-semibold text-[#101C2C]">
            No official laboratory or JJM WQMIS records have been imported yet.
          </p>
          <p className="text-xs">
            Import official JJM WQMIS or AIKosh CSV/Excel data on{" "}
            <Link href="/wqmis" className="font-semibold text-[#0E7C76] underline">
              JJM WQMIS
            </Link>{" "}
            or{" "}
            <Link href="/admin" className="font-semibold text-[#0E7C76] underline">
              Administration
            </Link>{" "}
            to display verified water-quality measurements here.
          </p>
        </div>
      )}

      {/* Latest Official Parameter Snapshot */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#101C2C]">
              Water-quality parameters and reference limits
            </h2>
            <p className="text-xs text-[#3D566B]">
              {latestOfficial
                ? `Latest official sample: ${latestOfficial.village || latestOfficial.district || latestOfficial.state} · Tested ${latestOfficial.testing_date || "Date unavailable"} · Source: ${latestOfficial.source} (${latestOfficial.report_type})`
                : "Missing measurements remain blank (NULL) and are never fabricated."}
            </p>
          </div>
          {latestOfficial && (
            <span
              className={`rounded px-2.5 py-1 text-xs font-semibold uppercase ${
                latestOfficial.contamination_status === "contaminated"
                  ? "bg-red-100 text-red-900"
                  : latestOfficial.contamination_status === "safe"
                    ? "bg-[#DDF4F5] text-[#0E7C76]"
                    : "bg-[#EBF1F5] text-[#3D566B]"
              }`}
            >
              Status: {latestOfficial.contamination_status}
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          {PARAM_CARDS.map((p) => {
            const val = latestOfficial ? latestOfficial[p.key] : null;
            return (
              <div key={p.key} className="rounded-md border border-[#D5E0E8] bg-[#F5F7FA] p-3">
                <div className="font-semibold text-[#3D566B] uppercase">{p.label}</div>
                <div className="mt-1 text-xl font-bold text-[#101C2C]">
                  {val !== null && val !== undefined ? `${val}${p.unit ? ` ${p.unit}` : ""}` : "—"}
                </div>
                {showBis && (
                  <div className="mt-1 text-[11px] text-[#3D566B]">
                    Reference limits: {p.acceptable} / {p.permissible} {p.unit}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Historical Official Laboratory Results */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white p-6 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-[#101C2C]">
          Historical Official Laboratory &amp; WQMIS Results ({wqmisData.total || 0})
        </h2>
        {records.length === 0 ? (
          <p className="text-xs text-[#3D566B]">No official records match the current filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FA] text-[#3D566B] uppercase">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Location</th>
                  <th className="px-3 py-2">Source / Lab</th>
                  <th className="px-3 py-2">pH</th>
                  <th className="px-3 py-2">TDS</th>
                  <th className="px-3 py-2">Turbidity</th>
                  <th className="px-3 py-2">Fluoride</th>
                  <th className="px-3 py-2">Nitrate</th>
                  <th className="px-3 py-2">Arsenic</th>
                  <th className="px-3 py-2">Iron</th>
                  <th className="px-3 py-2">Chloride</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D5E0E8]">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 font-mono">{r.testing_date || "—"}</td>
                    <td className="px-3 py-2">
                      {[r.village, r.district, r.state].filter(Boolean).join(", ") || "—"}
                    </td>
                    <td className="px-3 py-2">
                      <span className="font-semibold">{r.report_type}</span>
                      {r.laboratory_name ? ` · ${r.laboratory_name}` : ""}
                    </td>
                    <td className="px-3 py-2 font-mono">{r.ph ?? "—"}</td>
                    <td className="px-3 py-2 font-mono">{r.tds ?? "—"}</td>
                    <td className="px-3 py-2 font-mono">{r.turbidity ?? "—"}</td>
                    <td className="px-3 py-2 font-mono">{r.fluoride ?? "—"}</td>
                    <td className="px-3 py-2 font-mono">{r.nitrate ?? "—"}</td>
                    <td className="px-3 py-2 font-mono">{r.arsenic ?? "—"}</td>
                    <td className="px-3 py-2 font-mono">{r.iron ?? "—"}</td>
                    <td className="px-3 py-2 font-mono">{r.chloride ?? "—"}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 font-semibold uppercase text-[10px] ${
                          r.contamination_status === "contaminated"
                            ? "bg-red-100 text-red-900"
                            : r.contamination_status === "safe"
                              ? "bg-[#DDF4F5] text-[#0E7C76]"
                              : "bg-[#EBF1F5] text-[#3D566B]"
                        }`}
                      >
                        {r.contamination_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Certified External Laboratory Records */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white p-6 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-[#0E7C76]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#101C2C]">
            Certified External Laboratory Verification ({labRecords.length})
          </h2>
        </div>
        {labRecords.length === 0 ? (
          <p className="text-xs text-[#3D566B]">
            No external laboratory records added yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FA] text-[#3D566B] uppercase">
                <tr>
                  <th className="px-3 py-2">Tested At</th>
                  <th className="px-3 py-2">Parameter</th>
                  <th className="px-3 py-2">Result</th>
                  <th className="px-3 py-2">Laboratory</th>
                  <th className="px-3 py-2">Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D5E0E8]">
                {labRecords.slice(0, 15).map((rec) => (
                  <tr key={rec.id}>
                    <td className="px-3 py-2 font-mono">{formatLocalDateTime(rec.tested_at)}</td>
                    <td className="px-3 py-2 font-semibold">{rec.parameter}</td>
                    <td className="px-3 py-2 font-mono">
                      {rec.result_value} {rec.unit}
                    </td>
                    <td className="px-3 py-2">{rec.lab_name}</td>
                    <td className="px-3 py-2">
                      <LabVerifiedBadge verified={rec.verified} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
