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
  const markCls =
    size === "sm"
      ? "h-5 w-auto"
      : size === "lg"
      ? "h-8 w-auto"
      : "h-6 w-auto";

  const pillCls =
    size === "sm"
      ? "rounded-lg px-1.5 py-1"
      : size === "lg"
      ? "rounded-2xl px-2.5 py-1.5"
      : "rounded-xl px-2 py-1";

  const wordCls =
    size === "sm"
      ? "text-sm tracking-[0.07em]"
      : size === "lg"
      ? "text-2xl tracking-[0.08em]"
      : "text-base sm:text-lg tracking-[0.07em]";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {/* Crisp Brand Icon Pill */}
      <span
        className={`inline-flex shrink-0 items-center justify-center bg-white shadow-xs ring-1 ring-[#001B44]/12 dark:ring-white/15 ${pillCls}`}
      >
        <img
          src="/myrydelink-mark.png"
          alt="MY RIDE LINK"
          className={`${markCls} object-contain`}
        />
      </span>

      {/* Bold Styled MY RIDE LINK Wordmark */}
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span className={`inline-flex items-baseline gap-1 font-display font-black uppercase ${wordCls}`}>
            <span className="text-[#001B44] dark:text-white">MY</span>
            <span className="bg-gradient-to-r from-[#0068FF] via-[#0099FF] to-[#0052CC] bg-clip-text text-transparent">
              RIDE
            </span>
            <span className="text-[#001B44] dark:text-white">LINK</span>
          </span>
          <span className="mt-1 flex items-center gap-1.5">
            <span className="h-[2px] w-4 rounded-full bg-gradient-to-r from-[#001B44] to-[#007BFF] dark:from-[#007BFF] dark:to-[#66B2FF]" />
            {badge ? (
              <span className="rounded bg-[#001B44] px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase tracking-[0.14em] text-white dark:bg-[#007BFF]">
                {badge}
              </span>
            ) : (
              <span className="text-[8.5px] font-bold uppercase tracking-[0.16em] text-neutral-500 dark:text-zinc-400">
                {subtitle || "Every Ride. One Connection."}
              </span>
            )}
          </span>
        </span>
      )}
    </span>
  );
}
