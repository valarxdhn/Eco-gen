"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, ArrowDownUp, ArrowRight, ArrowUp, Search } from "lucide-react";
import { displayCount } from "./ReleaseLayout";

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
  return <section className="eco-surface eco-districts" aria-labelledby="district-coverage">
    <div className="eco-district-heading">
      <div><h2 id="district-coverage">District coverage</h2>
        <p role="status">{rows.length} of {districts.length} districts</p></div>
      <label className="eco-district-search"><Search size={16} aria-hidden="true" />
        <span className="sr-only">Search districts</span>
        <input type="search" value={search} placeholder="Search districts"
          onChange={event => setSearch(event.target.value)} />
      </label>
    </div>
    {rows.length === 0 ? <p className="p-5">No matching districts.</p> : <div className="eco-table-scroll" tabIndex={0} role="region" aria-label="Scrollable district table">
      <table className="eco-district-table">
        <thead><tr>{columns.map(([key, label]) =>
          <th key={key} scope="col" aria-sort={sort.key === key ? sort.direction : undefined}>
            <button type="button"
              onClick={() => setSort(current => ({ key, direction: current.key === key && current.direction === "ascending" ? "descending" : "ascending" }))}>{label}
              {sort.key !== key ? <ArrowDownUp size={13} aria-hidden="true" /> :
                sort.direction === "ascending" ? <ArrowUp size={13} aria-hidden="true" /> : <ArrowDown size={13} aria-hidden="true" />}</button>
          </th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.id}>
          <th scope="row"><Link href={`/districts/${row.id}`}>{row.name}<ArrowRight aria-hidden="true" size={14} /></Link></th>
          {columns.slice(1).map(([key]) => <td key={key}>{displayCount(row[key])}</td>)}
        </tr>)}</tbody>
      </table>
    </div>}
  </section>;
}
