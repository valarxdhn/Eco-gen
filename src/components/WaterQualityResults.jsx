"use client";
import {PlaceSearch,PlaceMemory} from "./PlaceSearch";
import {matchesFilters} from "@/lib/sampleExport";
import {SampleDownload,ObservationInfo} from "./ObservationInfo";
import {Label,LocalDay} from "@/context/LanguageContext";
import {readPlace,rememberPlace,verifiedPlace} from "@/lib/selectedPlace";
import { DateWarning, PanelNote } from "./SampleQuality";
import {sampleEvidence} from "@/lib/sampleEvidence";
import {useLanguage} from "@/context/LanguageContext";
import {remember,unavailable} from "@/lib/citizenAvailability";

import additionalPlaces from "@/data/householdPlaces.json";
import { AreaAlerts } from "./AreaAlerts";

import { CitizenLabs } from "./CitizenLabs";
import { loadPlaceDirectory, placeDirectory } from "@/lib/citizenPlaces";
import { NearbyChemistry } from "./NearbyChemistry";
import labs from "../../data/official/wqmis-karnataka-lab-facilities.json";
import Link from "next/link";
import { DistrictCoverage } from "./DistrictCoverage";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays } from "lucide-react";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { displayCount, panel, SourceNote } from "./ReleaseLayout";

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

export function WaterQualityResults({ demo, uploads, districts, captured, initialDistrict, initialBlock="", initialVillage="", initialSource, initialPage=1, initialSample="" }) {
  const [query, setQuery] = useState({ district: initialDistrict, block:initialBlock, village:initialVillage, source: initialSource, page: initialPage, sample: initialSample });
  const {lang}=useLanguage();
  const kn=lang==="kn";
  const [cache]=useState(()=>new Map());
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const { district, block = "", village = "", source, page } = query;
  const [directory, setDirectory] = useState(null);
  const [published,setPublished] = useState([]);
  const searchInput=useRef(null);
  const [searching,setSearching]=useState(false);
  const [retryDirectory, setRetryDirectory] = useState(0);
  useEffect(() => {
    let active=true;
    loadPlaceDirectory(districts.map(row=>row.name),additionalPlaces)
      .then(data=>{if(active) setDirectory(data);})
      .catch(()=>{if(active) setDirectory(false);});
    return ()=>{active=false;};
  }, [retryDirectory,districts]);
  useEffect(() => {
    if (!demo) return;
    const controller = new AbortController();
    fetch("/api/water-quality/samples?report=local-places",{signal:controller.signal})
      .then(r=>r.json()).then(data=>{ if (Array.isArray(data.places)) setPublished(data.places); })
      .catch(()=>{}); // Directory search still works offline.
    return ()=>controller.abort();
  },[demo]);
  const places = useMemo(() => {
    const list = directory?.list || placeDirectory(null, districts.map(row => row.name), "", [], additionalPlaces);
    if (!published.length) return list;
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
  const [invalidSaved,setInvalidSaved]=useState(false);
  const [resolving,setResolving]=useState(!initialDistrict && !initialSample && initialPage===1);
  const restoring=useRef(resolving);
  useEffect(()=>{
    if (!restoring.current || (readPlace()?.block && directory===null)) return;
    const id=setTimeout(()=>{
      if(!restoring.current) return;
      restoring.current=false;
      setResolving(false);
      const prior=readPlace();
      const saved=verifiedPlace(prior,places);
      setInvalidSaved(Boolean(prior && !saved));
      if(saved) setQuery(old=>({...old,district:saved.district,block:saved.block,village:saved.village,page:1}));
    },0);
    return ()=>clearTimeout(id);
  },[directory,places]);
  const blocks = useMemo(()=>places.filter(p => p.district === district && p.block && !p.village),[places,district]);
  const villages = useMemo(()=>block ? places.filter(p => p.district === district && p.block.toLowerCase() === block.toLowerCase() && p.village) : [],[places,block,district]);
  const sourceOnly = villages.some(p=>p.village===village && p.published);
  const location = [village, block, district].filter(Boolean).join(" · ");
  function choose(place) {
    restoring.current=false;
    setResolving(false);
    setInvalidSaved(false);
    rememberPlace(place);
    searchInput.current?.clear();
    setSearching(false);
    setQuery({ district: place.district, block: place.block || "", village: place.village || "", source, page: 1 });
  }
  const { from, to } = ACTIVE_WATER_SCOPE;
  const params = new URLSearchParams({ from, to, page: String(page), limit: "12" });
  if (district) params.set("district", district);
  if (block) params.set("block", block);
  if (village) params.set("village", village);
  if (source) params.set("source", source);
  if(query.sample){
    params.set("sample",query.sample);
    params.delete("from");params.delete("to");
  }
  const share = new URLSearchParams(params);
  for(const key of ["limit","from","to"]) share.delete(key);
  const address="/water-quality?"+share;
  useEffect(()=>{
    if(!resolving && !invalidSaved && window.location.pathname==="/water-quality")
      window.history.replaceState(null,"",address);
  },[address,resolving,invalidSaved]);
  const url = `/api/water-quality/samples?${params}`;

  useEffect(() => {
    if(resolving || invalidSaved) return;
    const controller = new AbortController();
    fetch(url, { signal: AbortSignal.any([controller.signal,AbortSignal.timeout(12000)]) }).then(async result => {
      if (!result.ok) throw new Error("Sample results could not be loaded.");
      const incoming=await result.json();
      if(controller.signal.aborted) return;
      const filters=new URL(url,window.location.origin).searchParams;
      if(!Array.isArray(incoming.samples) || incoming.samples.some(row=>!matchesFilters(row,filters)) ||
        (filters.has("sample") && incoming.total>1)) throw Error("Unexpected sample scope");
      setResponse(remember(cache,url,incoming));
    }).catch(() => {
      if (!controller.signal.aborted) setResponse(unavailable(cache,url));
    });
    return () => controller.abort();
  }, [url,attempt,cache,resolving,invalidSaved]);

  const summary = districts.find(row => row.name === district);
  const refreshing = response?.url !== url;
  const current = refreshing ? (resolving || invalidSaved ? null : cache.get(url)) : response;
  const updateFilter = (name, value) => {restoring.current=false;setResolving(false);setQuery(previous => ({ ...previous, [name]: value, sample:"", page: 1 }));};
  return <>
    <section className={panel}>
      <PlaceSearch ref={searchInput} kn={kn} places={places} district={district} onChange={setSearching} onChoose={choose}
        placeholder={district || (kn?"ಕರ್ನಾಟಕದಲ್ಲಿ ಹುಡುಕಿ":"Search Karnataka")}
        empty={directory && (kn?"ಹೊಂದುವ ಸ್ಥಳವಿಲ್ಲ. ಜಿಲ್ಲೆಯನ್ನು ತೆರವುಗೊಳಿಸಿ.":"No match. Try another spelling or reset the district.")}/>
      {directory === false && <button className="eco-page-action" onClick={() => setRetryDirectory(n => n + 1)}><Label>Retry place directory</Label></button>}
      {directory === null && <p role="status"><Label>Loading place names…</Label></p>}
      <details className="home-area-fields">
        <summary>{kn?"ಜಿಲ್ಲೆ, ತಾಲ್ಲೂಕು, ಗ್ರಾಮ ಅಥವಾ ಪರೀಕ್ಷಾ ವಿಧಾನ ಆಯ್ಕೆಮಾಡಿ":"Filter by district, taluk, village or method"}{source && <> · <Label>{source==="ftk"?"Field test kit":"Laboratory"}</Label></>}</summary>
      <div className="eco-filter-row mt-4">
      <label><Label>District</Label>
        <select className="eco-select" value={district} onChange={event => choose({ district: event.target.value })}>
          <option value=""><Label>All Karnataka districts</Label></option>
          {districts.map(row => <option key={row.id}>{row.name}</option>)}
        </select>
      </label>
      <label><Label>Taluk / block</Label>
        <select className="eco-select" value={blocks.find(p=>p.block.toLowerCase()===block.toLowerCase())?.block || block} disabled={!blocks.length} onChange={e => choose({ district, block: e.target.value })}>
          <option value=""><Label>All taluks</Label></option>
          {block && !blocks.some(p=>p.block.toLowerCase()===block.toLowerCase()) && <option>{block}</option>}
          {blocks.map(p => <option key={p.id}>{p.block}</option>)}
        </select>
      </label>
      <label><Label>Village / locality</Label>
        <select className="eco-select" value={villages.find(p=>p.village.toLowerCase()===village.toLowerCase())?.village || village} disabled={!villages.length} onChange={e => choose({ district, block, village: e.target.value })}>
          <option value=""><Label>All villages</Label></option>
          {village && !villages.some(p=>p.village.toLowerCase()===village.toLowerCase()) && <option>{village}</option>}
          {villages.map(p => <option key={p.id}>{p.village}</option>)}
        </select>
      </label>
      <label><Label>Test method</Label>
        <select className="eco-select" value={source} onChange={event => updateFilter("source", event.target.value)}>
          <option value=""><Label>All published methods</Label></option><option value="laboratory"><Label>Laboratory</Label></option><option value="ftk"><Label>Field test kit</Label></option>
        </select>
      </label>
    </div>
      </details>
    <div className="mt-4 flex flex-wrap gap-4 items-center">
      <strong>{location || (kn?"ಕರ್ನಾಟಕ":"Karnataka")}</strong>
      {(district || searching) && <button className="eco-page-action" onClick={() => choose({ district: "" })}>{kn ? "ಸ್ಥಳ ತೆರವುಗೊಳಿಸಿ" : "Reset location"}</button>}
    </div>
    {block && !verifiedPlace(query,places) && !current?.data?.total ?
      <p role="alert">{!directory && !current ? (kn?"ಸ್ಥಳ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…":"Checking location…") : kn?"ಈ ಸ್ಥಳಗಳ ಸಂಬಂಧವನ್ನು ದೃಢಪಡಿಸಲಾಗಿಲ್ಲ. ಪಟ್ಟಿಯಿಂದ ಆಯ್ಕೆಮಾಡಿ.":"This location combination is unverified. Choose a place from the directory."}</p> :
    <PlaceMemory key={location} place={{district,block,village}} kn={kn} onForget={()=>choose({district:""})}/>}
    {query.sample && <p role="status">{kn?"ಹಂಚಿಕೊಂಡ ಮಾದರಿ":"Shared sample"} · {query.sample} <button className="eco-page-action" onClick={()=>choose({district,block,village})}>{kn?"ಎಲ್ಲಾ ಮಾದರಿಗಳು":"Show all matching samples"}</button></p>}
    </section>
    <AreaAlerts onArea={choose} district={district} block={block} village={village} />
    <details className="eco-surface home-area-fields px-4">
      <summary>{kn?"ಪ್ರಯೋಗಾಲಯಗಳು, ಹತ್ತಿರದ ಅಂತರ್ಜಲ ಪರೀಕ್ಷೆಗಳು ಮತ್ತು ನೆರವು":"Testing labs, nearby groundwater and help"}</summary>
      <div className="flex flex-wrap gap-4">
        <Link className="eco-page-action" href="/reports">{kn ? "ನೀರಿನ ಸಮಸ್ಯೆ ತಿಳಿಸಿ" : "Report a water problem"}</Link>
        <Link className="eco-page-action" href={district ? "/ai?" + new URLSearchParams({district,block,village}) : "/ai"}>{kn ? "EcoGene AI ಗೆ ಕೇಳಿ" : "Ask EcoGene AI"}</Link>
        <Link className="eco-page-action" href={district ? "/laboratories?district=" + encodeURIComponent(district) : "/laboratories"}>{kn ? "ಕಡಿಮೆ ವೆಚ್ಚದ ಪರೀಕ್ಷೆ ಹುಡುಕಿ" : "Find affordable testing"}</Link>
      </div>
      {summary && labs[summary.id] && <details className="mt-4">
        <summary className="cursor-pointer font-semibold">{kn?district+" ಜಿಲ್ಲೆಯ ಪ್ರಯೋಗಾಲಯಗಳು":`Find a testing lab in ${district} district`} ({labs[summary.id].facilities.length})</summary>
        <p>{kn?"ಹೋಗುವ ಮೊದಲು ಮಾದರಿ ಸ್ವೀಕಾರ ಮತ್ತು ಸಮಯ ಖಚಿತಪಡಿಸಿ.":"Confirm sample acceptance and opening hours before visiting."}</p>
        {labs[summary.id].facilities.map((lab, index) => <div className="mt-3" key={index}>
          <strong>{lab.name}</strong><p>{lab.address} · {lab.type}</p>
        </div>)}
        <SourceNote link={labs[summary.id].reference} label="JJM WQMIS facility directory" />
      </details>}
      <NearbyChemistry key={location} />
    </details>
    {uploads && sourceOnly && <p className="eco-status">WQMIS place name. Community uploads require a matching directory entry.</p>}
    {uploads && !sourceOnly && <CitizenLabs key={location} demo={demo} district={district} block={block} village={village} />}
    {summary ? <section className={panel}>
      <details className="home-area-fields">
      <summary>{summary.name} · {kn?"ಪರೀಕ್ಷೆಯ ವ್ಯಾಪ್ತಿ":"Testing coverage"}</summary>
      <p>{kn?"ಜಿಲ್ಲೆಯ ಎಲ್ಲ ಪರೀಕ್ಷೆಗಳ WQMIS ಮಾಹಿತಿ":"WQMIS district totals across test methods"} · <LocalDay value={captured}/></p>
      <dl>{[["Source tests achieved",summary.sourceTests],["Storage structures tested",summary.storage],["Villages tested",summary.villages]].map(([label,value]) =>
        <div className="eco-value-row sample-reading" key={label}><dt><Label>{label}</Label></dt><dd>{displayCount(value)}</dd></div>)}</dl>
      <div className="flex flex-wrap gap-4 mt-3"><Link className="eco-page-action" href={`/districts/${summary.id}`}><Label>Full district report</Label></Link>
      <Link className="eco-page-action" href={`/groundwater?district=${encodeURIComponent(district)}&dataset=quality`}><Label>Historical groundwater chemistry</Label></Link></div>
      </details>
    </section> : <details className={panel}><summary className="cursor-pointer">{kn? `ಕರ್ನಾಟಕದ ${districts.length} ಜಿಲ್ಲೆಗಳ ಪರೀಕ್ಷಾ ವಿವರ ನೋಡಿ` : `View testing coverage for all ${districts.length} Karnataka districts`}</summary>
      <p>{kn?"ಜಿಲ್ಲೆಯ ಎಲ್ಲ ಪರೀಕ್ಷೆಗಳ WQMIS ಮಾಹಿತಿ":"WQMIS district totals across test methods"} · <LocalDay value={captured}/></p><DistrictCoverage districts={districts}/></details>}
    <h2 className="eco-card-title mt-5">{kn?"WQMIS ಮಾದರಿಗಳು":"WQMIS samples"} · {location || (kn?"ಕರ್ನಾಟಕ":"Karnataka")}</h2>
    {invalidSaved && <p role="alert">{kn?"ಉಳಿಸಿದ ಸ್ಥಳವನ್ನು ದೃಢಪಡಿಸಲಾಗಲಿಲ್ಲ. ಸ್ಥಳವನ್ನು ಮತ್ತೆ ಆಯ್ಕೆಮಾಡಿ.":"Saved place could not be verified. Select a location again or reset."}</p>}
    {refreshing && current?.data && <p role="status" className="eco-status">{kn?"ಹಿಂದಿನ ಫಲಿತಾಂಶಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ. ಹೊಸ ಮಾಹಿತಿ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…":"Showing previously loaded results while checking for updates…"}</p>}
    {!invalidSaved && !current && <p className="eco-status" role="status"><Label>Loading published sample results…</Label></p>}
    {current?.failed && <section className={panel}>
      <p className="eco-status" role="alert">{kn?"ಪರೀಕ್ಷೆಯ ಫಲಿತಾಂಶಗಳನ್ನು ಈಗ ಪಡೆಯಲಾಗುತ್ತಿಲ್ಲ.":"Published sample results are temporarily unavailable."}
        {current.data && (kn?" ಹಿಂದಿನ ಫಲಿತಾಂಶಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ. ಪರೀಕ್ಷೆಯ ದಿನಾಂಕ ಗಮನಿಸಿ.":" Showing the last available results. Check the test dates.")}</p>
      <button type="button" className="eco-page-action" onClick={() => { setAttempt(value => value + 1); }}>{kn?"ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ":"Retry"}</button>
    </section>}
    {current?.data && <>
      {current.data.captured && <p>{kn?"EcoGene ಫಲಿತಾಂಶಗಳ ಪ್ರತಿ ಪಡೆದ ದಿನ":"Local copy of published EcoGene results taken"} <LocalDay value={current.data.captured}/></p>}
      {current.data.householdCapture && <p>{kn?"ಮನೆಯ ನಳ್ಳಿಗಳ ಭಾಗಶಃ WQMIS ಫಲಿತಾಂಶಗಳನ್ನು ಪಡೆದ ದಿನ":"Includes partial WQMIS household tap results collected from the portal on"} <LocalDay value={current.data.householdCapture}/>. {kn?"ಪರೀಕ್ಷೆಯ ದಿನಾಂಕ ಪರಿಶೀಲಿಸಿ. ಫಲಿತಾಂಶ ಪರೀಕ್ಷಿಸಿದ ನಳ್ಳಿಗೆ ಮಾತ್ರ ಅನ್ವಯಿಸುತ್ತದೆ.":"Check each test date. A sample describes only the tested tap."}</p>}
      <p className="eco-status mb-2" role="status">{query.sample && !current.data.total ? (kn?"ಈ ಮಾದರಿ ಲಭ್ಯವಿಲ್ಲ.":"This exact sample is unavailable. Check the source link or reset filters.") : current.data.total ? kn ? `ಮಾದರಿಗಳು ${current.data.total} · ಪುಟ ${page}` : `${displayCount(current.data.total)} matching ${current.data.total === 1 ? "sample" : "samples"} · Page ${page}` : kn?"ಆಯ್ದ ಸ್ಥಳ ಮತ್ತು ವಿಧಾನಕ್ಕೆ ಹೊಂದುವ ಮಾದರಿಗಳಿಲ್ಲ. ನೀರು ಸುರಕ್ಷಿತವೆಂದು ಇದರಿಂದ ತೀರ್ಮಾನಿಸಲಾಗುವುದಿಲ್ಲ.": "No matching samples in the available government records for this area and method in FY 2026–27. Try nearby stations, district history or a laboratory above. Missing data cannot establish water safety."}</p>
      {!current.failed && current.data.samples.length>0 && <details className="home-area-fields">
        <summary>{kn?"ಮಾದರಿಗಳ ವಿವರಗಳನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ":"Download samples"} (CSV)</summary>
        <SampleDownload key={url} url={url} data={current.data} kn={kn}/>
      </details>}
      <div className="grid gap-4 md:grid-cols-2">
        {groupByPlace(current.data.samples).map(({ key, place, samples }) => (
          <article className={panel} key={key}>
            <h3 className="eco-card-title break-words">{[place.village, place.gram_panchayat].filter(Boolean).join(" · ") || place.station_name || "Sample location"}</h3>
            <p className="text-sm">{place.block && place.block === place.district
              ? `${kn?"ತಾಲ್ಲೂಕು ಮತ್ತು ಜಿಲ್ಲೆ":"Block and district"}: ${place.district}`
              : [place.block && `${kn?"ತಾಲ್ಲೂಕು":"Block"}: ${place.block}`, place.district && `${kn?"ಜಿಲ್ಲೆ":"District"}: ${place.district}`].filter(Boolean).join(" · ")}</p>
            {samples.map(sample => (
            <details key={sample.id} open={Boolean(query.sample)} className="home-area-fields border-t">
              <summary className="break-words">
                {sample.sample_collection_date ? <>{kn?"ಸಂಗ್ರಹ":"Collected"} <LocalDay value={sample.sample_collection_date}/></> : (kn?"ಸಂಗ್ರಹ ದಿನಾಂಕ ಲಭ್ಯವಿಲ್ಲ":"Collection date unavailable")} · {sample.sample_source === "ftk" ? (kn?"ಕ್ಷೇತ್ರ ಪರೀಕ್ಷೆ":"Field test kit screening") : (kn?"ಪ್ರಯೋಗಾಲಯದ ಫಲಿತಾಂಶ":"Laboratory result")}
                <span className="block text-sm font-normal">{kn?"ಮಾದರಿ ಸಂಖ್ಯೆ":"Sample ID"} · {sample.sample_id || "—"}</span>
                <DateWarning row={sample} kn={kn} />
              </summary>
              <ObservationInfo row={sample} kn={kn} capture={current.data.captured}/>
              <PanelNote row={sample} kn={kn} />
              <p><strong>{sampleEvidence(sample, lang)}</strong></p>
              <div className="eco-reading-head">
              {sample.laboratory_name && <p className="text-sm text-[#50665c]">{sample.laboratory_name}</p>}
              <p className="flex items-start gap-2 text-sm text-[#50665c]">
                <CalendarDays className="mt-0.5 shrink-0" aria-hidden="true" size={15} />
                <span>{kn?"ಪರೀಕ್ಷೆ":"Tested"} <LocalDay value={sample.sample_tested_date}/>{sample.sample_collection_date && <> · {kn?"ಮಾದರಿ ಸಂಗ್ರಹ":"Collected"} <LocalDay value={sample.sample_collection_date}/></>}</span>
              </p>
            </div>
            <dl className="mt-1 text-sm">
              {sample.water_quality_parameters.map(result => <div className="eco-value-row sample-reading" key={result.id}>
                <dt><Label>{result.parameter_name}</Label></dt><dd>{result.measured_value}{result.unit ? ` ${result.unit}` : " · Unit unavailable"}
                  {result.result_status==="within_permissible" && <small className="block">{kn?"ಮೂಲ ದಾಖಲೆಯಲ್ಲಿ ಸ್ವೀಕಾರಾರ್ಹ ಮಿತಿ ಮೀರಿದೆ":"Source flag · above acceptable limit"}</small>}
                  {result.result_status==="exceeds_limit" && <small className="block">{kn?"ಮೂಲ ದಾಖಲೆಯಲ್ಲಿ ಮಿತಿ ಮೀರಿದೆ ಎಂದು ಗುರುತಿಸಲಾಗಿದೆ":"Source flag · exceeds limit"}</small>}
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
      {current.data.total > current.data.limit && <nav aria-label={kn?"ಮಾದರಿಗಳ ಪುಟಗಳು":"Sample pages"} className="mt-5 flex gap-3">
        <button type="button" className="eco-page-action disabled:opacity-60" disabled={page === 1}
          onClick={() => setQuery(previous => ({ ...previous, page: previous.page - 1 }))}><ArrowLeft aria-hidden="true" size={15} /> <Label>Previous</Label></button>
        <button type="button" className="eco-page-action disabled:opacity-60" disabled={page * current.data.limit >= current.data.total}
          onClick={() => setQuery(previous => ({ ...previous, page: previous.page + 1 }))}><Label>Next</Label> <ArrowRight aria-hidden="true" size={15} /></button>
      </nav>}
    </>}
  </>;
}
