"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  Lock,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldAlert,
  Smartphone,
  Wallet,
  XCircle,
} from "lucide-react";
import {
  apiFetch,
  BookingPaymentDetail,
  DigitalReceipt,
  OwnerPaymentsDashboardData,
  PaymentSubmission,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { OwnerPaymentProfileCard } from "./OwnerPaymentProfileCard";
import {
  ConfirmPaymentModal,
  EvidencePreviewModal,
  PaymentAdjustmentModal,
  RejectPaymentModal,
} from "./PaymentActionModals";

type PaymentsSubTab = "pending" | "confirmed" | "partial" | "rejected" | "refunds" | "all" | "profile";

interface OwnerPaymentsDashboardProps {
  onOpenReceiptByBookingId?: (bookingId: string, receipt?: DigitalReceipt | null) => void;
  onDataChanged?: () => void;
}

const STATUS_STYLE: Record<string, string> = {
  UNPAID: "bg-neutral-500/10 text-neutral-600 dark:text-zinc-400",
  PENDING_OWNER_CONFIRMATION: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  OWNER_CONFIRMED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  VERIFIED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  PARTIALLY_PAID: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  REJECTED: "bg-red-500/15 text-red-700 dark:text-red-300",
  REFUNDED: "bg-purple-500/15 text-purple-700 dark:text-purple-300",
  DISPUTED: "bg-red-500/15 text-red-700 dark:text-red-300",
  CANCELLED: "bg-neutral-500/10 text-neutral-500",
};

function fmtTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function OwnerPaymentsDashboard({
  onOpenReceiptByBookingId,
  onDataChanged,
}: OwnerPaymentsDashboardProps) {
  const { token } = useAuth();
  const { formatPrice } = useCurrency();
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const loadedOnceRef = useRef(false);

  const [data, setData] = useState<OwnerPaymentsDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<PaymentsSubTab>("all");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const [confirmTarget, setConfirmTarget] = useState<{
    payment: BookingPaymentDetail;
    submission?: PaymentSubmission | null;
  } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{
    payment: BookingPaymentDetail;
    submission?: PaymentSubmission | null;
  } | null>(null);
  const [evidenceSub, setEvidenceSub] = useState<PaymentSubmission | null>(null);
  const [adjustPayment, setAdjustPayment] = useState<BookingPaymentDetail | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadDashboard = useCallback(async (silent = false) => {
    const activeToken = tokenRef.current;
    if (!activeToken) return;
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch<OwnerPaymentsDashboardData>("/api/payments/owner/dashboard", {}, activeToken);
      setData(res);
      if (!loadedOnceRef.current && res.counts.pending > 0) {
        setSubTab("pending");
      }
      loadedOnceRef.current = true;
    } catch {
      // handled silently
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const hasToken = Boolean(token);
  useEffect(() => {
    if (!hasToken || loadedOnceRef.current) return;
    loadDashboard(false);
  }, [hasToken, loadDashboard]);

  const visiblePayments = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.payments.filter((p) => {
      const st = p.payment_status;
      if (subTab === "pending") {
        const isPendingMomo = st === "PENDING_OWNER_CONFIRMATION";
        const isPendingCash =
          st === "UNPAID" && p.payment_method === "CASH" && !["CANCELLED", "COMPLETED"].includes(p.booking_status);
        if (!isPendingMomo && !isPendingCash) return false;
      } else if (subTab === "confirmed" && !["OWNER_CONFIRMED", "VERIFIED"].includes(st)) {
        return false;
      } else if (subTab === "partial" && st !== "PARTIALLY_PAID") {
        return false;
      } else if (subTab === "rejected" && st !== "REJECTED") {
        return false;
      } else if (subTab === "refunds" && !["REFUNDED", "DISPUTED"].includes(st)) {
        return false;
      }

      if (q) {
        const refs = p.submissions
          .map((s) => `${s.payer_phone || ""} ${s.transaction_reference || ""}`)
          .join(" ");
        const hay = `${p.booking_ref} ${p.renter_name || ""} ${p.vehicle_title || ""} ${p.payment_method} ${p.mobile_money_provider || ""} ${refs}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, subTab, query]);

  const handleUpdated = (msg: string) => {
    showToast(msg);
    loadDashboard();
    onDataChanged?.();
  };

  if (loading && !data) {
    return (
      <div className="rv-surface flex items-center justify-center rounded-2xl border p-12 text-xs text-neutral-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading payment confirmations…
      </div>
    );
  }

  const counts = data?.counts || {
    all: 0,
    pending: 0,
    unpaid_cash: 0,
    confirmed: 0,
    partial: 0,
    rejected: 0,
    refunded: 0,
    disputed: 0,
  };
  const pendingTotal = counts.pending + counts.unpaid_cash;

  return (
    <div className="space-y-5">
      {toast && (
        <div className="flex items-center gap-2 rounded-2xl bg-[#0A0A0A] px-4 py-3 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 dark:text-emerald-600" />
          {toast}
        </div>
      )}

      {/* Owner Payment Profile Banner if Not Configured */}
      {data && !data.profile && subTab !== "profile" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <span>
            <strong>Register your Mobile Money payment profile</strong> so renters receive your exact M-Pesa, Airtel Money, Mixx by Yas, or HaloPesa details when booking.
          </span>
          <button
            type="button"
            onClick={() => setSubTab("profile")}
            className="rounded-full bg-[#0A0A0A] px-4 py-1.5 font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
          >
            Set Up Payment Profile
          </button>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rv-surface rounded-2xl border p-4 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Confirmed Received</p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatPrice(data?.total_confirmed_tzs || 0)}
          </p>
          <p className="text-[11px] text-neutral-500">{counts.confirmed} fully confirmed</p>
        </div>
        <div className="rv-surface rounded-2xl border p-4 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Awaiting Confirmation</p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {pendingTotal}
          </p>
          <p className="text-[11px] text-neutral-500">{formatPrice(data?.total_pending_tzs || 0)} expected</p>
        </div>
        <div className="rv-surface rounded-2xl border p-4 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Partial / Rejected</p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums">
            {counts.partial} / {counts.rejected}
          </p>
          <p className="text-[11px] text-neutral-500">Requires follow-up</p>
        </div>
        <div className="rv-surface rounded-2xl border p-4 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Refunds &amp; Disputes</p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums">
            {counts.refunded + counts.disputed}
          </p>
          <p className="text-[11px] text-neutral-500">Audited ledger entries</p>
        </div>
      </div>

      {/* Sub-Tabs & Search */}
      <div className="rv-surface space-y-3 rounded-2xl border p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "pending", label: "Pending", badge: pendingTotal },
                { id: "confirmed", label: "Confirmed", badge: counts.confirmed },
                { id: "partial", label: "Partial", badge: counts.partial },
                { id: "rejected", label: "Rejected", badge: counts.rejected },
                { id: "refunds", label: "Refunds & Disputes", badge: counts.refunded + counts.disputed },
                { id: "all", label: "All History", badge: counts.all },
                { id: "profile", label: "Payment Profile", badge: 0 },
              ] as const
            ).map((item) => {
              const active = subTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSubTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                      : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  }`}
                >
                  {item.id === "profile" && <Wallet className="h-3 w-3" />}
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        active
                          ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#0A0A0A]"
                          : item.id === "pending"
                          ? "bg-amber-500 text-white"
                          : "bg-white text-neutral-500 dark:bg-zinc-800 dark:text-zinc-300"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => loadDashboard(false)}
            aria-label="Refresh payments"
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1.5 text-[11px] font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:border-zinc-800 dark:hover:text-white cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>

        {subTab !== "profile" && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search booking ref, renter, vehicle, payer phone number, or provider..."
              className="h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
            />
          </div>
        )}
      </div>

      {/* Sub-Tab Body */}
      {subTab === "profile" ? (
        <OwnerPaymentProfileCard
          initialProfile={data?.profile}
          onSaved={() => {
            loadDashboard();
            onDataChanged?.();
          }}
        />
      ) : visiblePayments.length === 0 ? (
        <div className="rv-surface rounded-2xl border p-12 text-center">
          <Wallet className="mx-auto h-8 w-8 text-neutral-300 dark:text-zinc-700" />
          <p className="mt-2.5 text-sm font-semibold">No payments in this view</p>
          <p className="mt-1 text-xs text-neutral-500">
            Direct mobile money submissions and cash collections from renters appear here for verification.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visiblePayments.map((p) => {
            const pendingSub = p.submissions.find((s) => s.status === "PENDING_OWNER_CONFIRMATION") || null;
            const latestSub = p.submissions[0] || null;
            const isCash = p.payment_method === "CASH";
            const canConfirmCash =
              isCash && !p.locked && !["CANCELLED", "REFUNDED"].includes(p.payment_status);

            return (
              <div key={p.id} className="rv-surface rounded-2xl border p-4 shadow-xs sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold">{p.booking_ref}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          STATUS_STYLE[p.payment_status] || "bg-neutral-500/10 text-neutral-500"
                        }`}
                      >
                        {p.locked && <Lock className="h-2.5 w-2.5" />}
                        {p.payment_status.replace(/_/g, " ")}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-2 py-0.5 text-[10px] font-semibold dark:border-zinc-800">
                        {isCash ? <Banknote className="h-3 w-3" /> : <Smartphone className="h-3 w-3" />}
                        {isCash ? "Cash Direct" : p.mobile_money_provider || "Mobile Money"}
                      </span>
                    </div>

                    <p className="font-display text-sm font-bold">
                      {p.vehicle_title || "Vehicle"}{" "}
                      {p.vehicle_plate && <span className="font-mono text-xs font-normal text-neutral-400">({p.vehicle_plate})</span>}
                    </p>
                    <p className="text-xs text-neutral-500">
                      Renter: <strong className="text-[#0A0A0A] dark:text-white">{p.renter_name || "Renter"}</strong>
                      {p.confirmed_at && ` · Confirmed ${fmtTime(p.confirmed_at)}`}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="font-display text-base font-bold tabular-nums">{formatPrice(p.amount_due_tzs)}</p>
                    <p className="text-[11px] text-neutral-500 tabular-nums">
                      Confirmed: <strong className="text-emerald-600 dark:text-emerald-400">{formatPrice(p.amount_paid_tzs)}</strong>
                      {p.remaining_tzs > 0 && ` · Due: ${formatPrice(p.remaining_tzs)}`}
                    </p>
                  </div>
                </div>

                {/* Pending Mobile Money Submission Highlight */}
                {pendingSub && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/70 bg-amber-50/70 px-3.5 py-3 text-xs dark:border-amber-900/50 dark:bg-amber-950/20">
                    <div className="space-y-0.5">
                      <p className="font-semibold text-amber-900 dark:text-amber-200">
                        {pendingSub.mobile_money_provider} from{" "}
                        <span className="font-mono font-bold">{pendingSub.payer_phone || "Renter"}</span> ·{" "}
                        <span className="tabular-nums">{formatPrice(pendingSub.amount_tzs)}</span>
                      </p>
                      <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                        Submitted {fmtTime(pendingSub.created_at)}
                        {pendingSub.transaction_reference ? ` · Ref: ${pendingSub.transaction_reference}` : ""}
                        {pendingSub.notes ? ` · “${pendingSub.notes}”` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {pendingSub.has_evidence && (
                        <button
                          type="button"
                          onClick={() => setEvidenceSub(pendingSub)}
                          className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-900 dark:text-white cursor-pointer"
                        >
                          <Eye className="h-3 w-3" /> View Evidence
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setRejectTarget({ payment: p, submission: pendingSub })}
                        className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:bg-zinc-900 cursor-pointer"
                      >
                        <XCircle className="h-3 w-3" /> Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmTarget({ payment: p, submission: pendingSub })}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Confirm Received
                      </button>
                    </div>
                  </div>
                )}

                {/* Non-pending submission summary */}
                {!pendingSub && latestSub && (latestSub.payer_phone || latestSub.transaction_reference) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-900">
                    <span>
                      {latestSub.mobile_money_provider}
                      {latestSub.payer_phone ? (
                        <>
                          {" "}
                          from <strong className="font-mono">{latestSub.payer_phone}</strong>
                        </>
                      ) : null}
                      {latestSub.transaction_reference ? (
                        <>
                          {" "}
                          · Ref <strong className="font-mono">{latestSub.transaction_reference}</strong>
                        </>
                      ) : null}{" "}
                      · {latestSub.status}
                    </span>
                    {latestSub.has_evidence && (
                      <button
                        type="button"
                        onClick={() => setEvidenceSub(latestSub)}
                        className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
                      >
                        <Eye className="h-3 w-3" /> Evidence
                      </button>
                    )}
                  </div>
                )}

                {p.rejection_reason && p.payment_status === "REJECTED" && (
                  <p className="text-[11px] text-red-600 dark:text-red-400">
                    Rejection note: {p.rejection_reason}
                  </p>
                )}

                {/* Bottom Action Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3 dark:border-zinc-800">
                  <div className="flex flex-wrap items-center gap-2">
                    {canConfirmCash && (
                      <button
                        type="button"
                        onClick={() => setConfirmTarget({ payment: p, submission: null })}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <Banknote className="h-3.5 w-3.5" /> Confirm Physical Cash Received
                      </button>
                    )}
                    {p.receipt && (
                      <button
                        type="button"
                        onClick={() => onOpenReceiptByBookingId?.(p.booking_id, p.receipt)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                      >
                        <ReceiptText className="h-3.5 w-3.5" /> Receipt #{p.receipt.receipt_number}
                      </button>
                    )}
                    {p.amount_paid_tzs > 0 && (
                      <button
                        type="button"
                        onClick={() => setAdjustPayment(p)}
                        className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1.5 text-[11px] font-semibold text-neutral-600 hover:border-[#0A0A0A] dark:border-zinc-800 dark:text-zinc-300 cursor-pointer"
                      >
                        <ShieldAlert className="h-3 w-3" /> Refund / Adjustment
                      </button>
                    )}
                  </div>

                  <Link
                    href={`/owner/bookings/${p.booking_id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-600 hover:text-[#0A0A0A] dark:text-zinc-300 dark:hover:text-white"
                  >
                    Open Booking <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <ConfirmPaymentModal
        payment={confirmTarget?.payment || null}
        submission={confirmTarget?.submission}
        onClose={() => setConfirmTarget(null)}
        onConfirmed={(u) =>
          handleUpdated(
            u.payment_status === "OWNER_CONFIRMED"
              ? `Payment confirmed for ${u.booking_ref} — digital receipt issued.`
              : `Partial payment recorded for ${u.booking_ref}.`
          )
        }
      />

      <RejectPaymentModal
        payment={rejectTarget?.payment || null}
        submission={rejectTarget?.submission}
        onClose={() => setRejectTarget(null)}
        onRejected={(u) => handleUpdated(`Payment submission rejected for ${u.booking_ref} — renter notified.`)}
      />

      <EvidencePreviewModal submission={evidenceSub} onClose={() => setEvidenceSub(null)} />

      <PaymentAdjustmentModal
        payment={adjustPayment}
        portalRole="owner"
        onClose={() => setAdjustPayment(null)}
        onRecorded={(u) => handleUpdated(`Audited ledger adjustment recorded for ${u.booking_ref}.`)}
      />
    </div>
  );
}
