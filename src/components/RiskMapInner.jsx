"use client";

import {Label} from "@/context/LanguageContext";
import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

function clusterPins(pins, zoom) {
  if (pins.length <= 40 || zoom >= 13) {
    return pins.map((p) => ({ type: "single", pin: p }));
  }
  const gridDeg = zoom <= 8 ? 0.25 : zoom <= 10 ? 0.08 : 0.025;
  const buckets = new Map();
  for (const p of pins) {
    const key = `${Math.floor(p.lat / gridDeg)}:${Math.floor(p.lng / gridDeg)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(p);
  }
  const result = [];
  for (const group of buckets.values()) {
    if (group.length === 1) {
      result.push({ type: "single", pin: group[0] });
    } else {
      const lat = group.reduce((s, g) => s + g.lat, 0) / group.length;
      const lng = group.reduce((s, g) => s + g.lng, 0) / group.length;
      result.push({ type: "cluster", lat, lng, count: group.length, items: group });
    }
  }
  return result;
}

export function RiskMapInner({ pins = [], focus, selectedPin, onSelectPin, onConfirmPoint, onCancelPoint, confirmLabel, cancelLabel, userLocation, userLocationLabel = "Your location", label = "Water monitoring, OSM infrastructure, and community spatial map" }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const fittedExtent = useRef("");
  const [viewport, setViewport] = useState(0);
  const extent = useMemo(() => pins.length ? L.latLngBounds(pins.map(p => [p.lat, p.lng])) : null, [pins]);
  const [tileStatus, setTileStatus] = useState("loading");
  const tileLoadedRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [13.0, 75.5],
      zoom: 9,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
    });

    const tileLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    });

    tileLayer.on("tileload", () => {
      tileLoadedRef.current = true;
      setTileStatus("ready");
    });

    tileLayer.on("tileerror", () => {
      if (!tileLoadedRef.current) {
        setTileStatus("error");
      }
    });

    tileLayer.addTo(map);

    // A fit or resize can emit both events together. Draw the final viewport once.
    let frame;
    map.on("moveend resize", () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(()=>setViewport(version=>version+1));
    });

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      cancelAnimationFrame(frame);
      if (resizeObserver) resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      fittedExtent.current = "";
      tileLoadedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!layerRef.current || !mapRef.current) return;
    layerRef.current.clearLayers();
    if (userLocation?.picking) { fittedExtent.current = ""; return; }

    const map = mapRef.current;
    const signature = extent?.toBBoxString() || "";
    if (!userLocation && extent && fittedExtent.current !== signature) {
      map.fitBounds(extent, { padding: [36, 36], maxZoom: 13, animate: false });
    }
    fittedExtent.current = userLocation ? "" : signature;
    const visible = map.getBounds().pad(0.12);
    const zoomLevel = map.getZoom();
    const visiblePins = pins.filter(p => visible.contains([p.lat, p.lng]));
    const active = visiblePins.find(pin => pin.id === selectedPin?.id);
    const clustered = clusterPins(active ? visiblePins.filter(pin => pin !== active) : visiblePins, zoomLevel);
    if (active) clustered.push({ type: "single", pin: active });

    for (const item of clustered) {
      if (item.type === "cluster") {
        const marker = L.marker([item.lat, item.lng], {
          icon: L.divIcon({
            className: "",
            html: `<div style="background:#101C2C;color:#DDF4F5;border:2px solid #16B8B0;border-radius:9999px;width:30px;height:30px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;">${item.count}</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15],
          }),
        });
        marker.on("click", () => {
          mapRef.current.setView([item.lat, item.lng], Math.min(14, zoomLevel + 2), {
            animate: false,
          });
        });
        marker.bindTooltip(`${item.count} features in cluster (click to zoom)`, {
          direction: "top",
        });
        marker.addTo(layerRef.current);

      } else {
        const pin = item.pin;
        const marker = L.circleMarker([pin.lat, pin.lng], {
          radius: selectedPin?.id === pin.id ? 9 : 7,
          color: pin.strokeColor,
          weight: selectedPin?.id === pin.id ? 3 : 2,
          fillColor: pin.fillColor,
          fillOpacity: 0.9,
        });
        marker.on("click", () => {
          onSelectPin(pin);
        });
        const title = document.createElement("span");
        title.textContent = pin.title;
        marker.bindTooltip(title, { direction: "top", className: "eco-map-tooltip" });
        marker.addTo(layerRef.current);

      }
    }

  }, [extent, pins, selectedPin, onSelectPin, userLocation, viewport]);

  const latitude = focus?.[0], longitude = focus?.[1];
  useEffect(() => {
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) mapRef.current?.setView([latitude, longitude], 12, {animate:false});
  }, [latitude,longitude]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userLocation) return;
    if (userLocation.picking) {
      map.fitBounds([[11.5,74],[18.5,78.7]], {animate:false});
      const zoomToPoint = event => map.setView(event.latlng, Math.min(18,map.getZoom()+2), {animate:false});
      map.on("click",zoomToPoint);
      containerRef.current?.focus();
      return () => {map.off("click",zoomToPoint);};
    }
    const { point } = userLocation;
    const marker = L.marker(point, {
      icon: L.divIcon({ className: "eco-user-location", iconSize: [19, 19], iconAnchor: [9.5, 9.5] }),
      title: userLocationLabel,
      zIndexOffset: 1000,
    }).addTo(map);
    marker.getElement()?.setAttribute("aria-label", userLocationLabel);
    const popup = document.createElement("span");
    popup.textContent = userLocationLabel;
    marker.bindPopup(popup);
    return () => { marker.remove(); };
  }, [userLocation, userLocationLabel]);

  useEffect(() => {
    if (!userLocation || userLocation.picking) return;
    if (userLocation.overview && extent) {
      mapRef.current?.fitBounds(L.latLngBounds(extent.getSouthWest(),extent.getNorthEast()).extend(userLocation.point),
        { padding: [28,28], maxZoom: 15, animate: false });
      return;
    }
    const zoom = userLocation.accuracy > 1500 ? 11 : userLocation.accuracy > 250 ? 13 : 15;
    mapRef.current?.setView(userLocation.point, zoom, { animate: false });
  }, [userLocation, extent]);

  return (
    <>
    <div className="relative">
      <div
        ref={containerRef}
        className="eco-map"
        aria-label={label}
      />
      {userLocation?.picking && <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/90 text-3xl leading-none text-green-950">⊕</span>}
      {tileStatus === "loading" && (
        <div className="pointer-events-none absolute top-3 right-3 z-[400] rounded border border-[#D5E0E8] bg-white/95 px-2.5 py-1 text-xs text-[#3D566B]">
          Loading OpenStreetMap tiles...
        </div>
      )}
      {tileStatus === "error" && (
        <div
          role="status"
          className="absolute bottom-3 left-3 right-3 z-[400] rounded border border-amber-700 bg-amber-50/95 px-3 py-2 text-xs text-amber-950"
        >
          <Label>Map tiles unavailable — OpenStreetMap tile server did not respond. Vector markers remain interactive.</Label>
        </div>
      )}
    </div>
    {userLocation?.picking && <div className="my-3 flex flex-wrap gap-2">
      <button type="button" className="eco-page-action" disabled={tileStatus !== "ready"} onClick={()=>{
        const centre = mapRef.current.getCenter().wrap();
        onConfirmPoint([centre.lat,centre.lng]);
      }}>{confirmLabel}</button>
      <button type="button" className="eco-page-action" onClick={onCancelPoint}>{cancelLabel}</button>
    </div>}
    </>
  );
}
