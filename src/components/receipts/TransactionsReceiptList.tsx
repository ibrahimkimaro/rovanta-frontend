"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Clock, ReceiptText, XCircle } from "lucide-react";
import { Booking } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import { ReceiptModal } from "./ReceiptModal";

interface TransactionsReceiptListProps {
  bookings: Booking[];
  title?: string;
  subtitle?: string;
}

type FilterTab = "confirmed" | "settlement" | "failed" | "all";

function formatShortDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) +
    ", " +
    d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
  );
}

export function TransactionsReceiptList({
  bookings,
  title = "Transactions & Official Receipts",
  subtitle = "Tap any transaction to inspect, verify QR code, share, or save an official receipt.",
}: TransactionsReceiptListProps) {
  const { formatPrice } = useCurrency();
  const [filter, setFilter] = useState<FilterTab>("all");
  const [selectedReceipt, setSelectedReceipt] = useState<Booking | null>(null);

  const counts = useMemo(() => {
    const confirmed = bookings.filter(
      (b) =>
        ["OWNER_CONFIRMED", "VERIFIED"].includes(b.payment_status || "") ||
        ["READY_FOR_HANDOVER", "ACTIVE", "COMPLETED"].includes(b.status)
    );
    const settlement = bookings.filter(
      (b) =>
        ["UNPAID", "PENDING_OWNER_CONFIRMATION", "PARTIALLY_PAID", "REJECTED"].includes(
          b.payment_status || "UNPAID"
        ) && !["CANCELLED", "DISPUTED", "READY_FOR_HANDOVER", "ACTIVE", "COMPLETED"].includes(b.status)
    );
    const failed = bookings.filter(
      (b) =>
        ["CANCELLED", "DISPUTED"].includes(b.status) ||
        ["REFUNDED", "DISPUTED", "CANCELLED"].includes(b.payment_status || "")
    );
    return { confirmed, settlement, failed };
  }, [bookings]);

  const visible = useMemo(() => {
    if (filter === "confirmed") return counts.confirmed;
    if (filter === "settlement") return counts.settlement;
    if (filter === "failed") return counts.failed;
    return bookings;
  }, [bookings, counts, filter]);

  const totalVolume = useMemo(
    () => visible.reduce((sum, b) => sum + b.total_amount_tzs, 0),
    [visible]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-zinc-400">{subtitle}</p>
        </div>

        {/* Status Filter Pills (modeled on video header) */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: "All", count: bookings.length },
              { id: "settlement", label: "Settlement", count: counts.settlement.length },
              { id: "confirmed", label: "Confirmed", count: counts.confirmed.length },
              { id: "failed", label: "Cancelled", count: counts.failed.length },
            ] as const
          ).map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id)}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums ${
                    active
                      ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#0A0A0A]"
                      : "bg-neutral-100 text-neutral-700 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Transaction Card Container */}
      <div className="rv-surface overflow-hidden rounded-3xl border shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-5 py-4 dark:border-zinc-800">
          <div>
            <p className="text-sm font-bold">
              {visible.length} transaction{visible.length === 1 ? "" : "s"}
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-zinc-400">
              Showing {filter === "all" ? "all" : filter} rental settlements &amp; deposit records.
            </p>
          </div>
          <p className="font-display text-base font-extrabold tabular-nums">
            Total {formatPrice(totalVolume)}
          </p>
        </div>

        {visible.length === 0 ? (
          <div className="p-12 text-center text-xs text-neutral-500 dark:text-zinc-400">
            No transactions match this filter yet.
          </div>
        ) : (
          <div className="divide-y divide-neutral-100 dark:divide-zinc-800/80">
            {visible.map((b) => {
              const isConfirmed = ["READY_FOR_HANDOVER", "ACTIVE", "COMPLETED"].includes(b.status);
              const isCancelled = b.status === "CANCELLED" || b.status === "DISPUTED";

              return (
                <div
                  key={b.id}
                  onClick={() => setSelectedReceipt(b)}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-neutral-50 dark:hover:bg-zinc-900/60 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                        isCancelled
                          ? "bg-red-500/15 text-red-600 dark:text-red-400"
                          : isConfirmed
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {isCancelled ? (
                        <XCircle className="h-5 w-5" />
                      ) : isConfirmed ? (
                        <CheckCircle2 className="h-5 w-5" />
                      ) : (
                        <Clock className="h-5 w-5" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {b.vehicle_title || "Vehicle Rental"} ·{" "}
                        <span className="font-mono text-xs opacity-70">{b.booking_ref}</span>
                      </p>
                      <p className="mt-0.5 truncate text-xs text-neutral-500 dark:text-zinc-400">
                        {isConfirmed ? "Confirmed" : b.status.replace(/_/g, " ")}{" "}
                        {formatShortDate(b.paid_at || b.created_at)} · {b.payment_method}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                    <p className="font-display text-sm font-bold tabular-nums">
                      {formatPrice(b.total_amount_tzs)}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedReceipt(b);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1 text-[11px] font-semibold text-[#0A0A0A] transition-colors hover:bg-[#0A0A0A] hover:text-white dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:hover:bg-white dark:hover:text-[#0A0A0A] cursor-pointer"
                    >
                      <ReceiptText className="h-3.5 w-3.5" />
                      Receipt
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ReceiptModal booking={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
    </div>
  );
}
