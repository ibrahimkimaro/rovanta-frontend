"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, Globe } from "lucide-react";
import { apiFetch, FALLBACK_VEHICLES, Vehicle } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { VehicleCard } from "@/components/VehicleCard";
import {
  ALL_VEHICLE_CATEGORIES,
  TANZANIA_REGIONS,
  VEHICLE_OPERATING_ZONES,
  matchVehicleCategoryIds,
  type VehicleCategoryOption,
} from "@/lib/vehicleCategories";

const CITIES = TANZANIA_REGIONS;
const ZONES = ["All", ...VEHICLE_OPERATING_ZONES];

function ExploreContent() {
  const searchParams = useSearchParams();
  const { t } = useI18n();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [city, setCity] = useState(searchParams.get("city") || "All");
  const [category, setCategory] = useState(searchParams.get("category") || "All");
  const [rentalMode, setRentalMode] = useState(searchParams.get("rental_mode") || "all");
  const [zone, setZone] = useState("All");
  const [crossBorder, setCrossBorder] = useState(false);

  const [vehicles, setVehicles] = useState<Vehicle[]>(FALLBACK_VEHICLES);
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<VehicleCategoryOption[]>(ALL_VEHICLE_CATEGORIES);

  useEffect(() => {
    apiFetch<{ categories?: VehicleCategoryOption[] }>("/api/vehicles/categories")
      .then((res) => {
        if (Array.isArray(res?.categories) && res.categories.length) {
          setCategories(res.categories);
        }
      })
      .catch(() => {});
  }, []);

  const categoryGroups = Array.from(new Set(categories.map((c) => c.group)));

  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (city !== "All") params.set("city", city);
    if (category !== "All") params.set("category", category);
    if (rentalMode !== "all") params.set("rental_mode", rentalMode);
    if (zone !== "All") params.set("operating_zone", zone);
    if (crossBorder) params.set("cross_border", "true");

    setLoading(true);
    apiFetch<Vehicle[]>(`/api/vehicles?${params.toString()}`)
      .then((data) => setVehicles(data))
      .catch(() => {
        const matchedCats = new Set(matchVehicleCategoryIds(q, categories));
        const qLower = q.trim().toLowerCase();
        const res = FALLBACK_VEHICLES.filter((v) => {
          if (city !== "All" && v.city !== city) return false;
          if (category !== "All" && v.category !== category) return false;
          if (zone !== "All" && v.operating_zone !== zone) return false;
          if (rentalMode !== "all" && v.rental_mode !== "both" && v.rental_mode !== rentalMode)
            return false;
          if (crossBorder && !v.cross_border_allowed) return false;
          if (qLower) {
            const cat = categories.find((c) => c.id.toLowerCase() === v.category.toLowerCase());
            const hay = `${v.title} ${v.make} ${v.model} ${v.city} ${v.category} ${cat?.label || ""}`.toLowerCase();
            if (!hay.includes(qLower) && !matchedCats.has(v.category)) return false;
          }
          return true;
        });
        setVehicles(res);
      })
      .finally(() => setLoading(false));
  }, [q, city, category, rentalMode, zone, crossBorder]);

  const resetAll = () => {
    setQ("");
    setCity("All");
    setCategory("All");
    setRentalMode("all");
    setZone("All");
    setCrossBorder(false);
  };

  return (
    <div className="mx-auto max-w-full px-4 py-10 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-semibold tracking-[-0.03em]">
          {t.explore.title}
        </h1>
        <p className="mt-2 text-sm text-neutral-600 dark:text-zinc-400">{t.explore.subtitle}</p>
      </div>

      <div className="mt-7 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-[#111113]">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search car, SUV, truck, motorcycle, bicycle, tractor, boat, jet..."
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pl-10 pr-3 text-sm focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
            />
          </div>

          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm dark:border-zinc-800 dark:bg-zinc-900 md:col-span-2 cursor-pointer"
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c === "All" ? t.hero.allCities : c}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Vehicle category"
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm dark:border-zinc-800 dark:bg-zinc-900 md:col-span-2 cursor-pointer"
          >
            <option value="All">{t.hero.allCategories}</option>
            {categoryGroups.map((grp) => (
              <optgroup key={grp} label={grp}>
                {categories
                  .filter((c) => c.group === grp)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>

          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm dark:border-zinc-800 dark:bg-zinc-900 md:col-span-2 cursor-pointer"
          >
            {ZONES.map((z) => (
              <option key={z} value={z}>
                {z === "All" ? t.explore.allZones : z}
              </option>
            ))}
          </select>

          <select
            value={rentalMode}
            onChange={(e) => setRentalMode(e.target.value)}
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm dark:border-zinc-800 dark:bg-zinc-900 md:col-span-2 cursor-pointer"
          >
            <option value="all">{t.hero.anyMode}</option>
            <option value="self_drive">{t.hero.selfDrive}</option>
            <option value="chauffeur">{t.hero.chauffeur}</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-3 dark:border-zinc-800">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-600 dark:text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={crossBorder}
              onChange={(e) => setCrossBorder(e.target.checked)}
              className="h-4 w-4 accent-[#0A0A0A]"
            />
            <Globe className="h-3.5 w-3.5" />
            {t.explore.crossBorderOnly}
          </label>

          <div className="flex items-center gap-4 text-xs text-neutral-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <strong className="text-[#0A0A0A] dark:text-white tabular-nums">{vehicles.length}</strong>{" "}
              {t.explore.resultsCount}
            </span>
            <button onClick={resetAll} className="font-semibold text-[#0A0A0A] hover:underline dark:text-white cursor-pointer">
              {t.explore.resetFilters}
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-96 animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100 dark:border-zinc-800 dark:bg-zinc-900" />
          ))}
        </div>
      ) : vehicles.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-neutral-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-[#111113]">
          <p className="text-sm text-neutral-500 dark:text-zinc-400">{t.explore.noResults}</p>
          <button
            onClick={resetAll}
            className="mt-4 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
          >
            {t.explore.resetFilters}
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((v, i) => (
            <VehicleCard key={v.id} vehicle={v} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-full px-4 py-12 text-sm text-neutral-500">Loading...</div>}>
      <ExploreContent />
    </Suspense>
  );
}
