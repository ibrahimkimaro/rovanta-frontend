"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Car,
  Check,
  Copy,
  Loader2,
  MapPin,
  Phone,
  Share2,
} from "lucide-react";
import { apiFetch, resolveMediaUrl, type Vehicle } from "@/lib/api";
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

export default function PublicOwnerFleetPage() {
  const params = useParams<{ handle: string }>();
  const handle = params?.handle || "";

  const [owner, setOwner] = useState<PublicOwnerProfile | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState("All");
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

  const filtered = useMemo(() => {
    if (activeCategory === "All") return vehicles;
    return vehicles.filter((v) => v.category === activeCategory);
  }, [vehicles, activeCategory]);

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
          <ArrowLeft className="h-3.5 w-3.5" /> Back to ROVANTA
        </Link>
      </div>
    );
  }

  const avatarSrc = resolveMediaUrl(owner.avatar_url);
  const isVerified =
    owner.verification_status === "VERIFIED" || owner.owner_verification_status === "VERIFIED";

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> ROVANTA Marketplace
          </Link>
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-semibold shadow-sm hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-white cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Link Copied" : "Share Fleet Link"}
          </button>
        </div>

        {/* Owner Fleet Hero Banner */}
        <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#111113] sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={owner.business_name}
                  className="h-16 w-16 rounded-2xl object-cover ring-2 ring-neutral-200 dark:ring-zinc-700"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#0A0A0A] font-display text-2xl font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                  {owner.business_name.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-bold tracking-tight">
                    {owner.business_name}
                  </h1>
                  {isVerified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                      <BadgeCheck className="h-3.5 w-3.5" /> Verified Owner
                    </span>
                  )}
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-neutral-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {owner.city || "Tanzania"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Car className="h-3.5 w-3.5" /> {owner.vehicles_count} available vehicle
                    {owner.vehicles_count === 1 ? "" : "s"}
                  </span>
                  <span>@{owner.username}</span>
                </p>
              </div>
            </div>

            {owner.phone && (
              <a
                href={`tel:${owner.phone.replace(/\s+/g, "")}`}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
              >
                <Phone className="h-3.5 w-3.5" /> Call {owner.phone}
              </a>
            )}
          </div>
        </div>

        {/* Category Filter & Vehicle Grid */}
        {categories.length > 2 && (
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  activeCategory === cat
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border border-neutral-200 bg-white text-neutral-600 hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-neutral-300 bg-white py-16 text-center dark:border-zinc-800 dark:bg-[#111113]">
            <Share2 className="mx-auto h-8 w-8 text-neutral-300" />
            <p className="mt-3 font-display text-sm font-semibold">No available vehicles right now</p>
            <p className="mt-1 text-xs text-neutral-500">
              Check back soon or browse other verified owners on ROVANTA.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((v, i) => (
              <VehicleCard key={v.id} vehicle={v} index={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
