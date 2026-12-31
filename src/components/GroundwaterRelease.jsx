"use client";
import {useLanguage} from "@/context/LanguageContext";
import {remember,unavailable,retainGroundwater} from "@/lib/citizenAvailability";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { MapPin } from "lucide-react";
const GroundwaterDashboard = dynamic(() => import("./GroundwaterDashboard").then(m => m.GroundwaterDashboard), { loading: () => <p role="status">Loading groundwater charts…</p> });
import { panel } from "./ReleaseLayout";

const StationMap = dynamic(() => import("./RiskMapInner").then(module => module.RiskMapInner), {
  ssr: false,
  loading: () => <p role="status">Loading station map…</p>,
});

export function GroundwaterRelease({ districts, initialDistrict = "", initialType = "levels" }) {
  const [district, setDistrict] = useState(initialDistrict);
  const [type, setType] = useState(initialType);
  const [attempt,retry]=useState(0);
  const [selected, setSelected] = useState(null);
  const {lang}=useLanguage();
  const kn=lang==="kn";
  const [cache]=useState(()=>new Map());
  const [response, setResponse] = useState(null);
  const url = district ? `/api/groundwater?district=${encodeURIComponent(district)}` : "/api/groundwater";
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: AbortSignal.any([controller.signal,AbortSignal.timeout(12000)]) }).then(async result => {
      if (!result.ok) throw new Error("Unable to load groundwater observations.");
      const incoming=await result.json();
      if(controller.signal.aborted) return;
      const {data,stale}=retainGroundwater(cache.get(url)?.data,incoming);
      setResponse({...remember(cache,url,data),stale});
    }).catch(() => {
      if (!controller.signal.aborted) setResponse(unavailable(cache,url));
    });
    return () => controller.abort();
  }, [url,attempt,cache]);
  const current = response?.url === url ? response : null;
  const data = current?.data;
  const partial=Boolean(current?.stale?.length || data?.levels===null || data?.quality===null);
  // Both API datasets are ordered newest first. Keep the first observation for each station.
  const pins = useMemo(() => {
    const stations = new Map();
    const datasets = type === "all" ? ["levels", "quality"] : [type];
    for (const dataset of datasets) {
      for (const observation of data?.[dataset] || []) {
      const station = observation.station;
      if (!station || stations.has(station.id) || !Number.isFinite(station.latitude) ||
          !Number.isFinite(station.longitude) || station.latitude < 11 || station.latitude > 19 ||
          station.longitude < 74 || station.longitude > 79 || !station.latitude || !station.longitude) continue;
      stations.set(station.id, { id: station.id, title: station.station_name + " · " + station.district,
        lat: station.latitude, lng: station.longitude, strokeColor: "#12392e", fillColor: dataset === "levels" ? "#388364" : "#4381aa", observation, dataset });
      }
    }
    return [...stations.values()];
  }, [data, type]);
  const selectedPin = pins.find(pin => pin.id === selected);
  const observation = selectedPin?.observation;
  const source = selectedPin && data?.sources?.[selectedPin.dataset === "levels" ? "level" : "quality"];
  const missingDataset = type === "all" ? data?.levels === null && data?.quality === null : data?.[type] === null;
  return <div className="space-y-5">
    <div className={`${panel} eco-filter-row`}>
    <label>District
      <select className="eco-select" value={district}
        onChange={event => { setDistrict(event.target.value); setSelected(null); }}>
        <option value="">All Karnataka districts</option>
        {districts.map(name => <option key={name}>{name}</option>)}
      </select>
    </label>
    </div>
    <section className={panel} id="stations" aria-labelledby="station-map-title">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="eco-metric-icon"><MapPin aria-hidden="true" size={18} /></span>
        <h2 id="station-map-title" className="eco-card-title">Monitoring stations with reported coordinates</h2>
      </div>
      {data && <label className="eco-field">Map dataset
        <select className="eco-select" value={type}
          onChange={event => { setType(event.target.value); setSelected(null); }}>
          <option value="levels">Groundwater Levels</option>
          <option value="quality">Groundwater Chemistry</option>
          <option value="all">Show all mapped stations</option>
        </select>
      </label>}
      </div>
      {!current && <p role="status" className="eco-status">Loading station locations…</p>}
      {(current?.failed || partial) && <p role="alert" className="eco-status">
        {current?.failed ? (kn?"ಅಂತರ್ಜಲ ಮಾಹಿತಿ ಈಗ ಲಭ್ಯವಿಲ್ಲ.":"Groundwater service temporarily unavailable.")
          : (kn?"ಕೆಲವು ಅಳತೆಗಳನ್ನು ನವೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ.":"Some observations could not be refreshed.")}
        {(current?.failed && data || current?.stale?.length>0) && (kn?" ಹಿಂದಿನ ಅಳತೆಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ. ದಿನಾಂಕ ಗಮನಿಸಿ.":" Showing last available readings for affected sources. Check observation dates.")}
        {" "}<button className="eco-page-action" onClick={()=>retry(n=>n+1)}>{kn?"ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ":"Retry"}</button>
      </p>}
      {data && (missingDataset ? <p role="alert" className="eco-status">Stations for this dataset are unavailable.</p> :
        pins.length ? <>
          <p>{pins.length} mapped stations · Green: levels · Blue: chemistry. Use the station list below for details.</p>
          <StationMap pins={pins} selectedPin={selectedPin} onSelectPin={pin => setSelected(pin.id)}
            label="CGWB groundwater monitoring stations" />
          <label className="eco-field mt-3">Station details
            <select className="eco-select" value={selectedPin?.id || ""} onChange={event => setSelected(event.target.value)}>
              <option value="">No station selected</option>
              {pins.map(pin => <option key={pin.id} value={pin.id}>{pin.title}</option>)}
            </select>
          </label>
          {observation && <article aria-live="polite" aria-label="Selected station observation" className="mt-3 rounded-lg border p-4">
            <h3 className="eco-card-title">{selectedPin.title}</h3>
            <p>Latest available observation · {(observation.observed_at || observation.sample_collection_date)?.slice(0,10) || "Date unavailable"}</p>
            {selectedPin.dataset === "levels" ? <p>Groundwater level · {observation.measured_value ?? "Unavailable"} {observation.unit}</p> :
              <dl>{observation.parameters.map(parameter => <div key={parameter.parameter_name} className="eco-value-row">
                <dt>{parameter.parameter_name}</dt><dd>{parameter.measured_value ?? "Unavailable"} {parameter.unit}</dd>
              </div>)}</dl>}
            {source && <a className="underline" href={source.link}>{source.title}</a>}
          </article>}
        </> : <p className="eco-status">No station coordinates are available for this selection.</p>)}
    </section>
    <p>Water availability and historical groundwater levels cannot establish drinking water quality.</p>
    <GroundwaterDashboard key={url} data={data} type={type === "all" ? undefined : type} stationId={selectedPin?.id} onStationChange={setSelected} state={{ status: current ? "loaded" : "loading", error: undefined }} />
  </div>;
}
