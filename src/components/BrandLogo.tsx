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
  badge,
}: BrandLogoProps) {
  const fullHeightCls =
    size === "sm"
      ? "h-8 sm:h-9"
      : size === "lg"
      ? "h-12 sm:h-14"
      : "h-9 sm:h-11";

  const markHeightCls =
    size === "sm"
      ? "h-7 w-auto"
      : size === "lg"
      ? "h-11 w-auto"
      : "h-8 w-auto";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {showWordmark ? (
        <>
          <img
            src="/rideflare-logo.png"
            alt="RideFlare — Community · Vehicles · Drivers · Renters"
            className={`${fullHeightCls} w-auto object-contain block dark:hidden`}
          />
          <img
            src="/rideflare-logo-dark.png"
            alt="RideFlare — Community · Vehicles · Drivers · Renters"
            className={`${fullHeightCls} w-auto object-contain hidden dark:block`}
          />
        </>
      ) : (
        <>
          <img
            src="/rideflare-mark.png"
            alt="RideFlare"
            className={`${markHeightCls} object-contain block dark:hidden`}
          />
          <img
            src="/rideflare-mark-dark.png"
            alt="RideFlare"
            className={`${markHeightCls} object-contain hidden dark:block`}
          />
        </>
      )}

      {badge ? (
        <span className="rounded-full border border-[#E84D25]/35 bg-[#E84D25]/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#C83D19] dark:border-[#F4562A]/40 dark:bg-[#F4562A]/15 dark:text-[#FF8566]">
          {badge}
        </span>
      ) : null}
    </span>
  );
}
