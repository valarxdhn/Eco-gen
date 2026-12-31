"use client";

import {Label} from "@/context/LanguageContext";
import { useCallback, useEffect, useState } from "react";
import { Cpu, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataSourceBadge, DeviceStatusBadge } from "@/components/StatusBadges";
import { formatLocalDateTime } from "@/lib/format";

export function DevicesClient() {
  const [devices, setDevices] = useState([]);
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDevices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const auth=await fetch("/api/auth/session");
      if (!auth.ok) throw Error("Unable to verify staff access.");
      const session=await auth.json();
      if (!session.authenticated || !["admin","staff","moderator"].includes(session.role)) {
        setError("Staff sign-in is required to see device records.");
        setDevices([]); setReadings([]);
        return;
      }
      const [dRes, rRes] = await Promise.all([
        fetch("/api/devices?scope=staff"),
        fetch("/api/readings?source=live&scope=staff&limit=50"),
      ]);
      const [dJson, rJson] = await Promise.all([dRes.json(), rRes.json()]);
      if (!dRes.ok || !rRes.ok) throw new Error(dJson.error || rJson.error || "Failed to load device registry.");
      setDevices(dJson.devices || []);
      setReadings(rJson.readings || []);
    } catch (err) {
      setDevices([]); setReadings([]);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      loadDevices();
    }, 0);
    return () => clearTimeout(id);
  }, [loadDevices]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#101C2C]">
            <Label>Monitoring devices for staff</Label>
          </h1>

        </div>

        <Button
          type="button"
          variant="outline"
          onClick={loadDevices}
          disabled={loading}
          className="border-[#52718A] bg-white text-[#101C2C]"
        >
          <RefreshCw className="h-4 w-4 mr-1.5" aria-hidden="true" />
          <Label>Refresh</Label>
        </Button>
      </div>

      {error && (
        <div role={error.startsWith("Staff sign-in")?"status":"alert"}
          className={error.startsWith("Staff sign-in")?"eco-surface p-4":"rounded-lg border border-red-700 bg-red-50 p-3 text-sm text-red-900"}>
          <Label>{error}</Label>
        </div>
      )}

      {devices.length === 0 && !loading && !error ? (
        <div className="rounded-lg border border-[#D5E0E8] bg-white p-8 text-center space-y-2">
          <div className="text-base font-semibold text-[#101C2C]">
            Awaiting Physical ESP32 Hardware
          </div>
          <p className="text-sm text-[#3D566B] max-w-lg mx-auto">
            No physical ESP32 monitoring nodes have been provisioned yet. Register a
            device and generate its API key in Administration, then flash the sketch
            in <code className="font-mono">firmware/ecogene_esp32/</code>.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
        {devices.map((dev) => {
          const latest = readings.find((r) => r.device_id === dev.device_id) || null;
          return (
            <article
              key={dev.device_id}
              className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cpu className="h-5 w-5 text-[#0E7C76]" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-bold text-[#101C2C]">{dev.name}</h2>
                    <div className="text-xs font-mono text-[#3D566B]">{dev.device_id}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <DeviceStatusBadge status={dev.effective_status} />
                  <DataSourceBadge source="LIVE_ESP32" />
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 rounded-md border border-[#D5E0E8] bg-[#F5F7FA] p-3 text-xs">
                <div>
                  <span className="text-[#3D566B]">Location:</span>{" "}
                  <strong className="text-[#101C2C]">{dev.location}</strong>
                </div>
                <div>
                  <span className="text-[#3D566B]">Last Communication:</span>{" "}
                  <strong className="text-[#101C2C]">
                    {formatLocalDateTime(dev.last_seen_at)}
                  </strong>
                </div>
                <div>
                  <span className="text-[#3D566B]">Firmware:</span>{" "}
                  <strong className="font-mono text-[#101C2C]">
                    {dev.firmware_version}
                  </strong>
                </div>
                <div>
                  <span className="text-[#3D566B]">Heartbeat Window:</span>{" "}
                  <strong className="text-[#101C2C]">
                    {dev.heartbeat_timeout_sec}s
                  </strong>
                </div>
                <div>
                  <span className="text-[#3D566B]">Calibration Offsets:</span>{" "}
                  <strong className="text-[#101C2C]">
                    Turb {dev.calibration_turbidity_offset} NTU · TDS{" "}
                    {dev.calibration_tds_offset} ppm
                  </strong>
                </div>
                <div>
                  <span className="text-[#3D566B]">API Key Prefix:</span>{" "}
                  <strong className="font-mono text-[#101C2C]">
                    {dev.api_key_prefix}***
                  </strong>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs border-t border-[#D5E0E8] pt-2.5">
                <span className="text-[#3D566B]">Latest Reading:</span>
                {latest ? (
                  <span className="font-semibold text-[#101C2C]">
                    {latest.turbidity_ntu} NTU · {latest.tds_ppm} ppm (
                    {formatLocalDateTime(latest.recorded_at)})
                  </span>
                ) : (
                  <span className="text-[#3D566B]">No readings ingested yet</span>
                )}
              </div>
            </article>
          );
        })}
        </div>
      )}
    </div>
  );
}
