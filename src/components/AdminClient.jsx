"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DeviceStatusBadge,
  LabVerifiedBadge,
  ReportStatusBadge,
} from "@/components/StatusBadges";
import { DEFAULT_THRESHOLDS } from "@/lib/anomaly";
import { formatLocalDateTime } from "@/lib/format";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { INDIA_STATE_DISTRICTS, OSM_INFRA_CATEGORIES } from "@/lib/osmAreas";

export function AdminClient() {
  const [session, setSession] = useState({ authenticated: false, role: "viewer", mode: null });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState(null);

  const [devices, setDevices] = useState([]);
  const [reports, setReports] = useState([]);
  const [labRecords, setLabRecords] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_THRESHOLDS);
  const [auditLogs, setAuditLogs] = useState([]);
  const [statusMsg, setStatusMsg] = useState(null);
  const [newDeviceKey, setNewDeviceKey] = useState(null);

  // Device creation state
  const [newDevId, setNewDevId] = useState("");
  const [newDevName, setNewDevName] = useState("");
  const [newDevLoc, setNewDevLoc] = useState("");

  // Official Gov Data sync & CSV import state
  const [govResourceId, setGovResourceId] = useState("");
  const [govStateFilter, setGovStateFilter] = useState("");
  const [csvAgency, setCsvAgency] = useState("CPCB / NWIC / JJM WQMIS");
  const [csvFile, setCsvFile] = useState(null);
  const [csvPreview, setCsvPreview] = useState(null);
  const [csvImporting, setCsvImporting] = useState(false);
  const [governmentLabSyncing, setGovernmentLabSyncing] = useState(false);

  // JJM WQMIS Sync & Bulk Excel/CSV Importer state
  const [wqmisState, setWqmisState] = useState("Karnataka");
  const [wqmisDistrict, setWqmisDistrict] = useState("");
  const [wqmisReportType, setWqmisReportType] = useState("WQ4");
  const [wqmisFinYear, setWqmisFinYear] = useState(ACTIVE_WATER_SCOPE.financialYear);
  const [wqmisSyncing, setWqmisSyncing] = useState(false);
  const [wqmisSyncResult, setWqmisSyncResult] = useState(null);
  const [wqmisFile, setWqmisFile] = useState(null);
  const [wqmisPreview, setWqmisPreview] = useState(null);
  const [wqmisMapping, setWqmisMapping] = useState({});
  const [wqmisHistory, setWqmisHistory] = useState([]);

  // OpenStreetMap Overpass Discovery state
  const [osmState, setOsmState] = useState("Karnataka");
  const [osmDistrict, setOsmDistrict] = useState("Dakshina Kannada");
  const [osmCustomBbox, setOsmCustomBbox] = useState("");
  const [osmCats, setOsmCats] = useState(["water_well", "drinking_water", "water_tower"]);
  const [osmLoading, setOsmLoading] = useState(false);
  const [osmPreview, setOsmPreview] = useState(null);

  // Lab record creation state
  const [labParam, setLabParam] = useState("");
  const [labVal, setLabVal] = useState("");
  const [labUnit, setLabUnit] = useState("NTU");
  const [labDate, setLabDate] = useState("");
  const [labName, setLabName] = useState("");
  const [labRef, setLabRef] = useState("");
  const [labFile, setLabFile] = useState(null);

  const loadAll = useCallback(async () => {
    const sRes = await fetch("/api/auth/session");
    const sJson = await sRes.json();
    setSession(sJson);

    if (!sJson.authenticated) return;

    const [dRes, rRes, lRes, cfgRes, aRes, wRes] = await Promise.all([
      fetch("/api/devices?scope=staff"),
      fetch("/api/reports?scope=staff"),
      fetch("/api/lab-records?scope=staff"),
      fetch("/api/settings"),
      fetch("/api/audit-logs"),
      fetch("/api/wqmis/history"),
    ]);
    if (dRes.ok) setDevices((await dRes.json()).devices || []);
    if (rRes.ok) setReports((await rRes.json()).reports || []);
    if (lRes.ok) setLabRecords((await lRes.json()).records || []);
    if (cfgRes.ok) {
      const cfgJson = await cfgRes.json();
      setSettings({ ...DEFAULT_THRESHOLDS, ...(cfgJson.settings || {}) });
    }
    if (aRes.ok) setAuditLogs((await aRes.json()).logs || []);
    if (wRes.ok) setWqmisHistory((await wRes.json()).history || []);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      loadAll();
    }, 0);
    return () => clearTimeout(id);
  }, [loadAll]);

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const json = await res.json();
    if (!res.ok) {
      setAuthError(json.error || "Sign-in failed.");
      return;
    }
    setPassword("");
    await loadAll();
  }

  async function handleLogout() {
    await fetch("/api/auth/session", { method: "DELETE" });
    setSession({ authenticated: false, role: "viewer", mode: session.mode });
  }

  async function handleWqmisSync(e) {
    e.preventDefault();
    setStatusMsg(null);
    setWqmisSyncing(true);
    try {
      const res = await fetch("/api/wqmis/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportType: wqmisReportType,
          financialYear: wqmisFinYear,
          state: wqmisState,
          district: wqmisDistrict,
          mode: "manual",
        }),
      });
      const json = await res.json();
      setWqmisSyncResult(json);
      setStatusMsg(
        json.message ||
          json.error ||
          `WQMIS Sync (${wqmisReportType}): ${json.importedCount || 0} imported.`
      );
      loadAll();
    } finally {
      setWqmisSyncing(false);
    }
  }

  async function handleWqmisPreview() {
    if (!wqmisFile) return;
    setStatusMsg(null);
    const fd = new FormData();
    fd.append("action", "preview");
    fd.append("reportType", wqmisReportType);
    fd.append("state", wqmisState);
    fd.append("file", wqmisFile);
    const res = await fetch("/api/wqmis/import", { method: "POST", body: fd });
    const json = await res.json();
    if (!res.ok) {
      setStatusMsg(json.error || "Failed to preview WQMIS file.");
      return;
    }
    setWqmisPreview(json);
    setWqmisMapping(json.suggestedMapping || {});
  }

  async function handleWqmisCommit() {
    if (!wqmisFile) return;
    setStatusMsg(null);
    const fd = new FormData();
    fd.append("action", "commit");
    fd.append("reportType", wqmisReportType);
    fd.append("state", wqmisState);
    fd.append("columnMapping", JSON.stringify(wqmisMapping));
    fd.append("file", wqmisFile);
    const res = await fetch("/api/wqmis/import", { method: "POST", body: fd });
    const json = await res.json();
    if (!res.ok) {
      setStatusMsg(json.error || "WQMIS bulk import failed.");
      return;
    }
    setWqmisPreview(null);
    setWqmisFile(null);
    setStatusMsg(
      `WQMIS Bulk Import (${json.format}): ${json.importedCount} imported, ${json.duplicateCount} duplicates skipped, ${json.failedCount} failed.`
    );
    loadAll();
  }

  async function handleOsmFetch() {
    setOsmLoading(true);
    setStatusMsg(null);
    try {
      const distList = INDIA_STATE_DISTRICTS[osmState] || [];
      const selectedDist = distList.find((d) => d.name === osmDistrict) || distList[0];
      let bbox = selectedDist ? selectedDist.bbox : [12.72, 74.78, 13.15, 75.45];

      if (osmCustomBbox.trim()) {
        const parts = osmCustomBbox.split(",").map((s) => Number(s.trim()));
        if (parts.length === 4 && parts.every(Number.isFinite)) {
          bbox = parts;
        }
      }

      const res = await fetch("/api/osm/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bbox,
          categories: osmCats,
          state: osmState,
          district: osmDistrict,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg(json.error || "Overpass API fetch failed.");
        return;
      }
      setOsmPreview(json);
      setStatusMsg(
        `Overpass API returned ${json.validCount} valid OSM water features (${json.invalidCount} skipped, cached=${json.fromCache}).`
      );
    } finally {
      setOsmLoading(false);
    }
  }

  async function handleOsmImport() {
    if (!osmPreview?.records?.length) return;
    setStatusMsg(null);
    const res = await fetch("/api/osm/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ records: osmPreview.records }),
    });
    const json = await res.json();
    if (!res.ok) {
      setStatusMsg(json.error || "Failed to import OSM features.");
      return;
    }
    setStatusMsg(
      `Imported ${json.importedCount} OSM features into database (${json.totalStored} total stored).`
    );
    setOsmPreview(null);
    loadAll();
  }

  async function handleWqmisRetry() {
    const res = await fetch("/api/wqmis/retry", { method: "POST" });
    const json = await res.json();
    setStatusMsg(
      `Retried ${json.attempted || 0} failed WQMIS rows: ${json.recovered || 0} recovered.`
    );
    loadAll();
  }

  async function handleGovSync(e) {
    e.preventDefault();
    setStatusMsg(null);
    const res = await fetch("/api/gov-data/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        resource_id: govResourceId,
        source_agency: "data.gov.in",
        state_filter: govStateFilter || undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setStatusMsg(json.error || "Failed to sync data.gov.in dataset.");
      return;
    }
    setStatusMsg(
      `Synced data.gov.in (${json.rawTotal} fetched, ${json.insertedCount} inserted, ${json.duplicateCount} duplicates).`
    );
    loadAll();
  }

  async function handleGovernmentLabSync(e) {
    e.preventDefault();
    setGovernmentLabSyncing(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/government-laboratories/sync", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Government laboratory sync failed.");
      setStatusMsg(`JJM laboratory infrastructure sync: ${json.stateRecordCount} State/UT records; ${json.totalLaboratories.toLocaleString("en-IN")} reported laboratories; ${json.insertedCount} inserted, ${json.updatedCount} updated, ${json.duplicateCount} unchanged, ${json.rejectedCount} rejected.`);
      loadAll();
    } catch (error) {
      setStatusMsg(error.message || "Government laboratory sync failed.");
    } finally {
      setGovernmentLabSyncing(false);
    }
  }

  function csvFileIdentity(file) {
    return file ? `${file.name}|${file.size}|${file.lastModified}` : "";
  }

  async function handleCsvPreview() {
    if (!csvFile) return;
    setStatusMsg(null);
    const fd = new FormData();
    fd.append("action", "preview");
    fd.append("source_agency", csvAgency);
    fd.append("file", csvFile);
    try {
      const res = await fetch("/api/gov-data/import", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Government file preview failed.");
      setCsvPreview({ ...json, fileIdentity: csvFileIdentity(csvFile) });
    } catch (err) {
      setCsvPreview(null);
      setStatusMsg(err.message || "Government file preview failed.");
    }
  }

  async function handleCsvImport(e) {
    e.preventDefault();
    if (!csvFile) return;
    if (!csvPreview || csvPreview.fileIdentity !== csvFileIdentity(csvFile)) {
      setStatusMsg("Preview this exact file before importing it.");
      return;
    }
    setStatusMsg(null);
    setCsvImporting(true);
    const fd = new FormData();
    fd.append("action", "commit");
    fd.append("source_agency", csvAgency);
    fd.append("file", csvFile);
    try {
      const res = await fetch("/api/gov-data/import", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Government file import failed.");
      setCsvFile(null);
      setCsvPreview(null);
      setStatusMsg(
        `Imported ${json.insertedCount} ${json.format?.toUpperCase() || "CSV"} record(s) from ${json.source_agency} (${json.duplicateCount} duplicates, ${json.skippedRows} skipped).`
      );
      loadAll();
    } catch (err) {
      setStatusMsg(err.message || "Government file import failed.");
    } finally {
      setCsvImporting(false);
    }
  }

  async function handleCreateDevice(e) {
    e.preventDefault();
    setNewDeviceKey(null);
    const res = await fetch("/api/devices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: newDevId,
        name: newDevName,
        location: newDevLoc,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setStatusMsg(json.error || "Failed to register device.");
      return;
    }
    setNewDeviceKey({ device_id: json.device.device_id, key: json.rawApiKey });
    setNewDevId("");
    setNewDevName("");
    setNewDevLoc("");
    loadAll();
  }

  async function handleRotateKey(device_id) {
    const res = await fetch("/api/devices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_id, rotate_key: true }),
    });
    const json = await res.json();
    if (res.ok && json.rawApiKey) {
      setNewDeviceKey({ device_id, key: json.rawApiKey });
      loadAll();
    }
  }

  async function handleToggleDeviceActive(dev) {
    const nextStatus = dev.status === "inactive" ? "offline" : "inactive";
    await fetch("/api/devices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_id: dev.device_id, status: nextStatus }),
    });
    loadAll();
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        turbidity_warning_ntu: Number(settings.turbidity_warning_ntu),
        turbidity_critical_ntu: Number(settings.turbidity_critical_ntu),
        turbidity_spike_delta_ntu: Number(settings.turbidity_spike_delta_ntu),
        tds_warning_ppm: Number(settings.tds_warning_ppm),
        tds_critical_ppm: Number(settings.tds_critical_ppm),
        tds_spike_delta_ppm: Number(settings.tds_spike_delta_ppm),
        alert_cooldown_sec: Number(settings.alert_cooldown_sec),
        default_heartbeat_timeout_sec: Number(settings.default_heartbeat_timeout_sec),
      }),
    });
    if (res.ok) {
      setStatusMsg("Threshold and heartbeat settings saved.");
      loadAll();
    }
  }

  async function handleModerateReport(id, status, review_notes, publicly_approved) {
    const res = await fetch("/api/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, review_notes, publicly_approved }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setStatusMsg(data.error || "Could not update the community report.");
      return;
    }
    loadAll();
  }

  async function handleCreateLab(e) {
    e.preventDefault();
    const fd = new FormData();
    fd.append("parameter", labParam);
    fd.append("result_value", labVal);
    fd.append("unit", labUnit);
    fd.append("tested_at", labDate);
    fd.append("lab_name", labName);
    fd.append("reference_info", labRef);
    if (labFile) fd.append("document", labFile);

    const res = await fetch("/api/lab-records", { method: "POST", body: fd });
    if (res.ok) {
      setLabParam("");
      setLabVal("");
      setLabName("");
      setLabRef("");
      setLabFile(null);
      setStatusMsg("Laboratory record added (Pending Verification).");
      loadAll();
    }
  }

  async function handleVerifyLab(id, verified) {
    await fetch("/api/lab-records", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, verified }),
    });
    loadAll();
  }

  if (!session.authenticated) {
    return (
      <div className="mx-auto max-w-md space-y-5 rounded-lg border border-[#D5E0E8] bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#0E7C76]" aria-hidden="true" />
          <h1 className="text-xl font-bold text-[#101C2C]">
            Moderator / Admin Sign In
          </h1>
        </div>
        <p className="text-xs leading-relaxed text-[#3D566B]">
          Administrative operations (device API keys, report moderation, lab
          verification, threshold configuration, and simulator triggers) are
          protected by server-side RBAC.
        </p>

        {session.mode === "demo" && (
          <div className="rounded-md border border-[#16B8B0] bg-[#DDF4F5]/70 p-3 text-xs text-[#101C2C]">
            <strong>Zero-DB Demo Mode:</strong> Default local passphrase is{" "}
            <code className="font-mono font-semibold">ecogene-admin-demo</code> (or{" "}
            <code className="font-mono">ECOGENE_ADMIN_SECRET</code>).
          </div>
        )}

        {authError && (
          <div role="alert" className="rounded-md border border-red-700 bg-red-50 p-2.5 text-xs text-red-900">
            {authError}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-3">
          <div>
            <label htmlFor="adm-email" className="block text-xs font-semibold text-[#101C2C] mb-1">
              Staff Email
            </label>
            <input
              id="adm-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-[#C6D5E0] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="adm-pass" className="block text-xs font-semibold text-[#101C2C] mb-1">
              Password / Passphrase
            </label>
            <input
              id="adm-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-[#C6D5E0] px-3 py-2 text-sm"
            />
          </div>
          <Button type="submit" className="w-full bg-[#101C2C] text-[#F5F7FA]">
            Sign In to Administration
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#101C2C]">
            Administration &amp; Simulator Console
          </h1>
          <p className="text-xs text-[#3D566B]">
            Signed in as <strong>{session.email}</strong> ({session.role})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/brief"
            className="inline-flex h-8 items-center rounded-lg border border-[#52718A] bg-white px-3 text-xs font-semibold text-[#101C2C]"
          >
            Export Situation Brief (PDF)
          </a>
          <Button
            type="button"
            variant="outline"
            onClick={handleLogout}
            className="border-[#52718A]"
          >
            Sign Out
          </Button>
        </div>
      </div>

      {statusMsg && (
        <div role="status" className="rounded-md border border-[#16B8B0] bg-[#DDF4F5] px-4 py-2.5 text-xs font-medium text-[#101C2C]">
          {statusMsg}
        </div>
      )}

      {newDeviceKey && (
        <div role="status" className="rounded-md border border-[#101C2C] bg-[#DDF4F5] p-4 text-xs text-[#101C2C]">
          <strong>New Device API Key for {newDeviceKey.device_id}</strong> (shown
          once—copy now for your ESP32 firmware):{" "}
          <code className="block mt-1 rounded bg-white px-2 py-1 font-mono font-semibold">
            {newDeviceKey.key}
          </code>
        </div>
      )}

      {/* OpenStreetMap Overpass Water Infrastructure Discovery */}
      <section className="rounded-lg border border-[#101C2C] bg-white p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#101C2C]">
            OpenStreetMap Water Infrastructure Discovery (Overpass API)
          </h2>
          <p className="text-xs text-[#3D566B]">
            Query publicly mapped wells, drinking-water points, towers, reservoirs,
            springs, and treatment plants. Data &copy; OpenStreetMap contributors (ODbL).
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">State</label>
            <select
              value={osmState}
              onChange={(e) => {
                const st = e.target.value;
                setOsmState(st);
                const first = INDIA_STATE_DISTRICTS[st]?.[0]?.name || "";
                setOsmDistrict(first);
              }}
              className="w-full rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5"
            >
              {Object.keys(INDIA_STATE_DISTRICTS).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">District (Search Area)</label>
            <select
              value={osmDistrict}
              onChange={(e) => setOsmDistrict(e.target.value)}
              className="w-full rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5"
            >
              {(INDIA_STATE_DISTRICTS[osmState] || []).map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">
              Optional Custom BBox (S,W,N,E)
            </label>
            <input
              placeholder="e.g. 12.8,74.8,13.1,75.2"
              value={osmCustomBbox}
              onChange={(e) => setOsmCustomBbox(e.target.value)}
              className="w-full rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 text-xs">
          {OSM_INFRA_CATEGORIES.map((cat) => (
            <label key={cat.id} className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={osmCats.includes(cat.id)}
                onChange={(e) => {
                  setOsmCats((prev) =>
                    e.target.checked
                      ? [...prev, cat.id]
                      : prev.filter((id) => id !== cat.id)
                  );
                }}
                className="accent-[#16B8B0]"
              />
              <span>{cat.label}</span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={osmLoading || osmCats.length === 0}
            onClick={handleOsmFetch}
            className="bg-[#16B8B0] text-[#101C2C] font-semibold text-xs"
          >
            {osmLoading ? "Fetching from Overpass API..." : "Fetch Geographic Data"}
          </Button>
          {osmPreview?.records?.length > 0 && (
            <Button
              type="button"
              onClick={handleOsmImport}
              className="bg-[#101C2C] text-[#F5F7FA] text-xs"
            >
              Import {osmPreview.records.length} Features into Database
            </Button>
          )}
        </div>

        {osmPreview && (
          <div className="rounded border border-[#16B8B0] bg-[#DDF4F5]/40 p-3 text-xs space-y-2">
            <div className="font-semibold text-[#101C2C]">
              Discovered {osmPreview.validCount} valid features (raw: {osmPreview.rawCount},
              invalid/skipped: {osmPreview.invalidCount})
            </div>
            <div className="overflow-x-auto max-h-48">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-white text-[#3D566B] uppercase">
                  <tr>
                    <th className="px-2 py-1">OSM ID</th>
                    <th className="px-2 py-1">Type</th>
                    <th className="px-2 py-1">Name</th>
                    <th className="px-2 py-1">Coordinates</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D5E0E8]">
                  {osmPreview.records.slice(0, 15).map((r) => (
                    <tr key={`${r.osm_type}-${r.osm_id}`}>
                      <td className="px-2 py-1 font-mono">
                        {r.osm_type}/{r.osm_id}
                      </td>
                      <td className="px-2 py-1">{r.infrastructure_type}</td>
                      <td className="px-2 py-1">{r.name || "—"}</td>
                      <td className="px-2 py-1 font-mono">
                        {r.latitude.toFixed(4)}, {r.longitude.toFixed(4)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* JJM WQMIS Synchronization & Bulk Excel/CSV Importer */}
      <section className="rounded-lg border border-[#16B8B0] bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#101C2C]">
              JJM WQMIS Synchronization &amp; Bulk Excel / CSV Importer
            </h2>
            <p className="text-xs text-[#3D566B]">
              Download the official WQ4 parameter-wise lab CSV/Excel report and upload it below. WQ1–WQ3, WQ5, and WQ6 are infrastructure, management, or village summaries and are not imported as sample records.
              downloaded WQMIS Excel (.xlsx / .xls) &amp; CSV reports with column mapping
              and preview.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleWqmisRetry}
            className="text-xs border-[#52718A]"
          >
            Retry Failed Imports
          </Button>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={handleGovSync} className="hidden" aria-hidden="true" />
          <form
            onSubmit={handleWqmisSync}
            className="rounded-md border border-[#D5E0E8] bg-[#F5F7FA] p-4 space-y-2.5 text-xs"
          >
            <h3 className="font-bold text-[#101C2C]">1. Synchronize JJM WQMIS Portal</h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <select
                value={wqmisFinYear}
                onChange={(e) => setWqmisFinYear(e.target.value)}
                aria-label="Financial Year"
                className="rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5"
              >
                <option value={ACTIVE_WATER_SCOPE.financialYear}>FY {ACTIVE_WATER_SCOPE.financialYearLabel}</option>
                <option value="2025-2026">FY 2025-2026</option>
                <option value="2024-2025">FY 2024-2025</option>
                <option value="2023-2024">FY 2023-2024</option>
                <option value="2022-2023">FY 2022-2023</option>
              </select>
              <select
                value={wqmisState}
                onChange={(e) => setWqmisState(e.target.value)}
                className="rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5"
              >
                <option value="Karnataka">Karnataka</option>
                <option value="Jharkhand">Jharkhand</option>
                <option value="Maharashtra">Maharashtra</option>
                <option value="Tamil Nadu">Tamil Nadu</option>
                <option value="Kerala">Kerala</option>
                <option value="Uttar Pradesh">Uttar Pradesh</option>
                <option value="Bihar">Bihar</option>
                <option value="Odisha">Odisha</option>
              </select>
              <input
                placeholder="Optional District"
                value={wqmisDistrict}
                onChange={(e) => setWqmisDistrict(e.target.value)}
                className="rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5"
              />
              <select
                value={wqmisReportType}
                onChange={(e) => setWqmisReportType(e.target.value)}
                className="rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5"
              >
                <option value="WQ4">WQ4 — Parameter Lab Testing</option>
              </select>
            </div>
            <Button
              type="submit"
              disabled={wqmisSyncing}
              className="bg-[#16B8B0] text-[#101C2C] font-semibold text-xs"
            >
              {wqmisSyncing ? "Synchronizing with WQMIS..." : "Start Synchronization"}
            </Button>
            {wqmisSyncResult && (
              <div className="rounded border border-[#D5E0E8] bg-white p-2.5 text-[11px] space-y-1">
                <div>
                  <strong>Outcome:</strong> {wqmisSyncResult.status || "error"}
                  {wqmisSyncResult.failureReason ? ` (${wqmisSyncResult.failureReason})` : ""} ·{" "}
                  <strong>Imported:</strong> {wqmisSyncResult.importedCount ?? 0} ·{" "}
                  <strong>Duplicates:</strong> {wqmisSyncResult.duplicateCount ?? 0} ·{" "}
                  <strong>Failed:</strong> {wqmisSyncResult.failedCount ?? 0}
                </div>
                {(wqmisSyncResult.message || wqmisSyncResult.error) && (
                  <div className="text-[#3D566B]">
                    {wqmisSyncResult.message || wqmisSyncResult.error}
                  </div>
                )}
              </div>
            )}
          </form>

          <div className="rounded-md border border-[#D5E0E8] bg-[#F5F7FA] p-4 space-y-2.5 text-xs">
            <h3 className="font-bold text-[#101C2C]">
              2. Bulk Import WQMIS Excel (.xlsx / .xls) or CSV
            </h3>
            <input
              type="file"
              accept=".xlsx,.xls,.csv,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => {
                setWqmisFile(e.target.files?.[0] || null);
                setWqmisPreview(null);
              }}
              className="w-full text-xs"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={!wqmisFile}
                onClick={handleWqmisPreview}
                className="border-[#52718A] text-xs"
              >
                Preview &amp; Map Columns
              </Button>
              <Button
                type="button"
                disabled={!wqmisFile}
                onClick={handleWqmisCommit}
                className="bg-[#101C2C] text-[#F5F7FA] text-xs"
              >
                Bulk Import All Rows
              </Button>
            </div>
          </div>
        </div>

        {wqmisPreview && (
          <div className="rounded-md border border-[#16B8B0] bg-[#DDF4F5]/50 p-4 space-y-3 text-xs">
            <div className="font-bold text-[#101C2C]">
              Preview ({wqmisPreview.totalRows} rows detected · format: {wqmisPreview.format})
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              {["state", "district", "village", "testing_date", "ph", "tds", "turbidity", "fluoride"].map(
                (targetField) => (
                  <div key={targetField}>
                    <label className="block font-semibold text-[#3D566B] mb-0.5">
                      {targetField}
                    </label>
                    <select
                      value={wqmisMapping[targetField] || ""}
                      onChange={(e) =>
                        setWqmisMapping((prev) => ({
                          ...prev,
                          [targetField]: e.target.value,
                        }))
                      }
                      className="w-full rounded border border-[#C6D5E0] bg-white px-2 py-1"
                    >
                      <option value="">(auto / unmapped)</option>
                      {wqmisPreview.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                )
              )}
            </div>
          </div>
        )}

        {wqmisHistory.length > 0 && (
          <div className="text-xs">
            <div className="font-semibold text-[#101C2C] mb-1">Recent WQMIS Sync / Import Runs</div>
            <ul className="space-y-1">
              {wqmisHistory.slice(0, 5).map((h) => (
                <li key={h.id} className="rounded border border-[#D5E0E8] bg-[#F5F7FA] px-3 py-1.5">
                  <strong>{h.report_type}</strong> ({h.state}) ·{" "}
                  <span className="uppercase font-mono">{h.status}</span> ·{" "}
                  {h.records_imported} imported, {h.duplicates_skipped} duplicates,{" "}
                  {h.failed_count} failed ({formatLocalDateTime(h.synced_at)})
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Official Government Open Data Sync & CSV Importer */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#101C2C]">
            Official Government Data Pipeline (data.gov.in &amp; CPCB / NWIC / JJM CSV)
          </h2>
          <p className="text-xs text-[#3D566B]">
            Import real baseline water quality measurements from Government of India
            open datasets. All imported rows carry agency, station, and sample-date
            attribution.
          </p>
        </div>

        <form onSubmit={handleGovernmentLabSync} className="rounded-md border border-[#16B8B0] bg-[#DDF4F5] p-4 space-y-2.5 text-xs">
          <h3 className="font-bold text-[#101C2C]">JJM Government Water Testing Laboratory Infrastructure</h3>
          <p className="text-[#3D566B]">State/UT aggregate counts reported as on 04 February 2026. This is infrastructure data, not sample-level water-quality results. The resource ID is fixed to the verified data.gov.in dataset.</p>
          <Button type="submit" disabled={governmentLabSyncing} className="bg-[#16B8B0] text-[#101C2C] font-semibold text-xs">
            {governmentLabSyncing ? "Synchronizing laboratory dataset…" : "Sync JJM laboratory infrastructure"}
          </Button>
        </form>

        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={handleGovSync} className="rounded-md border border-[#D5E0E8] bg-[#F5F7FA] p-4 space-y-2.5 text-xs">
            <h3 className="font-bold text-[#101C2C]">1. Sync from data.gov.in API</h3>
            <input
              required
              placeholder="data.gov.in resource_id"
              value={govResourceId}
              onChange={(e) => setGovResourceId(e.target.value)}
              className="w-full rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5"
            />
            <input
              placeholder="Optional State filter (e.g., Jharkhand)"
              value={govStateFilter}
              onChange={(e) => setGovStateFilter(e.target.value)}
              className="w-full rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5"
            />
            <Button type="submit" className="bg-[#16B8B0] text-[#101C2C] font-semibold text-xs">
              Sync data.gov.in Dataset
            </Button>
          </form>

          <form onSubmit={handleCsvImport} className="rounded-md border border-[#D5E0E8] bg-[#F5F7FA] p-4 space-y-2.5 text-xs">
            <h3 className="font-bold text-[#101C2C]">2. Import Official CPCB / JJM CSV or XLSX</h3>
            <input
              required
              placeholder="Source Agency (e.g., CPCB, NWIC, JJM WQMIS)"
              value={csvAgency}
              onChange={(e) => setCsvAgency(e.target.value)}
              className="w-full rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5"
            />
            <input
              required
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => { setCsvFile(e.target.files?.[0] || null); setCsvPreview(null); }}
              className="w-full text-xs"
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={!csvFile || csvImporting} onClick={handleCsvPreview} className="bg-white text-[#101C2C] text-xs">
                Preview and validate
              </Button>
              <Button type="submit" disabled={!csvFile || !csvPreview || csvPreview.fileIdentity !== csvFileIdentity(csvFile) || csvImporting} className="bg-[#101C2C] text-[#F5F7FA] text-xs">
                {csvImporting ? "Importing…" : "Import validated data"}
              </Button>
            </div>
            {csvPreview && csvPreview.fileIdentity === csvFileIdentity(csvFile) && (
              <div className="rounded border border-[#C6D5E0] bg-white p-3 text-xs" role="status">
                <strong>{csvPreview.validRows} valid of {csvPreview.totalRows} rows</strong>; {csvPreview.skippedRows} skipped.
                {csvPreview.warnings?.length > 0 && <ul className="mt-1 list-disc pl-5">{csvPreview.warnings.slice(0, 5).map((warning, index) => <li key={index}>{warning}</li>)}</ul>}
              </div>
            )}
          </form>
        </div>
      </section>

      {/* Device Provisioning & Key Rotation */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-[#101C2C]">
          Device Registry &amp; API Key Provisioning
        </h2>
        <form onSubmit={handleCreateDevice} className="grid gap-3 sm:grid-cols-4 items-end">
          <div>
            <label htmlFor="dev-id" className="block text-xs font-semibold mb-1">
              Device ID
            </label>
            <input
              id="dev-id"
              required
              value={newDevId}
              onChange={(e) => setNewDevId(e.target.value)}
              placeholder="ESP32-NODE-01"
              className="w-full rounded-md border border-[#C6D5E0] px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor="dev-name" className="block text-xs font-semibold mb-1">
              Name
            </label>
            <input
              id="dev-name"
              required
              value={newDevName}
              onChange={(e) => setNewDevName(e.target.value)}
              placeholder="Upstream Sensor 1"
              className="w-full rounded-md border border-[#C6D5E0] px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor="dev-loc" className="block text-xs font-semibold mb-1">
              Location
            </label>
            <input
              id="dev-loc"
              required
              value={newDevLoc}
              onChange={(e) => setNewDevLoc(e.target.value)}
              placeholder="Intake Point C"
              className="w-full rounded-md border border-[#C6D5E0] px-2.5 py-1.5 text-xs"
            />
          </div>
          <Button type="submit" className="bg-[#101C2C] text-[#F5F7FA] text-xs">
            Provision Live Device
          </Button>
        </form>

        <div className="space-y-2">
          {devices.map((d) => (
            <div
              key={d.device_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#D5E0E8] bg-[#F5F7FA] px-3 py-2 text-xs"
            >
              <div>
                <span className="font-mono font-semibold">{d.device_id}</span> — {d.name}{" "}
                <DeviceStatusBadge status={d.effective_status} />
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleRotateKey(d.device_id)}
                  className="text-xs border-[#52718A]"
                >
                  Rotate API Key
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleToggleDeviceActive(d)}
                  className="text-xs border-[#52718A]"
                >
                  {d.status === "inactive" ? "Reactivate" : "Set Inactive"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Threshold Settings */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-[#101C2C]">
          Alert Thresholds &amp; Cooldown Configuration
        </h2>
        <form onSubmit={handleSaveSettings} className="grid gap-3 sm:grid-cols-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Turbidity Warn (NTU)</label>
            <input
              type="number"
              step="0.1"
              value={settings?.turbidity_warning_ntu ?? DEFAULT_THRESHOLDS.turbidity_warning_ntu}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...DEFAULT_THRESHOLDS,
                  ...prev,
                  turbidity_warning_ntu: e.target.value,
                }))
              }
              className="w-full rounded border border-[#C6D5E0] px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Turbidity Crit (NTU)</label>
            <input
              type="number"
              step="0.1"
              value={settings?.turbidity_critical_ntu ?? DEFAULT_THRESHOLDS.turbidity_critical_ntu}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...DEFAULT_THRESHOLDS,
                  ...prev,
                  turbidity_critical_ntu: e.target.value,
                }))
              }
              className="w-full rounded border border-[#C6D5E0] px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">TDS Warn (ppm)</label>
            <input
              type="number"
              step="1"
              value={settings?.tds_warning_ppm ?? DEFAULT_THRESHOLDS.tds_warning_ppm}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...DEFAULT_THRESHOLDS,
                  ...prev,
                  tds_warning_ppm: e.target.value,
                }))
              }
              className="w-full rounded border border-[#C6D5E0] px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">TDS Crit (ppm)</label>
            <input
              type="number"
              step="1"
              value={settings?.tds_critical_ppm ?? DEFAULT_THRESHOLDS.tds_critical_ppm}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...DEFAULT_THRESHOLDS,
                  ...prev,
                  tds_critical_ppm: e.target.value,
                }))
              }
              className="w-full rounded border border-[#C6D5E0] px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Alert Cooldown (sec)</label>
            <input
              type="number"
              value={settings?.alert_cooldown_sec ?? DEFAULT_THRESHOLDS.alert_cooldown_sec}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...DEFAULT_THRESHOLDS,
                  ...prev,
                  alert_cooldown_sec: e.target.value,
                }))
              }
              className="w-full rounded border border-[#C6D5E0] px-2.5 py-1.5"
            />
          </div>
          <div className="sm:col-span-3 flex items-end">
            <Button type="submit" className="bg-[#101C2C] text-[#F5F7FA] text-xs">
              Save Thresholds
            </Button>
          </div>
        </form>
      </section>

      {/* Community Report Moderation & Lab Record Verification */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-3">
          <h2 className="text-base font-bold text-[#101C2C]">
            Community Report Moderation
          </h2>
          <ul className="space-y-2.5 text-xs">
            {reports.map((rep) => (
              <li key={rep.id} className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[#101C2C]">{rep.title}</strong>
                  <ReportStatusBadge status={rep.status} />
                </div>
                {session.role === "admin" && <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleModerateReport(
                        rep.id,
                        "under_review",
                        rep.review_notes || "Under moderator review."
                      )
                    }
                    className="text-xs border-[#52718A]"
                  >
                    Under Review
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      handleModerateReport(
                        rep.id,
                        "resolved",
                        rep.review_notes || "Reviewed and resolved."
                      )
                    }
                    className="text-xs bg-[#101C2C] text-[#F5F7FA]"
                  >
                    Resolve
                  </Button>
                  {["verified", "rejected"].map(status => <Button key={status} type="button" variant="outline" size="sm" onClick={() => handleModerateReport(rep.id, status, undefined, false)}>{status === "verified" ? "Verify" : "Reject"}</Button>)}
                  {rep.status === "resolved" && (
                    <Button type="button" size="sm" variant="outline"
                      onClick={() => handleModerateReport(rep.id, rep.status, undefined, !rep.publicly_approved)}>
                      {rep.publicly_approved ? "Unpublish" : "Publish category and month"}
                    </Button>
                  )}
                </div>}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-[#101C2C]">
            Laboratory Records &amp; Explicit Verification
          </h2>
          <form onSubmit={handleCreateLab} className="grid gap-2 sm:grid-cols-2 text-xs">
            <input
              required
              placeholder="Parameter (e.g. Turbidity)"
              value={labParam}
              onChange={(e) => setLabParam(e.target.value)}
              className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
            />
            <div className="flex gap-1.5">
              <input
                required
                placeholder="Result"
                value={labVal}
                onChange={(e) => setLabVal(e.target.value)}
                className="w-2/3 rounded border border-[#C6D5E0] px-2.5 py-1.5"
              />
              <input
                required
                placeholder="Unit"
                value={labUnit}
                onChange={(e) => setLabUnit(e.target.value)}
                className="w-1/3 rounded border border-[#C6D5E0] px-2.5 py-1.5"
              />
            </div>
            <input
              required
              type="date"
              value={labDate}
              onChange={(e) => setLabDate(e.target.value)}
              className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
            />
            <input
              required
              placeholder="Laboratory Name"
              value={labName}
              onChange={(e) => setLabName(e.target.value)}
              className="rounded border border-[#C6D5E0] px-2.5 py-1.5"
            />
            <input
              placeholder="Reference / Method"
              value={labRef}
              onChange={(e) => setLabRef(e.target.value)}
              className="sm:col-span-2 rounded border border-[#C6D5E0] px-2.5 py-1.5"
            />
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={(e) => setLabFile(e.target.files?.[0] || null)}
              className="sm:col-span-2 text-xs"
            />
            <Button type="submit" className="sm:col-span-2 bg-[#101C2C] text-[#F5F7FA] text-xs">
              Add Lab Record (Starts Unverified)
            </Button>
          </form>

          <ul className="space-y-2 text-xs">
            {labRecords.map((rec) => (
              <li
                key={rec.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#D5E0E8] bg-[#F5F7FA] p-2.5"
              >
                <div>
                  <strong>{rec.parameter}</strong>: {rec.result_value} {rec.unit}{" "}
                  <LabVerifiedBadge verified={rec.verified} />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleVerifyLab(rec.id, !rec.verified)}
                  className="text-xs border-[#52718A]"
                >
                  {rec.verified ? "Revoke Verification" : "Verify Record"}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Audit Logs */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-[#101C2C]">
          Administrative Audit Log
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FA] text-[#3D566B] uppercase">
              <tr>
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">Actor</th>
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D5E0E8]">
              {auditLogs.slice(0, 15).map((log) => (
                <tr key={log.id}>
                  <td className="px-3 py-2">{formatLocalDateTime(log.created_at)}</td>
                  <td className="px-3 py-2">{log.actor}</td>
                  <td className="px-3 py-2 font-mono">{log.action}</td>
                  <td className="px-3 py-2 font-mono">
                    {log.target_type}:{log.target_id}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
