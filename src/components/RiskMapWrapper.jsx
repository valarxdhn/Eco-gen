"use client";

import {Label} from "@/context/LanguageContext";
import {useLanguage} from "@/context/LanguageContext";
import { loadInfrastructure } from "@/lib/infrastructurePages";
import {canonicalDistrict, districtNames} from "@/lib/karnatakaScope";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapPin, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { formatLocalDateTime } from "@/lib/format";
import { OSM_INFRA_CATEGORIES } from "@/lib/osmAreas";

const RiskMapInner = dynamic(
  () => import("@/components/RiskMapInner").then((mod) => mod.RiskMapInner),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[460px] items-center justify-center rounded-lg border border-[#D5E0E8] bg-white text-sm text-[#3D566B]">
        <Label>Loading map…</Label>
      </div>
    ),
  }
);

const OSM_COLORS = {
  water_well: "#0E7C76",
  drinking_water: "#16B8B0",
  water_tower: "#101C2C",
  reservoir: "#2563EB",
  spring: "#0284C7",
  waterway: "#52718A",
  water_works: "#3D566B",
  storage_tank: "#1E293B",
};

function coords(record) {
  const { latitude, longitude } = record;
  if (latitude == null || longitude == null || latitude === "" || longitude === "") return null;
  const lat = Number(latitude), lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}

export function RiskMapWrapper({ initialLayer = "all", initialDistrict = "" }) {
  const [stations, setStations] = useState([]);
  const [devices, setDevices] = useState([]);
  const [govRecords, setGovRecords] = useState([]);
  const [reports, setReports] = useState([]);
  const [readings, setReadings] = useState([]);
  const [infrastructure, setInfrastructure] = useState(null);
  const [wqmisCorr, setWqmisCorr] = useState({ matchedPairs: [], unmatchedWqmis: [] });

  const kn=useLanguage().lang==="kn";
  const [categoryFilter, setCategoryFilter] = useState(initialLayer);
  const [districtFilter, setDistrictFilter] = useState(initialDistrict);
  const [selectedPin, setSelectedPin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const cache = useRef(new Map());
  const [refresh, setRefresh] = useState(0);
  const loadMapData = () => {
    cache.current.clear();
    setRefresh(value => value + 1);
  };

  const osm = !["esp32", "gov", "community", "groundwater"].includes(categoryFilter);
  const query = new URLSearchParams({ limit: "500" });
  if (districtFilter) query.set("district", districtFilter);
  if (osm && !["all", "infrastructure"].includes(categoryFilter)) query.set("type", categoryFilter);
  const osmUrl = "/api/osm/infrastructure?" + query;
  const osmInfra = useMemo(() => infrastructure?.url === osmUrl ? infrastructure.rows : [], [infrastructure, osmUrl]);

  useEffect(() => {
    const controller = new AbortController();
    const all = categoryFilter === "all";
    const feeds = [];
    if (all || categoryFilter === "esp32") {
      feeds.push(["devices","/api/devices",data => setDevices(data.devices || [])],
        ["readings","/api/readings?source=live&limit=50",data => setReadings(data.readings || [])]);
    }
    if (all || categoryFilter === "gov")
      feeds.push(["measurements","/api/gov-data?limit=50",data => setGovRecords(data.records || [])]);
    if (all || categoryFilter === "community")
      feeds.push(["community","/api/reports",data => setReports(data.reports || [])]);
    if (all || categoryFilter === "groundwater")
      feeds.push(["groundwater","/api/groundwater?dataset=level&district="+encodeURIComponent(districtFilter),data => {
        const latest = new Map();
        for (const row of data.levels || []) {
          if (!latest.has(row.station.id)) latest.set(row.station.id,{...row,...row.station,location_id:row.station.id});
        }
        setStations([...latest.values()]);
      }]);
    if (osm) feeds.push(["infrastructure",osmUrl,data => {
      setInfrastructure({ url: osmUrl, rows: data.infrastructure || [] });
      setWqmisCorr(data.wqmisCorrelation || {matchedPairs:[],unmatchedWqmis:[]});
      if (data.correlationUnavailable) setError("WQMIS geographic associations are unavailable.");
    }]);
    async function load() {
      setLoading(true);
      setError(null);
      setSelectedPin(null);
      const failures = await Promise.all(feeds.map(async ([name,url,apply]) => {
        try {
          const cached = cache.current.get(url);
          if (cached && Date.now()-cached.time < 60000) {apply(cached.data); return;}
          const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(name === "infrastructure" ? 45000 : name === "groundwater" ? 22000 : 14000)]);
          const data = name === "infrastructure"
            ? await loadInfrastructure(url, signal)
            : await fetch(url, {signal}).then(response => {
                if (!response.ok) throw Error();
                return response.json();
              });
          if (controller.signal.aborted) return;
          if (name==="groundwater" && !Array.isArray(data.levels)) throw Error("Groundwater unavailable");
          if (["groundwater","infrastructure","measurements"].includes(name)) {
            if (cache.current.size >= 16) cache.current.delete(cache.current.keys().next().value);
            cache.current.set(url,{time:Date.now(),data});
          }
          apply(data);
        } catch {
          if (!controller.signal.aborted) apply({});
          return name;
        }
      }));
      if (!controller.signal.aborted) {
        if (failures.some(Boolean)) setError("Map layers unavailable: "+failures.filter(Boolean).join(", "));
        setLoading(false);
      }
    }
    const timer=setTimeout(load, districtFilter ? 200 : 0);
    return () => {clearTimeout(timer);controller.abort();};
  }, [categoryFilter, districtFilter, refresh, osm, osmUrl]);

  const pins = useMemo(() => {
    const all = [];

    if (categoryFilter === "all" || categoryFilter === "esp32") {
      for (const d of devices) {
        const position = coords(d);
        if (!position) continue;
        const [lat, lng] = position;
        const latest = readings.find((r) => r.device_id === d.device_id);
        all.push({
          id: `dev-${d.device_id}`,
          kind: "IoT Sensor Node (LIVE ESP32)",
          title: `${d.device_id} — ${d.location}`,
          lat,
          lng,
          fillColor: "#101C2C",
          strokeColor: "#16B8B0",
          summary: latest
            ? `Latest: ${latest.turbidity_ntu} NTU · ${latest.tds_ppm} ppm (${formatLocalDateTime(latest.recorded_at)})`
            : `Status: ${d.effective_status} — Awaiting readings`,
        });
      }
    }

    if (categoryFilter === "all" || categoryFilter === "gov") {
      const seenStations = new Set();
      for (const g of govRecords) {
        if (districtFilter && !(g.district || "").toLowerCase().includes(districtFilter.toLowerCase())) {
          continue;
        }
        const key = `${g.source_agency}:${g.station_name}`;
        if (seenStations.has(key)) continue;
        seenStations.add(key);
        const position = coords(g);
        if (!position) continue;
        const [lat, lng] = position;
        all.push({
          id: `gov-${g.id}`,
          kind: `Government Reference (${g.source_agency})`,
          title: g.station_name,
          lat,
          lng,
          fillColor: "#16B8B0",
          strokeColor: "#101C2C",
          summary: `Turbidity: ${g.turbidity_ntu ?? "—"} NTU · TDS: ${g.tds_ppm ?? "—"} ppm (${formatLocalDateTime(g.sample_date)})`,
        });
      }
    }

    if (categoryFilter === "all" || categoryFilter === "community") {
      const byArea = new Map();
      for (const r of reports) {
        if (districtFilter && !String(r.district || r.area || "").toLowerCase().includes(districtFilter.trim().toLowerCase())) continue;
        const areaKey = (r.area || "General Area").trim();
        if (!byArea.has(areaKey)) byArea.set(areaKey, []);
        byArea.get(areaKey).push(r);
      }
      for (const [area, list] of byArea.entries()) {
        const position = coords(list[0]);
        if (!position) continue;
        const [lat, lng] = position;
        const latest = list[0];
        all.push({
          id: `area-${area}`,
          kind: `Community Report Area (${list.length} report${list.length > 1 ? "s" : ""})`,
          title: area,
          lat,
          lng,
          fillColor: "#D97706",
          strokeColor: "#101C2C",
          summary: `Latest: "${latest.title}" (${latest.category}) · Status: ${latest.status}`,
        });
      }
    }

    if (["all", "groundwater"].includes(categoryFilter)) {
      for (const station of stations) {
        const position = coords(station);
        if (!position) continue;
        all.push({ id: "gw-" + station.location_id, kind: "CGWB groundwater level",
          title: station.station_name || station.village || station.district || station.agency, lat: position[0], lng: position[1],
          fillColor: "#166384", strokeColor: "#102d46",
          summary: `Groundwater level: ${station.measured_value} ${station.unit} · ${formatLocalDateTime(station.observed_at)}` });
      }
    }
    if (!["esp32", "gov", "community", "groundwater"].includes(categoryFilter)) {
      for (const osm of osmInfra) {
        const position = coords(osm);
        if (!position) continue;
        const [lat,lng] = position;
        all.push({
          id: `osm-${osm.osm_type}-${osm.osm_id}`,
          kind: `OpenStreetMap (${(osm.infrastructure_type || "water_feature").replace("_", " ")})`,
          title: osm.name || `${osm.infrastructure_type || "water_feature"} (${osm.osm_type}/${osm.osm_id})`,
          lat,
          lng,
          fillColor: OSM_COLORS[osm.infrastructure_type] || "#52718A",
          strokeColor: "#FFFFFF",
          summary: `OSM ID: ${osm.osm_type}/${osm.osm_id} · Coords: ${lat.toFixed(5)}, ${lng.toFixed(5)} · Retrieved: ${formatLocalDateTime(osm.retrieved_at)}`,
          tags: osm.osm_tags,
          source: "© OpenStreetMap contributors (ODbL)",
        });
      }
    }

    return all;
  }, [categoryFilter, devices, districtFilter, govRecords, osmInfra, readings, reports, stations]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#101C2C]">
            {kn?"ನೀರಿನ ಸೌಲಭ್ಯಗಳು ಮತ್ತು ಸ್ಥಳೀಯ ವರದಿಗಳು":"Water infrastructure and community reports"}
          </h2>
          <p className="mt-1 text-sm text-[#3D566B]">
            {kn?"ಸರ್ಕಾರಿ ಅಳತೆ ಕೇಂದ್ರಗಳು, OpenStreetMap ಸೌಲಭ್ಯಗಳು ಹಾಗೂ ಸ್ಥಳೀಯ ವರದಿಗಳು. ಸಂವೇದಕಗಳು ಸದ್ಯ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತಿಲ್ಲ.":"Explore government stations, OpenStreetMap facilities and area-level reports. Live sensors are not deployed."}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={loadMapData}
          disabled={loading}
          className="border-[#52718A] bg-white text-[#101C2C]"
        >
          <RefreshCw className="h-4 w-4 mr-1.5" aria-hidden="true" />
          {kn?"ನಕ್ಷೆ ನವೀಕರಿಸಿ":"Refresh Map"}
        </Button>
      </div>

      <DisclaimerBanner compact />
      <p className="text-sm"><Label>Only records with published coordinates appear on the map.</Label></p>

      {loading && (
        <div role="status" className="rounded-lg border border-[#D5E0E8] bg-white px-4 py-2.5 text-xs text-[#3D566B]">
          <Label>Loading map…</Label>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-700 bg-red-50 px-4 py-2.5 text-xs text-red-900"
        >
          <span>{kn?"ಕೆಲವು ನಕ್ಷೆ ಪದರಗಳನ್ನು ಪಡೆಯಲಾಗಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ. ":""}{error}</span>
          <Button
            type="button"
            variant="outline"
            onClick={loadMapData}
            className="border-red-700 bg-white text-red-900 text-xs"
          >
            {kn?"ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ":"Retry"}
          </Button>
        </div>
      )}

      {!loading && !error && !pins.length && (
        <p role="status" className="rounded-lg border bg-white p-3">
          {categoryFilter==="esp32" ? (kn?"ಸದ್ಯ ಸಂವೇದಕಗಳ ನೇರ ಮಾಹಿತಿ ಇಲ್ಲ.":"No live sensor feed is available.") :
            (categoryFilter==="groundwater"?stations:categoryFilter==="community"?reports.filter(r=>!districtFilter || String(r.district||r.area||"").toLowerCase().includes(districtFilter.toLowerCase())):
             categoryFilter==="gov"?govRecords.filter(r=>!districtFilter || r.district?.toLowerCase().includes(districtFilter.toLowerCase())):
             categoryFilter==="all"?[...stations,...osmInfra]:osmInfra).length ?
             (kn?"ದಾಖಲೆಗಳಿವೆ, ಆದರೆ ನಕ್ಷೆಯಲ್ಲಿ ತೋರಿಸಲು ಸೂಕ್ತ ನಿರ್ದೇಶಾಂಕಗಳಿಲ್ಲ.":"Records were found but none has usable coordinates for this layer.") :
             districtFilter ? (kn?"ಈ ಆಯ್ಕೆಗೆ ನಕ್ಷೆಯಲ್ಲಿ ತೋರಿಸಬಹುದಾದ ದಾಖಲೆಗಳಿಲ್ಲ. ಜಿಲ್ಲೆ ಬದಲಿಸಿ.":"No mapped observations for this selection. Change or clear the district.") :
             (kn?"ಈ ಪದರಕ್ಕೆ ದಾಖಲೆಗಳು ಲಭ್ಯವಿಲ್ಲ.":"No records returned for this layer.")}
        </p>
      )}
      {!loading && !error && categoryFilter==="all" && !districtFilter && !osmInfra.length &&
        <p>{kn?"OpenStreetMap ಮೂಲಸೌಕರ್ಯ ದಾಖಲೆಗಳು ಸದ್ಯ ಲಭ್ಯವಿಲ್ಲ.":"No stored OpenStreetMap infrastructure records. Other layers are independent."}</p>}
      {districtFilter && !canonicalDistrict(districtFilter.trim()) && <p>{kn?"ಜಿಲ್ಲೆಯ ಪೂರ್ಣ ಹೆಸರು ನಮೂದಿಸಿ.":"Enter a full Karnataka district name for station filters."}</p>}
      {districtFilter && <button className="eco-page-action" onClick={()=>setDistrictFilter("")}>{kn?"ಜಿಲ್ಲೆ ಆಯ್ಕೆ ತೆರವುಗೊಳಿಸಿ":"Clear district"}</button>}
      {/* Map Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#D5E0E8] bg-white p-3 text-xs">
        <select
          aria-label={kn?"ನಕ್ಷೆಯ ಪದರ ಆಯ್ಕೆಮಾಡಿ":"Filter map layer or infrastructure category"}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="max-w-full rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5"
        >
          <option value="all">{kn?"ಎಲ್ಲ ಪದರಗಳು":"All layers"} {!loading && !error && pins.length>0 && "("+pins.length+")"}</option>
          <option value="infrastructure">{kn?"ಎಲ್ಲ ನೀರಿನ ಮೂಲಸೌಕರ್ಯಗಳು":"All water infrastructure"}</option>
          <option value="groundwater">{kn?"CGWB ಅಂತರ್ಜಲ ಮಟ್ಟ":"CGWB groundwater levels"}</option>
          <option value="esp32">ESP32 · {kn?"ನೇರ ಮಾಹಿತಿ ಇಲ್ಲ":"No live feed"}</option>
          <option value="gov"><Label>Official Gov Stations</Label></option>
          <option value="community"><Label>Community Concern Areas</Label></option>
          {OSM_INFRA_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              <Label>{"OSM: "+c.label}</Label>
            </option>
          ))}
        </select>

        <input
          aria-label={kn?"ಜಿಲ್ಲೆ":"District filter"} placeholder={kn?"ಜಿಲ್ಲೆಯ ಹೆಸರು":"Filter by district"}
          list="map-districts"
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
          className="rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5 min-w-0 max-w-full w-[220px]"
        />

        <datalist id="map-districts">
          {districtNames.map(name => <option key={name} value={name} />)}
        </datalist>
        {osm && !loading && osmInfra.length > 0 && <strong role="status" className="text-[#16583f]">
          {kn ? "ನಕ್ಷೆಯಲ್ಲಿರುವ ಮೂಲಸೌಕರ್ಯಗಳು" : "Infrastructure mapped"} · {osmInfra.length.toLocaleString("en-IN")}
        </strong>}
        <span className="ml-auto text-[#3D566B]">
          Map data: <strong>&copy; OpenStreetMap contributors</strong> (ODbL)
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RiskMapInner
            pins={pins}
            selectedPin={selectedPin}
            onSelectPin={setSelectedPin}
          />
        </div>

        <aside className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-[#101C2C] flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#0E7C76]" aria-hidden="true" />
            <span><Label>Feature Details</Label></span>
          </h2>

          {selectedPin ? (
            <div className="rounded-md border border-[#16B8B0] bg-[#DDF4F5]/60 p-3.5 space-y-2 text-xs">
              <div className="font-semibold uppercase text-[#0E7C76]">
                {selectedPin.kind}
              </div>
              <div className="text-sm font-bold text-[#101C2C]">{selectedPin.title}</div>
              <p className="text-[#101C2C] leading-relaxed">{selectedPin.summary}</p>
              {selectedPin.tags && Object.keys(selectedPin.tags).length > 0 && (
                <div className="rounded bg-white p-2 font-mono text-[11px] text-[#3D566B] max-h-28 overflow-auto">
                  {Object.entries(selectedPin.tags)
                    .slice(0, 8)
                    .map(([k, v]) => `${k}=${v}`)
                    .join(" · ")}
                </div>
              )}
              {selectedPin.source && (
                <div className="text-[11px] font-semibold text-[#3D566B]">
                  Source: {selectedPin.source}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-[#52718A]/40 bg-[#F5F7FA] p-4 text-xs text-[#3D566B]">
              <Label>Click any marker or cluster on the map to inspect OSM tags, coordinates, and telemetry metadata.</Label>
            </div>
          )}

          {categoryFilter==="all" && !loading && !error && <div className="border-t border-[#D5E0E8] pt-3 space-y-1.5 text-xs">
            <div className="font-semibold text-[#101C2C]"><Label>Layer Counts</Label></div>
            <div><Label>OSM Water Infrastructure:</Label> <strong>{osmInfra.length}</strong></div>
            <div><Label>ESP32 Nodes:</Label> <strong>{devices.length}</strong></div>
            <div><Label>Official Gov Stations:</Label> <strong>{govRecords.length}</strong></div>
            <div><Label>Community Reports:</Label> <strong>{reports.length}</strong></div>
          </div>}
        </aside>
      </div>

      {/* OSM × JJM-WQMIS Village Matching Panel */}
      <details className="eco-surface home-area-fields px-4 text-sm">
        <summary><Label>OpenStreetMap × JJM-WQMIS Village Association</Label></summary>
        <p className="text-[#3D566B]">
          <Label>Matched by verified village code or village + district name only. A nearby OSM well is never assumed to be the exact source of a lab sample.</Label>
        </p>
        {categoryFilter==="all" && !error && !loading && <div className="grid gap-3 sm:grid-cols-2 pt-1">
          <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-3">
            <strong><Label>Matched WQMIS Records:</Label></strong> {wqmisCorr.matchedPairs?.length || 0}
          </div>
          <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-3">
            <strong><Label>Unmatched WQMIS Records (shown separately):</Label></strong>{" "}
            {wqmisCorr.unmatchedWqmis?.length || 0}
          </div>
        </div>}
      </details>
    </div>
  );
}
