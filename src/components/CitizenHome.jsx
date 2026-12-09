"use client";
import { reservoirSites } from "@/data/reservoirSites";
import { inKarnataka } from "@/lib/karnatakaScope";
import { distanceKm } from "@/lib/citizenWater";
import EcoGeneChat from "./EcoGeneChat";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import {
  point,
  stationsFor,
  latestParameter,
  statusText,
  samplePlace,
} from "@/lib/citizenWater";

const MapView = dynamic(
  () => import("./RiskMapInner").then((m) => m.RiskMapInner),
  { ssr: false },
);
const names = (rows) => [...new Set(rows.filter(Boolean))].sort();
const layers = [
  ["quality", "Water quality", "ನೀರಿನ ಗುಣಮಟ್ಟ"],
  ["levels", "Groundwater", "ಅಂತರ್ಜಲ"],
  ["rain", "Rainfall", "ಮಳೆ"],
  ["reservoir", "Reservoirs", "ಜಲಾಶಯಗಳು"],
  ["infra", "Rivers and water infrastructure", "ನದಿಗಳು ಮತ್ತು ನೀರಿನ ಮೂಲಸೌಕರ್ಯ"],
];

function useFeed(path, samples = false) {
  const [result, setResult] = useState({});
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    async function load() {
      async function get(url) {
        const res = await fetch(url, { signal: controller.signal, cache: url.startsWith("/api/groundwater") ? (attempt ? "reload" : "default") : "no-store" });
        if (!res.ok) throw new Error();
        return res.json();
      }
      const data = await get(path);
      if (samples) {
        const total = data.total;
        for (let page = 2; (page - 1) * 100 < total; page++) {
          const next = await get(path + "&page=" + page);
          if (!next.samples.length) break;
          data.samples.push(...next.samples);
        }
        data.samples = [
          ...new Map(data.samples.map((s) => [s.id, s])).values(),
        ];
        if (data.samples.length < total) throw new Error();
      }
      if (!controller.signal.aborted) setResult({ path, data, checked: Date.now() });
    }
    const interval = 5 * 60 * 1000;
    let running = false;
    let lastStarted = 0;
    async function refresh() {
      if (running) return;
      running = true;
      lastStarted = Date.now();
      try {
        await load();
      } catch {
        if (!controller.signal.aborted) setResult(previous => ({
          ...(previous.path === path ? previous : {}), path, error: true
        }));
      } finally {
        running = false;
      }
    }
    function checkVisible() {
      if (!document.hidden && Date.now() - lastStarted >= interval) refresh();
    }
    const initial = window.setTimeout(refresh, 0);
    const timer = window.setInterval(checkVisible, interval);
    document.addEventListener("visibilitychange", checkVisible);
    return () => {
      window.clearTimeout(initial);
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", checkVisible);
    };
  }, [path, attempt, samples]);
  return {
    ...(result.path === path ? result : {}),
    retry: () => retry((n) => n + 1),
  };
}

function Reading({ p, kn }) {
  const lang = kn ? 1 : 0;
  const label = (en, ka) => (kn ? ka : en);
  const status = (statusText[p.result_status] || statusText.unknown)[lang];
  const ph = p.parameter_name.toLowerCase() === "ph";
  return (
    <div className="cit-reading">
      <strong>
        {p.parameter_name} · {p.measured_value ?? "—"} {p.unit}
      </strong>
      <span>{status}</span>
      <small>
        {ph
          ? label("Reference range", "ಉಲ್ಲೇಖ ವ್ಯಾಪ್ತಿ")
          : label("Acceptable / permissible", "ಸ್ವೀಕಾರಾರ್ಹ / ಅನುಮತಿಸಲಾದ")}{" "}
        · {p.acceptable_limit ?? "—"} {ph ? "–" : "/"}{" "}
        {p.permissible_limit ?? "—"} {p.unit}
      </small>
    </div>
  );
}

function FeedState({ feed, kn }) {
  if (feed.data && !feed.error) return <p className="text-sm">
    {kn ? "ಪ್ರಕಟಿತ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿದ ಸಮಯ" : "Published records checked"} ·{" "}
    <time dateTime={new Date(feed.checked).toISOString()}>{new Intl.DateTimeFormat(kn ? "kn-IN" : "en-IN", {dateStyle:"medium",timeStyle:"short"}).format(feed.checked)}</time>
  </p>;
  if (feed.error)
    return (
      <p role="alert">
        {feed.data ? (kn ? "ನವೀಕರಣ ಲಭ್ಯವಾಗಲಿಲ್ಲ. ಹಿಂದೆ ಪಡೆದ ದಾಖಲೆಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ." : "Update unavailable. Showing the last records retrieved.")
          : (kn ? "ಮಾಹಿತಿಯನ್ನು ಪಡೆಯಲಾಗಲಿಲ್ಲ." : "Could not load this source.")}{" "}
        <button onClick={feed.retry}>
          {kn ? "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ" : "Try again"}
        </button>
      </p>
    );
  return (
    <p role="status">
      {kn ? "ಮಾಹಿತಿ ಪಡೆಯಲಾಗುತ್ತಿದೆ…" : "Loading published records…"}
    </p>
  );
}

export function CitizenHome({ districts }) {
  const { lang } = useLanguage(),
    kn = lang === "kn";
  const t = (en, ka) => (kn ? ka : en);
  const [district, D] = useState(""),
    [block, B] = useState(""),
    [village, V] = useState("");
  const [gps, G] = useState(null),
    [gpsState, GS] = useState(""),
    [layer, L] = useState("levels"),
    [selected, P] = useState(null);
  const [search, setSearch] = useState("");
  const [question, Q] = useState(""),
    [asked, A] = useState("");
  const suffix = "?district=" + encodeURIComponent(district);
  const water = useFeed(
    district ? "/api/water-quality/samples" + suffix + "&limit=100" : null,
    true,
  );
  const ground = useFeed(
    gps ? "/api/groundwater" : district ? "/api/groundwater" + suffix :
      layer === "quality" ? "/api/groundwater?dataset=quality" :
      layer === "levels" ? "/api/groundwater?dataset=level" : null,
  );
  const osm = useFeed(["reservoir","infra"].includes(layer) ? "/api/osm/infrastructure" + suffix : null);
  const localImports = process.env.NODE_ENV === "development" && district;
  const flagged = useFeed(localImports ? "/api/water-quality/samples"+suffix+"&report=local-wq2" : null);
  const alerts = useFeed("/api/alerts?limit=3");
  const rows = water.data?.samples || [];
  const blocks = names(rows.map((s) => s.locations.block));
  const inBlock = rows.filter((s) => !block || s.locations.block === block);
  const villages = names(
    inBlock.map((s) => s.locations.village || s.locations.gram_panchayat),
  );
  const local = inBlock
    .filter(
      (s) =>
        !village ||
        (s.locations.village || s.locations.gram_panchayat) === village,
    )
    .sort((a, b) =>
      String(b.sample_tested_date).localeCompare(String(a.sample_tested_date)),
    );
  const stations = useMemo(() => stationsFor(ground.data, gps), [ground.data, gps]);
  const selectMapPin = useCallback(pin => P(pin.id), []);
  const context = [village, block, district].filter(Boolean).join(" · ");
  const stationPins = useMemo(() => stations
    .filter((s) => s.coords && inKarnataka(s, district) && s[layer]?.length)
    .map((s) => ({
      id: s.id,
      lat: s.coords[0],
      lng: s.coords[1],
      title: s.station_name,
      strokeColor: "#12463d",
      fillColor: layer === "quality" ? "#9d5417" : "#166384",
      get detail() {return [s.district, s.block, s[layer][0].day, ...(layer === "quality"
        ? (s.quality[0].parameters || []).filter(p => p.measured_value != null).map(p => [p.parameter_name,p.measured_value,p.unit].filter(v => v != null).join(" "))
        : [[s.levels[0].measured_value,s.levels[0].unit].filter(v => v != null).join(" ")])].filter(Boolean).join(" · ");},
      source: "CGWB / NWDP",
    })), [stations, district, layer]);
  const infrastructure = (osm.data?.infrastructure || [])
    .filter(
      (r) =>
        inKarnataka(r,district) && point(r) && (!gps || distanceKm(gps,point(r)) <= 25) &&
        (layer === "reservoir"
          ? r.infrastructure_type === "reservoir"
          : r.infrastructure_type !== "reservoir"),
    )
    .map((r) => ({
      id: r.id,
      lat: Number(r.latitude),
      lng: Number(r.longitude),
      title: r.name || r.infrastructure_type,
      detail: [r.infrastructure_type,r.district,r.retrieved_at].filter(Boolean).join(" · "),
      source: "OpenStreetMap",
      strokeColor: "#22496b",
      fillColor: "#4381aa",
    }));
  const registered = reservoirSites.filter(site => (!district || site.district === district) &&
    (!gps || distanceKm(gps,[site.lat,site.lng]) <= 25)).map(site => ({
      ...site, id: "register-" + site.title, detail: site.district, strokeColor:"#22496b", fillColor:"#4381aa"
    }));
  const pins =
    layer === "rain"
      ? []
      : layer === "reservoir" || layer === "infra"
        ? (layer === "reservoir" ? [...registered, ...infrastructure.filter(pin => !registered.some(site => site.title === pin.title))] : [...infrastructure, ...registered.filter(site => !infrastructure.some(pin => pin.title === site.title))])
        : stationPins;
  const active = pins.find((p) => p.id === selected);
  const missing = t(
    "No published observation available for this selection.",
    "ಈ ಆಯ್ಕೆಗೆ ಪ್ರಕಟಿತ ವೀಕ್ಷಣೆ ಲಭ್ಯವಿಲ್ಲ.",
  );
  const caveat = t(
    "These measurements describe the sampled site. A household water test is needed to assess your own supply.",
    "ಈ ಅಳತೆಗಳು ಮಾದರಿ ಪಡೆದ ಸ್ಥಳಕ್ಕೆ ಸಂಬಂಧಿಸಿವೆ. ನಿಮ್ಮ ಮನೆಯ ನೀರನ್ನು ಪರಿಶೀಲಿಸಲು ಪ್ರತ್ಯೇಕ ಪರೀಕ್ಷೆ ಅಗತ್ಯ.",
  );
  function choose(d) {
    setSearch("");
    D(d);
    B("");
    V("");
    G(null);
    GS("");
    P(null);
    A("");
  }
  const locations = new Map();
  for (const name of districts) locations.set(name, { district: name });
  for (const row of rows) {
    const area = row.locations;
    const locality = area.village || area.gram_panchayat;
    if (area.block)
      locations.set([area.block, district].join(" · "), {
        district,
        block: area.block,
      });
    if (locality)
      locations.set(
        [locality, area.block, district].filter(Boolean).join(" · "),
        { district, block: area.block, village: locality },
      );
  }
  const matches = search.trim()
    ? [...locations]
        .filter(([name]) =>
          name.toLowerCase().includes(search.trim().toLowerCase()),
        )
        .slice(0, 10)
    : [];
  function locate() {
    if (!navigator.geolocation) {
      GS("error");
      return;
    }
    GS("loading");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        choose("");
        G([coords.latitude, coords.longitude]);
        GS("ok");
      },
      () => GS("error"),
      { timeout: 10000, maximumAge: 0 },
    );
  }
  const recent = latestParameter(local, /fluoride/i);
  function answer(q) {
    if (/safe|drink|health|potable|ಸುರಕ್ಷಿತ|ಕುಡಿಯ/i.test(q)) return caveat;
    if (/tds|ಟಿಡಿಎಸ್/i.test(q) && !/reading|latest|level|ಅಳತೆ|ಮಟ್ಟ/i.test(q))
      return (
        t(
          "TDS means total dissolved solids. It measures dissolved material in a sample.",
          "TDS ಎಂದರೆ ಒಟ್ಟು ಕರಗಿದ ಘನವಸ್ತುಗಳು. ಇದು ಮಾದರಿಯಲ್ಲಿ ಕರಗಿರುವ ವಸ್ತುಗಳ ಪ್ರಮಾಣ.",
        ) + " · BIS IS 10500"
      );
    if (/ground|ಅಂತರ್ಜಲ/i.test(q))
      return (
        <StationList
          stations={stations.slice(0, 1)}
          t={t}
          missing={
            ground.data
              ? missing
              : t("Station data unavailable.", "ಕೇಂದ್ರದ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ.")
          }
        />
      );
    if (/nitrate|arsenic|chloride|iron|turbidity|pH|tds/i.test(q)) {
      const term = q.match(
        /nitrate|arsenic|chloride|iron|turbidity|pH|tds/i,
      )[0];
      const found = latestParameter(local, new RegExp("^" + term + "$", "i"));
      return found ? (
        <>
          <p>
            {samplePlace(found.sample)} · WQMIS ·{" "}
            {found.sample.sample_tested_date}
          </p>
          <Reading p={found.parameter} kn={kn} />
        </>
      ) : (
        missing
      );
    }
    const match = /fluoride|ಫ್ಲೋರೈಡ್/i.test(q)
      ? recent
      : /village|this report|my area|ಗ್ರಾಮ|ವರದಿ/i.test(q)
        ? latestParameter(local, /.*/)
        : null;
    if (!match)
      return t(
        "I have no matching published reading to explain. Choose a district or ask about TDS.",
        "ವಿವರಿಸಲು ಹೊಂದುವ ಪ್ರಕಟಿತ ಅಳತೆ ಲಭ್ಯವಿಲ್ಲ. ಜಿಲ್ಲೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ TDS ಕುರಿತು ಕೇಳಿ.",
      );
    return (
      <>
        <p>
          {samplePlace(match.sample)} · WQMIS ·{" "}
          {match.sample.sample_tested_date}
        </p>
        <Reading p={match.parameter} kn={kn} />
      </>
    );
  }
  return (
    <div className="citizen" lang={kn ? "kn" : "en"}>
      <header className="eco-hero no-print">
        <div className="eco-hero-copy">
          <p className="eco-hero-period">
            {t(
              "Karnataka · Public water information",
              "ಕರ್ನಾಟಕ · ಸಾರ್ವಜನಿಕ ನೀರಿನ ಮಾಹಿತಿ",
            )}
          </p>
          <h1>{t("Water in your area", "ನಿಮ್ಮ ಪ್ರದೇಶದ ನೀರು")}</h1>
          <p className="eco-hero-description">
            {t(
              "Find local test results, explore monitoring stations and report a water problem.",
              "ಸ್ಥಳೀಯ ಪರೀಕ್ಷಾ ಫಲಿತಾಂಶಗಳನ್ನು ಹುಡುಕಿ, ವೀಕ್ಷಣಾ ಕೇಂದ್ರಗಳನ್ನು ನೋಡಿ ಮತ್ತು ನೀರಿನ ಸಮಸ್ಯೆಯನ್ನು ತಿಳಿಸಿ.",
            )}
          </p>
          <div className="eco-hero-actions">
            <a className="eco-action eco-action-primary" href="#area">
              {t("Check water in my area", "ನನ್ನ ಪ್ರದೇಶದ ನೀರನ್ನು ಪರಿಶೀಲಿಸಿ")}
            </a>
            <Link href="/research" className="eco-action eco-action-secondary">
              {t("Data & Research", "ದತ್ತಾಂಶ ಮತ್ತು ಸಂಶೋಧನೆ")}
            </Link>
          </div>
        </div>
      </header>
      <section id="area" className="cit-panel no-print">
        <h2>{t("Find a location", "ಸ್ಥಳ ಹುಡುಕಿ")}</h2>
        <label>
          {t(
            "Search districts or published places",
            "ಜಿಲ್ಲೆ ಅಥವಾ ಪ್ರಕಟಿತ ಸ್ಥಳ ಹುಡುಕಿ",
          )}
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search by name", "ಹೆಸರಿನಿಂದ ಹುಡುಕಿ")}
          />
        </label>
        {search && (
          <div role="group" aria-label={t("Matching places", "ಹೊಂದುವ ಸ್ಥಳಗಳು")}>
            {matches.length ? (
              matches.map(([name, area]) => (
                <button
                  type="button"
                  key={name}
                  onClick={() => {
                    choose(area.district);
                    B(area.block || "");
                    V(area.village || "");
                  }}
                >
                  {name}
                </button>
              ))
            ) : (
              <p>
                {t(
                  "No match. Select a district to search its published localities.",
                  "ಹೊಂದುವ ಸ್ಥಳ ಸಿಗಲಿಲ್ಲ. ಪ್ರಕಟಿತ ಗ್ರಾಮಗಳನ್ನು ಹುಡುಕಲು ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ.",
                )}
              </p>
            )}
          </div>
        )}
        <div className="cit-fields">
          <label>
            {t("District", "ಜಿಲ್ಲೆ")}
            <select
              aria-label={t("District", "ಜಿಲ್ಲೆ")}
              value={district}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">
                {t("Choose a district", "ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ")}
              </option>
              {districts.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            {t("Taluk / block", "ತಾಲ್ಲೂಕು / ಬ್ಲಾಕ್")}
            <select
              disabled={!blocks.length}
              value={block}
              onChange={(e) => {
                B(e.target.value);
                V("");
                A("");
              }}
            >
              <option value="">
                {t("All published areas", "ಎಲ್ಲ ಪ್ರಕಟಿತ ಪ್ರದೇಶಗಳು")}
              </option>
              {blocks.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            {t("Village / locality", "ಗ್ರಾಮ / ಸ್ಥಳ")}
            <select
              disabled={!villages.length}
              value={village}
              onChange={(e) => {
                V(e.target.value);
                A("");
              }}
            >
              <option value="">{t("All localities", "ಎಲ್ಲ ಸ್ಥಳಗಳು")}</option>
              {villages.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
        </div>
        <button onClick={locate} disabled={gpsState === "loading"}>
          {t(
            "Use my location for nearby stations",
            "ಹತ್ತಿರದ ಕೇಂದ್ರಗಳಿಗಾಗಿ ನನ್ನ ಸ್ಥಳ ಬಳಸಿ",
          )}
        </button>
        <p role="status">
          {gpsState === "error"
            ? t(
                "Location unavailable. Choose a district instead.",
                "ಸ್ಥಳ ಲಭ್ಯವಿಲ್ಲ. ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ.",
              )
            : gpsState === "loading"
              ? t(
                  "Waiting for location permission…",
                  "ಸ್ಥಳ ಅನುಮತಿಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ…",
                )
              : t(
                  "Nearby search uses a 25 km radius. Your coordinates stay in this browser.",
                  "ಹತ್ತಿರದ ಹುಡುಕಾಟದ ವ್ಯಾಪ್ತಿ 25 ಕಿ.ಮೀ. ನಿಮ್ಮ ಸ್ಥಾನ ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿಯೇ ಉಳಿಯುತ್ತದೆ.",
                )}
        </p>
      </section>
      <section className="cit-panel">
        <h2>{t("Local water report", "ಸ್ಥಳೀಯ ನೀರಿನ ವರದಿ")}</h2>
        <h3>
          {context ||
            (gps
              ? t(
                  "Within 25 km of your location",
                  "ನಿಮ್ಮ ಸ್ಥಳದಿಂದ 25 ಕಿ.ಮೀ ಒಳಗೆ",
                )
              : t("Choose an area above", "ಮೇಲೆ ಪ್ರದೇಶ ಆಯ್ಕೆಮಾಡಿ"))}
        </h3>
        <p>{caveat}</p>
        {(district || gps) && <div className="no-print">
          <p>{t("This page checks for published updates every five minutes while open. A station may have an older observation.", "ಈ ಪುಟ ತೆರೆದಿರುವಾಗ ಪ್ರತಿ ಐದು ನಿಮಿಷಕ್ಕೆ ಪ್ರಕಟಿತ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸುತ್ತದೆ. ಕೇಂದ್ರದ ಅಳತೆ ಹಳೆಯದಾಗಿರಬಹುದು.")}</p>
          <button type="button" onClick={() => { if (district) { water.retry(); osm.retry(); if (localImports) flagged.retry(); } ground.retry(); alerts.retry(); }}>
            {t("Check for updates", "ನವೀಕರಣ ಪರಿಶೀಲಿಸಿ")}
          </button>
        </div>}
        {gps && (
          <p>
            {t(
              "Nearby results cover geocoded CGWB monitoring stations. Choose a district to find WQMIS village samples.",
              "ಹತ್ತಿರದ ಫಲಿತಾಂಶಗಳು CGWB ಕೇಂದ್ರಗಳಿಗೆ ಸಂಬಂಧಿಸಿವೆ. WQMIS ಗ್ರಾಮ ಮಾದರಿಗಳಿಗಾಗಿ ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ.",
            )}
          </p>
        )}
        {district && (
          <>
            <FeedState feed={water} kn={kn} />
            {water.data &&
              (local.length ? (
                <>
                  <p>
                    {t(
                      "Most recent published samples shown",
                      "ಇತ್ತೀಚಿನ ಪ್ರಕಟಿತ ಮಾದರಿಗಳು",
                    )}{" "}
                    · {Math.min(local.length, 5)} / {local.length}
                  </p>
                  {local.slice(0, 5).map((s) => (
                    <article key={s.id}>
                      <h3>{samplePlace(s)}</h3>
                      <p>
                        <a href={s.source_url}>WQMIS</a> ·{" "}
                        {t("Tested", "ಪರೀಕ್ಷಿಸಿದ ದಿನಾಂಕ")} {s.sample_tested_date} ·{" "}
                        {s.sample_source === "ftk"
                          ? t("Field test kit", "ಕ್ಷೇತ್ರ ಪರೀಕ್ಷಾ ಕಿಟ್")
                          : t("Laboratory", "ಪ್ರಯೋಗಾಲಯ")}
                      </p>
                      {s.water_quality_parameters.map((p) => (
                        <Reading key={p.id} p={p} kn={kn} />
                      ))}
                    </article>
                  ))}
                </>
              ) : (
                <p>{missing}</p>
              ))}
          </>
        )}
        {localImports && <section aria-label={t("Flagged village samples","ಗುರುತಿಸಲಾದ ಗ್ರಾಮಗಳ ಮಾದರಿಗಳು")}>
          <h3>{t("Samples from villages flagged by WQMIS","WQMIS ಗುರುತಿಸಿದ ಗ್ರಾಮಗಳ ಮಾದರಿಗಳು")}</h3>
          <p>{t("This district report covers flagged villages only. It does not describe every water source.","ಈ ಜಿಲ್ಲಾ ವರದಿ ಗುರುತಿಸಲಾದ ಗ್ರಾಮಗಳಿಗೆ ಮಾತ್ರ ಸಂಬಂಧಿಸಿದೆ. ಇದು ಎಲ್ಲಾ ನೀರಿನ ಮೂಲಗಳ ವರದಿಯಲ್ಲ.")}</p>
          <FeedState feed={flagged} kn={kn}/>
          {flagged.data && <><p>{district} · {t("Source checked","ಮೂಲ ಪರಿಶೀಲಿಸಿದ ಸಮಯ")} {flagged.data.checked.slice(0,10)} · <a href="https://ejalshakti.gov.in/WQMIS/Report/Report_remedial">JJM WQMIS WQ2</a></p>
          {flagged.data.samples.length ? <details><summary>{t("View district samples","ಜಿಲ್ಲೆಯ ಮಾದರಿಗಳನ್ನು ನೋಡಿ")} ({flagged.data.samples.length})</summary>
          {flagged.data.samples.map(row=><article key={row.id}><strong>{row.village} · {row.block}</strong><p>{t("Tested","ಪರೀಕ್ಷಿಸಿದ ದಿನಾಂಕ")} {row.tested}</p>
          <p>{row.parameters.map(p=>p.name+" "+p.value+" "+p.unit).join(" · ")}</p></article>)}</details> :
          <p>{t("No published numeric results in this district report.","ಈ ಜಿಲ್ಲಾ ವರದಿಯಲ್ಲಿ ಪ್ರಕಟಿತ ಸಂಖ್ಯಾತ್ಮಕ ಫಲಿತಾಂಶಗಳಿಲ್ಲ.")}</p>}</>}
        </section>}
        <nav className="no-print flex flex-wrap items-center gap-4" aria-label={t("Local help","ಸ್ಥಳೀಯ ಸಹಾಯ")}>
          <Link className="eco-page-action" href="/laboratories">{t("Find a laboratory for a water test","ನೀರಿನ ಪರೀಕ್ಷೆಗೆ ಪ್ರಯೋಗಾಲಯ ಹುಡುಕಿ")}</Link>
          <Link className="eco-page-action" href="/reports">{t("Report a local concern","ಸ್ಥಳೀಯ ಸಮಸ್ಯೆ ತಿಳಿಸಿ")}</Link>
        </nav>
        <h3>{t("Groundwater stations", "ಅಂತರ್ಜಲ ವೀಕ್ಷಣಾ ಕೇಂದ್ರಗಳು")}</h3>
        <p>
          {gps
            ? t("Nearby geocoded stations", "ಹತ್ತಿರದ ವೀಕ್ಷಣಾ ಕೇಂದ್ರಗಳು")
            : t(
                "District coverage. Village distances require verified coordinates.",
                "ಜಿಲ್ಲೆಯ ವ್ಯಾಪ್ತಿ. ಗ್ರಾಮದಿಂದ ದೂರ ತಿಳಿಯಲು ದೃಢೀಕೃತ ನಿರ್ದೇಶಾಂಕಗಳು ಅಗತ್ಯ.",
              )}
        </p>
        {district || gps ? (
          <>
            <FeedState feed={ground} kn={kn} />
            {ground.data && (
              <>
                <StationList stations={stations} t={t} missing={missing} />
                {(ground.data.levels === null ||
                  ground.data.quality === null) && (
                  <p>
                    {t(
                      "One groundwater dataset could not be loaded.",
                      "ಒಂದು ಅಂತರ್ಜಲ ದತ್ತಾಂಶ ಲಭ್ಯವಾಗಲಿಲ್ಲ.",
                    )}
                  </p>
                )}
              </>
            )}
          </>
        ) : null}
        {ground.data &&
          ((ground.data.levelTotal || 0) > (ground.data.levels?.length || 0) ||
            (ground.data.qualityTotal || 0) >
              (ground.data.quality?.length || 0)) && (
            <p>
              {t(
                "Station coverage is limited to the most recent 1,000 observations per dataset.",
                "ಪ್ರತಿ ದತ್ತಾಂಶದ ಇತ್ತೀಚಿನ 1,000 ವೀಕ್ಷಣೆಗಳಿಗೆ ವ್ಯಾಪ್ತಿ ಸೀಮಿತವಾಗಿದೆ.",
              )}
            </p>
          )}
        <h3>{t("Rainfall", "ಮಳೆ")}</h3>
        <p>
          {t(
            "Verified local rainfall observations are unavailable.",
            "ಸ್ಥಳೀಯ ಮಳೆಯ ದೃಢೀಕೃತ ಅಳತೆಗಳು ಲಭ್ಯವಿಲ್ಲ.",
          )}
        </p>
        <button
          className="no-print"
          disabled={
            (!context && !gps) ||
            (district && !water.data && !water.error) ||
            ((district || gps) && !ground.data && !ground.error)
          }
          onClick={() => window.print()}
        >
          {t(
            "Download local report · Print / Save PDF",
            "ಸ್ಥಳೀಯ ವರದಿ · ಮುದ್ರಿಸಿ / PDF ಉಳಿಸಿ",
          )}
        </button>
      </section>
      <section id="water-map" className="cit-panel no-print">
        <div className="eco-map-heading">
        <h2>{t("Water map", "ನೀರಿನ ನಕ್ಷೆ")}</h2>
        <label>
          {t("Map layer", "ನಕ್ಷೆಯ ಪದರ")}
          <select
            value={layer}
            onChange={(e) => {
              L(e.target.value);
              P(null);
            }}
          >
            {layers.map(([v, en, ka]) => (
              <option value={v} key={v}>
                {t(en, ka)}
              </option>
            ))}
          </select>
        </label>
        </div>
        {layer === "reservoir" && <p>{t("Verified dam locations. Coverage is partial. Water levels are unavailable on this layer.","ದೃಢೀಕರಿಸಿದ ಅಣೆಕಟ್ಟು ಸ್ಥಳಗಳು. ಕೆಲವು ಸ್ಥಳಗಳ ಮಾಹಿತಿ ಮಾತ್ರ ಲಭ್ಯ. ಈ ಪದರದಲ್ಲಿ ನೀರಿನ ಮಟ್ಟ ಲಭ್ಯವಿಲ್ಲ.")}</p>}
        <MapView
          pins={pins}
          selectedPin={active}
          focus={active ? [active.lat, active.lng] : null}
          onSelectPin={selectMapPin}
          label={t("Water monitoring sites", "ನೀರಿನ ವೀಕ್ಷಣಾ ಸ್ಥಳಗಳು")}
        />
        <div className="eco-map-meta">
        <p className="eco-map-legend" data-layer={layer}>
          {t(
            "Each dot is a mapped site. Select a site for details.",
            "ಪ್ರತಿ ಬಿಂದುವೂ ದಾಖಲಾದ ಸ್ಥಳ. ವಿವರಗಳಿಗಾಗಿ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ.",
          )}
        </p>
        {layer === "rain" ? <p role="status">{t("No verified rainfall station observations are connected.", "ದೃಢೀಕರಿಸಿದ ಮಳೆ ಕೇಂದ್ರಗಳ ಅಳತೆಗಳು ಲಭ್ಯವಿಲ್ಲ.")}</p> : <>
          <FeedState feed={layer === "infra" || layer === "reservoir" ? osm : ground} kn={kn} />
          {layer === "infra" && osm.data?.infrastructure?.length === 0 && <p>{t("No published river features are available for this selection. Registered dams are included where available.", "ಈ ಆಯ್ಕೆಗೆ ಪ್ರಕಟಿತ ನದಿ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ. ಲಭ್ಯವಿರುವ ಅಣೆಕಟ್ಟುಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ.")}</p>}
          {["levels","quality"].includes(layer) && ground.data?.[layer] === null && <p role="alert">{t("This observation source is unavailable.", "ಈ ಮೂಲ ಲಭ್ಯವಿಲ್ಲ.")}</p>}
          {!pins.length && (["levels","quality"].includes(layer) ? Array.isArray(ground.data?.[layer]) : osm.data) && <p>{t("No sites with verified coordinates for this selection.", "ಈ ಆಯ್ಕೆಗೆ ದೃಢೀಕರಿಸಿದ ನಿರ್ದೇಶಾಂಕಗಳ ಸ್ಥಳಗಳಿಲ್ಲ.")}</p>}
        </>}
        </div>
        {pins.length > 0 && (
          <label>
            {t("Mapped site", "ದಾಖಲಾದ ಸ್ಥಳ")}
            <select value={selected || ""} onChange={(e) => P(e.target.value)}>
              <option value="">—</option>
              {pins.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
        )}
        {active && (
          <div className="eco-station-detail" aria-live="polite">
            <strong>{active.title}</strong>
            <p>{active.detail || "—"}</p>
            <small>{active.link ? <a href={active.link}>{active.source}</a> : active.source}</small>
          </div>
        )}
      </section>
      <section id="ecogene-ai" className="cit-panel no-print">
        <h2>{t("Ask EcoGene AI", "ಇಕೋಜೀನ್ AI ಕೇಳಿ")}</h2>
        <EcoGeneChat key={district} district={district} />
        <details><summary>{t("Local report guide", "ಸ್ಥಳೀಯ ವರದಿ ಮಾರ್ಗದರ್ಶಿ")}</summary>
        <p>
          {t(
            "This guided assistant explains the published records above.",
            "ಈ ಸಹಾಯಕ ಮೇಲಿನ ಪ್ರಕಟಿತ ದಾಖಲೆಗಳನ್ನು ವಿವರಿಸುತ್ತದೆ.",
          )}
        </p>
        <div>
          {[
            t("What does TDS mean?", "TDS ಎಂದರೇನು?"),
            t("Latest fluoride reading?", "ಇತ್ತೀಚಿನ ಫ್ಲೋರೈಡ್ ಅಳತೆ?"),
            t("How has groundwater changed?", "ಅಂತರ್ಜಲ ಹೇಗೆ ಬದಲಾಗಿದೆ?"),
            t("Explain this report", "ಈ ವರದಿ ವಿವರಿಸಿ"),
          ].map((prompt) => (
            <button
              key={prompt}
              onClick={() => {
                Q(prompt);
                A(prompt);
              }}
            >
              {prompt}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            A(question.trim());
          }}
        >
          <label>
            {t("Your question", "ನಿಮ್ಮ ಪ್ರಶ್ನೆ")}
            <input
              value={question}
              maxLength={240}
              onChange={(e) => Q(e.target.value)}
              placeholder={t(
                "What is the latest fluoride reading?",
                "ಇತ್ತೀಚಿನ ಫ್ಲೋರೈಡ್ ಅಳತೆ ಎಷ್ಟು?",
              )}
            />
          </label>
          <button>{t("Ask", "ಕೇಳಿ")}</button>
        </form>
        {asked && (
          <div role="status">
            {answer(asked)}
            <p>{caveat}</p>
          </div>
        )}
        </details>
      </section>
      <section className="cit-panel no-print">
        <h2>{t("Recent approved alerts", "ಇತ್ತೀಚಿನ ಅನುಮೋದಿತ ಎಚ್ಚರಿಕೆಗಳು")}</h2>
        <FeedState feed={alerts} kn={kn} />
        {alerts.data &&
          (alerts.data.alerts.length ? (
            alerts.data.alerts.map((a) => (
              <p key={a.id}>
                {a.alert_type} · {a.recorded_at}
              </p>
            ))
          ) : (
            <p>
              {t(
                "District-verified public alerts are unavailable.",
                "ಜಿಲ್ಲೆ ದೃಢೀಕರಿಸಿದ ಸಾರ್ವಜನಿಕ ಎಚ್ಚರಿಕೆಗಳು ಲಭ್ಯವಿಲ್ಲ.",
              )}
            </p>
          ))}
      </section>
      <section className="cit-panel no-print">
        <h2>{t("Report a water problem", "ನೀರಿನ ಸಮಸ್ಯೆ ತಿಳಿಸಿ")}</h2>
        <p>
          {t(
            "Send a community report to EcoGene moderators. For an official complaint, contact your local water authority.",
            "ಇಕೋಜೀನ್ ಪರಿಶೀಲಕರಿಗೆ ಸಮುದಾಯ ವರದಿ ಕಳುಹಿಸಿ. ಅಧಿಕೃತ ದೂರಿಗಾಗಿ ಸ್ಥಳೀಯ ಜಲ ಇಲಾಖೆಯನ್ನು ಸಂಪರ್ಕಿಸಿ.",
          )}
        </p>
        <Link className="eco-page-action" href="/reports">
          {t("Open report form", "ವರದಿ ನಮೂನೆ ತೆರೆಯಿರಿ")}
        </Link>
      </section>
    </div>
  );
}

function StationList({ stations, t, missing }) {
  if (!stations.length) return <p>{missing}</p>;
  return stations.map((s) => {
    const level = s.levels[0],
      previous =
        level &&
        s.levels.find(
          (r) => r.unit === level.unit && r.day && r.day < level.day,
        );
    const chem = s.quality[0];
    return (
      <article key={s.id}>
        <strong>{s.station_name}</strong> · {s.district}
        {s.km != null && " · " + s.km.toFixed(1) + " km"}
        <p>CGWB / NWDP</p>
        {level && (
          <p>
            {t("Groundwater level", "ಅಂತರ್ಜಲ ಮಟ್ಟ")} · {level.measured_value}{" "}
            {level.unit} · {level.day}
            {previous && (
              <>
                {" "}
                · {t("Earlier", "ಹಿಂದೆ")} {previous.measured_value}{" "}
                {previous.unit} · {previous.day}
              </>
            )}
          </p>
        )}
        {chem && (
          <p>
            {chem.day} ·{" "}
            {chem.parameters
              .map((p) =>
                [p.parameter_name, p.measured_value, p.unit].join(" "),
              )
              .join(" · ")}
          </p>
        )}
      </article>
    );
  });
}
