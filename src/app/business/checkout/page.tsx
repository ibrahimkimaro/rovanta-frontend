"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";

function BusinessCheckoutInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { token } = useAuth();

  const businessId = searchParams.get("business_id") || "";
  const planCode = searchParams.get("plan") || "b2b_growth";
  const billingCycle = searchParams.get("cycle") === "annual" ? "annual" : "monthly";

  const [paymentMethod, setPaymentMethod] = useState("M-Pesa");
  const [payerPhone, setPayerPhone] = useState("");
  const [paymentRef, setPaymentRef] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<{ invoice_number: string; status: string; amount_tzs: number } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !businessId) {
      router.push("/business/auth?next=/business/plans");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{
        invoice: { invoice_number: string; status: string; amount_tzs: number };
      }>(
        `/api/service-subscriptions/business/${encodeURIComponent(businessId)}/checkout`,
        {
          method: "POST",
          body: JSON.stringify({
            plan_code: planCode,
            billing_cycle: billingCycle,
            payment_method: paymentMethod,
            payer_phone: payerPhone.trim() || undefined,
            payment_reference: paymentRef.trim() || undefined,
          }),
        },
        token
      );
      setInvoice(res.invoice);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit checkout");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] py-12 text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <div className="mx-auto max-w-lg px-4 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/services">
            <BrandLogo size="sm" badge="B2B Checkout" />
          </Link>
          <Link href={`/business/plans?business_id=${encodeURIComponent(businessId)}`} className="text-xs font-semibold text-neutral-500">
            ← Change Plan
          </Link>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#111113] sm:p-8">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
          {invoice ? (
            <div className="space-y-4 text-center py-4">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-[#D97706]">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <h1 className="font-display text-xl font-bold">Payment Submitted for Verification</h1>
              <p className="text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                Invoice <strong className="font-mono">{invoice.invoice_number}</strong> (TZS{" "}
                {invoice.amount_tzs.toLocaleString()}) is currently <strong>{invoice.status}</strong>. Your B2B subscription activates automatically as soon as payment verification completes.
              </p>
              <Link
                href={`/business/subscription?business_id=${encodeURIComponent(businessId)}`}
                className="inline-flex rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-6 py-2.5 text-xs font-bold text-white"
              >
                View Subscription Status →
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center gap-2.5">
                <CreditCard className="h-5 w-5 text-[#D97706]" />
                <div>
                  <h1 className="font-display text-lg font-bold">B2B Subscription Checkout</h1>
                  <p className="text-xs text-neutral-500">
                    Plan: <strong className="uppercase">{planCode}</strong> · Billing: {billingCycle}
                  </p>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {error}
                </div>
              )}

              <label className="block text-xs font-medium text-neutral-500">
                Payment Method
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                >
                  <option value="M-Pesa">M-Pesa</option>
                  <option value="Airtel Money">Airtel Money</option>
                  <option value="Mixx by Yas">Mixx by Yas (Tigo Pesa)</option>
                  <option value="HaloPesa">HaloPesa</option>
                  <option value="Bank Transfer">Bank Transfer (CRDB / NMB)</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-neutral-500">
                Payer Phone Number
                <input
                  required
                  value={payerPhone}
                  onChange={(e) => setPayerPhone(e.target.value)}
                  placeholder="+255 7XX XXX XXX"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
              </label>

              <label className="block text-xs font-medium text-neutral-500">
                Transaction Reference / Receipt Code
                <input
                  required
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="e.g. MPESA-9X8K2L"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm font-mono text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] py-3 text-xs font-bold text-white shadow-md hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Submit Payment for Verification</span>
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
                <ShieldCheck className="h-3.5 w-3.5 text-[#D97706]" />
                Subscriptions activate strictly after backend payment verification.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function BusinessCheckoutPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-xs text-neutral-500">Loading checkout…</div>}>
      <BusinessCheckoutInner />
    </Suspense>
  );
}
