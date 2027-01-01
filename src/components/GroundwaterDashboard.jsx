"use client";
import {Label,useLanguage} from "@/context/LanguageContext";
import {isReleased} from "@/lib/citizenAvailability";

import { useState } from "react";
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from "recharts";
import { canonicalDistrict } from "@/lib/karnatakaScope";
import { displayCount, panel, SourceNote } from "./ReleaseLayout";

const ALL = "";

const datePoint = (date, value) => ({ time: Date.parse(`${date.slice(0, 10)}T00:00:00Z`), value });
const districtLabel = (station) => canonicalDistrict(station?.district) || "District unavailable";

const selectClass = "eco-select";

function ObservationChart({ points, unit, title }) {
  const kn=useLanguage().lang==="kn";
  const dateLabel = value => new Date(value).toLocaleDateString(kn?"kn-IN":"en-IN",{month:"short",year:"numeric",day:"numeric",timeZone:"UTC"});
  const day=kn?"ಅಳತೆಯ ದಿನಾಂಕ":"Observation date";
  return (
    <figure className="eco-figure">
      <figcaption className="mb-2 font-semibold">{title}{unit ? ` (${unit})` : ""}</figcaption>
      {points.length === 0 ? <p className="text-sm"><Label>No reported values for this selection.</Label></p> : (
        <div className="h-64" role="group" aria-label={title}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <ScatterChart margin={{ right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="time" name={day} type="number" domain={["dataMin - 86400000", "dataMax + 86400000"]} tickFormatter={dateLabel} minTickGap={35} />
              <YAxis dataKey="value" name={kn?"ಅಳತೆ":"Reading"} unit={` ${unit}`} type="number" domain={["auto", "auto"]} width={76} />
              <Tooltip wrapperClassName="eco-chart-tooltip" formatter={(value, name) => name === day ? dateLabel(value) : `${value} ${unit}`} />
              <Scatter data={points} fill="#246b57" />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      )}
    </figure>
  );
}

function annualStationMeans(rows, month) {
  const years = new Map();
  for (const row of rows) {
    if (row.observed_at.slice(5, 7) !== month) continue;
    const year = row.observed_at.slice(0, 4);
    if (!years.has(year)) years.set(year, new Map());
    const stations = years.get(year);
    const key = row.station.id;
    const [sum, count] = stations.get(key) || [0, 0];
    stations.set(key, [sum + row.measured_value, count + 1]);
  }
  return [...years].sort(([a], [b]) => a.localeCompare(b)).map(([year, stations]) => ({
    year,
    stations: stations.size,
    metres: Number(([...stations.values()].reduce((sum, [total, count]) => sum + total / count, 0) / stations.size).toFixed(2)),
  }));
}

function preferredStation(stations, selected, rows) {
  if (stations.has(selected)) return selected;
  const counts = new Map();
  for (const { station } of rows) counts.set(station.id, (counts.get(station.id) || 0) + 1);
  return [...counts].sort(([, a], [, b]) => b - a)[0]?.[0] || ALL;
}

function GroundwaterCharts({ data, type, stationId, onStationChange }) {
  const kn=useLanguage().lang==="kn";
  const [levelStation, setLevelStation] = useState(ALL);
  const [qualityStation, setQualityStation] = useState(ALL);
  const [parameter, setParameter] = useState(ALL);
  const [month, setMonth] = useState("01");
  const showLevels = type !== "quality";
  const showQuality = type !== "levels";
  const level = (data.levels || []).filter((row) => row.station && row.observed_at && row.unit === "m" && Number.isFinite(row.measured_value));
  const quality = (data.quality || []).filter((row) => row.station && row.sample_collection_date);
  const stations = new Map(([...(showLevels ? level : []), ...(showQuality ? quality : [])]).map(({ station }) => [station.id, station]));
  const districts = new Map();
  for (const station of stations.values()) {
    const district = districtLabel(station);
    districts.set(district, (districts.get(district) || 0) + 1);
  }
  const districtLevels = level;
  const districtQuality = quality;
  const levelStations = new Map(districtLevels.map(({ station }) => [station.id, station]));
  const qualityStations = new Map(districtQuality.map(({ station }) => [station.id, station]));
  const activeLevelStation = preferredStation(levelStations, stationId || levelStation, districtLevels);
  const activeQualityStation = preferredStation(qualityStations, stationId || qualityStation, districtQuality);
  const stationQuality = districtQuality.filter((row) => row.station.id === activeQualityStation);
  const choices = new Map(stationQuality.flatMap((row) => row.parameters.filter(p=>p.unit?.trim() && Number.isFinite(p.measured_value)).map((p) =>
    [JSON.stringify([p.parameter_name, p.unit]), p.unit]
  )));
  const selected = choices.has(parameter) ? parameter : [...choices.keys()].find((key) => JSON.parse(key)[0] === "pH") || choices.keys().next().value || ALL;
  const points = stationQuality.flatMap((row) => row.parameters.filter((p) =>
    JSON.stringify([p.parameter_name, p.unit]) === selected && Number.isFinite(p.measured_value)
  ).map((p) => datePoint(row.sample_collection_date, p.measured_value)));
  const annual = annualStationMeans(districtLevels, month);
  const totalLabel=value=>value!=null ? displayCount(value) :
    data.recent && !data.countsFailed ? (kn?"ಲೆಕ್ಕ ಹಾಕಲಾಗುತ್ತಿದೆ…":"Counting…") : (kn?"ಲಭ್ಯವಿಲ್ಲ":"Unavailable");

  return (
    <>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        {showLevels && <div className="eco-figure">
          <dt className="text-sm text-[#50665c]"><Label>Level observations</Label></dt>
          <dd className="eco-metric-number">{totalLabel(data.levelTotal)}</dd>
        </div>}
        {showQuality && <div className="eco-figure"><dt className="text-sm text-[#50665c]"><Label>Chemistry samples</Label></dt><dd className="eco-metric-number">{totalLabel(data.qualityTotal)}</dd></div>}
      </dl>
      {(data.recent || data.levelTotal > level.length || data.qualityTotal > quality.length) &&
        <p className="mt-2 text-sm"><Label>Charts and station counts show the most recent records returned for this view.</Label></p>}
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {showLevels && <div className="min-w-0">
          <label className="mb-2 block text-sm"><Label>Level monitoring station</Label>
            <select className={selectClass} value={activeLevelStation} onChange={(event) => {setLevelStation(event.target.value); onStationChange?.(event.target.value);}}>
              {!levelStations.size && <option value={ALL}><Label>No stations available</Label></option>}
              {[...levelStations].map(([key, s]) => <option value={key} key={key}>{s.station_name} · {districtLabel(s)}</option>)}
            </select>
          </label>
          <ObservationChart title={kn?"ಅಂತರ್ಜಲ ಮಟ್ಟದ ಬದಲಾವಣೆ":"Groundwater level trend"} unit="m" points={districtLevels.filter((row) => row.station.id === activeLevelStation)
            .map((row) => datePoint(row.observed_at, row.measured_value))} />
        </div>}
        {showQuality && <div className="min-w-0">
          <div className="eco-filter-row mb-2">
            <label><Label>Chemistry monitoring station</Label>
              <select className={selectClass} value={activeQualityStation} onChange={(event) => {setQualityStation(event.target.value); onStationChange?.(event.target.value);}}>
                {!qualityStations.size && <option value={ALL}><Label>No stations available</Label></option>}
                {[...qualityStations].map(([key, s]) => <option value={key} key={key}>{s.station_name} · {districtLabel(s)}</option>)}
              </select>
            </label>
            <label><Label>Parameter</Label>
              <select className={selectClass} value={selected} onChange={(event) => setParameter(event.target.value)}>
                {!choices.size && <option value={ALL}><Label>No parameters available</Label></option>}
                {[...choices.keys()].sort().map((key) => <option value={key} key={key}><Label>{JSON.parse(key)[0]}</Label> · {JSON.parse(key)[1]}</option>)}
              </select>
            </label>
          </div>
          <ObservationChart title={kn?"ಅಂತರ್ಜಲದ ರಾಸಾಯನಿಕ ಅಳತೆಗಳು":"Groundwater chemistry trend"} unit={choices.get(selected)} points={points} />
        </div>}
        {showLevels && <figure className="eco-figure">
          <figcaption className="font-semibold"><Label>Historical groundwater levels by district and month</Label></figcaption>
          <p className="text-sm"><Label>Each year averages station means for the selected month. Station coverage can change.</Label></p>
          <label className="my-2 block text-sm"><Label>Comparison month</Label>
            <select className={selectClass} value={month} onChange={(event) => setMonth(event.target.value)}>
              {Array.from({ length: 12 }, (_, i) => <option key={i} value={String(i + 1).padStart(2, "0")}>
                {new Intl.DateTimeFormat(kn?"kn-IN":"en", { month: "long", timeZone: "UTC" }).format(Date.UTC(2000, i, 1))}
              </option>)}
            </select>
          </label>
          {!annual.length ? <p className="text-sm"><Label>No observations in this month for the current district selection.</Label></p> : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={annual}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="year" />
                  <YAxis unit=" m" />
                  <Tooltip wrapperClassName="eco-chart-tooltip" labelFormatter={(year, items) => `${year} · ${items[0]?.payload.stations ?? "—"} ${kn?"ಕೇಂದ್ರಗಳು":"stations"}`} />
                  <Bar dataKey="metres" name={kn?"ಸರಾಸರಿ ಮಟ್ಟ (m)":"Mean level (m)"} fill="#246b57" />
                </BarChart>
              </ResponsiveContainer>
              <span className="sr-only">{annual.map((row) => `${row.year}: ${row.metres} m from ${row.stations} stations`).join("; ")}</span>
            </div>
          )}
        </figure>}
        <section className="eco-figure" aria-label="Monitoring station distribution">
          <h3 className="font-semibold"><Label>Monitoring station distribution</Label></h3>
          {districts.size ? (
            <ul className="mt-2 space-y-1 text-sm">
              {[...districts].sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => (
                <li key={name} className="grid grid-cols-[1fr_minmax(3rem,6rem)_2rem] items-center gap-2 border-b border-[#D5E0E8] pb-1">
                  <span>{name}</span>
                  <meter aria-hidden="true" className="w-full" value={count} min={0} max={Math.max(...districts.values())} />
                  <span className="text-right">{count}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm"><Label>No published stations in the imported view.</Label></p>}
        </section>
      </div>
    </>
  );
}

export function GroundwaterDashboard({ data, state, type, stationId, onStationChange }) {
  const kn=useLanguage().lang==="kn";
  return (
    <section aria-label={kn?"ಸರ್ಕಾರಿ ಅಂತರ್ಜಲ ಮಾಪನ":"Government groundwater monitoring"} className={panel}>
      <h2 className="eco-card-title"><Label>Groundwater observations</Label></h2>
      {state.status === "loading" && <div className="eco-loading" role="status"><p><Label>Loading stored groundwater observations…</Label></p><span aria-hidden="true" /></div>}
      {state.error && <p role="alert" className="mt-2 text-sm text-red-800">{state.error}</p>}
      {data && <>
        <div className="flex flex-wrap gap-x-5">
          {type !== "quality" && (data.sources.level.resources || [data.sources.level]).map(r=><SourceNote key={r.link} link={r.link} label={r.title || "Level dataset"}/>)}
          {type !== "levels" && <SourceNote link={data.sources.quality.link} label="Chemistry dataset" />}
        </div>
        {type !== "quality" && data.levels === null && <p role="alert" className="text-sm text-red-800"><Label>Level observations could not be loaded.</Label></p>}
        {type !== "levels" && data.quality === null && <p role="alert" className="text-sm text-red-800"><Label>Chemistry observations could not be loaded.</Label></p>}
        <GroundwaterCharts data={data} type={type} stationId={stationId} onStationChange={onStationChange} />
      </>}
      {isReleased("resourceAssessment") && <div className="mt-4 border-t border-[#D5E0E8] pt-3">
        <h3 className="font-semibold">Groundwater resource availability</h3>
        <p className="text-sm">No resource assessment data has been imported.</p>
      </div>}
    </section>
  );
}
