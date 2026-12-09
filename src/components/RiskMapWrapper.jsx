"use client";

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
        Loading motionless spatial map...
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

export function RiskMapWrapper() {
  const [stations, setStations] = useState([]);
  const [devices, setDevices] = useState([]);
  const [govRecords, setGovRecords] = useState([]);
  const [reports, setReports] = useState([]);
  const [readings, setReadings] = useState([]);
  const [osmInfra, setOsmInfra] = useState([]);
  const [wqmisCorr, setWqmisCorr] = useState({ matchedPairs: [], unmatchedWqmis: [] });

  const [categoryFilter, setCategoryFilter] = useState("all");
  const [districtFilter, setDistrictFilter] = useState("");
  const [selectedPin, setSelectedPin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const cache = useRef(new Map());
  const [refresh, setRefresh] = useState(0);
  const loadMapData = () => {
    cache.current.clear();
    setRefresh(value => value + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    const all = categoryFilter === "all";
    const osm = !["esp32", "gov", "community", "groundwater"].includes(categoryFilter);
    const query = new URLSearchParams({limit:"500"});
    if (districtFilter) query.set("district", districtFilter);
    if (!all && osm) query.set("type", categoryFilter);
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
    if (osm) feeds.push(["infrastructure","/api/osm/infrastructure?"+query,data => {
      setOsmInfra(data.infrastructure || []);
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
          const response = await fetch(url,{signal:controller.signal});
          if (!response.ok) throw Error();
          const data = await response.json();
          if (controller.signal.aborted) return;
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
  }, [categoryFilter, districtFilter, refresh]);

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
          <h1 className="text-2xl font-bold tracking-tight text-[#101C2C]">
            Water Infrastructure &amp; Community Risk Map
          </h1>
          <p className="mt-1 text-sm text-[#3D566B]">
            Combines OpenStreetMap water infrastructure (Overpass API), Official
            Government stations, ESP32 nodes, and generalized community reports.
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
          Refresh Map
        </Button>
      </div>

      <DisclaimerBanner compact />
      <p className="text-sm">Only records with published coordinates appear on the map.</p>

      {loading && (
        <div role="status" className="rounded-lg border border-[#D5E0E8] bg-white px-4 py-2.5 text-xs text-[#3D566B]">
          Loading OpenStreetMap water infrastructure and monitoring layers...
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-700 bg-red-50 px-4 py-2.5 text-xs text-red-900"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            onClick={loadMapData}
            className="border-red-700 bg-white text-red-900 text-xs"
          >
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && osmInfra.length === 0 && (
        <div className="rounded-lg border border-[#D5E0E8] bg-white px-4 py-2.5 text-xs text-[#3D566B]">
          No OpenStreetMap water infrastructure records stored yet. Use Administration → OpenStreetMap Overpass Discovery to fetch and import real features.
        </div>
      )}

      {/* Map Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#D5E0E8] bg-white p-3 text-xs">
        <select
          aria-label="Filter map layer or infrastructure category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5"
        >
          <option value="all">All Layers ({pins.length} pins)</option>
          <option value="groundwater">CGWB groundwater levels</option>
          <option value="esp32">ESP32 IoT Nodes</option>
          <option value="gov">Official Gov Stations</option>
          <option value="community">Community Concern Areas</option>
          {OSM_INFRA_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              OSM: {c.label}
            </option>
          ))}
        </select>

        <input
          placeholder="Filter by District (e.g. Dakshina Kannada)"
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
          className="rounded border border-[#C6D5E0] bg-white px-2.5 py-1.5 min-w-[220px]"
        />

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
            <span>Feature Details</span>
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
              Click any marker or cluster on the map to inspect OSM tags, coordinates,
              and telemetry metadata.
            </div>
          )}

          <div className="border-t border-[#D5E0E8] pt-3 space-y-1.5 text-xs">
            <div className="font-semibold text-[#101C2C]">Layer Counts</div>
            <div>OSM Water Infrastructure: <strong>{osmInfra.length}</strong></div>
            <div>ESP32 Nodes: <strong>{devices.length}</strong></div>
            <div>Official Gov Stations: <strong>{govRecords.length}</strong></div>
            <div>Community Reports: <strong>{reports.length}</strong></div>
          </div>
        </aside>
      </div>

      {/* OSM × JJM-WQMIS Village Matching Panel */}
      <section className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-2 text-xs">
        <h2 className="text-sm font-bold text-[#101C2C]">
          OpenStreetMap × JJM-WQMIS Village Association
        </h2>
        <p className="text-[#3D566B]">
          Matched by verified village code or village + district name only. A nearby
          OSM well is never assumed to be the exact source of a lab sample.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 pt-1">
          <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-3">
            <strong>Matched WQMIS Records:</strong> {wqmisCorr.matchedPairs?.length || 0}
          </div>
          <div className="rounded border border-[#D5E0E8] bg-[#F5F7FA] p-3">
            <strong>Unmatched WQMIS Records (shown separately):</strong>{" "}
            {wqmisCorr.unmatchedWqmis?.length || 0}
          </div>
        </div>
      </section>
    </div>
  );
}
