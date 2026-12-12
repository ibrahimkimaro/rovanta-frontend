"use client";

import React from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";

export function Footer() {
  const { t } = useI18n();
  const cities = ["Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"];

  return (
    <footer className="border-t border-neutral-200 bg-[#FAFAFA] text-neutral-600 dark:border-zinc-800 dark:bg-[#09090B] dark:text-zinc-400">
      <div className="mx-auto max-w-full px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0A0A0A] text-white font-display text-sm font-bold dark:bg-white dark:text-[#0A0A0A]">
                R
              </span>
              <span className="font-display text-lg font-bold tracking-[-0.03em] text-[#0A0A0A] dark:text-white">
                ROVANTA
              </span>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed">{t.footer.desc}</p>
            <p className="mt-4 text-xs font-medium tracking-widest uppercase text-neutral-400 dark:text-zinc-500">
              {t.brandTagline}
            </p>
          </div>

          <div>
            <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-[#0A0A0A] dark:text-white">
              {t.footer.citiesTitle}
            </h4>
            <ul className="mt-4 space-y-2 text-sm">
              {cities.map((c) => (
                <li key={c}>
                  <Link
                    href={`/explore?city=${encodeURIComponent(c)}`}
                    className="hover:text-[#0A0A0A] dark:hover:text-white transition-colors"
                  >
                    {c}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-[#0A0A0A] dark:text-white">
              {t.footer.platformTitle}
            </h4>
            <ul className="mt-4 space-y-2 text-sm">
              <li>
                <Link href="/explore" className="hover:text-[#0A0A0A] dark:hover:text-white transition-colors">
                  {t.nav.explore}
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-[#0A0A0A] dark:hover:text-white transition-colors">
                  {t.nav.howItWorks}
                </Link>
              </li>
              <li>
                <Link href="/#pricing" className="hover:text-[#0A0A0A] dark:hover:text-white transition-colors">
                  {t.nav.pricing}
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="hover:text-[#0A0A0A] dark:hover:text-white transition-colors">
                  {t.nav.faq}
                </Link>
              </li>
              <li>
                <Link href="/auth" className="hover:text-[#0A0A0A] dark:hover:text-white transition-colors">
                  {t.nav.signIn}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-neutral-200 pt-6 text-xs text-neutral-500 dark:border-zinc-800 dark:text-zinc-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} ROVANTA Mobility Tanzania. {t.footer.rights}</p>
          <p>M-Pesa · Mixx by Yas · Airtel Money · Corporate LPO · LATRA Compliant</p>
        </div>
      </div>
    </footer>
  );
}
