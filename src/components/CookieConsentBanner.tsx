"use client";

import React, { useEffect, useState } from "react";
import { Cookie, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { getCookieConsent, saveCookieConsent } from "@/lib/passkey";
import { getCookiePreferences, saveCookiePreferences } from "@/lib/cookies";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [prefCookies, setPrefCookies] = useState(true);
  const [locationAiCookies, setLocationAiCookies] = useState(true);

  useEffect(() => {
    if (!getCookieConsent() && !getCookiePreferences()) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const acceptAll = () => {
    saveCookieConsent("all");
    saveCookiePreferences({ preferences: true, location_ai: true });
    setVisible(false);
  };

  const acceptEssentialOnly = () => {
    saveCookieConsent("essential");
    saveCookiePreferences({ preferences: false, location_ai: false });
    setVisible(false);
  };

  const saveCustom = () => {
    saveCookieConsent(prefCookies || locationAiCookies ? "all" : "essential");
    saveCookiePreferences({ preferences: prefCookies, location_ai: locationAiCookies });
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed bottom-4 left-4 z-40 w-[calc(100%-2rem)] max-w-md rounded-2xl border border-neutral-200 bg-white/95 p-4 text-xs shadow-2xl backdrop-blur-md dark:border-zinc-800 dark:bg-[#111113]/95"
    >
      <div className="flex items-start gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
          <Cookie className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xs font-bold text-[#0A0A0A] dark:text-white">
            Cookies, Preferences &amp; Smart Sign-In
          </p>
          <p className="mt-1 leading-relaxed text-[11px] text-neutral-600 dark:text-zinc-400">
            MyRydeLink uses secure cookies to protect your session, remember your language, currency (TZS/USD),
            theme, city, Face ID/Passkey login, and nearby driver map accuracy under Tanzania PDPA 2022.
          </p>

          {customize && (
            <div className="mt-3 space-y-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/70">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#0A0A0A] dark:text-white">Essential Security</p>
                  <p className="text-[10px] text-neutral-500">Session auth, CSRF protection &amp; Passkey login</p>
                </div>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                  Always On
                </span>
              </div>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <p className="font-semibold text-[#0A0A0A] dark:text-white">Experience Preferences</p>
                  <p className="text-[10px] text-neutral-500">Language (EN/SW), currency (TZS/USD), theme &amp; city</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefCookies}
                  onChange={(e) => setPrefCookies(e.target.checked)}
                  className="h-4 w-4 accent-[#0A0A0A] dark:accent-white"
                />
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <p className="font-semibold text-[#0A0A0A] dark:text-white">Location &amp; AI Assistance</p>
                  <p className="text-[10px] text-neutral-500">Faster map GPS centering &amp; nearby driver matching</p>
                </div>
                <input
                  type="checkbox"
                  checked={locationAiCookies}
                  onChange={(e) => setLocationAiCookies(e.target.checked)}
                  className="h-4 w-4 accent-[#0A0A0A] dark:accent-white"
                />
              </label>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {customize ? (
              <button
                type="button"
                onClick={saveCustom}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Save Preferences
              </button>
            ) : (
              <button
                type="button"
                onClick={acceptAll}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Accept All
              </button>
            )}
            <button
              type="button"
              onClick={acceptEssentialOnly}
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Essential Only
            </button>
            <button
              type="button"
              onClick={() => setCustomize((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white cursor-pointer"
            >
              <SlidersHorizontal className="h-3 w-3" />
              {customize ? "Hide" : "Customize"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
