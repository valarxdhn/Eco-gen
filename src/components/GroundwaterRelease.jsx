"use client";
import {Label,LocalDay} from "@/context/LanguageContext";
import {useLanguage} from "@/context/LanguageContext";
import {groundwaterViewUrl,addSeriesCounts} from "@/lib/groundwaterReads";
import {remember,unavailable,retainGroundwater} from "@/lib/citizenAvailability";

import {readPlace, rememberPlace} from "@/lib/selectedPlace";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapPin } from "lucide-react";
const GroundwaterDashboard = dynamic(() => import("./GroundwaterDashboard").then(m => m.GroundwaterDashboard), { loading: () => <p role="status"><Label>Loading groundwater charts…</Label></p> });
import { panel } from "./ReleaseLayout";

const StationMap = dynamic(() => import("./RiskMapInner").then(module => module.RiskMapInner), {
  ssr: false,
  loading: () => <p role="status"><Label>Loading station map…</Label></p>,
});

export function GroundwaterRelease({ districts, initialDistrict = "", initialType = "levels" }) {
  const [district, setDistrict] = useState(initialDistrict);
  const [restored,setRestored] = useState(Boolean(initialDistrict));
  useEffect(()=>{
    if(initialDistrict) return;
    const timer=setTimeout(()=>{
      setDistrict(readPlace()?.district || "");
      setRestored(true);
    },0);
    return ()=>clearTimeout(timer);
  },[initialDistrict]);
  const [type, setType] = useState(initialType);
  const [showMap,setShowMap]=useState(false);
  useEffect(() => {
    function openStationMap() {
      if (window.location.hash === "#stations") document.getElementById("stations").open = true;
    }
    openStationMap();
    window.addEventListener("hashchange", openStationMap);
    return () => window.removeEventListener("hashchange", openStationMap);
  }, []);
  const [attempt,retry]=useState(0);
  const [selected, setSelected] = useState(null);
  const {lang}=useLanguage();
  const kn=lang==="kn";
  const [cache]=useState(()=>new Map());
  const [response, setResponse] = useState(null);
  const selectStation = useCallback(pin=>setSelected(pin.id),[]);
  const url = groundwaterViewUrl(district,type);
  useEffect(() => {
    if (!initialDistrict && !restored) return;
    const controller = new AbortController();
    const timer=setTimeout(()=>fetch(url, { signal: AbortSignal.any([controller.signal,AbortSignal.timeout(22000)]) }).then(async result => {
      if (!result.ok) throw new Error("Unable to load groundwater observations.");
      const incoming=await result.json();
      if(controller.signal.aborted) return;
      const {data,stale}=retainGroundwater(cache.get(url)?.data,incoming);
      setResponse({...remember(cache,url,data),stale});
      if(!incoming.recent) return;
      // Let users interact with the stations while the exact count is calculated.
      let totals;
      try {
        const response=await fetch(url.replace("recent=1","summary=1"),{
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(22000)])
        });
        if(response.ok) totals=await response.json();
      } catch { /* A missing total must not hide an already loaded graph. */ }
      if(!controller.signal.aborted) setResponse({...remember(cache,url,addSeriesCounts(data,totals)),stale});
    }).catch(() => {
      if (!controller.signal.aborted) setResponse(unavailable(cache,url));
    }), 0);
    return () => {clearTimeout(timer);controller.abort();};
  }, [url,attempt,cache,initialDistrict,restored]);
  const refreshing = response?.url !== url;
  const current = refreshing ? cache.get(url) : response;
  const data = current?.data;
  const partial=Boolean(current?.stale?.length || data?.countsFailed || data?.levels===null || data?.quality===null);
  // Both API datasets are ordered newest first. Keep the first observation for each station.
  const levels=data?.levels, quality=data?.quality;
  const pins = useMemo(() => {
    const stations = new Map();
    const datasets = type === "all" ? ["levels", "quality"] : [type];
    for (const dataset of datasets) {
      for (const observation of (dataset==="levels"?levels:quality) || []) {
      const station = observation.station;
      if (!station || stations.has(station.id) || !Number.isFinite(station.latitude) ||
          !Number.isFinite(station.longitude) || station.latitude < 11 || station.latitude > 19 ||
          station.longitude < 74 || station.longitude > 79 || !station.latitude || !station.longitude) continue;
      stations.set(station.id, { id: station.id, title: station.station_name + " · " + station.district,
        lat: station.latitude, lng: station.longitude, strokeColor: "#12392e", fillColor: dataset === "levels" ? "#388364" : "#4381aa", observation, dataset });
      }
    }
    return [...stations.values()];
  }, [levels,quality,type]);
  const selectedPin = pins.find(pin => pin.id === selected);
  const observation = selectedPin?.observation;
  const series = selectedPin && data?.sources?.[selectedPin.dataset === "levels" ? "level" : "quality"];
  const missingDataset = type === "all" ? data?.levels === null && data?.quality === null : data?.[type] === null;
  const source = series?.resources?.find(r=>r.id===observation?.dataset_id) ?? series;
  return <div className="space-y-5">
    <div className={`${panel} eco-filter-row`}>
    <label><Label>District</Label>
      <select className="eco-select" value={district}
        onChange={event => { rememberPlace({district:event.target.value}); setDistrict(event.target.value); setSelected(null); }}>
        <option value=""><Label>All Karnataka districts</Label></option>
        {districts.map(name => <option key={name}>{name}</option>)}
      </select>
    </label>
    </div>
    {refreshing && data && <p className="text-sm" role="status">{kn?"ಹಿಂದಿನ ಅಳತೆಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ. ಹೊಸ ಮಾಹಿತಿ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…":"Showing previously loaded readings while checking for updates…"}</p>}
    {[...(data?.levels||[]),...(data?.quality||[])].some(row=>row.station?.source_district) && <p className="text-sm">{kn?"ಹಳೆಯ CGWB ದಾಖಲೆಗಳನ್ನು ತಾಲ್ಲೂಕಿನ ಆಧಾರದ ಮೇಲೆ ಇಂದಿನ ಜಿಲ್ಲೆಗೆ ಸೇರಿಸಿ ತೋರಿಸಲಾಗಿದೆ.":"Older CGWB records are grouped by current district using the recorded block."}</p>}
    <div className="eco-switches">
      {["levels","quality","all"].map(value => <button key={value} type="button" aria-pressed={type===value}
        onClick={()=>{
          if (type !== value) {
            setType(value);
            setSelected(null);
          }
          if (value === "all") document.getElementById("stations").open = true;
        }}>
        <Label>{value==="levels"?"Groundwater Levels":value==="quality"?"Groundwater Chemistry":"Show all mapped stations"}</Label>
      </button>)}
    </div>
      {(current?.failed || partial) && <p role="alert" className="eco-status">
        {current?.failed ? (kn?"ಅಂತರ್ಜಲ ಮಾಹಿತಿ ಈಗ ಲಭ್ಯವಿಲ್ಲ.":"Groundwater service temporarily unavailable.")
          : data?.countsFailed ? (kn?"ಒಟ್ಟು ಸಂಖ್ಯೆ ಲಭ್ಯವಿಲ್ಲ. ಇತ್ತೀಚಿನ ದಾಖಲೆಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ.":"Totals unavailable. Recent records are still shown.")
          : (kn?"ಕೆಲವು ಅಳತೆಗಳನ್ನು ನವೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ.":"Some observations could not be refreshed.")}
        {(current?.failed && data || current?.stale?.length>0) && (kn?" ಹಿಂದಿನ ಅಳತೆಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ. ದಿನಾಂಕ ಗಮನಿಸಿ.":" Showing last available readings for affected sources. Check observation dates.")}
        {" "}<button className="eco-page-action" onClick={()=>retry(n=>n+1)}>{kn?"ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ":"Retry"}</button>
      </p>}
    <details id="stations" className="eco-surface home-area-fields px-4" onToggle={e=>setShowMap(e.currentTarget.open)}>
      <summary><MapPin className="inline mr-2" size={18} aria-hidden="true"/>{kn?"ಮಾಪನ ಕೇಂದ್ರಗಳ ನಕ್ಷೆ":"Station map"}{data && !missingDataset && !partial && " · "+pins.length}</summary>
      {showMap && <>
      {!current && <p role="status" className="eco-status"><Label>Loading station locations…</Label></p>}
      {data && (missingDataset ? <p role="alert" className="eco-status"><Label>Stations for this dataset are unavailable.</Label></p> :
        pins.length ? <>
          <p>{pins.length} {kn?"ಮಾಪನ ಕೇಂದ್ರಗಳು · ಹಸಿರು ಗುರುತು ಮಟ್ಟಕ್ಕೆ, ನೀಲಿ ಗುರುತು ರಾಸಾಯನಿಕ ಪರೀಕ್ಷೆಗೆ. ವಿವರಗಳಿಗೆ ಕೆಳಗಿನ ಪಟ್ಟಿಯಲ್ಲಿ ಕೇಂದ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ.":"mapped stations · Green: levels · Blue: chemistry. Use the station list below for details."}</p>
          <StationMap pins={pins} selectedPin={selectedPin} onSelectPin={selectStation}
            label="CGWB groundwater monitoring stations" />
          <label className="eco-field mt-3"><Label>Station details</Label>
            <select className="eco-select" value={selectedPin?.id || ""} onChange={event => setSelected(event.target.value)}>
              <option value=""><Label>No station selected</Label></option>
              {pins.map(pin => <option key={pin.id} value={pin.id}>{pin.title}</option>)}
            </select>
          </label>
          {observation && <article aria-live="polite" aria-label={kn?"ಆಯ್ದ ಕೇಂದ್ರದ ಅಳತೆ":"Selected station observation"} className="mt-3 rounded-lg border p-4">
            <h3 className="eco-card-title">{selectedPin.title}</h3>
            {observation.station.source_district && <p>{kn?"ಮೂಲ ದಾಖಲೆಯ ಜಿಲ್ಲೆ ಮತ್ತು ತಾಲ್ಲೂಕು":"CGWB district and block as published"} · {observation.station.source_district} · {observation.station.source_block}</p>}
            <p>{kn?"ಲಭ್ಯವಿರುವ ಇತ್ತೀಚಿನ ಅಳತೆ":"Latest available observation"} · <LocalDay value={observation.observed_at || observation.sample_collection_date}/></p>
            {selectedPin.dataset === "levels" ? <p><Label>Groundwater level</Label> · {observation.measured_value ?? "Unavailable"} {observation.unit}</p> :
              <dl>{observation.parameters.map(parameter => <div key={parameter.parameter_name} className="eco-value-row">
                <dt><Label>{parameter.parameter_name}</Label></dt><dd>{parameter.measured_value ?? "Unavailable"} {parameter.unit}</dd>
              </div>)}</dl>}
            {source && <a className="underline" href={source.link}><Label>{source.title}</Label></a>}
          </article>}
        </> : <p className="eco-status"><Label>No station coordinates are available for this selection.</Label></p>)}
      </>}
    </details>
    <p><Label>Water availability and historical groundwater levels cannot establish drinking water quality.</Label></p>
    <GroundwaterDashboard key={url} data={data} type={type === "all" ? undefined : type} stationId={selectedPin?.id} onStationChange={setSelected} state={{ status: current ? "loaded" : "loading", error: undefined }} />
  </div>;
}
