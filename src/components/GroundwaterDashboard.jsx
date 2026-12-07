"use client";

import { useState } from "react";
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from "recharts";
import { formatLocalDateTime } from "@/lib/format";

const ALL = "";
const dateLabel = (value) => new Date(value).toISOString().slice(0, 10);
const datePoint = (date, value) => ({ time: Date.parse(`${date.slice(0, 10)}T00:00:00Z`), value });
const districtLabel = (station) => station?.district || "District unavailable";

const selectClass = "mt-1 block max-w-full rounded-md border border-[#A5B9C9] bg-white px-2 py-1.5";

function ObservationChart({ points, unit, title }) {
  return (
    <figure className="min-w-0 rounded-md border border-[#D5E0E8] p-3">
      <figcaption className="mb-2 font-semibold">{title}{unit ? ` (${unit})` : ""}</figcaption>
      {points.length === 0 ? <p className="text-sm">No reported values for this selection.</p> : (
        <div className="h-64" role="group" aria-label={title}>
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="time" name="Observation date" type="number" domain={["dataMin - 86400000", "dataMax + 86400000"]} tickFormatter={dateLabel} minTickGap={35} />
              <YAxis dataKey="value" name="Reading" unit={` ${unit}`} type="number" domain={["auto", "auto"]} width={76} />
              <Tooltip formatter={(value, name) => name === "Observation date" ? dateLabel(value) : `${value} ${unit}`} />
              <Scatter data={points} fill="#087D83" />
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

function GroundwaterCharts({ data }) {
  const [area, setArea] = useState(ALL);
  const [levelStation, setLevelStation] = useState(ALL);
  const [qualityStation, setQualityStation] = useState(ALL);
  const [parameter, setParameter] = useState(ALL);
  const [month, setMonth] = useState("01");
  const level = (data.levels || []).filter((row) => row.station);
  const quality = (data.quality || []).filter((row) => row.station && row.sample_collection_date);
  const stations = new Map([...level, ...quality].map(({ station }) => [station.id, station]));
  const districts = new Map();
  for (const station of stations.values()) {
    const district = districtLabel(station);
    districts.set(district, (districts.get(district) || 0) + 1);
  }
  const byDistrict = (row) => !area || districtLabel(row.station) === area;
  const districtLevels = level.filter(byDistrict);
  const districtQuality = quality.filter(byDistrict);
  const levelStations = new Map(districtLevels.map(({ station }) => [station.id, station]));
  const qualityStations = new Map(districtQuality.map(({ station }) => [station.id, station]));
  const activeLevelStation = preferredStation(levelStations, levelStation, districtLevels);
  const activeQualityStation = preferredStation(qualityStations, qualityStation, districtQuality);
  const stationQuality = districtQuality.filter((row) => row.station.id === activeQualityStation);
  const choices = new Map(stationQuality.flatMap((row) => row.parameters.map((p) =>
    [JSON.stringify([p.parameter_name, p.unit]), p.unit]
  )));
  const selected = choices.has(parameter) ? parameter : [...choices.keys()].find((key) => JSON.parse(key)[0] === "pH") || choices.keys().next().value || ALL;
  const points = stationQuality.flatMap((row) => row.parameters.filter((p) =>
    JSON.stringify([p.parameter_name, p.unit]) === selected && Number.isFinite(p.measured_value)
  ).map((p) => datePoint(row.sample_collection_date, p.measured_value)));
  const annual = annualStationMeans(districtLevels, month);

  return (
    <>
      <div className="mt-3 flex flex-wrap gap-4 text-sm">
        <label>District
          <select value={area} onChange={(event) => setArea(event.target.value)} className={selectClass}>
            <option value={ALL}>All imported districts</option>
            {[...districts.keys()].sort().map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <p className="self-end">{data.levelTotal ?? "Unavailable"} level observations · {data.qualityTotal ?? "Unavailable"} chemistry samples</p>
      </div>
      {(data.levelTotal > level.length || data.qualityTotal > quality.length) &&
        <p className="mt-2 text-sm">Charts and station counts show the most recent records returned for this view.</p>}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <label className="mb-2 block text-sm">Level monitoring station
            <select className={selectClass} value={activeLevelStation} onChange={(event) => setLevelStation(event.target.value)}>
              {!levelStations.size && <option value={ALL}>No stations available</option>}
              {[...levelStations].map(([key, s]) => <option value={key} key={key}>{s.station_name} · {districtLabel(s)}</option>)}
            </select>
          </label>
          <ObservationChart title="Groundwater level trend" unit="m" points={districtLevels.filter((row) => row.station.id === activeLevelStation)
            .map((row) => datePoint(row.observed_at, row.measured_value))} />
        </div>
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap gap-3 text-sm">
            <label>Chemistry monitoring station
              <select className={selectClass} value={activeQualityStation} onChange={(event) => setQualityStation(event.target.value)}>
                {!qualityStations.size && <option value={ALL}>No stations available</option>}
                {[...qualityStations].map(([key, s]) => <option value={key} key={key}>{s.station_name} · {districtLabel(s)}</option>)}
              </select>
            </label>
            <label>Parameter
              <select className={selectClass} value={selected} onChange={(event) => setParameter(event.target.value)}>
                {!choices.size && <option value={ALL}>No parameters available</option>}
                {[...choices.keys()].sort().map((key) => <option value={key} key={key}>{JSON.parse(key).join(" · ")}</option>)}
              </select>
            </label>
          </div>
          <ObservationChart title="Groundwater chemistry trend" unit={choices.get(selected)} points={points} />
        </div>
        <figure className="min-w-0 rounded-md border border-[#D5E0E8] p-3">
          <figcaption className="font-semibold">Historical groundwater levels by district and month</figcaption>
          <p className="text-sm">Each year averages station means for the selected month. Station coverage can change.</p>
          <label className="my-2 block text-sm">Comparison month
            <select className={selectClass} value={month} onChange={(event) => setMonth(event.target.value)}>
              {Array.from({ length: 12 }, (_, i) => <option key={i} value={String(i + 1).padStart(2, "0")}>
                {new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(Date.UTC(2000, i, 1))}
              </option>)}
            </select>
          </label>
          {!annual.length ? <p className="text-sm">No observations in this month for the current district selection.</p> : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={annual}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="year" />
                  <YAxis unit=" m" />
                  <Tooltip labelFormatter={(year, items) => `${year} · ${items[0]?.payload.stations ?? "—"} stations`} />
                  <Bar dataKey="metres" name="Mean level (m)" fill="#087D83" />
                </BarChart>
              </ResponsiveContainer>
              <span className="sr-only">{annual.map((row) => `${row.year}: ${row.metres} m from ${row.stations} stations`).join("; ")}</span>
            </div>
          )}
        </figure>
        <section className="rounded-md border border-[#D5E0E8] p-3" aria-label="Monitoring station distribution">
          <h3 className="font-semibold">Monitoring station distribution</h3>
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
          ) : <p className="text-sm">No published stations in the imported view.</p>}
        </section>
      </div>
    </>
  );
}

export function GroundwaterDashboard({ data, state }) {
  return (
    <section aria-label="Government groundwater monitoring" className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
      <h2 className="text-lg font-bold text-[#101C2C]">Government groundwater monitoring</h2>
      <p className="text-sm text-[#3D566B]">Historical Karnataka pilot from CGWB via the National Water Data Portal.</p>
      {state.status === "loading" && <p role="status" className="mt-2 text-sm">Loading stored groundwater observations…</p>}
      {state.error && <p role="alert" className="mt-2 text-sm text-red-800">{state.error}</p>}
      {data && <>
        <p className="mt-2 text-sm">
          <a className="underline" href={data.sources.level.link}>Level dataset</a>{" · "}
          <a className="underline" href={data.sources.quality.link}>Chemistry dataset</a>{" · "}
          {data.lastSync ? `Last data sync ${formatLocalDateTime(data.lastSync)}` : "Sync date unavailable"}
        </p>
        {data.levels === null && <p role="alert" className="text-sm text-red-800">Level observations could not be loaded.</p>}
        {data.quality === null && <p role="alert" className="text-sm text-red-800">Chemistry observations could not be loaded.</p>}
        <GroundwaterCharts data={data} />
      </>}
      <div className="mt-4 border-t border-[#D5E0E8] pt-3">
        <h3 className="font-semibold">Groundwater resource availability</h3>
        <p className="text-sm">No resource assessment data has been imported.</p>
      </div>
    </section>
  );
}
