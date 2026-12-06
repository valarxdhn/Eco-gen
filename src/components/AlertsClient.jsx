"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { DataSourceBadge, SeverityBadge } from "@/components/StatusBadges";
import { formatLocalDateTime } from "@/lib/format";

export function AlertsClient() {
  const [alerts, setAlerts] = useState([]);
  const [correlations, setCorrelations] = useState([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [isStaff, setIsStaff] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = filterStatus === "all" ? "" : `?status=${filterStatus}`;
      const [aRes, sRes, cRes] = await Promise.all([
        fetch(`/api/alerts${qs}`),
        fetch("/api/auth/session"),
        fetch("/api/correlations"),
      ]);
      if (!aRes.ok) throw new Error("Failed to load alerts.");
      const aJson = await aRes.json();
      setAlerts(aJson.alerts || []);
      if (sRes.ok) {
        const sJson = await sRes.json();
        setIsStaff(Boolean(sJson.authenticated));
      }
      if (cRes.ok) {
        const cJson = await cRes.json();
        setCorrelations(cJson.correlations || []);
      }
    } catch (err) {
      setError(err.message || "Error loading alerts.");
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => {
    const id = setTimeout(() => {
      loadAlerts();
    }, 0);
    return () => clearTimeout(id);
  }, [loadAlerts]);

  async function handleStatusChange(id, status) {
    setError(null);
    const res = await fetch("/api/alerts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error || "Failed to update alert status.");
      return;
    }
    loadAlerts();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#101C2C]">
            Anomaly Detection &amp; Alerts
          </h1>
          <p className="mt-1 text-sm text-[#3D566B]">
            Rule-based threshold crossings, sudden delta spikes, and separated
            hardware/sensor faults with cooldown debouncing.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={loadAlerts}
          disabled={loading}
          className="border-[#52718A] bg-white text-[#101C2C]"
        >
          <RefreshCw className="h-4 w-4 mr-1.5" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <DisclaimerBanner compact />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-md border border-[#D5E0E8] bg-white overflow-hidden">
          {["all", "active", "acknowledged", "resolved"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 text-xs font-semibold capitalize ${
                filterStatus === st
                  ? "bg-[#101C2C] text-[#F5F7FA]"
                  : "bg-white text-[#101C2C] hover:bg-[#F5F7FA]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {!isStaff && (
          <p className="text-xs text-[#3D566B]">
            Moderator/Admin sign-in required to acknowledge or resolve alerts.{" "}
            <Link href="/admin" className="font-semibold text-[#0E7C76] underline">
              Admin Sign In
            </Link>
          </p>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-700 bg-red-50 p-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {alerts.length === 0 ? (
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-8 text-center text-sm text-[#3D566B]">
          {loading ? "Loading alerts..." : "No alerts match the selected status."}
        </div>
      ) : (
        <ul className="space-y-3">
          {alerts.map((alert) => (
            <li
              key={alert.id}
              className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={alert.severity} />
                  <span className="rounded bg-[#EBF1F5] px-2 py-0.5 text-xs font-semibold uppercase text-[#101C2C]">
                    {alert.alert_type === "sensor_fault"
                      ? "Sensor / Hardware Fault"
                      : alert.alert_type.replace("_", " ")}
                  </span>
                  <span className="text-xs font-medium text-[#3D566B]">
                    Parameter: <strong className="text-[#101C2C]">{alert.parameter}</strong>
                  </span>
                  <span className="text-xs font-mono text-[#3D566B]">
                    Node: {alert.device_id}
                  </span>
                  <DataSourceBadge source="LIVE_ESP32" />
                </div>

                <span className="text-xs text-[#3D566B]">
                  {formatLocalDateTime(alert.recorded_at)}
                </span>
              </div>

              <p className="mt-2 text-sm text-[#101C2C] leading-relaxed">
                {alert.explanation}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#D5E0E8] pt-2.5 text-xs">
                <div className="text-[#3D566B]">
                  Status:{" "}
                  <strong className="uppercase text-[#101C2C]">{alert.status}</strong>
                  {alert.reading_value && (
                    <span className="ml-3">
                      Value: <strong className="text-[#101C2C]">{alert.reading_value}</strong>
                    </span>
                  )}
                </div>

                {isStaff && (
                  <div className="flex gap-2">
                    {alert.status === "active" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleStatusChange(alert.id, "acknowledged")}
                        className="border-[#52718A] text-xs"
                      >
                        Acknowledge
                      </Button>
                    )}
                    {alert.status !== "resolved" && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleStatusChange(alert.id, "resolved")}
                        className="bg-[#101C2C] text-[#F5F7FA] text-xs"
                      >
                        Mark Resolved
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Correlated Incidents Timeline */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-3">
        <div>
          <h2 className="text-base font-bold text-[#101C2C]">
            Correlated Incidents (Sensors × Community × Lab)
          </h2>
          <p className="text-xs text-[#3D566B]">
            Highlights community reports occurring in the same area within 48 hours of
            sensor alerts or verified lab records (for review prioritization only).
          </p>
        </div>

        {correlations.length === 0 ? (
          <p className="text-xs text-[#3D566B]">
            No temporal/spatial correlations detected within the 48-hour window.
          </p>
        ) : (
          <ul className="space-y-2.5 text-xs">
            {correlations.map((c) => (
              <li key={c.id} className="rounded-md border border-[#16B8B0] bg-[#DDF4F5]/50 p-3">
                <div className="font-semibold text-[#101C2C]">
                  {c.area} — Report: &ldquo;{c.report.title}&rdquo; ({c.report.category})
                </div>
                <div className="mt-1 text-[#3D566B]">
                  Matched {c.matchedAlerts.length} alert(s) and {c.matchedLabCount}{" "}
                  verified lab record(s) · {c.note}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
