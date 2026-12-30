"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, Loader2, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { BrandLogo } from "@/components/BrandLogo";

interface PlanItem {
  id: string;
  code: string;
  name: string;
  description: string;
  monthly_price_tzs: number;
  annual_price_tzs: number;
  trial_days: number;
  grace_period_days: number;
  features?: { highlights?: string[] };
}

function BusinessPlansInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { token } = useAuth();
  const { formatPrice } = useCurrency();

  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [businessId, setBusinessId] = useState(searchParams.get("business_id") || "");
  const [trialUsed, setTrialUsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [startingTrial, setStartingTrial] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<{ plans: PlanItem[] }>("/api/service-subscriptions/plans?service_product=b2b_business"),
      token
        ? apiFetch<{ b2b_businesses: Array<{ business_id: string; trial_used: boolean }> }>(
            "/api/service-subscriptions/entitlements",
            {},
            token
          ).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([pRes, ent]) => {
        setPlans(pRes.plans || []);
        const list = ent?.b2b_businesses || [];
        const target = businessId
          ? list.find((b) => b.business_id === businessId) || list[0]
          : list[0];
        if (target) {
          setBusinessId(target.business_id);
          setTrialUsed(Boolean(target.trial_used));
        }
      })
      .finally(() => setLoading(false));
  }, [token, businessId]);

  const handleStartTrial = async (planCode: string) => {
    if (!token || !businessId) {
      router.push("/business/register");
      return;
    }
    setStartingTrial(planCode);
    setError(null);
    try {
      await apiFetch(
        `/api/service-subscriptions/business/${encodeURIComponent(businessId)}/start-trial`,
        { method: "POST", body: JSON.stringify({ plan_code: planCode }) },
        token
      );
      router.replace(`/business?business_id=${encodeURIComponent(businessId)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start trial");
    } finally {
      setStartingTrial(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] py-10 text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/services">
            <BrandLogo size="sm" badge="B2B Plans" />
          </Link>
          <div className="inline-flex rounded-full border border-neutral-200 bg-white p-1 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-900">
            {(["monthly", "annual"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setBillingCycle(c)}
                className={`rounded-full px-4 py-1.5 capitalize cursor-pointer ${
                  billingCycle === c
                    ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white"
                    : "text-neutral-500"
                }`}
              >
                {c} {c === "annual" ? "(Save 2 mo)" : ""}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            B2B Business Subscription Plans
          </h1>
          <p className="mt-1.5 text-sm text-neutral-600 dark:text-zinc-400">
            Admin-configured commercial fleet plans. Each business gets one automatic trial — paid plans activate after verified payment.
          </p>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center gap-2 py-12 text-xs text-neutral-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading plans…
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {plans.map((p, idx) => {
              const highlighted = idx === 1;
              const price = billingCycle === "annual" ? p.annual_price_tzs : p.monthly_price_tzs;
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
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${highlighted ? "text-amber-300" : "text-neutral-500"}`}>
                        {p.code.replace("_", " ")}
                      </span>
                      {highlighted && (
                        <span className="rounded-full bg-gradient-to-r from-[#E84D25] to-[#F59E0B] px-2.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          Recommended
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 font-display text-xl font-bold">{p.name}</h2>
                    <p className={`mt-1.5 text-xs ${highlighted ? "text-zinc-300" : "text-neutral-600 dark:text-zinc-400"}`}>
                      {p.description}
                    </p>
                    <p className="mt-4 font-display text-3xl font-bold tabular-nums">
                      {formatPrice(price)}
                      <span className="text-xs font-normal opacity-70">
                        /{billingCycle === "annual" ? "yr" : "mo"}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] opacity-75">
                      {p.trial_days}-day trial · {p.grace_period_days}-day grace period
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

                  <div className="mt-6 space-y-2">
                    <Link
                      href={
                        businessId
                          ? `/business/checkout?business_id=${encodeURIComponent(businessId)}&plan=${encodeURIComponent(p.code)}&cycle=${billingCycle}`
                          : "/business/register"
                      }
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] py-3 text-xs font-bold text-white shadow-sm hover:brightness-110"
                    >
                      <span>Subscribe Now</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>

                    {!trialUsed && p.trial_days > 0 && businessId && (
                      <button
                        type="button"
                        disabled={startingTrial === p.code}
                        onClick={() => handleStartTrial(p.code)}
                        className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold cursor-pointer ${
                          highlighted
                            ? "border-white/25 bg-white/10 text-white hover:bg-white/20"
                            : "border-neutral-300 text-[#0A0A0A] hover:border-[#0A0A0A] dark:border-zinc-700 dark:text-white"
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
                        <span>
                          {startingTrial === p.code ? "Starting Trial..." : `Start Free ${p.trial_days}-Day Trial`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function BusinessPlansPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-xs text-neutral-500">Loading plans…</div>}>
      <BusinessPlansInner />
    </Suspense>
  );
}
