"use client";

import {Label,useLanguage} from "@/context/LanguageContext";
import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { DataSourceBadge, SeverityBadge } from "@/components/StatusBadges";
import { formatLocalDateTime } from "@/lib/format";
import { PUBLIC_ALERT_TYPES } from "@/lib/publicDataPolicy";

export function AlertsClient() {
  const kn=useLanguage().lang==="kn";
  const [alerts, setAlerts] = useState([]);
  const [correlations, setCorrelations] = useState([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [isStaff, setIsStaff] = useState(false);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const anonymous=useRef(false);
  const pending=useRef(null);
  const active=useRef(null);
  const loadAlerts = useCallback(async (refresh=false) => {
    active.current?.abort();
    const request=active.current=new AbortController();
    const {signal}=request;
    setAlerts([]);setCorrelations([]);setCanManage(false);setIsStaff(false);
    setLoading(true);
    setError(null);
    try {
      let profile=null;
      if(refresh || !anonymous.current){
        pending.current ??= fetch("/api/auth/session",{cache:"no-store"})
          .then(r=>r.ok?r.json():null).catch(()=>null).finally(()=>{pending.current=null});
        profile=await pending.current;
        if(signal.aborted) return;
        anonymous.current=profile?.authenticated===false;
      }
      const staff=Boolean(profile?.authenticated) && ["staff","admin","moderator"].includes(profile.role);
      setIsStaff(staff);
      setCanManage(profile?.role === "admin");
      const params = new URLSearchParams();
      if (filterStatus !== "all") params.set("status", filterStatus);
      if (staff) params.set("scope", "staff");
      const aRes = await fetch(`/api/alerts?${params}`,{signal});
      const aJson = await aRes.json().catch(() => ({}));
      if(signal.aborted) return;
      if (!aRes.ok || !Array.isArray(aJson.alerts)) throw new Error(aJson.error || "Failed to load alerts.");
      setAlerts(aJson.alerts || []);
      setCorrelations([]);
      if (staff) {
        const correlations = await fetch("/api/correlations",{signal})
          .then((response) => response.ok ? response.json() : null).catch(() => null);
        if (!signal.aborted && correlations) setCorrelations(correlations.correlations || []);
      }
    } catch (err) {
      if(signal.aborted) return;
      setIsStaff(false);setCanManage(false);
      setError(err.message || "Error loading alerts.");
    } finally {
      if(!signal.aborted) setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => {
    const id = setTimeout(() => {
      loadAlerts();
    }, 0);
    return () => {clearTimeout(id);active.current?.abort()};
  }, [loadAlerts]);

  async function handleStatusChange(id, status, publicly_approved) {
    setError(null);
    const res = await fetch("/api/alerts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, publicly_approved }),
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
          <h2 className="eco-page-title">
            <Label>Public water-quality alerts</Label>
          </h2>
          <p className="mt-1 text-sm text-[#3D566B]">
            {kn?"ಸಕ್ರಿಯ ಎಂದರೆ ಪ್ರಕರಣ ಇನ್ನೂ ತೆರೆದಿದೆ. ಈಗಲೂ ಅಪಾಯವಿದೆ ಎಂದು ಇದರರ್ಥವಲ್ಲ. ದಾಖಲೆಯ ದಿನಾಂಕ ಪರಿಶೀಲಿಸಿ.":"Active means a case is still open. Check the observation date before assuming a current risk."}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={()=>loadAlerts(true)}
          disabled={loading}
          className="eco-page-action"
        >
          <RefreshCw className="h-4 w-4 mr-1.5" aria-hidden="true" />
          <Label>Refresh</Label>
        </Button>
      </div>

      <DisclaimerBanner compact />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="eco-surface flex flex-wrap overflow-hidden">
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
              <Label>{st}</Label>
            </button>
          ))}
        </div>

        {!isStaff && (
          <p className="text-xs text-[#3D566B]">
            {kn?"ಅನುಮೋದಿತ ಎಚ್ಚರಿಕೆಗಳು ಮಾತ್ರ. ಪರಿಶೀಲಿಸದ ದೂರುಗಳನ್ನು ಇಲ್ಲಿ ತೋರಿಸುವುದಿಲ್ಲ.":"Only approved alerts appear here. Unverified reports are separate."}
          </p>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-700 bg-red-50 p-3 text-sm text-red-900">
          {kn?"ಎಚ್ಚರಿಕೆಗಳ ಸೇವೆಯಲ್ಲಿ ದೋಷ ಉಂಟಾಗಿದೆ. ಮತ್ತೊಮ್ಮೆ ನವೀಕರಿಸಿ.":error}
        </div>
      )}

      {alerts.length === 0 && !error ? (
        <div className="eco-surface p-8 text-center text-sm text-[#50665c]">
          {!loading && filterStatus==="all" && !isStaff ?
            <p>{kn?"ಪ್ರಕಟಿತ ಎಚ್ಚರಿಕೆಗಳಿಲ್ಲ. ಇದರಿಂದ ನಿಮ್ಮ ಮನೆಯ ನೀರು ಸುರಕ್ಷಿತವೆಂದು ಖಚಿತಪಡಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ. ಸ್ಥಳೀಯ ಪರೀಕ್ಷಾ ಫಲಿತಾಂಶಗಳಿಗಾಗಿ ಮೇಲಿನ ಪಟ್ಟಿಯಲ್ಲಿ ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ.":"No public alerts have been published. This does not establish household water safety. Select a district above to check local test findings."}</p>
          : kn ? (loading?"ಎಚ್ಚರಿಕೆಗಳನ್ನು ಪಡೆಯಲಾಗುತ್ತಿದೆ…":"ಆಯ್ದ ಸ್ಥಿತಿಗೆ ಹೊಂದುವ ಎಚ್ಚರಿಕೆಗಳಿಲ್ಲ.") : loading ? "Loading alerts..." : "No alerts match the selected status."}
        </div>
      ) : (
        <ul className="space-y-3">
          {alerts.map((alert) => (
            <li
              key={alert.id}
              className="eco-surface p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={alert.severity} />
                  <span className="rounded bg-[#EBF1F5] px-2 py-0.5 text-xs font-semibold uppercase text-[#101C2C]">
                    {alert.alert_type === "sensor_fault"
                      ? "Sensor / Hardware Fault"
                      : alert.alert_type.replace("_", " ")}
                  </span>
                  {alert.parameter && <span className="text-xs font-medium text-[#3D566B]">
                    Parameter: <strong className="text-[#101C2C]">{alert.parameter}</strong>
                  </span>}
                  {alert.device_id && <span className="text-xs font-mono text-[#3D566B]">
                    Node: {alert.device_id}
                  </span>}
                  {isStaff && <DataSourceBadge source="LIVE_ESP32" />}
                </div>

                <span className="text-xs text-[#3D566B]">
                  {alert.status==="resolved" && (kn?"ಹಿಂದಿನ ಎಚ್ಚರಿಕೆ · ":"Archived · ")}
                  {kn && Number.isFinite(Date.parse(alert.recorded_at)) ? new Date(alert.recorded_at).toLocaleString("kn-IN") : formatLocalDateTime(alert.recorded_at)}
                </span>
              </div>

              <p className="mt-2 text-sm text-[#101C2C] leading-relaxed">
                {alert.explanation}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#D5E0E8] pt-2.5 text-xs">
                <div className="text-[#3D566B]">
                  Status:{" "}
                  <strong className="uppercase text-[#101C2C]"><Label>{alert.status}</Label></strong>
                  {alert.reading_value != null && (
                    <span className="ml-3">
                      Value: <strong className="text-[#101C2C]">{alert.reading_value}</strong>
                    </span>
                  )}
                </div>

                {canManage && (
                  <div className="flex gap-2">
                    {PUBLIC_ALERT_TYPES.includes(alert.alert_type) && (
                      <Button type="button" size="sm" variant="outline"
                        onClick={() => handleStatusChange(alert.id, alert.status, !alert.publicly_approved)}>
                        {alert.publicly_approved ? "Unpublish" : "Publish alert summary"}
                      </Button>
                    )}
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
      {isStaff && <section className="eco-surface space-y-3 p-5">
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
      </section>}
    </div>
  );
}
