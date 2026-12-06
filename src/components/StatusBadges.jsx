"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";

export function DataSourceBadge({ source = "AWAITING_HARDWARE", agency }) {
  const { t } = useLanguage();
  const appDataMode =
    process.env.NEXT_PUBLIC_APP_DATA_MODE ||
    (process.env.NODE_ENV === "development" ? "demo" : "live");
  if (appDataMode === "demo") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-600 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-950">
        DEMO DATA — SIMULATED {source === "LIVE_ESP32" ? "SENSOR READING" : "RESULT"}
      </span>
    );
  }
  if (source === "LIVE_ESP32") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#0E7C76] bg-[#101C2C] px-2.5 py-0.5 text-xs font-semibold text-[#DDF4F5]">
        <span className="h-2 w-2 rounded-full bg-[#16B8B0]" aria-hidden="true" />
        {t.status.liveEsp32}
      </span>
    );
  }
  if (source === "OFFICIAL_GOV_DATA") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#16B8B0] bg-[#DDF4F5] px-2.5 py-0.5 text-xs font-semibold text-[#101C2C]">
        <span className="h-2 w-2 rounded-full bg-[#0E7C76]" aria-hidden="true" />
        {t.status.officialGov} — {agency || "CPCB / JJM / data.gov.in"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#52718A] bg-[#F5F7FA] px-2.5 py-0.5 text-xs font-semibold text-[#3D566B]">
      {t.status.awaitingHardware}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const { t } = useLanguage();
  const map = {
    normal: "border-[#16B8B0] bg-[#DDF4F5] text-[#101C2C]",
    warning: "border-amber-600 bg-amber-50 text-amber-900",
    critical: "border-red-700 bg-red-50 text-red-900",
  };
  const labelMap = {
    normal: t.status.normal,
    warning: t.status.warning,
    critical: t.status.critical,
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${
        map[severity] || map.normal
      }`}
    >
      {labelMap[severity] || severity}
    </span>
  );
}

export function DeviceStatusBadge({ status }) {
  const { t } = useLanguage();
  const map = {
    online: "border-[#0E7C76] bg-[#DDF4F5] text-[#101C2C]",
    offline: "border-red-700 bg-red-50 text-red-900",
    inactive: "border-[#52718A] bg-slate-100 text-[#3D566B]",
  };
  const labelMap = {
    online: t.status.online,
    offline: t.status.offline,
    inactive: t.status.inactive,
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${
        map[status] || map.offline
      }`}
    >
      {labelMap[status] || status}
    </span>
  );
}

export function ReportStatusBadge({ status }) {
  const { t } = useLanguage();
  const map = {
    submitted: "border-[#52718A] bg-slate-100 text-[#101C2C]",
    under_review: "border-amber-600 bg-amber-50 text-amber-900",
    resolved: "border-[#0E7C76] bg-[#DDF4F5] text-[#101C2C]",
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${
        map[status] || map.submitted
      }`}
    >
      {t.reports.statuses[status] || status}
    </span>
  );
}

export function LabVerifiedBadge({ verified }) {
  const appDataMode =
    process.env.NEXT_PUBLIC_APP_DATA_MODE ||
    (process.env.NODE_ENV === "development" ? "demo" : "live");
  if (appDataMode === "demo") {
    return (
      <span className="inline-flex items-center rounded-md border border-amber-600 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
        SIMULATED — NOT OFFICIALLY VERIFIED
      </span>
    );
  }
  if (verified) {
    return (
      <span className="inline-flex items-center rounded-md border border-[#0E7C76] bg-[#DDF4F5] px-2 py-0.5 text-xs font-semibold text-[#101C2C]">
        Verified
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-amber-600 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
      Pending Verification
    </span>
  );
}
