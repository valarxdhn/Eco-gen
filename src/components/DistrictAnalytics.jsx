"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { displayCount } from "./ReleaseLayout";

export function DistrictAnalytics({ districts }) {
  const [order, setOrder] = useState("name");
  const rows = [...districts].sort((a, b) => order === "name"
    ? a.name.localeCompare(b.name)
    : b[order] - a[order] || a.name.localeCompare(b.name));
  return <>
    <div className="flex flex-wrap items-end justify-between gap-3 pb-4">
      <h2 className="eco-card-title">Planned and achieved tests</h2>
      <label className="eco-field">Sort districts
        <select className="eco-select" value={order} onChange={event => setOrder(event.target.value)}>
          <option value="name">District name</option>
          <option value="planned">Most tests planned</option>
          <option value="achieved">Most tests achieved</option>
        </select>
      </label>
    </div>
    <figure className="eco-figure">
      <figcaption className="sr-only">Number of planned and achieved tests by district</figcaption>
      <div className="h-[54rem] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart layout="vertical" data={rows} margin={{ right: 14, bottom: 20 }}>
            <CartesianGrid horizontal={false} strokeDasharray="3 3" />
            <XAxis type="number" tickCount={4} tickFormatter={displayCount} tick={{ fontSize: 10 }} label={{ value: "Number of tests", position: "insideBottom", offset: -9, fontSize: 11 }} />
            <YAxis type="category" dataKey="name" width={112} interval={0} tick={{ fontSize: 10 }} />
            <Tooltip wrapperClassName="eco-chart-tooltip" formatter={displayCount} />
            <Legend verticalAlign="top" />
            <Bar dataKey="planned" name="Planned" fill="#557e84" isAnimationActive={false} />
            <Bar dataKey="achieved" name="Achieved" fill="#175941" isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
    <details className="mt-5">
      <summary className="cursor-pointer font-medium">View data table</summary>
      <table className="mt-2 w-full text-left text-sm">
        <thead><tr><th scope="col">District</th><th scope="col">Planned</th><th scope="col">Achieved</th></tr></thead>
        <tbody>{rows.map(row => <tr className="border-t border-emerald-950/10" key={row.name}>
          <th scope="row" className="py-2 font-medium">{row.name}</th><td>{displayCount(row.planned)}</td><td>{displayCount(row.achieved)}</td>
        </tr>)}</tbody>
      </table>
    </details>
  </>;
}
