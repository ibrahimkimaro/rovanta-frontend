"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface DriverReceiptVerifyPayload {
  valid: boolean;
  service: string;
  receipt_number: string;
  booking_ref: string;
  booking_type: string;
  customer_masked_name: string;
  driver_name: string;
  route: string;
  amount_received_tzs: number;
  currency: string;
  payment_method: string;
  confirmed_at?: string | null;
  confirmed_by_name?: string | null;
  statement: string;
}

export default function VerifyDriverReceiptPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";
  const [data, setData] = useState<DriverReceiptVerifyPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    apiFetch<DriverReceiptVerifyPayload>(`/api/driver-bookings/receipts/verify/${encodeURIComponent(token)}`)
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : "Invalid receipt token"))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] p-4 text-[#0A0A0A] dark:bg-[#09090B] dark:text-white">
      <div className="rv-surface w-full max-w-md rounded-3xl border p-6 shadow-xl space-y-5">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-4 dark:border-zinc-800">
          <div>
            <p className="font-display text-lg font-bold tracking-tight">MyRydeLink</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Pro Driver Receipt Verification
            </p>
          </div>
          <ShieldCheck className="h-6 w-6 text-emerald-600" />
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs text-neutral-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Verifying receipt…
          </div>
        ) : error || !data ? (
          <div className="space-y-2 py-6 text-center">
            <XCircle className="mx-auto h-10 w-10 text-red-500" />
            <p className="font-display text-base font-bold">Receipt Not Verified</p>
            <p className="text-xs text-neutral-500">{error || "Invalid or unrecognized receipt verification code."}</p>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 px-4 py-3 font-bold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>Authentic MyRydeLink Pro Driver Receipt</span>
            </div>

            <div className="space-y-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex justify-between">
                <span className="text-neutral-500">Receipt No.</span>
                <strong className="font-mono">{data.receipt_number}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Booking Ref</span>
                <strong className="font-mono">{data.booking_ref}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Customer</span>
                <strong>{data.customer_masked_name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Verified Driver</span>
                <strong>{data.driver_name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Route</span>
                <strong>{data.route}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Payment Method</span>
                <strong>{data.payment_method}</strong>
              </div>
              <div className="flex justify-between border-t border-neutral-200 pt-2 text-sm font-bold dark:border-zinc-800">
                <span>Amount Confirmed</span>
                <span className="font-display tabular-nums">TZS {data.amount_received_tzs.toLocaleString()}</span>
              </div>
            </div>

            <p className="text-[11px] text-neutral-500">{data.statement}</p>
          </div>
        )}

        <div className="pt-2 text-center">
          <Link href="/" className="text-xs font-semibold underline text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white">
            Return to MyRydeLink
          </Link>
        </div>
      </div>
    </div>
  );
}
