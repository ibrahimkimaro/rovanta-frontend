"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  FileText,
  Loader2,
  Lock,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import {
  apiFetch,
  BookingPaymentDetail,
  DigitalReceipt,
  getApiUrl,
  PaymentSubmission,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import {
  ConfirmPaymentModal,
  EvidencePreviewModal,
  PaymentAdjustmentModal,
  RejectPaymentModal,
} from "./PaymentActionModals";

const PROVIDERS = ["M-Pesa", "Airtel Money", "Mixx by Yas", "HaloPesa"] as const;

interface BookingPaymentSectionProps {
  bookingId: string;
  portalRole: "owner" | "renter";
  onPaymentChanged?: (payment: BookingPaymentDetail) => void;
  onOpenReceipt?: (receipt?: DigitalReceipt | null) => void;
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  UNPAID: { label: "Unpaid", cls: "bg-neutral-500/15 text-neutral-700 dark:text-zinc-300" },
  PENDING_OWNER_CONFIRMATION: {
    label: "Pending Owner Confirmation",
    cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  OWNER_CONFIRMED: {
    label: "Confirmed by Owner",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  VERIFIED: {
    label: "Gateway Verified",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  PARTIALLY_PAID: {
    label: "Partially Paid",
    cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
  REJECTED: { label: "Rejected — Resubmit", cls: "bg-red-500/15 text-red-700 dark:text-red-300" },
  REFUNDED: { label: "Refunded", cls: "bg-purple-500/15 text-purple-700 dark:text-purple-300" },
  DISPUTED: { label: "Disputed", cls: "bg-red-500/15 text-red-700 dark:text-red-300" },
  CANCELLED: { label: "Cancelled", cls: "bg-neutral-500/10 text-neutral-500" },
};

function fmtTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function BookingPaymentSection({
  bookingId,
  portalRole,
  onPaymentChanged,
  onOpenReceipt,
}: BookingPaymentSectionProps) {
  const { token, user } = useAuth();
  const { formatPrice } = useCurrency();

  const tokenRef = useRef(token);
  tokenRef.current = token;
  const onPaymentChangedRef = useRef(onPaymentChanged);
  onPaymentChangedRef.current = onPaymentChanged;
  const loadedBookingRef = useRef<string | null>(null);
  const phoneInitializedRef = useRef(false);

  const [payment, setPayment] = useState<BookingPaymentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Renter submission form state (phone number only — no transaction reference required)
  const [provider, setProvider] = useState<string>("M-Pesa");
  const [amountInput, setAmountInput] = useState<number>(0);
  const [payerPhone, setPayerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [uploadingEv, setUploadingEv] = useState(false);
  const [evidenceMeta, setEvidenceMeta] = useState<{
    evidence_path: string;
    evidence_filename: string;
    evidence_mime: string;
    evidence_size: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!phoneInitializedRef.current && user?.phone) {
      setPayerPhone(user.phone);
      phoneInitializedRef.current = true;
    }
  }, [user?.phone]);

  // Owner / shared modals
  const [confirmSub, setConfirmSub] = useState<PaymentSubmission | null | "CASH">(null);
  const [rejectSub, setRejectSub] = useState<PaymentSubmission | null>(null);
  const [evidenceSub, setEvidenceSub] = useState<PaymentSubmission | null>(null);
  const [adjustOpen, setAdjustOpen] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const copyVal = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const loadPayment = useCallback(async (silent = false) => {
    const activeToken = tokenRef.current;
    if (!activeToken || !bookingId) return;
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch<BookingPaymentDetail>(`/api/payments/bookings/${bookingId}`, {}, activeToken);
      setPayment(res);
      if (!silent) {
        setProvider(res.owner_provider || res.mobile_money_provider || "M-Pesa");
        setAmountInput(res.remaining_tzs > 0 ? res.remaining_tzs : res.amount_due_tzs);
      }
      onPaymentChangedRef.current?.(res);
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : "Could not load payment details");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [bookingId]);

  const hasToken = Boolean(token);
  useEffect(() => {
    if (!hasToken || !bookingId) return;
    if (loadedBookingRef.current === bookingId) return;
    loadedBookingRef.current = bookingId;
    loadPayment(false);
  }, [hasToken, bookingId, loadPayment]);

  const handleUploadEvidence = async (file: File) => {
    const activeToken = tokenRef.current;
    if (!activeToken) return;
    setUploadingEv(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file, file.name);
      const res = await fetch(`${getApiUrl()}/api/uploads/payment-evidence`, {
        method: "POST",
        headers: { Authorization: `Bearer ${activeToken}` },
        body: fd,
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(d?.detail || "Could not upload payment evidence");
      }
      const data = await res.json();
      setEvidenceMeta(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingEv(false);
    }
  };

  const handleRenterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeToken = tokenRef.current;
    if (!activeToken || !payment) return;
    const cleanedDigits = payerPhone.replace(/\D/g, "");
    if (cleanedDigits.length < 9) {
      setError("Please enter the mobile money phone number you used to pay (at least 9 digits).");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const updated = await apiFetch<BookingPaymentDetail>(
        `/api/payments/bookings/${payment.booking_id}/submit`,
        {
          method: "POST",
          body: JSON.stringify({
            mobile_money_provider: provider,
            payer_phone: payerPhone.trim(),
            amount_tzs: Number(amountInput),
            evidence_path: evidenceMeta?.evidence_path,
            evidence_filename: evidenceMeta?.evidence_filename,
            evidence_mime: evidenceMeta?.evidence_mime,
            evidence_size: evidenceMeta?.evidence_size,
            notes: notes.trim() || undefined,
          }),
        },
        activeToken
      );
      setPayment(updated);
      setNotes("");
      setEvidenceMeta(null);
      onPaymentChangedRef.current?.(updated);
      showToast("Payment details submitted — the vehicle owner has been notified by email & app to verify and confirm receipt.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit payment details");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !payment) {
    return (
      <section className="rv-surface rounded-3xl border p-6 shadow-sm">
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading direct payment details…
        </div>
      </section>
    );
  }

  if (!payment) return null;

  const isOwner = portalRole === "owner";
  const isCash = payment.payment_method === "CASH";
  const statusInfo = STATUS_META[payment.payment_status] || {
    label: payment.payment_status,
    cls: "bg-neutral-500/15 text-neutral-600",
  };
  const pendingSubmission =
    payment.submissions.find((s) => s.status === "PENDING_OWNER_CONFIRMATION") || null;
  const canRenterSubmitMomo =
    !isOwner &&
    !isCash &&
    !payment.locked &&
    !pendingSubmission &&
    payment.booking_status !== "CANCELLED" &&
    !["OWNER_CONFIRMED", "VERIFIED", "REFUNDED", "CANCELLED"].includes(payment.payment_status);

  return (
    <section id="direct-payment-section" className="rv-surface rounded-3xl border p-5 shadow-sm sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
            {isCash ? <Banknote className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />}
            {isCash ? "Direct Cash Payment to Owner" : "Direct Mobile Money to Owner"}
          </p>
          <h3 className="mt-0.5 font-display text-lg font-bold">Payment &amp; Owner Confirmation</h3>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${statusInfo.cls}`}>
          {payment.locked && <Lock className="h-3 w-3" />}
          {statusInfo.label}
        </span>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Amounts Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-[10px] font-bold uppercase text-neutral-400">Total Required</p>
          <p className="mt-0.5 font-display text-sm font-bold tabular-nums sm:text-base">
            {formatPrice(payment.amount_due_tzs)}
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-[10px] font-bold uppercase text-neutral-400">Owner Confirmed</p>
          <p className="mt-0.5 font-display text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400 sm:text-base">
            {formatPrice(payment.amount_paid_tzs)}
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-[10px] font-bold uppercase text-neutral-400">Remaining</p>
          <p className="mt-0.5 font-display text-sm font-bold tabular-nums sm:text-base">
            {formatPrice(payment.remaining_tzs)}
          </p>
        </div>
      </div>

      {/* ============================================================
          RENTER INSTRUCTIONS CARD (Owner's Registered Destination)
          ============================================================ */}
      {!isOwner && (
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold">{payment.instructions.title}</p>
            <span className="rounded-full border border-neutral-200 bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase dark:border-zinc-700 dark:bg-zinc-950">
              {isCash ? "Cash Direct" : payment.owner_provider || payment.mobile_money_provider || "Mobile Money"}
            </span>
          </div>

          {!isCash && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-neutral-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
                <p className="text-[10px] font-bold uppercase text-neutral-400">Owner Account Name</p>
                <p className="mt-0.5 text-sm font-bold">{payment.owner_account_name || payment.owner_name}</p>
                <p className="text-[11px] text-neutral-500">
                  Provider: <strong>{payment.owner_provider || payment.mobile_money_provider || "M-Pesa"}</strong>
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase text-neutral-400">Owner Mobile Money Number</p>
                  <p className="mt-0.5 truncate font-mono text-sm font-extrabold">
                    {payment.owner_mobile_number || "Contact owner in chat"}
                  </p>
                </div>
                {payment.owner_mobile_number && (
                  <button
                    type="button"
                    onClick={() => copyVal("num", payment.owner_mobile_number || "")}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    {copiedKey === "num" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedKey === "num" ? "Copied" : "Copy"}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Exact Amount Copy Pill */}
          {payment.remaining_tzs > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950">
              <span>
                Exact Amount Payable:{" "}
                <strong className="font-display text-sm tabular-nums">{formatPrice(payment.remaining_tzs)}</strong>
              </span>
              <button
                type="button"
                onClick={() => copyVal("amt", String(payment.remaining_tzs))}
                className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-2.5 py-1 text-[10px] font-semibold dark:border-zinc-700 cursor-pointer"
              >
                {copiedKey === "amt" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                {copiedKey === "amt" ? "Copied" : "Copy TZS"}
              </button>
            </div>
          )}

          <ol className="list-decimal space-y-1 pl-4 text-[11px] text-neutral-600 dark:text-zinc-300">
            {payment.instructions.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>

          <p className="text-[11px] text-neutral-500 italic">{payment.instructions.disclaimer}</p>
        </div>
      )}

      {/* Rejection Notice */}
      {payment.payment_status === "REJECTED" && payment.rejection_reason && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-300 bg-red-50 p-3.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">Previous Submission Rejected by Owner</p>
            <p className="mt-0.5">{payment.rejection_reason}</p>
            {!isOwner && <p className="mt-1 text-[11px] opacity-80">Double-check your mobile money transfer and resubmit your sending number below.</p>}
          </div>
        </div>
      )}

      {/* Pending Owner Verification Banner (Renter View) */}
      {!isOwner && pendingSubmission && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p className="font-bold">Awaiting Owner Confirmation</p>
            <p>
              Submitted <strong>{pendingSubmission.mobile_money_provider}</strong> payment from{" "}
              <span className="font-mono font-bold">{pendingSubmission.payer_phone || "your phone"}</span>
              {pendingSubmission.transaction_reference ? (
                <>
                  {" "}
                  (Ref <span className="font-mono font-bold">{pendingSubmission.transaction_reference}</span>)
                </>
              ) : null}{" "}
              for <strong>{formatPrice(pendingSubmission.amount_tzs)}</strong>. The vehicle owner must check their mobile money statement and confirm receipt before your official receipt is issued.
            </p>
          </div>
        </div>
      )}

      {/* ============================================================
          RENTER MOBILE MONEY SUBMISSION FORM (PHONE NUMBER ONLY)
          ============================================================ */}
      {canRenterSubmitMomo && (
        <form onSubmit={handleRenterSubmit} className="space-y-3.5 rounded-2xl border border-neutral-200 p-4 dark:border-zinc-800">
          <div>
            <p className="text-xs font-bold">Confirm Your Mobile Money Transfer</p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              After sending the payment above, enter the mobile phone number you paid from so the owner can verify receipt on their statement.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PROVIDERS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setProvider(p)}
                className={`rounded-xl border py-2 text-xs font-semibold transition-all cursor-pointer ${
                  provider === p
                    ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border-neutral-200 bg-neutral-50 text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
              Your Mobile Money Phone Number *
              <input
                type="tel"
                required
                autoComplete="tel"
                value={payerPhone}
                onChange={(e) => setPayerPhone(e.target.value)}
                placeholder="+255 7XX XXX XXX"
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 font-mono text-sm font-bold text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
              Amount Transferred (TZS) *
              <input
                type="number"
                required
                min={1}
                value={amountInput}
                onChange={(e) => setAmountInput(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 font-mono text-sm font-bold text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300 sm:col-span-2">
              Note to Owner (optional)
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Sent from my personal M-Pesa / registered under my name"
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>
          </div>

          {/* Optional Evidence Upload */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-3.5 py-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-900">
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadEvidence(f);
                e.target.value = "";
              }}
            />
            {evidenceMeta ? (
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <FileText className="h-4 w-4 shrink-0" />
                <span className="max-w-[200px] truncate font-semibold">{evidenceMeta.evidence_filename}</span>
                <button
                  type="button"
                  onClick={() => setEvidenceMeta(null)}
                  className="rounded-full p-0.5 text-neutral-400 hover:text-red-500 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <span className="text-[11px] text-neutral-500">
                Optional payment screenshot or PDF receipt (max 5 MB — supporting evidence only)
              </span>
            )}
            <button
              type="button"
              disabled={uploadingEv}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-[11px] font-semibold dark:border-zinc-700 dark:bg-zinc-950 cursor-pointer"
            >
              {uploadingEv ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
              {evidenceMeta ? "Replace File" : "Upload Screenshot"}
            </button>
          </div>

          <p className="text-[10px] text-neutral-400">
            Never share your mobile money PIN, password, or OTP. Submitting your number notifies the owner to check their statement and confirm receipt.
          </p>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || uploadingEv || payerPhone.replace(/\D/g, "").length < 9 || Number(amountInput) <= 0}
              className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              Notify Owner — I Have Paid
            </button>
          </div>
        </form>
      )}

      {/* ============================================================
          OWNER CONFIRMATION CONTROLS (Mobile Money OR Physical Cash)
          ============================================================ */}
      {isOwner && pendingSubmission && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-4 text-xs dark:border-amber-900/50 dark:bg-amber-950/20 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-amber-900 dark:text-amber-200">
              Pending Mobile Money Verification
            </p>
            <span className="font-mono font-bold text-amber-900 dark:text-amber-200">
              {pendingSubmission.mobile_money_provider}
              {pendingSubmission.payer_phone ? ` · From ${pendingSubmission.payer_phone}` : ""}
              {pendingSubmission.transaction_reference ? ` · Ref ${pendingSubmission.transaction_reference}` : ""}
            </span>
          </div>
          <p className="text-amber-900/85 dark:text-amber-200/85">
            Renter reported sending <strong>{formatPrice(pendingSubmission.amount_tzs)}</strong>
            {pendingSubmission.payer_phone ? (
              <>
                {" "}
                from <strong className="font-mono">{pendingSubmission.payer_phone}</strong>
              </>
            ) : null}{" "}
            on {fmtTime(pendingSubmission.created_at)}. Check your real {pendingSubmission.mobile_money_provider} statement before confirming.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {pendingSubmission.has_evidence && (
              <button
                type="button"
                onClick={() => setEvidenceSub(pendingSubmission)}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 font-semibold text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-900 dark:text-white cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" /> View Evidence
              </button>
            )}
            <button
              type="button"
              onClick={() => setRejectSub(pendingSubmission)}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-white px-3.5 py-1.5 font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:bg-zinc-900 cursor-pointer"
            >
              <XCircle className="h-3.5 w-3.5" /> Reject Payment
            </button>
            <button
              type="button"
              onClick={() => setConfirmSub(pendingSubmission)}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 font-semibold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Money Received
            </button>
          </div>
        </div>
      )}

      {isOwner && isCash && !payment.locked && !["CANCELLED", "REFUNDED"].includes(payment.payment_status) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <p className="font-bold">Cash Payment Expected Directly</p>
            <p className="mt-0.5 text-neutral-500">
              After physically counting and receiving cash ({formatPrice(payment.remaining_tzs)}), confirm receipt to lock the ledger and generate the digital receipt.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmSub("CASH")}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 cursor-pointer"
          >
            <Banknote className="h-3.5 w-3.5" /> Confirm Cash Received
          </button>
        </div>
      )}

      {/* ============================================================
          CONFIRMED RECEIPT CALLOUT (Available to Both Parties!)
          ============================================================ */}
      {payment.receipt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs text-emerald-900 dark:text-emerald-200">
          <div className="space-y-0.5">
            <p className="flex items-center gap-1.5 font-bold">
              <CheckCircle2 className="h-4 w-4" /> Official Digital Receipt Issued ·{" "}
              <span className="font-mono">{payment.receipt.receipt_number}</span>
            </p>
            <p className="text-[11px] opacity-90">{payment.receipt.statement}</p>
            <p className="text-[10px] opacity-75">
              Confirmed by {payment.receipt.confirmed_by_name} on {fmtTime(payment.receipt.confirmed_at)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenReceipt?.(payment.receipt)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              <ReceiptText className="h-3.5 w-3.5" /> View / PDF Receipt
            </button>
            <Link
              href={`/verify/receipt/${payment.receipt.verification_token}`}
              target="_blank"
              className="rounded-full border border-emerald-700/30 px-3 py-2 text-[11px] font-semibold hover:bg-emerald-500/10"
            >
              Verify QR Link ↗
            </Link>
          </div>
        </div>
      )}

      {/* Submission History & Adjustments Audit Ledger */}
      {(payment.submissions.length > 0 || payment.adjustments.length > 0) && (
        <div className="space-y-2.5 border-t border-neutral-200 pt-4 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Payment Submissions &amp; Ledger History
            </p>
            {payment.amount_paid_tzs > 0 && (
              <button
                type="button"
                onClick={() => setAdjustOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
              >
                {isOwner ? <ShieldAlert className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                {isOwner ? "Record Refund / Adjustment" : "Report Payment Dispute"}
              </button>
            )}
          </div>

          <div className="space-y-2">
            {payment.submissions.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold">
                    {s.payment_method === "CASH" ? "Cash Receipt" : `${s.mobile_money_provider}`}
                    {s.payer_phone && (
                      <span className="ml-1.5 font-mono text-neutral-700 dark:text-zinc-200">
                        · {s.payer_phone}
                      </span>
                    )}
                    {s.transaction_reference && (
                      <span className="ml-1.5 font-mono text-neutral-500">
                        (Ref {s.transaction_reference})
                      </span>
                    )}
                    <span className="ml-2 font-bold tabular-nums">{formatPrice(s.amount_tzs)}</span>
                  </p>
                  <p className="text-[10px] text-neutral-500">
                    {fmtTime(s.created_at)}
                    {s.review_notes ? ` · ${s.review_notes}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {s.has_evidence && (
                    <button
                      type="button"
                      onClick={() => setEvidenceSub(s)}
                      className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-2.5 py-0.5 text-[10px] font-semibold dark:border-zinc-700 cursor-pointer"
                    >
                      <Eye className="h-3 w-3" /> Evidence
                    </button>
                  )}
                  <span className="rounded-full bg-neutral-200/70 px-2 py-0.5 text-[10px] font-bold dark:bg-zinc-800">
                    {s.status.replace(/_/g, " ")}
                  </span>
                </div>
              </div>
            ))}

            {payment.adjustments.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-neutral-300 px-3.5 py-2.5 text-[11px] dark:border-zinc-700"
              >
                <div>
                  <span className="font-bold uppercase">{a.kind.replace(/_/g, " ")}</span>
                  <span className="mx-1.5 text-neutral-400">·</span>
                  <span>{a.reason}</span>
                  <p className="text-[10px] text-neutral-400">
                    By {a.created_by_name} · {fmtTime(a.created_at)}
                    {a.reference ? ` · Ref ${a.reference}` : ""}
                  </p>
                </div>
                <span className="font-mono font-bold tabular-nums">{formatPrice(a.amount_tzs)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Owner Confirmation / Rejection / Evidence / Adjustment Modals */}
      <ConfirmPaymentModal
        payment={confirmSub ? payment : null}
        submission={confirmSub && confirmSub !== "CASH" ? confirmSub : null}
        onClose={() => setConfirmSub(null)}
        onConfirmed={(u) => {
          setPayment(u);
          onPaymentChanged?.(u);
          showToast(
            u.payment_status === "OWNER_CONFIRMED"
              ? "Payment confirmed — verifiable digital receipt generated."
              : "Partial payment confirmed & logged."
          );
        }}
      />

      <RejectPaymentModal
        payment={rejectSub ? payment : null}
        submission={rejectSub}
        onClose={() => setRejectSub(null)}
        onRejected={(u) => {
          setPayment(u);
          onPaymentChanged?.(u);
          showToast("Payment submission rejected — renter notified to resubmit.");
        }}
      />

      <EvidencePreviewModal submission={evidenceSub} onClose={() => setEvidenceSub(null)} />

      <PaymentAdjustmentModal
        payment={adjustOpen ? payment : null}
        portalRole={portalRole}
        onClose={() => setAdjustOpen(false)}
        onRecorded={(u) => {
          setPayment(u);
          onPaymentChanged?.(u);
          showToast("Audited payment ledger entry recorded.");
        }}
      />
    </section>
  );
}
