"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Code2,
  Gauge,
  Gift,
  RefreshCw,
  Search,
  ShieldCheck,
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
  expires_at: string | null;
  grace_period_days: number;
}

interface ApiCustomerRow {
  id: string;
  name: string;
  slug: string;
  owner_name: string;
  owner_email: string | null;
  verification_status: string;
  account_status: string;
  rate_limit_per_min: number;
  applications_count: number;
  active_keys_count: number;
  total_requests: number;
  last_activity_at: string | null;
  subscription: SubscriptionInfo | null;
  created_at: string | null;
}

interface ServicePlan {
  code: string;
  name: string;
  monthly_price_tzs: number;
}

function pillClass(status?: string | null) {
  const s = (status || "").toUpperCase();
  if (s === "ACTIVE" || s === "VERIFIED") return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  if (s === "TRIAL" || s === "PENDING" || s === "PAST_DUE") return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  if (s === "SUSPENDED" || s === "EXPIRED" || s === "CANCELLED") return "bg-rose-500/15 text-rose-700 dark:text-rose-300";
  return "bg-neutral-200/70 text-neutral-700 dark:bg-zinc-800 dark:text-zinc-300";
}

export default function AdminApiCustomersPage() {
  const { token, user } = useAuth();
  const [customers, setCustomers] = useState<ApiCustomerRow[]>([]);
  const [plans, setPlans] = useState<ServicePlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Rate limit modal
  const [rateTarget, setRateTarget] = useState<ApiCustomerRow | null>(null);
  const [rateValue, setRateValue] = useState(120);

  // Subscription modal
  const [subTarget, setSubTarget] = useState<ApiCustomerRow | null>(null);
  const [subAction, setSubAction] = useState<
    "grant_complimentary" | "grant_trial" | "extend" | "change_plan" | "suspend" | "revoke" | "restore"
  >("grant_complimentary");
  const [subPlanCode, setSubPlanCode] = useState("api_developer");
  const [subDays, setSubDays] = useState(30);
  const [subReason, setSubReason] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!token || !user?.is_admin) return;
    setLoading(true);
    setError(null);
    try {
      const [custRes, plansRes] = await Promise.all([
        apiFetch<{ customers: ApiCustomerRow[] }>("/api/admin/services/api", {}, token),
        apiFetch<{ plans: ServicePlan[] }>(
          "/api/service-subscriptions/plans?service_product=api_integration",
          {},
          token
        ),
      ]);
      setCustomers(custRes.customers || []);
      setPlans(plansRes.plans || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load API customers");
    } finally {
      setLoading(false);
    }
  }, [token, user?.is_admin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const updateOrg = async (
    org: ApiCustomerRow,
    payload: {
      verification_status?: string;
      account_status?: string;
      rate_limit_per_min?: number;
    },
    successMsg: string
  ) => {
    if (!token) return;
    setError(null);
    try {
      await apiFetch(
        `/api/admin/services/api/${org.id}`,
        { method: "PATCH", body: JSON.stringify(payload) },
        token
      );
      flash(successMsg);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update developer organization");
    }
  };

  const submitSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !subTarget) return;
    setSaving(true);
    setError(null);
    try {
      await apiFetch(
        `/api/admin/services/api/${subTarget.id}/subscription`,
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
            reason: subReason.trim(),
          }),
        },
        token
      );
      flash(`API subscription updated for ${subTarget.name}.`);
      setSubTarget(null);
      setSubReason("");
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update API subscription");
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return customers;
    const q = search.toLowerCase();
    return customers.filter((c) =>
      `${c.name} ${c.slug} ${c.owner_name} ${c.owner_email || ""}`.toLowerCase().includes(q)
    );
  }, [customers, search]);

  return (
    <AdminServicesShell
      activeTab="api"
      title="Developer & API Customers"
      subtitle="Manage independent Developer Organizations, API rate limits, production subscriptions, and access suspension."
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

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search developer organization or owner..."
          className="w-full rounded-xl border border-neutral-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-amber-500 dark:border-zinc-800 dark:bg-[#111113]"
        />
      </div>

      <div className="mt-5 space-y-3">
        {loading ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500 dark:border-zinc-800 dark:bg-[#111113]">
            Loading API organizations...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500 dark:border-zinc-800 dark:bg-[#111113]">
            No developer organizations registered yet.
          </div>
        ) : (
          filtered.map((org) => (
            <div
              key={org.id}
              className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]"
            >
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Code2 className="h-4 w-4 text-amber-600" />
                    <h2 className="font-display text-base font-bold">{org.name}</h2>
                    <span className="font-mono text-[10px] text-neutral-400">
                      {org.slug} · {org.id.slice(0, 8)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${pillClass(
                        org.verification_status
                      )}`}
                    >
                      Verify: {org.verification_status}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${pillClass(
                        org.account_status
                      )}`}
                    >
                      API Access: {org.account_status}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-zinc-400">
                    Owner: <strong className="text-[#0A0A0A] dark:text-white">{org.owner_name}</strong>{" "}
                    ({org.owner_email || "—"})
                  </p>
                  <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-neutral-500 dark:text-zinc-400">
                    <span>
                      Apps: <strong className="text-[#0A0A0A] dark:text-white">{org.applications_count}</strong>
                    </span>
                    <span>
                      Active Keys: <strong className="text-[#0A0A0A] dark:text-white">{org.active_keys_count}</strong>
                    </span>
                    <span>
                      Requests: <strong className="text-[#0A0A0A] dark:text-white">{org.total_requests}</strong>
                    </span>
                    <span>
                      Rate Limit:{" "}
                      <strong className="text-[#0A0A0A] dark:text-white">
                        {org.rate_limit_per_min}/min
                      </strong>
                    </span>
                    <span>
                      Last Activity:{" "}
                      {org.last_activity_at
                        ? new Date(org.last_activity_at).toLocaleString()
                        : "Never"}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/50 lg:min-w-[250px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {org.subscription?.plan_name || "Sandbox Only"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${pillClass(
                        org.subscription?.status || "SANDBOX"
                      )}`}
                    >
                      {org.subscription?.status || "SANDBOX"}
                    </span>
                  </div>
                  {org.subscription?.expires_at && (
                    <p className="mt-1 text-[11px] text-neutral-500">
                      Expires: {new Date(org.subscription.expires_at).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3 dark:border-zinc-800/80">
                <button
                  onClick={() => {
                    setSubTarget(org);
                    setSubAction("grant_complimentary");
                    setSubPlanCode(org.subscription?.plan_code || "api_developer");
                    setSubDays(30);
                    setSubReason("");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-3.5 py-1.5 text-[11px] font-bold text-white"
                >
                  <Gift className="h-3.5 w-3.5" />
                  Manage API Plan
                </button>
                <button
                  onClick={() => {
                    setRateTarget(org);
                    setRateValue(org.rate_limit_per_min);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 px-3 py-1.5 text-[11px] font-semibold dark:border-zinc-800"
                >
                  <Gauge className="h-3.5 w-3.5" />
                  Rate Limit
                </button>
                {org.verification_status !== "VERIFIED" && (
                  <button
                    onClick={() =>
                      updateOrg(org, { verification_status: "VERIFIED" }, `${org.name} verified.`)
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verify Org
                  </button>
                )}
                {org.account_status !== "SUSPENDED" ? (
                  <button
                    onClick={() =>
                      updateOrg(org, { account_status: "SUSPENDED" }, `${org.name} API access suspended.`)
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                  >
                    Suspend API Access
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      updateOrg(org, { account_status: "ACTIVE" }, `${org.name} API access restored.`)
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Restore API Access
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Rate Limit Modal */}
      {rateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
            <h3 className="font-display text-base font-bold">
              Configure Rate Limit · {rateTarget.name}
            </h3>
            <label className="mt-3 block text-[11px] font-semibold">Requests per minute</label>
            <input
              type="number"
              min={10}
              max={10000}
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setRateTarget(null)}
                className="rounded-xl border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await updateOrg(
                    rateTarget,
                    { rate_limit_per_min: rateValue },
                    `Rate limit updated to ${rateValue}/min.`
                  );
                  setRateTarget(null);
                }}
                className="rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-2 text-xs font-bold text-white"
              >
                Save Limit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* API Subscription Modal */}
      {subTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={submitSub}
            className="w-full max-w-lg rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111113]"
          >
            <div className="flex items-start justify-between">
              <h3 className="font-display text-lg font-bold">
                Manage API Plan · {subTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setSubTarget(null)}
                className="rounded-lg p-1 text-neutral-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <select
                value={subAction}
                onChange={(e) => setSubAction(e.target.value as typeof subAction)}
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
              >
                <option value="grant_complimentary">Grant Complimentary API Access (No Invoice)</option>
                <option value="grant_trial">Grant API Trial</option>
                <option value="extend">Extend Subscription</option>
                <option value="change_plan">Change API Plan</option>
                <option value="suspend">Suspend Subscription</option>
                <option value="revoke">Revoke Subscription</option>
                <option value="restore">Restore Subscription</option>
              </select>

              {(subAction === "grant_complimentary" ||
                subAction === "grant_trial" ||
                subAction === "change_plan") && (
                <select
                  value={subPlanCode}
                  onChange={(e) => setSubPlanCode(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {plans.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name} ({p.monthly_price_tzs.toLocaleString()} TZS/mo)
                    </option>
                  ))}
                </select>
              )}

              {(subAction === "grant_complimentary" ||
                subAction === "grant_trial" ||
                subAction === "extend") && (
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={subDays}
                  onChange={(e) => setSubDays(Number(e.target.value))}
                  placeholder="Duration in days"
                  className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              )}

              <textarea
                required
                rows={2}
                value={subReason}
                onChange={(e) => setSubReason(e.target.value)}
                placeholder="Required audit reason..."
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
              />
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
                disabled={saving}
                className="rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-2 text-xs font-bold text-white"
              >
                {saving ? "Saving..." : "Apply & Log Audit"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminServicesShell>
  );
}
