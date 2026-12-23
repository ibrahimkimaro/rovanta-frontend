"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Navigation,
  ShieldCheck,
  Star,
  UserCheck,
  AlertCircle,
  Info,
} from "lucide-react";
import { resolveMediaUrl } from "@/lib/api";

export interface A2uiComponentNode {
  id: string;
  component:
    | "SectionHeader"
    | "VehicleCard"
    | "DriverCard"
    | "PricingPlanCard"
    | "BookingCard"
    | "StatusBanner"
    | "ChipGroup"
    | "StatRow"
    | "PermissionCard"
    | "RouteCard";
  props: Record<string, unknown>;
}

export interface A2uiMessage {
  type: "createSurface" | "updateComponents" | "updateDataModel";
  surfaceId: string;
  catalogId?: string;
  components?: A2uiComponentNode[];
  data?: Record<string, unknown>;
}

interface RendererProps {
  messages: A2uiMessage[];
  onActionPrompt: (prompt: string) => void;
  onConsentDecision?: (granted: boolean) => void;
  onNavigate?: () => void;
}

/**
 * Trusted-Catalog A2UI (a2ui.org) Surface Renderer for MyRydeLink.
 * Renders declarative JSON UI surfaces emitted by the MyRydeLink AI Agent
 * with zero raw HTML/JS execution.
 */
export function A2uiSurfaceRenderer({
  messages,
  onActionPrompt,
  onConsentDecision,
  onNavigate,
}: RendererProps) {
  if (!messages || messages.length === 0) return null;

  // Group declarative A2UI messages by surfaceId
  const surfaces = new Map<string, A2uiComponentNode[]>();
  for (const msg of messages) {
    if (msg.type === "createSurface" && !surfaces.has(msg.surfaceId)) {
      surfaces.set(msg.surfaceId, []);
    }
    if (msg.type === "updateComponents" && Array.isArray(msg.components)) {
      const existing = surfaces.get(msg.surfaceId) || [];
      surfaces.set(msg.surfaceId, [...existing, ...msg.components]);
    }
  }

  return (
    <div className="mt-2 w-full space-y-2.5">
      {Array.from(surfaces.entries()).map(([surfaceId, components]) => (
        <div key={surfaceId} className="space-y-2">
          {components.map((node) => {
            const p = node.props || {};

            if (node.component === "SectionHeader") {
              return (
                <div key={node.id} className="flex items-center justify-between px-0.5 pt-1">
                  <span className="font-display text-[11px] font-bold tracking-tight text-[#0A0A0A] dark:text-white">
                    {String(p.title || "")}
                  </span>
                  {Boolean(p.subtitle) && (
                    <span className="text-[10px] text-neutral-500 dark:text-zinc-400">
                      {String(p.subtitle)}
                    </span>
                  )}
                </div>
              );
            }

            if (node.component === "VehicleCard") {
              const price = Number(p.dailyPriceTzs || 0);
              const imgUrl = resolveMediaUrl(String(p.imageUrl || "/images/car-prado.jpg")) || "/images/car-prado.jpg";
              return (
                <div
                  key={node.id}
                  className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm transition-all hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600"
                >
                  <div className="flex gap-2.5 p-2.5">
                    <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-neutral-100 dark:bg-zinc-900">
                      <img
                        src={imgUrl}
                        alt={String(p.title || "Vehicle")}
                        className="h-full w-full object-cover"
                      />
                      {Boolean(p.verified) && (
                        <span className="absolute left-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
                          <BadgeCheck className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-1">
                          <p className="truncate font-display text-xs font-bold text-[#0A0A0A] dark:text-white">
                            {String(p.title || "")}
                          </p>
                          <span className="shrink-0 rounded-md bg-neutral-100 px-1.5 py-0.5 text-[9px] font-semibold text-neutral-600 dark:bg-zinc-800 dark:text-zinc-300">
                            {String(p.category || "")}
                          </span>
                        </div>
                        <p className="mt-0.5 flex items-center gap-1 text-[10px] text-neutral-500 dark:text-zinc-400">
                          <MapPin className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate">
                            {String(p.city || "Tanzania")} · {String(p.transmission || "Auto")} ·{" "}
                            {Number(p.seats || 5)} seats
                          </span>
                        </p>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#0A0A0A] dark:text-white">
                          TZS {price.toLocaleString()}
                          <span className="font-sans text-[9px] font-normal text-neutral-500">/day</span>
                        </span>
                        <Link
                          href={String(p.actionHref || "/renter")}
                          onClick={onNavigate}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-2.5 py-1 text-[10px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
                        >
                          {String(p.actionLabel || "View & Book")}
                          <ArrowRight className="h-2.5 w-2.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            if (node.component === "DriverCard") {
              const classes = Array.isArray(p.licenceCategories) ? (p.licenceCategories as string[]) : ["B"];
              return (
                <div
                  key={node.id}
                  className="rounded-xl border border-neutral-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                        {String(p.name || "D").charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 truncate font-display text-xs font-bold">
                          {String(p.name || "")}
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        </p>
                        <p className="text-[10px] text-neutral-500">
                          {String(p.city || "Tanzania")} · {Number(p.yearsExperience || 0)} yrs exp ·{" "}
                          {String(p.transmission || "both")}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                      <Star className="h-2.5 w-2.5 fill-current" /> {String(p.rating || "5.0")}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-neutral-100 pt-2 dark:border-zinc-800">
                    <div className="flex flex-wrap items-center gap-1">
                      {classes.map((c) => (
                        <span
                          key={c}
                          className="rounded bg-neutral-100 px-1.5 py-0.5 text-[9px] font-bold dark:bg-zinc-800"
                        >
                          Class {c}
                        </span>
                      ))}
                      <span className="text-[10px] text-neutral-400">
                        · {Number(p.completedTrips || 0)} trips
                      </span>
                    </div>
                    <Link
                      href={String(p.actionHref || "/hire-driver")}
                      onClick={onNavigate}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-2.5 py-1 text-[10px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
                    >
                      <UserCheck className="h-2.5 w-2.5" />
                      {String(p.actionLabel || "Hire Driver")}
                    </Link>
                  </div>
                </div>
              );
            }

            if (node.component === "PricingPlanCard") {
              const highlights = Array.isArray(p.highlights) ? (p.highlights as string[]) : [];
              return (
                <div
                  key={node.id}
                  className="rounded-xl border border-neutral-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-xs font-bold">{String(p.name || "")}</p>
                      <span className="text-[10px] uppercase tracking-wider text-neutral-400">
                        {String(p.targetRole || "")}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-xs font-bold">
                        TZS {Number(p.monthlyPriceTzs || 0).toLocaleString()}
                        <span className="text-[9px] font-normal text-neutral-400">/mo</span>
                      </p>
                      <p className="text-[9px] text-neutral-400">
                        TZS {Number(p.annualPriceTzs || 0).toLocaleString()}/yr
                      </p>
                    </div>
                  </div>
                  {highlights.length > 0 && (
                    <ul className="mt-2 space-y-1 text-[10px] text-neutral-600 dark:text-zinc-400">
                      {highlights.map((h, i) => (
                        <li key={i} className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Link
                    href={String(p.actionHref || "/#pricing")}
                    onClick={onNavigate}
                    className="mt-2.5 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-[#0A0A0A] py-1.5 text-[10px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
                  >
                    {String(p.actionLabel || "View Plan")} <ArrowRight className="h-2.5 w-2.5" />
                  </Link>
                </div>
              );
            }

            if (node.component === "BookingCard") {
              return (
                <div
                  key={node.id}
                  className="rounded-xl border border-neutral-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold">{String(p.ref || "")}</span>
                    <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[9px] font-bold uppercase dark:bg-zinc-800">
                      {String(p.status || "")}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-[10px] text-neutral-500">
                    <Calendar className="h-3 w-3" /> {String(p.dates || "")} · Payment:{" "}
                    <strong>{String(p.paymentStatus || "")}</strong>
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-mono text-xs font-bold">
                      TZS {Number(p.totalTzs || 0).toLocaleString()}
                    </span>
                    <Link
                      href={String(p.actionHref || "/renter")}
                      onClick={onNavigate}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-2.5 py-1 text-[10px] font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                    >
                      {String(p.actionLabel || "Open")} <ArrowRight className="h-2.5 w-2.5" />
                    </Link>
                  </div>
                </div>
              );
            }

            if (node.component === "StatRow") {
              const items = Array.isArray(p.items) ? (p.items as Array<{ label: string; value: string }>) : [];
              return (
                <div key={node.id} className="grid grid-cols-3 gap-2">
                  {items.map((it, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-neutral-200 bg-white p-2.5 text-center dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <p className="font-display text-sm font-bold tabular-nums">{it.value}</p>
                      <p className="text-[9px] text-neutral-500">{it.label}</p>
                    </div>
                  ))}
                </div>
              );
            }

            if (node.component === "StatusBanner") {
              const tone = String(p.tone || "info");
              const toneCls =
                tone === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200"
                  : tone === "warning"
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                  : "border-neutral-200 bg-white text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100";
              return (
                <div key={node.id} className={`rounded-xl border p-3 ${toneCls}`}>
                  <div className="flex items-start gap-2">
                    {tone === "success" ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : tone === "warning" ? (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    ) : (
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold">{String(p.title || "")}</p>
                      <p className="mt-0.5 text-[11px] opacity-85 leading-relaxed">
                        {String(p.description || "")}
                      </p>
                      {Boolean(p.actionHref) && (
                        <Link
                          href={String(p.actionHref)}
                          onClick={onNavigate}
                          className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-2.5 py-1 text-[10px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
                        >
                          {String(p.actionLabel || "Open")} <ArrowRight className="h-2.5 w-2.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            if (node.component === "ChipGroup") {
              const chips = Array.isArray(p.chips)
                ? (p.chips as Array<{ label: string; prompt: string }>)
                : [];
              if (!chips.length) return null;
              return (
                <div key={node.id} className="space-y-1.5">
                  {Boolean(p.title) && (
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                      {String(p.title)}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {chips.map((ch, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onActionPrompt(ch.prompt)}
                        className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-2.5 py-1 text-[10px] font-semibold text-[#0A0A0A] transition-colors hover:bg-[#0A0A0A] hover:text-white dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-white dark:hover:text-[#0A0A0A] cursor-pointer"
                      >
                        <Car className="h-2.5 w-2.5" />
                        {ch.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            }

            if (node.component === "PermissionCard") {
              return (
                <div
                  key={node.id}
                  className="rounded-xl border border-amber-400/50 bg-amber-50/90 p-3.5 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/35 dark:text-amber-100"
                >
                  <div className="flex items-start gap-2.5">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold">{String(p.title || "Permission Required")}</p>
                      <p className="mt-1 text-[11px] leading-relaxed opacity-90">
                        {String(p.description || "")}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onConsentDecision?.(true)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-[10px] font-bold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                        >
                          <ShieldCheck className="h-3 w-3" />
                          {String(p.allowLabel || "Allow AI Access")}
                        </button>
                        <button
                          type="button"
                          onClick={() => onConsentDecision?.(false)}
                          className="rounded-lg border border-amber-400/60 bg-white/80 px-3 py-1.5 text-[10px] font-semibold text-amber-900 hover:bg-white dark:bg-zinc-900 dark:text-amber-200 cursor-pointer"
                        >
                          {String(p.denyLabel || "Keep Private")}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            if (node.component === "RouteCard") {
              return (
                <div
                  key={node.id}
                  className="rounded-xl border border-neutral-200 bg-white p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold">
                      <Navigation className="h-3.5 w-3.5 text-emerald-600" />
                      Route &amp; ETA Estimate
                    </span>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                      {String(p.distanceKm || "0")} km · ~{String(p.durationMin || "0")} min
                    </span>
                  </div>
                  <div className="mt-2 space-y-1 text-[11px] text-neutral-600 dark:text-zinc-400">
                    <p className="flex items-center gap-1.5 truncate">
                      <MapPin className="h-3 w-3 shrink-0 text-emerald-600" />
                      <span className="truncate">{String(p.origin || "")}</span>
                    </p>
                    <p className="flex items-center gap-1.5 truncate">
                      <Clock className="h-3 w-3 shrink-0 text-rose-500" />
                      <span className="truncate">{String(p.destination || "")}</span>
                    </p>
                  </div>
                  {Boolean(p.actionHref) && (
                    <Link
                      href={String(p.actionHref)}
                      onClick={onNavigate}
                      className="mt-2.5 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-[#0A0A0A] py-1.5 text-[10px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
                    >
                      {String(p.actionLabel || "Open on Map")} <ArrowRight className="h-2.5 w-2.5" />
                    </Link>
                  )}
                </div>
              );
            }

            return null;
          })}
        </div>
      ))}
    </div>
  );
}
