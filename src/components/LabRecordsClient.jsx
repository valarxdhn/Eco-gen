"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FlaskConical, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LabVerifiedBadge } from "@/components/StatusBadges";
import { formatLocalDateTime } from "@/lib/format";

export function LabRecordsClient() {
  const [records, setRecords] = useState([]);
  const [govRecords, setGovRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [staffOnly, setStaffOnly] = useState(false);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    const read = async (url) => {
      const response = await fetch(url);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "The request could not be completed.");
      return data;
    };
    const results = await Promise.allSettled([
      read("/api/gov-data?limit=50").then((json) => setGovRecords(json.records || [])),
      (async () => {
        const session = await read("/api/auth/session");
        if (!session.authenticated) {
          setRecords([]);
          setStaffOnly(true);
          return;
        }
        const json = await read("/api/lab-records?scope=staff");
        setRecords(json.records || []);
        setStaffOnly(json.access === "staff_only");
      })(),
    ]);
    setError(results.flatMap((result, index) => result.status === "rejected"
      ? [`${index === 0 ? "Official records" : "Laboratory records"}: ${result.reason.message}`]
      : []).join(" "));
    setLoading(false);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      loadRecords();
    }, 0);
    return () => clearTimeout(id);
  }, [loadRecords]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#101C2C]">
            Laboratory Records
          </h1>
          <p className="mt-1 text-sm text-[#3D566B]">
            Certified external laboratory results—stored separately from automated
            ESP32 sensor telemetry and requiring explicit administrative verification.
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={loadRecords}
            disabled={loading}
            className="border-[#52718A] bg-white text-[#101C2C]"
          >
            <RefreshCw className="h-4 w-4 mr-1.5" aria-hidden="true" />
            Refresh
          </Button>
          <Link
            href="/admin"
            className="inline-flex h-8 items-center rounded-lg bg-[#101C2C] px-3 text-sm font-medium text-[#F5F7FA]"
          >
            Add / Verify in Admin
          </Link>
        </div>
      </div>

      <div className="rounded-lg border border-[#16B8B0] bg-[#DDF4F5]/70 px-4 py-3 text-xs text-[#101C2C]">
        <strong>Sensor Readings vs. Laboratory Testing:</strong> Automated field
        sensors provide continuous turbidity &amp; TDS screening, whereas laboratory
        records represent formal grab-sample analyses. New laboratory entries remain{" "}
        <strong>Pending Verification</strong> until explicitly verified by an
        authorized administrator.
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-700 bg-red-50 p-3 text-sm text-red-900">
          {error}
        </div>
      )}

      <div className="rounded-lg border border-[#D5E0E8] bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FA] text-[#3D566B] uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Parameter Tested</th>
                <th className="px-4 py-3 font-semibold">Result</th>
                <th className="px-4 py-3 font-semibold">Testing Date</th>
                <th className="px-4 py-3 font-semibold">Laboratory &amp; Reference</th>
                <th className="px-4 py-3 font-semibold">Verification Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D5E0E8]">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[#3D566B]">
                    {staffOnly ? "Staff sign-in is required to view private laboratory records."
                      : loading ? "Loading laboratory records..." : error ? "Laboratory results are unavailable." : "No laboratory records yet."}
                  </td>
                </tr>
              ) : (
                records.map((rec) => (
                  <tr key={rec.id}>
                    <td className="px-4 py-3 font-semibold text-[#101C2C]">
                      <div className="flex items-center gap-1.5">
                        <FlaskConical className="h-3.5 w-3.5 text-[#0E7C76]" aria-hidden="true" />
                        <span>{rec.parameter}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-bold text-[#101C2C]">
                      {rec.result_value} {rec.unit}
                    </td>
                    <td className="px-4 py-3 text-[#101C2C]">{rec.tested_at}</td>
                    <td className="px-4 py-3 text-[#101C2C]">
                      <div className="font-medium">{rec.lab_name}</div>
                      {rec.reference_info && (
                        <div className="text-[#3D566B]">{rec.reference_info}</div>
                      )}
                      {rec.document_path && (
                        <div className="font-mono text-[11px] text-[#0E7C76]">
                          Doc: {rec.document_path}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <LabVerifiedBadge verified={rec.verified} />
                      {rec.verified && rec.verified_by && (
                        <div className="mt-1 text-[11px] text-[#3D566B]">
                          By {rec.verified_by} ({formatLocalDateTime(rec.verified_at)})
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Official Government Baseline & Reference Datasets */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white shadow-xs overflow-hidden">
        <div className="border-b border-[#D5E0E8] bg-[#F5F7FA] px-4 py-3">
          <h2 className="text-sm font-bold text-[#101C2C]">
            Official Government Water Quality Records (data.gov.in / CPCB / NWIC / JJM)
          </h2>
          <p className="text-xs text-[#3D566B]">
            Imported official agency measurements with station, state/district, and
            sample-date attribution.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FA] text-[#3D566B] uppercase">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Agency</th>
                <th className="px-4 py-2.5 font-semibold">Station / Village</th>
                <th className="px-4 py-2.5 font-semibold">Sample Date</th>
                <th className="px-4 py-2.5 font-semibold">Turbidity (NTU)</th>
                <th className="px-4 py-2.5 font-semibold">TDS (ppm)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D5E0E8]">
              {govRecords.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[#3D566B]">
                    No official government datasets synced or imported yet. Use{" "}
                    <Link href="/admin" className="font-semibold text-[#0E7C76] underline">
                      Administration
                    </Link>{" "}
                    to sync data.gov.in or import a CPCB/JJM CSV.
                  </td>
                </tr>
              ) : (
                govRecords.map((g) => (
                  <tr key={g.id}>
                    <td className="px-4 py-2.5 font-semibold text-[#101C2C]">
                      {g.source_agency}
                    </td>
                    <td className="px-4 py-2.5 text-[#101C2C]">
                      {g.station_name}
                      {(g.district || g.state) && (
                        <span className="text-[#3D566B]">
                          {" "}
                          ({[g.district, g.state].filter(Boolean).join(", ")})
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-[#101C2C]">
                      {formatLocalDateTime(g.sample_date)}
                    </td>
                    <td className="px-4 py-2.5 font-semibold">{g.turbidity_ntu ?? "—"}</td>
                    <td className="px-4 py-2.5 font-semibold">{g.tds_ppm ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
