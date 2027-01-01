"use client";

import { requestDeviceLocation } from "@/lib/deviceLocation";

import {Label,LocalDay,useLanguage} from "@/context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import { stationsFor } from "@/lib/citizenWater";
import { inKarnataka } from "@/lib/karnatakaScope";


export function NearbyChemistry() {
  const [radius, setRadius] = useState(5);
  const kn=useLanguage().lang==="kn";
  const [result, setResult] = useState({});
  const active = useRef(null);
  useEffect(() => () => active.current?.abort(), []);

  function locate() {
    if (active.current) return;
    if (!window.isSecureContext || !navigator.geolocation) {
      setResult({ error: "Use a secure browser with location support." });
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setResult({ loading: true });
    function finish(next) {
      if (controller.signal.aborted) return;
      controller.abort();
      active.current = null;
      setResult(next);
    }
    const timer = setTimeout(() => finish({ error: "Search timed out. Check location permission and retry." }), 30000);
    controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
    try {
      requestDeviceLocation(navigator.geolocation, async ({ coords }) => {
        if (controller.signal.aborted) return;
        try {
          const response = await fetch("/api/groundwater?dataset=quality", { signal: controller.signal });
          if (!response.ok) throw new Error();
          const data = await response.json();
          if (!Array.isArray(data.quality)) throw new Error();
          const stations = stationsFor(data, [coords.latitude, coords.longitude])
            .filter(site => inKarnataka(site) && site.quality.length);
          finish({ stations, limited: data.qualityTotal > data.quality.length, accuracy: coords.accuracy });
        } catch {
          finish({ error: "Could not load station readings. Try again." });
        }
      }, reason => finish({ error: reason === "denied" ? "Allow location access in your browser and retry." :
        "Could not locate this device. Check location services and retry." }),
      controller.signal);
    } catch {
      finish({ error: "Location unavailable. Check browser permissions." });
    }
  }

  const nearby = result.stations?.filter(site => site.km <= radius);
  return <div className="mt-4 border-t pt-4">
    <h3 className="font-semibold"><Label>Nearby groundwater chemistry</Label></h3>
    <p className="text-sm"><Label>Distances use this device’s location, independently of the village filter. Coordinates stay in your browser. Station readings cannot establish household water quality.</Label></p>
    <div className="mt-3 flex flex-wrap gap-3 items-center">
      <button className="eco-page-action" disabled={result.loading} onClick={locate}>
        <Label>{result.loading ? "Finding stations…" : "Use my location"}</Label>
      </button>
      <label><Label>Radius</Label> <select  className="eco-select" value={radius} onChange={e => setRadius(Number(e.target.value))}>
        {[5, 10, 25].map(km => <option key={km} value={km}>{km} km</option>)}
      </select></label>
    </div>
    {result.error && <p role="alert"><Label>{result.error}</Label></p>}
    {nearby && <div className="mt-3">
      <p role="status">{kn?(nearby.length?"ಕೇಂದ್ರಗಳು · "+nearby.length:"ಹೊಂದುವ ಕೇಂದ್ರಗಳಿಲ್ಲ"):nearby.length ? nearby.length + " stations" : "No matching stations in the available records"} · {radius} km · {kn?"ಸಾಧನದ ನಿಖರತೆ":"Device accuracy"} ±{Math.round(result.accuracy)} m</p>
      {result.limited && <p>Coverage is limited to the latest 1,000 chemistry observations.</p>}
      {nearby.map(site => <details key={site.id} className="mt-2">
        <summary className="cursor-pointer">{site.station_name} · {site.district} · {site.km.toFixed(1)} km</summary>
        {site.quality.map(row => <div key={row.id} className="my-2 text-sm">
          <strong>CGWB / NWDP · <LocalDay value={row.day}/></strong>
          <p>{row.parameters?.filter(p => p.measured_value != null).map(p =>
            [p.parameter_name, p.measured_value, p.unit].filter(v => v != null).join(" ")).join(" · ") || "Measurements unavailable"}</p>
        </div>)}
      </details>)}
    </div>}
  </div>;
}
