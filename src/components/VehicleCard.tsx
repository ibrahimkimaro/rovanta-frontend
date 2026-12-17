"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ShieldCheck, MapPin, Users, Globe, Star, Clock, Calendar } from "lucide-react";
import { resolveMediaUrl, Vehicle } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";

export function VehicleCard({
  vehicle,
  index = 0,
  hrefPrefix = "/cars",
}: {
  vehicle: Vehicle;
  index?: number;
  hrefPrefix?: string;
}) {
  const { t } = useI18n();
  const { formatPrice } = useCurrency();
  const detailHref = `${hrefPrefix}/${vehicle.slug}`;

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.42, delay: Math.min(index * 0.05, 0.25), ease: [0.22, 1, 0.36, 1] }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white transition-all duration-300 hover:border-neutral-400 hover:shadow-[0_14px_34px_-18px_rgba(0,0,0,0.2)] dark:border-zinc-800 dark:bg-[#111113] dark:hover:border-zinc-600"
    >
      <Link href={detailHref} className="relative block aspect-[4/3] overflow-hidden bg-neutral-100 dark:bg-zinc-900">
        <img
          src={resolveMediaUrl(vehicle.image_url) || vehicle.image_url}
          alt={vehicle.title}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {vehicle.is_verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#0A0A0A] shadow-sm backdrop-blur-sm">
              <ShieldCheck className="h-3.5 w-3.5" />
              {t.card.verified}
            </span>
          )}
          {vehicle.cross_border_allowed && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0A0A0A]/85 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
              <Globe className="h-3 w-3" />
              {t.card.crossBorder}
            </span>
          )}
        </div>
        <span className="absolute bottom-3 right-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-[#0A0A0A] backdrop-blur-sm">
          {vehicle.category}
        </span>
        {vehicle.is_currently_rented ? (
          <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-amber-600/95 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm backdrop-blur-xs">
            <Clock className="h-3 w-3" />
            Rented ·{" "}
            {vehicle.remaining_rental_days === 0
              ? "Free tomorrow"
              : `${vehicle.remaining_rental_days}d left`}
          </div>
        ) : (
          <div className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm backdrop-blur-xs">
            Available Now
          </div>
        )}
      </Link>

      {vehicle.is_currently_rented && vehicle.next_available_date && (
        <div className="flex items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/35 dark:text-amber-200">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            Free from <strong>{vehicle.next_available_date}</strong>
          </span>
          <Link href={detailHref} className="font-bold underline shrink-0">
            Book Early →
          </Link>
        </div>
      )}

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <Link
              href={detailHref}
              className="font-display text-[17px] font-semibold leading-snug tracking-[-0.015em] text-[#0A0A0A] transition-opacity group-hover:opacity-75 dark:text-white"
            >
              {vehicle.title}
            </Link>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-neutral-500 dark:text-zinc-400">
              <MapPin className="h-3.5 w-3.5" />
              <span>{vehicle.city}</span>
              <span className="opacity-40">·</span>
              <span>{vehicle.operating_zone}</span>
            </div>
          </div>
          <div className="flex items-center gap-1 text-xs font-semibold text-[#0A0A0A] dark:text-white shrink-0">
            {vehicle.trips_count > 0 ? (
              <>
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span className="tabular-nums">{Number(vehicle.rating_avg).toFixed(1)}</span>
                <span className="text-[11px] font-normal text-neutral-400">({vehicle.trips_count})</span>
              </>
            ) : (
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-600 dark:bg-zinc-800 dark:text-zinc-300">
                No reviews yet
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {vehicle.seats} {t.card.seats}
          </span>
          <span>{vehicle.transmission}</span>
          <span>{vehicle.fuel_type}</span>
          <span>
            {vehicle.rental_mode === "chauffeur" ? t.card.chauffeurOnly : t.card.selfOrChauffeur}
          </span>
        </div>

        <div className="mt-5 flex items-end justify-between border-t border-neutral-100 pt-4 dark:border-zinc-800/80">
          <div>
            <span className="font-display text-lg font-bold tracking-[-0.02em] text-[#0A0A0A] dark:text-white tabular-nums">
              {formatPrice(vehicle.daily_rate_tzs)}
            </span>
            <span className="ml-1 text-xs text-neutral-500 dark:text-zinc-400">
              {t.card.perDay}
            </span>
            {vehicle.deposit_tzs > 0 && (
              <p className="mt-0.5 text-[10px] text-neutral-500 dark:text-zinc-400">
                Deposit: {formatPrice(vehicle.deposit_tzs)}
              </p>
            )}
          </div>
          <span className="text-xs text-neutral-500 dark:text-zinc-400 truncate max-w-[140px]">
            {vehicle.owner.business_name || vehicle.owner.full_name}
          </span>
        </div>
      </div>
    </motion.article>
  );
}
