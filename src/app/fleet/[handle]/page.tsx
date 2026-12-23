"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Calendar,
  Car,
  Check,
  Clock,
  Copy,
  Fuel,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Phone,
  Search,
  Settings2,
  Share2,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import { apiFetch, resolveMediaUrl, type Vehicle } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import { VehicleCard } from "@/components/VehicleCard";

interface PublicOwnerProfile {
  id: string;
  username: string;
  full_name: string;
  business_name: string;
  city: string;
  phone?: string | null;
  avatar_url?: string | null;
  verification_status: string;
  owner_verification_status?: string;
  member_since?: string | null;
  vehicles_count: number;
}

type SortMode = "featured" | "price_asc" | "price_desc" | "rating";

export default function PublicOwnerFleetPage() {
  const params = useParams<{ handle: string }>();
  const handle = params?.handle || "";
  const { formatPrice } = useCurrency();

  const [owner, setOwner] = useState<PublicOwnerProfile | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortMode>("featured");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!handle) return;
    let cancelled = false;
    setLoading(true);
    apiFetch<{ owner: PublicOwnerProfile; vehicles: Vehicle[] }>(
      `/api/vehicles/owner/${encodeURIComponent(handle)}`
    )
      .then((res) => {
        if (cancelled) return;
        setOwner(res.owner);
        setVehicles(res.vehicles || []);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Fleet profile not found.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [handle]);

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    vehicles.forEach((v) => {
      if (v.category) set.add(v.category);
    });
    return Array.from(set);
  }, [vehicles]);

  const availableNowCount = useMemo(
    () => vehicles.filter((v) => !v.is_currently_rented).length,
    [vehicles]
  );

  const startingRate = useMemo(() => {
    if (!vehicles.length) return null;
    return Math.min(...vehicles.map((v) => Number(v.daily_rate_tzs || 0)).filter((n) => n > 0));
  }, [vehicles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = vehicles.filter((v) => {
      if (activeCategory !== "All" && v.category !== activeCategory) return false;
      if (q) {
        const hay = `${v.title} ${v.make} ${v.model} ${v.category} ${v.city} ${v.transmission}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortBy === "price_asc") {
      return [...list].sort((a, b) => a.daily_rate_tzs - b.daily_rate_tzs);
    }
    if (sortBy === "price_desc") {
      return [...list].sort((a, b) => b.daily_rate_tzs - a.daily_rate_tzs);
    }
    if (sortBy === "rating") {
      return [...list].sort((a, b) => Number(b.rating_avg || 0) - Number(a.rating_avg || 0));
    }
    return list;
  }, [vehicles, activeCategory, search, sortBy]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] text-sm text-neutral-500 dark:bg-[#09090B]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading fleet storefront...
      </div>
    );
  }

  if (error || !owner) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] px-4 text-center dark:bg-[#09090B]">
        <Car className="h-10 w-10 text-neutral-400" />
        <h1 className="mt-3 font-display text-xl font-bold">Fleet Profile Not Found</h1>
        <p className="mt-1 text-xs text-neutral-500">{error || "This fleet link may be invalid."}</p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to MyRydeLink
        </Link>
      </div>
    );
  }

  const avatarSrc = resolveMediaUrl(owner.avatar_url);
  const isVerified =
    owner.verification_status === "VERIFIED" || owner.owner_verification_status === "VERIFIED";

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090B]/85">
        <div className="mx-auto flex max-w-full items-center justify-between px-4 py-3 sm:px-8 lg:px-12">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 transition-colors hover:text-[#0A0A0A] dark:text-zinc-300 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>MyRydeLink Marketplace</span>
          </Link>
          <div className="flex items-center gap-2">
            {owner.phone && (
              <a
                href={`tel:${owner.phone.replace(/\s+/g, "")}`}
                className="hidden items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-white sm:inline-flex"
              >
                <Phone className="h-3.5 w-3.5" /> {owner.phone}
              </a>
            )}
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Link Copied" : "Share Fleet"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-full px-4 py-6 sm:px-8 lg:px-12 lg:py-8">
        {/* Premium Owner Storefront Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-gradient-to-br from-[#0A0A0A] via-[#151822] to-[#0A0A0A] p-6 text-white shadow-lg dark:border-zinc-800 sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-amber-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4 sm:gap-5">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={owner.business_name}
                  className="h-20 w-20 shrink-0 rounded-2xl object-cover ring-2 ring-white/25 shadow-lg sm:h-24 sm:w-24"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-white font-display text-3xl font-bold text-[#0A0A0A] shadow-lg sm:h-24 sm:w-24">
                  {owner.business_name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                    {owner.business_name}
                  </h1>
                  {isVerified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/30">
                      <BadgeCheck className="h-3.5 w-3.5" /> Verified Owner
                    </span>
                  )}
                </div>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-300">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-amber-400" /> {owner.city || "Tanzania"}
                  </span>
                  <span>@{owner.username}</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" /> Direct Owner Booking &amp; Digital Agreements
                  </span>
                </p>
              </div>
            </div>

            {/* Quick Fleet Metrics Strip */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:min-w-[360px]">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3 backdrop-blur-sm">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Total Fleet</p>
                <p className="mt-0.5 font-display text-xl font-bold tabular-nums">{vehicles.length}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3 backdrop-blur-sm">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Available</p>
                <p className="mt-0.5 font-display text-xl font-bold text-emerald-400 tabular-nums">
                  {availableNowCount}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3 backdrop-blur-sm">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">From / Day</p>
                <p className="mt-0.5 truncate font-display text-base font-bold text-amber-300 tabular-nums sm:text-lg">
                  {startingRate ? formatPrice(startingRate) : "—"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Search, Filter, Sort & Grid/List Switcher Toolbar */}
        <section className="mt-6 flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-[#111113] lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search this owner's vehicles..."
              className="h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-10 pr-4 text-sm outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {categories.length > 2 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      activeCategory === cat
                        ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                        : "border border-neutral-200 bg-neutral-50 text-neutral-600 hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              aria-label="Sort vehicles"
              className="h-9 rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs font-semibold outline-none dark:border-zinc-800 dark:bg-zinc-900"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
            </select>

            <div className="inline-flex items-center rounded-xl border border-neutral-200 bg-neutral-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                title="Grid View"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                title="List View"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "list"
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
            </div>
          </div>
        </section>

        {/* Vehicle Showcase */}
        {filtered.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-neutral-300 bg-white py-16 text-center dark:border-zinc-800 dark:bg-[#111113]">
            <Share2 className="mx-auto h-8 w-8 text-neutral-300" />
            <p className="mt-3 font-display text-sm font-semibold">No matching vehicles found</p>
            <p className="mt-1 text-xs text-neutral-500">
              Try clearing your filter or browse other verified owners on MyRydeLink.
            </p>
          </div>
        ) : viewMode === "grid" ? (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((v, i) => (
              <VehicleCard key={v.id} vehicle={v} index={i} />
            ))}
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {filtered.map((v) => {
              const photo = resolveMediaUrl(v.image_url) || v.image_url;
              return (
                <article
                  key={v.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm transition-all hover:border-neutral-400 hover:shadow-md dark:border-zinc-800 dark:bg-[#111113] dark:hover:border-zinc-600 md:flex-row"
                >
                  <Link
                    href={`/cars/${v.slug}`}
                    className="relative block aspect-[16/10] w-full shrink-0 overflow-hidden bg-neutral-100 dark:bg-zinc-900 md:w-72"
                  >
                    <img
                      src={photo}
                      alt={v.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#0A0A0A] shadow-sm">
                      {v.category}
                    </span>
                    {v.is_currently_rented ? (
                      <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-amber-600/95 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        <Clock className="h-3 w-3" /> Rented
                      </span>
                    ) : (
                      <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        Available Now
                      </span>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/cars/${v.slug}`}
                            className="font-display text-lg font-bold tracking-tight hover:underline"
                          >
                            {v.title}
                          </Link>
                          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-zinc-400">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" /> {v.city}
                            </span>
                            <span>·</span>
                            <span>{v.year}</span>
                            <span>·</span>
                            <span className="font-mono">{v.plate_number}</span>
                          </p>
                        </div>
                        <div className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold dark:bg-zinc-900">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          <span className="tabular-nums">{Number(v.rating_avg || 5).toFixed(1)}</span>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2 text-xs text-neutral-600 dark:text-zinc-300">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-neutral-100 px-2.5 py-1 dark:bg-zinc-900">
                          <Users className="h-3.5 w-3.5" /> {v.seats} Seats
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-neutral-100 px-2.5 py-1 dark:bg-zinc-900">
                          <Settings2 className="h-3.5 w-3.5" /> {v.transmission}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-neutral-100 px-2.5 py-1 dark:bg-zinc-900">
                          <Fuel className="h-3.5 w-3.5" /> {v.fuel_type}
                        </span>
                        {v.is_currently_rented && v.next_available_date && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                            <Calendar className="h-3.5 w-3.5" /> Free {v.next_available_date}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4 dark:border-zinc-800">
                      <div>
                        <span className="font-display text-xl font-bold tabular-nums">
                          {formatPrice(v.daily_rate_tzs)}
                        </span>
                        <span className="ml-1 text-xs text-neutral-500">/ day</span>
                      </div>
                      <Link
                        href={`/cars/${v.slug}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
                      >
                        View Details &amp; Book <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
