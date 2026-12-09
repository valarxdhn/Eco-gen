"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { displayCount } from "./ReleaseLayout";

export function DistrictAnalytics({ districts }) {
  return <>
    <div className="overflow-x-auto">
      <div className="h-[54rem] min-w-[30rem]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart layout="vertical" data={districts} margin={{ right: 25, bottom: 20 }}>
            <CartesianGrid horizontal={false} strokeDasharray="3 3" />
            <XAxis type="number" tickFormatter={displayCount} label={{ value: "Number of tests", position: "insideBottom", offset: -9 }} />
            <YAxis type="category" dataKey="name" width={135} interval={0} tick={{ fontSize: 11 }} />
            <Tooltip formatter={displayCount} />
            <Legend verticalAlign="top" />
            <Bar dataKey="planned" name="Planned" fill="#557e84" isAnimationActive={false} />
            <Bar dataKey="achieved" name="Achieved" fill="#175941" isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
    <details className="mt-5">
      <summary className="cursor-pointer font-medium">View data table</summary>
      <table className="mt-2 w-full text-left text-sm">
        <thead><tr><th scope="col">District</th><th scope="col">Planned</th><th scope="col">Achieved</th></tr></thead>
        <tbody>{districts.map(row => <tr className="border-t border-emerald-950/10" key={row.name}>
          <th scope="row" className="py-2 font-medium">{row.name}</th><td>{displayCount(row.planned)}</td><td>{displayCount(row.achieved)}</td>
        </tr>)}</tbody>
      </table>
    </details>
  </>;
}
