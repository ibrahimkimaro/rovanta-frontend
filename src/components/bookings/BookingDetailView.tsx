"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  CreditCard,
  Download,
  FileSignature,
  Fuel,
  Globe,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  PlusCircle,
  Printer,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  User as UserIcon,
  Wallet,
  XCircle,
} from "lucide-react";
import { apiFetch, Booking, BookingPaymentDetail, DigitalReceipt, getApiUrl, resolveMediaUrl } from "@/lib/api";
import { hasRoleEnabled } from "@/components/RoleSwitcher";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { ChatDrawer } from "@/components/ChatDrawer";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { ReceiptModal } from "@/components/receipts/ReceiptModal";
import { BookingPaymentSection } from "@/components/payments/BookingPaymentSection";
import { InspectionDialog } from "./InspectionDialog";
import { SignatureDialog } from "./SignatureDialog";

interface BookingDetailViewProps {
  bookingId: string;
  portalRole: "owner" | "renter";
}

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

function formatDateTime(iso?: string | null): string {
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

function sigMethodLabel(method?: string | null): string {
  if (!method) return "Verified Electronic Signature";
  if (method === "passkey") return "Face ID / Biometric Passkey";
  if (method === "otp_canvas") return "Handwritten Signature + Email OTP";
  if (method === "otp") return "Email 6-Digit OTP";
  return method;
}

const STATUS_BADGE: Record<string, string> = {
  REQUESTED: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  OWNER_APPROVED: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  READY_FOR_HANDOVER: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  ACTIVE: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  COMPLETED: "bg-neutral-500/15 text-neutral-700 dark:text-zinc-300 border-neutral-400/30",
  DISPUTED: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
  CANCELLED: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
};

/** Isolated 1-second countdown component so only this small widget re-renders while a trip is ACTIVE. */
function ActiveReturnCountdown({
  deadlineIso,
  originalDeadlineIso,
  clockOffsetMs,
}: {
  deadlineIso: string;
  originalDeadlineIso?: string | null;
  clockOffsetMs: number;
}) {
  const [tickNow, setTickNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setTickNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const serverNowMs = tickNow + clockOffsetMs;
  const diff = Math.max(0, new Date(deadlineIso).getTime() - serverNowMs);
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff / 3600000) % 24);
  const m = Math.floor((diff / 60000) % 60);
  const s = Math.floor((diff / 1000) % 60);

  return (
    <div className="rounded-2xl bg-[#0A0A0A] p-4 text-white dark:border dark:border-zinc-800">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-zinc-400">
        <span>Authoritative Server Return Countdown</span>
        <span>Original Deadline: {formatDateTime(originalDeadlineIso)}</span>
      </div>
      <div className="mt-2.5 grid grid-cols-4 gap-2 text-center tabular-nums">
        {[
          { v: d, l: "Days" },
          { v: h, l: "Hrs" },
          { v: m, l: "Min" },
          { v: s, l: "Sec" },
        ].map((u) => (
          <div key={u.l} className="rounded-xl bg-white/10 py-2">
            <p className="font-display text-lg font-bold">{String(u.v).padStart(2, "0")}</p>
            <p className="text-[9px] uppercase text-zinc-400">{u.l}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BookingDetailView({ bookingId, portalRole }: BookingDetailViewProps) {
  const router = useRouter();
  const { user, token, loading: authLoading } = useAuth();
  const { formatPrice } = useCurrency();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Modals / Drawers
  const [signOpen, setSignOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [digitalReceipt, setDigitalReceipt] = useState<DigitalReceipt | null>(null);
  const [paymentDetail, setPaymentDetail] = useState<BookingPaymentDetail | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [inspectionPhase, setInspectionPhase] = useState<"handover" | "return" | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);

  const tokenRef = useRef(token);
  tokenRef.current = token;
  const loadedBookingKeyRef = useRef<string | null>(null);
  const pauseSyncRef = useRef(false);

  // Owner Agreement Editor
  const [editingAgreement, setEditingAgreement] = useState(false);
  const [agreementDraft, setAgreementDraft] = useState("");
  const [fuelPolicyDraft, setFuelPolicyDraft] = useState("Return same fuel level");
  const [lateFeeDraft, setLateFeeDraft] = useState(50000);

  // Owner Handover PIN
  const [pinInput, setPinInput] = useState("");

  // Owner Custom Billing / LPO Editor
  const [editingBilling, setEditingBilling] = useState(false);
  const [billBase, setBillBase] = useState(0);
  const [billDeposit, setBillDeposit] = useState(0);
  const [billPaymentMethod, setBillPaymentMethod] = useState("M-Pesa");
  const [billLpo, setBillLpo] = useState("");
  const [billItems, setBillItems] = useState<Array<{ label: string; amount_tzs: number }>>([]);
  const [newItemLabel, setNewItemLabel] = useState("");
  const [newItemAmount, setNewItemAmount] = useState(30000);

  // Owner Traffic Fine Form
  const [showFineForm, setShowFineForm] = useState(false);
  const [fineRef, setFineRef] = useState("");
  const [fineReason, setFineReason] = useState("");
  const [fineAmount, setFineAmount] = useState(30000);

  // Renter Review
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");

  // Copy states
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const backHref = portalRole === "owner" ? "/owner?tab=bookings" : "/renter?tab=bookings";

  const notify = (msg: string) => {
    setFeedback(msg);
    setErrorMsg(null);
    setTimeout(() => setFeedback(null), 4500);
  };

  const copyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Multi-role auth guard
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/auth");
      return;
    }
    if (portalRole === "owner" && !hasRoleEnabled(user, "business")) {
      router.replace("/renter?tab=bookings");
    } else if (portalRole === "renter" && !hasRoleEnabled(user, "individual")) {
      router.replace("/owner?tab=bookings");
    }
  }, [authLoading, user, portalRole, router]);

  pauseSyncRef.current =
    signOpen || editingAgreement || editingBilling || showFineForm || inspectionPhase !== null;

  const loadBooking = useCallback(
    async (silent = false) => {
      const activeToken = tokenRef.current;
      if (!activeToken || !bookingId) return;
      if (!silent) {
        setLoading(true);
        setLoadError(null);
      }
      try {
        const data = await apiFetch<Booking>(`/api/bookings/${encodeURIComponent(bookingId)}`, {}, activeToken);
        setBooking(data);
        if (data.server_now) {
          setClockOffsetMs(new Date(data.server_now).getTime() - Date.now());
        }
      } catch (err) {
        if (!silent) {
          setLoadError(err instanceof Error ? err.message : "Could not load trip & agreement");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [bookingId]
  );

  const handleSilentSync = useCallback(() => {
    if (pauseSyncRef.current) return;
    loadBooking(true);
  }, [loadBooking]);

  const handlePaymentChanged = useCallback((p: BookingPaymentDetail) => {
    setPaymentDetail(p);
    if (p.receipt) setDigitalReceipt(p.receipt);
    setBooking((prev) => {
      if (!prev) return prev;
      const nextStatus = p.booking_status || prev.status;
      const nextReceiptNo = p.receipt?.receipt_number || prev.receipt_number;
      const nextReceiptTok = p.receipt?.verification_token || prev.receipt_verification_token;
      const nextPaidAt = p.confirmed_at || prev.paid_at;
      if (
        prev.payment_status === p.payment_status &&
        prev.status === nextStatus &&
        prev.receipt_number === nextReceiptNo &&
        prev.receipt_verification_token === nextReceiptTok &&
        prev.paid_at === nextPaidAt
      ) {
        return prev;
      }
      return {
        ...prev,
        payment_status: p.payment_status,
        status: nextStatus,
        receipt_number: nextReceiptNo,
        receipt_verification_token: nextReceiptTok,
        paid_at: nextPaidAt,
      };
    });
  }, []);

  const handleOpenReceipt = useCallback((r?: DigitalReceipt | null) => {
    if (r) setDigitalReceipt(r);
    setReceiptOpen(true);
  }, []);

  const hasAuthSession = Boolean(token && user);
  useEffect(() => {
    if (!hasAuthSession || !bookingId) return;
    if (loadedBookingKeyRef.current === bookingId) return;
    loadedBookingKeyRef.current = bookingId;
    loadBooking(false);
  }, [hasAuthSession, bookingId, loadBooking]);

  const syncAgreementDraft = (b: Booking) => {
    setFuelPolicyDraft(b.fuel_policy || "Return same fuel level");
    setLateFeeDraft(b.late_fee_per_day_tzs || 50000);
    setAgreementDraft(
      b.custom_agreement_text ||
        `MyRydeLink SPECIFIC RENTAL AGREEMENT (${b.booking_ref})\n\n` +
          `1. Vehicle: ${b.vehicle_title} (${b.start_date} to ${b.end_date}).\n` +
          `2. Permitted Operating Zone: ${b.intended_zone}.\n` +
          `3. Fuel Policy: ${b.fuel_policy || "Return same fuel level"}.\n` +
          `4. Security Deposit: ${formatPrice(b.deposit_tzs)} held in custody against traffic fines or damages.\n` +
          `5. Late return penalty: ${formatPrice(b.late_fee_per_day_tzs || 50000)} per overdue day.`
    );
  };

  const openBillingEditor = (b: Booking) => {
    setBillBase(b.base_amount_tzs);
    setBillDeposit(b.deposit_tzs);
    setBillPaymentMethod(b.payment_method);
    setBillLpo(b.corporate_lpo_ref || "");
    setBillItems(b.invoice_items || []);
    setEditingBilling(true);
  };

  // Actions
  const handleStatusChange = async (nextStatus: string, pin?: string) => {
    if (!token || !booking) return;
    setBusyAction(nextStatus);
    setErrorMsg(null);
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${booking.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus, handover_pin: pin || undefined }),
        },
        token
      );
      setBooking(updated);
      notify(`Booking ${updated.booking_ref} updated to ${nextStatus.replace(/_/g, " ")}`);
      if (nextStatus === "READY_FOR_HANDOVER" && portalRole === "renter") {
        setReceiptOpen(true);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update status");
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateCarAgreement = async () => {
    if (!token || !booking) return;
    setBusyAction("gen-agreement");
    setErrorMsg(null);
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${booking.id}/generate-agreement`,
        { method: "POST" },
        token
      );
      setBooking(updated);
      syncAgreementDraft(updated);
      notify(`Car-specific agreement generated for ${updated.vehicle_title}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not generate agreement");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadAgreement = async () => {
    if (!token || !booking) return;
    setBusyAction("download-agreement");
    setErrorMsg(null);
    try {
      const response = await fetch(
        `${getApiUrl()}/api/bookings/${booking.id}/agreement-file`,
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
      link.download = `rental-agreement-${booking.booking_ref}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not download signed agreement");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveAgreement = async () => {
    if (!token || !booking) return;
    setBusyAction("save-agreement");
    setErrorMsg(null);
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${booking.id}/agreement`,
        {
          method: "PATCH",
          body: JSON.stringify({
            custom_agreement_text: agreementDraft,
            fuel_policy: fuelPolicyDraft,
            late_fee_per_day_tzs: Number(lateFeeDraft) || 50000,
          }),
        },
        token
      );
      setBooking(updated);
      setEditingAgreement(false);
      notify("Agreement clauses saved and renter notified");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save agreement");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveBilling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !booking) return;
    setBusyAction("save-billing");
    setErrorMsg(null);
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${booking.id}/billing`,
        {
          method: "PATCH",
          body: JSON.stringify({
            base_amount_tzs: Number(billBase),
            deposit_tzs: Number(billDeposit),
            payment_method: billPaymentMethod,
            corporate_lpo_ref: billLpo || null,
            invoice_items: billItems,
          }),
        },
        token
      );
      setBooking(updated);
      setEditingBilling(false);
      notify("Invoice & billing schedule updated");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update invoice");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDepositUpdate = async (depositStatus: string) => {
    if (!token || !booking) return;
    setErrorMsg(null);
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${booking.id}/deposit`,
        { method: "PATCH", body: JSON.stringify({ deposit_status: depositStatus }) },
        token
      );
      setBooking(updated);
      notify(`Deposit custody status updated to ${depositStatus}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update deposit status");
    }
  };

  const handleLogFine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !booking) return;
    setBusyAction("log-fine");
    setErrorMsg(null);
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${booking.id}/fines`,
        {
          method: "POST",
          body: JSON.stringify({
            reference: fineRef,
            reason: fineReason,
            amount_tzs: Number(fineAmount) || 0,
          }),
        },
        token
      );
      setBooking(updated);
      setFineRef("");
      setFineReason("");
      setFineAmount(30000);
      setShowFineForm(false);
      notify("Traffic fine logged against deposit ledger");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not log traffic fine");
    } finally {
      setBusyAction(null);
    }
  };

  const handleExtend = async (extraDays: number) => {
    if (!token || !booking) return;
    setBusyAction("extend");
    setErrorMsg(null);
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${booking.id}/extend`,
        { method: "POST", body: JSON.stringify({ extra_days: extraDays }) },
        token
      );
      setBooking(updated);
      notify(`Extension request (+${extraDays} day) sent to owner for mutual approval`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not request extension");
    } finally {
      setBusyAction(null);
    }
  };

  const handleApproveExtension = async (extId: string) => {
    if (!token || !booking) return;
    setBusyAction(`approve-${extId}`);
    setErrorMsg(null);
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${booking.id}/extensions/${extId}/approve`,
        { method: "POST" },
        token
      );
      setBooking(updated);
      notify("Extension amendment mutually approved — original deadline preserved in audit log");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not approve extension");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !booking) return;
    if (reviewText.trim().length < 3) {
      setErrorMsg("Please write a short review before submitting.");
      return;
    }
    setBusyAction("review");
    setErrorMsg(null);
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${booking.id}/review`,
        { method: "POST", body: JSON.stringify({ rating: reviewRating, review_text: reviewText.trim() }) },
        token
      );
      setBooking(updated);
      notify("Verified trip review published");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not submit review");
    } finally {
      setBusyAction(null);
    }
  };

  const lifecycleSteps = useMemo(() => {
    if (!booking) return [];
    const st = booking.status;
    const isCancelled = st === "CANCELLED";
    const approved = ["OWNER_APPROVED", "READY_FOR_HANDOVER", "ACTIVE", "COMPLETED", "DISPUTED"].includes(st);
    const dualSigned = Boolean(booking.agreement_hash);
    const paid = Boolean(booking.paid_at) || ["READY_FOR_HANDOVER", "ACTIVE", "COMPLETED"].includes(st);
    const activeOrDone = ["ACTIVE", "COMPLETED"].includes(st);
    const completed = st === "COMPLETED";

    return [
      { label: "Requested", done: !isCancelled },
      { label: "Approved", done: approved },
      { label: "Dual-Signed", done: dualSigned },
      { label: "Settled", done: paid },
      { label: completed ? "Completed" : "Active", done: activeOrDone },
    ];
  }, [booking]);

  if (authLoading || loading) {
    return (
      <div className="rv-page flex min-h-screen items-center justify-center p-6">
        <div className="flex items-center gap-2.5 text-xs font-medium text-neutral-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading trip &amp; agreement…
        </div>
      </div>
    );
  }

  if (loadError || !booking) {
    return (
      <div className="rv-page flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <div className="rv-surface max-w-md rounded-3xl border p-8 shadow-sm">
          <Car className="mx-auto h-9 w-9 text-neutral-400" />
          <h1 className="mt-3 font-display text-lg font-bold">Agreement Not Found</h1>
          <p className="mt-1 text-xs text-neutral-500">
            {loadError || "This booking does not exist or you do not have access to view it."}
          </p>
          <Link
            href={backHref}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {portalRole === "owner" ? "Bookings" : "My Trips"}
          </Link>
        </div>
      </div>
    );
  }

  const days = calcDays(booking.start_date, booking.end_date);
  const img = resolveImg(booking.vehicle_image);
  const isOwner = portalRole === "owner";
  const mySigned = isOwner ? Boolean(booking.owner_signed_at) : Boolean(booking.renter_signed_at);
  const peerId = isOwner ? booking.renter_id : booking.owner_id;
  const peerName = isOwner ? booking.renter_name || "Renter" : booking.owner_name || "Fleet Owner";
  const extraInvoiceSum = (booking.invoice_items || []).reduce((s, item) => s + (item.amount_tzs || 0), 0);

  return (
    <div className="rv-page min-h-screen pb-10">
      {/* Minimal Portal Header (No URL Path Breadcrumbs, No Landing-Page Links) */}
      <header className="rv-surface sticky top-0 z-30 border-b px-4 py-3 backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isOwner ? "Bookings" : "My Trips"}</span>
            </Link>
            <div className="min-w-0">
              <h1 className="truncate font-display text-sm font-bold">
                {booking.vehicle_title || "Rental Agreement"}
              </h1>
              <p className="font-mono text-[11px] text-neutral-500">{booking.booking_ref}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isOwner ? "Chat Renter" : "Chat Host"}</span>
            </button>
            <button
              type="button"
              onClick={() => setReceiptOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              <ReceiptText className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Official Receipt</span>
              <span className="sm:hidden">Receipt</span>
            </button>
            <NotificationBell
              portalRole={portalRole}
              onOpenBookings={() => router.push(backHref)}
              onSyncNeeded={handleSilentSync}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
        {feedback && (
          <div className="rounded-2xl bg-[#0A0A0A] px-4 py-3 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]">
            {feedback}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        {/* ============================================================
            HERO SUMMARY + LIFECYCLE PROGRESS + PRIMARY ACTIONS
            ============================================================ */}
        <section className="rv-surface overflow-hidden rounded-3xl border shadow-sm">
          <div className="grid grid-cols-1 gap-5 p-5 sm:p-6 lg:grid-cols-12">
            {/* Vehicle Preview + Core Trip Info */}
            <div className="flex flex-col gap-4 sm:flex-row lg:col-span-8">
              <div className="relative h-40 w-full shrink-0 overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 dark:border-zinc-800 dark:bg-zinc-900 sm:h-32 sm:w-44">
                {img ? (
                  <img src={img} alt={booking.vehicle_title || "Vehicle"} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-neutral-400">
                    <Car className="h-9 w-9" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-neutral-500">{booking.booking_ref}</span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      STATUS_BADGE[booking.status] || "bg-neutral-500/15 text-neutral-700"
                    }`}
                  >
                    {booking.status.replace(/_/g, " ")}
                  </span>
                  <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    Deposit: {booking.deposit_status || "HELD"}
                  </span>
                  {booking.pricing_mode && booking.pricing_mode !== "daily" && (
                    <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                      {booking.pricing_mode === "hourly"
                        ? `Hourly · ${booking.estimated_hours || 1} hr(s)`
                        : `Per-KM / Moving · ${booking.estimated_km || 0} km`}
                    </span>
                  )}
                </div>

                <h2 className="font-display text-xl font-bold tracking-tight sm:text-2xl">
                  {booking.vehicle_title || "Vehicle Rental"}
                </h2>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <UserIcon className="h-3.5 w-3.5" />
                    {isOwner ? "Renter" : "Host"}: <strong className="text-[#0A0A0A] dark:text-white">{peerName}</strong>
                  </span>
                  {booking.vehicle_plate && (
                    <span className="font-mono text-[11px] font-semibold text-neutral-600 dark:text-zinc-300">
                      Plate: {booking.vehicle_plate}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {booking.start_date} → {booking.end_date} ({days} day{days === 1 ? "" : "s"})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {booking.pickup_city} → {booking.dropoff_city}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Hero Total */}
            <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Total Settlement (incl. Deposit)
                </p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                  {formatPrice(booking.total_amount_tzs)}
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500">
                  via <strong>{booking.payment_method}</strong>
                  {booking.corporate_lpo_ref ? ` · LPO ${booking.corporate_lpo_ref}` : ""}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-neutral-200 pt-2.5 text-[11px] dark:border-zinc-800">
                <span className="text-neutral-500">Agreement Status</span>
                <strong className={booking.agreement_hash ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>
                  {booking.agreement_hash
                    ? "Dual-Signed & Hashed"
                    : mySigned
                    ? "Waiting Counterparty"
                    : "Your Signature Needed"}
                </strong>
              </div>
            </div>
          </div>

          {/* 5-Step Lifecycle Progress Bar */}
          <div className="border-t border-neutral-200 bg-neutral-50/70 px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-900/40 sm:px-6">
            <div className="grid grid-cols-5 gap-2">
              {lifecycleSteps.map((s, idx) => (
                <div key={s.label} className="flex flex-col items-center gap-1 text-center sm:flex-row sm:text-left">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                      s.done
                        ? "bg-emerald-600 text-white"
                        : "border border-neutral-300 bg-white text-neutral-400 dark:border-zinc-700 dark:bg-zinc-900"
                    }`}
                  >
                    {s.done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                  </span>
                  <span
                    className={`text-[10px] font-semibold sm:text-[11px] ${
                      s.done ? "text-[#0A0A0A] dark:text-white" : "text-neutral-400"
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Contextual Action Dock */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-neutral-200 px-5 py-3.5 dark:border-zinc-800 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              {/* Digital Signature CTA */}
              {!mySigned && booking.status !== "CANCELLED" && (
                <button
                  type="button"
                  onClick={() => setSignOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  <FileSignature className="h-3.5 w-3.5" /> Sign Agreement Digitally
                </button>
              )}

              {/* Owner Status Actions */}
              {isOwner && booking.status === "REQUESTED" && (
                <>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleStatusChange("OWNER_APPROVED")}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve Request
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleStatusChange("CANCELLED")}
                    className="inline-flex items-center gap-1.5 rounded-full border border-red-300 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Decline
                  </button>
                </>
              )}

              {isOwner && booking.status === "OWNER_APPROVED" && (
                <button
                  type="button"
                  onClick={() => document.getElementById("direct-payment-section")?.scrollIntoView({ behavior: "smooth" })}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Review &amp; Confirm Payment
                </button>
              )}

              {isOwner && booking.status === "ACTIVE" && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleStatusChange("COMPLETED")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#0A0A0A] px-4 py-2 text-xs font-semibold hover:bg-[#0A0A0A] hover:text-white dark:border-white dark:hover:bg-white dark:hover:text-[#0A0A0A] cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Complete Vehicle Return
                </button>
              )}

              {/* Renter Status Actions — NEVER allows self-confirming payment */}
              {!isOwner &&
                !["OWNER_CONFIRMED", "VERIFIED"].includes(paymentDetail?.payment_status || booking.payment_status || "") &&
                booking.status !== "CANCELLED" && (
                  <button
                    type="button"
                    onClick={() => document.getElementById("direct-payment-section")?.scrollIntoView({ behavior: "smooth" })}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <CreditCard className="h-3.5 w-3.5" /> Direct Payment Instructions
                  </button>
                )}

              {!isOwner && ["READY_FOR_HANDOVER", "ACTIVE"].includes(booking.status) && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleExtend(1)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-4 py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                >
                  <PlusCircle className="h-3.5 w-3.5" /> Request +1 Day Extension
                </button>
              )}
            </div>

            {!isOwner && booking.vehicle_slug && (
              <Link
                href={`/renter/vehicles/${booking.vehicle_slug}`}
                className="text-xs font-semibold text-neutral-500 underline hover:text-[#0A0A0A] dark:hover:text-white"
              >
                View Vehicle Listing →
              </Link>
            )}
          </div>
        </section>

        {/* ============================================================
            COUNTERPARTY PROFILE CARD (OWNER SEES RENTER · RENTER SEES OWNER)
            ============================================================ */}
        {((isOwner && booking.renter_info) || (!isOwner && booking.owner_info)) && (() => {
          const rInfo = booking.renter_info;
          const oInfo = booking.owner_info;
          const avatarUrl = resolveMediaUrl(isOwner ? rInfo?.avatar_url : oInfo?.avatar_url);
          const displayTitle = isOwner
            ? rInfo?.full_name || booking.renter_name || "Renter"
            : oInfo?.business_name || oInfo?.full_name || booking.owner_name || "Vehicle Owner";
          const subName = !isOwner && oInfo?.business_name && oInfo?.full_name ? `Contact: ${oInfo.full_name}` : null;
          const phone = isOwner ? rInfo?.phone : oInfo?.phone;
          const email = isOwner ? rInfo?.email : oInfo?.email;
          const city = isOwner ? rInfo?.city : oInfo?.city;
          const verStatus = (isOwner ? rInfo?.verification_status : oInfo?.verification_status) || "VERIFIED";

          return (
            <section className="rv-surface rounded-3xl border p-5 shadow-xs sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayTitle}
                      className="h-14 w-14 shrink-0 rounded-2xl object-cover border border-neutral-200 dark:border-zinc-700"
                    />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0A0A0A] font-display text-lg font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                      {displayTitle.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
                        {isOwner ? "Renter Information" : "Vehicle Owner / Host Information"}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          verStatus === "VERIFIED"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3" /> {verStatus.replace(/_/g, " ")}
                      </span>
                    </div>
                    <h3 className="mt-0.5 font-display text-base font-bold">{displayTitle}</h3>
                    {subName && <p className="text-xs text-neutral-500">{subName}</p>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {phone && (
                    <a
                      href={`tel:${phone}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white"
                    >
                      <Phone className="h-3.5 w-3.5 text-emerald-600" /> {phone}
                    </a>
                  )}
                  {email && (
                    <a
                      href={`mailto:${email}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white"
                    >
                      <Mail className="h-3.5 w-3.5" /> {email}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setChatOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    {isOwner ? "Chat Renter" : "Chat Owner"}
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-neutral-200 pt-4 text-xs dark:border-zinc-800 sm:grid-cols-4">
                <div className="rounded-xl bg-neutral-50 p-3 dark:bg-zinc-900">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Location / City</p>
                  <p className="mt-0.5 font-semibold">{city || "Tanzania"}</p>
                </div>
                {isOwner ? (
                  <>
                    <div className="rounded-xl bg-neutral-50 p-3 dark:bg-zinc-900">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Driving Licence</p>
                      <p className="mt-0.5 font-mono font-semibold">{rInfo?.driving_licence_no || "On file / Verify at handover"}</p>
                    </div>
                    <div className="rounded-xl bg-neutral-50 p-3 dark:bg-zinc-900">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">NIDA / Passport</p>
                      <p className="mt-0.5 font-mono font-semibold">{rInfo?.nida_or_passport_masked || "Verified at handover"}</p>
                    </div>
                    <div className="rounded-xl bg-neutral-50 p-3 dark:bg-zinc-900">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Emergency Contact</p>
                      <p className="mt-0.5 font-semibold truncate">
                        {rInfo?.emergency_contact_name
                          ? `${rInfo.emergency_contact_name} (${rInfo.emergency_contact_phone || ""})`
                          : "Not listed"}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="rounded-xl bg-neutral-50 p-3 dark:bg-zinc-900">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Host Phone</p>
                      <p className="mt-0.5 font-semibold">{oInfo?.phone || "Available via Chat"}</p>
                    </div>
                    <div className="rounded-xl bg-neutral-50 p-3 dark:bg-zinc-900">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Host Email</p>
                      <p className="mt-0.5 truncate font-semibold">{oInfo?.email || "—"}</p>
                    </div>
                    <div className="rounded-xl bg-neutral-50 p-3 dark:bg-zinc-900">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Business / TIN</p>
                      <p className="mt-0.5 font-mono font-semibold">{oInfo?.tin_number || "Verified Fleet Host"}</p>
                    </div>
                  </>
                )}
              </div>
            </section>
          );
        })()}

        {/* ============================================================
            TWO-COLUMN BODY: FULL AGREEMENT & OPERATIONS + FINANCIAL SIDEBAR
            ============================================================ */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT 8 COLS: DIRECT PAYMENT, AGREEMENT, SIGNATURES, INSPECTIONS, FINES, REVIEWS */}
          <div className="space-y-6 lg:col-span-8">
            {/* 0. DIRECT MOBILE MONEY & CASH PAYMENT SECTION */}
            <BookingPaymentSection
              bookingId={booking.id}
              portalRole={portalRole}
              onPaymentChanged={handlePaymentChanged}
              onOpenReceipt={handleOpenReceipt}
            />

            {/* 1. FULL DIGITAL RENTAL AGREEMENT DOCUMENT */}
            <section className="rv-surface rounded-3xl border p-5 shadow-sm sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                    <FileSignature className="h-3.5 w-3.5" /> Vehicle-Specific Rental Agreement
                  </p>
                  <h3 className="mt-0.5 font-display text-lg font-bold">Legal Contract &amp; Terms</h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {booking.custom_agreement_text && (
                    <button
                      type="button"
                      onClick={() => copyText("agreement", booking.custom_agreement_text || "")}
                      className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1.5 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
                    >
                      {copiedKey === "agreement" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      {copiedKey === "agreement" ? "Copied" : "Copy"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1.5 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
                  >
                    <Printer className="h-3 w-3" /> Print
                  </button>
                  {isOwner && (
                    <>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleGenerateCarAgreement}
                        className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-white cursor-pointer"
                      >
                        <Sparkles className="h-3 w-3" /> Regenerate
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editingAgreement) {
                            setEditingAgreement(false);
                          } else {
                            syncAgreementDraft(booking);
                            setEditingAgreement(true);
                          }
                        }}
                        className="rounded-full bg-[#0A0A0A] px-3.5 py-1.5 text-[11px] font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                      >
                        {editingAgreement ? "Close Editor" : "Edit Clauses"}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* SHA-256 Hash Stamp */}
              {booking.agreement_hash && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      Immutable SHA-256 Hash:{" "}
                      <strong className="font-mono">{booking.agreement_hash.slice(0, 28)}…</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText("hash", booking.agreement_hash || "")}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-600/30 px-2.5 py-0.5 text-[10px] font-bold cursor-pointer"
                  >
                    {copiedKey === "hash" ? "Copied" : "Copy Hash"}
                  </button>
                  {booking.agreement_pdf_available && (
                    <button
                      type="button"
                      onClick={handleDownloadAgreement}
                      disabled={busyAction === "download-agreement"}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-600/30 px-2.5 py-0.5 text-[10px] font-bold disabled:opacity-50 cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      {busyAction === "download-agreement" ? "Preparing…" : "Download Agreement"}
                    </button>
                  )}
                </div>
              )}

              {/* Policy Summary Strip */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-neutral-400">
                    <Fuel className="h-3 w-3" /> Fuel Policy
                  </p>
                  <p className="mt-1 text-xs font-semibold">{booking.fuel_policy || "Return same level"}</p>
                </div>
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-neutral-400">
                    <Clock className="h-3 w-3" /> Late Penalty
                  </p>
                  <p className="mt-1 text-xs font-semibold tabular-nums">
                    {formatPrice(booking.late_fee_per_day_tzs || 50000)} / day
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-neutral-400">
                    <MapPin className="h-3 w-3" /> Operating Zone
                  </p>
                  <p className="mt-1 text-xs font-semibold">{booking.intended_zone}</p>
                </div>
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-neutral-400">
                    <Globe className="h-3 w-3" /> Cross-Border
                  </p>
                  <p className="mt-1 text-xs font-semibold">
                    {booking.cross_border_requested ? "COMESA Requested" : "Tanzania Only"}
                  </p>
                </div>
              </div>

              {/* Owner Inline Clause Editor OR Full Contract Document */}
              {isOwner && editingAgreement ? (
                <div className="space-y-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-neutral-500">
                      Fuel Policy
                      <input
                        value={fuelPolicyDraft}
                        onChange={(e) => setFuelPolicyDraft(e.target.value)}
                        className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                      />
                    </label>
                    <label className="text-xs font-semibold text-neutral-500">
                      Late Return Fee (TZS / day)
                      <input
                        type="number"
                        value={lateFeeDraft}
                        onChange={(e) => setLateFeeDraft(Number(e.target.value))}
                        className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                      />
                    </label>
                  </div>
                  <textarea
                    rows={12}
                    value={agreementDraft}
                    onChange={(e) => setAgreementDraft(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                  />
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    Note: Editing clauses resets existing signatures so both parties re-verify the revised contract.
                  </p>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingAgreement(false)}
                      className="rounded-full border border-neutral-300 px-4 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busyAction === "save-agreement"}
                      onClick={handleSaveAgreement}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      {busyAction === "save-agreement" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Save Agreement Clauses
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50/80 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-neutral-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 sm:p-5">
                  {booking.custom_agreement_text ||
                    `MyRydeLink STANDARD RENTAL AGREEMENT (${booking.booking_ref})\n\nVehicle: ${booking.vehicle_title}\nDates: ${booking.start_date} to ${booking.end_date}\nRoute: ${booking.pickup_city} → ${booking.dropoff_city}\nTotal Payable: ${formatPrice(booking.total_amount_tzs)}`}
                </div>
              )}

              {/* Co-Driver Details if provided */}
              {booking.co_driver_name && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
                  Authorized Co-Driver: <strong>{booking.co_driver_name}</strong>
                  {booking.co_driver_licence ? ` · Licence # ${booking.co_driver_licence}` : ""}
                </div>
              )}

              {/* Dual Cryptographic Signature Blocks */}
              <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
                {/* Owner Signature Card */}
                <div className="rounded-2xl border border-neutral-200 p-4 dark:border-zinc-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Fleet Owner / Lessor
                    </span>
                    {booking.owner_signed_at ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> Signed
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                        Pending
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-bold">{booking.owner_name || "Fleet Owner"}</p>

                  {booking.owner_signed_at ? (
                    <div className="mt-3 space-y-2">
                      {booking.owner_signature_data && (
                        <div className="flex h-20 items-center justify-center rounded-xl border border-neutral-200 bg-white p-2">
                          <img
                            src={booking.owner_signature_data}
                            alt="Owner digital signature"
                            className="max-h-16 max-w-full object-contain"
                          />
                        </div>
                      )}
                      <p className="text-[11px] text-neutral-500">{sigMethodLabel(booking.owner_signature_method)}</p>
                      <p className="text-[10px] text-neutral-400">Signed {formatDateTime(booking.owner_signed_at)}</p>
                    </div>
                  ) : isOwner && booking.status !== "CANCELLED" ? (
                    <button
                      type="button"
                      onClick={() => setSignOpen(true)}
                      className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      <FileSignature className="h-3.5 w-3.5" /> Sign as Owner
                    </button>
                  ) : (
                    <p className="mt-3 text-xs text-neutral-400">Awaiting owner digital signature.</p>
                  )}
                </div>

                {/* Renter Signature Card */}
                <div className="rounded-2xl border border-neutral-200 p-4 dark:border-zinc-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Renter / Lessee
                    </span>
                    {booking.renter_signed_at ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> Signed
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                        Pending
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-bold">{booking.renter_name || "Renter"}</p>

                  {booking.renter_signed_at ? (
                    <div className="mt-3 space-y-2">
                      {booking.renter_signature_data && (
                        <div className="flex h-20 items-center justify-center rounded-xl border border-neutral-200 bg-white p-2">
                          <img
                            src={booking.renter_signature_data}
                            alt="Renter digital signature"
                            className="max-h-16 max-w-full object-contain"
                          />
                        </div>
                      )}
                      <p className="text-[11px] text-neutral-500">{sigMethodLabel(booking.renter_signature_method)}</p>
                      <p className="text-[10px] text-neutral-400">Signed {formatDateTime(booking.renter_signed_at)}</p>
                    </div>
                  ) : !isOwner && booking.status !== "CANCELLED" ? (
                    <button
                      type="button"
                      onClick={() => setSignOpen(true)}
                      className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      <FileSignature className="h-3.5 w-3.5" /> Sign as Renter
                    </button>
                  ) : (
                    <p className="mt-3 text-xs text-neutral-400">Awaiting renter digital signature.</p>
                  )}
                </div>
              </div>
            </section>

            {/* 2. HANDOVER PIN, 5-GATE ACTIVATION & VEHICLE INSPECTIONS */}
            <section className="rv-surface rounded-3xl border p-5 shadow-sm sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                    Authoritative Rental Activation &amp; Condition Ledger
                  </p>
                  <h3 className="font-display text-base font-bold">Activation Gates, PIN Lock &amp; Inspections</h3>
                </div>
              </div>

              {/* 5-Gate Activation Readiness Checklist (Section 7) */}
              {(() => {
                const payConfirmed = ["OWNER_CONFIRMED", "VERIFIED"].includes(
                  paymentDetail?.payment_status || booking.payment_status || ""
                );
                const gates = [
                  {
                    label: "Owner accepted booking",
                    ok: ["OWNER_APPROVED", "READY_FOR_HANDOVER", "ACTIVE", "COMPLETED"].includes(booking.status),
                  },
                  {
                    label: "Renter accepted terms & signed",
                    ok: Boolean(booking.renter_signed_at),
                  },
                  {
                    label: "Both signed same agreement (SHA-256)",
                    ok: Boolean(booking.owner_signed_at && booking.renter_signed_at && booking.agreement_hash),
                  },
                  {
                    label: "Full payment confirmed by owner",
                    ok: payConfirmed,
                  },
                  {
                    label: "Handover inspection & 6-digit PIN confirmed",
                    ok: Boolean(booking.handover_inspection) && Boolean(booking.handover_confirmed_at || booking.activated_at),
                  },
                ];
                return (
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/50 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Rental Countdown Activation Requirements (Countdown starts only after all 5)
                    </p>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {gates.map((g, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-xs">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                              g.ok
                                ? "bg-emerald-600 text-white"
                                : "border border-neutral-300 text-neutral-400 dark:border-zinc-700"
                            }`}
                          >
                            {g.ok ? <Check className="h-2.5 w-2.5" /> : idx + 1}
                          </span>
                          <span className={g.ok ? "font-medium" : "text-neutral-500"}>{g.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Authoritative Server-Synced Live Countdown (Isolated so page never re-renders every second!) */}
              {booking.status === "ACTIVE" && (booking.current_return_deadline || booking.original_return_deadline) && (
                <ActiveReturnCountdown
                  deadlineIso={booking.current_return_deadline || booking.original_return_deadline || ""}
                  originalDeadlineIso={booking.original_return_deadline}
                  clockOffsetMs={clockOffsetMs}
                />
              )}

              {/* Mutual Extension Amendments History */}
              {(booking.extension_history || []).length > 0 && (
                <div className="space-y-2 rounded-2xl border border-neutral-200 p-3.5 text-xs dark:border-zinc-800">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Signed Extension Amendments (Original Deadline Preserved)
                  </p>
                  {(booking.extension_history || []).map((ext) => (
                    <div
                      key={ext.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-neutral-50 px-3 py-2 dark:bg-zinc-900"
                    >
                      <div>
                        <span className="font-mono font-bold">{ext.id}</span> · +{ext.extra_days} day(s) (
                        {formatPrice(ext.extra_cost_tzs)}) → {ext.proposed_end_date}
                        <p className="text-[10px] text-neutral-500">Status: {ext.status.replace(/_/g, " ")}</p>
                      </div>
                      {isOwner && ext.status === "PENDING_OWNER_APPROVAL" && (
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => handleApproveExtension(ext.id)}
                          className="rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          Approve Amendment
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Renter Handover PIN Box */}
              {!isOwner && booking.handover_pin && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex items-center gap-2.5">
                    <KeyRound className="h-5 w-5 text-emerald-600" />
                    <div>
                      <p className="text-xs font-bold">6-Digit Physical Handover PIN</p>
                      <p className="text-[11px] text-neutral-500">Present this code to the owner at pickup to start the rental clock.</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xl font-extrabold tracking-[0.22em]">{booking.handover_pin}</span>
                    <button
                      type="button"
                      onClick={() => copyText("pin", booking.handover_pin || "")}
                      className="rounded-full border border-neutral-200 p-1.5 hover:border-[#0A0A0A] dark:border-zinc-700 cursor-pointer"
                      aria-label="Copy PIN"
                    >
                      {copiedKey === "pin" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Owner Handover PIN Activation Form */}
              {isOwner && booking.status === "READY_FOR_HANDOVER" && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4">
                  <div>
                    <p className="text-xs font-bold">Verify Renter&apos;s 6-Digit Handover PIN</p>
                    <p className="text-[11px] text-neutral-600 dark:text-zinc-300">
                      Ask the renter for their pickup PIN to activate the live rental countdown.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="6-digit PIN"
                      className="h-9 w-32 rounded-full border border-neutral-300 bg-white px-3.5 font-mono text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={busyAction !== null || pinInput.trim().length < 6}
                      onClick={() => handleStatusChange("ACTIVE", pinInput.trim())}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5" /> Activate Trip
                    </button>
                  </div>
                </div>
              )}

              {/* Handover & Return Inspection Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(["handover", "return"] as const).map((phase) => {
                  const rec = phase === "handover" ? booking.handover_inspection : booking.return_inspection;
                  return (
                    <div key={phase} className="rounded-2xl border border-neutral-200 p-4 dark:border-zinc-800 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold capitalize">{phase} Inspection</span>
                        <button
                          type="button"
                          onClick={() => setInspectionPhase(phase)}
                          className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                        >
                          <ClipboardCheck className="h-3 w-3" />
                          {rec ? "Update" : "Record"}
                        </button>
                      </div>
                      {rec ? (
                        <div className="space-y-1.5 text-xs text-neutral-600 dark:text-zinc-300">
                          <p>
                            Odometer: <strong>{rec.odometer_km.toLocaleString()} km</strong> · Fuel:{" "}
                            <strong>{rec.fuel_level}</strong>
                          </p>
                          <div className="flex flex-wrap gap-1 text-[10px]">
                            {rec.exterior_ok && <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">Exterior OK</span>}
                            {rec.interior_ok && <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">Interior OK</span>}
                            {rec.spare_tyre_ok && <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">Spare Tyre</span>}
                            {rec.keys_handed && <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">Keys &amp; Docs</span>}
                          </div>
                          {rec.notes && <p className="italic text-neutral-500">&ldquo;{rec.notes}&rdquo;</p>}
                          {rec.recorded_at && (
                            <p className="text-[10px] text-neutral-400">
                              By {rec.recorded_by || "Party"} · {formatDateTime(rec.recorded_at)}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-neutral-400">No {phase} checklist logged yet.</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 3. TRAFFIC FINES / E-FINE RECONCILIATION */}
            {(isOwner || (booking.fines && booking.fines.length > 0)) && (
              <section className="rv-surface rounded-3xl border p-5 shadow-sm sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                      Compliance &amp; Citations
                    </p>
                    <h3 className="font-display text-base font-bold">
                      Traffic Fines / e-Fines ({(booking.fines || []).length})
                    </h3>
                  </div>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setShowFineForm((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {showFineForm ? "Close Form" : "Log Traffic Fine"}
                    </button>
                  )}
                </div>

                {(booking.fines || []).length > 0 ? (
                  <div className="space-y-2">
                    {(booking.fines || []).map((f) => (
                      <div
                        key={f.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        <div>
                          <span className="font-mono font-bold">{f.reference}</span>
                          <span className="mx-2 text-neutral-400">·</span>
                          <span>{f.reason}</span>
                          <p className="mt-0.5 text-[10px] text-neutral-400">Date: {f.infraction_date}</p>
                        </div>
                        <span className="font-display font-bold text-red-600 tabular-nums">
                          -{formatPrice(f.amount_tzs)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-neutral-500">No traffic citations recorded for this trip.</p>
                )}

                {isOwner && showFineForm && (
                  <form
                    onSubmit={handleLogFine}
                    className="grid grid-cols-1 gap-2.5 rounded-2xl border border-amber-300/60 bg-amber-50/60 p-4 text-xs dark:border-amber-900/50 dark:bg-amber-950/20 sm:grid-cols-4"
                  >
                    <input
                      required
                      value={fineRef}
                      onChange={(e) => setFineRef(e.target.value)}
                      placeholder="TZ Police e-Fine #"
                      className="h-9 rounded-xl border border-neutral-200 bg-white px-3 dark:border-zinc-700 dark:bg-zinc-900"
                    />
                    <input
                      required
                      value={fineReason}
                      onChange={(e) => setFineReason(e.target.value)}
                      placeholder="Speeding / Parking citation"
                      className="h-9 rounded-xl border border-neutral-200 bg-white px-3 sm:col-span-2 dark:border-zinc-700 dark:bg-zinc-900"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        required
                        value={fineAmount}
                        onChange={(e) => setFineAmount(Number(e.target.value))}
                        className="h-9 w-24 rounded-xl border border-neutral-200 bg-white px-2.5 dark:border-zinc-700 dark:bg-zinc-900"
                      />
                      <button
                        type="submit"
                        disabled={busyAction === "log-fine"}
                        className="flex-1 rounded-xl bg-[#0A0A0A] px-3 font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                      >
                        Log
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            {/* 4. COMPLETED TRIP RATING & REVIEW */}
            {booking.status === "COMPLETED" && (
              <section className="rv-surface rounded-3xl border p-5 shadow-sm sm:p-6 space-y-3">
                <h3 className="font-display text-base font-bold">Verified Trip Review</h3>
                {booking.rating ? (
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="flex items-center gap-1 text-amber-500">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} className={`h-4 w-4 ${s <= (booking.rating || 0) ? "fill-current" : "opacity-25"}`} />
                      ))}
                      <span className="ml-1 text-xs font-bold text-[#0A0A0A] dark:text-white">{booking.rating}.0 / 5</span>
                    </div>
                    <p className="mt-2 text-xs text-neutral-600 dark:text-zinc-300">&ldquo;{booking.review_text}&rdquo;</p>
                  </div>
                ) : !isOwner ? (
                  <form onSubmit={handleSubmitReview} className="space-y-3">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          className="p-1 cursor-pointer"
                        >
                          <Star
                            className={`h-5 w-5 ${
                              star <= reviewRating
                                ? "fill-current text-[#0A0A0A] dark:text-white"
                                : "text-neutral-300 dark:text-zinc-700"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        value={reviewText}
                        onChange={(e) => setReviewText(e.target.value)}
                        placeholder="Share how the vehicle condition & handover went..."
                        className="h-10 flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      />
                      <button
                        type="submit"
                        disabled={busyAction === "review"}
                        className="rounded-xl bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                      >
                        Submit Review
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="text-xs text-neutral-500">Renter has not submitted a review yet.</p>
                )}
              </section>
            )}
          </div>

          {/* RIGHT 4 COLS: FINANCIAL BREAKDOWN, DEPOSIT, BILLING EDITOR & RECEIPT METADATA */}
          <aside className="space-y-6 lg:col-span-4">
            <div className="rv-surface rounded-3xl border p-5 shadow-sm space-y-4 lg:sticky lg:top-20">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold">Settlement &amp; Invoice</h3>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => (editingBilling ? setEditingBilling(false) : openBillingEditor(booking))}
                    className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                  >
                    <Wallet className="h-3 w-3" />
                    {editingBilling ? "Close" : "Edit Invoice"}
                  </button>
                )}
              </div>

              {isOwner && editingBilling ? (
                <form onSubmit={handleSaveBilling} className="space-y-3 text-xs">
                  <label className="block font-semibold text-neutral-500">
                    Base Rental (TZS)
                    <input
                      type="number"
                      value={billBase}
                      onChange={(e) => setBillBase(Number(e.target.value))}
                      className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    />
                  </label>
                  <label className="block font-semibold text-neutral-500">
                    Security Deposit (TZS)
                    <input
                      type="number"
                      value={billDeposit}
                      onChange={(e) => setBillDeposit(Number(e.target.value))}
                      className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    />
                  </label>
                  <label className="block font-semibold text-neutral-500">
                    Payment Rail
                    <select
                      value={billPaymentMethod}
                      onChange={(e) => setBillPaymentMethod(e.target.value)}
                      className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    >
                      {["M-Pesa", "Mixx by Yas", "Airtel Money", "Bank Transfer", "Corporate LPO"].map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block font-semibold text-neutral-500">
                    Corporate LPO / Invoice Ref
                    <input
                      value={billLpo}
                      onChange={(e) => setBillLpo(e.target.value)}
                      placeholder="Optional LPO #"
                      className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    />
                  </label>

                  {/* Custom Line Items */}
                  <div className="space-y-1.5 pt-1">
                    <span className="font-semibold text-neutral-500">Extra Line Items</span>
                    {billItems.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between rounded-lg bg-neutral-50 px-2.5 py-1.5 dark:bg-zinc-900">
                        <span className="truncate">{it.label}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold tabular-nums">{formatPrice(it.amount_tzs)}</span>
                          <button
                            type="button"
                            onClick={() => setBillItems((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-red-500 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                    <div className="flex gap-1.5">
                      <input
                        value={newItemLabel}
                        onChange={(e) => setNewItemLabel(e.target.value)}
                        placeholder="Airport delivery..."
                        className="h-8 flex-1 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                      />
                      <input
                        type="number"
                        value={newItemAmount}
                        onChange={(e) => setNewItemAmount(Number(e.target.value))}
                        className="h-8 w-20 rounded-lg border border-neutral-200 bg-neutral-50 px-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newItemLabel.trim()) return;
                          setBillItems((p) => [...p, { label: newItemLabel.trim(), amount_tzs: Number(newItemAmount) || 0 }]);
                          setNewItemLabel("");
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busyAction === "save-billing"}
                    className="w-full rounded-full bg-[#0A0A0A] py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    Save Updated Invoice
                  </button>
                </form>
              ) : (
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Base Rental ({days}d)</span>
                    <span className="font-semibold tabular-nums">{formatPrice(booking.base_amount_tzs)}</span>
                  </div>
                  {booking.addons_amount_tzs > 0 && (
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Selected Add-Ons</span>
                      <span className="font-semibold tabular-nums">{formatPrice(booking.addons_amount_tzs)}</span>
                    </div>
                  )}
                  {(booking.selected_addons || []).length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {booking.selected_addons.map((a) => (
                        <span
                          key={a.id}
                          className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] text-neutral-600 dark:bg-zinc-900 dark:text-zinc-300"
                        >
                          {a.name_en}
                        </span>
                      ))}
                    </div>
                  )}
                  {booking.one_way_fee_tzs > 0 && (
                    <div className="flex justify-between">
                      <span className="text-neutral-500">One-Way Transfer</span>
                      <span className="font-semibold tabular-nums">{formatPrice(booking.one_way_fee_tzs)}</span>
                    </div>
                  )}
                  {(booking.invoice_items || []).map((item, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span className="text-neutral-500">{item.label}</span>
                      <span className="font-semibold tabular-nums">{formatPrice(item.amount_tzs)}</span>
                    </div>
                  ))}
                  {extraInvoiceSum === 0 && null}
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Refundable Deposit</span>
                    <span className="font-semibold tabular-nums">{formatPrice(booking.deposit_tzs)}</span>
                  </div>

                  <div className="flex justify-between border-t border-neutral-200 pt-2.5 text-sm font-bold dark:border-zinc-800">
                    <span>Total Payable</span>
                    <span className="font-display tabular-nums">{formatPrice(booking.total_amount_tzs)}</span>
                  </div>

                  {/* Owner Deposit Custody Selector */}
                  {isOwner && (
                    <div className="pt-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        Deposit Custody Status
                      </label>
                      <select
                        value={booking.deposit_status || "HELD"}
                        onChange={(e) => handleDepositUpdate(e.target.value)}
                        className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        {["HELD", "REFUND_PENDING", "REFUNDED", "PARTIALLY_DEDUCTED", "DISPUTE_HOLD"].map((st) => (
                          <option key={st} value={st}>{st.replace(/_/g, " ")}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Reference & Audit Metadata */}
              <div className="space-y-1.5 border-t border-neutral-200 pt-4 text-[11px] text-neutral-500 dark:border-zinc-800">
                <div className="flex justify-between">
                  <span>Receipt No.</span>
                  <span className="font-mono font-semibold text-[#0A0A0A] dark:text-white">
                    {booking.receipt_number || "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Transaction Ref</span>
                  <span className="font-mono font-semibold text-[#0A0A0A] dark:text-white">
                    {booking.transaction_ref || "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Voucher / LPO</span>
                  <span className="font-mono font-semibold text-[#0A0A0A] dark:text-white">
                    {booking.corporate_lpo_ref || booking.voucher_no || "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Booked On</span>
                  <span>{formatDateTime(booking.created_at)}</span>
                </div>
                {booking.paid_at && (
                  <div className="flex justify-between">
                    <span>Paid On</span>
                    <span>{formatDateTime(booking.paid_at)}</span>
                  </div>
                )}
              </div>

              {booking.notes && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="text-[10px] font-bold uppercase text-neutral-400">Booking Notes</p>
                  <p className="mt-1 text-neutral-700 dark:text-zinc-300">{booking.notes}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReceiptOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] py-2.5 text-xs font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  <ReceiptText className="h-3.5 w-3.5" /> Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 py-2.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Chat
                </button>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Modals & Bottom-to-Top Chat Sheet */}
      <SignatureDialog
        booking={signOpen ? booking : null}
        signerRole={portalRole}
        onClose={() => setSignOpen(false)}
        onSigned={(updated) => {
          setBooking(updated);
          notify(
            updated.agreement_hash
              ? `Agreement dual-signed & cryptographically locked (${updated.agreement_hash.slice(0, 12)}…)`
              : "Your digital signature has been recorded"
          );
        }}
      />

      <InspectionDialog
        booking={inspectionPhase ? booking : null}
        phase={inspectionPhase || "handover"}
        onClose={() => setInspectionPhase(null)}
        onUpdated={(updated) => {
          setBooking(updated);
          notify("Inspection checklist recorded & locked");
        }}
      />

      <ReceiptModal
        booking={receiptOpen ? booking : null}
        digitalReceipt={digitalReceipt}
        onClose={() => setReceiptOpen(false)}
      />

      <ChatDrawer
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        peerId={peerId}
        peerName={peerName}
        contextLabel={`${booking.booking_ref} · ${booking.vehicle_title || "Vehicle Rental"}`}
      />
    </div>
  );
}
