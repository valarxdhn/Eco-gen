"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Droplets,
  Gauge,
  MessageSquareWarning,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { GroundwaterDashboard } from "@/components/GroundwaterDashboard";
import { AdditionalWaterDataAudit } from "@/components/AdditionalWaterDataAudit";
import {
  DataSourceBadge,
  DeviceStatusBadge,
  ReportStatusBadge,
  SeverityBadge,
} from "@/components/StatusBadges";
import { WaterTrendChart } from "@/components/WaterTrendChart";
import { useLanguage } from "@/context/LanguageContext";
import { formatLocalDateTime } from "@/lib/format";

export function DashboardClient() {
  const { t } = useLanguage();
  const [liveReadings, setLiveReadings] = useState([]);
  const [govRecords, setGovRecords] = useState([]);
  const [govRecordTotal, setGovRecordTotal] = useState(0);
  const [labRecords, setLabRecords] = useState([]);
  const [sampleRecords, setSampleRecords] = useState([]);
  const [sampleTotal, setSampleTotal] = useState(0);
  const [devices, setDevices] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [reports, setReports] = useState([]);
  const [settings, setSettings] = useState(null);
  const [wqmisSummary, setWqmisSummary] = useState({
    totalVillages: null,
    totalSamples: null,
    contaminatedVillages: null,
    safeVillages: null,
    lastSync: null,
  });
  const [osmCount, setOsmCount] = useState(null);
  const [dbMode, setDbMode] = useState(null);
  const [governmentLabs, setGovernmentLabs] = useState({ sync: null, records: [], summary: null });
  const [groundwater, setGroundwater] = useState(null);
  const [clockNow, setClockNow] = useState(null);
  const [sectionState, setSectionState] = useState({
    government: { status: "loading", error: null },
    laboratory: { status: "loading", error: null },
    samples: { status: "loading", error: null },
    governmentLabs: { status: "loading", error: null },
    groundwater: { status: "loading", error: null },
  });
  const requestsRef = useRef(new Map());

  const loadDashboard = useCallback(() => {
    const loadSection = (key, path, update) => {
      const previous = requestsRef.current.get(key);
      if (previous) previous.controller.abort();
      const controller = new AbortController();
      const request = { controller, sequence: (previous?.sequence || 0) + 1 };
      requestsRef.current.set(key, request);
      setSectionState((state) => ({ ...state, [key]: { status: "loading", error: null } }));
      const timeout = setTimeout(() => controller.abort(), 8000);
      return fetch(path, { signal: controller.signal })
        .then(async (response) => {
          const data = await response.json().catch(() => null);
          if (!response.ok) throw new Error(data?.error || `Request failed (${response.status})`);
          if (!data) throw new Error("The server returned an unreadable response.");
          return data;
        })
        .then((data) => {
          if (requestsRef.current.get(key) !== request) return;
          setClockNow(Date.now());
          update(data);
          setSectionState((state) => ({ ...state, [key]: { status: "loaded", error: null } }));
        })
        .catch((err) => {
          if (requestsRef.current.get(key) !== request) return;
          const timedOut = err.name === "AbortError";
          setSectionState((state) => ({
            ...state,
            [key]: {
              status: timedOut ? "timeout" : "error",
              error: timedOut ? "This section took too long to respond." : err.message,
            },
          }));
        })
        .finally(() => {
          clearTimeout(timeout);
          if (requestsRef.current.get(key) === request) requestsRef.current.delete(key);
        });
    };

    // Start the saved government dataset first. Each section commits independently.
    const tasks = [
      loadSection("government", "/api/gov-data?limit=48", (data) => {
        setGovRecords(data.records || []);
        setGovRecordTotal(data.total ?? (data.records || []).length);
      }),
      loadSection("laboratory", "/api/lab-records", (data) => setLabRecords(data.records || [])),
      loadSection("samples", "/api/water-quality/samples?limit=20", (data) => {
        setSampleRecords(data.samples || []);
        setSampleTotal(data.total ?? (data.samples || []).length);
      }),
      loadSection("governmentLabs", "/api/government-laboratories", setGovernmentLabs),
      loadSection("groundwater", "/api/groundwater", setGroundwater),
      loadSection("live", "/api/readings?source=live&limit=48", (data) => setLiveReadings(data.readings || [])),
      loadSection("devices", "/api/devices", (data) => setDevices(data.devices || [])),
      loadSection("alerts", "/api/alerts?limit=5", (data) => setAlerts(data.alerts || [])),
      loadSection("reports", "/api/reports", (data) => setReports((data.reports || []).slice(0, 4))),
      loadSection("settings", "/api/settings", (data) => setSettings(data.settings || null)),
      loadSection("wqmis", "/api/wqmis/records?limit=1", (data) => setWqmisSummary({
        ...(data.summary || {}), lastSync: data.lastSync || null,
      })),
      loadSection("osm", "/api/osm/infrastructure?limit=1", (data) => setOsmCount(data.total ?? 0)),
      loadSection("health", "/api/health", (data) => setDbMode({ database: data.database, status: data.supabaseStatus })),
    ];
    Promise.allSettled(tasks);
  }, []);

  useEffect(() => {
    const activeRequestsRef = requestsRef.current;
    const id = setTimeout(() => {
      loadDashboard();
    }, 0);
    return () => {
      clearTimeout(id);
      const activeRequests = [...activeRequestsRef.values()];
      activeRequestsRef.clear();
      for (const request of activeRequests) request.controller.abort();
    };
  }, [loadDashboard]);

  const latestLive = liveReadings[0] || null;
  const latestGov = govRecords[0] || null;
  const latestAvailableAt = latestLive?.recorded_at || latestGov?.sample_date || null;
  const latestDataAgeDays = latestAvailableAt && clockNow !== null
    ? Math.max(0, Math.floor((clockNow - Date.parse(latestAvailableAt)) / 86400000))
    : null;
  const freshnessLabel = !latestAvailableAt
    ? "No measurement date available"
    : latestDataAgeDays === null
      ? "Checking freshness"
    : latestDataAgeDays > 365
      ? `Historical · ${Math.floor(latestDataAgeDays / 365)} year(s) old`
      : latestDataAgeDays > 30
        ? "Older than 30 days"
        : latestDataAgeDays > 7
          ? "Older than 7 days"
          : "Recent · within 7 days";
  const chartSource = liveReadings.length > 0 ? liveReadings : govRecords;
  const activeAlerts = alerts.filter((a) => a.status === "active");
  const hasCritical = activeAlerts.some((a) => a.severity === "critical");
  const hasWarning = activeAlerts.some((a) => a.severity === "warning");
  const optionalFailures = Object.entries(sectionState)
    .filter(([key, state]) => key !== "government" && state.error)
    .map(([key, state]) => `${key}: ${state.error}`);

  const overallStatus = hasCritical
    ? { label: "Critical alerts require review", cls: "border-red-700 bg-red-50 text-red-900" }
    : hasWarning
      ? { label: "Alerts require review", cls: "border-amber-600 bg-amber-50 text-amber-900" }
        : govRecords.length > 0 || liveReadings.length > 0 || sampleRecords.length > 0
        ? { label: "Water-quality records available", cls: "border-[#16B8B0] bg-[#DDF4F5] text-[#101C2C]" }
        : sectionState.government?.status === "loading"
          ? { label: "Loading government records", cls: "border-[#52718A] bg-[#F5F7FA] text-[#101C2C]" }
          : { label: "No verified water-quality records", cls: "border-[#52718A] bg-[#F5F7FA] text-[#101C2C]" };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#101C2C]">
              {t.dashboard.title}
            </h1>
            <span className="rounded-md border border-[#52718A] bg-[#F5F7FA] px-2.5 py-0.5 text-xs font-semibold text-[#3D566B]">
              {latestLive ? "Live telemetry available" : "Government data platform"}
            </span>
            {latestGov && (
              <DataSourceBadge source="OFFICIAL_GOV_DATA" agency={latestGov.source_agency} />
            )}
          </div>
          <p className="mt-1 text-sm text-[#3D566B]">
            {t.dashboard.subtitle}
          </p>
      {dbMode && (
        <p className="mt-1 text-xs text-[#3D566B]" aria-live="polite">
          Database: {dbMode.status === "connected" ? "Connected" : dbMode.status.replaceAll("_", " ")}
        </p>
      )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={loadDashboard}
            disabled={sectionState.government?.status === "loading"}
            className="border-[#52718A] bg-white text-[#101C2C]"
          >
            <RefreshCw className="h-4 w-4 mr-1.5" aria-hidden="true" />
            {t.dashboard.refresh}
          </Button>
          <Link
            href="/reports"
            className="inline-flex h-8 items-center rounded-lg bg-[#101C2C] px-3 text-sm font-medium text-[#F5F7FA]"
          >
            {t.dashboard.reportConcern}
          </Link>
        </div>
      </div>

      <DisclaimerBanner compact />

      {sectionState.government?.status === "loading" && (
        <p role="status" className="text-sm text-[#3D566B]">Loading saved government records…</p>
      )}
      {sectionState.government?.status === "loaded" && govRecords.length === 0 && (
        <p className="rounded-lg border border-[#D5E0E8] bg-white px-4 py-3 text-sm text-[#3D566B]">
          No persisted government water-quality records are available.
        </p>
      )}

      {sectionState.government?.error && (
        <div role="alert" className="rounded-lg border border-red-700 bg-red-50 px-4 py-3 text-sm text-red-900">
          Government records: {sectionState.government.error}
        </div>
      )}
      {optionalFailures.length > 0 && (
        <div role="status" className="rounded-lg border border-amber-600 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Some dashboard sections are unavailable: {optionalFailures.join("; ")}. Saved government records remain available above.
        </div>
      )}

      {/* KPI Cards */}
      <section aria-label="Key monitoring metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[#3D566B]">
            <span>{t.dashboard.overallStatus}</span>
            <Activity className="h-4 w-4 text-[#0E7C76]" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <span className={`inline-flex items-center rounded-md border px-2.5 py-1 text-sm font-semibold ${overallStatus.cls}`}>
              {overallStatus.label}
            </span>
          </div>
          <p className="mt-2 text-xs text-[#3D566B]">
            {activeAlerts.length} active alert(s) · {govRecordTotal} gov baseline record(s)
          </p>
        </div>

        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[#3D566B]">
            <span>{t.dashboard.latestTurbidity}</span>
            <Droplets className="h-4 w-4 text-[#0E7C76]" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#101C2C]">
              {sectionState.government?.status === "loading" && liveReadings.length === 0
                ? "—"
                : latestLive
                  ? latestLive.turbidity_ntu
                : latestGov?.turbidity_ntu ?? "Not reported"}
            </span>
            {(latestLive || latestGov?.turbidity_ntu !== undefined) && (
              <span className="text-sm font-medium text-[#3D566B]">NTU</span>
            )}
          </div>
          <p className="mt-2 text-xs text-[#3D566B]">{t.dashboard.turbidityPlain}</p>
        </div>

        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[#3D566B]">
            <span>{t.dashboard.latestTds}</span>
            <Gauge className="h-4 w-4 text-[#0E7C76]" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#101C2C]">
              {sectionState.government?.status === "loading" && liveReadings.length === 0
                ? "—"
                : latestLive
                  ? latestLive.tds_ppm
                : latestGov?.tds_ppm ?? "Not reported"}
            </span>
            {(latestLive || latestGov?.tds_ppm !== undefined) && (
              <span className="text-sm font-medium text-[#3D566B]">ppm</span>
            )}
          </div>
          <p className="mt-2 text-xs text-[#3D566B]">{t.dashboard.tdsPlain}</p>
        </div>

        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[#3D566B]">
            <span>Latest available data</span>
            <Activity className="h-4 w-4 text-[#0E7C76]" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#101C2C]">
            {latestAvailableAt ? formatLocalDateTime(latestAvailableAt) : "No measurement"}
          </div>
          <p className="mt-2 text-xs text-[#3D566B]">
            {freshnessLabel} · Source: {latestLive ? "sensor telemetry" : latestGov ? "government record" : "none"}
          </p>
        </div>
      </section>

      <section aria-label="Laboratory records" className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#101C2C]">Laboratory and water-quality sample records</h2>
          {(sectionState.laboratory?.status === "loading" || sectionState.samples?.status === "loading") && <span role="status" className="text-xs text-[#3D566B]">Loading records…</span>}
        </div>
        <div className="mt-2 grid gap-2 text-xs text-[#3D566B] sm:grid-cols-2">
          <div>
            <strong className="text-[#101C2C]">Laboratory:</strong>{" "}
            {sectionState.laboratory?.error || (sectionState.laboratory?.status === "loaded"
              ? labRecords.length ? `${labRecords.length} record(s)` : "Private laboratory records require staff access."
              : "Loading")}
          </div>
          <div>
            <strong className="text-[#101C2C]">Official samples:</strong>{" "}
            {sectionState.samples?.error || (sectionState.samples?.status === "loaded" ? `${sampleTotal} sample(s)` : "Loading")}
          </div>
        </div>
        {sampleRecords[0] && (
          <div className="mt-3 rounded border border-[#D5E0E8] bg-[#F5F7FA] p-3 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <strong>Latest Sample:</strong>{" "}
                <span className="font-mono">{sampleRecords[0].sample_id || "—"}</span> ·{" "}
                <strong className="uppercase">{sampleRecords[0].contamination_status || "unknown"}</strong>
              </p>
              <span className="text-[#3D566B]">
                Source: {sampleRecords[0].source || "JJM_WQMIS"}
                {sampleRecords[0].financial_year ? ` · FY ${sampleRecords[0].financial_year}` : ""}
              </span>
            </div>
            <p className="text-[#3D566B]">
              <strong>Location:</strong>{" "}
              {[
                sampleRecords[0].locations?.village,
                sampleRecords[0].locations?.block,
                sampleRecords[0].locations?.district,
                sampleRecords[0].locations?.state,
              ]
                .filter(Boolean)
                .join(", ") || "Location unavailable"}
              {" · "}
              <strong>Lab:</strong> {sampleRecords[0].laboratory_name || "Not specified"}
            </p>
            <p className="text-[#3D566B]">
              <strong>Collected:</strong> {sampleRecords[0].sample_collection_date || "—"} ·{" "}
              <strong>Tested:</strong> {sampleRecords[0].sample_tested_date || "—"}
              {sampleRecords[0].contamination_status === "unknown" &&
                " · Available measurements do not establish that this sample is safe."}
            </p>
            {sampleRecords[0].water_quality_parameters?.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-1.5 text-[#3D566B]">
                {sampleRecords[0].water_quality_parameters.filter((parameter) => parameter.measured_value !== null).map((parameter) => (
                  <li key={parameter.id} className="rounded bg-white border border-[#D5E0E8] px-1.5 py-0.5">
                    {parameter.parameter_name}: {parameter.measured_value} {parameter.unit}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <section aria-label="Government-reported laboratory infrastructure" className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#101C2C]">Government-reported water testing laboratory infrastructure</h2>
            <p className="mt-1 text-xs text-[#3D566B]">JJM State/UT details as on 04 February 2026 · Source: data.gov.in</p>
          </div>
          {governmentLabs.sync?.completed_at && (
            <p className="text-xs text-[#3D566B]">Last successful sync: {formatLocalDateTime(governmentLabs.sync.completed_at)}</p>
          )}
        </div>
        {sectionState.governmentLabs?.status === "loading" && <p role="status" className="mt-3 text-sm text-[#3D566B]">Loading persisted laboratory infrastructure…</p>}
        {sectionState.governmentLabs?.error && <p role="alert" className="mt-3 text-sm text-red-800">Laboratory infrastructure: {sectionState.governmentLabs.error}</p>}
        {sectionState.governmentLabs?.status === "loaded" && governmentLabs.records.length === 0 && (
          <p className="mt-3 text-sm text-[#3D566B]">This dataset has not been synchronized yet.</p>
        )}
        {governmentLabs.records.length > 0 && (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-3">
                <p className="text-xs uppercase tracking-wide text-[#3D566B]">Government-reported laboratories</p>
                <p className="mt-1 text-2xl font-bold text-[#101C2C]">{governmentLabs.summary.totalLaboratories.toLocaleString("en-IN")}</p>
              </div>
              <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-3">
                <p className="text-xs uppercase tracking-wide text-[#3D566B]">Accredited / recognized reported</p>
                <p className="mt-1 text-2xl font-bold text-[#101C2C]">{governmentLabs.summary.totalAccreditedLaboratories.toLocaleString("en-IN")}</p>
                {governmentLabs.summary.statesMissingAccreditedTotal > 0 && <p className="mt-1 text-xs text-[#3D566B]">{governmentLabs.summary.statesMissingAccreditedTotal} State/UT totals not reported.</p>}
              </div>
              <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-3">
                <p className="text-xs uppercase tracking-wide text-[#3D566B]">State / UT records</p>
                <p className="mt-1 text-2xl font-bold text-[#101C2C]">{governmentLabs.summary.statesAndUnionTerritories}</p>
              </div>
            </div>
            <div className="mt-4 overflow-x-auto rounded border border-[#D5E0E8]">
              <table className="min-w-full text-left text-xs">
                <thead className="bg-[#F5F7FA] text-[#3D566B]"><tr>
                  <th className="px-3 py-2 font-semibold">State / UT</th>
                  <th className="px-3 py-2 font-semibold">Total</th>
                  <th className="px-3 py-2 font-semibold">State</th>
                  <th className="px-3 py-2 font-semibold">District / regional</th>
                  <th className="px-3 py-2 font-semibold">Block / sub-division / mobile</th>
                  <th className="px-3 py-2 font-semibold">WTP facility</th>
                  <th className="px-3 py-2 font-semibold">Accredited / recognized</th>
                </tr></thead>
                <tbody className="divide-y divide-[#D5E0E8]">
                  {governmentLabs.records.map((row) => <tr key={row.state_ut}>
                    <td className="px-3 py-2 font-medium text-[#101C2C]">{row.state_ut}</td>
                    <td className="px-3 py-2">{row.lab_total_count.toLocaleString("en-IN")}</td>
                    <td className="px-3 py-2">{row.lab_state_count ?? "—"}</td>
                    <td className="px-3 py-2">{row.lab_district_regional_count ?? "—"}</td>
                    <td className="px-3 py-2">{row.lab_block_subdivision_mobile_count ?? "—"}</td>
                    <td className="px-3 py-2">{row.lab_wtp_facility_count ?? "—"}</td>
                    <td className="px-3 py-2">{row.accredited_total_count ?? "—"}</td>
                  </tr>)}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-[#3D566B]">These are aggregate government infrastructure counts, not individual laboratory records or sample test results. They do not indicate that any water sample passed or failed drinking-water standards. Blank category values were not reported by the source.</p>
          </>
        )}
      </section>

      <GroundwaterDashboard data={groundwater} state={sectionState.groundwater} />
      <AdditionalWaterDataAudit />

      {/* JJM WQMIS Official Summary */}
      <section
        aria-label="JJM WQMIS summary"
        className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-[#101C2C]">
              JJM WQMIS &amp; OSM Geographic Coverage
            </h2>
            <DataSourceBadge source="OFFICIAL_GOV_DATA" agency="JJM WQMIS" />
            {dbMode && (
              <span className="rounded border border-[#52718A]/40 bg-[#F5F7FA] px-2 py-0.5 text-[11px] font-mono text-[#3D566B]">
                DB: {dbMode.status}
              </span>
            )}
          </div>
          <Link href="/wqmis" className="text-xs font-semibold text-[#0E7C76] underline">
            Explore WQMIS Data
          </Link>
        </div>

        {!wqmisSummary.totalSamples ? (
          <p className="text-xs text-[#3D566B]">
            No verified JJM-WQMIS water-quality data available yet. Synchronize or
            bulk-import official WQMIS reports in Administration. Mapped OSM water
            infrastructure features: <strong>{osmCount ?? "Not loaded"}</strong>.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-5 text-xs">
            <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-2.5">
              <span className="text-[#3D566B]">Villages Covered:</span>{" "}
              <strong className="text-[#101C2C]">{wqmisSummary.totalVillages}</strong>
            </div>
            <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-2.5">
              <span className="text-[#3D566B]">Lab Samples:</span>{" "}
              <strong className="text-[#101C2C]">{wqmisSummary.labSamples ?? wqmisSummary.totalSamples}</strong>
              {(wqmisSummary.ftkSamples ?? 0) > 0 && (
                <span className="ml-2 text-[#52718A]">· FTK: {wqmisSummary.ftkSamples}</span>
              )}
            </div>
            <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-2.5">
              <span className="text-[#3D566B]">Contaminated Villages:</span>{" "}
              <strong className="text-red-800">{wqmisSummary.contaminatedVillages}</strong>
            </div>
            <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-2.5">
              <span className="text-[#3D566B]">Villages with qualifying historical samples:</span>{" "}
              <strong className="text-[#0E7C76]">{wqmisSummary.safeVillages}</strong>
            </div>
            <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-2.5">
              <span className="text-[#3D566B]">OSM Water Features:</span>{" "}
              <strong className="text-[#101C2C]">{osmCount ?? "—"}</strong>
            </div>
          </div>
        )}
        {wqmisSummary.totalSamples > 0 && (
          <p className="mt-2 text-xs text-[#52718A]">
            Based on imported historical samples; this is not a current drinking-water safety assessment.
          </p>
        )}
      </section>

      {/* Water Quality Trend Charts */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#101C2C]">
                Turbidity Trend (NTU)
              </h2>
              <p className="text-xs text-[#3D566B]">
                {liveReadings.length > 0
                  ? "Live telemetry series"
                  : govRecords.length > 0
                    ? "Official Government baseline series"
                    : "Import verified government data in Administration"}
              </p>
            </div>
            <Link href="/monitoring" className="text-xs font-semibold text-[#0E7C76] underline">
              Details
            </Link>
          </div>
          <WaterTrendChart
            readings={chartSource}
            dataKey="turbidity_ntu"
            label="Turbidity"
            unit="NTU"
            warningThreshold={settings?.turbidity_warning_ntu}
            criticalThreshold={settings?.turbidity_critical_ntu}
            strokeColor="#16B8B0"
          />
        </div>

        <div className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#101C2C]">
                Total Dissolved Solids Trend (ppm)
              </h2>
              <p className="text-xs text-[#3D566B]">
                {liveReadings.length > 0
                  ? "Live telemetry series"
                  : govRecords.length > 0
                    ? "Official Government baseline series"
                    : "Import verified government data in Administration"}
              </p>
            </div>
            <Link href="/analytics" className="text-xs font-semibold text-[#0E7C76] underline">
              Analytics
            </Link>
          </div>
          <WaterTrendChart
            readings={chartSource}
            dataKey="tds_ppm"
            label="TDS"
            unit="ppm"
            warningThreshold={settings?.tds_warning_ppm}
            criticalThreshold={settings?.tds_critical_ppm}
            strokeColor="#101C2C"
          />
        </div>
      </section>

      {/* Recent Alerts & Recent Community Reports */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#101C2C]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#101C2C]">
                Recent Alerts &amp; Sensor Faults
              </h2>
            </div>
            <Link href="/alerts" className="text-xs font-semibold text-[#0E7C76] underline">
              View all
            </Link>
          </div>

          {alerts.length === 0 ? (
            <p className="text-sm text-[#3D566B]">
              No active alerts are recorded. Government data availability does not imply a water-safety classification.
            </p>
          ) : (
            <ul className="space-y-3">
              {alerts.map((alert) => (
                <li key={alert.id} className="rounded-md border border-[#D5E0E8] bg-[#F5F7FA] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={alert.severity} />
                      <span className="text-xs font-semibold uppercase text-[#101C2C]">
                        {alert.alert_type.replace("_", " ")} ({alert.parameter})
                      </span>
                    </div>
                    <span className="text-xs text-[#3D566B]">
                      {formatLocalDateTime(alert.recorded_at)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#101C2C]">
                    {alert.explanation}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquareWarning className="h-4 w-4 text-[#101C2C]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#101C2C]">
                Recent Community Reports
              </h2>
            </div>
            <Link href="/reports" className="text-xs font-semibold text-[#0E7C76] underline">
              View all
            </Link>
          </div>

          {reports.length === 0 ? (
            <p className="text-sm text-[#3D566B]">
              No community reports submitted yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {reports.map((rep) => (
                <li key={rep.id} className="rounded-md border border-[#D5E0E8] bg-[#F5F7FA] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#101C2C]">{rep.title}</span>
                    <ReportStatusBadge status={rep.status} />
                  </div>
                  <div className="mt-1 text-xs text-[#3D566B]">
                    {rep.area} · {rep.category} · {rep.concern_date}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 border-t border-[#D5E0E8] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#3D566B]">
              Optional telemetry devices
            </h3>
            {devices.length === 0 ? (
              <p className="mt-2 text-xs text-[#3D566B]">
                No telemetry devices are configured. This does not block government data monitoring. Manage optional devices in{" "}
                <Link href="/admin" className="font-semibold text-[#0E7C76] underline">
                  Administration
                </Link>
                .
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {devices.map((d) => (
                  <div key={d.device_id} className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#101C2C]">
                      {d.device_id} — {d.location}
                    </span>
                    <DeviceStatusBadge status={d.effective_status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
