"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, MapPin, ShieldCheck, Smartphone, Sparkles } from "lucide-react";

const IOS_STORE_URL = process.env.NEXT_PUBLIC_IOS_APP_URL || "";
const ANDROID_STORE_URL = process.env.NEXT_PUBLIC_ANDROID_APP_URL || "";

export function MobileAppDownloadSection() {
  const [notice, setNotice] = useState<string | null>(null);

  const handleStoreClick = (platform: "ios" | "android") => {
    const url = platform === "ios" ? IOS_STORE_URL : ANDROID_STORE_URL;
    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    setNotice(
      platform === "ios"
        ? "MyRydeLink for iOS (App Store) is in final review — launching soon!"
        : "MyRydeLink for Android (Google Play) is in final review — launching soon!"
    );
  };

  return (
    <section
      id="download-app"
      className="relative overflow-hidden border-t border-neutral-200 bg-gradient-to-b from-neutral-50 via-white to-neutral-100 py-20 dark:border-zinc-800 dark:from-[#09090B] dark:via-[#111114] dark:to-[#09090B]"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left Copy & Official Store SVG Badges */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className="lg:col-span-7"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A] shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
            <Smartphone className="h-3.5 w-3.5" />
            MyRydeLink Mobile · iOS &amp; Android
          </div>

          <h2 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-[#0A0A0A] dark:text-white sm:text-4xl lg:text-5xl">
            Drive, Ride &amp; Manage Your Fleet From Your Pocket.
          </h2>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-neutral-600 dark:text-zinc-400 sm:text-base">
            Book verified vehicles, hire NIDA &amp; licence-reviewed pro drivers, track live
            Tanzania routes, and chat or call with end-to-end encryption — all in one fast native
            app for Renters, Owners, and Pro Drivers.
          </p>

          {/* Feature Highlights */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { icon: MapPin, label: "Live GPS Maps & Drivers" },
              { icon: ShieldCheck, label: "Face ID & PDPA Privacy" },
              { icon: Sparkles, label: "1-Tap Role Switching" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-2.5 rounded-2xl border border-neutral-200 bg-white/80 px-3.5 py-2.5 text-xs font-semibold text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-200"
              >
                <item.icon className="h-4 w-4 shrink-0 text-[#0A0A0A] dark:text-white" />
                <span>{item.label}</span>
              </div>
            ))}
          </div>

          {/* Official-Style Interactive SVG Store Badges */}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {/* Apple App Store SVG Button */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.03, y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => handleStoreClick("ios")}
              aria-label="Download MyRydeLink on the App Store"
              className="group inline-flex items-center gap-3 rounded-2xl border border-[#0A0A0A] bg-[#0A0A0A] px-5 py-3 text-left text-white shadow-lg transition-shadow hover:shadow-xl dark:border-white/20 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-7 w-7 shrink-0 fill-current"
                aria-hidden="true"
              >
                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.06.62-2.72 1.4-.58.68-1.1 1.79-.96 2.84 1.04.08 2.09-.52 2.72-1.3z" />
              </svg>
              <div className="leading-tight">
                <span className="block text-[10px] font-medium opacity-80">Download on the</span>
                <span className="block text-base font-bold tracking-tight">App Store</span>
              </div>
            </motion.button>

            {/* Google Play SVG Button */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.03, y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => handleStoreClick("android")}
              aria-label="Get MyRydeLink on Google Play"
              className="group inline-flex items-center gap-3 rounded-2xl border border-neutral-300 bg-white px-5 py-3 text-left text-[#0A0A0A] shadow-lg transition-shadow hover:shadow-xl dark:border-zinc-700 dark:bg-zinc-900 dark:text-white cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="h-7 w-7 shrink-0" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M3.61 1.814L13.793 12 3.61 22.186a1.52 1.52 0 0 1-.46-1.1V2.914c0-.43.17-.82.46-1.1z"
                />
                <path
                  fill="#34A853"
                  d="M17.305 8.488L13.793 12l3.512 3.512 3.96-2.25c.72-.41.72-1.45 0-1.86l-3.96-2.914z"
                />
                <path
                  fill="#FBBC05"
                  d="M3.61 22.186L13.793 12l3.512 3.512-12.19 6.93c-.56.32-1.22.12-1.505-.256z"
                />
                <path
                  fill="#EA4335"
                  d="M17.305 8.488L5.115 1.558c-.56-.32-1.22-.12-1.505.256L13.793 12l3.512-3.512z"
                />
              </svg>
              <div className="leading-tight">
                <span className="block text-[10px] font-medium opacity-75">GET IT ON</span>
                <span className="block text-base font-bold tracking-tight">Google Play</span>
              </div>
            </motion.button>
          </div>

          {notice && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </motion.div>
          )}
        </motion.div>

        {/* Right Animated Phone Mockup */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="flex justify-center lg:col-span-5"
        >
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
            className="relative w-[275px] rounded-[42px] border-[7px] border-[#0A0A0A] bg-[#09090B] p-4 text-white shadow-2xl dark:border-zinc-700"
          >
            {/* Phone Notch */}
            <div className="mx-auto mb-4 h-5 w-24 rounded-full bg-zinc-900" />

            {/* Top Glass Header inside Mockup */}
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/MyRydeLink App Logo.png"
                  alt="MyRydeLink"
                  className="h-8 w-8 rounded-lg object-contain"
                />
                <div>
                  <p className="text-[10px] text-zinc-400">Good morning,</p>
                  <p className="text-xs font-bold text-white">MyRydeLink Tanzania</p>
                </div>
              </div>
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            </div>

            {/* Simulated Map & Glass Earnings Card */}
            <div className="mt-3 rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-900 via-zinc-800/80 to-zinc-900 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Verified Fleet Live
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                  Dar · Arusha · ZNZ
                </span>
              </div>
              <p className="mt-2 font-display text-lg font-extrabold text-white">
                TZS 180,000<span className="text-xs font-normal text-zinc-400">/day</span>
              </p>
              <div className="mt-3 grid grid-cols-3 gap-1.5 text-center text-[10px]">
                <div className="rounded-xl bg-white/5 py-1.5 font-semibold text-zinc-200">
                  Renters
                </div>
                <div className="rounded-xl bg-white/5 py-1.5 font-semibold text-zinc-200">
                  Owners
                </div>
                <div className="rounded-xl bg-white/5 py-1.5 font-semibold text-zinc-200">
                  Drivers
                </div>
              </div>
            </div>

            {/* Simulated Slide-to-Go-Online Glass Bar */}
            <div className="mt-3 flex items-center gap-2 rounded-full border border-white/15 bg-white/10 p-1">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-xs font-black text-[#0A0A0A]">
                →
              </span>
              <span className="text-[11px] font-bold tracking-wide text-zinc-200">
                Slide to Go Online
              </span>
            </div>

            {/* Simulated Floating Spotlight Tab Bar */}
            <div className="mt-4 flex items-center justify-around rounded-full border border-white/10 bg-zinc-900/90 px-3 py-2 text-[9px] font-semibold text-zinc-400">
              <span className="text-white">Explore</span>
              <span>Drivers</span>
              <span>Trips</span>
              <span>Chat</span>
              <span>Profile</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
