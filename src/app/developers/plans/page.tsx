"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import { BrandLogo } from "@/components/BrandLogo";

interface ApiPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  monthly_price_tzs: number;
  annual_price_tzs: number;
  is_default_free: boolean;
  features?: { highlights?: string[] };
}

function DeveloperPlansInner() {
  const searchParams = useSearchParams();
  const orgId = searchParams.get("org_id") || "";
  const { formatPrice } = useCurrency();
  const [plans, setPlans] = useState<ApiPlan[]>([]);
  const [cycle, setCycle] = useState<"monthly" | "annual">("monthly");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ plans: ApiPlan[] }>("/api/service-subscriptions/plans?service_product=api_integration")
      .then((res) => setPlans(res.plans || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#FAFAFA] py-10 text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <div className="mx-auto max-w-6xl px-4 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/developers/dashboard">
            <BrandLogo size="sm" badge="API Plans" />
          </Link>
          <div className="inline-flex rounded-full border border-neutral-200 bg-white p-1 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-900">
            {(["monthly", "annual"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                className={`rounded-full px-4 py-1.5 capitalize cursor-pointer ${
                  cycle === c
                    ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white"
                    : "text-neutral-500"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h1 className="font-display text-3xl font-bold">Developer &amp; API Integration Plans</h1>
          <p className="mt-1.5 text-sm text-neutral-600 dark:text-zinc-400">
            Start free in Sandbox. Upgrade to Production API keys independently of B2B or Personal Owner plans.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading API plans…
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {plans.map((p, idx) => {
              const highlighted = idx === 1;
              const price = cycle === "annual" ? p.annual_price_tzs : p.monthly_price_tzs;
              return (
                <div
                  key={p.id}
                  className={`relative flex flex-col justify-between overflow-hidden rounded-3xl border p-6 ${
                    highlighted
                      ? "border-amber-500/50 bg-gradient-to-br from-[#0A0A0A] via-[#17120C] to-[#0A0A0A] text-white shadow-xl"
                      : "border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]"
                  }`}
                >
                  {highlighted && (
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
                  )}
                  <div>
                    <h2 className="font-display text-xl font-bold">{p.name}</h2>
                    <p className={`mt-1.5 text-xs ${highlighted ? "text-zinc-300" : "text-neutral-600 dark:text-zinc-400"}`}>
                      {p.description}
                    </p>
                    <p className="mt-4 font-display text-3xl font-bold tabular-nums">
                      {price === 0 ? "Free" : formatPrice(price)}
                      {price > 0 && <span className="text-xs font-normal opacity-70">/{cycle === "annual" ? "yr" : "mo"}</span>}
                    </p>
                    <ul className={`mt-5 space-y-2 border-t pt-4 text-xs ${highlighted ? "border-white/15" : "border-neutral-200 dark:border-zinc-800"}`}>
                      {(p.features?.highlights || []).map((h) => (
                        <li key={h} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={
                      p.is_default_free
                        ? "/developers/register"
                        : orgId
                          ? `/developers/checkout?org_id=${encodeURIComponent(orgId)}&plan=${encodeURIComponent(p.code)}&cycle=${cycle}`
                          : "/developers/register"
                    }
                    className="mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] py-3 text-xs font-bold text-white hover:brightness-110"
                  >
                    <span>{p.is_default_free ? "Start Free in Sandbox" : "Upgrade to Production"}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function DeveloperPlansPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-xs text-neutral-500">Loading API plans…</div>}>
      <DeveloperPlansInner />
    </Suspense>
  );
}
