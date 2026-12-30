"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { AdminServicesShell } from "@/components/admin/AdminServicesShell";

interface PlanItem {
  code: string;
  name: string;
  service_product: string;
  monthly_price_tzs: number;
  annual_price_tzs: number;
  trial_days: number;
  description: string | null;
}

interface SubItem {
  id: string;
  service_product: string;
  business_id: string | null;
  developer_org_id: string | null;
  plan_name: string | null;
  status: string;
  grant_type: string;
  starts_at: string | null;
  expires_at: string | null;
  grace_period_days: number;
  grant_reason: string | null;
  granted_by_admin_name: string | null;
}

interface InvoiceItem {
  id: string;
  invoice_number: string;
  service_product: string;
  plan_name: string;
  billing_cycle: string;
  amount_tzs: number;
  payment_method: string;
  payer_phone: string | null;
  payment_reference: string | null;
  status: string;
  created_at: string | null;
}

export default function AdminSubscriptionsPage() {
  const { token, user } = useAuth();
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [subs, setSubs] = useState<SubItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningSweep, setRunningSweep] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!token || !user?.is_admin) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{
        plans: PlanItem[];
        subscriptions: SubItem[];
        invoices: InvoiceItem[];
      }>("/api/admin/services/subscriptions", {}, token);
      setPlans(res.plans || []);
      setSubs(res.subscriptions || []);
      setInvoices(res.invoices || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load subscriptions");
    } finally {
      setLoading(false);
    }
  }, [token, user?.is_admin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 5000);
  };

  const verifyInvoice = async (inv: InvoiceItem, approve: boolean) => {
    if (!token) return;
    setError(null);
    try {
      await apiFetch(
        `/api/admin/services/invoices/${inv.id}/verify`,
        {
          method: "POST",
          body: JSON.stringify({
            approve,
            notes: approve ? "Verified by Super Admin" : "Payment verification failed",
          }),
        },
        token
      );
      flash(
        approve
          ? `Invoice ${inv.invoice_number} verified and subscription activated.`
          : `Invoice ${inv.invoice_number} marked failed.`
      );
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to verify invoice");
    }
  };

  const runReminders = async () => {
    if (!token) return;
    setRunningSweep(true);
    setError(null);
    try {
      const res = await apiFetch<{
        notified_7d?: number;
        notified_1d?: number;
      }>("/api/admin/services/reminders/run", { method: "POST" }, token);
      flash(
        `Reminder sweep complete — 7-day notices sent: ${res.notified_7d ?? 0}, 1-day notices sent: ${
          res.notified_1d ?? 0
        }.`
      );
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to run expiry reminder sweep");
    } finally {
      setRunningSweep(false);
    }
  };

  const pendingInvoices = invoices.filter(
    (i) => i.status === "PENDING_VERIFICATION" || i.status === "PENDING"
  );

  return (
    <AdminServicesShell
      activeTab="subscriptions"
      title="Subscriptions, Plans & Payment Verification"
      subtitle="Verify pending B2B & API checkout invoices before activating paid access, inspect active grants, and trigger 7-day / 1-day expiry alerts."
      actions={
        <>
          <button
            onClick={runReminders}
            disabled={runningSweep}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <BellRing className="h-3.5 w-3.5" />
            {runningSweep ? "Running Sweep..." : "Run 7d & 1d Expiry Reminders"}
          </button>
          <button
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold dark:border-zinc-800 dark:bg-[#111113]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </>
      }
    >
      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Pending Payment Verifications */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold">
            Pending Checkout Verifications ({pendingInvoices.length})
          </h2>
          <span className="text-[11px] text-neutral-500">
            Paid subscriptions only activate after verified payment
          </span>
        </div>

        {pendingInvoices.length === 0 ? (
          <p className="mt-3 text-xs text-neutral-500 dark:text-zinc-400">
            No pending B2B or API checkout invoices awaiting verification.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {pendingInvoices.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="text-xs">
                  <p className="font-bold">
                    {inv.invoice_number} · {inv.plan_name} ({inv.billing_cycle})
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-600 dark:text-zinc-400">
                    {inv.service_product} ·{" "}
                    <strong>TZS {inv.amount_tzs.toLocaleString()}</strong> · {inv.payment_method} ·
                    Ref: <span className="font-mono">{inv.payment_reference || "—"}</span> · Phone:{" "}
                    {inv.payer_phone || "—"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => verifyInvoice(inv, true)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verify &amp; Activate
                  </button>
                  <button
                    onClick={() => verifyInvoice(inv, false)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Configured Plans */}
      <section className="mt-6">
        <h2 className="mb-3 font-display text-base font-bold">
          Configured Service Plans ({plans.length})
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {plans.map((p) => (
            <div
              key={p.code}
              className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                  {p.service_product === "b2b_business" ? "B2B Business" : "API Integration"}
                </span>
                <span className="font-mono text-[10px] text-neutral-400">{p.code}</span>
              </div>
              <h3 className="mt-2 font-display text-sm font-bold">{p.name}</h3>
              <p className="mt-1 text-lg font-bold tabular-nums">
                {p.monthly_price_tzs === 0
                  ? "Free"
                  : `TZS ${p.monthly_price_tzs.toLocaleString()}/mo`}
              </p>
              <p className="text-[11px] text-neutral-500">
                Annual: TZS {p.annual_price_tzs.toLocaleString()} · Trial: {p.trial_days} days
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Active & Historical Subscriptions */}
      <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
        <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold">
          <CreditCard className="h-4 w-4 text-amber-600" />
          Organization Subscriptions ({subs.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 text-[11px] text-neutral-500 dark:border-zinc-800">
                <th className="py-2 pr-3">Product</th>
                <th className="py-2 pr-3">Plan</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Grant Type</th>
                <th className="py-2 pr-3">Expires</th>
                <th className="py-2 pr-3">Granted By / Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800/70">
              {subs.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-3 font-medium">{s.service_product}</td>
                  <td className="py-2.5 pr-3">{s.plan_name || "—"}</td>
                  <td className="py-2.5 pr-3 font-bold">{s.status}</td>
                  <td className="py-2.5 pr-3">{s.grant_type}</td>
                  <td className="py-2.5 pr-3">
                    {s.expires_at ? new Date(s.expires_at).toLocaleDateString() : "—"}
                  </td>
                  <td className="py-2.5 pr-3 text-[11px] text-neutral-500">
                    {s.granted_by_admin_name ? `${s.granted_by_admin_name}: ` : ""}
                    {s.grant_reason || "—"}
                  </td>
                </tr>
              ))}
              {subs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-neutral-500">
                    No organization subscriptions recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminServicesShell>
  );
}
