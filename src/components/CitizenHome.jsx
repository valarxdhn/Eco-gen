"use client";

import { groundwaterViewUrl } from "@/lib/groundwaterReads";
import { requestDeviceLocation } from "@/lib/deviceLocation";
import {matchesFilters} from "@/lib/sampleExport";
import {ObservationInfo} from "./ObservationInfo";
import {PlaceSearch,PlaceMemory} from "./PlaceSearch";

import { ArrowRight, Bell, FlaskConical, LocateFixed, MapPinned, MapPin, Search, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import additionalPlaces from "@/data/householdPlaces.json";
import {isReleased,remember,unavailable,retainGroundwater} from "@/lib/citizenAvailability";
import { AreaAlerts } from "./AreaAlerts";
import { reservoirSites } from "@/data/reservoirSites";
import { inKarnataka } from "@/lib/karnatakaScope";
import { loadPlaceDirectory, placeDirectory, placeKey } from "@/lib/citizenPlaces";
import { distanceKm } from "@/lib/citizenWater";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
const EMPTY = [];
const PICKING_POINT = {picking:true};
import {classifyConversation} from "@/lib/ecogene-ai/question";
import {explain} from "@/lib/ecogene-ai/education";
import {Label,LocalDay} from "@/context/LanguageContext";
import { readPlace, rememberPlace, verifiedPlace } from "@/lib/selectedPlace";
import { DateWarning, PanelNote } from "./SampleQuality";
import { sampleEvidence } from "@/lib/sampleEvidence";

const layers = [
  ["quality", "Water quality", "ನೀರಿನ ಗುಣಮಟ್ಟ"],
  ["levels", "Groundwater", "ಅಂತರ್ಜಲ"],
  ["rain", "Rainfall", "ಮಳೆ"],
  ["reservoir", "Reservoirs", "ಜಲಾಶಯಗಳು"],
  ["infra", "Rivers and water infrastructure", "ನದಿಗಳು ಮತ್ತು ನೀರಿನ ಮೂಲಸೌಕರ್ಯ"],
].filter(([key])=>isReleased(key));

function useFeed(path, samples = false) {
  const [result, setResult] = useState({});
  const [cache]=useState(()=>new Map());
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    async function load() {
      async function get(url) {
        const res = await fetch(url, { signal: AbortSignal.any([controller.signal,AbortSignal.timeout(url.startsWith("/api/groundwater") ? 22000 : 15000)]), cache: url.startsWith("/api/groundwater") ? (attempt ? "reload" : "default") : "no-store" });
        if (!res.ok) throw new Error();
        return res.json();
      }
      const data = await get(path);
      if (samples && (!Array.isArray(data.samples) || !Number.isInteger(data.total) ||
        data.samples.some(row=>!matchesFilters(row,new URL(path,window.location.origin).searchParams)) ||
        data.total < data.samples.length || (data.total > 0 && !data.samples.length))) throw new Error();
      if (!controller.signal.aborted) {
        const partial=path.startsWith("/api/groundwater") ? retainGroundwater(cache.get(path)?.data,data) : {data,stale:[]};
        const record=remember(cache,path,partial.data);
        setResult({...record,error:partial.stale.length>0});
      }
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
        if (!controller.signal.aborted) setResult(unavailable(cache,path));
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
  }, [path, attempt, samples,cache]);
  return {
    ...(result.path === path ? result : {}),
    retry: () => retry((n) => n + 1),
  };
}

function Reading({ p, kn }) {
  const lang = kn ? 1 : 0;
  const label = (en, ka) => (kn ? ka : en);
  const status = p.result_status==="exceeds_limit"
    ? label("Source flag · exceeds limit","ಮೂಲ ದಾಖಲೆಯಲ್ಲಿ ಮಿತಿ ಮೀರಿದೆ ಎಂದು ಗುರುತಿಸಲಾಗಿದೆ")
    : p.result_status==="within_permissible"
      ? label("Source flag · above acceptable limit","ಮೂಲ ದಾಖಲೆಯಲ್ಲಿ ಸ್ವೀಕಾರಾರ್ಹ ಮಿತಿ ಮೀರಿದೆ")
      : statusText.unknown[lang];
  const ph = p.parameter_name.toLowerCase() === "ph";
  return (
    <div className="cit-reading">
      <strong>
        <Label>{p.parameter_name}</Label> · {p.measured_value ?? "—"} {p.unit}
      </strong>
      <span>{status}</span>
      {(p.acceptable_limit!=null || p.permissible_limit!=null) && <small>
          {ph ? label("Reference range", "ಉಲ್ಲೇಖ ವ್ಯಾಪ್ತಿ")
          : label("Acceptable / permissible", "ಸ್ವೀಕಾರಾರ್ಹ / ಅನುಮತಿಸಲಾದ")}{" "}
        · {p.acceptable_limit ?? "—"} {ph ? "–" : "/"}{" "}
        {p.permissible_limit ?? "—"} {p.unit}
      </small>}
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
        {feed.data && feed.checked && <time dateTime={new Date(feed.checked).toISOString()}>
          {kn?"ಹಿಂದಿನ ಪರಿಶೀಲನೆ":"Last check"} · {new Date(feed.checked).toLocaleString(kn?"kn-IN":"en-IN")}{" "}
        </time>}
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

export function CitizenHome({ districts, view="home" }) {
  const home=view==="home", map=view==="map", alertsPage=view==="alerts";

  const router=useRouter();
  useEffect(()=>{
    if(!home) return;
    const follow = () => {
      if(location.hash==="#water-map") router.replace("/map");
      if(location.hash==="#alerts") router.replace("/alerts");
      if(location.hash==="#ecogene-ai") router.replace("/ai");
    };
    follow();
    window.addEventListener("hashchange", follow);
    return ()=>window.removeEventListener("hashchange",follow);
  },[home,router]);
  const { lang } = useLanguage(),
    kn = lang === "kn";
  const t = (en, ka) => (kn ? ka : en);
  const [[district, block, village], setArea] = useState(["", "", ""]);
  const [draftDistrict, D] = useState(""),
    [draftBlock, B] = useState(""),
    [draftVillage, V] = useState("");
  const [gps, G] = useState(null),
    [gpsState, GS] = useState(""),
    [layer, L] = useState("levels"),
    [selected, P] = useState(null);
  const searchInput=useRef(null);
  const [searching,setSearching]=useState(false);
  function clearSearch(){
    searchInput.current?.clear();
    setSearching(false);
  }
  const [question, Q] = useState(""),
    [asked, A] = useState("");
  const locationRequest = useRef(null);
  const [mapLocation, setMapLocation] = useState(null);
  const [picking,setPicking] = useState(false);
  const manual = mapLocation?.manual;
  const accuracy = mapLocation?.accuracy;
  const accuracyLabel = Number.isFinite(accuracy) && accuracy > 0
    ? (accuracy >= 1000 ? (accuracy / 1000).toFixed(1) + t(" km", " ಕಿ.ಮೀ.") : Math.ceil(accuracy) + t(" m", " ಮೀ."))
    : null;
  const cancelLocation = useCallback(() => {
    locationRequest.current?.abort();
    locationRequest.current = null;
  }, []);
  useEffect(() => cancelLocation, [cancelLocation]);
  const suffix = "?district=" + encodeURIComponent(district);
  const water = useFeed(
    home && district ? "/api/water-quality/samples?" + new URLSearchParams({district,block,village,limit:"5"}) : null,
    true,
  );
  const ground = useFeed(
    alertsPage ? null : gps ? "/api/groundwater" : district ? groundwaterViewUrl(district,layer,block,village) :
      !map ? null : layer === "quality" ? "/api/groundwater?recent=1&dataset=quality" :
      layer === "levels" ? "/api/groundwater?recent=1&dataset=level" : null,
  );
  const osm = useFeed((map || gps) && isReleased("infra") && ["reservoir","infra"].includes(layer) ? "/api/osm/infrastructure" + suffix : null);
  const localImports = home && process.env.NODE_ENV === "development" && district;
  const flagged = useFeed(localImports ? "/api/water-quality/samples"+suffix+"&report=local-wq2" : null);

  const [directoryNeeded, setDirectoryNeeded] = useState(false);
  const [directoryAttempt, retryDirectory] = useState(0);
  const [directory, setDirectory] = useState(null);
  const [directoryFailed, setDirectoryFailed] = useState(false);
  useEffect(() => {
    if (!directoryNeeded) return;
    let active = true;
    loadPlaceDirectory(districts,additionalPlaces)
      .then(data=>{if(active) setDirectory(data);})
      .catch(()=>{if(active) setDirectoryFailed(true);});
    return ()=>{active=false;};
  }, [directoryNeeded, directoryAttempt, districts]);
  const rows = water.data?.samples || EMPTY;
  const flaggedRows = flagged.data?.samples || EMPTY;
  const places = useMemo(() => {
    const samples=[...rows.map(row=>row.locations), ...flaggedRows];
    return directory ? directory.withSamples(district,samples) :
      placeDirectory(null,districts,district,samples,additionalPlaces);
  },[directory,districts,district,rows,flaggedRows]);
  const restoring = useRef(true);
  const [invalidSaved,setInvalidSaved]=useState(false);
  function applyArea(values) {
    restoring.current=false;
    const [district,block,village]=values;
    setInvalidSaved(false);
    rememberPlace({district,block,village});
    setArea(values);
    if (home && district) {
      requestAnimationFrame(() => {
        const report = document.getElementById("local-report");
        report?.focus({preventScroll:true});
        report?.scrollIntoView({block:"start"});
      });
    }
  }
  useEffect(()=>{
    if(!restoring.current) return;
    const timer=setTimeout(()=>{
      if(!restoring.current) return;
      const saved=readPlace();
      if(saved?.block && !directory && !directoryFailed){ setDirectoryNeeded(true); return; }
      restoring.current=false;
      const place=verifiedPlace(saved,places);
      if(!place){setInvalidSaved(Boolean(saved));return;}
      D(place.district); B(place.block); V(place.village);
      setArea([place.district,place.block,place.village]);
    },0);
    return ()=>clearTimeout(timer);
  },[directory,directoryFailed,places]);
  const districtPlaces = useMemo(() => places.filter(place => place.district === draftDistrict), [places, draftDistrict]);
  const blocks = useMemo(()=>districtPlaces.filter(place => place.block && !place.village).map(place => place.block).sort(),[districtPlaces]);
  const villages = useMemo(()=>districtPlaces.filter(place => place.village && (!draftBlock || placeKey(place.block) === placeKey(draftBlock)))
    .sort((a, b) => a.village.localeCompare(b.village)),[districtPlaces,draftBlock]);
  const villageOptions = useMemo(()=>villages.map(place => (
    <option key={place.id} value={place.id}>{kn && place.native ? place.native : place.village}{!draftBlock && place.block ? " · " + place.block : ""}</option>
  )),[villages,kn,draftBlock]);
  const villageId = draftVillage ? placeKey([draftVillage, draftBlock, draftDistrict].filter(Boolean).join(" · ")) : "";
  function matchesArea(area) {
    return (!block || placeKey(area?.block) === placeKey(block)) &&
      (!village || placeKey(area?.village || area?.gram_panchayat) === placeKey(village));
  }
  const localFlagged = flaggedRows.filter(matchesArea);
  const local = rows.filter(row => inKarnataka(row.locations,district) && matchesArea(row.locations))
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
      get detail() {return [s.district, s.block, s.source_district && "CGWB: "+s.source_district, s[layer][0].day, ...(layer === "quality"
        ? (s.quality[0].parameters || []).filter(p => p.measured_value != null).map(p => [p.parameter_name,p.measured_value,p.unit].filter(v => v != null).join(" "))
        : [[s.levels[0].measured_value,s.levels[0].unit].filter(v => v != null).join(" ")])].filter(Boolean).join(" · ");},
      source: "CGWB / NWDP",
    })), [stations, district, layer]);
  const infrastructure = (osm.data?.infrastructure || [])
    .filter(
      (r) =>
        inKarnataka(r,district) && matchesArea(r) && point(r) && (!gps || distanceKm(gps,point(r)) <= 25) &&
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
  const registered = reservoirSites.filter(site => matchesArea(site) && (!district || site.district === district) &&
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
    clearSearch();
    D(d);
    B("");
    V("");
  }
  function clearReportMode() {
    setPicking(false);
    G(null);
    setMapLocation(null);
    GS("");
    P(null);
    A("");
  }
  function resetArea() {
    cancelLocation();
    choose("");
    clearReportMode();
    applyArea(["","",""]);
  }
  function cancelGpsSearch() {
    cancelLocation();
    GS("");
  }
  function pickPoint() {
    cancelLocation();
    GS(manual ? "manual" : mapLocation ? "ok" : "");
    P(null);
    setPicking(true);
    requestAnimationFrame(() => document.getElementById("water-map")?.scrollIntoView({ block: "start" }));
  }
  function confirmPoint(point) {
    cancelLocation();
    setPicking(false);
    choose("");
    applyArea(["","",""]);
    A("");
    P(null);
    G(point);
    setMapLocation({point,manual:true});
    GS("manual");
  }
  function locate() {
    if (manual && gpsState !== "replace") {
      GS("replace");
      return;
    }
    if (locationRequest.current) return;
    if (!window.isSecureContext) {
      GS("insecure");
      return;
    }
    const geolocation = navigator.geolocation;
    if (!geolocation) {
      GS("unsupported");
      return;
    }
    const request = new AbortController();
    locationRequest.current = request;
    GS("loading");
    function finish(status) {
      if (locationRequest.current !== request) return false;
      cancelLocation();
      GS(status);
      return true;
    }
    requestDeviceLocation(geolocation,
        ({ coords }) => {
          if (!finish("ok")) return;
          choose("");
          applyArea(["", "", ""]);
          clearReportMode();
          const point = [coords.latitude, coords.longitude];
          G(point);
          setMapLocation({ point, accuracy: coords.accuracy });
          GS("ok");
          requestAnimationFrame(() => document.getElementById("water-map")?.scrollIntoView({ block: "start" }));
        },
        finish, request.signal,
    );
  }
  const locationMessage = {
    replace: t("Replace your selected point with the device estimate? Your device may still report the wrong city.",
      "ನೀವು ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳದ ಬದಲು ಸಾಧನದ ಅಂದಾಜು ಬಳಸಬೇಕೇ? ಸಾಧನವು ಇನ್ನೂ ಬೇರೆ ಊರನ್ನು ತೋರಿಸಬಹುದು."),
    uncertain: t("The device gave conflicting locations or an estimate of 5 km or more. A hotspot does not share your phone’s GPS. Try opening EcoGene on your phone with precise location enabled.", "ಸಾಧನವು ಬೇರೆ ಬೇರೆ ಸ್ಥಳಗಳನ್ನು ತೋರಿಸಿದೆ ಅಥವಾ ಸ್ಥಳದ ಅಂದಾಜಿನಲ್ಲಿ 5 ಕಿ.ಮೀ. ಅಥವಾ ಹೆಚ್ಚು ವ್ಯತ್ಯಾಸವಿರಬಹುದು. ಹಾಟ್‌ಸ್ಪಾಟ್ ಮೂಲಕ ಫೋನ್‌ನ GPS ಸ್ಥಳ ಹಂಚಿಕೆಯಾಗುವುದಿಲ್ಲ. ಫೋನ್‌ನಲ್ಲಿ ನಿಖರ ಸ್ಥಳ ಸೇವೆಯನ್ನು ಆನ್ ಮಾಡಿ ಇಕೋಜೀನ್ ತೆರೆಯಿರಿ."),
    insecure: t("Location requires HTTPS. Open the secure EcoGene site and try again.", "ಸ್ಥಳಕ್ಕಾಗಿ HTTPS ಅಗತ್ಯ. ಸುರಕ್ಷಿತ ಇಕೋಜೀನ್ ತಾಣವನ್ನು ತೆರೆಯಿರಿ."),
    unsupported: t("This browser does not support device location. Choose a district.", "ಈ ಬ್ರೌಸರ್ ಸಾಧನದ ಸ್ಥಳವನ್ನು ಬೆಂಬಲಿಸುವುದಿಲ್ಲ. ಜಿಲ್ಲೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ."),
    denied: t("Location access was denied. Allow it in your browser’s site settings and try again.", "ಸ್ಥಳ ಪ್ರವೇಶವನ್ನು ನಿರಾಕರಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಅನುಮತಿ ನೀಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."),
    unavailable: t("Your device could not determine its location. Check that device Location Services are on, then try again.", "ಸಾಧನವು ಸ್ಥಳವನ್ನು ಪತ್ತೆ ಮಾಡಲಿಲ್ಲ. ಸ್ಥಳ ಸೇವೆಗಳನ್ನು ಆನ್ ಮಾಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."),
    timeout: t("Location took too long. Check for a permission prompt or move to an open area, then try again.", "ಸ್ಥಳ ಪತ್ತೆಗೆ ಹೆಚ್ಚು ಸಮಯ ಹಿಡಿಯಿತು. ಅನುಮತಿ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ತೆರೆದ ಸ್ಥಳದಲ್ಲಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."),
    loading: t("Checking for a more accurate location… Allow access if asked.", "ಹೆಚ್ಚು ನಿಖರವಾದ ಸ್ಥಳವನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ… ಬ್ರೌಸರ್ ಕೇಳಿದರೆ ಅನುಮತಿ ನೀಡಿ."),
    ok: t("Check the blue marker. Your device may estimate the wrong city.", "ನೀಲಿ ಗುರುತನ್ನು ಪರಿಶೀಲಿಸಿ. ಸಾಧನವು ಬೇರೆ ಊರನ್ನು ತೋರಿಸಬಹುದು."),
    manual: t("Using the point you selected on the map.", "ನೀವು ನಕ್ಷೆಯಲ್ಲಿ ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳವನ್ನು ಬಳಸಲಾಗುತ್ತಿದೆ."),
  }[gpsState];
  const recent = latestParameter(local, /fluoride/i);
  function answer(q) {
    const intent=classifyConversation({lang:kn?"kn":"en",messages:[{role:"user",content:q}]});
    if (intent.topic && intent.topic!=="unknown" && !/safe|potable|ಸುರಕ್ಷಿತ/i.test(q))
      return explain(intent);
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
            <LocalDay value={found.sample.sample_tested_date}/>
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
          <LocalDay value={match.sample.sample_tested_date}/>
        </p>
        <Reading p={match.parameter} kn={kn} />
      </>
    );
  }
  return (
    <div className="citizen" lang={kn ? "kn" : "en"}>
      {home && <header className="eco-hero water-banner no-print">
        <div className="eco-hero-copy">
          <p className="eco-hero-period">
            {t(
              "Karnataka · Public water information",
              "ಕರ್ನಾಟಕ · ಸಾರ್ವಜನಿಕ ನೀರಿನ ಮಾಹಿತಿ",
            )}
          </p>
          <h1>{t("Water in your area", "ನಿಮ್ಮ ಪ್ರದೇಶದ ನೀರಿನ ಮಾಹಿತಿ")}</h1>
          <p className="eco-hero-description">
            {t(
              "Find published water tests, check local alerts and locate a testing lab.",
              "ನೀರಿನ ಪರೀಕ್ಷಾ ವರದಿಗಳು, ಸ್ಥಳೀಯ ಎಚ್ಚರಿಕೆಗಳು ಹಾಗೂ ಪ್ರಯೋಗಾಲಯಗಳ ಮಾಹಿತಿ ಪಡೆಯಿರಿ.",
            )}
          </p>
        </div>
      </header>}
      {map && <h1 className="eco-page-title">{t("Water map","ನೀರಿನ ನಕ್ಷೆ")}</h1>}
      {alertsPage && <div><h1 className="eco-page-title">{t("Local water alerts","ಸ್ಥಳೀಯ ನೀರಿನ ಎಚ್ಚರಿಕೆಗಳು")}</h1>
        <p>{t("Choose a district to check flagged tap water samples. Add a taluk or village for local results.","ನಳ್ಳಿ ನೀರಿನ ಮಾದರಿಗಳ ಎಚ್ಚರಿಕೆಗಾಗಿ ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ. ಸ್ಥಳೀಯ ಫಲಿತಾಂಶಗಳಿಗಾಗಿ ತಾಲ್ಲೂಕು ಅಥವಾ ಗ್ರಾಮ ಸೇರಿಸಿ.")}</p></div>}
      <div className={home ? "water-start with-tools no-print" : "water-start no-print"}>
      <section id="area" className="cit-panel" onFocus={event => {if(event.target.matches("input,select")) setDirectoryNeeded(true)}}>
        <h2><MapPin aria-hidden="true" size={22} />{home ? t("Find a location","ಸ್ಥಳವನ್ನು ಹುಡುಕಿ") : t("Search for a place", "ಸ್ಥಳವನ್ನು ಹುಡುಕಿ")}</h2>
        <form onSubmit={event => {
          event.preventDefault();
          if (!draftDistrict || searching || (draftDistrict === district && draftBlock === block && draftVillage === village)) return;
          cancelLocation();
          clearReportMode();
          applyArea([draftDistrict, draftBlock, draftVillage]);
        }}>
        <PlaceSearch ref={searchInput} compact={home} places={places} district={home?"":draftDistrict} kn={kn} placeholder={home ? t("District, taluk or village","ಜಿಲ್ಲೆ, ತಾಲ್ಲೂಕು, ಗ್ರಾಮ") : t("Search by name","ಹೆಸರಿನಿಂದ ಹುಡುಕಿ")}
          onChange={active=>{cancelGpsSearch();setDirectoryNeeded(true);setSearching(active)}}
          onChoose={area=>{
            cancelLocation();clearReportMode();choose(area.district);
            B(area.block);V(area.village);applyArea([area.district,area.block,area.village]);
          }}
          empty={directoryFailed?t("Place directory unavailable.","ಸ್ಥಳಗಳ ಪಟ್ಟಿ ಲಭ್ಯವಿಲ್ಲ."):!directory?t("Loading places…","ಸ್ಥಳಗಳನ್ನು ಪಡೆಯಲಾಗುತ್ತಿದೆ…"):t("No match. Try another spelling or reset the district.","ಬೇರೆ ಕಾಗುಣಿತ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಜಿಲ್ಲೆಯನ್ನು ತೆರವುಗೊಳಿಸಿ.")}/>
        <details className="home-area-fields">
        <summary>{t("Choose by district","ಜಿಲ್ಲೆಯಿಂದ ಆಯ್ಕೆಮಾಡಿ")}</summary>
        <div className="cit-fields">
          <label>
            {t("District", "ಜಿಲ್ಲೆ")}
            <select
              aria-label={t("District", "ಜಿಲ್ಲೆ")}
              value={draftDistrict}
              onChange={(e) => { cancelLocation(); setDirectoryNeeded(true); choose(e.target.value); }}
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
              value={draftBlock}
              onChange={(e) => {
                cancelGpsSearch();
                clearSearch();
                B(e.target.value);
                V("");
                A("");
              }}
            >
              <option value="">
                {t("All taluks / blocks", "ಎಲ್ಲ ತಾಲ್ಲೂಕುಗಳು")}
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
              value={villageId}
              onChange={(e) => {
                cancelGpsSearch();
                clearSearch();
                const place = villages.find(item => item.id === e.target.value);
                if (place) B(place.block);
                V(place?.village || "");
                A("");
              }}
            >
              <option value="">{t("All localities", "ಎಲ್ಲ ಸ್ಥಳಗಳು")}</option>
              {villageOptions}
            </select>
          </label>
        </div>
        {directoryNeeded && !directory && <p role="status">{directoryFailed ?
          <button type="button" onClick={() => { setDirectoryFailed(false); retryDirectory(n => n + 1); }}>
            {t("Retry place directory", "ಸ್ಥಳಗಳ ಪಟ್ಟಿಯನ್ನು ಮತ್ತೆ ಪಡೆಯಿರಿ")}
          </button> : t("Loading place directory…", "ಸ್ಥಳಗಳ ಪಟ್ಟಿ ಪಡೆಯಲಾಗುತ್ತಿದೆ…")}</p>}
        <div className="water-actions">
        <button type="submit" className="eco-action eco-action-primary" disabled={!draftDistrict || searching || (draftDistrict === district && draftBlock === block && draftVillage === village)}>
          <Search size={17} aria-hidden="true" />{map?t("Show on map","ನಕ್ಷೆಯಲ್ಲಿ ನೋಡಿ"):alertsPage?t("Check alerts","ಎಚ್ಚರಿಕೆಗಳನ್ನು ನೋಡಿ"):t("Check water", "ನೀರಿನ ಮಾಹಿತಿ ನೋಡಿ")}
        </button>
        {home && <Link href="/districts">{t("Browse districts","ಜಿಲ್ಲೆಗಳ ಪಟ್ಟಿ")}</Link>}
        </div>
        {home && <small><a href="https://lgdirectory.gov.in/">{t("Place names · Local Government Directory", "ಸ್ಥಳನಾಮಗಳು · ಸ್ಥಳೀಯ ಆಡಳಿತ ನಿರ್ದೇಶಿಕೆ")}</a></small>}
        </details>
        </form>
        {(context || draftDistrict || home && (gps || picking)) && <div className="flex flex-wrap items-center gap-2">
          {context && <p role="status">{context}</p>}
          <button className="home-reset" type="button" onClick={resetArea}>{t("Reset location", "ಸ್ಥಳ ತೆರವುಗೊಳಿಸಿ")}</button>
        </div>}
        {invalidSaved && <p role="alert">{t("Saved place could not be verified. Please select it again.","ಉಳಿಸಿದ ಸ್ಥಳವನ್ನು ದೃಢಪಡಿಸಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಆಯ್ಕೆಮಾಡಿ.")}</p>}
        {home && !district && <PlaceMemory key={context} place={{district,block,village}} kn={kn} onForget={resetArea}/>}
        {!alertsPage && district && !ground.data && !ground.error && <p role="status">{t("Searching for observations…", "ವೀಕ್ಷಣೆಗಳನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ…")}</p>}
        {!alertsPage && <div className="water-nearby">
        <div className="flex flex-wrap gap-2"><button type="button" onClick={locate} disabled={picking || gpsState === "loading"}><LocateFixed size={18} aria-hidden="true" />
          {gpsState === "replace" ? t("Replace with device estimate","ಸಾಧನದ ಅಂದಾಜು ಬಳಸಿ") :
            gpsState === "loading" ? t("Finding your location…", "ಸ್ಥಳ ಹುಡುಕಲಾಗುತ್ತಿದೆ…") :
            gpsState && !["ok","manual"].includes(gpsState) ? t("Retry location", "ಸ್ಥಳಕ್ಕಾಗಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ") :
            home ? t("Use my location","ನನ್ನ ಸ್ಥಳ ಬಳಸಿ") : t("Use my location for nearby stations", "ಹತ್ತಿರದ ಕೇಂದ್ರಗಳಿಗಾಗಿ ನನ್ನ ಸ್ಥಳ ಬಳಸಿ")}
        </button>
        {gpsState === "replace" ? <button type="button" onClick={()=>GS("manual")}>{t("Keep selected point","ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ ಉಳಿಸಿಕೊಳ್ಳಿ")}</button> :
          !picking && <button type="button" onClick={pickPoint}><MapPin size={18} aria-hidden="true"/>{t("Pick location on map","ನಕ್ಷೆಯಲ್ಲಿ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ")}</button>}
        {gpsState === "loading" && <button type="button" onClick={cancelGpsSearch}>{t("Cancel location search", "ಸ್ಥಳ ಹುಡುಕಾಟ ರದ್ದುಮಾಡಿ")}</button>}</div>
        <p role="status">{locationMessage || t(
          "Nearby search uses a 25 km radius. Your coordinates stay in this browser.",
          "ಹತ್ತಿರದ ಹುಡುಕಾಟದ ವ್ಯಾಪ್ತಿ 25 ಕಿ.ಮೀ. ನಿಮ್ಮ ಸ್ಥಾನ ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿಯೇ ಉಳಿಯುತ್ತದೆ.",
        )}</p>
        </div>}
        {!home && <small><a href="https://lgdirectory.gov.in/">{t("Place names · Local Government Directory", "ಸ್ಥಳನಾಮಗಳು · ಸ್ಥಳೀಯ ಆಡಳಿತ ನಿರ್ದೇಶಿಕೆ")}</a></small>}
      </section>
      {home && <aside className="water-tools scroll-mt-24">
        <Link className="water-tip" href="/alerts">
          <h2><Bell aria-hidden="true" size={19}/>{t("Water pollution alerts","ನೀರಿನ ಮಾಲಿನ್ಯ ಎಚ್ಚರಿಕೆಗಳು")}</h2>
          <p>{district ? context : t("Check flagged tap water samples in your district.","ನಿಮ್ಮ ಜಿಲ್ಲೆಯಲ್ಲಿ ಗುರುತಿಸಲಾದ ನಳ್ಳಿ ನೀರಿನ ಮಾದರಿಗಳನ್ನು ನೋಡಿ.")}</p>
        </Link>
        <nav aria-label={t("Quick links","ತ್ವರಿತ ಕೊಂಡಿಗಳು")}>
          {[
            [MapPinned, "/map", t("Explore water map","ನೀರಿನ ನಕ್ಷೆ ನೋಡಿ")],
            [FlaskConical, district?"/laboratories?district="+encodeURIComponent(district):"/laboratories", t("Find a testing lab","ನೀರು ಪರೀಕ್ಷಾ ಪ್ರಯೋಗಾಲಯ ಹುಡುಕಿ")],
            [TriangleAlert, "/reports", t("Report a water problem","ನೀರಿನ ಸಮಸ್ಯೆ ತಿಳಿಸಿ")],
          ].map(([Icon,href,label]) => <Link key={href} href={href}><Icon size={19} aria-hidden="true"/>{label}<ArrowRight size={16} aria-hidden="true"/></Link>)}
        </nav>
      </aside>}
      </div>
      {alertsPage && <AreaAlerts onArea={({district:next,block:taluk=""})=>{
        cancelLocation();
        clearReportMode();
        choose(next);
        B(taluk);
        applyArea([next,taluk,""]);
      }} district={district} block={block} village={village} />}
      {home && (district || gps) && <section id="local-report" aria-labelledby="report-title" tabIndex={-1} className="cit-panel home-report" key={context || "nearby"}>
        <h2 id="report-title">{t("Local water report", "ಸ್ಥಳೀಯ ನೀರಿನ ವರದಿ")}</h2>
        <h3>
          {context ||
            (gps
              ? t(
                  "Within 25 km of the map marker",
                  "ನಕ್ಷೆಯ ಗುರುತಿನಿಂದ 25 ಕಿ.ಮೀ ಒಳಗೆ",
                )
              : t("Choose an area above", "ಮೇಲೆ ಪ್ರದೇಶ ಆಯ್ಕೆಮಾಡಿ"))}
        </h3>
        <p>{caveat}</p>
        <details className="no-print">
          <summary>{district ? t("Save place and check for updates","ಸ್ಥಳ ಉಳಿಸಿ ಮತ್ತು ನವೀಕರಣಗಳನ್ನು ಪರಿಶೀಲಿಸಿ") : t("Report updates","ವರದಿಯ ನವೀಕರಣಗಳು")}</summary>
          {district && <PlaceMemory samples={!water.error?water.data?.samples:null} place={{district,block,village}} kn={kn} onForget={resetArea}/>}
          <p>{t("This page checks for published updates every five minutes while open. A station may have an older observation.", "ಈ ಪುಟ ತೆರೆದಿರುವಾಗ ಪ್ರತಿ ಐದು ನಿಮಿಷಕ್ಕೆ ಪ್ರಕಟಿತ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸುತ್ತದೆ. ಕೇಂದ್ರದ ಅಳತೆ ಹಳೆಯದಾಗಿರಬಹುದು.")}</p>
          <button type="button" onClick={() => { if (district) { water.retry(); osm.retry(); if (localImports) flagged.retry(); } ground.retry(); }}>
            {t("Check for updates", "ನವೀಕರಣ ಪರಿಶೀಲಿಸಿ")}
          </button>
        </details>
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
                      "Published samples by reported date",
                      "ದಾಖಲಾದ ದಿನಾಂಕದ ಪ್ರಕಾರ ಮಾದರಿಗಳು",
                    )}{" "}
                    · {local.length} / {water.data.total}
                  </p>
                  {local.slice(0, 5).map((s) => (
                    <article key={s.id}>
                      <h3>{samplePlace(s)}</h3>
                      <DateWarning row={s} kn={kn} /><PanelNote row={s} kn={kn} />
                      <p><strong>{sampleEvidence(s, kn ? "kn" : "en")}</strong></p>
                      <p>
                        <a href={s.source_url}>WQMIS</a> ·{" "}
                        {t("Tested", "ಪರೀಕ್ಷಿಸಿದ ದಿನಾಂಕ")} <LocalDay value={s.sample_tested_date}/>{s.sample_collection_date && <> · {t("Collected","ಸಂಗ್ರಹಿಸಿದ ದಿನಾಂಕ")} <LocalDay value={s.sample_collection_date}/></>} ·{" "}
                        {s.sample_source === "ftk"
                          ? t("Field test kit", "ಕ್ಷೇತ್ರ ಪರೀಕ್ಷಾ ಕಿಟ್")
                          : t("Laboratory", "ಪ್ರಯೋಗಾಲಯ")}
                      </p>
                      <details className="report-fold">
                        <summary>{t("Measurements and source","ಅಳತೆಗಳು ಮತ್ತು ಮೂಲ")}</summary>
                        <ObservationInfo row={s} kn={kn} capture={water.data.captured}/>
                        {s.water_quality_parameters.map((p) => (
                          <Reading key={p.id} p={p} kn={kn} />
                        ))}
                      </details>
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
          {localFlagged.length ? <details><summary>{t("View district samples","ಜಿಲ್ಲೆಯ ಮಾದರಿಗಳನ್ನು ನೋಡಿ")} ({localFlagged.length})</summary>
          {localFlagged.map(row=><article key={row.id}><strong>{row.village} · {row.block}</strong><p>{t("Tested","ಪರೀಕ್ಷಿಸಿದ ದಿನಾಂಕ")} {row.tested}</p>
          <p>{row.parameters.map(p=>p.name+" "+p.value+" "+p.unit).join(" · ")}</p></article>)}</details> :
          <p>{t("No published numeric results for this selection in the district report.","ಈ ಆಯ್ಕೆಗೆ ಜಿಲ್ಲಾ ವರದಿಯಲ್ಲಿ ಪ್ರಕಟಿತ ಸಂಖ್ಯಾತ್ಮಕ ಫಲಿತಾಂಶಗಳಿಲ್ಲ.")}</p>}</>}
        </section>}
        {district && <Link className="eco-page-action no-print" href={"/water-quality?"+new URLSearchParams({district,block,village})}>
          {t("View test details","ಪರೀಕ್ಷಾ ವಿವರ ನೋಡಿ")} <ArrowRight size={16} aria-hidden="true"/>
        </Link>}
        <h3>{t("Groundwater stations", "ಅಂತರ್ಜಲ ವೀಕ್ಷಣಾ ಕೇಂದ್ರಗಳು")}</h3>
        <p>
          {gps
            ? t("Nearby geocoded stations", "ಹತ್ತಿರದ ವೀಕ್ಷಣಾ ಕೇಂದ್ರಗಳು")
            : village || block ? t("Only stations with a matching published administrative location are included.", "ಆಯ್ದ ಪ್ರದೇಶಕ್ಕೆ ಹೊಂದುವ ಕೇಂದ್ರಗಳನ್ನು ಮಾತ್ರ ತೋರಿಸಲಾಗಿದೆ.") : t(
                "District coverage. Village distances require verified coordinates.",
                "ಜಿಲ್ಲೆಯ ವ್ಯಾಪ್ತಿ. ಗ್ರಾಮದಿಂದ ದೂರ ತಿಳಿಯಲು ದೃಢೀಕೃತ ನಿರ್ದೇಶಾಂಕಗಳು ಅಗತ್ಯ.",
              )}
        </p>
        {district || gps ? (
          <>
            <FeedState feed={ground} kn={kn} />
            {ground.data && (
              <>
                {stations.length > 0 ? <details className="report-fold">
                  <summary>{t("View station readings","ಕೇಂದ್ರಗಳ ಅಳತೆಗಳನ್ನು ನೋಡಿ")} ({stations.length})</summary>
                  <StationList stations={stations} t={t}/>
                </details> : <p>{village ? t("No verified village-level station coverage for this selection.", "ಈ ಗ್ರಾಮಕ್ಕೆ ದೃಢೀಕೃತ ಕೇಂದ್ರಗಳ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ.") : missing}</p>}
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
        {isReleased("rain") && <><h3>{t("Rainfall", "ಮಳೆ")}</h3>
        <p>
          {t(
            "Verified local rainfall observations are unavailable.",
            "ಸ್ಥಳೀಯ ಮಳೆಯ ದೃಢೀಕೃತ ಅಳತೆಗಳು ಲಭ್ಯವಿಲ್ಲ.",
          )}
        </p></>}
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
      </section>}
      {(map || gps || picking) && <section id="water-map" className="cit-panel no-print">
        <div className="eco-map-heading">
        <h2>{map?t("Monitoring sites","ವೀಕ್ಷಣಾ ಕೇಂದ್ರಗಳು"):t("Water map", "ನೀರಿನ ನಕ್ಷೆ")}</h2>
        <label>
          {t("Map layer", "ನಕ್ಷೆಯ ಪದರ")}
          <select
            value={layer}
            onChange={(e) => {
              if(!isReleased(e.target.value)) return;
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
        {map && !picking && <Link className="eco-page-action" href={"/research/map?layer=infrastructure" + (district ? "&district=" + encodeURIComponent(district) : "")}>
          {t("Explore water infrastructure", "ನೀರಿನ ಮೂಲಸೌಕರ್ಯಗಳ ನಕ್ಷೆ ನೋಡಿ")} <ArrowRight aria-hidden="true" size={16}/>
        </Link>}
        {layer === "reservoir" && <p>{t("Verified dam locations. Coverage is partial. Water levels are unavailable on this layer.","ದೃಢೀಕರಿಸಿದ ಅಣೆಕಟ್ಟು ಸ್ಥಳಗಳು. ಕೆಲವು ಸ್ಥಳಗಳ ಮಾಹಿತಿ ಮಾತ್ರ ಲಭ್ಯ. ಈ ಪದರದಲ್ಲಿ ನೀರಿನ ಮಟ್ಟ ಲಭ್ಯವಿಲ್ಲ.")}</p>}
        {picking && <p className="my-3" role="status">{t(
          "Tap the map to zoom in. Drag or use arrow keys to centre the crosshair on your area, then confirm below.",
          "ಹತ್ತಿರದಿಂದ ನೋಡಲು ನಕ್ಷೆಯನ್ನು ಒತ್ತಿ. ನಕ್ಷೆಯನ್ನು ಎಳೆದು ಅಥವಾ ಬಾಣದ ಕೀಲಿಗಳನ್ನು ಬಳಸಿ ನಿಮ್ಮ ಪ್ರದೇಶವನ್ನು ಮಧ್ಯದ ಗುರುತಿಗೆ ತಂದು ಕೆಳಗೆ ದೃಢಪಡಿಸಿ."
        )}</p>}
        {mapLocation && !picking && <div className="my-3 space-y-2">
          <p role="status">{manual ? t("Blue marker · Selected point","ನೀಲಿ ಗುರುತು · ನೀವು ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ") : t("Blue marker · Device estimate","ನೀಲಿ ಗುರುತು · ಸಾಧನ ಅಂದಾಜಿಸಿದ ಸ್ಥಳ")}
            {accuracyLabel && t(` · Estimated accuracy ±${accuracyLabel}`, ` · ಅಂದಾಜು ನಿಖರತೆ ±${accuracyLabel}`)}
            { !manual && gpsState && gpsState !== "ok" && t(" · Last known position", " · ಹಿಂದೆ ಪತ್ತೆಯಾದ ಸ್ಥಳ")}
          </p>
          <p className="text-sm">{t(
            "Showing sites within 25 km of this point from the loaded records. Choose your district or village above for local test results.",
            "ಲಭ್ಯವಿರುವ ದಾಖಲೆಗಳಲ್ಲಿ ಈ ಸ್ಥಳದಿಂದ 25 ಕಿ.ಮೀ. ಒಳಗಿನ ಕೇಂದ್ರಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ. ಸ್ಥಳೀಯ ಪರೀಕ್ಷಾ ಫಲಿತಾಂಶಗಳಿಗಾಗಿ ಮೇಲೆ ನಿಮ್ಮ ಜಿಲ್ಲೆ ಅಥವಾ ಗ್ರಾಮವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
          )}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="eco-page-action" onClick={pickPoint}>
              {manual ? t("Change point","ಸ್ಥಳ ಬದಲಿಸಿ") : t("Wrong location? Pick on map","ಸ್ಥಳ ತಪ್ಪಿದೆಯೇ? ನಕ್ಷೆಯಲ್ಲಿ ಆಯ್ಕೆಮಾಡಿ")}
            </button>
            <button type="button" className="eco-page-action" onClick={()=>{P(null);setMapLocation({...mapLocation,overview:false});}}>
              {t("Centre on marker","ಗುರುತನ್ನು ಮಧ್ಯದಲ್ಲಿ ತೋರಿಸಿ")}
            </button>
            {pins.length > 0 && <button type="button" className="eco-page-action" onClick={()=>{P(null);setMapLocation({...mapLocation,overview:true});}}>
              {t(`Show nearby sites (${pins.length})`,`ಹತ್ತಿರದ ಕೇಂದ್ರಗಳನ್ನು ತೋರಿಸಿ (${pins.length})`)}
            </button>}
          </div>
        </div>}
        <MapView
          pins={pins}
          userLocation={picking ? PICKING_POINT : mapLocation}
          userLocationLabel={manual ? t("Selected point","ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ") : t("Estimated location", "ಅಂದಾಜು ಸ್ಥಳ")}
          onConfirmPoint={confirmPoint}
          onCancelPoint={()=>setPicking(false)}
          confirmLabel={t("Use this point","ಈ ಸ್ಥಳ ಬಳಸಿ")}
          cancelLabel={t("Cancel","ರದ್ದುಮಾಡಿ")}
          selectedPin={active}
          focus={active ? [active.lat, active.lng] : null}
          onSelectPin={selectMapPin}
          label={t("Water monitoring sites", "ನೀರಿನ ವೀಕ್ಷಣಾ ಸ್ಥಳಗಳು")}
        />
        {!picking && <div className="eco-map-meta">
        <p className="eco-map-legend" data-layer={layer}>
          {t(
            "Each dot is a mapped site. Select a site for details.",
            "ಪ್ರತಿ ಬಿಂದುವೂ ದಾಖಲಾದ ಸ್ಥಳ. ವಿವರಗಳಿಗಾಗಿ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ.",
          )}
        </p>
        {isReleased("rain") && layer === "rain" ? <p role="status">{t("No verified rainfall station observations are connected.", "ದೃಢೀಕರಿಸಿದ ಮಳೆ ಕೇಂದ್ರಗಳ ಅಳತೆಗಳು ಲಭ್ಯವಿಲ್ಲ.")}</p> : <>
          {(layer==="infra" || layer==="reservoir")
            ? isReleased("infra") && <FeedState feed={osm} kn={kn} />
            : <FeedState feed={ground} kn={kn} />}
          {layer==="reservoir" && !isReleased("infra") && !pins.length && <p role="status">{t("No registered dam locations for this selection.","ಈ ಆಯ್ಕೆಗೆ ನೋಂದಾಯಿತ ಅಣೆಕಟ್ಟುಗಳ ಮಾಹಿತಿ ಇಲ್ಲ.")}</p>}
          {layer === "infra" && osm.data?.infrastructure?.length === 0 && <p>{t("No published river features are available for this selection. Registered dams are included where available.", "ಈ ಆಯ್ಕೆಗೆ ಪ್ರಕಟಿತ ನದಿ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ. ಲಭ್ಯವಿರುವ ಅಣೆಕಟ್ಟುಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ.")}</p>}
          {["levels","quality"].includes(layer) && ground.data?.[layer] === null && <p role="alert">{t("This observation source is unavailable.", "ಈ ಮೂಲ ಲಭ್ಯವಿಲ್ಲ.")}</p>}
          {!pins.length && (["levels","quality"].includes(layer) ? Array.isArray(ground.data?.[layer]) : osm.data) && <p>{t("No sites with verified coordinates for this selection.", "ಈ ಆಯ್ಕೆಗೆ ದೃಢೀಕರಿಸಿದ ನಿರ್ದೇಶಾಂಕಗಳ ಸ್ಥಳಗಳಿಲ್ಲ.")}</p>}
        </>}
        </div>}
        {!picking && pins.length > 0 && (
          <label>
            {t("Mapped site", "ದಾಖಲಾದ ಸ್ಥಳ")}
            <select value={selected || ""} onChange={(e) => P(e.target.value)}>
              <option value="">{t("Choose a mapped site", "ದಾಖಲಾದ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ")}</option>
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
      </section>}
      {home && (district || gps) && <section id="ecogene-ai" className="cit-panel no-print">
        <h2 className="eco-ai-heading">
          <Image src="/images/ecogene-ai-mark.svg" alt="" width={32} height={32} className="eco-logo" />
          {t("Ask EcoGene AI", "ಇಕೋಜೀನ್ AI ಕೇಳಿ")}
        </h2>
        <Link href={district ? "/ai?"+new URLSearchParams({district,block,village}) : "/ai"} className="eco-page-action">
          {t("Open EcoGene AI chat", "ಇಕೋಜೀನ್ AI ಚಾಟ್ ತೆರೆಯಿರಿ")}
        </Link>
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
            ...(recent?[t("Latest fluoride reading?", "ಇತ್ತೀಚಿನ ಫ್ಲೋರೈಡ್ ಅಳತೆ?")]:[]),
            ...(stations[0]?.levels?.length?[t("Show groundwater observations", "ಅಂತರ್ಜಲದ ಅಳತೆಗಳನ್ನು ತೋರಿಸಿ")]:[]),
            ...(local.length?[t("Explain this report", "ಈ ವರದಿ ವಿವರಿಸಿ")]:[]),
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
                "What does TDS mean?",
                "TDS ಎಂದರೇನು?",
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
      </section>}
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
        {s.source_district && <small> · {t("District as published", "ಮೂಲ ದಾಖಲೆಯ ಜಿಲ್ಲೆ")} · {s.source_district}</small>}
        {s.km != null && " · " + s.km.toFixed(1) + " km"}
        <p>CGWB / NWDP</p>
        {level && (
          <p>
            {t("Groundwater level", "ಅಂತರ್ಜಲ ಮಟ್ಟ")} · {level.measured_value}{" "}
            {level.unit} · <LocalDay value={level.day}/>
            {previous && (
              <>
                {" "}
                · {t("Earlier", "ಹಿಂದೆ")} {previous.measured_value}{" "}
                {previous.unit} · <LocalDay value={previous.day}/>
              </>
            )}
          </p>
        )}
        {chem && (
          <p>
            <LocalDay value={chem.day}/> ·{" "}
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
