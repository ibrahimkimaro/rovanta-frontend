"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { apiFetch, PublicReceiptVerify } from "@/lib/api";

function fmtDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PublicReceiptVerificationPage() {
  const params = useParams();
  const token = String(params?.token || "");

  const [receipt, setReceipt] = useState<PublicReceiptVerify | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    apiFetch<PublicReceiptVerify>(`/api/payments/receipts/verify/${encodeURIComponent(token)}`)
      .then((res) => setReceipt(res))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="rv-page flex min-h-screen flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-lg">
        {/* Brand Header */}
        <div className="mb-5 flex items-center justify-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0A0A0A] font-display text-sm font-extrabold text-white dark:bg-white dark:text-[#0A0A0A]">
            R
          </span>
          <span className="font-display text-base font-bold tracking-tight">MyRydeLink</span>
          <span className="rounded-full border border-neutral-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:border-zinc-800">
            Receipt Verification
          </span>
        </div>

        {loading ? (
          <div className="rv-surface flex flex-col items-center justify-center rounded-3xl border p-12 text-xs text-neutral-500 shadow-sm">
            <Loader2 className="mb-2.5 h-6 w-6 animate-spin" />
            Verifying receipt authenticity…
          </div>
        ) : notFound || !receipt ? (
          <div className="rv-surface rounded-3xl border p-8 text-center shadow-sm">
            <XCircle className="mx-auto h-10 w-10 text-red-500" />
            <h1 className="mt-3 font-display text-lg font-bold">Receipt Not Found</h1>
            <p className="mt-1 text-xs text-neutral-500">
              This verification link does not match any confirmed MyRydeLink payment receipt.
            </p>
          </div>
        ) : (
          <div className="rv-surface overflow-hidden rounded-3xl border shadow-xl">
            <div className="bg-[#0A0A0A] px-6 py-5 text-white dark:border-b dark:border-zinc-800 dark:bg-[#09090B]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {receipt.valid ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-amber-400" />
                  )}
                  <h1 className="font-display text-base font-bold">
                    {receipt.valid ? "Verified MyRydeLink Receipt" : `Receipt Status: ${receipt.status}`}
                  </h1>
                </div>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase">
                  {receipt.status}
                </span>
              </div>
              <p className="mt-2 text-xs text-zinc-300">{receipt.statement}</p>
            </div>

            <div className="space-y-4 p-6">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-center dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                  Amount Confirmed Received
                </p>
                <p className="mt-1 font-display text-3xl font-extrabold tabular-nums">
                  {receipt.currency} {receipt.amount_received_tzs.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  {receipt.payment_method === "CASH"
                    ? "Cash Paid Directly to Owner"
                    : `Mobile Money (${receipt.mobile_money_provider || "Direct"})`}
                </p>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-4 border-b border-neutral-100 pb-2 dark:border-zinc-800">
                  <span className="text-neutral-500">Receipt Number</span>
                  <strong className="font-mono">{receipt.receipt_number}</strong>
                </div>
                <div className="flex justify-between gap-4 border-b border-neutral-100 pb-2 dark:border-zinc-800">
                  <span className="text-neutral-500">Booking Reference</span>
                  <strong className="font-mono">{receipt.booking_ref}</strong>
                </div>
                <div className="flex justify-between gap-4 border-b border-neutral-100 pb-2 dark:border-zinc-800">
                  <span className="text-neutral-500">Vehicle</span>
                  <strong className="text-right">{receipt.vehicle_summary}</strong>
                </div>
                <div className="flex justify-between gap-4 border-b border-neutral-100 pb-2 dark:border-zinc-800">
                  <span className="text-neutral-500">Vehicle Owner</span>
                  <strong className="text-right">{receipt.owner_name}</strong>
                </div>
                <div className="flex justify-between gap-4 border-b border-neutral-100 pb-2 dark:border-zinc-800">
                  <span className="text-neutral-500">Renter (Masked)</span>
                  <strong>{receipt.renter_masked_name}</strong>
                </div>
                {receipt.transaction_reference_masked && (
                  <div className="flex justify-between gap-4 border-b border-neutral-100 pb-2 dark:border-zinc-800">
                    <span className="text-neutral-500">Transaction Ref (Masked)</span>
                    <strong className="font-mono">{receipt.transaction_reference_masked}</strong>
                  </div>
                )}
                <div className="flex justify-between gap-4 border-b border-neutral-100 pb-2 dark:border-zinc-800">
                  <span className="text-neutral-500">Confirmed By</span>
                  <strong>{receipt.confirmed_by_name}</strong>
                </div>
                <div className="flex justify-between gap-4 border-b border-neutral-100 pb-2 dark:border-zinc-800">
                  <span className="text-neutral-500">Confirmed At</span>
                  <span>{fmtDateTime(receipt.confirmed_at)}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-neutral-500">Receipt Generated</span>
                  <span>{fmtDateTime(receipt.generated_at)}</span>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-[11px] text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  Sensitive personal and payment account details are masked for privacy. MyRydeLink records owner confirmations and does not hold customer funds directly.
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
