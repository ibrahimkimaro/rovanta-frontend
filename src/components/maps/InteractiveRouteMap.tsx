"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Crosshair,
  Flag,
  Loader2,
  MapPin,
  Navigation,
  Search,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { TANZANIA_PLACES } from "@/lib/driverApi";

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

const OSM_STYLE: maplibregl.StyleSpecification = {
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
    },
  ],
};

function createPinEl(bg: string, label: string, pulse = false): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "flex flex-col items-center select-none cursor-pointer";
  wrap.innerHTML = `
    <div style="background:${bg};color:#fff;font-size:10px;font-weight:700;padding:3px 8px;border-radius:9999px;box-shadow:0 4px 12px rgba(0,0,0,0.3);border:2px solid #fff;white-space:nowrap;${
      pulse ? "outline:4px solid rgba(16,185,129,0.35);" : ""
    }">${label}</div>
    <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid ${bg};margin-top:-1px;"></div>
  `;
  return wrap;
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
  heightClass = "h-[360px] sm:h-[420px]",
  showSearch = true,
  allowStops = false,
}: InteractiveRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);

  // Search state (powered by FastAPI /api/v1/locations/search)
  const [searchText, setSearchText] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<
    Array<{ name: string; city: string; lat: number; lng: number }>
  >([]);
  const [locating, setLocating] = useState(false);

  // Route info state (powered by FastAPI /api/v1/routes/calculate -> GraphHopper / OSRM)
  const [routeInfo, setRouteInfo] = useState<{
    distanceKm: number;
    durationMin: number;
    provider: string;
  } | null>(null);

  // Keep latest callbacks in refs for MapLibre click handler
  const clickCtxRef = useRef({ activePinMode, onSelectPickup, onSelectDestination, onAddStop });
  clickCtxRef.current = { activePinMode, onSelectPickup, onSelectDestination, onAddStop };

  // 1. Initialize MapLibre GL JS + OpenStreetMap
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const initialCenter: [number, number] = pickup
      ? [pickup.lng, pickup.lat]
      : destination
      ? [destination.lng, destination.lat]
      : [39.2083, -6.7924]; // Dar es Salaam

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OSM_STYLE,
      center: initialCenter,
      zoom: 12,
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
        paint: { "line-color": "#ffffff", "line-width": 7, "line-opacity": 0.9 },
      });
      map.addLayer({
        id: "rovanta-route-line",
        type: "line",
        source: "rovanta-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#0A0A0A", "line-width": 4 },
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
        paint: { "line-color": "#10b981", "line-width": 3.5, "line-dasharray": [2, 2] },
      });

      setMapReady(true);
    });

    map.on("click", (e: maplibregl.MapMouseEvent) => {
      const { activePinMode: mode, onSelectPickup: pickCb, onSelectDestination: destCb, onAddStop: stopCb } =
        clickCtxRef.current;
      if (!mode) return;
      const lat = Number(e.lngLat.lat.toFixed(6));
      const lng = Number(e.lngLat.lng.toFixed(6));
      const pt: MapPoint = { lat, lng, address: `Pinned (${lat.toFixed(4)}, ${lng.toFixed(4)})` };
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

  // 2. Render Markers (Pickup, Destination, Stops, Live Driver, Nearby Drivers, Nearby Vehicles)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const bounds = new maplibregl.LngLatBounds();
    let hasBounds = false;

    if (pickup) {
      const m = new maplibregl.Marker({ element: createPinEl("#059669", "Pickup"), anchor: "bottom" })
        .setLngLat([pickup.lng, pickup.lat])
        .addTo(map);
      markersRef.current.push(m);
      bounds.extend([pickup.lng, pickup.lat]);
      hasBounds = true;
    }

    if (destination) {
      const m = new maplibregl.Marker({ element: createPinEl("#e11d48", "Destination"), anchor: "bottom" })
        .setLngLat([destination.lng, destination.lat])
        .addTo(map);
      markersRef.current.push(m);
      bounds.extend([destination.lng, destination.lat]);
      hasBounds = true;
    }

    stops.forEach((s, idx) => {
      const m = new maplibregl.Marker({ element: createPinEl("#d97706", `Stop ${idx + 1}`), anchor: "bottom" })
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
      const m = new maplibregl.Marker({ element: createPinEl("#0A0A0A", label, true), anchor: "bottom" })
        .setLngLat([driverMarker.lng, driverMarker.lat])
        .addTo(map);
      markersRef.current.push(m);
      bounds.extend([driverMarker.lng, driverMarker.lat]);
      hasBounds = true;
    }

    availableDrivers.forEach((d) => {
      const el = createPinEl(
        d.selected ? "#0A0A0A" : "#2563eb",
        `${d.name.split(" ")[0]}${d.etaMinutes ? ` · ${d.etaMinutes}m` : ""}`
      );
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectDriver?.(d.id);
      });
      const m = new maplibregl.Marker({ element: el, anchor: "bottom" })
        .setLngLat([d.lng, d.lat])
        .addTo(map);
      markersRef.current.push(m);
      bounds.extend([d.lng, d.lat]);
      hasBounds = true;
    });

    nearbyVehicles.forEach((v) => {
      const el = createPinEl("#4f46e5", v.title.slice(0, 18));
      const m = new maplibregl.Marker({ element: el, anchor: "bottom" })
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
        map.easeTo({ center: [sw.lng, sw.lat], zoom: 14, duration: 500 });
      } else {
        map.fitBounds(bounds, { padding: 56, maxZoom: 15, duration: 550 });
      }
    }
  }, [mapReady, pickup, destination, stops, driverMarker, availableDrivers, nearbyVehicles, onSelectDriver]);

  // 3. Calculate Real Road Route via GraphHopper / OSRM (/api/v1/routes/calculate)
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
      }>(`/api/v1/locations/search?q=${encodeURIComponent(q.trim())}&limit=5`);
      setSearchResults(res.results || []);
    } catch {
      const ql = q.toLowerCase();
      setSearchResults(
        TANZANIA_PLACES.filter((p) => p.name.toLowerCase().includes(ql) || p.city.toLowerCase().includes(ql))
          .slice(0, 5)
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
    mapRef.current?.flyTo({ center: [item.lng, item.lat], zoom: 14, duration: 500 });
    setSearchText("");
    setSearchResults([]);
  };

  const handleUseMyGps = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt: MapPoint = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          address: "My Current GPS Location",
        };
        if (activePinMode === "destination") onSelectDestination?.(pt);
        else onSelectPickup?.(pt);
        mapRef.current?.flyTo({ center: [pt.lng, pt.lat], zoom: 15, duration: 500 });
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 dark:border-zinc-800 dark:bg-zinc-900">
      {/* Top Floating Search & Pin Mode Bar */}
      {(showSearch || onActivePinModeChange) && (
        <div className="absolute left-3 right-3 top-3 z-10 flex flex-wrap items-center gap-2">
          {showSearch && (
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <input
                value={searchText}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="Search Tanzania place, airport, street..."
                className="h-9 w-full rounded-xl border border-neutral-200 bg-white/95 pl-8 pr-8 text-xs text-[#0A0A0A] shadow-md backdrop-blur focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/95 dark:text-white"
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

              {searchResults.length > 0 && (
                <div className="mt-1 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-950">
                  {searchResults.map((r, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => pickSearchItem(r)}
                      className="flex w-full items-center gap-2 border-b border-neutral-100 px-3 py-2 text-left text-xs hover:bg-neutral-50 last:border-0 dark:border-zinc-800 dark:hover:bg-zinc-900 cursor-pointer"
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span className="truncate">{r.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {onActivePinModeChange && (
            <div className="flex items-center gap-1 rounded-xl border border-neutral-200 bg-white/95 p-1 shadow-md backdrop-blur dark:border-zinc-700 dark:bg-zinc-950/95">
              <button
                type="button"
                onClick={() => onActivePinModeChange("pickup")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  activePinMode === "pickup"
                    ? "bg-emerald-600 text-white"
                    : "text-neutral-600 hover:bg-neutral-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                <MapPin className="h-3 w-3" /> Pickup
              </button>
              <button
                type="button"
                onClick={() => onActivePinModeChange("destination")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  activePinMode === "destination"
                    ? "bg-rose-600 text-white"
                    : "text-neutral-600 hover:bg-neutral-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                <Flag className="h-3 w-3" /> Destination
              </button>
              {allowStops && (
                <button
                  type="button"
                  onClick={() => onActivePinModeChange("stop")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    activePinMode === "stop"
                      ? "bg-amber-600 text-white"
                      : "text-neutral-600 hover:bg-neutral-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  }`}
                >
                  + Stop
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleUseMyGps}
            disabled={locating}
            title="Use My Current GPS"
            className="flex h-9 items-center gap-1 rounded-xl border border-neutral-200 bg-white/95 px-2.5 text-[11px] font-semibold shadow-md backdrop-blur hover:bg-neutral-50 dark:border-zinc-700 dark:bg-zinc-950/95 cursor-pointer"
          >
            {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Crosshair className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">GPS</span>
          </button>
        </div>
      )}

      {/* MapLibre GL Canvas */}
      <div ref={containerRef} className={`w-full ${heightClass}`} />

      {/* Bottom-Left Live Route Distance & ETA Pill */}
      {routeInfo && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex items-center gap-2 rounded-xl border border-neutral-200 bg-white/95 px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur dark:border-zinc-700 dark:bg-zinc-950/95">
          <Navigation className="h-3.5 w-3.5 text-emerald-600" />
          <span className="font-mono font-bold">{routeInfo.distanceKm} km</span>
          <span className="text-neutral-400">·</span>
          <span>~{routeInfo.durationMin} min</span>
          <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[9px] uppercase text-neutral-500 dark:bg-zinc-800">
            OSM / {routeInfo.provider === "graphhopper" ? "GraphHopper" : "Road"}
          </span>
        </div>
      )}
    </div>
  );
}
