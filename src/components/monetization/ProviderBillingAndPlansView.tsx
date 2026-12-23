"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  Loader2,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";

interface PlanItem {
  id: string;
  code: string;
  name: string;
  target_role: "driver" | "individual_owner" | "fleet_owner";
  description: string;
  monthly_price_tzs: number;
  annual_price_tzs: number;
  grace_period_days: number;
  is_default_free: boolean;
  features: { highlights?: string[]; [k: string]: unknown };
}

interface ProviderOverview {
  balance: {
    total_gross_earnings_tzs: number;
    total_commission_charged_tzs: number;
    total_commission_settled_tzs: number;
    outstanding_debt_tzs: number;
    pending_settlement_tzs: number;
    net_take_home_tzs: number;
  };
  rovanta_payment_instructions: {
    lipa_namba: string;
    mpesa_number: string;
    airtel_number: string;
    account_name: string;
    bank_name: string;
    bank_account: string;
    instructions: string;
  };
  active_subscription: {
    id: string;
    plan_code?: string | null;
    plan_name?: string | null;
    billing_cycle: string;
    status: string;
    price_tzs: number;
    expires_at?: string | null;
    grace_ends_at?: string | null;
  } | null;
  plans: PlanItem[];
  invoices: Array<{
    id: string;
    invoice_number: string;
    plan_name: string;
    billing_cycle: string;
    amount_tzs: number;
    payment_method: string;
    payer_phone?: string | null;
    status: string;
    created_at?: string | null;
  }>;
  settlements: Array<{
    id: string;
    settlement_ref: string;
    amount_tzs: number;
    payment_method: string;
    payer_phone?: string | null;
    status: string;
    created_at?: string | null;
  }>;
  ledger: Array<{
    id: string;
    entry_type: string;
    service_type: string;
    direction: string;
    booking_ref?: string | null;
    gross_amount_tzs: number;
    fee_amount_tzs: number;
    net_amount_tzs: number;
    commission_rate_pct: number;
    status: string;
    notes?: string | null;
    created_at?: string | null;
  }>;
}

const PAY_METHODS = ["M-Pesa", "Airtel Money", "Mixx by Yas", "HaloPesa", "Bank Transfer"];

export function ProviderBillingAndPlansView({ roleScope }: { roleScope: "owner" | "driver" }) {
  const { user, token } = useAuth();
  const { formatPrice } = useCurrency();

  const [data, setData] = useState<ProviderOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [copied, setCopied] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Pay MyRydeLink Commission Debt modal
  const [showPayDebtModal, setShowPayDebtModal] = useState(false);
  const [debtAmount, setDebtAmount] = useState(0);
  const [debtMethod, setDebtMethod] = useState("M-Pesa");
  const [debtPhone, setDebtPhone] = useState(user?.phone || "");
  const [debtRef, setDebtRef] = useState("");
  const [submittingDebt, setSubmittingDebt] = useState(false);

  // Upgrade Plan checkout modal
  const [checkoutPlan, setCheckoutPlan] = useState<PlanItem | null>(null);
  const [planMethod, setPlanMethod] = useState("M-Pesa");
  const [planPhone, setPlanPhone] = useState(user?.phone || "");
  const [planRef, setPlanRef] = useState("");
  const [submittingPlan, setSubmittingPlan] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiFetch<ProviderOverview>("/api/monetization/me/overview", {}, token);
      setData(res);
      setDebtAmount(res.balance.outstanding_debt_tzs);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not load billing & plans");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const copyText = (val: string, key: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(null), 1800);
  };

  const handlePayDebtSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmittingDebt(true);
    setErrMsg(null);
    try {
      const res = await apiFetch<{ message: string }>(
        "/api/monetization/settlements",
        {
          method: "POST",
          body: JSON.stringify({
            role_scope: roleScope,
            amount_tzs: Number(debtAmount),
            payment_method: debtMethod,
            payer_phone: debtPhone.trim(),
            payment_reference: debtRef.trim() || undefined,
          }),
        },
        token
      );
      setToast(res.message);
      setShowPayDebtModal(false);
      setDebtRef("");
      await load();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not submit payment");
    } finally {
      setSubmittingDebt(false);
    }
  };

  const handleCheckoutPlan = async (plan: PlanItem, directFree = false) => {
    if (!token) return;
    setSubmittingPlan(true);
    setErrMsg(null);
    try {
      const res = await apiFetch<{ message: string }>(
        "/api/monetization/subscriptions/checkout",
        {
          method: "POST",
          body: JSON.stringify({
            plan_code: plan.code,
            billing_cycle: billingCycle,
            payment_method: planMethod,
            payer_phone: directFree ? undefined : planPhone.trim(),
            payment_reference: directFree ? undefined : planRef.trim() || undefined,
          }),
        },
        token
      );
      setToast(res.message);
      setCheckoutPlan(null);
      setPlanRef("");
      await load();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not process plan upgrade");
    } finally {
      setSubmittingPlan(false);
    }
  };

  const handleCancelSubscription = async () => {
    if (!token) return;
    if (!window.confirm("Cancel your paid subscription? You will keep full access to the Free Basic Marketplace.")) return;
    try {
      const res = await apiFetch<{ message: string }>("/api/monetization/subscriptions/cancel", { method: "POST" }, token);
      setToast(res.message);
      await load();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not cancel subscription");
    }
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-16 text-xs text-neutral-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading Commission Balance &amp; Plans…
      </div>
    );
  }
  if (!data) return null;

  const bal = data.balance;
  const info = data.rovanta_payment_instructions;
  const visiblePlans = data.plans.filter((p) =>
    roleScope === "driver" ? p.target_role === "driver" : p.target_role === "individual_owner" || p.target_role === "fleet_owner"
  );

  return (
    <div className="space-y-6">
      {toast && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}
      {errMsg && (
        <div className="flex items-center justify-between rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-700 dark:text-red-300">
          <span>{errMsg}</span>
          <button type="button" onClick={() => setErrMsg(null)} className="cursor-pointer"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {/* 1. MyRydeLink COMMISSION BALANCE / DEBT CARD */}
      <section className="rv-surface rounded-2xl border p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              MyRydeLink Commission Ledger · Direct Payment Settlement
            </p>
            <h2 className="mt-0.5 font-display text-xl font-bold">
              Your Commission Balance &amp; Earnings
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => load()}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            {bal.outstanding_debt_tzs > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDebtAmount(bal.outstanding_debt_tzs);
                  setShowPayDebtModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <Wallet className="h-3.5 w-3.5" /> Pay MyRydeLink Balance ({formatPrice(bal.outstanding_debt_tzs)})
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className={`rounded-2xl border p-4 ${bal.outstanding_debt_tzs > 0 ? "border-amber-400 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/20" : "border-emerald-400 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20"}`}>
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Current Debt (You Owe MyRydeLink)
            </p>
            <p className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${bal.outstanding_debt_tzs > 0 ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-400"}`}>
              {formatPrice(bal.outstanding_debt_tzs)}
            </p>
            {bal.pending_settlement_tzs > 0 && (
              <p className="mt-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                {formatPrice(bal.pending_settlement_tzs)} awaiting verification
              </p>
            )}
          </div>
          <div className="rounded-2xl border border-neutral-200 p-4 dark:border-zinc-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Confirmed Gross Earnings</p>
            <p className="mt-1.5 font-display text-xl font-bold tabular-nums">{formatPrice(bal.total_gross_earnings_tzs)}</p>
          </div>
          <div className="rounded-2xl border border-neutral-200 p-4 dark:border-zinc-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Your Net Take-Home</p>
            <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-emerald-600">{formatPrice(bal.net_take_home_tzs)}</p>
          </div>
          <div className="rounded-2xl border border-neutral-200 p-4 dark:border-zinc-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Total Commission Charged</p>
            <p className="mt-1.5 font-display text-xl font-bold tabular-nums">{formatPrice(bal.total_commission_charged_tzs)}</p>
          </div>
          <div className="rounded-2xl border border-neutral-200 p-4 dark:border-zinc-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Total Paid / Credited</p>
            <p className="mt-1.5 font-display text-xl font-bold tabular-nums">{formatPrice(bal.total_commission_settled_tzs)}</p>
          </div>
        </div>

        {/* Simple MyRydeLink Payment Box */}
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold">How to Pay MyRydeLink (Simple Mobile Money / Lipa Namba)</p>
              <p className="mt-0.5 text-[11px] text-neutral-500">{info.instructions}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyText(info.lipa_namba, "lipa")}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 py-1.5 font-mono text-[11px] font-bold dark:border-zinc-700 dark:bg-zinc-950 cursor-pointer"
              >
                Lipa Namba: {info.lipa_namba} {copied === "lipa" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
              </button>
              <button
                type="button"
                onClick={() => copyText(info.mpesa_number, "mpesa")}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 py-1.5 font-mono text-[11px] font-bold dark:border-zinc-700 dark:bg-zinc-950 cursor-pointer"
              >
                M-Pesa: {info.mpesa_number} {copied === "mpesa" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. OPTIONAL SUBSCRIPTION PLANS (MONTHLY / ANNUAL) */}
      <section className="rv-surface rounded-2xl border p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Optional Marketplace Upgrades
            </p>
            <h2 className="mt-0.5 font-display text-xl font-bold flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald-600" /> Subscription Plans
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Basic marketplace access is always free. Upgrading unlocks featured placement &amp; pro tools (commissions and KYC rules still apply equally).
            </p>
          </div>
          <div className="inline-flex rounded-full border border-neutral-200 bg-neutral-100 p-1 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`rounded-full px-4 py-1.5 cursor-pointer ${billingCycle === "monthly" ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]" : "text-neutral-500"}`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("annual")}
              className={`rounded-full px-4 py-1.5 cursor-pointer ${billingCycle === "annual" ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]" : "text-neutral-500"}`}
            >
              Annual · Save 2 Months
            </button>
          </div>
        </div>

        {data.active_subscription && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>
                Active Plan: <strong>{data.active_subscription.plan_name}</strong> ({data.active_subscription.billing_cycle}) · Status:{" "}
                <strong>{data.active_subscription.status}</strong>
                {data.active_subscription.expires_at
                  ? ` · Valid until ${new Date(data.active_subscription.expires_at).toLocaleDateString()}`
                  : ""}
              </span>
            </div>
            {data.active_subscription.status !== "CANCELLED" && data.active_subscription.price_tzs > 0 && (
              <button
                type="button"
                onClick={handleCancelSubscription}
                className="rounded-full border border-red-300 px-3 py-1 text-[11px] font-semibold text-red-600 cursor-pointer"
              >
                Cancel Auto-Renew
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {visiblePlans.map((p) => {
            const price = billingCycle === "annual" ? p.annual_price_tzs : p.monthly_price_tzs;
            const isCurrent = data.active_subscription?.plan_code === p.code && data.active_subscription?.status === "ACTIVE";
            const highlights = Array.isArray(p.features?.highlights) ? (p.features.highlights as string[]) : [];
            return (
              <div
                key={p.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition-all ${
                  isCurrent
                    ? "border-emerald-600 ring-1 ring-emerald-600"
                    : "border-neutral-200 dark:border-zinc-800"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold uppercase dark:bg-zinc-900">
                      {p.target_role.replace("_", " ")}
                    </span>
                    {isCurrent && (
                      <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        Current
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold">{p.name}</h3>
                    <p className="mt-1 text-[11px] text-neutral-500">{p.description}</p>
                  </div>
                  <p className="font-display text-2xl font-bold tabular-nums">
                    {price === 0 ? "Free" : formatPrice(price)}
                    {price > 0 && (
                      <span className="text-xs font-normal text-neutral-400">
                        /{billingCycle === "annual" ? "year" : "month"}
                      </span>
                    )}
                  </p>
                  <ul className="space-y-1.5 text-[11px] text-neutral-600 dark:text-zinc-300">
                    {highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isCurrent || submittingPlan}
                  onClick={() => {
                    if (price === 0) handleCheckoutPlan(p, true);
                    else setCheckoutPlan(p);
                  }}
                  className={`mt-5 w-full rounded-full py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                    isCurrent
                      ? "bg-neutral-100 text-neutral-400 dark:bg-zinc-900"
                      : "bg-[#0A0A0A] text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A]"
                  }`}
                >
                  {isCurrent ? "Active Plan" : price === 0 ? "Switch to Free Basic" : `Choose ${p.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. REQUEST COMMISSION HISTORY & SETTLEMENT / INVOICE HISTORY */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rv-surface rounded-2xl border p-5 lg:col-span-7 space-y-3">
          <h3 className="font-display text-sm font-bold flex items-center gap-2">
            <Coins className="h-4 w-4" /> Commission &amp; Booking Request Ledger ({data.ledger.length})
          </h3>
          {data.ledger.length === 0 ? (
            <p className="py-6 text-xs text-neutral-500">
              Commissions are only calculated after a booking payment is confirmed — never on unconfirmed requests or cancelled trips.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-[10px] uppercase text-neutral-400 dark:border-zinc-800">
                    <th className="py-2">Date</th>
                    <th className="py-2">Booking / Ref</th>
                    <th className="py-2 text-right">Gross</th>
                    <th className="py-2 text-right">Commission / Credit</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800/70">
                  {data.ledger.map((e) => {
                    const isCredit = e.direction === "CREDIT_USER";
                    return (
                      <tr key={e.id}>
                        <td className="py-2 text-[11px] text-neutral-500">
                          {e.created_at ? new Date(e.created_at).toLocaleDateString() : "—"}
                        </td>
                        <td className="py-2">
                          <p className="font-semibold">{e.booking_ref || e.entry_type}</p>
                          <p className="text-[10px] text-neutral-400">{e.notes}</p>
                        </td>
                        <td className="py-2 text-right tabular-nums">{formatPrice(e.gross_amount_tzs)}</td>
                        <td className={`py-2 text-right font-bold tabular-nums ${isCredit ? "text-emerald-600" : "text-amber-600"}`}>
                          {isCredit ? "-" : "+"}
                          {formatPrice(e.fee_amount_tzs)}
                        </td>
                        <td className="py-2">
                          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold dark:bg-zinc-800">
                            {e.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rv-surface rounded-2xl border p-5 lg:col-span-5 space-y-4">
          <h3 className="font-display text-sm font-bold flex items-center gap-2">
            <ReceiptText className="h-4 w-4" /> Settlements &amp; Subscription Invoices
          </h3>
          {data.settlements.length === 0 && data.invoices.length === 0 ? (
            <p className="py-6 text-xs text-neutral-500">Your commission settlements and subscription invoices will appear here.</p>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {data.settlements.map((s) => (
                <div key={s.id} className="rounded-xl border border-neutral-200 p-3 text-xs dark:border-zinc-800 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">Commission Settlement · {s.settlement_ref}</p>
                    <p className="text-[11px] text-neutral-500">{s.payment_method} ({s.payer_phone}) · {formatPrice(s.amount_tzs)}</p>
                  </div>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold dark:bg-zinc-800">{s.status}</span>
                </div>
              ))}
              {data.invoices.map((inv) => (
                <div key={inv.id} className="rounded-xl border border-neutral-200 p-3 text-xs dark:border-zinc-800 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">{inv.plan_name} ({inv.billing_cycle}) · {inv.invoice_number}</p>
                    <p className="text-[11px] text-neutral-500">{inv.payment_method} · {formatPrice(inv.amount_tzs)}</p>
                  </div>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold dark:bg-zinc-800">{inv.status}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* PAY MyRydeLink COMMISSION DEBT MODAL */}
      {showPayDebtModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-md">
          <form onSubmit={handlePayDebtSubmit} className="rv-surface w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Pay MyRydeLink Commission Balance</h3>
              <button type="button" onClick={() => setShowPayDebtModal(false)} className="rounded-lg p-1 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900 space-y-1">
              <p><strong>Lipa Namba:</strong> {info.lipa_namba} ({info.account_name})</p>
              <p><strong>M-Pesa:</strong> {info.mpesa_number} · <strong>Airtel:</strong> {info.airtel_number}</p>
            </div>
            <label className="block text-xs font-semibold">
              Amount Paid (TZS)
              <input
                type="number"
                required
                min={500}
                value={debtAmount}
                onChange={(e) => setDebtAmount(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              />
            </label>
            <label className="block text-xs font-semibold">
              Payment Method
              <select
                value={debtMethod}
                onChange={(e) => setDebtMethod(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                {PAY_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
            <label className="block text-xs font-semibold">
              Your Mobile Number Used to Pay *
              <input
                required
                value={debtPhone}
                onChange={(e) => setDebtPhone(e.target.value)}
                placeholder="+255 7XX XXX XXX"
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              />
            </label>
            <label className="block text-xs font-semibold">
              Reference (Optional)
              <input
                value={debtRef}
                onChange={(e) => setDebtRef(e.target.value)}
                placeholder="Optional SMS reference"
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              />
            </label>
            <button
              type="submit"
              disabled={submittingDebt}
              className="w-full rounded-full bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
            >
              {submittingDebt ? "Submitting…" : `Confirm Payment Notice (${formatPrice(debtAmount)})`}
            </button>
          </form>
        </div>
      )}

      {/* SUBSCRIPTION CHECKOUT MODAL */}
      {checkoutPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-md">
          <div className="rv-surface w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Upgrade to {checkoutPlan.name}</h3>
              <button type="button" onClick={() => setCheckoutPlan(null)} className="rounded-lg p-1 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900 space-y-1">
              <p className="font-bold">
                Total: {formatPrice(billingCycle === "annual" ? checkoutPlan.annual_price_tzs : checkoutPlan.monthly_price_tzs)} ({billingCycle})
              </p>
              <p>Send to Lipa Namba <strong>{info.lipa_namba}</strong> or M-Pesa <strong>{info.mpesa_number}</strong> ({info.account_name}).</p>
            </div>
            <label className="block text-xs font-semibold">
              Payment Method
              <select
                value={planMethod}
                onChange={(e) => setPlanMethod(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                {PAY_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
            <label className="block text-xs font-semibold">
              Your Mobile Number Used to Pay *
              <input
                required
                value={planPhone}
                onChange={(e) => setPlanPhone(e.target.value)}
                placeholder="+255 7XX XXX XXX"
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              />
            </label>
            <button
              type="button"
              disabled={submittingPlan || !planPhone.trim()}
              onClick={() => handleCheckoutPlan(checkoutPlan, false)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0A0A0A] py-2.5 text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A] disabled:opacity-40 cursor-pointer"
            >
              <CreditCard className="h-3.5 w-3.5" />
              {submittingPlan ? "Submitting…" : "Submit Subscription Payment"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
