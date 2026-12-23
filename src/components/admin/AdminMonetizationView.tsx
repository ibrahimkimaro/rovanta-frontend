"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  Coins,
  CreditCard,
  Download,
  Loader2,
  Percent,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { apiFetch, getApiUrl } from "@/lib/api";
import { useCurrency } from "@/lib/currency";

interface CommissionRuleItem {
  id: string;
  service_type: "vehicle_rental" | "driver_service";
  label: string;
  customer_service_fee_pct: number;
  customer_service_fee_fixed_tzs: number;
  customer_service_fee_min_tzs: number;
  customer_service_fee_max_tzs: number;
  provider_commission_pct: number;
  provider_commission_fixed_tzs: number;
  provider_commission_min_tzs: number;
  provider_commission_max_tzs: number;
  cancellation_fee_tzs: number;
  is_active: boolean;
}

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
  is_active: boolean;
  features: Record<string, unknown>;
}

interface PayableRow {
  user_id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role: string;
  gross_volume_tzs: number;
  commission_charged_tzs: number;
  commission_paid_tzs: number;
  outstanding_debt_tzs: number;
}

interface InvoiceRow {
  id: string;
  invoice_number: string;
  user_name?: string | null;
  user_email?: string | null;
  plan_name: string;
  billing_cycle: string;
  amount_tzs: number;
  payment_method: string;
  payer_phone?: string | null;
  payment_reference?: string | null;
  status: string;
  created_at?: string | null;
}

interface SettlementRow {
  id: string;
  settlement_ref: string;
  user_name?: string | null;
  user_email?: string | null;
  role_scope: string;
  amount_tzs: number;
  payment_method: string;
  payer_phone?: string | null;
  payment_reference?: string | null;
  status: string;
  created_at?: string | null;
}

interface LedgerRow {
  id: string;
  entry_type: string;
  service_type: string;
  direction: string;
  user_name?: string | null;
  booking_ref?: string | null;
  gross_amount_tzs: number;
  fee_amount_tzs: number;
  net_amount_tzs: number;
  commission_rate_pct: number;
  status: string;
  notes?: string | null;
  created_at?: string | null;
}

interface AdminFinanceOverview {
  kpis: {
    total_platform_revenue_tzs: number;
    vehicle_commission_revenue_tzs: number;
    driver_commission_revenue_tzs: number;
    customer_service_fee_revenue_tzs: number;
    subscription_revenue_tzs: number;
    total_settled_collected_tzs: number;
    total_outstanding_receivables_tzs: number;
    total_reversals_tzs: number;
    pending_invoices_count: number;
    pending_settlements_count: number;
  };
  rules: CommissionRuleItem[];
  plans: PlanItem[];
  owner_payables: PayableRow[];
  driver_payables: PayableRow[];
  invoices: InvoiceRow[];
  settlements: SettlementRow[];
  ledger: LedgerRow[];
}

type SubView = "overview" | "rules" | "plans" | "verifications" | "payables" | "ledger";

export function AdminMonetizationView({
  token,
  onNotify,
  initialSubTab = "overview",
}: {
  token: string;
  onNotify: (msg: string) => void;
  initialSubTab?: SubView;
}) {
  const { formatPrice } = useCurrency();
  const [data, setData] = useState<AdminFinanceOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<SubView>(initialSubTab);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, CommissionRuleItem>>({});
  const [planDrafts, setPlanDrafts] = useState<Record<string, PlanItem>>({});
  const [newBulletByPlan, setNewBulletByPlan] = useState<Record<string, string>>({});

  // Live Interest / Profit Calculator inputs
  const [simGross, setSimGross] = useState(200000);
  const [simVolume, setSimVolume] = useState(40);
  const [simService, setSimService] = useState<"vehicle_rental" | "driver_service">("vehicle_rental");

  // Create New Plan modal state
  const [showCreatePlan, setShowCreatePlan] = useState(false);
  const [cpName, setCpName] = useState("");
  const [cpRole, setCpRole] = useState<"driver" | "individual_owner" | "fleet_owner">("individual_owner");
  const [cpDesc, setCpDesc] = useState("");
  const [cpMonthly, setCpMonthly] = useState(50000);
  const [cpAnnual, setCpAnnual] = useState(500000);
  const [cpMaxVehicles, setCpMaxVehicles] = useState(10);
  const [cpHighlightsText, setCpHighlightsText] = useState("List up to 10 vehicles\nPriority Explore placement\nVerified Pro badge");

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<AdminFinanceOverview>("/api/monetization/admin/overview", {}, token);
      setData(res);
      const rMap: Record<string, CommissionRuleItem> = {};
      for (const r of res.rules) rMap[r.service_type] = { ...r };
      setRuleDrafts(rMap);
      const pMap: Record<string, PlanItem> = {};
      for (const p of res.plans) pMap[p.id] = { ...p };
      setPlanDrafts(pMap);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const saveRule = async (serviceType: string) => {
    const draft = ruleDrafts[serviceType];
    if (!draft) return;
    setSavingKey(`rule-${serviceType}`);
    try {
      await apiFetch(
        `/api/monetization/admin/rules/${serviceType}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            customer_service_fee_pct: Number(draft.customer_service_fee_pct) || 0,
            customer_service_fee_fixed_tzs: Number(draft.customer_service_fee_fixed_tzs) || 0,
            customer_service_fee_min_tzs: Number(draft.customer_service_fee_min_tzs) || 0,
            customer_service_fee_max_tzs: Number(draft.customer_service_fee_max_tzs) || 0,
            provider_commission_pct: Number(draft.provider_commission_pct) || 0,
            provider_commission_fixed_tzs: Number(draft.provider_commission_fixed_tzs) || 0,
            provider_commission_min_tzs: Number(draft.provider_commission_min_tzs) || 0,
            provider_commission_max_tzs: Number(draft.provider_commission_max_tzs) || 0,
            cancellation_fee_tzs: Number(draft.cancellation_fee_tzs) || 0,
            is_active: draft.is_active,
          }),
        },
        token
      );
      onNotify(`Commission & fee rules saved for ${draft.label}.`);
      await load();
    } finally {
      setSavingKey(null);
    }
  };

  const savePlan = async (planId: string) => {
    const draft = planDrafts[planId];
    if (!draft) return;
    setSavingKey(`plan-${planId}`);
    try {
      await apiFetch(
        `/api/monetization/admin/plans/${planId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            name: draft.name,
            target_role: draft.target_role,
            description: draft.description,
            monthly_price_tzs: Number(draft.monthly_price_tzs) || 0,
            annual_price_tzs: Number(draft.annual_price_tzs) || 0,
            grace_period_days: Number(draft.grace_period_days) || 5,
            features: draft.features,
            is_default_free: draft.is_default_free,
            is_active: draft.is_active,
          }),
        },
        token
      );
      onNotify(`Updated plan "${draft.name}" and synced live entitlements.`);
      await load();
    } finally {
      setSavingKey(null);
    }
  };

  const createPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cpName.trim()) return;
    setSavingKey("create-plan");
    try {
      const highlights = cpHighlightsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      await apiFetch(
        "/api/monetization/admin/plans",
        {
          method: "POST",
          body: JSON.stringify({
            name: cpName.trim(),
            target_role: cpRole,
            description: cpDesc.trim(),
            monthly_price_tzs: Number(cpMonthly) || 0,
            annual_price_tzs: Number(cpAnnual) || 0,
            grace_period_days: 7,
            is_default_free: false,
            is_active: true,
            features: {
              max_vehicles: cpRole === "driver" ? 0 : Number(cpMaxVehicles) || 5,
              featured_listings: cpRole === "driver" ? 0 : 2,
              priority_dispatch: cpRole === "driver",
              featured_profile: cpRole === "driver",
              analytics_pro: true,
              priority_support: true,
              highlights,
            },
          }),
        },
        token
      );
      onNotify(`Created new plan "${cpName.trim()}".`);
      setShowCreatePlan(false);
      setCpName("");
      setCpDesc("");
      await load();
    } finally {
      setSavingKey(null);
    }
  };

  const deletePlan = async (plan: PlanItem) => {
    if (!window.confirm(`Delete or deactivate "${plan.name}"?`)) return;
    setSavingKey(`del-${plan.id}`);
    try {
      const res = await apiFetch<{ message: string }>(`/api/monetization/admin/plans/${plan.id}`, { method: "DELETE" }, token);
      onNotify(res.message);
      await load();
    } finally {
      setSavingKey(null);
    }
  };

  const verifyInvoice = async (id: string, decision: "APPROVE" | "REJECT") => {
    setSavingKey(`inv-${id}`);
    try {
      await apiFetch(
        `/api/monetization/admin/invoices/${id}/verify`,
        { method: "POST", body: JSON.stringify({ decision }) },
        token
      );
      onNotify(`Subscription invoice ${decision === "APPROVE" ? "approved & activated" : "rejected"}.`);
      await load();
    } finally {
      setSavingKey(null);
    }
  };

  const verifySettlement = async (id: string, decision: "APPROVE" | "REJECT") => {
    setSavingKey(`set-${id}`);
    try {
      await apiFetch(
        `/api/monetization/admin/settlements/${id}/verify`,
        { method: "POST", body: JSON.stringify({ decision }) },
        token
      );
      onNotify(`Commission debt settlement ${decision === "APPROVE" ? "confirmed & credited" : "rejected"}.`);
      await load();
    } finally {
      setSavingKey(null);
    }
  };

  const downloadCsvReport = async (period: "monthly" | "annual") => {
    const res = await fetch(`${getApiUrl()}/api/monetization/admin/reports/financial?period=${period}&export_format=csv`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rovanta-financial-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-20 text-xs text-neutral-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading Financial Engine…
      </div>
    );
  }
  if (!data) return null;

  const { kpis } = data;
  const pendingCount = kpis.pending_invoices_count + kpis.pending_settlements_count;

  return (
    <div className="space-y-6">
      {/* Header + Report Downloads */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
            Monetization Engine · Auditable Financial Ledger
          </p>
          <h2 className="font-display text-xl font-bold">Platform Revenue, Commissions &amp; Subscriptions</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadCsvReport("monthly")}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Monthly CSV
          </button>
          <button
            type="button"
            onClick={() => downloadCsvReport("annual")}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Annual CSV
          </button>
          <button
            type="button"
            onClick={() => load()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-3.5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {[
          { label: "Total Platform Revenue", val: formatPrice(kpis.total_platform_revenue_tzs), icon: TrendingUp, accent: "text-emerald-600" },
          { label: "Vehicle Commissions", val: formatPrice(kpis.vehicle_commission_revenue_tzs), icon: Coins, accent: "" },
          { label: "Driver Commissions", val: formatPrice(kpis.driver_commission_revenue_tzs), icon: Percent, accent: "" },
          { label: "Subscription Revenue", val: formatPrice(kpis.subscription_revenue_tzs), icon: CreditCard, accent: "" },
          { label: "Provider Debt Owed", val: formatPrice(kpis.total_outstanding_receivables_tzs), icon: ShieldAlert, accent: "text-amber-600" },
          { label: "Settlements Collected", val: formatPrice(kpis.total_settled_collected_tzs), icon: Wallet, accent: "text-emerald-600" },
        ].map(({ label, val, icon: Icon, accent }) => (
          <div key={label} className="rv-surface rounded-2xl border p-4 shadow-xs">
            <div className="flex items-center justify-between text-neutral-400">
              <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
              <Icon className="h-3.5 w-3.5" />
            </div>
            <p className={`mt-2 font-display text-lg font-bold tabular-nums ${accent}`}>{val}</p>
          </div>
        ))}
      </div>

      {/* Sub-navigation pills */}
      <div className="flex flex-wrap gap-2 border-b border-neutral-200 pb-3 dark:border-zinc-800">
        {(
          [
            { id: "overview", label: "Summary & Queue" },
            { id: "rules", label: "Commission & Fee Rules" },
            { id: "plans", label: "Subscription Plans" },
            { id: "verifications", label: `Verify Payments (${pendingCount})` },
            { id: "payables", label: "Owner & Driver Debt Balances" },
            { id: "ledger", label: `Financial Ledger (${data.ledger.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSubTab(item.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              subTab === item.id
                ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                : "border border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW / QUEUE */}
      {(subTab === "overview" || subTab === "verifications") && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Pending Commission Debt Settlements */}
          <div className="rv-surface rounded-2xl border p-5 space-y-3">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Wallet className="h-4 w-4 text-emerald-600" />
              Owner &amp; Driver Commission Settlements ({data.settlements.length})
            </h3>
            {data.settlements.length === 0 ? (
              <p className="text-xs text-neutral-500">No commission settlements submitted yet.</p>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto">
                {data.settlements.map((s) => (
                  <div key={s.id} className="rounded-xl border border-neutral-200 p-3 text-xs dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">
                        {s.user_name} <span className="font-mono text-[10px] text-neutral-400">({s.settlement_ref})</span>
                      </p>
                      <p className="text-neutral-500">
                        {s.role_scope.toUpperCase()} · {s.payment_method} ({s.payer_phone || "N/A"}) ·{" "}
                        <strong className="text-[#0A0A0A] dark:text-white">{formatPrice(s.amount_tzs)}</strong>
                      </p>
                    </div>
                    {s.status === "PENDING_VERIFICATION" ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={savingKey === `set-${s.id}`}
                          onClick={() => verifySettlement(s.id, "APPROVE")}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Confirm
                        </button>
                        <button
                          type="button"
                          disabled={savingKey === `set-${s.id}`}
                          onClick={() => verifySettlement(s.id, "REJECT")}
                          className="inline-flex items-center gap-1 rounded-full border border-red-300 px-3 py-1 text-[11px] font-semibold text-red-600 cursor-pointer"
                        >
                          <XCircle className="h-3 w-3" /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${s.status === "CONFIRMED" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-red-500/15 text-red-600"}`}>
                        {s.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Subscription Checkout Invoices */}
          <div className="rv-surface rounded-2xl border p-5 space-y-3">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-emerald-600" />
              Subscription Invoices ({data.invoices.length})
            </h3>
            {data.invoices.length === 0 ? (
              <p className="text-xs text-neutral-500">No subscription upgrade invoices yet.</p>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto">
                {data.invoices.map((inv) => (
                  <div key={inv.id} className="rounded-xl border border-neutral-200 p-3 text-xs dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">
                        {inv.user_name} · {inv.plan_name} ({inv.billing_cycle})
                      </p>
                      <p className="text-neutral-500">
                        {inv.invoice_number} · {inv.payment_method} ({inv.payer_phone || "N/A"}) ·{" "}
                        <strong className="text-[#0A0A0A] dark:text-white">{formatPrice(inv.amount_tzs)}</strong>
                      </p>
                    </div>
                    {inv.status === "PENDING_VERIFICATION" ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={savingKey === `inv-${inv.id}`}
                          onClick={() => verifyInvoice(inv.id, "APPROVE")}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Activate
                        </button>
                        <button
                          type="button"
                          disabled={savingKey === `inv-${inv.id}`}
                          onClick={() => verifyInvoice(inv.id, "REJECT")}
                          className="inline-flex items-center gap-1 rounded-full border border-red-300 px-3 py-1 text-[11px] font-semibold text-red-600 cursor-pointer"
                        >
                          <XCircle className="h-3 w-3" /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${inv.status === "PAID" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-red-500/15 text-red-600"}`}>
                        {inv.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* COMMISSION & SERVICE FEE RULES + LIVE INTEREST CALCULATOR */}
      {subTab === "rules" && (
        <div className="space-y-5">
          {/* Interactive MyRydeLink Interest & Profit Simulator */}
          {(() => {
            const r = ruleDrafts[simService] || data.rules.find((x) => x.service_type === simService) || data.rules[0];
            if (!r) return null;
            const clamp = (v: number, mn: number, mx: number) => {
              let x = Math.max(0, v);
              if (mn > 0) x = Math.max(mn, x);
              if (mx > 0) x = Math.min(mx, x);
              return x;
            };
            const custFee = clamp(Math.round(simGross * (r.customer_service_fee_pct / 100)) + (r.customer_service_fee_fixed_tzs || 0), r.customer_service_fee_min_tzs || 0, r.customer_service_fee_max_tzs || 0);
            const provComm = Math.min(simGross, clamp(Math.round(simGross * (r.provider_commission_pct / 100)) + (r.provider_commission_fixed_tzs || 0), r.provider_commission_min_tzs || 0, r.provider_commission_max_tzs || 0));
            const interestPerBooking = custFee + provComm;
            const monthlyProfit = interestPerBooking * Math.max(1, simVolume);
            const annualProfit = monthlyProfit * 12;

            return (
              <div className="rv-surface rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <Calculator className="h-3.5 w-3.5" /> Live MyRydeLink Interest &amp; Profit Calculator
                    </p>
                    <h3 className="font-display text-base font-bold">
                      Preview How Much MyRydeLink Earns From Your Commission &amp; Fee Rules
                    </h3>
                  </div>
                  <div className="inline-flex rounded-full border border-neutral-200 bg-white p-1 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-950">
                    {(["vehicle_rental", "driver_service"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setSimService(st)}
                        className={`rounded-full px-3 py-1 cursor-pointer ${simService === st ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]" : "text-neutral-500"}`}
                      >
                        {st === "vehicle_rental" ? "Vehicle Rental" : "Pro Driver"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 text-xs">
                  <label className="font-semibold">
                    Sample Booking (TZS)
                    <input
                      type="number"
                      step="10000"
                      value={simGross}
                      onChange={(e) => setSimGross(Math.max(0, Number(e.target.value)))}
                      className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-white px-3 dark:border-zinc-800 dark:bg-zinc-950"
                    />
                  </label>
                  <label className="font-semibold">
                    Bookings / Month
                    <input
                      type="number"
                      min={1}
                      value={simVolume}
                      onChange={(e) => setSimVolume(Math.max(1, Number(e.target.value)))}
                      className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-white px-3 dark:border-zinc-800 dark:bg-zinc-950"
                    />
                  </label>
                  <div className="rounded-xl border border-neutral-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
                    <p className="text-[10px] font-bold uppercase text-neutral-400">Provider Keeps</p>
                    <p className="mt-1 font-display text-sm font-bold tabular-nums">{formatPrice(simGross - provComm)}</p>
                  </div>
                  <div className="rounded-xl border border-neutral-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
                    <p className="text-[10px] font-bold uppercase text-neutral-400">MyRydeLink / Booking</p>
                    <p className="mt-1 font-display text-sm font-bold tabular-nums text-emerald-600">{formatPrice(interestPerBooking)}</p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/30 bg-white p-3 dark:bg-zinc-950">
                    <p className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Monthly Interest</p>
                    <p className="mt-1 font-display text-sm font-bold tabular-nums text-emerald-600">{formatPrice(monthlyProfit)}</p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/30 bg-white p-3 dark:bg-zinc-950">
                    <p className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Annual Interest</p>
                    <p className="mt-1 font-display text-sm font-bold tabular-nums text-emerald-600">{formatPrice(annualProfit)}</p>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {data.rules.map((r) => {
            const d = ruleDrafts[r.service_type] || r;
            const update = (patch: Partial<CommissionRuleItem>) =>
              setRuleDrafts((prev) => ({ ...prev, [r.service_type]: { ...d, ...patch } }));
            return (
              <div key={r.service_type} className="rv-surface rounded-2xl border p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-base font-bold">{r.label}</h3>
                    <p className="text-[11px] text-neutral-500">
                      Applied only to confirmed &amp; payable bookings. Subscriptions never waive commissions.
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    {r.service_type}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="font-semibold">
                    Provider Commission (%)
                    <input
                      type="number"
                      step="0.5"
                      value={d.provider_commission_pct}
                      onChange={(e) => update({ provider_commission_pct: Number(e.target.value) })}
                      className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </label>
                  <label className="font-semibold">
                    Provider Fixed Fee (TZS)
                    <input
                      type="number"
                      value={d.provider_commission_fixed_tzs}
                      onChange={(e) => update({ provider_commission_fixed_tzs: Number(e.target.value) })}
                      className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </label>
                  <label className="font-semibold">
                    Provider Min Fee (TZS)
                    <input
                      type="number"
                      value={d.provider_commission_min_tzs}
                      onChange={(e) => update({ provider_commission_min_tzs: Number(e.target.value) })}
                      className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </label>
                  <label className="font-semibold">
                    Provider Max Cap (TZS)
                    <input
                      type="number"
                      value={d.provider_commission_max_tzs}
                      onChange={(e) => update({ provider_commission_max_tzs: Number(e.target.value) })}
                      className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </label>
                  <label className="font-semibold">
                    Customer Service Fee (%)
                    <input
                      type="number"
                      step="0.5"
                      value={d.customer_service_fee_pct}
                      onChange={(e) => update({ customer_service_fee_pct: Number(e.target.value) })}
                      className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </label>
                  <label className="font-semibold">
                    Cancellation Fee (TZS)
                    <input
                      type="number"
                      value={d.cancellation_fee_tzs}
                      onChange={(e) => update({ cancellation_fee_tzs: Number(e.target.value) })}
                      className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={savingKey === `rule-${r.service_type}`}
                  onClick={() => saveRule(r.service_type)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingKey === `rule-${r.service_type}` ? "Saving…" : "Save Pricing Rules"}
                </button>
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* SUBSCRIPTION PLANS & FEATURE ENTITLEMENTS EDITOR */}
      {subTab === "plans" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-neutral-500">
              Changes made here immediately update the Landing Page pricing, Owner &amp; Driver upgrade screens, and live backend limits (e.g. max vehicles per owner).
            </p>
            <button
              type="button"
              onClick={() => setShowCreatePlan((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Create New Plan
            </button>
          </div>

          {showCreatePlan && (
            <form onSubmit={createPlan} className="rv-surface rounded-2xl border border-emerald-500/40 p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold">Create New SaaS Subscription Plan</h3>
                <button type="button" onClick={() => setShowCreatePlan(false)} className="cursor-pointer"><X className="h-4 w-4" /></button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <label className="font-semibold">
                  Plan Name *
                  <input required value={cpName} onChange={(e) => setCpName(e.target.value)} placeholder="e.g. Safari Fleet Plus" className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900" />
                </label>
                <label className="font-semibold">
                  Target Role
                  <select value={cpRole} onChange={(e) => setCpRole(e.target.value as "driver" | "individual_owner" | "fleet_owner")} className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900">
                    <option value="driver">Pro Driver</option>
                    <option value="individual_owner">Individual Owner</option>
                    <option value="fleet_owner">Fleet / Business Owner</option>
                  </select>
                </label>
                <label className="font-semibold">
                  Monthly Price (TZS)
                  <input type="number" value={cpMonthly} onChange={(e) => setCpMonthly(Number(e.target.value))} className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900" />
                </label>
                <label className="font-semibold">
                  Annual Price (TZS)
                  <input type="number" value={cpAnnual} onChange={(e) => setCpAnnual(Number(e.target.value))} className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900" />
                </label>
                <label className="font-semibold">
                  Max Vehicles Limit
                  <input type="number" value={cpMaxVehicles} onChange={(e) => setCpMaxVehicles(Number(e.target.value))} className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900" />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="font-semibold">
                  Short Description
                  <input value={cpDesc} onChange={(e) => setCpDesc(e.target.value)} placeholder="Who is this plan best for?" className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900" />
                </label>
                <label className="font-semibold">
                  Feature List (one per line)
                  <textarea rows={3} value={cpHighlightsText} onChange={(e) => setCpHighlightsText(e.target.value)} className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-900" />
                </label>
              </div>
              <button type="submit" disabled={savingKey === "create-plan"} className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white cursor-pointer">
                {savingKey === "create-plan" ? "Creating…" : "Publish New Plan"}
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.plans.map((p) => {
              const d = planDrafts[p.id] || p;
              const feats = (d.features || {}) as Record<string, unknown>;
              const highlights = Array.isArray(feats.highlights) ? (feats.highlights as string[]) : [];
              const upd = (patch: Partial<PlanItem>) =>
                setPlanDrafts((prev) => ({ ...prev, [p.id]: { ...d, ...patch } }));
              const updFeat = (fPatch: Record<string, unknown>) =>
                upd({ features: { ...feats, ...fPatch } });

              const annualSavingsPct =
                d.monthly_price_tzs > 0 && d.annual_price_tzs > 0
                  ? Math.max(0, Math.round((1 - d.annual_price_tzs / (d.monthly_price_tzs * 12)) * 100))
                  : 0;

              return (
                <div key={p.id} className="rv-surface rounded-2xl border p-4 space-y-3 text-xs flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold uppercase dark:bg-zinc-800">
                        {p.target_role.replace("_", " ")}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={d.is_active}
                            onChange={(e) => upd({ is_active: e.target.checked })}
                          />
                          Active
                        </label>
                        {!p.is_default_free && (
                          <button
                            type="button"
                            onClick={() => deletePlan(p)}
                            title="Delete or deactivate plan"
                            className="text-red-500 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <label className="block font-semibold">
                      Plan Name
                      <input
                        value={d.name}
                        onChange={(e) => upd({ name: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </label>
                    <label className="block font-semibold">
                      Description
                      <input
                        value={d.description}
                        onChange={(e) => upd({ description: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="font-semibold">
                        Monthly (TZS)
                        <input
                          type="number"
                          value={d.monthly_price_tzs}
                          onChange={(e) => upd({ monthly_price_tzs: Number(e.target.value) })}
                          className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900"
                        />
                      </label>
                      <label className="font-semibold">
                        Annual (TZS) {annualSavingsPct > 0 && <span className="text-emerald-600">(-{annualSavingsPct}%)</span>}
                        <input
                          type="number"
                          value={d.annual_price_tzs}
                          onChange={(e) => upd({ annual_price_tzs: Number(e.target.value) })}
                          className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900"
                        />
                      </label>
                    </div>

                    {/* Real System Entitlement Controls */}
                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/70">
                      {p.target_role !== "driver" && (
                        <label className="font-semibold">
                          Max Vehicles
                          <input
                            type="number"
                            value={Number(feats.max_vehicles ?? 2)}
                            onChange={(e) => updFeat({ max_vehicles: Number(e.target.value) })}
                            className="mt-1 h-8 w-full rounded-lg border border-neutral-200 bg-white px-2 dark:border-zinc-700 dark:bg-zinc-950"
                          />
                        </label>
                      )}
                      <label className="font-semibold">
                        Grace Days
                        <input
                          type="number"
                          value={d.grace_period_days}
                          onChange={(e) => upd({ grace_period_days: Number(e.target.value) })}
                          className="mt-1 h-8 w-full rounded-lg border border-neutral-200 bg-white px-2 dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </label>
                      <div className="col-span-2 flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px]">
                        {(
                          p.target_role === "driver"
                            ? [
                                { k: "priority_dispatch", l: "Priority Dispatch" },
                                { k: "featured_profile", l: "Featured Badge" },
                                { k: "priority_support", l: "Priority Support" },
                              ]
                            : [
                                { k: "analytics_pro", l: "Pro Analytics" },
                                { k: "corporate_lpo_invoicing", l: "Corporate LPO" },
                                { k: "priority_support", l: "Priority Support" },
                              ]
                        ).map(({ k, l }) => (
                          <label key={k} className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(feats[k])}
                              onChange={(e) => updFeat({ [k]: e.target.checked })}
                            />
                            {l}
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Editable Feature Highlights List */}
                    <div className="space-y-1.5">
                      <p className="font-semibold text-[11px]">Displayed Features ({highlights.length})</p>
                      <div className="space-y-1">
                        {highlights.map((item, idx) => (
                          <div key={idx} className="flex items-center gap-1">
                            <input
                              value={item}
                              onChange={(e) => {
                                const next = [...highlights];
                                next[idx] = e.target.value;
                                updFeat({ highlights: next });
                              }}
                              className="h-7 flex-1 rounded-lg border border-neutral-200 bg-neutral-50 px-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                            />
                            <button
                              type="button"
                              onClick={() => updFeat({ highlights: highlights.filter((_, i) => i !== idx) })}
                              className="rounded-lg p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center gap-1">
                        <input
                          value={newBulletByPlan[p.id] || ""}
                          onChange={(e) => setNewBulletByPlan((prev) => ({ ...prev, [p.id]: e.target.value }))}
                          placeholder="Add new feature line…"
                          className="h-7 flex-1 rounded-lg border border-neutral-200 bg-white px-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-950"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const txt = (newBulletByPlan[p.id] || "").trim();
                            if (!txt) return;
                            updFeat({ highlights: [...highlights, txt] });
                            setNewBulletByPlan((prev) => ({ ...prev, [p.id]: "" }));
                          }}
                          className="rounded-lg border border-neutral-300 px-2 py-1 text-[10px] font-bold hover:border-[#0A0A0A] dark:border-zinc-700 cursor-pointer"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={savingKey === `plan-${p.id}`}
                    onClick={() => savePlan(p.id)}
                    className="mt-3 w-full rounded-full bg-[#0A0A0A] py-2 text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    {savingKey === `plan-${p.id}` ? "Saving…" : "Save Plan & Features"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* OWNER & DRIVER PAYABLE DEBT BALANCES */}
      {subTab === "payables" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {[
            { title: "Vehicle Owner Payable Balances", rows: data.owner_payables },
            { title: "Professional Driver Payable Balances", rows: data.driver_payables },
          ].map(({ title, rows }) => (
            <div key={title} className="rv-surface rounded-2xl border p-5 space-y-3">
              <h3 className="font-display text-sm font-bold flex items-center gap-2">
                <Users className="h-4 w-4" /> {title} ({rows.length})
              </h3>
              {rows.length === 0 ? (
                <p className="text-xs text-neutral-500">No confirmed commission balances recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-neutral-200 text-[10px] uppercase text-neutral-400 dark:border-zinc-800">
                        <th className="py-2">Provider</th>
                        <th className="py-2 text-right">Gross</th>
                        <th className="py-2 text-right">Commission</th>
                        <th className="py-2 text-right">Paid</th>
                        <th className="py-2 text-right">Owes MyRydeLink</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800/70">
                      {rows.map((row) => (
                        <tr key={row.user_id}>
                          <td className="py-2.5">
                            <p className="font-bold">{row.full_name}</p>
                            <p className="text-[10px] text-neutral-400">{row.phone || row.email}</p>
                          </td>
                          <td className="py-2.5 text-right tabular-nums">{formatPrice(row.gross_volume_tzs)}</td>
                          <td className="py-2.5 text-right tabular-nums">{formatPrice(row.commission_charged_tzs)}</td>
                          <td className="py-2.5 text-right tabular-nums text-emerald-600">{formatPrice(row.commission_paid_tzs)}</td>
                          <td className="py-2.5 text-right font-bold tabular-nums text-amber-600">
                            {formatPrice(row.outstanding_debt_tzs)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* AUDITABLE FINANCIAL LEDGER */}
      {subTab === "ledger" && (
        <div className="rv-surface rounded-2xl border p-5 space-y-3">
          <h3 className="font-display text-sm font-bold flex items-center gap-2">
            <BookOpen className="h-4 w-4" /> Immutable Financial Ledger
          </h3>
          {data.ledger.length === 0 ? (
            <p className="text-xs text-neutral-500">Ledger entries appear automatically as bookings and subscriptions are confirmed.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-[10px] uppercase text-neutral-400 dark:border-zinc-800">
                    <th className="py-2">Date</th>
                    <th className="py-2">Type</th>
                    <th className="py-2">User / Ref</th>
                    <th className="py-2 text-right">Gross</th>
                    <th className="py-2 text-right">Fee / Amount</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800/70">
                  {data.ledger.map((e) => (
                    <tr key={e.id}>
                      <td className="py-2 text-[11px] text-neutral-500">
                        {e.created_at ? new Date(e.created_at).toLocaleString() : "—"}
                      </td>
                      <td className="py-2 font-mono text-[10px] font-bold">{e.entry_type}</td>
                      <td className="py-2">
                        <p className="font-semibold">{e.user_name || "User"} {e.booking_ref ? `· ${e.booking_ref}` : ""}</p>
                        {e.notes && <p className="text-[10px] text-neutral-400 truncate max-w-md">{e.notes}</p>}
                      </td>
                      <td className="py-2 text-right tabular-nums">{formatPrice(e.gross_amount_tzs)}</td>
                      <td className="py-2 text-right font-bold tabular-nums">{formatPrice(e.fee_amount_tzs)}</td>
                      <td className="py-2">
                        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold dark:bg-zinc-800">
                          {e.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
