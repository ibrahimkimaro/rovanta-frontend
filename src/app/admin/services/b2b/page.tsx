"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Gift,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldX,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { AdminServicesShell } from "@/components/admin/AdminServicesShell";

interface SubscriptionInfo {
  id: string;
  plan_code: string | null;
  plan_name: string | null;
  status: string;
  grant_type: string;
  starts_at: string | null;
  expires_at: string | null;
  grace_period_days: number;
  grant_reason: string | null;
  granted_by_admin_name: string | null;
}

interface B2BCustomerRow {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  category: string | null;
  owner_name: string;
  owner_email: string | null;
  contact_phone: string | null;
  verification_status: string;
  verification_notes: string | null;
  account_status: string;
  trial_used: boolean;
  vehicles_count: number;
  employees_count: number;
  branches_count: number;
  subscription: SubscriptionInfo | null;
  latest_invoice: {
    invoice_number: string;
    status: string;
    amount_tzs: number;
  } | null;
  created_at: string | null;
}

interface ServicePlan {
  code: string;
  name: string;
  monthly_price_tzs: number;
  trial_days: number;
}

function statusTone(status?: string | null) {
  const s = (status || "").toUpperCase();
  if (s === "ACTIVE" || s === "VERIFIED") {
    return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  }
  if (s === "TRIAL" || s === "PENDING" || s === "PAST_DUE") {
    return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
  if (s === "SUSPENDED" || s === "REJECTED" || s === "EXPIRED" || s === "CANCELLED") {
    return "bg-rose-500/15 text-rose-700 dark:text-rose-300";
  }
  return "bg-neutral-200/70 text-neutral-700 dark:bg-zinc-800 dark:text-zinc-300";
}

export default function AdminB2BCustomersPage() {
  const { token, user } = useAuth();
  const [customers, setCustomers] = useState<B2BCustomerRow[]>([]);
  const [plans, setPlans] = useState<ServicePlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Grant / Manage Subscription Modal state
  const [subTarget, setSubTarget] = useState<B2BCustomerRow | null>(null);
  const [subAction, setSubAction] = useState<
    "grant_complimentary" | "grant_trial" | "extend" | "change_plan" | "suspend" | "revoke" | "restore"
  >("grant_complimentary");
  const [subPlanCode, setSubPlanCode] = useState("b2b_growth");
  const [subDays, setSubDays] = useState(30);
  const [subGraceDays, setSubGraceDays] = useState(7);
  const [subReason, setSubReason] = useState("");
  const [savingSub, setSavingSub] = useState(false);

  // Reject verification modal state
  const [rejectTarget, setRejectTarget] = useState<B2BCustomerRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const loadData = useCallback(async () => {
    if (!token || !user?.is_admin) return;
    setLoading(true);
    setError(null);
    try {
      const [custRes, plansRes] = await Promise.all([
        apiFetch<{ customers: B2BCustomerRow[] }>("/api/admin/services/b2b", {}, token),
        apiFetch<{ plans: ServicePlan[] }>(
          "/api/service-subscriptions/plans?service_product=b2b_business",
          {},
          token
        ),
      ]);
      setCustomers(custRes.customers || []);
      setPlans(plansRes.plans || []);
      if (plansRes.plans?.length && !plansRes.plans.some((p) => p.code === subPlanCode)) {
        setSubPlanCode(plansRes.plans[0].code);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load B2B customers");
    } finally {
      setLoading(false);
    }
  }, [token, user?.is_admin, subPlanCode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const updateBusiness = async (
    biz: B2BCustomerRow,
    payload: {
      verification_status?: string;
      verification_notes?: string;
      account_status?: string;
    },
    successMsg: string
  ) => {
    if (!token) return;
    setError(null);
    try {
      await apiFetch(
        `/api/admin/services/b2b/${biz.id}`,
        { method: "PATCH", body: JSON.stringify(payload) },
        token
      );
      flash(successMsg);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update business");
    }
  };

  const handleSubmitSubscriptionAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !subTarget) return;
    if (subReason.trim().length < 3) {
      setError("Please enter an audit reason (at least 3 characters).");
      return;
    }
    setSavingSub(true);
    setError(null);
    try {
      await apiFetch(
        `/api/admin/services/b2b/${subTarget.id}/subscription`,
        {
          method: "POST",
          body: JSON.stringify({
            action: subAction,
            plan_code:
              subAction === "grant_complimentary" ||
              subAction === "grant_trial" ||
              subAction === "change_plan"
                ? subPlanCode
                : undefined,
            duration_days:
              subAction === "grant_complimentary" ||
              subAction === "grant_trial" ||
              subAction === "extend"
                ? subDays
                : undefined,
            grace_period_days: subGraceDays,
            reason: subReason.trim(),
          }),
        },
        token
      );
      flash(`Updated subscription for ${subTarget.name} (${subAction}) — logged in audit trail.`);
      setSubTarget(null);
      setSubReason("");
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update subscription");
    } finally {
      setSavingSub(false);
    }
  };

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      if (statusFilter !== "ALL") {
        const subStatus = (c.subscription?.status || "NONE").toUpperCase();
        if (statusFilter === "SUSPENDED" && c.account_status !== "SUSPENDED") return false;
        if (statusFilter === "ACTIVE" && subStatus !== "ACTIVE" && subStatus !== "TRIAL") return false;
        if (statusFilter === "EXPIRED" && subStatus !== "EXPIRED" && subStatus !== "PAST_DUE") return false;
        if (statusFilter === "PENDING_VERIFY" && c.verification_status !== "PENDING") return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return `${c.name} ${c.slug} ${c.owner_name} ${c.owner_email || ""} ${c.city || ""}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [customers, search, statusFilter]);

  const kpis = useMemo(() => {
    const active = customers.filter(
      (c) => c.subscription?.status === "ACTIVE" || c.subscription?.status === "TRIAL"
    ).length;
    const pendingVerify = customers.filter((c) => c.verification_status === "PENDING").length;
    const suspended = customers.filter((c) => c.account_status === "SUSPENDED").length;
    return { total: customers.length, active, pendingVerify, suspended };
  }, [customers]);

  return (
    <AdminServicesShell
      activeTab="b2b"
      title="B2B Business Customers"
      subtitle="Verify commercial fleet operators, inspect branches & vehicles, and grant, extend, change or revoke trials & complimentary subscriptions."
      actions={
        <button
          onClick={loadData}
          className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold hover:border-amber-500 dark:border-zinc-800 dark:bg-[#111113]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total B2B Businesses", value: kpis.total },
          { label: "Active / Trial Plans", value: kpis.active },
          { label: "Pending Verification", value: kpis.pendingVerify },
          { label: "Suspended Accounts", value: kpis.suspended },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]"
          >
            <p className="text-[11px] font-medium text-neutral-500 dark:text-zinc-400">{k.label}</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search business, owner, email, city..."
            className="w-full rounded-xl border border-neutral-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-amber-500 dark:border-zinc-800 dark:bg-[#111113]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "ALL", label: "All" },
            { id: "ACTIVE", label: "Active / Trial" },
            { id: "EXPIRED", label: "Expired / Grace" },
            { id: "PENDING_VERIFY", label: "Pending Verify" },
            { id: "SUSPENDED", label: "Suspended" },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                statusFilter === f.id
                  ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                  : "border border-neutral-200 bg-white text-neutral-600 dark:border-zinc-800 dark:bg-[#111113] dark:text-zinc-400"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Business List */}
      <div className="mt-5 space-y-3">
        {loading ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500 dark:border-zinc-800 dark:bg-[#111113]">
            Loading B2B organizations...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500 dark:border-zinc-800 dark:bg-[#111113]">
            No B2B businesses match the current filter.
          </div>
        ) : (
          filtered.map((biz) => (
            <div
              key={biz.id}
              className="rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-amber-500/40 dark:border-zinc-800 dark:bg-[#111113]"
            >
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Building2 className="h-4 w-4 text-amber-600" />
                    <h2 className="font-display text-base font-bold">{biz.name}</h2>
                    <span className="font-mono text-[10px] text-neutral-400">
                      /{biz.slug} · {biz.id.slice(0, 8)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${statusTone(
                        biz.verification_status
                      )}`}
                    >
                      Verify: {biz.verification_status}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${statusTone(
                        biz.account_status
                      )}`}
                    >
                      Account: {biz.account_status}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-zinc-400">
                    Owner: <strong className="text-[#0A0A0A] dark:text-white">{biz.owner_name}</strong>{" "}
                    ({biz.owner_email || "—"}) · {biz.contact_phone || "No phone"} ·{" "}
                    {biz.city || "Tanzania"}
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-neutral-500 dark:text-zinc-400">
                    <span>
                      Vehicles: <strong className="text-[#0A0A0A] dark:text-white">{biz.vehicles_count}</strong>
                    </span>
                    <span>
                      Staff: <strong className="text-[#0A0A0A] dark:text-white">{biz.employees_count}</strong>
                    </span>
                    <span>
                      Branches: <strong className="text-[#0A0A0A] dark:text-white">{biz.branches_count}</strong>
                    </span>
                    <span>
                      Auto-Trial Used:{" "}
                      <strong className="text-[#0A0A0A] dark:text-white">
                        {biz.trial_used ? "Yes" : "No"}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Subscription Summary Pill */}
                <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/50 lg:min-w-[270px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {biz.subscription?.plan_name || "No Subscription"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${statusTone(
                        biz.subscription?.status || "NONE"
                      )}`}
                    >
                      {biz.subscription?.status || "NONE"}
                    </span>
                  </div>
                  {biz.subscription && (
                    <div className="mt-1.5 space-y-0.5 text-[11px] text-neutral-500 dark:text-zinc-400">
                      <p>
                        Type: <span className="font-semibold">{biz.subscription.grant_type}</span> ·
                        Grace: {biz.subscription.grace_period_days}d
                      </p>
                      <p>
                        Expires:{" "}
                        {biz.subscription.expires_at
                          ? new Date(biz.subscription.expires_at).toLocaleDateString()
                          : "—"}
                      </p>
                      {biz.subscription.grant_reason && (
                        <p className="truncate text-[10px] text-amber-700 dark:text-amber-300">
                          Note: {biz.subscription.grant_reason}
                        </p>
                      )}
                    </div>
                  )}
                  {biz.latest_invoice && (
                    <p className="mt-1 text-[10px] text-neutral-500">
                      Last Invoice: {biz.latest_invoice.invoice_number} ({biz.latest_invoice.status})
                    </p>
                  )}
                </div>
              </div>

              {/* Action Bar */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3 dark:border-zinc-800/80">
                <button
                  onClick={() => {
                    setSubTarget(biz);
                    setSubAction("grant_complimentary");
                    setSubPlanCode(biz.subscription?.plan_code || plans[0]?.code || "b2b_growth");
                    setSubDays(30);
                    setSubGraceDays(biz.subscription?.grace_period_days ?? 7);
                    setSubReason("");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-3.5 py-1.5 text-[11px] font-bold text-white shadow-sm"
                >
                  <Gift className="h-3.5 w-3.5" />
                  Grant / Manage Subscription
                </button>

                {biz.verification_status !== "VERIFIED" && (
                  <button
                    onClick={() =>
                      updateBusiness(
                        biz,
                        { verification_status: "VERIFIED", verification_notes: "Verified by Super Admin" },
                        `${biz.name} verified.`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verify Business
                  </button>
                )}

                {biz.verification_status !== "REJECTED" && (
                  <button
                    onClick={() => {
                      setRejectTarget(biz);
                      setRejectReason("");
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 px-3 py-1.5 text-[11px] font-semibold text-neutral-700 hover:border-rose-500/40 hover:text-rose-600 dark:border-zinc-800 dark:text-zinc-300"
                  >
                    <ShieldX className="h-3.5 w-3.5" />
                    Reject Verification
                  </button>
                )}

                {biz.account_status !== "SUSPENDED" ? (
                  <button
                    onClick={() =>
                      updateBusiness(
                        biz,
                        { account_status: "SUSPENDED" },
                        `${biz.name} suspended.`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                  >
                    Suspend Account
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      updateBusiness(
                        biz,
                        { account_status: "ACTIVE" },
                        `${biz.name} restored.`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Restore Account
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Subscription Management Modal (Grant Trial / Complimentary / Extend / Change / Suspend / Revoke) */}
      {subTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitSubscriptionAction}
            className="w-full max-w-lg rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111113]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold">
                  Manage Subscription · {subTarget.name}
                </h3>
                <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-zinc-400">
                  Complimentary &amp; trial grants create zero invoice or payment records and are permanently logged in the Audit Trail.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTarget(null)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold">Action</label>
                <select
                  value={subAction}
                  onChange={(e) => setSubAction(e.target.value as typeof subAction)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <option value="grant_complimentary">Grant Complimentary Access (No Invoice)</option>
                  <option value="grant_trial">Grant Admin Trial (Configurable Length)</option>
                  <option value="extend">Extend Current Subscription</option>
                  <option value="change_plan">Change Subscription Plan</option>
                  <option value="suspend">Suspend Subscription</option>
                  <option value="revoke">Revoke / Cancel Subscription</option>
                  <option value="restore">Restore Suspended Subscription</option>
                </select>
              </div>

              {(subAction === "grant_complimentary" ||
                subAction === "grant_trial" ||
                subAction === "change_plan") && (
                <div>
                  <label className="block text-[11px] font-semibold">B2B Plan</label>
                  <select
                    value={subPlanCode}
                    onChange={(e) => setSubPlanCode(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    {plans.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name} ({p.monthly_price_tzs.toLocaleString()} TZS/mo)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(subAction === "grant_complimentary" ||
                subAction === "grant_trial" ||
                subAction === "extend") && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold">Duration (Days)</label>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      value={subDays}
                      onChange={(e) => setSubDays(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold">Grace Period (Days)</label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={subGraceDays}
                      onChange={(e) => setSubGraceDays(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold">
                  Audit Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={subReason}
                  onChange={(e) => setSubReason(e.target.value)}
                  placeholder="e.g., Founding launch partner complimentary 60-day Growth tier"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSubTarget(null)}
                className="rounded-xl border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSub}
                className="rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {savingSub ? "Saving..." : "Apply & Log Audit"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Verification Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
            <h3 className="font-display text-base font-bold">
              Reject Verification · {rejectTarget.name}
            </h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejecting business verification..."
              className="mt-3 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await updateBusiness(
                    rejectTarget,
                    {
                      verification_status: "REJECTED",
                      verification_notes: rejectReason.trim() || "Rejected by admin",
                    },
                    `${rejectTarget.name} verification rejected.`
                  );
                  setRejectTarget(null);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminServicesShell>
  );
}
