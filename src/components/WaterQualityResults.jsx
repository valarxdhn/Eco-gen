"use client";
import {sampleEvidence} from "@/lib/sampleEvidence";
import {useLanguage} from "@/context/LanguageContext";
import {remember,unavailable} from "@/lib/citizenAvailability";

import additionalPlaces from "@/data/householdPlaces.json";
import { AreaAlerts } from "./AreaAlerts";

import { CitizenLabs } from "./CitizenLabs";
import { findPlaces, placeDirectory } from "@/lib/citizenPlaces";
import { NearbyChemistry } from "./NearbyChemistry";
import labs from "../../data/official/wqmis-karnataka-lab-facilities.json";
import Link from "next/link";
import { DistrictCoverage } from "./DistrictCoverage";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays } from "lucide-react";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { displayCount, displayDay, panel, SourceNote } from "./ReleaseLayout";

function groupByPlace(samples) {
  const groups = new Map();
  for (const sample of samples) {
    const place = sample.locations || {};
    const fields = [place.state, place.district, place.block, place.gram_panchayat, place.village, place.station_name];
    const key = fields.some(Boolean) ? JSON.stringify(fields) : sample.id;
    if (!groups.has(key)) groups.set(key, { key, place, samples: [] });
    groups.get(key).samples.push(sample);
  }
  return [...groups.values()];
}

export function WaterQualityResults({ demo, uploads, districts, captured, initialDistrict, initialBlock="", initialVillage="", initialSource }) {
  const [query, setQuery] = useState({ district: initialDistrict, block:initialBlock, village:initialVillage, source: initialSource, page: 1 });
  const {lang}=useLanguage();
  const kn=lang==="kn";
  const [cache]=useState(()=>new Map());
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const { district, block = "", village = "", source, page } = query;
  const [directory, setDirectory] = useState(null);
  const [published,setPublished] = useState([]);
  const [term, setTerm] = useState("");
  const [retryDirectory, setRetryDirectory] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/data/karnataka-places.json", { signal: controller.signal })
      .then(res => res.json()).then(data => setDirectory(data.districts || false))
      .catch(() => { if (!controller.signal.aborted) setDirectory(false); });
    return () => controller.abort();
  }, [retryDirectory]);
  useEffect(() => {
    if (!demo) return;
    const controller = new AbortController();
    fetch("/api/water-quality/samples?report=local-places",{signal:controller.signal})
      .then(r=>r.json()).then(data=>{ if (Array.isArray(data.places)) setPublished(data.places); })
      .catch(()=>{}); // Directory search still works offline.
    return ()=>controller.abort();
  },[demo]);
  const places = useMemo(() => {
    const list = placeDirectory(directory, districts.map(row => row.name), "", [], additionalPlaces);
    const index = new Map(list.map(p=>[p.id,p]));
    for (const entry of published) {
      if (index.has(entry.id)) continue;
      const label = entry.block+" · "+entry.district;
      const id = label.toLowerCase();
      if (!index.has(id)) index.set(id,{...entry,id,label,village:""});
      index.set(entry.id,{...entry,block:index.get(id).block});
    }
    return [...index.values()];
  }, [directory, districts, published]);
  const matches = findPlaces(places, term, district);
  const blocks = places.filter(p => p.district === district && p.block && !p.village);
  const villages = block ? places.filter(p => p.district === district && p.block === block && p.village) : [];
  const sourceOnly = villages.some(p=>p.village===village && p.published);
  const location = [village, block, district].filter(Boolean).join(" · ");
  function choose(place) {
    setTerm("");
    setQuery({ district: place.district, block: place.block || "", village: place.village || "", source, page: 1 });
  }
  const { from, to } = ACTIVE_WATER_SCOPE;
  const params = new URLSearchParams({ from, to, page: String(page), limit: "12" });
  if (district) params.set("district", district);
  if (block) params.set("block", block);
  if (village) params.set("village", village);
  if (source) params.set("source", source);
  const url = `/api/water-quality/samples?${params}`;

  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: AbortSignal.any([controller.signal,AbortSignal.timeout(12000)]) }).then(async result => {
      if (!result.ok) throw new Error("Sample results could not be loaded.");
      const incoming=await result.json();
      if(controller.signal.aborted) return;
      if(!Array.isArray(incoming.samples)) throw Error();
      setResponse(remember(cache,url,incoming));
    }).catch(() => {
      if (!controller.signal.aborted) setResponse(unavailable(cache,url));
    });
    return () => controller.abort();
  }, [url,attempt,cache]);

  const summary = districts.find(row => row.name === district);
  const current = response?.url === url ? response : null;
  const updateFilter = (name, value) => setQuery(previous => ({ ...previous, [name]: value, page: 1 }));
  return <>
    <section className={panel}>
      <label className="eco-field">Search districts, taluks and villages
        <input type="search" className="eco-select w-full" value={term} placeholder={district || "Search Karnataka"}
          onChange={e => setTerm(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && matches.length === 1) choose(matches[0]); }} />
      </label>
      {directory === false && <button className="eco-page-action" onClick={() => setRetryDirectory(n => n + 1)}>Retry place directory</button>}
      {directory === null && <p role="status">Loading place names…</p>}
      {term.trim() && <div className="flex flex-wrap gap-2 mt-2">
        {matches.map(place => <button key={place.id} className="eco-page-action" onClick={() => choose(place)}>{place.label}</button>)}
        {!matches.length && directory && <p role="status">No match. Try another spelling or reset the district.</p>}
      </div>}
      <div className="eco-filter-row mt-4">
      <label>District
        <select className="eco-select" value={district} onChange={event => choose({ district: event.target.value })}>
          <option value="">All Karnataka districts</option>
          {districts.map(row => <option key={row.id}>{row.name}</option>)}
        </select>
      </label>
      <label>Taluk / block
        <select className="eco-select" value={block} disabled={!blocks.length} onChange={e => choose({ district, block: e.target.value })}>
          <option value="">All taluks</option>
          {blocks.map(p => <option key={p.id}>{p.block}</option>)}
        </select>
      </label>
      <label>Village / locality
        <select className="eco-select" value={village} disabled={!villages.length} onChange={e => choose({ district, block, village: e.target.value })}>
          <option value="">All villages</option>
          {villages.map(p => <option key={p.id}>{p.village}</option>)}
        </select>
      </label>
      <label>Test method
        <select className="eco-select" value={source} onChange={event => updateFilter("source", event.target.value)}>
          <option value="">All published methods</option><option value="laboratory">Laboratory</option><option value="ftk">Field test kit</option>
        </select>
      </label>
    </div>
    <div className="mt-4 flex flex-wrap gap-4 items-center">
      <strong>{location || "Karnataka"}</strong>
      <button className="eco-page-action" onClick={() => choose({ district: "" })}>{kn ? "ಸ್ಥಳ ತೆರವುಗೊಳಿಸಿ" : "Reset location"}</button>
    </div>
    </section>
    <AreaAlerts onArea={choose} district={district} block={block} village={village} />
    <section className={`${panel} my-4`}>
      <div className="flex flex-wrap gap-4">
        <Link className="eco-page-action" href="/reports">{kn ? "ನೀರಿನ ಸಮಸ್ಯೆ ತಿಳಿಸಿ" : "Report a water problem"}</Link>
        <Link className="eco-page-action" href={district ? "/ai?" + new URLSearchParams({district,block,village}) : "/ai"}>{kn ? "EcoGene AI ಗೆ ಕೇಳಿ" : "Ask EcoGene AI"}</Link>
        <Link className="eco-page-action" href={district ? "/laboratories?district=" + encodeURIComponent(district) : "/laboratories"}>{kn ? "ಕಡಿಮೆ ವೆಚ್ಚದ ಪರೀಕ್ಷೆ ಹುಡುಕಿ" : "Find affordable testing"}</Link>
      </div>
      {summary && labs[summary.id] && <details className="mt-4">
        <summary className="cursor-pointer font-semibold">Find a testing lab in {district} district ({labs[summary.id].facilities.length})</summary>
        <p>Confirm sample acceptance and opening hours before visiting.</p>
        {labs[summary.id].facilities.map((lab, index) => <div className="mt-3" key={index}>
          <strong>{lab.name}</strong><p>{lab.address} · {lab.type}</p>
        </div>)}
        <SourceNote link={labs[summary.id].reference} label="JJM WQMIS facility directory" />
      </details>}
      <NearbyChemistry key={location} />
    </section>
    {uploads && sourceOnly && <p className="eco-status">WQMIS place name. Community uploads require a matching directory entry.</p>}
    {uploads && !sourceOnly && <CitizenLabs key={location} demo={demo} district={district} block={block} village={village} />}
    {summary ? <section className={panel}>
      <h2 className="eco-card-title">{summary.name} testing coverage</h2>
      <p>WQMIS district totals across test methods · Snapshot {displayDay(captured)}</p>
      <dl>{[["Source tests achieved",summary.sourceTests],["Storage structures tested",summary.storage],["Villages tested",summary.villages]].map(([label,value]) =>
        <div className="eco-value-row" key={label}><dt>{label}</dt><dd>{displayCount(value)}</dd></div>)}</dl>
      <div className="flex flex-wrap gap-4 mt-3"><Link className="eco-page-action" href={`/districts/${summary.id}`}>Full district report</Link>
      <Link className="eco-page-action" href={`/groundwater?district=${encodeURIComponent(district)}&dataset=quality`}>Historical groundwater chemistry</Link></div>
    </section> : <details className={panel}><summary className="cursor-pointer">View testing coverage for all {districts.length} Karnataka districts</summary>
      <p>WQMIS district totals across test methods · Snapshot {displayDay(captured)}</p><DistrictCoverage districts={districts}/></details>}
    <h2 className="eco-card-title mt-5">WQMIS samples · {location || "Karnataka"}</h2>
    {!current && <p className="eco-status" role="status">Loading published sample results…</p>}
    {current?.failed && <section className={panel}>
      <p className="eco-status" role="alert">{kn?"ಪರೀಕ್ಷೆಯ ಫಲಿತಾಂಶಗಳನ್ನು ಈಗ ಪಡೆಯಲಾಗುತ್ತಿಲ್ಲ.":"Published sample results are temporarily unavailable."}
        {current.data && (kn?" ಹಿಂದಿನ ಫಲಿತಾಂಶಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ. ಪರೀಕ್ಷೆಯ ದಿನಾಂಕ ಗಮನಿಸಿ.":" Showing the last available results. Check the test dates.")}</p>
      <button type="button" className="eco-page-action" onClick={() => { setAttempt(value => value + 1); }}>{kn?"ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ":"Retry"}</button>
    </section>}
    {current?.data && <>
      {current.data.captured && <p>Local copy of published EcoGene results taken {displayDay(current.data.captured.slice(0,10))}</p>}
      {current.data.householdCapture && <p>Includes partial WQMIS household tap results collected from the portal on {displayDay(current.data.householdCapture)}. Check each test date. A sample describes only the tested tap.</p>}
      <p className="eco-status mb-2" role="status">{current.data.total ? `${displayCount(current.data.total)} matching ${current.data.total === 1 ? "sample" : "samples"} · Page ${page}` : "No matching samples in the available government records for this area and method in FY 2026–27. Try nearby stations, district history or a laboratory above. Missing data cannot establish water safety."}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {groupByPlace(current.data.samples).map(({ key, place, samples }) => (
          <article className={panel} key={key}>
            <h3 className="eco-card-title break-words">{[place.village, place.gram_panchayat].filter(Boolean).join(" · ") || place.station_name || "Sample location"}</h3>
            <p className="text-sm">{place.block && place.block === place.district
              ? `Block and district: ${place.district}`
              : [place.block && `Block: ${place.block}`, place.district && `District: ${place.district}`].filter(Boolean).join(" · ")}</p>
            {samples.map(sample => (
            <details key={sample.id} open={samples.length === 1} className="mt-3 border-t pt-2">
              <summary className="cursor-pointer break-words"><strong>Sample ID: {sample.sample_id || "Unavailable"}</strong> · {sample.sample_source === "ftk" ? "Field test kit screening" : "Laboratory result"}</summary>
              <p><strong>{sampleEvidence(sample, lang)}</strong></p>
              <div className="eco-reading-head">
              {sample.laboratory_name && <p className="text-sm text-[#50665c]">{sample.laboratory_name}</p>}
              <p className="flex items-start gap-2 text-sm text-[#50665c]">
                <CalendarDays className="mt-0.5 shrink-0" aria-hidden="true" size={15} />
                <span>Tested {displayDay(sample.sample_tested_date)}{sample.sample_collection_date && ` · Collected ${displayDay(sample.sample_collection_date)}`}</span>
              </p>
            </div>
            <dl className="mt-1 text-sm">
              {sample.water_quality_parameters.map(result => <div className="eco-value-row" key={result.id}>
                <dt>{result.parameter_name}</dt><dd>{result.measured_value}{result.unit ? ` ${result.unit}` : " · Unit unavailable"}
                  {result.acceptable_limit != null && <small className="block">{kn ? "ಸ್ವೀಕಾರಾರ್ಹ ಮಿತಿ" : "Acceptable limit"} {result.acceptable_limit} {result.unit}</small>}
                  {result.permissible_limit != null && <small className="block">{kn ? "ಅನುಮತಿಸಲಾದ ಮಿತಿ" : "Permissible limit"} {result.permissible_limit} {result.unit}</small>}
                </dd>
              </div>)}
            </dl>

            <SourceNote link={sample.source_url} label="WQMIS source" />
            </details>
            ))}
          </article>
        ))}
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
