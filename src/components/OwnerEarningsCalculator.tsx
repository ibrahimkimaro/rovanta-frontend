"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";

const PLANS = [
  { id: "starter", name: "Starter Owner", feePct: 10, monthlyCostTzs: 0 },
  { id: "fleet_pro", name: "Fleet Pro", feePct: 6, monthlyCostTzs: 149000 },
  { id: "enterprise", name: "Enterprise & LPO", feePct: 3, monthlyCostTzs: 490000 },
] as const;

export function OwnerEarningsCalculator() {
  const { lang } = useI18n();
  const { formatPrice } = useCurrency();
  const sw = lang === "sw";

  const [vehicleName, setVehicleName] = useState("Toyota Prado TX / SUV");
  const [dailyRate, setDailyRate] = useState(180000);
  const [daysPerMonth, setDaysPerMonth] = useState(14);
  const [planId, setPlanId] = useState<(typeof PLANS)[number]["id"]>("starter");

  const plan = PLANS.find((p) => p.id === planId) || PLANS[0];
  const grossTzs = Math.max(0, dailyRate) * Math.max(1, daysPerMonth);
  const bookingFeeTzs = Math.round((grossTzs * plan.feePct) / 100);
  const netTzs = Math.max(0, grossTzs - bookingFeeTzs - plan.monthlyCostTzs);

  return (
    <section
      id="calculator"
      className="border-t border-neutral-200 bg-[#FAFAFA] py-16 dark:border-zinc-800 dark:bg-[#111113]"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          {/* Inputs */}
          <div className="space-y-5 lg:col-span-7">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500 dark:text-zinc-400">
                <Calculator className="h-3.5 w-3.5" />
                {sw ? "Kikokotoo cha Mapato ya Mmiliki" : "Owner Earnings Calculator"}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                {sw
                  ? "Kadiria mapato yako halisi kwa mwezi kwenye MyRydeLink"
                  : "Estimate your monthly net earnings on MyRydeLink"}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                {sw
                  ? "Makadirio ya uwazi — hakuna ahadi za uongo. Badilisha bei ya siku, idadi ya siku, na kifurushi uone hesabu halisi."
                  : "Transparent math with zero inflated promises. Adjust your daily rate, booked days, and plan to see the exact breakdown."}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-neutral-700 dark:text-zinc-300">
                {sw ? "Aina ya Gari Lako" : "Your Vehicle"}
                <input
                  value={vehicleName}
                  onChange={(e) => setVehicleName(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                />
              </label>

              <label className="block text-xs font-semibold text-neutral-700 dark:text-zinc-300">
                {sw ? "Bei kwa Siku (TZS)" : "Daily Rate (TZS)"}
                <input
                  type="number"
                  min={20000}
                  step={10000}
                  value={dailyRate}
                  onChange={(e) => setDailyRate(Number(e.target.value) || 0)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 font-mono text-sm outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                />
              </label>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{sw ? "Siku za Kukodisha kwa Mwezi" : "Booked Days per Month"}</span>
                <span className="font-mono font-bold">
                  {daysPerMonth} {sw ? "siku" : "days"}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={30}
                value={daysPerMonth}
                onChange={(e) => setDaysPerMonth(Number(e.target.value))}
                className="mt-2 w-full accent-[#0A0A0A] dark:accent-white cursor-pointer"
              />
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold">
                {sw ? "Chagua Kifurushi cha Mmiliki" : "Select Owner Plan"}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {PLANS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlanId(p.id)}
                    className={`rounded-xl border px-2.5 py-2 text-left text-xs transition-all cursor-pointer ${
                      planId === p.id
                        ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                        : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    <p className="truncate font-bold">{p.name}</p>
                    <p className="mt-0.5 text-[10px] opacity-75">{p.feePct}% fee</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Transparent Output Card + Formula */}
          <div className="rounded-3xl border border-[#0A0A0A] bg-[#0A0A0A] p-6 text-white shadow-xl dark:border-zinc-700 dark:bg-[#09090B] lg:col-span-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">
              {vehicleName || "Vehicle"} · {plan.name}
            </p>
            <p className="mt-3 text-xs text-zinc-400">
              {sw ? "Makadirio ya Mapato Halisi / Mwezi" : "Estimated Net Earnings / Month"}
            </p>
            <p className="mt-1 font-display text-3xl font-bold tracking-tight text-emerald-400 tabular-nums">
              {formatPrice(netTzs)}
            </p>

            <div className="mt-5 space-y-2.5 border-t border-white/15 pt-4 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-400">{sw ? "Mapato Ghafi (Gross)" : "Gross Rental Income"}</span>
                <span className="font-mono font-semibold">{formatPrice(grossTzs)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">
                  {sw ? `Ada ya Jukwaa (${plan.feePct}%)` : `Platform Booking Fee (${plan.feePct}%)`}
                </span>
                <span className="font-mono text-rose-300">- {formatPrice(bookingFeeTzs)}</span>
              </div>
              {plan.monthlyCostTzs > 0 && (
                <div className="flex justify-between">
                  <span className="text-zinc-400">{sw ? "Ada ya Kifurushi / Mwezi" : "Monthly Plan Fee"}</span>
                  <span className="font-mono text-rose-300">- {formatPrice(plan.monthlyCostTzs)}</span>
                </div>
              )}
            </div>

            {/* Explicit Formula Shown on Page */}
            <div className="mt-4 rounded-xl bg-white/5 px-3 py-2.5 font-mono text-[10px] leading-relaxed text-zinc-300">
              Formula: Net = (Daily Rate × Days) − ({plan.feePct}% × Gross)
              {plan.monthlyCostTzs > 0 ? ` − TZS ${plan.monthlyCostTzs.toLocaleString()}` : ""}
            </div>

            <Link
              href="/auth?mode=register"
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white py-2.5 text-xs font-bold text-[#0A0A0A] hover:opacity-90"
            >
              {sw ? "Sajili Gari Lako Bure" : "Onboard My Vehicle"} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
