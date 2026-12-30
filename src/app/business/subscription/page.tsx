"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Download, Loader2, ReceiptText, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";

interface SubOverview {
  business_id: string;
  business_name: string;
  account_status: string;
  trial_used: boolean;
  subscription: {
    plan_name: string;
    billing_cycle: string;
    effective_status: string;
    started_at: string | null;
    expires_at: string | null;
    grace_ends_at: string | null;
    is_complimentary: boolean;
    is_trial: boolean;
    grant_reason: string | null;
  } | null;
  capabilities: {
    effective_status: string;
    can_create_listings_and_bookings: boolean;
    can_complete_active_rentals: boolean;
    can_export_data: boolean;
    days_remaining: number;
  };
  invoices: Array<{
    id: string;
    invoice_number: string;
    plan_name: string;
    amount_tzs: number;
    payment_method: string;
    status: string;
    created_at: string | null;
  }>;
}

function BusinessSubscriptionInner() {
  const searchParams = useSearchParams();
  const { token } = useAuth();
  const [bizId, setBizId] = useState(searchParams.get("business_id") || "");
  const [data, setData] = useState<SubOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!token) return;
    const run = async () => {
      try {
        let target = bizId;
        if (!target) {
          const ent = await apiFetch<{ b2b_businesses: Array<{ business_id: string }> }>(
            "/api/service-subscriptions/entitlements",
            {},
            token
          );
          target = ent.b2b_businesses?.[0]?.business_id || "";
          setBizId(target);
        }
        if (target) {
          const ov = await apiFetch<SubOverview>(
            `/api/service-subscriptions/business/${encodeURIComponent(target)}`,
            {},
            token
          );
          setData(ov);
        }
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [token, bizId]);

  const handleExport = async () => {
    if (!token || !bizId) return;
    setExporting(true);
    try {
      const payload = await apiFetch<Record<string, unknown>>(
        `/api/service-subscriptions/business/${encodeURIComponent(bizId)}/export`,
        {},
        token
      );
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rideflare-business-${bizId.slice(0, 8)}-export.json`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] py-10 text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <div className="mx-auto max-w-4xl px-4 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/business">
            <BrandLogo size="sm" badge="Subscription" />
          </Link>
          <Link href="/business" className="text-xs font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white">
            ← Back to Business Workspace
          </Link>
        </div>

        {loading || !data ? (
          <div className="flex items-center gap-2 py-12 text-xs text-neutral-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading subscription details…
          </div>
        ) : (
          <>
            <div className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#111113]">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    {data.business_name}
                  </p>
                  <h1 className="mt-1 font-display text-2xl font-bold">
                    {data.subscription?.plan_name || "No Active B2B Plan"}
                  </h1>
                  <p className="mt-1 text-xs text-neutral-500">
                    Status: <strong>{data.capabilities.effective_status}</strong>
                    {data.subscription?.expires_at
                      ? ` · Expires: ${new Date(data.subscription.expires_at).toLocaleDateString()}`
                      : ""}
                    {data.subscription?.is_complimentary ? " · Complimentary (No Invoice)" : ""}
                  </p>
                  {data.subscription?.grant_reason && (
                    <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
                      Note: {data.subscription.grant_reason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExport}
                    disabled={exporting}
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-4 py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {exporting ? "Exporting..." : "Export Business Data"}
                  </button>
                  <Link
                    href={`/business/plans?business_id=${encodeURIComponent(data.business_id)}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-5 py-2 text-xs font-bold text-white"
                  >
                    Renew / Upgrade Plan
                  </Link>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 border-t border-neutral-100 pt-4 text-xs dark:border-zinc-800 sm:grid-cols-3">
                <div className="rounded-xl bg-neutral-50 p-3 dark:bg-zinc-900">
                  <p className="text-[10px] font-bold uppercase text-neutral-400">New Listings &amp; Bookings</p>
                  <p className="mt-1 font-bold">
                    {data.capabilities.can_create_listings_and_bookings ? "Enabled ✓" : "Blocked until renewed"}
                  </p>
                </div>
                <div className="rounded-xl bg-neutral-50 p-3 dark:bg-zinc-900">
                  <p className="text-[10px] font-bold uppercase text-neutral-400">Active Rentals</p>
                  <p className="mt-1 font-bold">Always Completable ✓</p>
                </div>
                <div className="rounded-xl bg-neutral-50 p-3 dark:bg-zinc-900">
                  <p className="text-[10px] font-bold uppercase text-neutral-400">Data Retention</p>
                  <p className="mt-1 font-bold">Protected &amp; Exportable ✓</p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
              <h2 className="flex items-center gap-2 font-display text-base font-bold">
                <ReceiptText className="h-4 w-4 text-[#D97706]" /> Invoices &amp; Payment History
              </h2>
              {data.invoices.length === 0 ? (
                <p className="mt-3 text-xs text-neutral-500">
                  No paid invoices yet (trials &amp; complimentary access create no invoice).
                </p>
              ) : (
                <div className="mt-4 space-y-2">
                  {data.invoices.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <div>
                        <p className="font-mono font-bold">{inv.invoice_number}</p>
                        <p className="text-[11px] text-neutral-500">
                          {inv.plan_name} · {inv.payment_method}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">TZS {inv.amount_tzs.toLocaleString()}</p>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#D97706]">
                          <ShieldCheck className="h-3 w-3" /> {inv.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function BusinessSubscriptionPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-xs text-neutral-500">Loading subscription…</div>}>
      <BusinessSubscriptionInner />
    </Suspense>
  );
}
