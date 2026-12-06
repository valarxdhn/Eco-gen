"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Cpu,
  Droplets,
  Gauge,
  MessageSquareWarning,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [liveRes, govRes, dRes, aRes, repRes, sRes, wqRes, osmRes, hRes] = await Promise.all([
        fetch("/api/readings?source=live&limit=48"),
        fetch("/api/gov-data?limit=48"),
        fetch("/api/devices"),
        fetch("/api/alerts?limit=5"),
        fetch("/api/reports"),
        fetch("/api/settings"),
        fetch("/api/wqmis/records?limit=1"),
        fetch("/api/osm/infrastructure?limit=1"),
        fetch("/api/health"),
      ]);
      if (!govRes.ok && !wqRes.ok && !repRes.ok) {
        throw new Error("Failed to load water-quality dashboard data.");
      }
      if (liveRes.ok) setLiveReadings((await liveRes.json()).readings || []);
      if (govRes.ok) setGovRecords((await govRes.json()).records || []);
      if (dRes.ok) setDevices((await dRes.json()).devices || []);
      if (aRes.ok) setAlerts((await aRes.json()).alerts || []);
      if (repRes.ok) setReports(((await repRes.json()).reports || []).slice(0, 4));
      if (sRes.ok) setSettings((await sRes.json()).settings || null);
      if (wqRes.ok) {
        const wqJson = await wqRes.json();
        setWqmisSummary({
          ...(wqJson.summary || {}),
          lastSync: wqJson.lastSync || null,
        });
      }
      if (osmRes.ok) {
        const osmJson = await osmRes.json();
        setOsmCount(osmJson.total ?? 0);
      }
      if (hRes.ok) {
        const hJson = await hRes.json();
        setDbMode(hJson.database || null);
      }
    } catch (err) {
      setError(err.message || "Unable to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      loadDashboard();
    }, 0);
    return () => clearTimeout(id);
  }, [loadDashboard]);

  const latestLive = liveReadings[0] || null;
  const latestGov = govRecords[0] || null;
  const chartSource = liveReadings.length > 0 ? liveReadings : govRecords;
  const activeAlerts = alerts.filter((a) => a.status === "active");
  const onlineDevices = devices.filter((d) => d.effective_status === "online");
  const hasCritical = activeAlerts.some((a) => a.severity === "critical");
  const hasWarning = activeAlerts.some((a) => a.severity === "warning");

  const overallStatus = hasCritical
    ? { label: t.status.criticalAttention, cls: "border-red-700 bg-red-50 text-red-900" }
    : hasWarning
      ? { label: t.status.warningActive, cls: "border-amber-600 bg-amber-50 text-amber-900" }
      : liveReadings.length > 0
        ? { label: t.status.liveTelemetryNominal, cls: "border-[#16B8B0] bg-[#DDF4F5] text-[#101C2C]" }
        : { label: t.status.awaitingHardware, cls: "border-[#52718A] bg-[#F5F7FA] text-[#101C2C]" };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#101C2C]">
              {t.dashboard.title}
            </h1>
            <DataSourceBadge source={latestLive ? "LIVE_ESP32" : "AWAITING_HARDWARE"} />
            {latestGov && (
              <DataSourceBadge source="OFFICIAL_GOV_DATA" agency={latestGov.source_agency} />
            )}
          </div>
          <p className="mt-1 text-sm text-[#3D566B]">
            {t.dashboard.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={loadDashboard}
            disabled={loading}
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

      {error && (
        <div role="alert" className="rounded-lg border border-red-700 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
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
              {loading ? "..." : overallStatus.label}
            </span>
          </div>
          <p className="mt-2 text-xs text-[#3D566B]">
            {activeAlerts.length} active alert(s) · {govRecords.length} gov baseline record(s)
          </p>
        </div>

        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[#3D566B]">
            <span>{t.dashboard.latestTurbidity}</span>
            <Droplets className="h-4 w-4 text-[#0E7C76]" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#101C2C]">
              {loading
                ? "—"
                : latestLive
                  ? latestLive.turbidity_ntu
                  : latestGov?.turbidity_ntu ?? t.status.awaitingHardware}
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
              {loading
                ? "—"
                : latestLive
                  ? latestLive.tds_ppm
                  : latestGov?.tds_ppm ?? t.status.awaitingHardware}
            </span>
            {(latestLive || latestGov?.tds_ppm !== undefined) && (
              <span className="text-sm font-medium text-[#3D566B]">ppm</span>
            )}
          </div>
          <p className="mt-2 text-xs text-[#3D566B]">{t.dashboard.tdsPlain}</p>
        </div>

        <div className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[#3D566B]">
            <span>{t.dashboard.deviceConnectivity}</span>
            <Cpu className="h-4 w-4 text-[#0E7C76]" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#101C2C]">
            {loading ? "—" : `${onlineDevices.length} / ${devices.length} Online`}
          </div>
          <p className="mt-2 text-xs text-[#3D566B]">
            Last update:{" "}
            {latestLive
              ? formatLocalDateTime(latestLive.recorded_at)
              : latestGov
                ? formatLocalDateTime(latestGov.sample_date)
                : "Awaiting hardware or gov sync"}
          </p>
        </div>
      </section>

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
                DB: {dbMode}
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
              <span className="text-[#3D566B]">Samples Tested:</span>{" "}
              <strong className="text-[#101C2C]">{wqmisSummary.totalSamples}</strong>
            </div>
            <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-2.5">
              <span className="text-[#3D566B]">Contaminated Villages:</span>{" "}
              <strong className="text-red-800">{wqmisSummary.contaminatedVillages}</strong>
            </div>
            <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-2.5">
              <span className="text-[#3D566B]">Safe Villages:</span>{" "}
              <strong className="text-[#0E7C76]">{wqmisSummary.safeVillages}</strong>
            </div>
            <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-2.5">
              <span className="text-[#3D566B]">OSM Water Features:</span>{" "}
              <strong className="text-[#101C2C]">{osmCount ?? "—"}</strong>
            </div>
          </div>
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
                  ? "Live ESP32 hardware series"
                  : govRecords.length > 0
                    ? "Official Government baseline series"
                    : "Sync data.gov.in / import CSV in Admin or connect ESP32"}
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
                  ? "Live ESP32 hardware series"
                  : govRecords.length > 0
                    ? "Official Government baseline series"
                    : "Sync data.gov.in / import CSV in Admin or connect ESP32"}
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
              No hardware alerts recorded. Alerts trigger automatically when live
              ESP32 readings cross thresholds or exhibit sensor faults.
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
              Registered ESP32 Nodes
            </h3>
            {devices.length === 0 ? (
              <p className="mt-2 text-xs text-[#3D566B]">
                Awaiting physical ESP32 hardware. Provision a device key in{" "}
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
