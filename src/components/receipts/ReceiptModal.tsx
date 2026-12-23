"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  Download,
  FileSignature,
  Printer,
  Share2,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { Booking, DigitalReceipt, getApiUrl } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import { QrCodeSvg } from "./QrCodeSvg";
import { useAuth } from "@/lib/auth";

interface ReceiptModalProps {
  booking: Booking | null;
  digitalReceipt?: DigitalReceipt | null;
  onClose: () => void;
}

const OWNER_CONFIRMED_STATEMENT =
  "Payment received and confirmed by the vehicle owner through MyRydeLink.";

function formatReceiptDate(iso?: string | null): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return "—";
  return (
    d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) +
    ", " +
    d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
  );
}

function countDays(start: string, end: string): number {
  const diff = Math.round((new Date(end).getTime() - new Date(start).getTime()) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 1;
}

export function ReceiptModal({ booking, digitalReceipt, onClose }: ReceiptModalProps) {
  const { formatPrice } = useCurrency();
  const { token } = useAuth();
  const [toast, setToast] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const meta = useMemo(() => {
    if (!booking) return null;
    const isPaid =
      Boolean(digitalReceipt) ||
      ["OWNER_CONFIRMED", "VERIFIED"].includes(booking.payment_status || "") ||
      ["READY_FOR_HANDOVER", "ACTIVE", "COMPLETED"].includes(booking.status);
    const isDualSigned = Boolean(booking.owner_signed_at && booking.renter_signed_at);
    const isOfficial = isPaid;
    const isCancelled = booking.status === "CANCELLED" || booking.payment_status === "DISPUTED";
    const days = countDays(booking.start_date, booking.end_date);
    const receiptNo =
      digitalReceipt?.receipt_number || booking.receipt_number || `PROFORMA-${booking.booking_ref.replace("RVT-", "")}`;
    const txRef =
      digitalReceipt?.transaction_reference ||
      booking.transaction_ref ||
      (digitalReceipt?.payment_method === "CASH" || booking.payment_method === "Cash" ? "DIRECT CASH" : "PENDING");
    const voucherNo =
      booking.voucher_no || booking.corporate_lpo_ref || `RVT${booking.booking_ref.replace("RVT-", "")}`;
    const verificationToken = digitalReceipt?.verification_token || booking.receipt_verification_token || null;
    const origin = typeof window !== "undefined" ? window.location.origin : "https://rovanta.tz";
    const verifyUrl = verificationToken ? `${origin}/verify/receipt/${verificationToken}` : null;
    const qrPayload =
      verifyUrl || `MyRydeLink|${booking.booking_ref}|${receiptNo}|${booking.total_amount_tzs}|${txRef}`;
    const amountReceived = digitalReceipt?.amount_received_tzs ?? booking.total_amount_tzs;
    const confirmedBy = digitalReceipt?.confirmed_by_name || booking.owner_name || "Vehicle Owner";
    const confirmedAt = digitalReceipt?.confirmed_at || booking.paid_at;
    const generatedAt = digitalReceipt?.generated_at || booking.paid_at || booking.created_at;
    const statement = digitalReceipt?.statement || OWNER_CONFIRMED_STATEMENT;
    const paymentMethodLabel =
      digitalReceipt?.payment_method === "CASH" || booking.payment_method === "Cash"
        ? "Cash (Direct to Owner)"
        : `Mobile Money · ${digitalReceipt?.mobile_money_provider || booking.payment_method}`;
    return {
      isPaid,
      isDualSigned,
      isOfficial,
      isCancelled,
      days,
      receiptNo,
      txRef,
      voucherNo,
      verificationToken,
      verifyUrl,
      qrPayload,
      amountReceived,
      confirmedBy,
      confirmedAt,
      generatedAt,
      statement,
      paymentMethodLabel,
    };
  }, [booking, digitalReceipt]);

  if (!booking || !meta) return null;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const handleShare = async () => {
    const summary = [
      `MyRydeLink ${meta.isOfficial ? "Digital Payment Receipt" : "Booking Summary"} (${booking.booking_ref})`,
      meta.statement,
      `Amount Received: TZS ${meta.amountReceived.toLocaleString()}`,
      `Vehicle: ${booking.vehicle_title || "Verified Vehicle"}`,
      `Dates: ${booking.start_date} to ${booking.end_date}`,
      `Payment Method: ${meta.paymentMethodLabel}`,
      `Receipt No: ${meta.receiptNo}`,
      `Transaction Ref: ${meta.txRef}`,
      `Confirmed By: ${meta.confirmedBy}`,
      meta.verifyUrl ? `Verify Receipt: ${meta.verifyUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: `MyRydeLink Receipt ${booking.booking_ref}`, text: summary });
        showToast("Receipt shared");
        return;
      }
      await navigator.clipboard.writeText(summary);
      showToast("Receipt copied to clipboard");
    } catch {
      showToast("Receipt details ready");
    }
  };

  const handleDownloadPdf = async () => {
    if (!booking) return;
    if (!token) {
      showToast("Sign in to download the private receipt PDF.");
      return;
    }
    setDownloadingPdf(true);
    try {
      const response = await fetch(
        `${getApiUrl()}/api/payments/receipts/${booking.id}/file`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }
      );
      if (!response.ok) {
        let detail = `Request failed (${response.status})`;
        try {
          const payload = await response.json();
          detail = payload.detail || detail;
        } catch {
          // Non-JSON errors use the status message above.
        }
        throw new Error(detail);
      }
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `payment-receipt-${booking.booking_ref}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not download receipt PDF.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleSavePng = () => {
    try {
      const canvas = document.createElement("canvas");
      const w = 960;
      const h = 1140;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        window.print();
        return;
      }

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = "#0A0A0A";
      ctx.fillRect(0, 0, w, 140);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 30px sans-serif";
      ctx.fillText("MyRydeLink", 56, 68);
      ctx.font = "15px sans-serif";
      ctx.fillStyle = "#A1A1AA";
      ctx.fillText(
        meta.isOfficial
          ? "OFFICIAL DUAL-SIGNED RENTAL RECEIPT · TANZANIA"
          : "RENTAL SETTLEMENT RECEIPT · TANZANIA",
        56,
        102
      );

      ctx.fillStyle = meta.isPaid ? "#10B981" : "#F59E0B";
      ctx.fillRect(w - 250, 46, 194, 44);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText(meta.isOfficial ? "CONFIRMED & SIGNED" : booking.status, w - 234, 74);

      ctx.fillStyle = "#71717A";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText("TOTAL SETTLEMENT AMOUNT", 56, 208);
      ctx.fillStyle = "#0A0A0A";
      ctx.font = "bold 54px sans-serif";
      ctx.fillText(formatPrice(booking.total_amount_tzs), 56, 272);
      ctx.fillStyle = "#52525B";
      ctx.font = "18px sans-serif";
      ctx.fillText(
        `${booking.vehicle_title || "Vehicle"} · ${meta.days} Day(s) · ${booking.rental_mode.replace("_", " ")}`,
        56,
        312
      );

      ctx.strokeStyle = "#E4E4E7";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(56, 348);
      ctx.lineTo(w - 56, 348);
      ctx.stroke();

      const rows: [string, string][] = [
        ["Booking Ref", booking.booking_ref],
        ["Renter Account", (booking.renter_name || "VERIFIED RENTER").toUpperCase()],
        ["Fleet Operator", booking.owner_name || "MyRydeLink Fleet"],
        ["Payment Rail", `${booking.payment_method}${booking.corporate_lpo_ref ? ` · ${booking.corporate_lpo_ref}` : ""}`],
        ["Route & Dates", `${booking.pickup_city} → ${booking.dropoff_city} (${booking.start_date} – ${booking.end_date})`],
        ["Security Deposit", `${formatPrice(booking.deposit_tzs)} (${booking.deposit_status || "HELD"})`],
        ["Recorded On", formatReceiptDate(booking.paid_at || booking.created_at)],
      ];

      let y = 402;
      for (const [k, v] of rows) {
        ctx.fillStyle = "#71717A";
        ctx.font = "18px sans-serif";
        ctx.fillText(k, 56, y);
        ctx.fillStyle = "#0A0A0A";
        ctx.font = "bold 18px sans-serif";
        const tw = ctx.measureText(v).width;
        ctx.fillText(v, Math.max(300, w - 56 - tw), y);
        y += 52;
      }

      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(56, y + 12);
      ctx.lineTo(w - 56, y + 12);
      ctx.stroke();
      ctx.setLineDash([]);

      const refs: [string, string][] = [
        ["RECEIPT NO.", meta.receiptNo],
        ["TRANSACTION REF", meta.txRef],
        ["VOUCHER / LPO NO.", meta.voucherNo],
        ["AGREEMENT HASH", booking.agreement_hash ? booking.agreement_hash.slice(0, 26).toUpperCase() : "PENDING DUAL SIGNATURE"],
      ];
      let ry = y + 60;
      for (const [rk, rv] of refs) {
        ctx.fillStyle = "#71717A";
        ctx.font = "bold 13px monospace";
        ctx.fillText(rk, 56, ry);
        ctx.fillStyle = "#0A0A0A";
        ctx.font = "bold 18px monospace";
        ctx.fillText(rv, 56, ry + 24);
        ry += 56;
      }

      ctx.fillStyle = "#F4F4F5";
      ctx.fillRect(56, h - 110, w - 112, 62);
      ctx.fillStyle = "#27272A";
      ctx.font = "15px sans-serif";
      ctx.fillText(meta.statement, 76, h - 73);

      const link = document.createElement("a");
      link.download = `MyRydeLink-Receipt-${booking.booking_ref}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      showToast("Receipt saved as PNG");
    } catch {
      window.print();
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 backdrop-blur-md md:p-6">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.97 }}
          transition={{ duration: 0.2 }}
          className="rv-surface flex max-h-[82dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl md:max-h-[88vh] md:rounded-3xl"
        >
          {/* Executive Monochrome Header (Matches MyRydeLink System Theme) */}
          <div className="flex shrink-0 items-center justify-between gap-3 bg-[#0A0A0A] px-4 py-3 text-white dark:border-b dark:border-zinc-800 dark:bg-[#09090B] md:px-7 md:py-5">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white font-display text-sm font-extrabold text-[#0A0A0A]">
                R
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base font-bold tracking-tight">
                    {meta.isOfficial
                      ? "Official Settlement Receipt"
                      : meta.isPaid
                      ? "Payment Confirmed Receipt"
                      : "Pro-Forma Booking Receipt"}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      meta.isCancelled
                        ? "bg-red-500/20 text-red-300"
                        : meta.isOfficial
                        ? "bg-emerald-500/20 text-emerald-300"
                        : meta.isPaid
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-amber-500/20 text-amber-300"
                    }`}
                  >
                    {meta.isCancelled ? (
                      <XCircle className="h-3 w-3" />
                    ) : meta.isPaid ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {meta.isOfficial ? "Signed & Paid" : booking.status.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  MyRydeLink Mobility Tanzania · Ref <span className="font-mono text-zinc-200">{booking.booking_ref}</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="no-print flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Responsive 2-Column Desktop / Stacked Mobile Body */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 md:p-7">
            {/* Mandatory Marketplace Disclosure / Gate Notice */}
            {meta.isPaid ? (
              <div className="mb-5 flex items-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{meta.statement}</span>
              </div>
            ) : !meta.isCancelled ? (
              <div className="mb-5 flex items-center gap-2.5 rounded-2xl border border-amber-300/60 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <Clock className="h-4 w-4 shrink-0" />
                <span>
                  Pro-forma booking summary: An official verifiable digital receipt is generated automatically once the vehicle owner confirms receipt of mobile money or physical cash.
                </span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              {/* LEFT COLUMN (Desktop 7/12): Amount, Details, Breakdown & Signatures */}
              <div className="space-y-5 md:col-span-7">
                {/* Hero Amount Card */}
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                    Total Rental Settlement
                  </p>
                  <p className="mt-1 font-display text-3xl font-extrabold tracking-tight tabular-nums">
                    {formatPrice(booking.total_amount_tzs)}
                  </p>
                  <p className="mt-1 text-xs font-medium text-neutral-500 dark:text-zinc-400">
                    {booking.vehicle_title || "Verified Vehicle"}
                    {booking.vehicle_plate ? ` (${booking.vehicle_plate})` : ""} · {meta.days}d ·{" "}
                    {booking.rental_mode === "chauffeur" ? "Chauffeur" : "Self-Drive"}
                  </p>
                </div>

                {/* Key-Value Table */}
                <div className="divide-y divide-neutral-100 rounded-2xl border border-neutral-200 px-4 text-xs dark:divide-zinc-800 dark:border-zinc-800">
                  {[
                    ["Renter", (booking.renter_name || "Verified Renter").toUpperCase()],
                    ["Vehicle Owner", booking.owner_name || "MyRydeLink Verified Fleet"],
                    ["Payment Method", meta.paymentMethodLabel],
                    ["Confirmed By", meta.isPaid ? meta.confirmedBy : "Awaiting Owner Confirmation"],
                    ["Confirmed At", meta.confirmedAt ? formatReceiptDate(meta.confirmedAt) : "Pending"],
                    ["Receipt Generated", formatReceiptDate(meta.generatedAt)],
                    ["Route & Dates", `${booking.pickup_city} → ${booking.dropoff_city} (${booking.start_date} – ${booking.end_date})`],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-4 py-2.5">
                      <span className="text-neutral-500 dark:text-zinc-400">{k}</span>
                      <span className="text-right font-semibold">{v}</span>
                    </div>
                  ))}
                </div>

                {/* Fare & Deposit Breakdown */}
                <div className="rounded-2xl border border-neutral-200 p-4 text-xs space-y-2 dark:border-zinc-800">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Itemized Fare &amp; Deposit Custody
                  </p>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Base rental ({meta.days} days)</span>
                    <span className="font-semibold tabular-nums">{formatPrice(booking.base_amount_tzs)}</span>
                  </div>
                  {booking.addons_amount_tzs > 0 && (
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Trip &amp; safari add-ons</span>
                      <span className="font-semibold tabular-nums">{formatPrice(booking.addons_amount_tzs)}</span>
                    </div>
                  )}
                  {booking.one_way_fee_tzs > 0 && (
                    <div className="flex justify-between">
                      <span className="text-neutral-500">One-way relocation fee</span>
                      <span className="font-semibold tabular-nums">{formatPrice(booking.one_way_fee_tzs)}</span>
                    </div>
                  )}
                  {(booking.invoice_items || []).map((item, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span className="text-neutral-500">{item.label}</span>
                      <span className="font-semibold tabular-nums">{formatPrice(item.amount_tzs)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-neutral-200 pt-2 dark:border-zinc-800">
                    <span className="font-medium">
                      Security Deposit{" "}
                      <span className="ml-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        {booking.deposit_status || "HELD"}
                      </span>
                    </span>
                    <span className="font-bold tabular-nums">{formatPrice(booking.deposit_tzs)}</span>
                  </div>
                </div>

                {/* Digital Signatures Block */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-neutral-200 p-3 dark:border-zinc-800">
                    <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      <FileSignature className="h-3 w-3" /> Owner Signature
                    </p>
                    {booking.owner_signature_data ? (
                      <img
                        src={booking.owner_signature_data}
                        alt="Owner signature"
                        className="mt-2 h-12 w-full rounded-lg bg-white object-contain p-1"
                      />
                    ) : (
                      <p className="mt-3 text-xs font-semibold">
                        {booking.owner_signed_at ? booking.owner_name || "Signed" : "Pending"}
                      </p>
                    )}
                    <p className="mt-1 text-[10px] text-neutral-500">
                      {booking.owner_signed_at
                        ? `Verified (${booking.owner_signature_method || "electronic"})`
                        : "Not yet signed"}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-neutral-200 p-3 dark:border-zinc-800">
                    <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      <FileSignature className="h-3 w-3" /> Renter Signature
                    </p>
                    {booking.renter_signature_data ? (
                      <img
                        src={booking.renter_signature_data}
                        alt="Renter signature"
                        className="mt-2 h-12 w-full rounded-lg bg-white object-contain p-1"
                      />
                    ) : (
                      <p className="mt-3 text-xs font-semibold">
                        {booking.renter_signed_at ? booking.renter_name || "Signed" : "Pending"}
                      </p>
                    )}
                    <p className="mt-1 text-[10px] text-neutral-500">
                      {booking.renter_signed_at
                        ? `Verified (${booking.renter_signature_method || "electronic"})`
                        : "Not yet signed"}
                    </p>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN (Desktop 5/12): QR Code, Verification References & Actions */}
              <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-neutral-50 p-5 dark:border-zinc-800 dark:bg-zinc-900/70 md:col-span-5">
                <div className="space-y-4">
                  <div className="flex flex-col items-center rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800">
                    <QrCodeSvg value={meta.qrPayload} size={136} />
                    <p className="mt-2.5 flex items-center gap-1 text-[10px] font-semibold text-neutral-500">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Scan to verify receipt authenticity
                    </p>
                    {meta.verifyUrl && (
                      <a
                        href={meta.verifyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 text-[10px] font-semibold text-emerald-700 underline dark:text-emerald-400"
                      >
                        Open Public Verification Page ↗
                      </a>
                    )}
                  </div>

                  <div className="space-y-2.5 border-t border-dashed border-neutral-300 pt-4 dark:border-zinc-700">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-neutral-400">RECEIPT NO.</p>
                      <p className="font-mono text-xs font-bold">{meta.receiptNo}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-neutral-400">TRANSACTION REF</p>
                      <p className="font-mono text-xs font-bold">{meta.txRef}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-neutral-400">VOUCHER / LPO NO.</p>
                      <p className="font-mono text-xs font-bold">{meta.voucherNo}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-neutral-400">
                        SHA-256 CONTRACT HASH
                      </p>
                      <p className="truncate font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        {booking.agreement_hash ? booking.agreement_hash.slice(0, 22).toUpperCase() : "AWAITING DUAL SIGN"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Action Dock */}
                <div className="no-print mt-6 space-y-2.5 border-t border-neutral-200 pt-4 dark:border-zinc-800">
                  {toast && (
                    <div className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {toast}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-2">
                    <button
                      type="button"
                      onClick={meta.isOfficial ? handleDownloadPdf : () => window.print()}
                      disabled={downloadingPdf}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-white cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" /> {downloadingPdf ? "Loading…" : "PDF"}
                    </button>
                    <button
                      type="button"
                      onClick={handleSavePng}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-white cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" /> PNG
                    </button>
                    <button
                      type="button"
                      onClick={handleShare}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-white cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" /> Share
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-white cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" /> Print
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full rounded-xl bg-[#0A0A0A] py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
