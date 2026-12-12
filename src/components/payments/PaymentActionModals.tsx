"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { apiFetch, BookingPaymentDetail, getApiUrl, PaymentSubmission } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";

/* ============================================================================
   1. MANDATORY PRE-CONFIRMATION DIALOG (Mobile Money OR Physical Cash)
   ============================================================================ */
interface ConfirmPaymentModalProps {
  payment: BookingPaymentDetail | null;
  submission?: PaymentSubmission | null;
  onClose: () => void;
  onConfirmed: (updated: BookingPaymentDetail) => void;
}

export function ConfirmPaymentModal({
  payment,
  submission,
  onClose,
  onConfirmed,
}: ConfirmPaymentModalProps) {
  const { token } = useAuth();
  const { formatPrice } = useCurrency();

  const [amount, setAmount] = useState<number>(0);
  const [allowPartial, setAllowPartial] = useState(false);
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [notes, setNotes] = useState("");
  const [verifiedAck, setVerifiedAck] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const paymentId = payment?.id;
  const submissionId = submission?.id;
  useEffect(() => {
    if (!payment) return;
    setAmount(submission?.amount_tzs || payment.remaining_tzs || payment.amount_due_tzs);
    setAllowPartial(false);
    setAdjustmentReason("");
    setNotes("");
    setVerifiedAck(false);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentId, submissionId]);

  if (!payment) return null;

  const isCash = payment.payment_method === "CASH";
  const newTotal = payment.amount_paid_tzs + (Number(amount) || 0);
  const isPartial = newTotal < payment.amount_due_tzs;
  const isOverpay = newTotal > payment.amount_due_tzs;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);

    if (!verifiedAck) {
      setError(
        isCash
          ? "Please confirm that you have physically counted and received the cash."
          : "Please confirm that you checked your actual mobile money transaction history."
      );
      return;
    }
    if (isPartial && !allowPartial) {
      setError("Amount is less than remaining balance. Tick 'Record as Partial Payment' to continue.");
      return;
    }
    if (isOverpay && adjustmentReason.trim().length < 5) {
      setError("Please explain why the received amount exceeds the required booking total.");
      return;
    }

    setSubmitting(true);
    try {
      const updated = await apiFetch<BookingPaymentDetail>(
        `/api/payments/bookings/${payment.booking_id}/confirm`,
        {
          method: "POST",
          body: JSON.stringify({
            submission_id: submission?.id || undefined,
            amount_received_tzs: Number(amount),
            allow_partial: allowPartial,
            adjustment_reason: adjustmentReason.trim() || undefined,
            notes: notes.trim() || undefined,
          }),
        },
        token
      );
      onConfirmed(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm payment");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 backdrop-blur-md sm:p-4">
      <form
        onSubmit={handleConfirm}
        className="rv-surface flex max-h-[82dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl sm:max-h-[88vh] sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-200 px-4 py-3.5 dark:border-zinc-800 sm:px-6">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-600 dark:text-emerald-400">
              Owner Receipt Verification
            </p>
            <h3 className="font-display text-base font-bold">
              {isCash ? "Confirm Physical Cash Received" : "Confirm Mobile Money Received"}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          {/* Mandatory Pre-Confirmation Summary (Section 5) */}
          <div className="space-y-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex justify-between">
              <span className="text-neutral-500">Booking Reference</span>
              <strong className="font-mono">{payment.booking_ref}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Renter</span>
              <strong>{payment.renter_name || "Renter"}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Payment Method</span>
              <strong>
                {isCash ? "Cash (Direct to Owner)" : `Mobile Money · ${submission?.mobile_money_provider || payment.mobile_money_provider || "M-Pesa"}`}
              </strong>
            </div>
            {submission?.payer_phone && (
              <div className="flex justify-between">
                <span className="text-neutral-500">Renter Sending Phone</span>
                <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                  {submission.payer_phone}
                </strong>
              </div>
            )}
            {submission?.transaction_reference && (
              <div className="flex justify-between">
                <span className="text-neutral-500">Transaction Reference</span>
                <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                  {submission.transaction_reference}
                </strong>
              </div>
            )}
            <div className="flex justify-between border-t border-neutral-200 pt-2 dark:border-zinc-800">
              <span className="text-neutral-500">Remaining Balance Required</span>
              <strong className="font-display text-sm tabular-nums">{formatPrice(payment.remaining_tzs)}</strong>
            </div>
          </div>

          <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
            Amount Actually Received (TZS) *
            <input
              type="number"
              required
              min={1}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 font-mono text-sm font-bold text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>

          {isPartial && (
            <label className="flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 cursor-pointer">
              <input
                type="checkbox"
                checked={allowPartial}
                onChange={(e) => setAllowPartial(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#0A0A0A]"
              />
              <span>
                <strong>Record as Partial Payment</strong> — Remaining balance of{" "}
                <strong>{formatPrice(payment.amount_due_tzs - newTotal)}</strong> will stay due until fully confirmed.
              </span>
            </label>
          )}

          {isOverpay && (
            <label className="block text-xs font-semibold text-amber-700 dark:text-amber-300">
              Approved Adjustment Reason (Amount exceeds booking total) *
              <input
                required
                value={adjustmentReason}
                onChange={(e) => setAdjustmentReason(e.target.value)}
                placeholder="e.g., Extra deposit agreed / airport transfer add-on"
                className="mt-1 h-10 w-full rounded-xl border border-amber-300 bg-amber-50/50 px-3 text-xs text-[#0A0A0A] dark:border-amber-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>
          )}

          <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
            Confirmation Notes (optional)
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isCash ? "e.g., Received in person at Masaki office" : "e.g., Verified in M-Pesa statement"}
              className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>

          <label className="flex items-start gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900 cursor-pointer">
            <input
              type="checkbox"
              checked={verifiedAck}
              onChange={(e) => setVerifiedAck(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#0A0A0A]"
            />
            <span>
              {isCash
                ? "I confirm that I have physically received the cash amount entered above. This creates an immutable payment record and issues an official receipt (without starting the rental countdown)."
                : "I checked my actual mobile money statement (not just a screenshot) and confirm the funds have settled in my account. This record cannot be silently deleted."}
            </span>
          </label>

          {error && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-neutral-200 px-4 py-3 dark:border-zinc-800 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            Confirm Receipt
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
   2. REJECT PAYMENT SUBMISSION MODAL
   ============================================================================ */
interface RejectPaymentModalProps {
  payment: BookingPaymentDetail | null;
  submission?: PaymentSubmission | null;
  onClose: () => void;
  onRejected: (updated: BookingPaymentDetail) => void;
}

export function RejectPaymentModal({
  payment,
  submission,
  onClose,
  onRejected,
}: RejectPaymentModalProps) {
  const { token } = useAuth();
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rejectPayId = payment?.id;
  const rejectSubId = submission?.id;
  useEffect(() => {
    setReason("");
    setError(null);
  }, [rejectPayId, rejectSubId]);

  if (!payment) return null;

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || reason.trim().length < 5) {
      setError("Please provide a clear reason (at least 5 characters) for rejecting this payment.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const updated = await apiFetch<BookingPaymentDetail>(
        `/api/payments/bookings/${payment.booking_id}/reject`,
        {
          method: "POST",
          body: JSON.stringify({
            submission_id: submission?.id || undefined,
            reason: reason.trim(),
          }),
        },
        token
      );
      onRejected(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reject payment");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 backdrop-blur-md sm:p-4">
      <form
        onSubmit={handleReject}
        className="rv-surface flex max-h-[80dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border shadow-2xl sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-200 px-4 py-3.5 dark:border-zinc-800 sm:px-6">
          <h3 className="font-display text-base font-bold text-red-600">Reject Payment Submission</h3>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-neutral-400 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          <p className="text-xs text-neutral-500">
            Rejecting mobile money submission from{" "}
            <strong className="font-mono text-[#0A0A0A] dark:text-white">
              {submission?.payer_phone || submission?.transaction_reference || "renter"}
            </strong>{" "}
            for booking <strong className="font-mono">{payment.booking_ref}</strong> notifies the renter immediately by email and app so they can verify and resubmit.
          </p>
          <textarea
            required
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Payment from this number not found in my M-Pesa statement / Wrong amount received..."
            className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs outline-none focus:border-red-500 dark:border-zinc-800 dark:bg-zinc-900"
          />
          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-neutral-200 px-4 py-3 dark:border-zinc-800 sm:px-6">
          <button type="button" onClick={onClose} className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40 cursor-pointer"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
            Reject Payment
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
   3. SECURE PAYMENT EVIDENCE VIEWER MODAL (Authenticated Blob Fetch)
   ============================================================================ */
interface EvidencePreviewModalProps {
  submission: PaymentSubmission | null;
  onClose: () => void;
}

export function EvidencePreviewModal({ submission, onClose }: EvidencePreviewModalProps) {
  const { token } = useAuth();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const evSubId = submission?.id;
  useEffect(() => {
    if (!evSubId || !token) return;
    let alive = true;
    let objectUrl: string | null = null;
    setLoading(true);
    setError(null);
    fetch(`${getApiUrl()}/api/payments/evidence/${evSubId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Unable to load payment evidence");
        return res.blob();
      })
      .then((blob) => {
        if (!alive) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : "Failed to load evidence");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [evSubId, token]);

  if (!submission) return null;

  const isPdf = (submission.evidence_mime || "").includes("pdf");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 backdrop-blur-md sm:p-6">
      <div className="rv-surface flex max-h-[82dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl sm:max-h-[88vh] sm:rounded-3xl">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3 dark:border-zinc-800 sm:px-6">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Supporting Evidence (Not Independent Proof)
            </p>
            <p className="truncate text-xs font-bold">
              {submission.evidence_filename || "Payment Evidence"} ·{" "}
              {submission.payer_phone || submission.transaction_reference || "—"}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {blobUrl && (
              <a
                href={blobUrl}
                download={submission.evidence_filename || "payment-evidence"}
                className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 text-[11px] font-semibold dark:border-zinc-700"
              >
                <Download className="h-3 w-3" /> Save
              </a>
            )}
            <button type="button" onClick={onClose} className="rounded-full p-1.5 text-neutral-400 cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 text-center">
          {loading ? (
            <div className="flex h-48 items-center justify-center text-xs text-neutral-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading encrypted evidence…
            </div>
          ) : error ? (
            <p className="py-12 text-xs text-red-600">{error}</p>
          ) : blobUrl ? (
            isPdf ? (
              <div className="space-y-3 py-8">
                <FileText className="mx-auto h-10 w-10 text-neutral-400" />
                <p className="text-xs font-semibold">{submission.evidence_filename}</p>
                <a
                  href={blobUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                >
                  Open PDF Document
                </a>
              </div>
            ) : (
              <img
                src={blobUrl}
                alt={submission.evidence_filename || "Payment evidence"}
                className="mx-auto max-h-[60dvh] rounded-xl object-contain"
              />
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. IMMUTABLE ADJUSTMENT / REFUND / DISPUTE MODAL
   ============================================================================ */
interface PaymentAdjustmentModalProps {
  payment: BookingPaymentDetail | null;
  portalRole: "owner" | "renter";
  onClose: () => void;
  onRecorded: (updated: BookingPaymentDetail) => void;
}

export function PaymentAdjustmentModal({
  payment,
  portalRole,
  onClose,
  onRecorded,
}: PaymentAdjustmentModalProps) {
  const { token } = useAuth();
  const [kind, setKind] = useState<"REFUND" | "REVERSAL" | "ADJUSTMENT" | "DISPUTE">(
    portalRole === "renter" ? "DISPUTE" : "REFUND"
  );
  const [amount, setAmount] = useState<number>(0);
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const adjPayId = payment?.id;
  useEffect(() => {
    if (!payment) return;
    setKind(portalRole === "renter" ? "DISPUTE" : "REFUND");
    setAmount(payment.amount_paid_tzs || 0);
    setReference("");
    setReason("");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adjPayId, portalRole]);

  if (!payment) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setError(null);
    try {
      const updated = await apiFetch<BookingPaymentDetail>(
        `/api/payments/bookings/${payment.booking_id}/adjustments`,
        {
          method: "POST",
          body: JSON.stringify({
            kind,
            amount_tzs: Number(amount) || 0,
            reason: reason.trim(),
            reference: reference.trim() || undefined,
          }),
        },
        token
      );
      onRecorded(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record ledger adjustment");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 backdrop-blur-md sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="rv-surface flex max-h-[80dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border shadow-2xl sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-200 px-4 py-3.5 dark:border-zinc-800 sm:px-6">
          <div className="flex items-center gap-2">
            {portalRole === "renter" ? (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            <h3 className="font-display text-base font-bold">
              {portalRole === "renter" ? "Open Payment Dispute" : "Record Refund / Adjustment"}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-neutral-400 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          <p className="text-[11px] text-neutral-500">
            Confirmed payment records are immutable. This creates an audited adjustment entry linked to booking{" "}
            <strong className="font-mono">{payment.booking_ref}</strong>.
          </p>

          {portalRole === "owner" && (
            <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
              Ledger Action
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as "REFUND" | "REVERSAL" | "ADJUSTMENT" | "DISPUTE")}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
              >
                <option value="REFUND">Refund to Renter</option>
                <option value="REVERSAL">Correction / Reversal Entry</option>
                <option value="ADJUSTMENT">Approved Balance Adjustment</option>
                <option value="DISPUTE">Flag Under Dispute</option>
              </select>
            </label>
          )}

          <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
            Amount (TZS)
            <input
              type="number"
              min={0}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
          </label>

          <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
            Refund / Reversal Reference (optional)
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g., M-Pesa refund ref"
              className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
          </label>

          <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
            Reason *
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the refund, correction, or dispute clearly..."
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
          </label>

          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-neutral-200 px-4 py-3 dark:border-zinc-800 sm:px-6">
          <button type="button" onClick={onClose} className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Record Entry
          </button>
        </div>
      </form>
    </div>
  );
}
