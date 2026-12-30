"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, CreditCard, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";

function DeveloperCheckoutInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { token } = useAuth();

  const orgId = searchParams.get("org_id") || "";
  const planCode = searchParams.get("plan") || "api_developer";
  const cycle = searchParams.get("cycle") === "annual" ? "annual" : "monthly";

  const [paymentMethod, setPaymentMethod] = useState("M-Pesa");
  const [payerPhone, setPayerPhone] = useState("");
  const [paymentRef, setPaymentRef] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ invoice_number: string; invoice_status: string; amount_tzs: number } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !orgId) {
      router.push("/developers/register");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ invoice_number: string; invoice_status: string; amount_tzs: number }>(
        `/api/developers/organizations/${encodeURIComponent(orgId)}/checkout`,
        {
          method: "POST",
          body: JSON.stringify({
            plan_code: planCode,
            billing_cycle: cycle,
            payment_method: paymentMethod,
            payer_phone: payerPhone.trim() || undefined,
            payment_reference: paymentRef.trim() || undefined,
          }),
        },
        token
      );
      setDone(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit API subscription checkout");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] py-12 text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <div className="mx-auto max-w-lg px-4 space-y-6">
        <Link href="/developers/dashboard">
          <BrandLogo size="sm" badge="API Checkout" />
        </Link>

        <div className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#111113] sm:p-8">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
          {done ? (
            <div className="space-y-4 text-center py-4">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#D97706]" />
              <h1 className="font-display text-xl font-bold">API Subscription Pending Verification</h1>
              <p className="text-xs text-neutral-500">
                Invoice <strong className="font-mono">{done.invoice_number}</strong> (TZS{" "}
                {done.amount_tzs.toLocaleString()}) is <strong>{done.invoice_status}</strong>. Production API keys unlock immediately after verification.
              </p>
              <Link
                href={`/developers/dashboard?org_id=${encodeURIComponent(orgId)}`}
                className="inline-flex rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-6 py-2.5 text-xs font-bold text-white"
              >
                Return to Developer Portal →
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center gap-2.5">
                <CreditCard className="h-5 w-5 text-[#D97706]" />
                <div>
                  <h1 className="font-display text-lg font-bold">Production API Checkout</h1>
                  <p className="text-xs text-neutral-500">
                    Plan: <strong className="uppercase">{planCode}</strong> · {cycle}
                  </p>
                </div>
              </div>
              {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <option value="M-Pesa">M-Pesa</option>
                <option value="Airtel Money">Airtel Money</option>
                <option value="Mixx by Yas">Mixx by Yas</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
              <input
                required
                value={payerPhone}
                onChange={(e) => setPayerPhone(e.target.value)}
                placeholder="Payer Phone (+255...)"
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              />
              <input
                required
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="Payment Reference / Receipt Code"
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm font-mono dark:border-zinc-800 dark:bg-zinc-900"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] py-3 text-xs font-bold text-white cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Submit Payment for Verification</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DeveloperCheckoutPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-xs text-neutral-500">Loading…</div>}>
      <DeveloperCheckoutInner />
    </Suspense>
  );
}
