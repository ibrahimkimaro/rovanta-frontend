"use client";

import React from "react";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  subtitle?: string;
  badge?: string;
}

export function BrandLogo({
  size = "md",
  showWordmark = true,
  subtitle,
  badge,
}: BrandLogoProps) {
  const heightCls =
    size === "sm"
      ? "h-8"
      : size === "lg"
      ? "h-12"
      : "h-10";

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <span className="inline-flex items-center rounded-xl bg-white px-2 py-1 shadow-xs ring-1 ring-neutral-200/80 dark:ring-zinc-700/80">
        <img
          src="/myrydelink-logo.png"
          alt="MyRydeLink — Every Ride. One Connection."
          className={`${heightCls} w-auto object-contain`}
        />
      </span>
      {showWordmark && badge ? (
        <span className="rounded-md border border-neutral-300 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-neutral-600 dark:border-zinc-700 dark:text-zinc-300">
          {badge}
        </span>
      ) : null}
      {showWordmark && subtitle && !badge ? (
        <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500 dark:text-zinc-400">
          {subtitle}
        </span>
      ) : null}
    </span>
  );
}
