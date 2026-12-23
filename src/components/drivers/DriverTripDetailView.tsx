"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Car,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Crosshair,
  Eye,
  Flag,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  Printer,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Star,
  Upload,
  UserCheck,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { apiFetch, getApiUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { DriverBookingDetail } from "@/lib/driverApi";
import { InteractiveRouteMap } from "@/components/maps/InteractiveRouteMap";
import { ChatDrawer } from "@/components/ChatDrawer";
import { QrCodeSvg } from "@/components/receipts/QrCodeSvg";

interface DriverTripDetailViewProps {
  bookingId: string;
  portalRole: "customer" | "driver";
}

const ACCESSORIES_LIST = [
  "Spare Tyre",
  "Jack & Spanner",
  "First Aid Kit",
  "Fire Extinguisher",
  "Warning Triangle",
  "Insurance Sticker",
  "Vehicle Registration Copy",
];

const ACTIVE_TRACKING_STATES = new Set([
  "DRIVER_ARRIVING",
  "DRIVER_ARRIVED",
  "HANDOVER_PENDING",
  "TRIP_IN_PROGRESS",
  "DESTINATION_REACHED",
  "HANDOVER_COMPLETED",
]);

function resolveUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("/images/")) return url;
  return `${getApiUrl()}${url.startsWith("/") ? "" : "/"}${url}`;
}

export function DriverTripDetailView({ bookingId, portalRole }: DriverTripDetailViewProps) {
  const router = useRouter();
  const { user, token, loading: authLoading } = useAuth();
  const { formatPrice } = useCurrency();
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const loadedRef = useRef<string | null>(null);

  const [booking, setBooking] = useState<DriverBookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  // OTP inputs (driver enters customer OTP)
  const [startOtpInput, setStartOtpInput] = useState("");
  const [deliveryOtpInput, setDeliveryOtpInput] = useState("");

  // Handover Inspection Form (pre_trip / post_trip)
  const [activeChecklistPhase, setActiveChecklistPhase] = useState<"pre_trip" | "post_trip" | null>(null);
  const [chkScratches, setChkScratches] = useState("None observed");
  const [chkDamage, setChkDamage] = useState("None observed");
  const [chkFuel, setChkFuel] = useState("3/4 (75%)");
  const [chkOdo, setChkOdo] = useState(45000);
  const [chkKeys, setChkKeys] = useState(1);
  const [chkAccessories, setChkAccessories] = useState<string[]>(["Spare Tyre", "Jack & Spanner", "Insurance Sticker"]);
  const [chkPhotos, setChkPhotos] = useState<string[]>([]);
  const [chkNotes, setChkNotes] = useState("");
  const [chkDisagree, setChkDisagree] = useState("");
  const chkPhotoRef = useRef<HTMLInputElement | null>(null);

  // Live GPS Broadcaster (Driver side — consent-based!)
  const [sharingGps, setSharingGps] = useState(false);
  const watchIdRef = useRef<number | null>(null);

  // Direct Payment Form (Customer side) + Proof Image Upload & Viewer
  const [payMethod, setPayMethod] = useState("M-Pesa");
  const [payerPhone, setPayerPhone] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [proofIsPdf, setProofIsPdf] = useState(false);
  const [showProofModal, setShowProofModal] = useState(false);
  const [loadingProof, setLoadingProof] = useState(false);
  const [confirmPayStep, setConfirmPayStep] = useState(false);
  const proofFileRef = useRef<HTMLInputElement | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectPay, setShowRejectPay] = useState(false);

  // Incident / SOS Form
  const [showIncidentForm, setShowIncidentForm] = useState(false);
  const [incKind, setIncKind] = useState("DAMAGE_REPORT");
  const [incDesc, setIncDesc] = useState("");

  // Mutual Review Form
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewText, setReviewText] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setError(null);
    setTimeout(() => setToast(null), 4500);
  };

  const copyVal = (k: string, v: string) => {
    navigator.clipboard?.writeText(v).catch(() => {});
    setCopied(k);
    setTimeout(() => setCopied(null), 2000);
  };

  const loadBooking = useCallback(
    async (silent = false) => {
      const activeToken = tokenRef.current;
      if (!activeToken || !bookingId) return;
      if (!silent) setLoading(true);
      try {
        const res = await apiFetch<DriverBookingDetail>(`/api/driver-bookings/${bookingId}`, {}, activeToken);
        setBooking(res);
        if (!silent) {
          setPayMethod(res.payment_method || "M-Pesa");
          setPayerPhone(res.payer_phone || user?.phone || "");
          const odo = Number(res.vehicle_snapshot?.odometer_km || 0);
          if (odo > 0) setChkOdo(odo);
        }
      } catch (err) {
        if (!silent) setError(err instanceof Error ? err.message : "Could not load driver booking");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [bookingId, user?.phone]
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace(`/auth?next=${encodeURIComponent(`/${portalRole === "driver" ? "driver/trips" : "renter/driver-trips"}/${bookingId}`)}`);
      return;
    }
    if (token && loadedRef.current !== bookingId) {
      loadedRef.current = bookingId;
      loadBooking(false);
    }
  }, [authLoading, user, token, bookingId, portalRole, router, loadBooking]);

  // Silent background refresh ONLY during active live tracking (never resets modals or forms!)
  const isTrackingActive = Boolean(booking && ACTIVE_TRACKING_STATES.has(booking.status));
  useEffect(() => {
    if (!isTrackingActive) return;
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        loadBooking(true);
      }
    }, 8000);
    return () => clearInterval(id);
  }, [isTrackingActive, loadBooking]);

  // Stop geolocation watch cleanly on unmount or trip completion
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const sendLocationPoint = async (lat: number, lng: number, speedKmh?: number | null, heading?: number | null) => {
    const activeToken = tokenRef.current;
    if (!activeToken || !booking) return;
    try {
      await apiFetch(
        `/api/driver-bookings/${booking.id}/location`,
        {
          method: "POST",
          body: JSON.stringify({ lat, lng, speed_kmh: speedKmh ?? undefined, heading: heading ?? undefined }),
        },
        activeToken
      );
      loadBooking(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send live GPS ping");
    }
  };

  const toggleLiveGpsShare = () => {
    if (sharingGps) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setSharingGps(false);
      return;
    }
    if (!navigator.geolocation) {
      setError("Browser geolocation unavailable on this device.");
      return;
    }
    setSharingGps(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const kmh = pos.coords.speed != null && pos.coords.speed >= 0 ? pos.coords.speed * 3.6 : undefined;
        sendLocationPoint(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6)),
          kmh,
          pos.coords.heading
        );
      },
      () => {
        setSharingGps(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  };

  const handleAccept = async () => {
    if (!tokenRef.current || !booking) return;
    setBusy("accept");
    setError(null);
    try {
      const updated = await apiFetch<DriverBookingDetail>(`/api/driver-bookings/${booking.id}/accept`, { method: "POST" }, tokenRef.current);
      setBooking(updated);
      notify("Booking accepted! Customer has received your verified driver identity card & Trip Start OTP.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept booking");
    } finally {
      setBusy(null);
    }
  };

  const handleDecline = async () => {
    if (!tokenRef.current || !booking) return;
    setBusy("decline");
    try {
      await apiFetch(`/api/driver-bookings/${booking.id}/decline`, { method: "POST" }, tokenRef.current);
      router.push("/driver");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not decline booking");
    } finally {
      setBusy(null);
    }
  };

  const handleTransition = async (nextStatus: string, reason?: string) => {
    if (!tokenRef.current || !booking) return;
    setBusy(nextStatus);
    setError(null);
    try {
      const updated = await apiFetch<DriverBookingDetail>(
        `/api/driver-bookings/${booking.id}/status`,
        { method: "PATCH", body: JSON.stringify({ status: nextStatus, reason }) },
        tokenRef.current
      );
      setBooking(updated);
      notify(`Trip status updated to ${nextStatus.replace(/_/g, " ")}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed");
    } finally {
      setBusy(null);
    }
  };

  const handleSaveInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenRef.current || !booking || !activeChecklistPhase) return;
    setBusy("inspection");
    setError(null);
    try {
      const updated = await apiFetch<DriverBookingDetail>(
        `/api/driver-bookings/${booking.id}/inspection`,
        {
          method: "POST",
          body: JSON.stringify({
            phase: activeChecklistPhase,
            scratches: chkScratches,
            existing_damage: chkDamage,
            fuel_level: chkFuel,
            odometer_km: Number(chkOdo) || 0,
            accessories: chkAccessories,
            keys_count: Number(chkKeys) || 1,
            photos: chkPhotos,
            notes: chkNotes.trim() || undefined,
            disagreement_note: chkDisagree.trim() || undefined,
            confirm: true,
          }),
        },
        tokenRef.current
      );
      setBooking(updated);
      setActiveChecklistPhase(null);
      setChkDisagree("");
      notify(`${activeChecklistPhase === "pre_trip" ? "Pre-Trip" : "Post-Trip"} handover inspection confirmed!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit handover checklist");
    } finally {
      setBusy(null);
    }
  };

  const handleStartTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenRef.current || !booking) return;
    setBusy("start");
    setError(null);
    try {
      const updated = await apiFetch<DriverBookingDetail>(
        `/api/driver-bookings/${booking.id}/start-trip`,
        { method: "POST", body: JSON.stringify({ otp_code: startOtpInput.trim() }) },
        tokenRef.current
      );
      setBooking(updated);
      setStartOtpInput("");
      notify("Trip started! Authorized live GPS tracking is now active.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start trip");
    } finally {
      setBusy(null);
    }
  };

  const handleCompleteTrip = async () => {
    if (!tokenRef.current || !booking) return;
    setBusy("complete");
    setError(null);
    try {
      const updated = await apiFetch<DriverBookingDetail>(
        `/api/driver-bookings/${booking.id}/complete-trip`,
        {
          method: "POST",
          body: JSON.stringify({
            delivery_otp: portalRole === "driver" ? deliveryOtpInput.trim() || undefined : undefined,
            recipient_confirmed: true,
          }),
        },
        tokenRef.current
      );
      setBooking(updated);
      setDeliveryOtpInput("");
      notify("Vehicle delivery confirmed — trip completed!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete trip");
    } finally {
      setBusy(null);
    }
  };

  const handleUploadPaymentProof = async (file: File) => {
    if (!tokenRef.current || !booking) return;
    setUploadingProof(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file, file.name);
      const res = await fetch(`${getApiUrl()}/api/driver-bookings/${booking.id}/payment/evidence`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenRef.current}` },
        body: fd,
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(d?.detail || "Could not upload payment proof image");
      }
      setBooking((prev) => (prev ? { ...prev, has_payment_evidence: true } : prev));
      setProofIsPdf(file.type === "application/pdf");
      setProofPreviewUrl(URL.createObjectURL(file));
      notify("Payment proof image uploaded! Now tap 'Notify Driver — Payment Sent' if you haven't already.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment proof upload failed");
    } finally {
      setUploadingProof(false);
    }
  };

  const handleViewPaymentProof = async () => {
    if (!tokenRef.current || !booking) return;
    setLoadingProof(true);
    setError(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/driver-bookings/${booking.id}/payment/evidence`, {
        headers: { Authorization: `Bearer ${tokenRef.current}` },
      });
      if (!res.ok) throw new Error("Could not load payment proof image");
      const contentType = res.headers.get("content-type") || "";
      const blob = await res.blob();
      setProofIsPdf(contentType.includes("pdf"));
      setProofPreviewUrl(URL.createObjectURL(blob));
      setShowProofModal(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load payment proof");
    } finally {
      setLoadingProof(false);
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenRef.current || !booking) return;
    const isCash = payMethod.toLowerCase() === "cash";
    if (!isCash && !payerPhone.trim()) {
      setError("Please enter the mobile money phone number you used to pay.");
      return;
    }
    setBusy("pay-submit");
    setError(null);
    try {
      const updated = await apiFetch<DriverBookingDetail>(
        `/api/driver-bookings/${booking.id}/payment/submit`,
        {
          method: "POST",
          body: JSON.stringify({
            payment_method: payMethod,
            payer_phone: isCash ? undefined : payerPhone.trim(),
          }),
        },
        tokenRef.current
      );
      setBooking(updated);
      notify("Payment submitted! Your driver has been notified to verify and confirm receipt.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit payment");
    } finally {
      setBusy(null);
    }
  };

  const handleConfirmPayment = async () => {
    if (!tokenRef.current || !booking) return;
    setBusy("pay-confirm");
    setError(null);
    try {
      const updated = await apiFetch<DriverBookingDetail>(
        `/api/driver-bookings/${booking.id}/payment/confirm`,
        { method: "POST", body: JSON.stringify({ notes: "Verified received" }) },
        tokenRef.current
      );
      setBooking(updated);
      setConfirmPayStep(false);
      notify(`Payment confirmed! Official receipt #${updated.receipt_number} issued.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm payment");
    } finally {
      setBusy(null);
    }
  };

  const handleRejectPayment = async () => {
    if (!tokenRef.current || !booking || rejectReason.trim().length < 5) return;
    setBusy("pay-reject");
    try {
      const updated = await apiFetch<DriverBookingDetail>(
        `/api/driver-bookings/${booking.id}/payment/reject`,
        { method: "POST", body: JSON.stringify({ reason: rejectReason.trim() }) },
        tokenRef.current
      );
      setBooking(updated);
      setShowRejectPay(false);
      setRejectReason("");
      notify("Payment rejected — customer notified to verify and resubmit.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reject payment");
    } finally {
      setBusy(null);
    }
  };

  const handleSos = async () => {
    if (!tokenRef.current || !booking) return;
    setBusy("sos");
    try {
      await apiFetch(
        `/api/driver-bookings/${booking.id}/incidents`,
        {
          method: "POST",
          body: JSON.stringify({
            kind: "SOS_EMERGENCY",
            severity: "CRITICAL",
            description: `Emergency SOS triggered by ${portalRole} on booking ${booking.booking_ref}. Immediate assistance requested.`,
          }),
        },
        tokenRef.current
      );
      loadBooking(true);
      notify("EMERGENCY SOS sent to MyRydeLink Operations & Admins immediately!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "SOS failed");
    } finally {
      setBusy(null);
    }
  };

  const handleReportIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenRef.current || !booking || incDesc.trim().length < 5) return;
    setBusy("incident");
    try {
      await apiFetch(
        `/api/driver-bookings/${booking.id}/incidents`,
        {
          method: "POST",
          body: JSON.stringify({
            kind: incKind,
            severity: incKind === "SOS_EMERGENCY" ? "CRITICAL" : "HIGH",
            description: incDesc.trim(),
          }),
        },
        tokenRef.current
      );
      setShowIncidentForm(false);
      setIncDesc("");
      loadBooking(true);
      notify("Incident report logged and escalated to MyRydeLink support.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit incident");
    } finally {
      setBusy(null);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenRef.current || !booking || reviewText.trim().length < 3) return;
    setBusy("review");
    try {
      const updated = await apiFetch<DriverBookingDetail>(
        `/api/driver-bookings/${booking.id}/review`,
        { method: "POST", body: JSON.stringify({ rating: reviewStars, review: reviewText.trim() }) },
        tokenRef.current
      );
      setBooking(updated);
      notify("Review published!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit review");
    } finally {
      setBusy(null);
    }
  };

  const uploadChecklistPhoto = async (file: File) => {
    if (!tokenRef.current) return;
    try {
      const fd = new FormData();
      fd.append("file", file, file.name);
      const res = await fetch(`${getApiUrl()}/api/uploads/vehicle-photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenRef.current}` },
        body: fd,
      });
      if (!res.ok) throw new Error("Upload failed");
      const d = (await res.json()) as { url: string };
      setChkPhotos((prev) => [...prev, d.url]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed");
    }
  };

  if (authLoading || loading) {
    return (
      <div className="rv-page flex min-h-screen items-center justify-center p-6">
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading driver trip &amp; live map…
        </div>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="rv-page flex min-h-screen items-center justify-center p-6 text-center">
        <div className="rv-surface max-w-md rounded-3xl border p-8">
          <p className="font-display text-lg font-bold">Driver Booking Not Found</p>
          <p className="mt-1 text-xs text-neutral-500">{error || "You do not have access to this booking."}</p>
          <Link
            href={portalRole === "driver" ? "/driver" : "/renter?tab=hire_driver"}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Link>
        </div>
      </div>
    );
  }

  const isDriver = portalRole === "driver";
  const customerBackHref =
    user?.account_type === "business"
      ? "/owner?tab=driver_trips"
      : user?.account_type === "driver"
      ? "/driver?tab=my_hires"
      : "/renter?tab=driver_trips";
  const backHref = isDriver
    ? user?.account_type === "business"
      ? "/owner?tab=drive_earn"
      : user?.account_type === "individual"
      ? "/renter?tab=drive_earn"
      : "/driver"
    : customerBackHref;
  const drv = booking.assigned_driver;
  const veh = booking.vehicle_snapshot || {};
  const preDualOk = Boolean(
    booking.pre_trip_inspection?.customer_confirmed_at && booking.pre_trip_inspection?.driver_confirmed_at
  );
  const peerId = isDriver ? booking.customer?.user_id || "" : drv?.user_id || "";
  const peerName = isDriver ? booking.customer?.full_name || "Customer" : drv?.full_name || "Driver";
  const verifyReceiptUrl =
    booking.receipt_verification_token && typeof window !== "undefined"
      ? `${window.location.origin}/verify/driver-receipt/${booking.receipt_verification_token}`
      : "";

  return (
    <div className="rv-page min-h-screen pb-12">
      {/* Header */}
      <header className="rv-surface sticky top-0 z-30 border-b px-4 py-3 backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold dark:border-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isDriver ? "Driver Console" : "Driver Trips"}</span>
            </Link>
            <div className="min-w-0">
              <h1 className="truncate font-display text-sm font-bold">
                Pro Driver · <span className="font-mono">{booking.booking_ref}</span>
              </h1>
              <p className="truncate text-[11px] text-neutral-500">
                {booking.status.replace(/_/g, " ")} · {booking.booking_type.replace(/_/g, " ")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {drv && (
              <button
                type="button"
                onClick={() => document.getElementById("driver-payment-section")?.scrollIntoView({ behavior: "smooth" })}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {booking.payment_status === "CONFIRMED" ? "Receipt" : isDriver ? "Confirm Payment" : "Pay Driver"}
                </span>
              </button>
            )}
            {peerId && (
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Chat</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => loadBooking(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 dark:border-zinc-800 cursor-pointer"
              title="Refresh status"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            {ACTIVE_TRACKING_STATES.has(booking.status) && (
              <button
                type="button"
                disabled={busy === "sos"}
                onClick={handleSos}
                className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
              >
                <AlertOctagon className="h-3.5 w-3.5" /> SOS
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
        {toast && (
          <div className="rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-semibold text-white">{toast}</div>
        )}
        {error && (
          <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </div>
        )}
        {booking.route_deviation_alert && (
          <div className="flex items-center gap-2 rounded-2xl border border-red-400 bg-red-50 px-4 py-3 text-xs font-bold text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Safety Alert: Vehicle deviated significantly from the expected route corridor. Check the live map or contact your driver.
          </div>
        )}

        {/* ============================================================
            1. VERIFIED DRIVER IDENTITY CARD (SHOWN ONCE DRIVER ACCEPTS!)
            ============================================================ */}
        {drv ? (
          <section className="rv-surface rounded-3xl border border-emerald-500/35 p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-neutral-200 dark:border-zinc-800">
              <div>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" /> Verified Assigned Professional Driver
                </p>
                <h2 className="mt-0.5 font-display text-lg font-bold">
                  Verify Your Driver Upon Arrival
                </h2>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                ETA ~{drv.eta_minutes} min · ★ {drv.rating_avg.toFixed(2)}
              </span>
            </div>

            <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="h-24 w-24 shrink-0 overflow-hidden rounded-3xl border-2 border-emerald-500/40 bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                {resolveUrl(drv.profile_photo_url) ? (
                  <img src={resolveUrl(drv.profile_photo_url)!} alt={drv.full_name} className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center font-display text-2xl font-bold">
                    {drv.full_name.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="grid flex-1 grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <p className="text-[10px] uppercase text-neutral-400">Full Legal Name</p>
                  <p className="font-display text-sm font-bold">{drv.full_name}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-neutral-400">Verified Phone</p>
                  <a href={`tel:${drv.phone || ""}`} className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700 hover:underline dark:text-emerald-400">
                    <Phone className="h-3 w-3" /> {drv.phone || "—"}
                  </a>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-neutral-400">Email Address</p>
                  <p className="inline-flex items-center gap-1 truncate font-semibold">
                    <Mail className="h-3 w-3 shrink-0" /> {drv.email || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-neutral-400">Identity Document (Verified)</p>
                  <p className="font-mono font-bold">
                    {drv.identity_doc_type} · {drv.identity_doc_masked || "Verified"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-neutral-400">Driving Licence &amp; Classes</p>
                  <p className="font-mono font-bold">
                    {drv.licence_number || "Verified"} ({drv.licence_categories.join(", ")})
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-neutral-400">Experience &amp; Languages</p>
                  <p className="font-semibold">
                    {drv.years_experience} yrs · {drv.languages.join(", ")}
                  </p>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="rv-surface rounded-3xl border border-amber-300/70 bg-amber-50/50 p-5 text-xs dark:border-amber-900/50 dark:bg-amber-950/20">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-amber-900 dark:text-amber-200">
                  {booking.status === "PENDING_DRIVER"
                    ? isDriver
                      ? "New Professional Driver Job Request Available"
                      : "Waiting for Verified Driver Acceptance…"
                    : `Booking Status: ${booking.status.replace(/_/g, " ")}`}
                </p>
                <p className="mt-0.5 text-amber-800/80 dark:text-amber-300/80">
                  {isDriver
                    ? "Accepting locks this trip exclusively to you and shares your verified driver card with the customer."
                    : "Once a verified driver accepts, their photo, full name, phone, email, licence, and masked ID verification card appear here immediately."}
                </p>
              </div>
              {isDriver && booking.status === "PENDING_DRIVER" && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={handleDecline}
                    className="rounded-full border border-red-300 bg-white px-4 py-2 font-semibold text-red-600 dark:border-red-900 dark:bg-zinc-900 cursor-pointer"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={handleAccept}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 font-bold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    {busy === "accept" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    Accept Request
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ============================================================
            2. LIVE TRACKING MAP & STAGE CONTROLS
            ============================================================ */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <section className="rv-surface rounded-3xl border p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                    Consent-Based Route &amp; Live GPS Map
                  </p>
                  <h3 className="font-display text-base font-bold">
                    {booking.pickup_address} → {booking.dest_address}
                  </h3>
                </div>
                <span className="rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-bold dark:bg-zinc-900">
                  {booking.status.replace(/_/g, " ")}
                </span>
              </div>

              <InteractiveRouteMap
                pickup={{ lat: booking.pickup_lat, lng: booking.pickup_lng, address: booking.pickup_address }}
                destination={{ lat: booking.dest_lat, lng: booking.dest_lng, address: booking.dest_address }}
                stops={booking.stops}
                driverMarker={
                  booking.last_driver_lat != null && booking.last_driver_lng != null
                    ? {
                        lat: booking.last_driver_lat,
                        lng: booking.last_driver_lng,
                        label: drv?.full_name.split(" ")[0] || "Driver",
                        speedKmh: booking.last_driver_speed_kmh,
                      }
                    : null
                }
                trail={(booking.location_trail || []).map((p) => ({ lat: p.lat, lng: p.lng }))}
                showSearch={false}
                heightClass="h-[300px] sm:h-[360px]"
              />

              {/* Driver Trip Stage Progression Dock */}
              {isDriver && booking.role === "driver" && (
                <div className="flex flex-wrap items-center gap-2 border-t border-neutral-200 pt-3.5 dark:border-zinc-800">
                  {booking.status === "DRIVER_ASSIGNED" && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => handleTransition("DRIVER_ARRIVING")}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      <Navigation className="h-3.5 w-3.5" /> Start Driving to Pickup
                    </button>
                  )}
                  {booking.status === "DRIVER_ARRIVING" && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => handleTransition("DRIVER_ARRIVED")}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      <MapPin className="h-3.5 w-3.5" /> I Have Arrived at Pickup
                    </button>
                  )}
                  {booking.status === "DRIVER_ARRIVED" && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => handleTransition("HANDOVER_PENDING")}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" /> Begin Vehicle Handover
                    </button>
                  )}
                  {booking.status === "TRIP_IN_PROGRESS" && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => handleTransition("DESTINATION_REACHED")}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Flag className="h-3.5 w-3.5" /> Mark Destination Reached
                    </button>
                  )}
                  {ACTIVE_TRACKING_STATES.has(booking.status) && (
                    <>
                      <button
                        type="button"
                        onClick={toggleLiveGpsShare}
                        className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer ${
                          sharingGps
                            ? "bg-emerald-600 text-white"
                            : "border border-neutral-300 dark:border-zinc-700"
                        }`}
                      >
                        <Crosshair className="h-3.5 w-3.5" />
                        {sharingGps ? "Live GPS Active (Stop)" : "Share Live GPS"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          sendLocationPoint(
                            booking.status === "TRIP_IN_PROGRESS"
                              ? Number(((booking.pickup_lat + booking.dest_lat) / 2).toFixed(6))
                              : booking.pickup_lat,
                            booking.status === "TRIP_IN_PROGRESS"
                              ? Number(((booking.pickup_lng + booking.dest_lng) / 2).toFixed(6))
                              : booking.pickup_lng,
                            35
                          )
                        }
                        className="rounded-full border border-neutral-200 px-3.5 py-2 text-[11px] font-semibold dark:border-zinc-800 cursor-pointer"
                      >
                        Send GPS Check-In
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Customer OTP & Cancel Actions */}
              {!isDriver && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-3.5 dark:border-zinc-800">
                  <div className="flex flex-wrap items-center gap-3">
                    {booking.trip_start_otp && (
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs">
                        <KeyRound className="h-4 w-4 text-emerald-600" />
                        <span>
                          Trip Start OTP: <strong className="font-mono text-sm tracking-widest">{booking.trip_start_otp}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => copyVal("startOtp", booking.trip_start_otp || "")}
                          className="text-emerald-700 cursor-pointer"
                        >
                          {copied === "startOtp" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    )}
                    {booking.delivery_confirm_otp && ["TRIP_IN_PROGRESS", "DESTINATION_REACHED", "HANDOVER_COMPLETED"].includes(booking.status) && (
                      <div className="flex items-center gap-2 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3.5 py-2 text-xs">
                        <KeyRound className="h-4 w-4 text-sky-600" />
                        <span>
                          Delivery OTP: <strong className="font-mono text-sm tracking-widest">{booking.delivery_confirm_otp}</strong>
                        </span>
                      </div>
                    )}
                  </div>
                  {["PENDING_DRIVER", "DRIVER_ASSIGNED", "DRIVER_ARRIVING", "DRIVER_ARRIVED"].includes(booking.status) && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => handleTransition("CANCELLED", "Cancelled by customer")}
                      className="rounded-full border border-red-300 px-3.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 cursor-pointer"
                    >
                      Cancel Booking
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* ============================================================
                3. DIGITAL VEHICLE HANDOVER CHECKLISTS (BEFORE & AFTER)
                ============================================================ */}
            <section className="rv-surface rounded-3xl border p-5 shadow-sm space-y-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                  Before &amp; After Condition Evidence
                </p>
                <h3 className="font-display text-base font-bold">Digital Vehicle Handover &amp; Inspections</h3>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(["pre_trip", "post_trip"] as const).map((phase) => {
                  const rec = phase === "pre_trip" ? booking.pre_trip_inspection : booking.post_trip_inspection;
                  return (
                    <div key={phase} className="rounded-2xl border border-neutral-200 p-4 text-xs dark:border-zinc-800 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold">
                          {phase === "pre_trip" ? "Pre-Trip Handover" : "Post-Trip Delivery Inspection"}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            if (rec) {
                              setChkScratches(rec.scratches || "None observed");
                              setChkDamage(rec.existing_damage || "None observed");
                              setChkFuel(rec.fuel_level || "3/4 (75%)");
                              setChkOdo(rec.odometer_km || 0);
                              setChkKeys(rec.keys_count || 1);
                              setChkAccessories(rec.accessories || []);
                              setChkPhotos(rec.photos || []);
                            }
                            setActiveChecklistPhase(phase);
                          }}
                          className="rounded-full bg-[#0A0A0A] px-3 py-1 text-[11px] font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                        >
                          {rec ? "Review / Confirm" : "Complete Checklist"}
                        </button>
                      </div>

                      {rec ? (
                        <div className="space-y-1.5 text-neutral-600 dark:text-zinc-300">
                          <p>
                            Odometer: <strong>{(rec.odometer_km || 0).toLocaleString()} km</strong> · Fuel:{" "}
                            <strong>{rec.fuel_level}</strong> · Keys: <strong>{rec.keys_count}</strong>
                          </p>
                          <p>Scratches: {rec.scratches} · Damage: {rec.existing_damage}</p>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                rec.customer_confirmed_at
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : "bg-amber-500/15 text-amber-700"
                              }`}
                            >
                              Customer: {rec.customer_confirmed_at ? "Confirmed ✓" : "Pending"}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                rec.driver_confirmed_at
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : "bg-amber-500/15 text-amber-700"
                              }`}
                            >
                              Driver: {rec.driver_confirmed_at ? "Confirmed ✓" : "Pending"}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-neutral-400">Not recorded yet. Both parties confirm scratches, fuel, odometer &amp; keys.</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Driver Trip Start OTP Gate */}
              {isDriver && ["DRIVER_ARRIVED", "HANDOVER_PENDING"].includes(booking.status) && (
                <form
                  onSubmit={handleStartTrip}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs"
                >
                  <div>
                    <p className="font-bold">Start Journey with Customer&apos;s 6-Digit OTP</p>
                    <p className="text-[11px] opacity-80">
                      {preDualOk
                        ? "Pre-trip handover confirmed by both parties. Enter the 6-digit OTP from the customer."
                        : "Both customer and driver must confirm the Pre-Trip Handover checklist first."}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      maxLength={6}
                      value={startOtpInput}
                      onChange={(e) => setStartOtpInput(e.target.value.replace(/\D/g, ""))}
                      placeholder="6-digit OTP"
                      className="h-9 w-32 rounded-full border border-neutral-300 bg-white px-3.5 font-mono text-xs tracking-widest text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={!preDualOk || startOtpInput.length !== 6 || busy === "start"}
                      className="rounded-full bg-emerald-600 px-4 py-2 font-bold text-white disabled:opacity-40 cursor-pointer"
                    >
                      Start Trip
                    </button>
                  </div>
                </form>
              )}

              {/* Final Delivery Confirmation Gate */}
              {["DESTINATION_REACHED", "HANDOVER_COMPLETED"].includes(booking.status) && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/35 bg-sky-500/10 p-4 text-xs">
                  <div>
                    <p className="font-bold">Confirm Safe Vehicle Delivery &amp; Complete Trip</p>
                    <p className="text-[11px] opacity-80">
                      {isDriver
                        ? "Ask the customer or authorized recipient for their 6-digit Delivery OTP (or have them tap Confirm Delivery)."
                        : "Confirm you (or your authorized recipient) received your vehicle safely after post-trip inspection."}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isDriver && (
                      <input
                        maxLength={6}
                        value={deliveryOtpInput}
                        onChange={(e) => setDeliveryOtpInput(e.target.value.replace(/\D/g, ""))}
                        placeholder="Delivery OTP"
                        className="h-9 w-32 rounded-full border border-neutral-300 bg-white px-3.5 font-mono text-xs tracking-widest text-[#0A0A0A]"
                      />
                    )}
                    <button
                      type="button"
                      disabled={busy === "complete"}
                      onClick={handleCompleteTrip}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 font-bold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete Delivery
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* ============================================================
                4. DIRECT MOBILE MONEY / CASH PAYMENT & VERIFIABLE RECEIPT
                ============================================================ */}
            <section id="driver-payment-section" className="rv-surface rounded-3xl border p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                    Direct Driver Payment &amp; Official Receipt
                  </p>
                  <h3 className="font-display text-base font-bold">
                    {formatPrice(booking.total_amount_tzs)} · {booking.payment_method}
                  </h3>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                    booking.payment_status === "CONFIRMED"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : booking.payment_status === "PENDING_CONFIRMATION"
                      ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                      : booking.payment_status === "REJECTED"
                      ? "bg-red-500/15 text-red-700 dark:text-red-300"
                      : "bg-neutral-100 text-neutral-700 dark:bg-zinc-900 dark:text-zinc-300"
                  }`}
                >
                  {booking.payment_status.replace(/_/g, " ")}
                </span>
              </div>

              {/* Awaiting driver acceptance notice */}
              {!isDriver && !drv && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                  <p className="font-bold text-[#0A0A0A] dark:text-white">
                    Driver Payment Details Unlock Upon Acceptance
                  </p>
                  <p className="mt-1">
                    As soon as a verified Pro Driver accepts this request, their registered Mobile Money payment number,
                    copy-number button, and payment proof screenshot uploader will appear right here.
                  </p>
                </div>
              )}

              {/* CUSTOMER / RENTER DIRECT PAYMENT PANEL */}
              {!isDriver && booking.payment_status !== "CONFIRMED" && drv && (
                <div className="space-y-4">
                  {/* Prominent Driver Payment Number Card */}
                  <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-4 text-xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                        <Smartphone className="h-4 w-4" /> Pay Directly to Your Verified Driver
                      </span>
                      <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        {drv.payout_provider || "M-Pesa"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl bg-white p-3 border border-neutral-200 dark:border-zinc-800 dark:bg-zinc-950">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                          Driver Payment Number
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-bold tracking-wide">
                            {drv.payout_number || drv.phone || "Ask driver in chat"}
                          </span>
                          {(drv.payout_number || drv.phone) && (
                            <button
                              type="button"
                              onClick={() => copyVal("drv-pay-num", (drv.payout_number || drv.phone)!)}
                              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2 py-1 text-[10px] font-bold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                            >
                              {copied === "drv-pay-num" ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-600" /> Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" /> Copy
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="rounded-xl bg-white p-3 border border-neutral-200 dark:border-zinc-800 dark:bg-zinc-950">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                          Account Holder Name
                        </p>
                        <p className="mt-1 font-semibold truncate">
                          {drv.payout_account_name || drv.full_name}
                        </p>
                        <p className="text-[10px] text-neutral-500">{drv.payout_provider || "M-Pesa"}</p>
                      </div>

                      <div className="rounded-xl bg-white p-3 border border-neutral-200 dark:border-zinc-800 dark:bg-zinc-950">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                          Exact Amount to Pay
                        </p>
                        <p className="mt-1 font-display text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatPrice(booking.total_amount_tzs)}
                        </p>
                      </div>
                    </div>

                    <p className="text-[11px] text-neutral-600 dark:text-zinc-400">
                      1. Send <strong>{formatPrice(booking.total_amount_tzs)}</strong> using your Mobile Money app/USSD
                      (or pay Cash in person). 2. Enter your paying phone number &amp; optionally upload your payment
                      screenshot below. 3. Your driver verifies receipt and issues your official QR receipt.
                    </p>
                  </div>

                  {/* Renter Submission Form (Phone Only + Proof Image Upload) */}
                  <form
                    onSubmit={handleSubmitPayment}
                    className="space-y-3 rounded-2xl border border-neutral-200 p-4 text-xs dark:border-zinc-800"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="font-semibold text-neutral-600 dark:text-zinc-300">
                        Payment Method
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value)}
                          className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                        >
                          {["M-Pesa", "Airtel Money", "Mixx by Yas", "HaloPesa", "Cash"].map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </label>

                      {payMethod.toLowerCase() !== "cash" ? (
                        <label className="font-semibold text-neutral-600 dark:text-zinc-300">
                          Your Paying Phone Number *
                          <input
                            required
                            value={payerPhone}
                            onChange={(e) => setPayerPhone(e.target.value)}
                            placeholder="+255 7XX XXX XXX"
                            className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                          />
                        </label>
                      ) : (
                        <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-[11px] text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                          <Banknote className="h-4 w-4 shrink-0 text-emerald-600" />
                          Pay Cash directly to the driver. They will confirm once physically received.
                        </div>
                      )}
                    </div>

                    {/* Payment Proof Screenshot / Image Uploader */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 p-3 dark:border-zinc-700 dark:bg-zinc-900/50">
                      <input
                        ref={proofFileRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadPaymentProof(f);
                          e.target.value = "";
                        }}
                      />
                      <div className="flex items-center gap-2.5">
                        <ImageIcon className="h-4 w-4 shrink-0 text-neutral-500" />
                        <div>
                          <p className="font-semibold">
                            {booking.has_payment_evidence
                              ? "Payment Proof Image Uploaded ✓"
                              : "Upload Payment Proof Image (Optional)"}
                          </p>
                          <p className="text-[10px] text-neutral-500">
                            Screenshot of M-Pesa / Airtel Money / Mixx / HaloPesa confirmation (JPG, PNG, WEBP, PDF ≤ 5MB)
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {booking.has_payment_evidence && (
                          <button
                            type="button"
                            disabled={loadingProof}
                            onClick={handleViewPaymentProof}
                            className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-[11px] font-semibold dark:border-zinc-700 dark:bg-zinc-950 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" /> View Proof
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={uploadingProof}
                          onClick={() => proofFileRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#0A0A0A] px-3.5 py-1.5 text-[11px] font-bold hover:bg-[#0A0A0A] hover:text-white dark:border-white dark:hover:bg-white dark:hover:text-[#0A0A0A] cursor-pointer"
                        >
                          {uploadingProof ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          {booking.has_payment_evidence ? "Replace Image" : "Upload Proof"}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[10px] text-neutral-500">
                        {booking.payment_status === "PENDING_CONFIRMATION"
                          ? "Awaiting driver verification of your payment."
                          : "Only your driver can confirm payment receipt."}
                      </span>
                      <button
                        type="submit"
                        disabled={busy === "pay-submit"}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 font-bold text-white hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                      >
                        {busy === "pay-submit" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {booking.payment_status === "PENDING_CONFIRMATION"
                          ? "Update Payment Details"
                          : "Notify Driver — Payment Sent"}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* DRIVER PAYMENT CONFIRMATION & PROOF VIEWER PANEL */}
              {isDriver && booking.payment_status !== "CONFIRMED" && (
                <div className="space-y-3 rounded-2xl border border-amber-300/70 bg-amber-50/50 p-4 text-xs dark:border-amber-900/50 dark:bg-amber-950/20">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p className="font-bold">
                        {booking.payment_status === "PENDING_CONFIRMATION"
                          ? `Customer submitted ${booking.payment_method} payment${
                              booking.payer_phone ? ` from ${booking.payer_phone}` : ""
                            }`
                          : `Expected payment via ${booking.payment_method} (${formatPrice(booking.total_amount_tzs)})`}
                      </p>
                      <p className="text-[11px] text-neutral-600 dark:text-zinc-300">
                        Total: <strong>{formatPrice(booking.total_amount_tzs)}</strong> · Your Net Earnings:{" "}
                        <strong className="text-emerald-700 dark:text-emerald-400">
                          {formatPrice(booking.driver_earnings_tzs)}
                        </strong>
                        . Verify your real Mobile Money statement or physical cash before confirming.
                      </p>
                    </div>

                    {booking.has_payment_evidence && (
                      <button
                        type="button"
                        disabled={loadingProof}
                        onClick={handleViewPaymentProof}
                        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#0A0A0A] hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-900 dark:text-white cursor-pointer"
                      >
                        {loadingProof ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Eye className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                        View Payment Proof Image
                      </button>
                    )}
                  </div>

                  {!confirmPayStep ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy === "pay-confirm"}
                        onClick={() => setConfirmPayStep(true)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Money Received
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowRejectPay((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-white px-4 py-2 font-semibold text-red-600 dark:border-red-900 dark:bg-zinc-900 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-emerald-500/40 bg-white p-3 dark:bg-zinc-950 space-y-2.5">
                      <p className="font-bold text-emerald-800 dark:text-emerald-300">
                        Confirm you physically received {formatPrice(booking.total_amount_tzs)} via{" "}
                        {booking.payment_method}?
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        Booking {booking.booking_ref} · Customer: {booking.customer?.full_name || "Customer"}. Once
                        confirmed, an official MyRydeLink QR receipt is automatically issued.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy === "pay-confirm"}
                          onClick={handleConfirmPayment}
                          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 font-bold text-white cursor-pointer"
                        >
                          {busy === "pay-confirm" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Yes, Money Received — Issue Receipt
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmPayStep(false)}
                          className="rounded-full border border-neutral-200 px-3.5 py-1.5 font-semibold dark:border-zinc-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {showRejectPay && (
                    <div className="flex gap-2">
                      <input
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Reason (e.g., Not received in M-Pesa statement yet)"
                        className="h-9 flex-1 rounded-xl border border-red-300 bg-white px-3 text-xs dark:bg-zinc-950"
                      />
                      <button
                        type="button"
                        onClick={handleRejectPayment}
                        className="rounded-xl bg-red-600 px-4 font-bold text-white cursor-pointer"
                      >
                        Send
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Verifiable Digital Receipt Card */}
              {booking.payment_status === "CONFIRMED" && booking.receipt_number && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs">
                  <div className="space-y-1">
                    <p className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                      <ReceiptText className="h-4 w-4" /> Official Receipt #{booking.receipt_number}
                    </p>
                    <p className="text-[11px] opacity-90">
                      Confirmed by {booking.payment_confirmed_by_name} · {formatPrice(booking.total_amount_tzs)} via {booking.payment_method}
                    </p>
                    <p className="text-[10px] opacity-80">
                      Payment received and confirmed directly by the professional driver through MyRydeLink.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1 rounded-full bg-[#0A0A0A] px-3 py-1 text-[11px] font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                      >
                        <Printer className="h-3 w-3" /> Print / PDF
                      </button>
                      {booking.has_payment_evidence && (
                        <button
                          type="button"
                          onClick={handleViewPaymentProof}
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-700/30 px-3 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          <Eye className="h-3 w-3" /> View Proof
                        </button>
                      )}
                      {booking.receipt_verification_token && (
                        <Link
                          href={`/verify/driver-receipt/${booking.receipt_verification_token}`}
                          target="_blank"
                          className="rounded-full border border-emerald-700/30 px-3 py-1 text-[11px] font-semibold"
                        >
                          Verify QR Link ↗
                        </Link>
                      )}
                    </div>
                  </div>
                  {verifyReceiptUrl && (
                    <div className="rounded-xl bg-white p-2 shadow-xs">
                      <QrCodeSvg value={verifyReceiptUrl} size={68} />
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* ============================================================
                5. MUTUAL REVIEW AFTER COMPLETION
                ============================================================ */}
            {booking.status === "COMPLETED" && (
              <section className="rv-surface rounded-3xl border p-5 shadow-sm space-y-3">
                <h3 className="font-display text-base font-bold">
                  {isDriver ? "Rate Customer" : "Rate Your Professional Driver"}
                </h3>
                {(isDriver ? booking.driver_rating : booking.customer_rating) ? (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    Thank you! Submitted rating: ★ {isDriver ? booking.driver_rating : booking.customer_rating}.0 — &ldquo;
                    {isDriver ? booking.driver_review : booking.customer_review}&rdquo;
                  </p>
                ) : (
                  <form onSubmit={handleSubmitReview} className="space-y-3">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button key={s} type="button" onClick={() => setReviewStars(s)} className="p-1 cursor-pointer">
                          <Star className={`h-5 w-5 ${s <= reviewStars ? "fill-current text-amber-500" : "text-neutral-300"}`} />
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={reviewText}
                        onChange={(e) => setReviewText(e.target.value)}
                        placeholder="Share punctuality, driving smoothness & professionalism..."
                        className="h-10 flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      />
                      <button type="submit" disabled={busy === "review"} className="rounded-xl bg-[#0A0A0A] px-5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer">
                        Submit
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}
          </div>

          {/* RIGHT SIDEBAR: VEHICLE DETAILS, PRICING BREAKDOWN & SAFETY INCIDENTS */}
          <aside className="space-y-5 lg:col-span-4">
            {/* Customer Vehicle Operated */}
            <div className="rv-surface rounded-3xl border p-5 shadow-sm space-y-3 text-xs">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                Customer Vehicle Operated
              </p>
              <p className="font-display text-base font-bold">
                {String(veh.year || "")} {String(veh.make || "")} {String(veh.model || "")}
              </p>
              <div className="space-y-1.5 text-neutral-600 dark:text-zinc-300">
                <div className="flex justify-between">
                  <span className="text-neutral-400">Registration</span>
                  <strong className="font-mono">{String(veh.plate_number || "—")}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Colour / Category</span>
                  <strong>{String(veh.color || "—")} · {String(veh.category || "—")}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Transmission / Fuel</span>
                  <strong>{String(veh.transmission || "—")} · {String(veh.fuel_type || "—")}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Odometer / Fuel</span>
                  <strong>{Number(veh.odometer_km || 0).toLocaleString()} km · {String(veh.current_fuel_level || "—")}</strong>
                </div>
              </div>
              {Boolean(veh.special_instructions) && (
                <p className="rounded-xl bg-neutral-50 p-2.5 text-[11px] italic dark:bg-zinc-900">
                  Note: {String(veh.special_instructions)}
                </p>
              )}
            </div>

            {/* Fare Summary */}
            <div className="rv-surface rounded-3xl border p-5 shadow-sm space-y-2.5 text-xs">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                Fare &amp; Earnings Ledger
              </p>
              <div className="flex justify-between">
                <span className="text-neutral-500">Base Fare</span>
                <span className="font-semibold tabular-nums">{formatPrice(booking.base_fare_tzs)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Distance ({booking.estimated_distance_km} km)</span>
                <span className="font-semibold tabular-nums">{formatPrice(booking.distance_fee_tzs)}</span>
              </div>
              {booking.stops_fee_tzs > 0 && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">Extra Stops</span>
                  <span className="font-semibold tabular-nums">{formatPrice(booking.stops_fee_tzs)}</span>
                </div>
              )}
              {booking.waiting_fee_tzs > 0 && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">Waiting Fee</span>
                  <span className="font-semibold tabular-nums">{formatPrice(booking.waiting_fee_tzs)}</span>
                </div>
              )}
              {booking.overtime_fee_tzs > 0 && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">Overtime Fee</span>
                  <span className="font-semibold tabular-nums">{formatPrice(booking.overtime_fee_tzs)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-neutral-200 pt-2.5 text-sm font-bold dark:border-zinc-800">
                <span>Total Service Fee</span>
                <span className="font-display tabular-nums">{formatPrice(booking.total_amount_tzs)}</span>
              </div>
              {isDriver && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold">
                  <span>Your Net Earnings</span>
                  <span className="tabular-nums">{formatPrice(booking.driver_earnings_tzs)}</span>
                </div>
              )}
            </div>

            {/* Safety, Emergency Contact & Incident Reporting */}
            <div className="rv-surface rounded-3xl border p-5 shadow-sm space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                  Safety &amp; Incidents
                </p>
                <button
                  type="button"
                  onClick={() => setShowIncidentForm((v) => !v)}
                  className="font-semibold underline cursor-pointer"
                >
                  {showIncidentForm ? "Close" : "Report Issue"}
                </button>
              </div>
              {booking.customer?.emergency_contact_name && (
                <p className="text-[11px] text-neutral-500">
                  Emergency Contact: <strong>{booking.customer.emergency_contact_name}</strong> ({booking.customer.emergency_contact_phone})
                </p>
              )}
              <p className="text-[11px] text-neutral-500">
                24/7 MyRydeLink Safety Desk: <strong>+255 754 000 100</strong>
              </p>

              {showIncidentForm && (
                <form onSubmit={handleReportIncident} className="space-y-2 border-t border-neutral-200 pt-3 dark:border-zinc-800">
                  <select
                    value={incKind}
                    onChange={(e) => setIncKind(e.target.value)}
                    className="h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <option value="DAMAGE_REPORT">Vehicle Damage Report</option>
                    <option value="MISSING_ACCESSORY">Missing Accessory</option>
                    <option value="DELAY">Unexpected Delay</option>
                    <option value="DISPUTE">Open Formal Dispute</option>
                    <option value="SOS_EMERGENCY">Emergency SOS</option>
                  </select>
                  <textarea
                    required
                    rows={3}
                    value={incDesc}
                    onChange={(e) => setIncDesc(e.target.value)}
                    placeholder="Describe the incident clearly..."
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                  <button
                    type="submit"
                    disabled={busy === "incident"}
                    className="w-full rounded-full bg-red-600 py-2 font-bold text-white cursor-pointer"
                  >
                    Submit Safety Report
                  </button>
                </form>
              )}

              {(booking.incidents || []).length > 0 && (
                <div className="space-y-2 border-t border-neutral-200 pt-2.5 dark:border-zinc-800">
                  {(booking.incidents || []).map((inc) => (
                    <div key={inc.id} className="rounded-xl bg-red-50/70 p-2.5 text-[11px] dark:bg-red-950/30">
                      <p className="font-bold text-red-700 dark:text-red-300">
                        {inc.kind.replace(/_/g, " ")} · {inc.status}
                      </p>
                      <p className="mt-0.5">{inc.description}</p>
                      {inc.admin_notes && <p className="mt-1 italic text-neutral-500">Admin: {inc.admin_notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* Digital Vehicle Handover Inspection Modal */}
      {activeChecklistPhase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 backdrop-blur-md">
          <form
            onSubmit={handleSaveInspection}
            className="rv-surface flex max-h-[82dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-neutral-200 px-5 py-3.5 dark:border-zinc-800">
              <h3 className="font-display text-base font-bold">
                {activeChecklistPhase === "pre_trip" ? "Pre-Trip Vehicle Handover Checklist" : "Post-Trip Delivery Checklist"}
              </h3>
              <button type="button" onClick={() => setActiveChecklistPhase(null)} className="text-xs font-semibold text-neutral-400 cursor-pointer">
                Close
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="font-semibold">
                  Odometer (km) *
                  <input type="number" required value={chkOdo} onChange={(e) => setChkOdo(Number(e.target.value))} className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 font-mono dark:border-zinc-800 dark:bg-zinc-900" />
                </label>
                <label className="font-semibold">
                  Fuel Level
                  <select value={chkFuel} onChange={(e) => setChkFuel(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900">
                    {["Full (100%)", "3/4 (75%)", "Half (50%)", "1/4 (25%)", "Reserve (<15%)"].map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block font-semibold">
                Keys Handed Over
                <input type="number" min={1} max={5} value={chkKeys} onChange={(e) => setChkKeys(Number(e.target.value))} className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900" />
              </label>
              <label className="block font-semibold">
                Existing Scratches
                <input value={chkScratches} onChange={(e) => setChkScratches(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900" />
              </label>
              <label className="block font-semibold">
                Existing Body / Interior Damage
                <input value={chkDamage} onChange={(e) => setChkDamage(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900" />
              </label>
              <div>
                <p className="mb-1.5 font-semibold">Accessories Present</p>
                <div className="flex flex-wrap gap-1.5">
                  {ACCESSORIES_LIST.map((acc) => {
                    const on = chkAccessories.includes(acc);
                    return (
                      <button
                        key={acc}
                        type="button"
                        onClick={() =>
                          setChkAccessories((prev) =>
                            prev.includes(acc) ? prev.filter((x) => x !== acc) : [...prev, acc]
                          )
                        }
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          on
                            ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                            : "border border-neutral-200 dark:border-zinc-800"
                        }`}
                      >
                        {acc}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-dashed border-neutral-300 p-2.5 dark:border-zinc-700">
                <input
                  ref={chkPhotoRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadChecklistPhoto(f);
                    e.target.value = "";
                  }}
                />
                <span className="text-[11px] text-neutral-500">{chkPhotos.length} condition photo(s)</span>
                <button
                  type="button"
                  onClick={() => chkPhotoRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full border border-neutral-300 px-3 py-1 text-[11px] font-semibold cursor-pointer"
                >
                  <Upload className="h-3 w-3" /> Add Photo
                </button>
              </div>
              <label className="block font-semibold">
                Notes (optional)
                <input value={chkNotes} onChange={(e) => setChkNotes(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900" />
              </label>
              <label className="block font-semibold text-amber-700 dark:text-amber-300">
                Report Disagreement / Missing Item (optional)
                <input value={chkDisagree} onChange={(e) => setChkDisagree(e.target.value)} placeholder="Leave blank if both parties agree" className="mt-1 h-9 w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 dark:border-amber-800 dark:bg-zinc-900" />
              </label>
            </div>
            <div className="flex shrink-0 justify-end gap-2 border-t border-neutral-200 px-5 py-3 dark:border-zinc-800">
              <button type="button" onClick={() => setActiveChecklistPhase(null)} className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={busy === "inspection"} className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white cursor-pointer">
                Confirm &amp; Sign Checklist
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payment Proof Image / PDF Preview Modal */}
      {showProofModal && proofPreviewUrl && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="rv-surface relative flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3.5 dark:border-zinc-800">
              <div>
                <p className="font-display text-sm font-bold">Payment Proof · {booking.booking_ref}</p>
                <p className="text-[11px] text-neutral-500">
                  {booking.payment_method}
                  {booking.payer_phone ? ` · From ${booking.payer_phone}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowProofModal(false)}
                className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-neutral-100 p-4 dark:bg-zinc-950 flex items-center justify-center">
              {proofIsPdf ? (
                <iframe src={proofPreviewUrl} title="Payment proof PDF" className="h-[65vh] w-full rounded-xl" />
              ) : (
                <img
                  src={proofPreviewUrl}
                  alt="Customer payment proof"
                  className="max-h-[68vh] w-auto rounded-xl object-contain shadow-md"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reused MyRydeLink Real-Time Chat Drawer */}
      {peerId && (
        <ChatDrawer
          open={chatOpen}
          onClose={() => setChatOpen(false)}
          peerId={peerId}
          peerName={peerName}
          peerAvatar={isDriver ? booking.customer?.avatar_url : drv?.profile_photo_url}
          contextLabel={`Pro Driver · ${booking.booking_ref}`}
        />
      )}
    </div>
  );
}
