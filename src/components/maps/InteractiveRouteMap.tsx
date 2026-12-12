"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Crosshair,
  Flag,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Search,
  Star,
  UserCheck,
  X,
} from "lucide-react";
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

interface InteractiveRouteMapProps {
  pickup?: MapPoint | null;
  destination?: MapPoint | null;
  stops?: MapPoint[];
  driverMarker?: { lat: number; lng: number; label?: string; speedKmh?: number | null } | null;
  availableDrivers?: MapDriverMarker[];
  trail?: Array<{ lat: number; lng: number }>;
  /** Which pin drops when user clicks the map. Undefined = view-only / tracking mode */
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

const TILE_SIZE = 256;

function latLngToWorld(lat: number, lng: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const sin = Math.sin((clampedLat * Math.PI) / 180);
  const x = ((lng + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldToLatLng(x: number, y: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(Math.max(0, 1 - x)));
}

function nearestPresetLabel(lat: number, lng: number): string {
  let best = TANZANIA_PLACES[0];
  let bestDist = Infinity;
  for (const p of TANZANIA_PLACES) {
    const d = haversineKm({ lat, lng }, p);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (bestDist < 3.5) return best.name;
  return `Near ${best.city} (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
}

export function InteractiveRouteMap({
  pickup,
  destination,
  stops = [],
  driverMarker,
  availableDrivers = [],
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
  const [size, setSize] = useState({ w: 720, h: 380 });
  const [center, setCenter] = useState<{ lat: number; lng: number }>(() => {
    if (driverMarker) return { lat: driverMarker.lat, lng: driverMarker.lng };
    if (pickup) return { lat: pickup.lat, lng: pickup.lng };
    return { lat: -6.7924, lng: 39.2583 }; // Dar es Salaam default
  });
  const [zoom, setZoom] = useState<number>(12);

  // Drag state
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startWorldX: number;
    startWorldY: number;
    moved: boolean;
  } | null>(null);

  // Search / GPS state
  const [searchText, setSearchText] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [remoteResults, setRemoteResults] = useState<Array<{ name: string; lat: number; lng: number }>>([]);
  const [searching, setSearching] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);

  // Measure map viewport cleanly
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ w: rect.width, h: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Re-center smoothly when live driver moves (if in tracking mode without pin editing)
  const lastDriverPosRef = useRef<string | null>(null);
  useEffect(() => {
    if (!driverMarker || activePinMode) return;
    const key = `${driverMarker.lat.toFixed(4)},${driverMarker.lng.toFixed(4)}`;
    if (lastDriverPosRef.current === key) return;
    lastDriverPosRef.current = key;
    setCenter({ lat: driverMarker.lat, lng: driverMarker.lng });
  }, [driverMarker, activePinMode]);

  const fitAllPoints = useCallback(() => {
    const pts: Array<{ lat: number; lng: number }> = [];
    if (pickup) pts.push(pickup);
    stops.forEach((s) => pts.push(s));
    if (destination) pts.push(destination);
    if (driverMarker) pts.push(driverMarker);
    if (pts.length === 0) return;
    if (pts.length === 1) {
      setCenter({ lat: pts[0].lat, lng: pts[0].lng });
      setZoom(14);
      return;
    }
    const minLat = Math.min(...pts.map((p) => p.lat));
    const maxLat = Math.max(...pts.map((p) => p.lat));
    const minLng = Math.min(...pts.map((p) => p.lng));
    const maxLng = Math.max(...pts.map((p) => p.lng));
    setCenter({ lat: (minLat + maxLat) / 2, lng: (minLng + maxLng) / 2 });
    const span = Math.max(maxLat - minLat, maxLng - minLng);
    if (span < 0.015) setZoom(15);
    else if (span < 0.04) setZoom(14);
    else if (span < 0.09) setZoom(13);
    else if (span < 0.2) setZoom(12);
    else if (span < 0.45) setZoom(11);
    else if (span < 1.0) setZoom(10);
    else if (span < 2.5) setZoom(8);
    else setZoom(7);
  }, [pickup, destination, stops, driverMarker]);

  // Reverse geocode clicked point via OSM Nominatim with graceful fallback
  const resolvePointLabel = async (lat: number, lng: number): Promise<string> => {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3000);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16`,
        { signal: ctrl.signal, headers: { Accept: "application/json" } }
      );
      clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as { display_name?: string; name?: string };
        if (data.display_name) {
          return data.display_name.split(",").slice(0, 3).join(",").trim();
        }
      }
    } catch {
      // Offline / blocked -> fallback immediately
    }
    return nearestPresetLabel(lat, lng);
  };

  const applySelectedLocation = (lat: number, lng: number, address: string) => {
    const pt: MapPoint = { lat, lng, address };
    setCenter({ lat, lng });
    if (zoom < 13) setZoom(13);
    if (activePinMode === "destination") {
      onSelectDestination?.(pt);
    } else if (activePinMode === "stop") {
      onAddStop?.(pt);
    } else {
      onSelectPickup?.(pt);
    }
  };

  const handleUseMyGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const addr = await resolvePointLabel(lat, lng);
        setZoom(15);
        applySelectedLocation(lat, lng, addr);
        setGpsBusy(false);
      },
      () => {
        setGpsBusy(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Place search (local Tanzania presets + optional live OSM Nominatim)
  const localMatches = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return TANZANIA_PLACES.slice(0, 8);
    return TANZANIA_PLACES.filter(
      (p) => p.name.toLowerCase().includes(q) || p.city.toLowerCase().includes(q)
    );
  }, [searchText]);

  const handleRemoteSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    if (q.length < 2) return;
    setSearching(true);
    setSearchOpen(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=tz&limit=5&q=${encodeURIComponent(q)}`
      );
      if (res.ok) {
        const list = (await res.json()) as Array<{ display_name: string; lat: string; lon: string }>;
        setRemoteResults(
          list.map((it) => ({
            name: it.display_name.split(",").slice(0, 3).join(",").trim(),
            lat: Number(it.lat),
            lng: Number(it.lon),
          }))
        );
      }
    } catch {
      setRemoteResults([]);
    } finally {
      setSearching(false);
    }
  };

  // World coordinate math for tiles & overlays
  const centerWorld = latLngToWorld(center.lat, center.lng, zoom);
  const topLeftWorldX = centerWorld.x - size.w / 2;
  const topLeftWorldY = centerWorld.y - size.h / 2;

  const project = useCallback(
    (lat: number, lng: number) => {
      const w = latLngToWorld(lat, lng, zoom);
      return { x: w.x - topLeftWorldX, y: w.y - topLeftWorldY };
    },
    [zoom, topLeftWorldX, topLeftWorldY]
  );

  // Visible OSM tiles
  const tiles = useMemo(() => {
    const maxIndex = Math.pow(2, zoom);
    const minTileX = Math.floor(topLeftWorldX / TILE_SIZE);
    const maxTileX = Math.floor((topLeftWorldX + size.w) / TILE_SIZE);
    const minTileY = Math.floor(topLeftWorldY / TILE_SIZE);
    const maxTileY = Math.floor((topLeftWorldY + size.h) / TILE_SIZE);
    const out: Array<{ key: string; url: string; left: number; top: number }> = [];
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        if (ty < 0 || ty >= maxIndex) continue;
        const wrappedX = ((tx % maxIndex) + maxIndex) % maxIndex;
        out.push({
          key: `${zoom}-${wrappedX}-${ty}-${tx}`,
          url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
          left: tx * TILE_SIZE - topLeftWorldX,
          top: ty * TILE_SIZE - topLeftWorldY,
        });
      }
    }
    return out;
  }, [zoom, topLeftWorldX, topLeftWorldY, size.w, size.h]);

  // Pointer drag & click-to-drop-marker handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-map-control='true']")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startWorldX: centerWorld.x,
      startWorldY: centerWorld.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 5) d.moved = true;
    if (!d.moved) return;
    const next = worldToLatLng(d.startWorldX - dx, d.startWorldY - dy, zoom);
    setCenter(next);
  };

  const handlePointerUp = async (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || d.moved || !activePinMode) return;
    if ((e.target as HTMLElement).closest("[data-map-control='true']")) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const ll = worldToLatLng(topLeftWorldX + clickX, topLeftWorldY + clickY, zoom);
    const immediateLabel = nearestPresetLabel(ll.lat, ll.lng);
    applySelectedLocation(ll.lat, ll.lng, immediateLabel);
    // Refine address asynchronously via Nominatim
    const refined = await resolvePointLabel(ll.lat, ll.lng);
    if (refined && refined !== immediateLabel) {
      if (activePinMode === "destination") onSelectDestination?.({ ...ll, address: refined });
      else if (activePinMode === "pickup") onSelectPickup?.({ ...ll, address: refined });
    }
  };

  // Route polyline & distance calculation
  const routePoints = useMemo(() => {
    const arr: Array<{ lat: number; lng: number }> = [];
    if (pickup) arr.push(pickup);
    stops.forEach((s) => arr.push(s));
    if (destination) arr.push(destination);
    return arr;
  }, [pickup, stops, destination]);

  const routeDistanceKm = useMemo(() => {
    if (routePoints.length < 2) return null;
    let total = 0;
    for (let i = 0; i < routePoints.length - 1; i++) {
      total += haversineKm(routePoints[i], routePoints[i + 1]) * 1.25;
    }
    return Number(total.toFixed(1));
  }, [routePoints]);

  const routeSvgPath = useMemo(() => {
    if (routePoints.length < 2) return "";
    return routePoints
      .map((p, idx) => {
        const pt = project(p.lat, p.lng);
        return `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      })
      .join(" ");
  }, [routePoints, project]);

  const trailSvgPath = useMemo(() => {
    if (trail.length < 2) return "";
    return trail
      .map((p, idx) => {
        const pt = project(p.lat, p.lng);
        return `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      })
      .join(" ");
  }, [trail, project]);

  const pickupPx = pickup ? project(pickup.lat, pickup.lng) : null;
  const destPx = destination ? project(destination.lat, destination.lng) : null;
  const liveDriverPx = driverMarker ? project(driverMarker.lat, driverMarker.lng) : null;

  return (
    <div className="space-y-2.5">
      {/* Top Interactive Controls: Pin Mode Selector + Location Search + GPS */}
      {(showSearch || activePinMode !== null) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {activePinMode !== null && onActivePinModeChange && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onActivePinModeChange("pickup")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                  activePinMode === "pickup"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "border border-neutral-200 bg-white text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                }`}
              >
                <MapPin className="h-3.5 w-3.5" /> Set Pickup Pin
              </button>
              <button
                type="button"
                onClick={() => onActivePinModeChange("destination")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                  activePinMode === "destination"
                    ? "bg-[#0A0A0A] text-white shadow-sm dark:bg-white dark:text-[#0A0A0A]"
                    : "border border-neutral-200 bg-white text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                }`}
              >
                <Flag className="h-3.5 w-3.5" /> Set Destination Pin
              </button>
              {allowStops && (
                <button
                  type="button"
                  onClick={() => onActivePinModeChange("stop")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                    activePinMode === "stop"
                      ? "bg-sky-600 text-white shadow-sm"
                      : "border border-neutral-200 bg-white text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Stop Pin
                </button>
              )}
            </div>
          )}

          {showSearch && (
            <div className="relative flex-1 sm:max-w-sm">
              <form onSubmit={handleRemoteSearch} className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                  <input
                    value={searchText}
                    onFocus={() => setSearchOpen(true)}
                    onChange={(e) => {
                      setSearchText(e.target.value);
                      setSearchOpen(true);
                    }}
                    placeholder={
                      activePinMode === "destination"
                        ? "Search destination in Tanzania..."
                        : activePinMode === "stop"
                        ? "Search stop landmark..."
                        : "Search pickup place or landmark..."
                    }
                    className="h-9 w-full rounded-full border border-neutral-200 bg-white pl-8 pr-7 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                  />
                  {searchText && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchText("");
                        setRemoteResults([]);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleUseMyGps}
                  disabled={gpsBusy}
                  title="Use my current GPS location"
                  className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-white cursor-pointer"
                >
                  {gpsBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Crosshair className="h-3.5 w-3.5 text-emerald-600" />}
                  <span className="hidden sm:inline">GPS</span>
                </button>
              </form>

              {searchOpen && (localMatches.length > 0 || remoteResults.length > 0 || searching) && (
                <div className="rv-surface absolute left-0 right-0 top-10 z-30 max-h-60 overflow-y-auto rounded-2xl border p-1.5 shadow-xl">
                  <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    <span>{searching ? "Searching OpenStreetMap…" : "Tanzania Places & Search"}</span>
                    <button type="button" onClick={() => setSearchOpen(false)} className="text-neutral-400 hover:text-[#0A0A0A] cursor-pointer">
                      Close
                    </button>
                  </div>
                  {[...remoteResults, ...localMatches].slice(0, 10).map((place, idx) => (
                    <button
                      key={`${place.name}-${idx}`}
                      type="button"
                      onClick={() => {
                        applySelectedLocation(place.lat, place.lng, place.name);
                        setSearchText(place.name);
                        setSearchOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs hover:bg-neutral-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span className="truncate font-medium">{place.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Interactive Map Canvas */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={`relative w-full overflow-hidden rounded-2xl border border-neutral-200 bg-[#e8edf2] select-none touch-none dark:border-zinc-800 dark:bg-zinc-900 ${heightClass} ${
          activePinMode ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"
        }`}
      >
        {/* Subtle fallback coordinate grid behind OSM tiles */}
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(100,116,139,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(100,116,139,0.22) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />

        {/* OpenStreetMap Slippy Tiles */}
        <div className="pointer-events-none absolute inset-0">
          {tiles.map((t) => (
            <img
              key={t.key}
              src={t.url}
              alt=""
              draggable={false}
              className="absolute h-[256px] w-[256px] max-w-none select-none dark:brightness-[0.82] dark:contrast-[1.08]"
              style={{ left: `${t.left}px`, top: `${t.top}px` }}
            />
          ))}
        </div>

        {/* SVG Route & GPS Breadcrumb Trail Layer */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          {routeSvgPath && (
            <>
              <path
                d={routeSvgPath}
                fill="none"
                stroke="#ffffff"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.85"
              />
              <path
                d={routeSvgPath}
                fill="none"
                stroke="#0A0A0A"
                strokeWidth="3.2"
                strokeDasharray="8 6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}
          {trailSvgPath && (
            <path
              d={trailSvgPath}
              fill="none"
              stroke="#10b981"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>

        {/* Available Verified Driver Markers */}
        {availableDrivers.map((drv) => {
          const px = project(drv.lat, drv.lng);
          if (px.x < -40 || px.x > size.w + 40 || px.y < -40 || px.y > size.h + 40) return null;
          return (
            <button
              key={drv.id}
              type="button"
              data-map-control="true"
              onClick={() => onSelectDriver?.(drv.id)}
              style={{ left: `${px.x}px`, top: `${px.y}px` }}
              className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-full border-2 px-2.5 py-1 text-[10px] font-bold shadow-lg transition-transform hover:scale-105 cursor-pointer ${
                drv.selected
                  ? "border-emerald-400 bg-[#0A0A0A] text-white scale-110"
                  : "border-white bg-white text-[#0A0A0A] dark:border-zinc-900 dark:bg-zinc-900 dark:text-white"
              }`}
              title={`${drv.name} · ETA ~${drv.etaMinutes || 15} min`}
            >
              <UserCheck className="h-3 w-3 text-emerald-500" />
              <span className="max-w-[85px] truncate">{drv.name.split(" ")[0]}</span>
              {drv.rating && (
                <span className="inline-flex items-center gap-0.5 text-amber-500">
                  <Star className="h-2.5 w-2.5 fill-current" />
                  {drv.rating.toFixed(1)}
                </span>
              )}
            </button>
          );
        })}

        {/* Stop Markers */}
        {stops.map((st, idx) => {
          const px = project(st.lat, st.lng);
          return (
            <div
              key={`${st.lat}-${st.lng}-${idx}`}
              style={{ left: `${px.x}px`, top: `${px.y}px` }}
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full"
            >
              <div className="flex flex-col items-center">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-sky-600 text-[11px] font-extrabold text-white shadow-lg">
                  {idx + 1}
                </span>
                <span className="h-2 w-0.5 bg-sky-700" />
              </div>
            </div>
          );
        })}

        {/* Pickup Marker (Emerald Pin) */}
        {pickupPx && (
          <div
            style={{ left: `${pickupPx.x}px`, top: `${pickupPx.y}px` }}
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full"
          >
            <div className="flex flex-col items-center">
              <div className="mb-1 max-w-[170px] truncate rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-md">
                Pickup{pickup?.address ? ` · ${pickup.address.split(",")[0]}` : ""}
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-emerald-600 text-white shadow-xl">
                <MapPin className="h-4 w-4" />
              </div>
              <div className="h-2 w-2 -mt-1 rotate-45 bg-emerald-600" />
            </div>
          </div>
        )}

        {/* Destination Marker (Dark Pin) */}
        {destPx && (
          <div
            style={{ left: `${destPx.x}px`, top: `${destPx.y}px` }}
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full"
          >
            <div className="flex flex-col items-center">
              <div className="mb-1 max-w-[170px] truncate rounded-full bg-[#0A0A0A] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-md">
                Dropoff{destination?.address ? ` · ${destination.address.split(",")[0]}` : ""}
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#0A0A0A] text-white shadow-xl">
                <Flag className="h-4 w-4" />
              </div>
              <div className="h-2 w-2 -mt-1 rotate-45 bg-[#0A0A0A]" />
            </div>
          </div>
        )}

        {/* Live Driver Tracking Marker (Pulsing Beacon) */}
        {liveDriverPx && (
          <div
            style={{ left: `${liveDriverPx.x}px`, top: `${liveDriverPx.y}px` }}
            className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
          >
            <div className="relative flex flex-col items-center">
              <span className="absolute h-11 w-11 animate-ping rounded-full bg-emerald-500/40" />
              <div className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-emerald-600 text-white shadow-2xl">
                <Navigation className="h-4 w-4" />
              </div>
              <span className="mt-1 whitespace-nowrap rounded-full bg-[#0A0A0A]/90 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-md">
                {driverMarker?.label || "Live Driver"}
                {driverMarker?.speedKmh ? ` · ${Math.round(driverMarker.speedKmh)} km/h` : ""}
              </span>
            </div>
          </div>
        )}

        {/* Top-Left Instruction Pill */}
        {activePinMode && (
          <div
            data-map-control="true"
            className="absolute left-3 top-3 z-20 rounded-full bg-[#0A0A0A]/85 px-3 py-1 text-[10px] font-semibold text-white backdrop-blur-sm shadow"
          >
            Tap map to drop{" "}
            <strong className="text-emerald-400">
              {activePinMode === "pickup"
                ? "Pickup"
                : activePinMode === "destination"
                ? "Destination"
                : "Stop"}
            </strong>{" "}
            pin · Drag to pan
          </div>
        )}

        {/* Bottom-Left Route Distance Badge */}
        {routeDistanceKm !== null && (
          <div
            data-map-control="true"
            className="absolute bottom-3 left-3 z-20 flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-[#0A0A0A] shadow-lg backdrop-blur-sm dark:bg-zinc-950/95 dark:text-white"
          >
            <Navigation className="h-3.5 w-3.5 text-emerald-600" />
            <span>Est. Route: {routeDistanceKm} km</span>
            {stops.length > 0 && <span className="text-neutral-500">· {stops.length} stop(s)</span>}
          </div>
        )}

        {/* Right Zoom & Fit Controls */}
        <div
          data-map-control="true"
          className="absolute right-3 top-3 z-20 flex flex-col gap-1.5"
        >
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(18, z + 1))}
            aria-label="Zoom in"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-neutral-200 bg-white/95 text-[#0A0A0A] shadow-md hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(6, z - 1))}
            aria-label="Zoom out"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-neutral-200 bg-white/95 text-[#0A0A0A] shadow-md hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-white cursor-pointer"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={fitAllPoints}
            title="Fit route & markers"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-neutral-200 bg-white/95 text-[#0A0A0A] shadow-md hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-white cursor-pointer"
          >
            <Crosshair className="h-4 w-4" />
          </button>
        </div>

        {/* OSM Attribution */}
        <div className="pointer-events-none absolute bottom-1 right-2 z-20 rounded bg-white/75 px-1.5 py-0.5 text-[9px] text-neutral-600 dark:bg-black/60 dark:text-zinc-400">
          © OpenStreetMap
        </div>
      </div>

      {/* Quick Tanzania City Jump Chips */}
      {showSearch && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Quick jump:</span>
          {[
            { label: "Masaki (Dar)", lat: -6.7484, lng: 39.2779, z: 14 },
            { label: "JNIA Airport", lat: -6.8781, lng: 39.2026, z: 14 },
            { label: "CBD Dar", lat: -6.8141, lng: 39.2896, z: 14 },
            { label: "Arusha", lat: -3.3731, lng: 36.6943, z: 13 },
            { label: "Zanzibar", lat: -6.1659, lng: 39.1912, z: 13 },
            { label: "Dodoma", lat: -6.1731, lng: 35.7419, z: 13 },
          ].map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => {
                setCenter({ lat: c.lat, lng: c.lng });
                setZoom(c.z);
              }}
              className="rounded-full border border-neutral-200 px-2.5 py-0.5 text-[10px] font-semibold text-neutral-600 hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-white dark:hover:text-white cursor-pointer"
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
