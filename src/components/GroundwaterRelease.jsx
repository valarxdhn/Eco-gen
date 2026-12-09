"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { GroundwaterDashboard } from "./GroundwaterDashboard";
import { panel } from "./ReleaseLayout";

const StationMap = dynamic(() => import("./RiskMapInner").then(module => module.RiskMapInner), {
  ssr: false,
  loading: () => <p role="status">Loading station map…</p>,
});

export function GroundwaterRelease({ districts }) {
  const [district, setDistrict] = useState("");
  const [type, setType] = useState("levels");
  const [selected, setSelected] = useState(null);
  const [response, setResponse] = useState(null);
  const url = district ? `/api/groundwater?district=${encodeURIComponent(district)}` : "/api/groundwater";
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal }).then(async result => {
      if (!result.ok) throw new Error("Unable to load groundwater observations.");
      setResponse({ url, data: await result.json() });
    }).catch(() => {
      if (!controller.signal.aborted) setResponse({ url, error: "Published groundwater observations are temporarily unavailable." });
    });
    return () => controller.abort();
  }, [url]);
  const current = response?.url === url ? response : null;
  const data = current?.data;
  const pins = useMemo(() => [...new Map((data?.[type] || []).map(({ station }) => [station.id, station])).values()]
    .filter(station => Number.isFinite(station.latitude) && Number.isFinite(station.longitude) &&
      Math.abs(station.latitude) <= 90 && Math.abs(station.longitude) <= 180 &&
      station.latitude !== 0 && station.longitude !== 0)
    .map(station => ({ id: station.id, title: `${station.station_name} · ${station.district}`,
      lat: station.latitude, lng: station.longitude, strokeColor: "#12392e", fillColor: "#388364" })), [data, type]);
  const selectedPin = pins.find(pin => pin.id === selected?.id);
  return <div className="space-y-5">
    <label className="block text-sm font-medium">District
      <select className="mt-1 block rounded-md border border-emerald-950/35 bg-white px-3 py-2" value={district}
        onChange={event => { setDistrict(event.target.value); setSelected(null); }}>
        <option value="">All Karnataka districts</option>
        {districts.map(name => <option key={name}>{name}</option>)}
      </select>
    </label>
    <GroundwaterDashboard key={url} data={data} state={{ status: current ? "loaded" : "loading", error: current?.error }} />
    {data && <section className={panel} id="stations">
      <h2 className="text-lg font-semibold">Monitoring stations with reported coordinates</h2>
      <label className="my-3 block text-sm font-medium">Map dataset
        <select className="mt-1 block rounded-md border border-emerald-950/35 bg-white px-3 py-2" value={type}
          onChange={event => { setType(event.target.value); setSelected(null); }}>
          <option value="levels">Groundwater level stations</option><option value="quality">Groundwater chemistry stations</option>
        </select>
      </label>
      {data[type] === null ? <p role="alert">Stations for this dataset are unavailable.</p> :
        pins.length ? <>
          <StationMap key={`${url}:${type}`} pins={pins} selectedPin={selectedPin} onSelectPin={setSelected}
            label="CGWB groundwater monitoring stations" />
          {selectedPin && <p className="mt-3 text-sm" role="status">{selectedPin.title}</p>}
          <details className="mt-3"><summary className="cursor-pointer">View mapped stations</summary>
            <ul className="mt-2 space-y-1 text-sm">{pins.map(pin => <li key={pin.id}>{pin.title}</li>)}</ul>
          </details>
        </> : <p>No station coordinates are available for this selection.</p>}
    </section>}
  </div>;
}
