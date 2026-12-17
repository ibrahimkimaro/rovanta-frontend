"use client";

import React, { useEffect, useState } from "react";
import { Cookie, ShieldCheck } from "lucide-react";
import { getCookieConsent, saveCookieConsent } from "@/lib/passkey";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!getCookieConsent()) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const choose = (choice: "all" | "essential") => {
    saveCookieConsent(choice);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed bottom-4 left-4 z-40 max-w-sm rounded-2xl border border-neutral-200 bg-white/95 p-4 text-xs shadow-2xl backdrop-blur-md dark:border-zinc-800 dark:bg-[#111113]/95"
    >
      <div className="flex items-start gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
          <Cookie className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-xs font-bold text-[#0A0A0A] dark:text-white">
            Cookies &amp; Device Sign-In
          </p>
          <p className="mt-1 leading-relaxed text-[11px] text-neutral-600 dark:text-zinc-400">
            ROVANTA uses secure cookies to keep your session protected, remember your device, and
            enable optional Face ID / Fingerprint Passkey login under Tanzania PDPA 2022.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => choose("all")}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Accept Cookies
            </button>
            <button
              type="button"
              onClick={() => choose("essential")}
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Essential Only
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
