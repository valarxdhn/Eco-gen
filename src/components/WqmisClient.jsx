"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { DataSourceBadge } from "@/components/StatusBadges";
import { formatLocalDateTime } from "@/lib/format";

export function WqmisClient() {
  const [data, setData] = useState({
    records: [],
    total: 0,
    page: 1,
    limit: 25,
    lastSync: null,
    summary: {
      totalVillages: 0,
      totalSamples: 0,
      contaminatedVillages: 0,
      safeVillages: 0,
      districtStats: [],
      parameterContamination: {},
    },
  });
  const [state, setState] = useState("");
  const [district, setDistrict] = useState("");
  const [block, setBlock] = useState("");
  const [gramPanchayat, setGramPanchayat] = useState("");
  const [village, setVillage] = useState("");
  const [parameter, setParameter] = useState("");
  const [from, setFrom] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showImport, setShowImport] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importReportType, setImportReportType] = useState("WQ4");
  const [importState, setImportState] = useState("Karnataka");
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState(null);

  const loadWqmis = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (state) params.set("state", state);
    if (district) params.set("district", district);
    if (block) params.set("block", block);
    if (gramPanchayat) params.set("gramPanchayat", gramPanchayat);
    if (village) params.set("village", village);
    if (parameter) params.set("parameter", parameter);
    if (from) params.set("from", from);

    try {
      const res = await fetch(`/api/wqmis/records?${params.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Failed to load WQMIS records.");
        return;
      }
      setData(json);
    } catch (err) {
      setError(err.message || "Network error loading WQMIS records.");
    } finally {
      setLoading(false);
    }
  }, [block, district, from, gramPanchayat, page, parameter, state, village]);

  async function handleQuickImport(e) {
    e.preventDefault();
    if (!importFile) return;
    setImporting(true);
    setImportNotice(null);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("action", "commit");
      fd.append("reportType", importReportType);
      fd.append("state", importState);
      fd.append("file", importFile);
      const res = await fetch("/api/wqmis/import", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Staff sign-in required for bulk import. Please sign in at Administration (/admin) first."
            : json.error || "Bulk import failed."
        );
        return;
      }
      setImportNotice(
        `Imported ${json.imported ?? json.importedCount ?? 0} record(s), skipped ${json.duplicates_skipped ?? json.duplicateCount ?? 0} duplicate(s), ${json.failed_rows ?? json.failedCount ?? 0} failed.`
      );
      setImportFile(null);
      await loadWqmis();
    } catch (err) {
      setError(err.message || "Bulk import request failed.");
    } finally {
      setImporting(false);
    }
  }

  useEffect(() => {
    const id = setTimeout(() => {
      loadWqmis();
    }, 0);
    return () => clearTimeout(id);
  }, [loadWqmis]);

  const { summary, lastSync } = data;
  const paramEntries = Object.entries(summary.parameterContamination || {});

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#101C2C]">
              JJM WQMIS Government Water Quality
            </h1>
            <DataSourceBadge source="OFFICIAL_GOV_DATA" agency="JJM WQMIS (ejalshakti.gov.in)" />
          </div>
          <p className="mt-1 text-sm text-[#3D566B]">
            Official Jal Jeevan Mission laboratory &amp; FTK records (kept strictly
            separate from live ESP32 IoT sensor readings).
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={loadWqmis}
            disabled={loading}
            className="border-[#52718A] bg-white text-[#101C2C]"
          >
            <RefreshCw className="h-4 w-4 mr-1.5" aria-hidden="true" />
            Refresh
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowImport((v) => !v)}
            className="border-[#16B8B0] bg-[#DDF4F5]/60 text-[#101C2C]"
          >
            <Upload className="h-4 w-4 mr-1.5" aria-hidden="true" />
            Bulk CSV / Excel Import
          </Button>
          <Link
            href="/admin"
            className="inline-flex h-8 items-center rounded-lg bg-[#101C2C] px-3 text-xs font-semibold text-[#F5F7FA]"
          >
            Admin Sync Console
          </Link>
        </div>
      </div>

      <DisclaimerBanner compact />

      {error && (
        <div role="alert" className="rounded-lg border border-red-700 bg-red-50 px-4 py-2.5 text-xs text-red-900">
          {error}
        </div>
      )}

      {importNotice && (
        <div role="status" className="rounded-lg border border-[#16B8B0] bg-[#DDF4F5] px-4 py-2.5 text-xs text-[#101C2C]">
          {importNotice}
        </div>
      )}

      {showImport && (
        <form
          onSubmit={handleQuickImport}
          className="rounded-lg border border-[#16B8B0] bg-white p-4 shadow-xs space-y-3 text-xs"
        >
          <div className="font-semibold text-[#101C2C]">
            Upload official JJM WQMIS WQ4 or CPCB CSV or Excel File
          </div>
          <div className="grid gap-3 sm:grid-cols-4 items-end">
            <div>
              <label className="block text-[11px] font-medium text-[#3D566B] mb-1">Format</label>
              <select
                value={importReportType}
                onChange={(e) => setImportReportType(e.target.value)}
                className="w-full rounded border border-[#C6D5E0] px-2.5 py-1.5"
              >
                <option value="WQ4">WQ4 (Lab / Water Quality)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#3D566B] mb-1">Default State</label>
              <input
                value={importState}
                onChange={(e) => setImportState(e.target.value)}
                className="w-full rounded border border-[#C6D5E0] px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#3D566B] mb-1">File (.csv, .xls, .xlsx)</label>
              <input
                type="file"
                accept=".csv,.xls,.xlsx"
                onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                className="w-full text-xs"
                required
              />
            </div>
            <Button
              type="submit"
              disabled={importing || !importFile}
              className="bg-[#101C2C] text-[#F5F7FA]"
            >
              {importing ? "Importing..." : "Import & Refresh"}
            </Button>
          </div>
        </form>
      )}

      {/* Last Sync Banner */}
      <div className="rounded-lg border border-[#D5E0E8] bg-white px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Last Sync Status:</strong>{" "}
          {lastSync
            ? `${lastSync.report_type} (${lastSync.state}) · ${lastSync.status} · ${lastSync.records_imported} imported, ${lastSync.duplicates_skipped} duplicates skipped (${formatLocalDateTime(lastSync.synced_at)})`
            : "No WQMIS synchronization or bulk import run yet."}
        </span>
      </div>

      {/* 5 Summary KPI Cards (Lab vs FTK strictly separated) */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-[#3D566B]">
            Total Villages Covered
          </div>
          <div className="mt-2 text-2xl font-bold text-[#101C2C]">
            {summary.totalVillages}
          </div>
        </div>
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-[#3D566B]">
            Lab Samples (WQ2 / WQ4)
          </div>
          <div className="mt-2 text-2xl font-bold text-[#101C2C]">
            {summary.labSamples ?? summary.totalSamples}
          </div>
        </div>
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-[#3D566B]">
            FTK Samples (WQ5)
          </div>
          <div className="mt-2 text-2xl font-bold text-[#52718A]">
            {summary.ftkSamples ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-[#3D566B]">
            Contaminated Villages
          </div>
          <div className="mt-2 text-2xl font-bold text-red-800">
            {summary.contaminatedVillages}
          </div>
        </div>
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-[#3D566B]">
            Villages with qualifying historical samples
          </div>
          <div className="mt-2 text-2xl font-bold text-[#0E7C76]">
            {summary.safeVillages}
          </div>
        </div>
      </section>
      <p className="-mt-2 text-xs text-[#52718A]">
        Based on imported historical samples; this is not a current drinking-water safety assessment.
      </p>

      {/* Filters */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
        <div className="grid gap-2.5 sm:grid-cols-4 lg:grid-cols-7 text-xs">
          <input
            placeholder="State (e.g. Karnataka)"
            value={state}
            onChange={(e) => {
              setState(e.target.value);
              setPage(1);
            }}
            className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
          />
          <input
            placeholder="District"
            value={district}
            onChange={(e) => {
              setDistrict(e.target.value);
              setPage(1);
            }}
            className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
          />
          <input
            placeholder="Block"
            value={block}
            onChange={(e) => {
              setBlock(e.target.value);
              setPage(1);
            }}
            className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
          />
          <input
            placeholder="Gram Panchayat"
            value={gramPanchayat}
            onChange={(e) => {
              setGramPanchayat(e.target.value);
              setPage(1);
            }}
            className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
          />
          <input
            placeholder="Village"
            value={village}
            onChange={(e) => {
              setVillage(e.target.value);
              setPage(1);
            }}
            className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
          />
          <select
            value={parameter}
            onChange={(e) => {
              setParameter(e.target.value);
              setPage(1);
            }}
            className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
          >
            <option value="">All Parameters</option>
            <option value="ph">pH</option>
            <option value="tds">TDS</option>
            <option value="turbidity">Turbidity</option>
            <option value="fluoride">Fluoride</option>
            <option value="nitrate">Nitrate</option>
            <option value="arsenic">Arsenic</option>
            <option value="iron">Iron</option>
            <option value="chloride">Chloride</option>
          </select>
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
          />
        </div>
      </section>

      {/* District-wise Stats & Parameter-wise Exceedances */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs">
          <h2 className="text-sm font-bold text-[#101C2C] mb-3">
            District-wise Sample Breakdown
          </h2>
          {summary.districtStats.length === 0 ? (
            <p className="text-xs text-[#3D566B]">No district statistics available yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F7FA] text-[#3D566B] uppercase">
                  <tr>
                    <th className="px-3 py-2">District</th>
                    <th className="px-3 py-2">Samples</th>
                    <th className="px-3 py-2">Contaminated</th>
                    <th className="px-3 py-2">Safe</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D5E0E8]">
                  {summary.districtStats.slice(0, 10).map((d) => (
                    <tr key={d.district}>
                      <td className="px-3 py-2 font-semibold">{d.district}</td>
                      <td className="px-3 py-2">{d.samples}</td>
                      <td className="px-3 py-2 text-red-800 font-semibold">{d.contaminated}</td>
                      <td className="px-3 py-2 text-[#0E7C76] font-semibold">{d.safe}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs">
          <h2 className="text-sm font-bold text-[#101C2C] mb-3">
            Parameter-wise Limit Exceedances (BIS IS 10500:2012)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {paramEntries.map(([k, count]) => (
              <div key={k} className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-2.5">
                <div className="uppercase font-semibold text-[#3D566B]">{k}</div>
                <div className="text-lg font-bold text-[#101C2C] mt-0.5">{count}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Normalized Records Table */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white shadow-xs overflow-hidden">
        <div className="border-b border-[#D5E0E8] px-4 py-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#101C2C]">
            Normalized WQMIS Records ({data.total})
          </h2>
          <span className="text-xs text-[#3D566B]">Missing values preserved as — (NULL)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FA] text-[#3D566B] uppercase">
              <tr>
                <th className="px-3 py-2">Report / FY</th>
                <th className="px-3 py-2">Location (State / District / Village)</th>
                <th className="px-3 py-2">Sample ID &amp; Laboratory</th>
                <th className="px-3 py-2">Collection / Testing Date</th>
                <th className="px-3 py-2">Tested Parameters (Values &amp; Units)</th>
                <th className="px-3 py-2">Status &amp; Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D5E0E8]">
              {data.records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[#3D566B]">
                    No WQMIS records imported yet. Use Administration to synchronize or
                    bulk-import WQMIS Excel/CSV exports.
                  </td>
                </tr>
              ) : (
                data.records.map((r) => {
                  const coreChips = [
                    r.ph !== null && r.ph !== undefined ? `pH: ${r.ph}` : null,
                    r.tds !== null && r.tds !== undefined ? `TDS: ${r.tds} mg/L` : null,
                    r.turbidity !== null && r.turbidity !== undefined ? `Turbidity: ${r.turbidity} NTU` : null,
                    r.fluoride !== null && r.fluoride !== undefined ? `F: ${r.fluoride} mg/L` : null,
                    r.nitrate !== null && r.nitrate !== undefined ? `NO3: ${r.nitrate} mg/L` : null,
                    r.arsenic !== null && r.arsenic !== undefined ? `As: ${r.arsenic} mg/L` : null,
                    r.iron !== null && r.iron !== undefined ? `Fe: ${r.iron} mg/L` : null,
                    r.chloride !== null && r.chloride !== undefined ? `Cl: ${r.chloride} mg/L` : null,
                    r.residual_chlorine !== null && r.residual_chlorine !== undefined
                      ? `FRC: ${r.residual_chlorine} mg/L`
                      : null,
                  ].filter(Boolean);
                  const extraChips = Array.isArray(r.additional_parameters)
                    ? r.additional_parameters
                        .filter(
                          (p) =>
                            p?.name &&
                            p?.rawValue &&
                            !/^(ph|tds|turbidity|fluoride|nitrate|arsenic|iron|chloride|free residual chlorine)/i.test(
                              p.name
                            )
                        )
                        .slice(0, 4)
                        .map((p) => `${p.name}: ${p.rawValue}${p.unit ? ` ${p.unit}` : ""}`)
                    : [];
                  const allChips = [...coreChips, ...extraChips];
                  return (
                    <tr key={r.id}>
                      <td className="px-3 py-2 font-mono">
                        <div>{r.report_type}</div>
                        {r.financial_year && (
                          <div className="text-[11px] text-[#3D566B]">FY {r.financial_year}</div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <strong>{r.village || r.district || r.state}</strong>
                        <div className="text-[#3D566B]">
                          {[r.block, r.district, r.state].filter(Boolean).join(", ")}
                        </div>
                        {r.water_source_type && (
                          <div className="text-[11px] text-[#3D566B]">{r.water_source_type}</div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-mono text-[#101C2C]">{r.sample_id || "—"}</div>
                        <div className="text-[11px] text-[#3D566B]">
                          {r.laboratory_name || "Lab not specified"}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div>
                          <span className="text-[11px] text-[#3D566B]">Collected: </span>
                          {r.sample_collection_date || "—"}
                        </div>
                        <div>
                          <span className="text-[11px] text-[#3D566B]">Tested: </span>
                          {r.testing_date || "—"}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        {allChips.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {allChips.map((chip) => (
                              <span
                                key={chip}
                                className="rounded bg-[#F5F7FA] border border-[#D5E0E8] px-1.5 py-0.5 text-[11px]"
                              >
                                {chip}
                              </span>
                            ))}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <div className="uppercase font-semibold">
                          {r.contamination_status === "unknown"
                            ? "Unknown / Partial"
                            : r.contamination_status}
                        </div>
                        <div className="text-[11px] text-[#3D566B]">{r.source || "JJM_WQMIS"}</div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
