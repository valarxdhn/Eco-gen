"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays } from "lucide-react";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { displayCount, displayDay, panel, SourceNote } from "./ReleaseLayout";

export function WaterQualityResults({ districts, initialDistrict, initialSource }) {
  const [query, setQuery] = useState({ district: initialDistrict, source: initialSource, page: 1 });
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);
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
  }, [url, attempt]);

  const current = response?.url === url ? response : null;
  const updateFilter = (name, value) => setQuery(previous => ({ ...previous, [name]: value, page: 1 }));
  return <>
    <div className={`${panel} eco-filter-row mb-5`}>
      <label>District
        <select className="eco-select" value={district} onChange={event => updateFilter("district", event.target.value)}>
          <option value="">All Karnataka districts</option>
          {districts.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <label>Test method
        <select className="eco-select" value={source} onChange={event => updateFilter("source", event.target.value)}>
          <option value="">All published methods</option><option value="laboratory">Laboratory</option><option value="ftk">Field test kit</option>
        </select>
      </label>
    </div>
    {!current && <p className="eco-status" role="status">Loading published sample results…</p>}
    {current?.failed && <section className={panel}>
      <p className="eco-status" role="alert">Published sample results are temporarily unavailable.</p>
      <button type="button" className="eco-page-action" onClick={() => { setResponse(null); setAttempt(value => value + 1); }}>Retry</button>
    </section>}
    {current?.data && <>
      <p className="eco-status mb-2" role="status">{current.data.total ? `${displayCount(current.data.total)} matching ${current.data.total === 1 ? "sample" : "samples"} · Page ${page}` : "No published sample results for this selection."}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {current.data.samples.map(sample => {
          const place = sample.locations;
          return <article className={panel} key={sample.id}>
            <div className="eco-reading-head">
              <p className="eco-reading-method">{sample.sample_source === "ftk" ? "Field test kit screening" : "Laboratory result"}</p>
              <h2 className="eco-card-title break-words">{[place.village, place.gram_panchayat, place.block, place.district].filter(Boolean).join(" · ")}</h2>
              {sample.laboratory_name && <p className="text-sm text-[#50665c]">{sample.laboratory_name}</p>}
              <p className="flex items-start gap-2 text-sm text-[#50665c]">
                <CalendarDays className="mt-0.5 shrink-0" aria-hidden="true" size={15} />
                <span>Tested {displayDay(sample.sample_tested_date)}{sample.sample_collection_date && ` · Collected ${displayDay(sample.sample_collection_date)}`}</span>
              </p>
            </div>
            <dl className="mt-1 text-sm">
              {sample.water_quality_parameters.map(result => <div className="eco-value-row" key={result.id}>
                <dt>{result.parameter_name}</dt><dd>{result.measured_value}{result.unit ? ` ${result.unit}` : " · Unit unavailable"}</dd>
              </div>)}
            </dl>
            <p className="mt-3 break-all text-xs text-[#50665c]">Sample {sample.sample_id}</p>
            <SourceNote link={sample.source_url} label="WQMIS source" />
          </article>;
        })}
      </div>
      {current.data.total > current.data.limit && <nav aria-label="Sample pages" className="mt-5 flex gap-3">
        <button type="button" className="eco-page-action disabled:opacity-60" disabled={page === 1}
          onClick={() => setQuery(previous => ({ ...previous, page: previous.page - 1 }))}><ArrowLeft aria-hidden="true" size={15} /> Previous</button>
        <button type="button" className="eco-page-action disabled:opacity-60" disabled={page * current.data.limit >= current.data.total}
          onClick={() => setQuery(previous => ({ ...previous, page: previous.page + 1 }))}>Next <ArrowRight aria-hidden="true" size={15} /></button>
      </nav>}
    </>}
  </>;
}
