"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSignature,
  LayoutGrid,
  List,
  MapPin,
  ReceiptText,
  Search,
  SlidersHorizontal,
  User as UserIcon,
  X,
} from "lucide-react";
import { Booking, getApiUrl } from "@/lib/api";
import { useCurrency } from "@/lib/currency";

interface BookingsDirectoryProps {
  bookings: Booking[];
  portalRole: "owner" | "renter";
  onOpenReceipt?: (booking: Booking) => void;
  onDiscoverClick?: () => void;
}

type ViewMode = "list" | "grid";
type StatusFilter = "ALL" | "REQUESTED" | "OWNER_APPROVED" | "READY_FOR_HANDOVER" | "ACTIVE" | "COMPLETED" | "CANCELLED";
type AgreementFilter = "all" | "needs_my_sign" | "dual_signed" | "awaiting_payment";
type SortBy = "newest" | "pickup_soon" | "highest_total" | "status";

const STATUS_META: Record<string, { label: string; pill: string; order: number }> = {
  REQUESTED: {
    label: "Requested",
    pill: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    order: 1,
  },
  OWNER_APPROVED: {
    label: "Approved",
    pill: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
    order: 2,
  },
  READY_FOR_HANDOVER: {
    label: "Ready",
    pill: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
    order: 3,
  },
  ACTIVE: {
    label: "Active",
    pill: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    order: 0,
  },
  COMPLETED: {
    label: "Completed",
    pill: "bg-neutral-500/15 text-neutral-700 dark:text-zinc-300 border-neutral-400/30",
    order: 4,
  },
  DISPUTED: {
    label: "Disputed",
    pill: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
    order: 1,
  },
  CANCELLED: {
    label: "Cancelled",
    pill: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
    order: 5,
  },
};

function calcDays(start: string, end: string): number {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  const d = Math.round((e - s) / 86400000);
  return Number.isFinite(d) && d > 0 ? d : 1;
}

function resolveImg(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("/images/")) {
    return url;
  }
  return `${getApiUrl()}${url.startsWith("/") ? "" : "/"}${url}`;
}

export function BookingsDirectory({
  bookings,
  portalRole,
  onOpenReceipt,
  onDiscoverClick,
}: BookingsDirectoryProps) {
  const { formatPrice } = useCurrency();
  const storageKey = `rovanta_bookings_view_${portalRole}`;

  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [agreementFilter, setAgreementFilter] = useState<AgreementFilter>("all");
  const [sortBy, setSortBy] = useState<SortBy>("newest");
  const [pageSize, setPageSize] = useState<number>(12);
  const [page, setPage] = useState<number>(1);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(storageKey);
    if (saved === "grid" || saved === "list") setViewMode(saved);
  }, [storageKey]);

  const changeViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(storageKey, mode);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, agreementFilter, sortBy, pageSize]);

  const needsMySignature = (b: Booking) =>
    b.status !== "CANCELLED" &&
    (portalRole === "owner" ? !b.owner_signed_at : !b.renter_signed_at);

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: bookings.length };
    let actionNeeded = 0;
    for (const b of bookings) {
      c[b.status] = (c[b.status] || 0) + 1;
      if (
        needsMySignature(b) ||
        (portalRole === "owner" && b.status === "REQUESTED") ||
        (portalRole === "renter" && b.status === "OWNER_APPROVED")
      ) {
        actionNeeded += 1;
      }
    }
    return { byStatus: c, actionNeeded };
  }, [bookings, portalRole]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = bookings.filter((b) => {
      if (statusFilter !== "ALL") {
        if (statusFilter === "CANCELLED") {
          if (b.status !== "CANCELLED" && b.status !== "DISPUTED") return false;
        } else if (b.status !== statusFilter) {
          return false;
        }
      }

      if (agreementFilter === "needs_my_sign" && !needsMySignature(b)) return false;
      if (agreementFilter === "dual_signed" && !b.agreement_hash) return false;
      if (agreementFilter === "awaiting_payment" && b.status !== "OWNER_APPROVED") return false;

      if (q) {
        const hay = [
          b.booking_ref,
          b.vehicle_title,
          b.vehicle_plate,
          b.owner_name,
          b.renter_name,
          b.pickup_city,
          b.dropoff_city,
          b.payment_method,
          b.status,
          b.start_date,
          b.end_date,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "pickup_soon") return a.start_date.localeCompare(b.start_date);
      if (sortBy === "highest_total") return b.total_amount_tzs - a.total_amount_tzs;
      if (sortBy === "status") {
        const oa = STATUS_META[a.status]?.order ?? 9;
        const ob = STATUS_META[b.status]?.order ?? 9;
        if (oa !== ob) return oa - ob;
      }
      return (b.created_at || "").localeCompare(a.created_at || "");
    });
    return sorted;
  }, [bookings, query, statusFilter, agreementFilter, sortBy, portalRole]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const detailHref = (b: Booking) =>
    portalRole === "owner" ? `/owner/bookings/${b.id}` : `/renter/trips/${b.id}`;

  const signatureSummary = (b: Booking) => {
    if (b.agreement_hash) {
      return {
        label: "Dual-Signed",
        cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      };
    }
    if (b.owner_signed_at || b.renter_signed_at) {
      const mineSigned = portalRole === "owner" ? Boolean(b.owner_signed_at) : Boolean(b.renter_signed_at);
      return {
        label: mineSigned ? "1/2 Signed · Waiting" : "Your Sign Needed",
        cls: mineSigned
          ? "bg-sky-500/10 text-sky-700 dark:text-sky-300"
          : "bg-amber-500/15 text-amber-700 dark:text-amber-300",
      };
    }
    if (b.status === "CANCELLED") {
      return { label: "Closed", cls: "bg-neutral-500/10 text-neutral-500" };
    }
    return {
      label: "Signature Pending",
      cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    };
  };

  const hasActiveFilters =
    query.trim().length > 0 || statusFilter !== "ALL" || agreementFilter !== "all";

  return (
    <div className="space-y-4">
      {/* Compact KPI Header Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setStatusFilter("ALL");
            setAgreementFilter("all");
          }}
          className="rv-surface rounded-2xl border p-3.5 text-left transition-colors hover:border-[#0A0A0A] dark:hover:border-white cursor-pointer"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            {portalRole === "owner" ? "Total Bookings" : "Total Trips"}
          </p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums">{bookings.length}</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter("ALL");
            setAgreementFilter("needs_my_sign");
          }}
          className="rv-surface rounded-2xl border p-3.5 text-left transition-colors hover:border-amber-500 cursor-pointer"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Action Needed</p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {counts.actionNeeded}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter("ACTIVE");
            setAgreementFilter("all");
          }}
          className="rv-surface rounded-2xl border p-3.5 text-left transition-colors hover:border-emerald-500 cursor-pointer"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Active / Ready</p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {(counts.byStatus.ACTIVE || 0) + (counts.byStatus.READY_FOR_HANDOVER || 0)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter("COMPLETED");
            setAgreementFilter("all");
          }}
          className="rv-surface rounded-2xl border p-3.5 text-left transition-colors hover:border-[#0A0A0A] dark:hover:border-white cursor-pointer"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Completed</p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums">
            {counts.byStatus.COMPLETED || 0}
          </p>
        </button>
      </div>

      {/* Search, Filters & List/Grid Customizer Toolbar */}
      <div className="rv-surface space-y-3 rounded-2xl border p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                portalRole === "owner"
                  ? "Search ref (RVT-...), vehicle, plate, renter, or city..."
                  : "Search ref (RVT-...), vehicle, host, city, or payment..."
              }
              className="h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-9 pr-8 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-neutral-400 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Agreement Filter + Sort + View Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <SlidersHorizontal className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-neutral-400" />
              <select
                value={agreementFilter}
                onChange={(e) => setAgreementFilter(e.target.value as AgreementFilter)}
                aria-label="Filter by agreement status"
                className="h-10 rounded-xl border border-neutral-200 bg-neutral-50 pl-8 pr-3 text-xs font-medium outline-none dark:border-zinc-800 dark:bg-zinc-900"
              >
                <option value="all">All Agreements</option>
                <option value="needs_my_sign">Needs My Signature</option>
                <option value="dual_signed">Dual-Signed Only</option>
                <option value="awaiting_payment">Awaiting Payment</option>
              </select>
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortBy)}
              aria-label="Sort trips"
              className="h-10 rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs font-medium outline-none dark:border-zinc-800 dark:bg-zinc-900"
            >
              <option value="newest">Sort: Newest</option>
              <option value="pickup_soon">Sort: Pickup Date</option>
              <option value="highest_total">Sort: Highest Value</option>
              <option value="status">Sort: Priority Status</option>
            </select>

            {/* User View Customizer: List vs Grid */}
            <div
              role="group"
              aria-label="Layout view mode"
              className="inline-flex h-10 items-center rounded-xl border border-neutral-200 bg-neutral-50 p-1 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <button
                type="button"
                onClick={() => changeViewMode("list")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === "list"
                    ? "bg-[#0A0A0A] text-white shadow-xs dark:bg-white dark:text-[#0A0A0A]"
                    : "text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => changeViewMode("grid")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-[#0A0A0A] text-white shadow-xs dark:bg-white dark:text-[#0A0A0A]"
                    : "text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Grid</span>
              </button>
            </div>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: "ALL", label: "All" },
              { id: "REQUESTED", label: "Requested" },
              { id: "OWNER_APPROVED", label: "Approved" },
              { id: "READY_FOR_HANDOVER", label: "Ready" },
              { id: "ACTIVE", label: "Active" },
              { id: "COMPLETED", label: "Completed" },
              { id: "CANCELLED", label: "Cancelled" },
            ] as const
          ).map((pill) => {
            const count =
              pill.id === "ALL"
                ? bookings.length
                : pill.id === "CANCELLED"
                ? (counts.byStatus.CANCELLED || 0) + (counts.byStatus.DISPUTED || 0)
                : counts.byStatus[pill.id] || 0;
            const active = statusFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active
                      ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#0A0A0A]"
                      : "bg-white text-neutral-500 dark:bg-zinc-800 dark:text-zinc-400"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setStatusFilter("ALL");
                setAgreementFilter("all");
              }}
              className="ml-auto shrink-0 text-[11px] font-semibold text-neutral-500 underline hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-neutral-500">
        <span>
          Showing <strong>{paged.length}</strong> of <strong>{filtered.length}</strong>{" "}
          {portalRole === "owner" ? "bookings" : "trips"} — click any item to open full agreement &amp; controls
        </span>
        {filtered.length > 12 && (
          <label className="inline-flex items-center gap-1.5">
            <span>Per page:</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="rounded-lg border border-neutral-200 bg-transparent px-2 py-0.5 text-[11px] font-semibold dark:border-zinc-800"
            >
              <option value={12}>12</option>
              <option value={24}>24</option>
              <option value={48}>48</option>
            </select>
          </label>
        )}
      </div>

      {/* Empty State */}
      {paged.length === 0 ? (
        <div className="rv-surface rounded-2xl border p-12 text-center">
          <Car className="mx-auto h-9 w-9 text-neutral-300 dark:text-zinc-700" />
          <p className="mt-3 text-sm font-semibold">
            {bookings.length === 0
              ? portalRole === "owner"
                ? "No booking requests yet"
                : "You have no trips yet"
              : "No trips match your current filters"}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {bookings.length === 0
              ? portalRole === "owner"
                ? "Incoming vehicle requests and agreements will appear here automatically."
                : "Discover verified vehicles across Tanzania to request your first ride."
              : "Try clearing your search query or switching the status/agreement filter."}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setStatusFilter("ALL");
                  setAgreementFilter("all");
                }}
                className="rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                Clear All Filters
              </button>
            ) : (
              onDiscoverClick && (
                <button
                  type="button"
                  onClick={onDiscoverClick}
                  className="rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  Discover Fleet
                </button>
              )
            )}
          </div>
        </div>
      ) : viewMode === "list" ? (
        /* =========================================================
           COMPACT SCANNABLE LIST VIEW (Built for 100+ Trips)
           ========================================================= */
        <div className="rv-surface divide-y divide-neutral-100 overflow-hidden rounded-2xl border shadow-xs dark:divide-zinc-800/80">
          {paged.map((b) => {
            const st = STATUS_META[b.status] || {
              label: b.status,
              pill: "bg-neutral-500/15 text-neutral-700 border-neutral-400/30",
              order: 9,
            };
            const sig = signatureSummary(b);
            const img = resolveImg(b.vehicle_image);
            const days = calcDays(b.start_date, b.end_date);
            const counterparty = portalRole === "owner" ? b.renter_name || "Renter" : b.owner_name || "Fleet Host";

            return (
              <div
                key={b.id}
                className="group flex flex-col gap-3 p-3.5 transition-colors hover:bg-neutral-50/90 dark:hover:bg-zinc-900/50 sm:flex-row sm:items-center sm:gap-4 sm:px-5 sm:py-3.5"
              >
                <Link href={detailHref(b)} className="flex min-w-0 flex-1 items-center gap-3.5">
                  {/* Thumbnail */}
                  <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 dark:border-zinc-800 dark:bg-zinc-900">
                    {img ? (
                      <img src={img} alt={b.vehicle_title || "Vehicle"} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-neutral-400">
                        <Car className="h-5 w-5" />
                      </div>
                    )}
                  </div>

                  {/* Core Trip Details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-neutral-500">{b.booking_ref}</span>
                      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.pill}`}>
                        {st.label}
                      </span>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${sig.cls}`}>
                        <FileSignature className="h-2.5 w-2.5" />
                        {sig.label}
                      </span>
                    </div>

                    <p className="mt-1 truncate font-display text-sm font-bold group-hover:underline">
                      {b.vehicle_title || "Vehicle Rental"}
                      {b.vehicle_plate && (
                        <span className="ml-1.5 font-mono text-[11px] font-normal text-neutral-400">
                          {b.vehicle_plate}
                        </span>
                      )}
                    </p>

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-neutral-500 dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <UserIcon className="h-3 w-3" />
                        {counterparty}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {b.start_date} → {b.end_date} ({days}d)
                      </span>
                      <span className="hidden items-center gap-1 md:inline-flex">
                        <MapPin className="h-3 w-3" />
                        {b.pickup_city} → {b.dropoff_city}
                      </span>
                    </div>
                  </div>
                </Link>

                {/* Right Price + Quick Open */}
                <div className="flex items-center justify-between gap-2 border-t border-neutral-100 pt-2.5 dark:border-zinc-800/70 sm:justify-end sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="font-display text-sm font-bold tabular-nums">{formatPrice(b.total_amount_tzs)}</p>
                    <p className="text-[10px] text-neutral-500">
                      {["OWNER_CONFIRMED", "VERIFIED"].includes(b.payment_status || "") ? (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-2.5 w-2.5" /> Confirmed · {b.payment_method}
                        </span>
                      ) : b.payment_status === "PENDING_OWNER_CONFIRMATION" ? (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                          <Clock className="h-2.5 w-2.5" /> Pending Confirm
                        </span>
                      ) : b.payment_status === "PARTIALLY_PAID" ? (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-sky-600 dark:text-sky-400">
                          <Clock className="h-2.5 w-2.5" /> Partially Paid
                        </span>
                      ) : b.payment_status === "REJECTED" ? (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-red-600 dark:text-red-400">
                          Rejected · {b.payment_method}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5">
                          <Clock className="h-2.5 w-2.5" /> Unpaid · {b.payment_method}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {onOpenReceipt && (
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(b)}
                        title="Open Official Receipt"
                        aria-label="Open Receipt"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white dark:hover:text-white cursor-pointer"
                      >
                        <ReceiptText className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <Link
                      href={detailHref(b)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-[#0A0A0A]"
                    >
                      <span>Open</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* =========================================================
           COMPACT VISUAL GRID VIEW
           ========================================================= */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {paged.map((b) => {
            const st = STATUS_META[b.status] || {
              label: b.status,
              pill: "bg-neutral-500/15 text-neutral-700 border-neutral-400/30",
              order: 9,
            };
            const sig = signatureSummary(b);
            const img = resolveImg(b.vehicle_image);
            const days = calcDays(b.start_date, b.end_date);
            const counterparty = portalRole === "owner" ? b.renter_name || "Renter" : b.owner_name || "Fleet Host";

            return (
              <div
                key={b.id}
                className="rv-surface group flex flex-col overflow-hidden rounded-2xl border shadow-xs transition-all hover:border-[#0A0A0A] dark:hover:border-white"
              >
                <Link href={detailHref(b)} className="block">
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-neutral-100 dark:bg-zinc-900">
                    {img ? (
                      <img
                        src={img}
                        alt={b.vehicle_title || "Vehicle"}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-neutral-400">
                        <Car className="h-8 w-8" />
                      </div>
                    )}
                    <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-black/70 px-2.5 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-sm">
                        {b.booking_ref}
                      </span>
                      <span
                        className={`rounded-full border bg-white/90 px-2.5 py-0.5 text-[10px] font-bold backdrop-blur-sm dark:bg-zinc-950/90 ${st.pill}`}
                      >
                        {st.label}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5 p-4">
                    <div>
                      <h3 className="truncate font-display text-sm font-bold group-hover:underline">
                        {b.vehicle_title || "Vehicle Rental"}
                      </h3>
                      <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                        {portalRole === "owner" ? "Renter" : "Host"}: {counterparty}
                        {b.vehicle_plate ? ` · ${b.vehicle_plate}` : ""}
                      </p>
                    </div>

                    <div className="space-y-1 text-[11px] text-neutral-500 dark:text-zinc-400">
                      <p className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {b.start_date} → {b.end_date} ({days} day{days === 1 ? "" : "s"})
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {b.pickup_city} → {b.dropoff_city}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${sig.cls}`}>
                        <FileSignature className="h-2.5 w-2.5" />
                        {sig.label}
                      </span>
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium text-neutral-600 dark:bg-zinc-900 dark:text-zinc-300">
                        {["OWNER_CONFIRMED", "VERIFIED"].includes(b.payment_status || "")
                          ? `Confirmed · ${b.payment_method}`
                          : b.payment_status === "PENDING_OWNER_CONFIRMATION"
                          ? "Pending Confirm"
                          : b.payment_status === "PARTIALLY_PAID"
                          ? "Partial"
                          : b.payment_status === "REJECTED"
                          ? "Payment Rejected"
                          : `Unpaid · ${b.payment_method}`}
                      </span>
                    </div>
                  </div>
                </Link>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-neutral-100 px-4 py-3 dark:border-zinc-800">
                  <span className="font-display text-sm font-bold tabular-nums">
                    {formatPrice(b.total_amount_tzs)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {onOpenReceipt && (
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(b)}
                        title="Open Official Receipt"
                        aria-label="Open Receipt"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white dark:hover:text-white cursor-pointer"
                      >
                        <ReceiptText className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <Link
                      href={detailHref(b)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A]"
                    >
                      Details <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Bar (scales smoothly for 100+ items) */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3.5 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-zinc-800 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Previous
          </button>
          <span className="text-xs font-medium text-neutral-500">
            Page <strong>{safePage}</strong> of <strong>{totalPages}</strong>
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3.5 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-zinc-800 cursor-pointer"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
