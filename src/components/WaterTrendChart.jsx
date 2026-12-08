"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatShortTime } from "@/lib/format";

export function WaterTrendChart({
  readings = [],
  dataKey = "turbidity_ntu",
  label = "Turbidity (NTU)",
  unit = "NTU",
  warningThreshold,
  criticalThreshold,
  showBisBenchmarks = false,
  bisAcceptable,
  bisPermissible,
  strokeColor = "#16B8B0",
  height = 260,
}) {
  const chartData = [...readings]
    .filter((r) => r[dataKey] !== null && r[dataKey] !== undefined)
    .sort(
      (a, b) =>
        Date.parse(a.recorded_at || a.sample_date) -
        Date.parse(b.recorded_at || b.sample_date)
    )
    .map((r) => {
      const ts = r.recorded_at || r.sample_date;
      const isGov = r.data_source === "OFFICIAL_GOV_DATA" || Boolean(r.source_agency);
      return {
        time: formatShortTime(ts),
        fullUtc: ts,
        value: Number(r[dataKey]),
        device_id: isGov ? r.station_name || r.source_agency : r.device_id,
        source: isGov ? "GOV DATA" : "LIVE ESP32",
      };
    });

  if (chartData.length === 0) {
    return (
      <div className="flex h-[220px] items-center justify-center rounded-md border border-dashed border-[#52718A]/40 bg-[#F5F7FA] text-sm text-[#3D566B]">
        No measurements available for the selected range.
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height }} aria-label={`${label} trend chart`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#D5E0E8" />
          <XAxis
            dataKey="time"
            tick={{ fill: "#3D566B", fontSize: 11 }}
            stroke="#52718A"
            minTickGap={24}
          />
          <YAxis
            tick={{ fill: "#3D566B", fontSize: 11 }}
            stroke="#52718A"
            width={44}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#101C2C",
              border: "1px solid #52718A",
              borderRadius: "6px",
              color: "#F5F7FA",
              fontSize: "12px",
            }}
            formatter={(val) => [`${val} ${unit}`, label]}
            labelFormatter={(lbl, payload) => {
              const p = payload?.[0]?.payload;
              return p ? `${lbl} (${p.device_id} · ${p.source})` : lbl;
            }}
          />
          {typeof warningThreshold === "number" && (
            <ReferenceLine
              y={warningThreshold}
              stroke="#D97706"
              strokeDasharray="4 4"
              label={{
                value: `Warn ${warningThreshold}`,
                fill: "#92400E",
                fontSize: 10,
                position: "insideTopRight",
              }}
            />
          )}
          {typeof criticalThreshold === "number" && (
            <ReferenceLine
              y={criticalThreshold}
              stroke="#B91C1C"
              strokeDasharray="4 4"
              label={{
                value: `Crit ${criticalThreshold}`,
                fill: "#991B1B",
                fontSize: 10,
                position: "insideTopRight",
              }}
            />
          )}
          {showBisBenchmarks && typeof bisAcceptable === "number" && (
            <ReferenceLine
              y={bisAcceptable}
              stroke="#0E7C76"
              strokeDasharray="2 3"
              label={{
                value: `Lower reference ${bisAcceptable} ${unit}`,
                fill: "#0E7C76",
                fontSize: 10,
                position: "insideBottomRight",
              }}
            />
          )}
          {showBisBenchmarks && typeof bisPermissible === "number" && (
            <ReferenceLine
              y={bisPermissible}
              stroke="#52718A"
              strokeDasharray="6 3"
              label={{
                value: `Upper reference ${bisPermissible} ${unit}`,
                fill: "#3D566B",
                fontSize: 10,
                position: "insideTopLeft",
              }}
            />
          )}
          <Line
            type="monotone"
            dataKey="value"
            stroke={new Set(chartData.map(row => row.device_id)).size > 1 ? "none" : strokeColor}
            strokeWidth={2}
            dot={{ r: 2, fill: strokeColor }}
            activeDot={{ r: 4, fill: "#101C2C" }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
