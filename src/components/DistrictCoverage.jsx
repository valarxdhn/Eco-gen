"use client";

import {Label} from "@/context/LanguageContext";
import {useLanguage} from "@/context/LanguageContext";
import Link from "next/link";
import { useState } from "react";
import { ArrowDown, ArrowDownUp, ArrowRight, ArrowUp, Search } from "lucide-react";
import { displayCount } from "./ReleaseLayout";

const columns = [
  ["name", "District"], ["sourceTests", "WQ1 source tests achieved"],
  ["storage", "WQ2 structures tested"], ["villages", "WQ5 villages tested"],
];

export function DistrictCoverage({ districts }) {
  const kn=useLanguage().lang==="kn";
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ key: "name", direction: "ascending" });
  const rows = districts.filter(row => row.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => (typeof a[sort.key] === "string" ? a[sort.key].localeCompare(b[sort.key]) : a[sort.key] - b[sort.key]) *
      (sort.direction === "ascending" ? 1 : -1));
  if (!districts.length) return <p role="status"><Label>District snapshot unavailable.</Label></p>;
  return <section className="eco-surface eco-districts" aria-labelledby="district-coverage">
    <div className="eco-district-heading">
      <div><h2 id="district-coverage">{kn?"ಜಿಲ್ಲಾವಾರು ಪರೀಕ್ಷೆಗಳು":"District coverage"}</h2>
        <p>{kn?"WQMIS ನೀರಿನ ಗುಣಮಟ್ಟದ ಸರ್ಕಾರಿ ಮಾಹಿತಿ ವ್ಯವಸ್ಥೆ. WQ1 ನೀರಿನ ಮೂಲಗಳು, WQ2 ಸಂಗ್ರಹಣಾ ಘಟಕಗಳು, WQ5 ಗ್ರಾಮಗಳು.":"WQMIS is the government Water Quality Management Information System. WQ1 covers water sources, WQ2 storage structures and WQ5 villages."}</p>
        <p role="status">{rows.length} / {districts.length} <Label>districts</Label></p></div>
      <label className="eco-district-search"><Search size={16} aria-hidden="true" />
        <span className="sr-only"><Label>Search districts</Label></span>
        <input type="search" value={search} placeholder={kn?"ಜಿಲ್ಲೆ ಹುಡುಕಿ":"Search districts"}
          onChange={event => setSearch(event.target.value)} />
      </label>
    </div>
    {rows.length === 0 ? <p className="p-5"><Label>No matching districts.</Label></p> : <div className="eco-table-scroll" tabIndex={0} role="region" aria-label={kn?"ಜಿಲ್ಲೆಗಳ ಕೋಷ್ಟಕ":"Scrollable district table"}>
      <table className="eco-district-table">
        <thead><tr>{columns.map(([key, label]) =>
          <th key={key} scope="col" aria-sort={sort.key === key ? sort.direction : undefined}>
            <button type="button"
              onClick={() => setSort(current => ({ key, direction: current.key === key && current.direction === "ascending" ? "descending" : "ascending" }))}><Label>{label}</Label>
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
