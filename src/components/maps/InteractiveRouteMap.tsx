"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Car,
  Crosshair,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  Plus,
  Search,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { TANZANIA_PLACES } from "@/lib/driverApi";
import { getRememberedGps, rememberLastGps } from "@/lib/cookies";

export interface MapPoint {
  lat: number;
  lng: number;
  address?: string;
  label?: string;
}

export interface MapDriverMarker {
  id: string;
  name: string;
  lat: number;
  lng: number;
  rating?: number;
  etaMinutes?: number;
  selected?: boolean;
}

export interface MapVehicleMarker {
  id: string;
  title: string;
  lat: number;
  lng: number;
  dailyRateTzs?: number;
}

interface InteractiveRouteMapProps {
  pickup?: MapPoint | null;
  destination?: MapPoint | null;
  stops?: MapPoint[];
  driverMarker?: { lat: number; lng: number; label?: string; speedKmh?: number | null } | null;
  availableDrivers?: MapDriverMarker[];
  nearbyVehicles?: MapVehicleMarker[];
  trail?: Array<{ lat: number; lng: number }>;
  activePinMode?: "pickup" | "destination" | "stop" | null;
  onActivePinModeChange?: (mode: "pickup" | "destination" | "stop") => void;
  onSelectPickup?: (pt: MapPoint) => void;
  onSelectDestination?: (pt: MapPoint) => void;
  onAddStop?: (pt: MapPoint) => void;
  onSelectDriver?: (driverId: string) => void;
  heightClass?: string;
  showSearch?: boolean;
  allowStops?: boolean;
}

interface RouteResponse {
  distance_km: number;
  duration_min: number;
  geometry: { type: "LineString"; coordinates: [number, number][] };
  provider: string;
}

// Reliable OpenStreetMap raster style — 100% free, zero API key, works on every browser & CSP
const UBER_CLEAN_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [
    {
      id: "osm-tiles",
      type: "raster",
      source: "osm",
      minzoom: 0,
      maxzoom: 19,
      paint: {
        "raster-saturation": -0.22,
        "raster-contrast": 0.06,
      },
    },
  ],
};

function createUberPin(kind: "pickup" | "destination" | "stop", label: string): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "flex flex-col items-center select-none";
  const shapeHtml =
    kind === "pickup"
      ? `<div style="width:16px;height:16px;border-radius:9999px;background:#0A0A0A;border:4px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.35);"></div>`
      : kind === "destination"
      ? `<div style="width:16px;height:16px;border-radius:4px;background:#0A0A0A;border:4px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.35);"></div>`
      : `<div style="width:14px;height:14px;border-radius:9999px;background:#d97706;border:3px solid #ffffff;box-shadow:0 3px 8px rgba(0,0,0,0.3);"></div>`;

  wrap.innerHTML = `
    <div style="background:#0A0A0A;color:#ffffff;font-size:11px;font-weight:700;padding:4px 10px;border-radius:10px;box-shadow:0 6px 18px rgba(0,0,0,0.28);white-space:nowrap;max-width:190px;overflow:hidden;text-overflow:ellipsis;margin-bottom:5px;">
      ${label}
    </div>
    ${shapeHtml}
  `;
  return wrap;
}

function createDriverCarPin(label: string, selected = false, live = false): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "flex flex-col items-center select-none cursor-pointer";
  const bg = selected ? "#059669" : "#0A0A0A";
  const ring = live ? "outline:5px solid rgba(16,185,129,0.35);" : "";
  wrap.innerHTML = `
    <div style="display:flex;align-items:center;gap:5px;background:${bg};color:#fff;font-size:10px;font-weight:700;padding:4px 9px;border-radius:9999px;box-shadow:0 6px 16px rgba(0,0,0,0.32);border:2px solid #fff;white-space:nowrap;${ring}">
      <span style="display:inline-block;width:6px;height:6px;border-radius:9999px;background:#34d399;"></span>
      ${label}
    </div>
  `;
  return wrap;
}

async function reverseGeocodeAddress(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      { headers: { Accept: "application/json" } }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        display_name?: string;
        address?: {
          road?: string;
          suburb?: string;
          neighbourhood?: string;
          city?: string;
          town?: string;
        };
      };
      const a = data.address;
      const parts = [a?.road, a?.neighbourhood || a?.suburb, a?.city || a?.town].filter(Boolean);
      if (parts.length >= 2) return parts.join(", ");
      if (data.display_name) return data.display_name.split(",").slice(0, 3).join(", ");
    }
  } catch {
    // fallback below
  }
  return `Pinned (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
}

export function InteractiveRouteMap({
  pickup,
  destination,
  stops = [],
  driverMarker,
  availableDrivers = [],
  nearbyVehicles = [],
  trail = [],
  activePinMode = null,
  onActivePinModeChange,
  onSelectPickup,
  onSelectDestination,
  onAddStop,
  onSelectDriver,
  heightClass = "h-[460px] sm:h-[540px]",
  showSearch = true,
  allowStops = false,
}: InteractiveRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // Search state
  const [searchText, setSearchText] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<
    Array<{ name: string; city: string; lat: number; lng: number }>
  >([]);
  const [locating, setLocating] = useState(false);
  const [gpsAccuracyM, setGpsAccuracyM] = useState<number | null>(null);

  // Route info state
  const [routeInfo, setRouteInfo] = useState<{
    distanceKm: number;
    durationMin: number;
    provider: string;
  } | null>(null);

  const clickCtxRef = useRef({ activePinMode, onSelectPickup, onSelectDestination, onAddStop });
  clickCtxRef.current = { activePinMode, onSelectPickup, onSelectDestination, onAddStop };

  // 1. Initialize MapLibre GL JS with Crisp Uber-Style Carto Voyager Tiles
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const savedGps = getRememberedGps();
    const initialCenter: [number, number] = pickup
      ? [pickup.lng, pickup.lat]
      : destination
      ? [destination.lng, destination.lat]
      : savedGps
      ? [savedGps.lng, savedGps.lat]
      : [39.2083, -6.7924]; // Dar es Salaam

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: UBER_CLEAN_STYLE,
      center: initialCenter,
      zoom: 13,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");

    map.on("load", () => {
      map.addSource("rovanta-route", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "rovanta-route-casing",
        type: "line",
        source: "rovanta-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#ffffff", "line-width": 10, "line-opacity": 0.95 },
      });
      map.addLayer({
        id: "rovanta-route-line",
        type: "line",
        source: "rovanta-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#2563EB", "line-width": 5.5, "line-opacity": 0.95 },
      });

      map.addSource("rovanta-trail", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "rovanta-trail-line",
        type: "line",
        source: "rovanta-trail",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#10b981", "line-width": 4, "line-dasharray": [2, 2] },
      });

      setMapReady(true);
    });

    map.on("click", async (e: maplibregl.MapMouseEvent) => {
      const { activePinMode: mode, onSelectPickup: pickCb, onSelectDestination: destCb, onAddStop: stopCb } =
        clickCtxRef.current;
      if (!mode) return;
      const lat = Number(e.lngLat.lat.toFixed(6));
      const lng = Number(e.lngLat.lng.toFixed(6));
      const address = await reverseGeocodeAddress(lat, lng);
      const pt: MapPoint = { lat, lng, address };
      if (mode === "pickup") pickCb?.(pt);
      else if (mode === "destination") destCb?.(pt);
      else if (mode === "stop") stopCb?.(pt);
    });

    mapRef.current = map;
    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resize map smoothly when expanded/collapsed
  useEffect(() => {
    const id = window.setTimeout(() => mapRef.current?.resize(), 180);
    return () => window.clearTimeout(id);
  }, [expanded]);

  // 2. Render Uber-Style Markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const bounds = new maplibregl.LngLatBounds();
    let hasBounds = false;

    if (pickup) {
      const shortLabel = pickup.address ? `Pickup · ${pickup.address.split(",")[0]}` : "Pickup";
      const m = new maplibregl.Marker({ element: createUberPin("pickup", shortLabel), anchor: "bottom" })
        .setLngLat([pickup.lng, pickup.lat])
        .addTo(map);
      markersRef.current.push(m);
      bounds.extend([pickup.lng, pickup.lat]);
      hasBounds = true;
    }

    if (destination) {
      const shortLabel = destination.address ? `Dropoff · ${destination.address.split(",")[0]}` : "Destination";
      const m = new maplibregl.Marker({ element: createUberPin("destination", shortLabel), anchor: "bottom" })
        .setLngLat([destination.lng, destination.lat])
        .addTo(map);
      markersRef.current.push(m);
      bounds.extend([destination.lng, destination.lat]);
      hasBounds = true;
    }

    stops.forEach((s, idx) => {
      const m = new maplibregl.Marker({ element: createUberPin("stop", `Stop ${idx + 1}`), anchor: "bottom" })
        .setLngLat([s.lng, s.lat])
        .addTo(map);
      markersRef.current.push(m);
      bounds.extend([s.lng, s.lat]);
      hasBounds = true;
    });

    if (driverMarker) {
      const label = driverMarker.speedKmh
        ? `${driverMarker.label || "Driver"} · ${Math.round(driverMarker.speedKmh)} km/h`
        : driverMarker.label || "Live Driver";
      const m = new maplibregl.Marker({ element: createDriverCarPin(label, false, true), anchor: "center" })
        .setLngLat([driverMarker.lng, driverMarker.lat])
        .addTo(map);
      markersRef.current.push(m);
      bounds.extend([driverMarker.lng, driverMarker.lat]);
      hasBounds = true;
    }

    availableDrivers.forEach((d) => {
      const el = createDriverCarPin(
        `${d.name.split(" ")[0]}${d.etaMinutes ? ` · ${d.etaMinutes} min` : ""}`,
        Boolean(d.selected)
      );
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectDriver?.(d.id);
      });
      const m = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([d.lng, d.lat])
        .addTo(map);
      markersRef.current.push(m);
      bounds.extend([d.lng, d.lat]);
      hasBounds = true;
    });

    nearbyVehicles.forEach((v) => {
      const el = createDriverCarPin(v.title.slice(0, 18), false);
      const m = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([v.lng, v.lat])
        .addTo(map);
      markersRef.current.push(m);
      bounds.extend([v.lng, v.lat]);
      hasBounds = true;
    });

    if (hasBounds) {
      const sw = bounds.getSouthWest();
      const ne = bounds.getNorthEast();
      if (Math.abs(sw.lat - ne.lat) < 0.001 && Math.abs(sw.lng - ne.lng) < 0.001) {
        map.easeTo({ center: [sw.lng, sw.lat], zoom: 15, duration: 500 });
      } else {
        map.fitBounds(bounds, { padding: { top: 110, bottom: 80, left: 48, right: 48 }, maxZoom: 15, duration: 550 });
      }
    }
  }, [mapReady, pickup, destination, stops, driverMarker, availableDrivers, nearbyVehicles, onSelectDriver]);

  // 3. Calculate Real Road Route via GraphHopper / OSRM
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource("rovanta-route") as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    if (!pickup || !destination) {
      src.setData({ type: "FeatureCollection", features: [] });
      setRouteInfo(null);
      return;
    }

    let cancelled = false;
    apiFetch<RouteResponse>("/api/v1/routes/calculate", {
      method: "POST",
      body: JSON.stringify({
        origin: { lat: pickup.lat, lng: pickup.lng },
        destination: { lat: destination.lat, lng: destination.lng },
        waypoints: stops.map((s) => ({ lat: s.lat, lng: s.lng })),
      }),
    })
      .then((res) => {
        if (cancelled) return;
        src.setData({
          type: "Feature",
          properties: {},
          geometry: res.geometry,
        });
        // Fit viewport cleanly to the computed shortest road path
        const coords = res.geometry?.coordinates;
        if (Array.isArray(coords) && coords.length >= 2) {
          const rBounds = new maplibregl.LngLatBounds();
          coords.forEach(([cLng, cLat]) => rBounds.extend([cLng, cLat]));
          map.fitBounds(rBounds, {
            padding: { top: 120, bottom: 84, left: 48, right: 48 },
            maxZoom: 15,
            duration: 550,
          });
        }
        setRouteInfo({
          distanceKm: res.distance_km,
          durationMin: res.duration_min,
          provider: res.provider,
        });
      })
      .catch(() => {
        if (cancelled) return;
        src.setData({
          type: "Feature",
          properties: {},
          geometry: {
            type: "LineString",
            coordinates: [
              [pickup.lng, pickup.lat],
              ...stops.map((s) => [s.lng, s.lat] as [number, number]),
              [destination.lng, destination.lat],
            ],
          },
        });
      });

    return () => {
      cancelled = true;
    };
  }, [mapReady, pickup, destination, stops]);

  // 4. Render Live GPS Trail
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource("rovanta-trail") as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    if (trail.length >= 2) {
      src.setData({
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: trail.map((t) => [t.lng, t.lat]),
        },
      });
    } else {
      src.setData({ type: "FeatureCollection", features: [] });
    }
  }, [mapReady, trail]);

  // 5. Location Search via FastAPI /api/v1/locations/search
  const handleSearch = useCallback(async (q: string) => {
    setSearchText(q);
    if (q.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await apiFetch<{
        results: Array<{ name: string; city: string; lat: number; lng: number }>;
      }>(`/api/v1/locations/search?q=${encodeURIComponent(q.trim())}&limit=6`);
      setSearchResults(res.results || []);
    } catch {
      const ql = q.toLowerCase();
      setSearchResults(
        TANZANIA_PLACES.filter((p) => p.name.toLowerCase().includes(ql) || p.city.toLowerCase().includes(ql))
          .slice(0, 6)
          .map((p) => ({ name: p.name, city: p.city, lat: p.lat, lng: p.lng }))
      );
    } finally {
      setSearching(false);
    }
  }, []);

  const pickSearchItem = (item: { name: string; lat: number; lng: number }) => {
    const pt: MapPoint = { lat: item.lat, lng: item.lng, address: item.name };
    if (activePinMode === "destination") onSelectDestination?.(pt);
    else if (activePinMode === "stop") onAddStop?.(pt);
    else onSelectPickup?.(pt);
    mapRef.current?.flyTo({ center: [item.lng, item.lat], zoom: 15, duration: 550 });
    setSearchText("");
    setSearchResults([]);
  };

  // High-Accuracy GPS with Real Street Reverse-Geocoding
  const handleUseMyGps = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setGpsAccuracyM(Math.round(pos.coords.accuracy || 15));
        rememberLastGps(lat, lng);
        const address = await reverseGeocodeAddress(lat, lng);
        const pt: MapPoint = { lat, lng, address };
        if (activePinMode === "destination") onSelectDestination?.(pt);
        else onSelectPickup?.(pt);
        mapRef.current?.flyTo({ center: [lng, lat], zoom: 16, duration: 600 });
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
  };

  return (
    <div
      className={
        expanded
          ? "fixed inset-4 z-50 overflow-hidden rounded-3xl border border-neutral-300 bg-neutral-100 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
          : "relative w-full overflow-hidden rounded-3xl border border-neutral-200 bg-neutral-100 shadow-md dark:border-zinc-800 dark:bg-zinc-900"
      }
    >
      {/* Uber-Style Floating Top Route & Search Card */}
      {(showSearch || onActivePinModeChange) && (
        <div className="absolute left-3 right-3 top-3 z-20 mx-auto max-w-2xl">
          <div className="rounded-2xl border border-neutral-200/90 bg-white/95 p-2.5 shadow-xl backdrop-blur-md dark:border-zinc-800 dark:bg-[#111113]/95">
            {onActivePinModeChange && (
              <div className="mb-2 flex items-center gap-2">
                {/* Uber Pickup -> Destination Visual Rail */}
                <div className="flex flex-col items-center gap-1 pl-1">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      activePinMode === "pickup" ? "bg-emerald-600 ring-4 ring-emerald-500/20" : "bg-[#0A0A0A] dark:bg-white"
                    }`}
                  />
                  <span className="h-3.5 w-0.5 bg-neutral-300 dark:bg-zinc-700" />
                  <span
                    className={`h-2.5 w-2.5 rounded-[2px] ${
                      activePinMode === "destination" ? "bg-rose-600 ring-4 ring-rose-500/20" : "bg-[#0A0A0A] dark:bg-white"
                    }`}
                  />
                </div>

                <div className="grid flex-1 grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onActivePinModeChange("pickup")}
                    className={`flex flex-col rounded-xl px-3 py-1.5 text-left transition-colors cursor-pointer ${
                      activePinMode === "pickup"
                        ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                        : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200/70 dark:bg-zinc-900 dark:text-zinc-200"
                    }`}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wider opacity-70">Pickup Location</span>
                    <span className="truncate text-xs font-semibold">
                      {pickup?.address || "Tap map or search"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onActivePinModeChange("destination")}
                    className={`flex flex-col rounded-xl px-3 py-1.5 text-left transition-colors cursor-pointer ${
                      activePinMode === "destination"
                        ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                        : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200/70 dark:bg-zinc-900 dark:text-zinc-200"
                    }`}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wider opacity-70">Where to?</span>
                    <span className="truncate text-xs font-semibold">
                      {destination?.address || "Tap map or search"}
                    </span>
                  </button>
                </div>

                {allowStops && (
                  <button
                    type="button"
                    onClick={() => onActivePinModeChange("stop")}
                    title="Add extra stop"
                    className={`flex h-11 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                      activePinMode === "stop"
                        ? "border-amber-600 bg-amber-600 text-white"
                        : "border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                    }`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}

            {showSearch && (
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                  <input
                    value={searchText}
                    onChange={(e) => handleSearch(e.target.value)}
                    placeholder={
                      activePinMode === "destination"
                        ? "Search destination street, airport, hotel..."
                        : "Search pickup street, landmark, or city..."
                    }
                    className="h-9 w-full rounded-xl bg-neutral-100 pl-9 pr-8 text-xs font-medium text-[#0A0A0A] outline-none ring-1 ring-transparent focus:bg-white focus:ring-[#0A0A0A] dark:bg-zinc-900 dark:text-white dark:focus:bg-zinc-950 dark:focus:ring-white"
                  />
                  {searching && (
                    <Loader2 className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-neutral-400" />
                  )}
                  {!searching && searchText && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchText("");
                        setSearchResults([]);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-[#0A0A0A] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleUseMyGps}
                  disabled={locating}
                  title="Pin my exact high-accuracy GPS location"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#0A0A0A] px-3 text-[11px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Crosshair className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">My GPS</span>
                </button>

                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  title={expanded ? "Exit full screen" : "Expand map"}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 cursor-pointer"
                >
                  {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </button>
              </div>
            )}

            {searchResults.length > 0 && (
              <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-neutral-200 bg-white shadow-lg dark:border-zinc-800 dark:bg-zinc-950">
                {searchResults.map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => pickSearchItem(r)}
                    className="flex w-full items-center gap-2.5 border-b border-neutral-100 px-3 py-2.5 text-left text-xs hover:bg-neutral-50 last:border-0 dark:border-zinc-800 dark:hover:bg-zinc-900 cursor-pointer"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0A0A0A] dark:text-white" />
                    <span className="truncate font-medium">{r.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full-Bleed MapLibre GL Canvas */}
      <div ref={containerRef} className={expanded ? "h-full w-full" : `min-h-[420px] w-full ${heightClass}`} />

      {/* Uber-Style Bottom Floating Trip Telemetry Pill */}
      {(routeInfo || availableDrivers.length > 0 || gpsAccuracyM !== null) && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-2">
          {routeInfo && (
            <div className="flex items-center gap-2 rounded-2xl bg-[#0A0A0A]/95 px-3.5 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur">
              <Navigation className="h-3.5 w-3.5 text-sky-400" />
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sky-300">
                Shortest Path
              </span>
              <span className="font-mono font-bold">{routeInfo.distanceKm} km</span>
              <span className="opacity-40">·</span>
              <span>~{routeInfo.durationMin} min</span>
            </div>
          )}
          {availableDrivers.length > 0 && (
            <div className="flex items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white/95 px-3 py-2 text-[11px] font-bold text-[#0A0A0A] shadow-lg backdrop-blur dark:border-zinc-700 dark:bg-zinc-950/95 dark:text-white">
              <Car className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                {availableDrivers.length} nearby driver{availableDrivers.length === 1 ? "" : "s"}
              </span>
            </div>
          )}
          {gpsAccuracyM !== null && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/90 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-300 shadow-lg backdrop-blur">
              GPS ±{gpsAccuracyM}m
            </div>
          )}
        </div>
      )}
    </div>
  );
}
