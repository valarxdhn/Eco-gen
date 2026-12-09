"use client";

import Link from "next/link";
import { useState } from "react";
import { displayCount, panel } from "./ReleaseLayout";

const columns = [
  ["name", "District"], ["sourceTests", "WQ1 source tests achieved"],
  ["storage", "WQ2 structures tested"], ["villages", "WQ5 villages tested"],
];

export function DistrictCoverage({ districts }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ key: "name", direction: "ascending" });
  const rows = districts.filter(row => row.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => (typeof a[sort.key] === "string" ? a[sort.key].localeCompare(b[sort.key]) : a[sort.key] - b[sort.key]) *
      (sort.direction === "ascending" ? 1 : -1));
  if (!districts.length) return <p role="status">District snapshot unavailable.</p>;
  return <section className={panel} aria-labelledby="district-coverage">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div><h2 id="district-coverage" className="text-xl font-semibold">District coverage</h2>
        <p className="mt-1 text-sm" role="status">{rows.length} of {districts.length} districts</p></div>
      <label className="text-sm font-medium">Search districts
        <input className="mt-1 block max-w-full rounded-md border border-emerald-950/35 bg-white px-3 py-2" type="search" value={search}
          onChange={event => setSearch(event.target.value)} />
      </label>
    </div>
    {rows.length === 0 ? <p>No matching districts.</p> : <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead><tr className="border-b border-emerald-950/20">{columns.map(([key, label]) =>
          <th className="px-2 py-3" key={key} scope="col" aria-sort={sort.key === key ? sort.direction : undefined}>
            <button type="button" className="text-left font-semibold underline decoration-emerald-950/35 underline-offset-4"
              onClick={() => setSort(current => ({ key, direction: current.key === key && current.direction === "ascending" ? "descending" : "ascending" }))}>{label}
              {sort.key === key && <span aria-hidden="true"> {sort.direction === "ascending" ? "↑" : "↓"}</span>}</button>
          </th>)}</tr></thead>
        <tbody>{rows.map(row => <tr className="border-b border-emerald-950/10 last:border-0" key={row.id}>
          <th className="px-2 py-3 font-medium" scope="row"><Link className="underline underline-offset-2" href={`/districts/${row.id}`}>{row.name}</Link></th>
          {columns.slice(1).map(([key]) => <td key={key} className="px-2 py-3 tabular-nums">{displayCount(row[key])}</td>)}
        </tr>)}</tbody>
      </table>
    </div>}
  </section>;
}
