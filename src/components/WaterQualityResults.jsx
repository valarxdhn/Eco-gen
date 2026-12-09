"use client";

import { useEffect, useState } from "react";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { displayCount, displayDay, panel } from "./ReleaseLayout";

const selectStyle = "mt-1 block w-full rounded-md border border-emerald-950/35 bg-white px-3 py-2";

export function WaterQualityResults({ districts, initialDistrict, initialSource }) {
  const [query, setQuery] = useState({ district: initialDistrict, source: initialSource, page: 1 });
  const [response, setResponse] = useState(null);
  const { district, source, page } = query;
  const { from, to } = ACTIVE_WATER_SCOPE;
  const params = new URLSearchParams({ from, to, page: String(page), limit: "12" });
  if (district) params.set("district", district);
  if (source) params.set("source", source);
  const url = `/api/water-quality/samples?${params}`;

  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal }).then(async result => {
      if (!result.ok) throw new Error("Sample results could not be loaded.");
      setResponse({ url, data: await result.json() });
    }).catch(() => {
      if (!controller.signal.aborted) setResponse({ url, failed: true });
    });
    return () => controller.abort();
  }, [url]);

  const current = response?.url === url ? response : null;
  const updateFilter = (name, value) => setQuery(previous => ({ ...previous, [name]: value, page: 1 }));
  return <>
    <div className={`${panel} mb-5 flex flex-wrap gap-4`}>
      <label className="text-sm font-medium">District
        <select className={selectStyle} value={district} onChange={event => updateFilter("district", event.target.value)}>
          <option value="">All Karnataka districts</option>
          {districts.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">Test method
        <select className={selectStyle} value={source} onChange={event => updateFilter("source", event.target.value)}>
          <option value="">All published methods</option><option value="laboratory">Laboratory</option><option value="ftk">Field test kit</option>
        </select>
      </label>
    </div>
    {!current && <p role="status">Loading published sample results…</p>}
    {current?.failed && <p role="alert">Published sample results are temporarily unavailable.</p>}
    {current?.data && <>
      <p className="mb-3 text-sm" role="status">{current.data.total ? `${displayCount(current.data.total)} matching samples · Page ${page}` : "No published sample results for this selection."}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {current.data.samples.map(sample => {
          const place = sample.locations;
          return <article className={panel} key={sample.id}>
            <h2 className="break-words font-semibold">{[place.village, place.gram_panchayat, place.block, place.district].filter(Boolean).join(" · ")}</h2>
            <p className="mt-1 text-sm">{sample.sample_source === "ftk" ? "Field test kit screening" : "Laboratory result"}{sample.laboratory_name && ` · ${sample.laboratory_name}`}</p>
            <p className="mt-1 text-sm">Tested {displayDay(sample.sample_tested_date)}{sample.sample_collection_date && ` · Collected ${displayDay(sample.sample_collection_date)}`}</p>
            <p className="mt-1 break-all text-sm">Sample {sample.sample_id} · <a className="underline" href={sample.source_url}>WQMIS source</a></p>
            <dl className="mt-3 divide-y divide-emerald-950/10">
              {sample.water_quality_parameters.map(result => <div className="flex justify-between gap-4 py-1.5 text-sm" key={result.id}>
                <dt>{result.parameter_name}</dt><dd className="tabular-nums">{result.measured_value}{result.unit ? ` ${result.unit}` : " · Unit unavailable"}</dd>
              </div>)}
            </dl>
          </article>;
        })}
      </div>
      {current.data.total > current.data.limit && <nav aria-label="Sample pages" className="mt-5 flex gap-3">
        <button type="button" className="rounded border border-emerald-950/30 bg-white px-3 py-2 disabled:opacity-60" disabled={page === 1}
          onClick={() => setQuery(previous => ({ ...previous, page: previous.page - 1 }))}>Previous</button>
        <button type="button" className="rounded border border-emerald-950/30 bg-white px-3 py-2 disabled:opacity-60" disabled={page * current.data.limit >= current.data.total}
          onClick={() => setQuery(previous => ({ ...previous, page: previous.page + 1 }))}>Next</button>
      </nav>}
    </>}
  </>;
}
