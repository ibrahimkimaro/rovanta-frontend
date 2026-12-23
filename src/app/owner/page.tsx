"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  Car,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Coins,
  CreditCard,
  Edit3,
  Eye,
  FileSignature,
  Globe,
  KeyRound,
  LayoutGrid,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  QrCode,
  ReceiptText,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Sun,
  Trash2,
  TrendingUp,
  User as UserIcon,
  UserCheck,
  Users,
  Wallet,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { apiFetch, Booking, ConversationSummary, resolveMediaUrl, Vehicle } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import { useTheme } from "@/lib/theme";
import { unreadTotal, useInbox } from "@/lib/realtime";
import { RealtimeChatView } from "@/components/chat/RealtimeChatView";
import { VehicleEditorDialog } from "@/components/owner/VehicleEditorDialog";
import { VehicleBlockedDatesDialog } from "@/components/owner/VehicleBlockedDatesDialog";
import { BusinessWorkspacePanel, type BusinessSubTab } from "@/components/owner/BusinessWorkspacePanel";
import { ShareFleetModal } from "@/components/owner/ShareFleetModal";
import { VehicleAgreementDialog } from "@/components/owner/VehicleAgreementDialog";
import { TransactionsReceiptList } from "@/components/receipts/TransactionsReceiptList";
import { ReceiptModal } from "@/components/receipts/ReceiptModal";
import { QrCodeSvg } from "@/components/receipts/QrCodeSvg";
import { InspectionDialog } from "@/components/bookings/InspectionDialog";
import { SignatureDialog } from "@/components/bookings/SignatureDialog";
import { BookingsDirectory } from "@/components/bookings/BookingsDirectory";
import { OwnerPaymentsDashboard } from "@/components/payments/OwnerPaymentsDashboard";
import { OwnerPaymentProfileCard } from "@/components/payments/OwnerPaymentProfileCard";
import { SettingsView } from "@/components/settings/SettingsView";
import { ProviderBillingAndPlansView } from "@/components/monetization/ProviderBillingAndPlansView";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { BrandLogo } from "@/components/BrandLogo";
import {
  hasRoleEnabled,
  RoleActivationModal,
  RoleSwitchMenuItems,
  useRoleSwitcher,
} from "@/components/RoleSwitcher";
import { VerificationDeadlineBanner } from "@/components/VerificationDeadlineBanner";

type OwnerTab =
  | "overview"
  | "business"
  | "business_website"
  | "business_auth"
  | "business_drivers"
  | "business_staff"
  | "business_calendar"
  | "business_apikeys"
  | "vehicles"
  | "bookings"
  | "payments"
  | "payment_profile"
  | "receipts"
  | "billing"
  | "plans"
  | "messages"
  | "storefront"
  | "settings";

function daysUntil(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function OwnerPortalInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token, loading: authLoading, logout, updateLocalUser } = useAuth();
  const { lang, setLang, t } = useI18n();
  const { currency, setCurrency, formatPrice } = useCurrency();
  const { theme, toggleTheme } = useTheme();
  const roleSwitcher = useRoleSwitcher("owner");
  const inbox = useInbox();
  const chatUnread = unreadTotal(inbox);

  const initialTab = (searchParams.get("tab") as OwnerTab) || "overview";
  const initialTopic = searchParams.get("c");

  const [tab, setTab] = useState<OwnerTab>(initialTab);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({
    business_team: false,
    finance: false,
    workspace: false,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const [fleet, setFleet] = useState<Vehicle[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [hosts, setHosts] = useState<ConversationSummary[]>([]);
  const [chatTarget, setChatTarget] = useState<ConversationSummary | null>(null);

  // Dialogs
  const [vehicleDialogOpen, setVehicleDialogOpen] = useState(false);
  const [shareFleetOpen, setShareFleetOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [blockedDatesVehicle, setBlockedDatesVehicle] = useState<Vehicle | null>(null);
  const [agreementVehicle, setAgreementVehicle] = useState<Vehicle | null>(null);
  const [shareVehicle, setShareVehicle] = useState<Vehicle | null>(null);
  const [receiptBooking, setReceiptBooking] = useState<Booking | null>(null);
  const [signBooking, setSignBooking] = useState<Booking | null>(null);
  const [inspectionModal, setInspectionModal] = useState<{
    booking: Booking;
    phase: "handover" | "return";
  } | null>(null);

  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Agreement builder
  const [editingAgreementId, setEditingAgreementId] = useState<string | null>(null);
  const [agreementDraft, setAgreementDraft] = useState("");
  const [fuelPolicyDraft, setFuelPolicyDraft] = useState("Return same fuel level");
  const [lateFeeDraft, setLateFeeDraft] = useState(50000);

  // Traffic fine logger
  const [fineBookingId, setFineBookingId] = useState<string | null>(null);
  const [fineRef, setFineRef] = useState("");
  const [fineReason, setFineReason] = useState("");
  const [fineAmount, setFineAmount] = useState(30000);

  // Custom billing
  const [billingBookingId, setBillingBookingId] = useState<string | null>(null);
  const [billBase, setBillBase] = useState(0);
  const [billDeposit, setBillDeposit] = useState(0);
  const [billPaymentMethod, setBillPaymentMethod] = useState("M-Pesa");
  const [billLpo, setBillLpo] = useState("");
  const [billItems, setBillItems] = useState<Array<{ label: string; amount_tzs: number }>>([]);
  const [newItemLabel, setNewItemLabel] = useState("");
  const [newItemAmount, setNewItemAmount] = useState(30000);

  // Storefront profile
  const [bizName, setBizName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerCity, setOwnerCity] = useState("Dar es Salaam");
  const [tinNumber, setTinNumber] = useState("");
  const [nidaNumber, setNidaNumber] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const notify = (msg: string) => {
    setFeedback(msg);
    setErrorMsg(null);
    setTimeout(() => setFeedback(null), 4000);
  };

  // Multi-role auth guard: allow any user with Vehicle Owner ('business') role activated
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/auth");
      return;
    }
    if (!hasRoleEnabled(user, "business")) {
      router.replace(hasRoleEnabled(user, "driver") ? "/driver" : "/renter");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    const qTab = searchParams.get("tab") as OwnerTab | null;
    if (qTab) setTab(qTab);
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      setBizName(user.business_name || "");
      setOwnerPhone(user.phone || "");
      setOwnerCity(user.city || "Dar es Salaam");
      setTinNumber(user.tin_number || "");
      setNidaNumber(user.nida_or_passport || "");
    }
  }, [user]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [profileMenuOpen]);

  const tokenRef = useRef(token);
  tokenRef.current = token;
  const loadedUserIdRef = useRef<string | null>(null);

  const loadOwnerData = useCallback(async () => {
    const activeToken = tokenRef.current;
    if (!activeToken) return;
    try {
      const [myCars, myBookings, chatList] = await Promise.all([
        apiFetch<Vehicle[]>("/api/vehicles?mine=true", {}, activeToken),
        apiFetch<Booking[]>("/api/bookings", {}, activeToken),
        apiFetch<{ conversations: ConversationSummary[]; suggested_hosts: ConversationSummary[] }>(
          "/api/chat/conversations",
          {},
          activeToken
        ),
      ]);
      setFleet(myCars);
      setBookings(myBookings.filter((b) => b.role === "owner"));
      setConversations(chatList.conversations || []);
      setHosts(chatList.suggested_hosts || []);
    } catch {
      // handled silently
    }
  }, []);

  useEffect(() => {
    if (!token || !user || !hasRoleEnabled(user, "business")) return;
    if (loadedUserIdRef.current === user.id) return;
    loadedUserIdRef.current = user.id;
    loadOwnerData();
  }, [token, user, loadOwnerData]);

  const switchTab = (nextTab: OwnerTab) => {
    setTab(nextTab);
    setDrawerOpen(false);
    if (["overview", "bookings", "vehicles", "messages", "receipts"].includes(nextTab)) {
      loadOwnerData();
    }
  };

  const handleToggleAvailability = async (v: Vehicle) => {
    if (!token) return;
    try {
      await apiFetch(`/api/vehicles/${v.id}/availability?is_available=${!v.is_available}`, { method: "PATCH" }, token);
      loadOwnerData();
      notify(`${v.title} is now ${!v.is_available ? "Available" : "Paused"}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update availability");
    }
  };

  const handleDeleteVehicle = async (v: Vehicle) => {
    if (!token || !window.confirm(`Remove "${v.title}" (${v.plate_number}) from your fleet?`)) return;
    try {
      await apiFetch(`/api/vehicles/${v.id}`, { method: "DELETE" }, token);
      setFleet((prev) => prev.filter((item) => item.id !== v.id));
      notify(`${v.title} removed from fleet`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not delete vehicle");
    }
  };

  const handleStatusChange = async (bookingId: string, nextStatus: string, pin?: string) => {
    if (!token) return;
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${bookingId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus, handover_pin: pin || undefined }),
        },
        token
      );
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      notify(`Booking ${updated.booking_ref} updated to ${nextStatus}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update booking");
    }
  };

  const openAgreementBuilder = (b: Booking) => {
    setEditingAgreementId(b.id);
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

  const handleGenerateCarAgreement = async (bookingId: string) => {
    if (!token) return;
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${bookingId}/generate-agreement`,
        { method: "POST" },
        token
      );
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      openAgreementBuilder(updated);
      notify(`Car-specific agreement generated for ${updated.vehicle_title}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not generate car agreement");
    }
  };

  const handleSaveAgreement = async (bookingId: string) => {
    if (!token) return;
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${bookingId}/agreement`,
        {
          method: "PATCH",
          body: JSON.stringify({
            custom_agreement_text: agreementDraft,
            fuel_policy: fuelPolicyDraft,
            late_fee_per_day_tzs: Number(lateFeeDraft),
          }),
        },
        token
      );
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setEditingAgreementId(null);
      notify("Custom rental agreement saved and sent to renter");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save agreement");
    }
  };

  const handleOwnerSign = async (b: Booking) => {
    if (!token || !user) return;
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${b.id}/sign`,
        { method: "POST", body: JSON.stringify({ legal_name: bizName || user.full_name, consent_accepted: true }) },
        token
      );
      setBookings((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      notify("Rental agreement digitally signed");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Signing failed");
    }
  };

  const handleLogFine = async (e: React.FormEvent, bookingId: string) => {
    e.preventDefault();
    if (!token || !fineRef.trim() || !fineReason.trim()) return;
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${bookingId}/fines`,
        {
          method: "POST",
          body: JSON.stringify({
            reference: fineRef,
            reason: fineReason,
            amount_tzs: Number(fineAmount),
          }),
        },
        token
      );
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setFineBookingId(null);
      setFineRef("");
      setFineReason("");
      notify("Traffic fine logged against security deposit custody");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not log traffic fine");
    }
  };

  const handleDepositUpdate = async (bookingId: string, status: string) => {
    if (!token) return;
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${bookingId}/deposit`,
        { method: "PATCH", body: JSON.stringify({ deposit_status: status }) },
        token
      );
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      notify(`Deposit custody status updated to ${status}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update deposit status");
    }
  };

  const openBillingEditor = (b: Booking) => {
    setBillingBookingId(b.id);
    setBillBase(b.base_amount_tzs);
    setBillDeposit(b.deposit_tzs);
    setBillPaymentMethod(b.payment_method);
    setBillLpo(b.corporate_lpo_ref || "");
    setBillItems(b.invoice_items || []);
    setTab("billing");
  };

  const handleSaveCustomBilling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !billingBookingId) return;
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${billingBookingId}/billing`,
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
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      notify("Custom invoice updated and synced to renter");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save billing");
    }
  };

  const handleSaveStorefront = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    try {
      const updated = await apiFetch<NonNullable<typeof user>>(
        "/api/auth/profile",
        {
          method: "PATCH",
          body: JSON.stringify({
            business_name: bizName,
            phone: ownerPhone,
            city: ownerCity,
            tin_number: tinNumber,
            nida_or_passport: nidaNumber,
          }),
        },
        token
      );
      updateLocalUser(updated);
      notify("Business storefront & verification saved");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save profile");
    } finally {
      setSavingProfile(false);
    }
  };

  if (authLoading || !user || !hasRoleEnabled(user, "business")) {
    return (
      <div className="flex min-h-screen items-center justify-center text-xs text-neutral-400">
        Loading Owner Studio…
      </div>
    );
  }

  const nonCancelled = bookings.filter((b) => b.status !== "CANCELLED");
  const grossEarnings = nonCancelled.reduce((s, b) => s + (b.total_amount_tzs - b.deposit_tzs), 0);
  const heldDeposits = bookings
    .filter((b) => b.deposit_status === "HELD" && ["READY_FOR_HANDOVER", "ACTIVE"].includes(b.status))
    .reduce((s, b) => s + b.deposit_tzs, 0);
  const pendingCount = bookings.filter((b) => b.status === "REQUESTED").length;
  const pendingPaymentsCount = bookings.filter(
    (b) => b.payment_status === "PENDING_OWNER_CONFIRMATION"
  ).length;
  const totalViews = fleet.reduce((s, v) => s + (v.views_count || 0), 0);
  const avgRating =
    fleet.length > 0
      ? (fleet.reduce((s, v) => s + Number(v.rating_avg || 5), 0) / fleet.length).toFixed(2)
      : "5.00";
  const reviewedBookings = bookings.filter((b) => b.rating);

  const complianceAlerts = fleet.filter((v) => {
    const ins = daysUntil(v.insurance_expires_at);
    const lat = daysUntil(v.latra_expires_at);
    const serviceDue = (v.next_service_km || 0) > 0 && (v.next_service_km || 0) - (v.odometer_km || 0) <= 500;
    return (ins !== null && ins <= 30) || (lat !== null && lat <= 30) || serviceDue || Boolean(v.auto_locked_reason);
  });

  const filteredFleet = searchQuery.trim()
    ? fleet.filter((v) =>
        `${v.title} ${v.plate_number} ${v.city} ${v.category}`.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : fleet;

  const filteredBookings = searchQuery.trim()
    ? bookings.filter((b) =>
        `${b.booking_ref} ${b.vehicle_title || ""} ${b.renter_name || ""}`
          .toLowerCase()
          .includes(searchQuery.toLowerCase())
      )
    : bookings;

  const primaryPlaces: Array<{
    id: OwnerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: "overview", label: lang === "sw" ? "Muhtasari" : "Overview", icon: LayoutGrid },
    { id: "messages", label: lang === "sw" ? "Ujumbe" : "Messages", icon: MessageSquare, badge: chatUnread || undefined },
    { id: "vehicles", label: lang === "sw" ? "Magari Yangu" : "Fleet & Vehicles", icon: Car, badge: fleet.length || undefined },
    { id: "bookings", label: lang === "sw" ? "Maombi & Mikataba" : "Bookings & Handover", icon: ClipboardCheck, badge: pendingCount || undefined },
    { id: "payments", label: lang === "sw" ? "Malipo ya Moja kwa Moja" : "Direct Payments", icon: Wallet, badge: pendingPaymentsCount || undefined },
  ];

  const navCategories: Array<{
    id: string;
    label: string;
    items: Array<{ id: OwnerTab; label: string; icon: React.ComponentType<{ className?: string }> }>;
  }> = [
    {
      id: "business_team",
      label: lang === "sw" ? "Biashara & Timu" : "Business & Team",
      items: [
        { id: "business", label: lang === "sw" ? "Wasifu wa Biashara" : "Business Profile", icon: Building2 },
        { id: "business_website", label: lang === "sw" ? "Kijenzi cha Tovuti (AI)" : "Website Builder", icon: Palette },
        { id: "business_auth", label: lang === "sw" ? "Usajili & Auth" : "Auth & Signup", icon: Lock },
        { id: "business_drivers", label: lang === "sw" ? "Madereva Wataalamu" : "Pro Drivers", icon: UserCheck },
        { id: "business_staff", label: lang === "sw" ? "Timu & Majukumu" : "Team & RBAC", icon: Users },
        { id: "business_calendar", label: lang === "sw" ? "Kalenda ya Upatikanaji" : "Availability Calendar", icon: Calendar },
        { id: "business_apikeys", label: lang === "sw" ? "Funguo za API" : "API Keys", icon: KeyRound },
      ],
    },
    {
      id: "finance",
      label: lang === "sw" ? "Fedha & Risiti" : "Finance & Receipts",
      items: [
        { id: "payment_profile", label: lang === "sw" ? "Wasifu wa Malipo" : "Payment Profile", icon: CreditCard },
        { id: "receipts", label: lang === "sw" ? "Risiti & Miamala" : "Transactions & Receipts", icon: ReceiptText },
        { id: "billing", label: lang === "sw" ? "Ankara Maalum" : "Custom Billing & LPO", icon: Coins },
        { id: "plans", label: lang === "sw" ? "Vifurushi & Madeni" : "Plans & Commission Debt", icon: Sparkles },
      ],
    },
    {
      id: "workspace",
      label: lang === "sw" ? "Biashara & Mipangilio" : "Storefront & Settings",
      items: [
        { id: "storefront", label: lang === "sw" ? "Wasifu & Maoni" : "Storefront & Reviews", icon: Store },
        { id: "settings", label: lang === "sw" ? "Mipangilio" : "Settings", icon: Settings },
      ],
    },
  ];

  const allTabLabels: Record<OwnerTab, string> = {
    overview: "Overview",
    business: "Business Profile & Distribution",
    business_website: "White-Label Website Builder & AI",
    business_auth: "Customer Auth & OAuth Config",
    business_drivers: "Business Pro Drivers",
    business_staff: "Team & Staff RBAC",
    business_calendar: "Fleet Availability Calendar",
    business_apikeys: "Partner API Keys",
    vehicles: "Fleet & Vehicles",
    bookings: "Bookings & Handover",
    payments: "Direct Payments & Confirmations",
    payment_profile: "Owner Payment Profile",
    receipts: "Transactions & Receipts",
    billing: "Custom Billing & LPO",
    plans: "Plans & Commission Debt",
    messages: "Messages",
    storefront: "Storefront & Reviews",
    settings: "Settings",
  };

  const activeBillingBooking = bookings.find((b) => b.id === billingBookingId) || bookings[0] || null;

  const renderSidebarNav = () => (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto px-3 py-4">
      <div className="space-y-5">
        <div className="flex items-center gap-2.5 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/70">
          {resolveMediaUrl(user.avatar_url) ? (
            <img
              src={resolveMediaUrl(user.avatar_url)!}
              alt={bizName || user.full_name}
              className="h-9 w-9 shrink-0 rounded-full object-cover border border-neutral-200 dark:border-zinc-700"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
              {(bizName || user.full_name).charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold">{bizName || user.business_name || user.full_name}</p>
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-neutral-500 dark:text-zinc-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              <span className="truncate">{user.verification_status} · {ownerCity}</span>
            </div>
          </div>
        </div>

        {/* Primary Places */}
        <div className="space-y-1">
          {primaryPlaces.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? "bg-gradient-to-r from-[#001B44] via-[#00449E] to-[#007BFF] font-semibold text-white shadow-sm shadow-[#007BFF]/25"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums ${
                      item.id === "messages"
                        ? "bg-emerald-500 text-white"
                        : active
                        ? "bg-white/25 text-white"
                        : "bg-neutral-200 text-neutral-700 dark:bg-zinc-800 dark:text-zinc-300"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Collapsible Submenu Categories (Closed by default, Gradient Active State) */}
        <div className="space-y-2.5">
          {navCategories.map((cat) => {
            const open = !!expandedCats[cat.id];
            const hasActiveChild = cat.items.some((item) => item.id === tab);
            return (
              <div key={cat.id} className="rounded-xl">
                <button
                  type="button"
                  onClick={() => setExpandedCats((p) => ({ ...p, [cat.id]: !p[cat.id] }))}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                    hasActiveChild
                      ? "bg-gradient-to-r from-[#001B44]/10 to-[#007BFF]/15 text-[#00449E] dark:from-[#001B44]/40 dark:to-[#007BFF]/25 dark:text-[#66B2FF]"
                      : "text-neutral-500 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {hasActiveChild && (
                      <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-[#001B44] to-[#007BFF]" />
                    )}
                    <span>{cat.label}</span>
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? "rotate-0" : "-rotate-90"}`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <div className="mt-1 ml-2 space-y-1 border-l border-neutral-200/80 pl-2 dark:border-zinc-800">
                        {cat.items.map((item) => {
                          const Icon = item.icon;
                          const active = tab === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => switchTab(item.id)}
                              className={`relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                                active
                                  ? "bg-gradient-to-r from-[#001B44] via-[#00449E] to-[#007BFF] font-semibold text-white shadow-sm shadow-[#007BFF]/25"
                                  : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="owner-submenu-active-bar"
                                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                                  className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-white/90"
                                />
                              )}
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span>{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Sign Out (NO Switch-to-Renter & NO Landing Page URL!) */}
      <div className="mt-6 border-t border-neutral-200 pt-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => {
            logout();
            router.replace("/auth");
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-neutral-500 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{t.nav.signOut}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="rv-page flex min-h-screen">
      {/* Collapsible Sticky Desktop Sidebar */}
      <aside
        className={`rv-surface sticky top-0 hidden h-screen shrink-0 flex-col overflow-hidden border-r transition-all duration-300 ease-in-out lg:flex ${
          sidebarCollapsed ? "w-0 border-r-0 opacity-0 pointer-events-none" : "w-64 opacity-100"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-4 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => switchTab("overview")}
            className="flex items-center cursor-pointer"
          >
            <BrandLogo size="sm" badge="Owner" />
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:hover:bg-zinc-900 dark:hover:text-white cursor-pointer"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>
        {renderSidebarNav()}
      </aside>

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col pb-4 lg:pb-0">
        {/* Minimal Executive Topbar (ONLY Notification + Profile Dropdown!) */}
        <header className="rv-surface sticky top-0 z-30 border-b px-4 py-3 backdrop-blur-md sm:px-8">
          <div className="mx-auto flex w-full max-w-full items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 dark:text-zinc-300 dark:hover:bg-zinc-900 lg:hidden cursor-pointer"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              {sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(false)}
                  className="hidden rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 dark:text-zinc-300 dark:hover:bg-zinc-900 lg:flex cursor-pointer"
                  aria-label="Expand sidebar"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              )}

              <h1 className="truncate font-display text-sm font-bold">{allTabLabels[tab]}</h1>

              <div className="relative hidden max-w-xs flex-1 md:block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter fleet, plate, or booking..."
                  className="w-full rounded-full border border-neutral-200 bg-neutral-50 py-1.5 pl-8 pr-3 text-xs focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                />
              </div>
            </div>

            {/* Right: Live Notification Bell + Profile Dropdown */}
            <div className="flex items-center gap-2.5">
              <NotificationBell
                portalRole="owner"
                onOpenBookings={() => switchTab("bookings")}
                onSyncNeeded={loadOwnerData}
              />

              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((p) => !p)}
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 rounded-full border border-neutral-200 bg-white pl-1.5 pr-2.5 py-1 text-xs font-semibold transition-colors hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-white cursor-pointer"
                >
                  {resolveMediaUrl(user.avatar_url) ? (
                    <img
                      src={resolveMediaUrl(user.avatar_url)!}
                      alt={bizName || user.full_name}
                      className="h-6 w-6 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0A0A0A] text-[11px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                      {(bizName || user.full_name).charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden max-w-[110px] truncate sm:inline">{bizName || user.full_name}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-neutral-400 transition-transform duration-200 ${
                      profileMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {profileMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.15 }}
                      role="menu"
                      className="rv-surface absolute right-0 mt-2 w-60 origin-top-right rounded-2xl border p-1.5 shadow-xl"
                    >
                      <div className="border-b border-neutral-200/70 px-3 py-2 dark:border-zinc-800">
                        <p className="truncate text-xs font-semibold">{bizName || user.full_name}</p>
                        <p className="truncate text-[11px] text-neutral-500 dark:text-zinc-400">{user.email}</p>
                      </div>

                      <RoleSwitchMenuItems
                        switcher={roleSwitcher}
                        onAfterClick={() => setProfileMenuOpen(false)}
                      />

                      <div className="space-y-0.5 py-1">
                        <button
                          role="menuitem"
                          onClick={() => setLang(lang === "en" ? "sw" : "en")}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <Globe className="h-3.5 w-3.5 text-neutral-500" />
                            <span>Language</span>
                          </span>
                          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold uppercase dark:bg-zinc-800">
                            {lang}
                          </span>
                        </button>
                        <button
                          role="menuitem"
                          onClick={() => setCurrency(currency === "TZS" ? "USD" : "TZS")}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <Coins className="h-3.5 w-3.5 text-neutral-500" />
                            <span>Currency</span>
                          </span>
                          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold dark:bg-zinc-800">
                            {currency}
                          </span>
                        </button>
                        <button
                          role="menuitem"
                          onClick={toggleTheme}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            {theme === "dark" ? (
                              <Sun className="h-3.5 w-3.5 text-neutral-500" />
                            ) : (
                              <Moon className="h-3.5 w-3.5 text-neutral-500" />
                            )}
                            <span>Theme</span>
                          </span>
                          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold dark:bg-zinc-800">
                            {theme === "dark" ? "Dark" : "Light"}
                          </span>
                        </button>
                      </div>

                      <div className="border-t border-neutral-200/70 pt-1 dark:border-zinc-800">
                        <button
                          role="menuitem"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            logout();
                            router.replace("/auth");
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-neutral-500 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:hover:bg-zinc-900 dark:hover:text-white cursor-pointer"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>{t.nav.signOut}</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-full flex-1 space-y-6 p-4 sm:p-8">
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

          {/* 24-Hour Owner Verification Security Banner (when unverified) */}
          {user.owner_verification_status !== "VERIFIED" && user.verification_status !== "VERIFIED" && tab !== "settings" && (
            <VerificationDeadlineBanner
              role="owner"
              status={user.owner_verification_status || user.verification_status || "UNVERIFIED"}
              deadlineIso={user.owner_onboarding_deadline}
              onAction={() => switchTab("settings")}
              actionLabel="Verify Owner Account"
            />
          )}

          {/* TAB 1: OVERVIEW */}
          {tab === "overview" && (
            <div className="space-y-6">
              {pendingCount > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-50 px-5 py-3.5 text-xs text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-200">
                  <div className="flex items-center gap-2.5">
                    <ClipboardCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      <strong>
                        {pendingCount}{" "}
                        {lang === "sw"
                          ? "maombi mapya ya kukodisha"
                          : `new car booking request${pendingCount === 1 ? "" : "s"}`}
                      </strong>{" "}
                      {lang === "sw"
                        ? "yanasubiri idhini yako na mkataba wa gari!"
                        : "waiting for your approval & car-specific agreement!"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab("bookings")}
                    className="rounded-full bg-[#0A0A0A] px-4 py-1.5 text-[11px] font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    {lang === "sw" ? "Kagua Maombi →" : `Review Request${pendingCount === 1 ? "" : "s"} →`}
                  </button>
                </div>
              )}

              {complianceAlerts.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      <strong>{complianceAlerts.length} {lang === "sw" ? "gari/magari" : "vehicle(s)"}</strong>{" "}
                      {lang === "sw"
                        ? "yanahitaji kuhuisha bima/vibali au huduma ya kilomita hivi karibuni."
                        : "need compliance renewal or mileage service soon."}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab("vehicles")}
                    className="rounded-full bg-amber-900 px-3 py-1 text-[11px] font-semibold text-white dark:bg-amber-400 dark:text-black cursor-pointer"
                  >
                    {lang === "sw" ? "Kagua Magari" : "Inspect Fleet"}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                {[
                  {
                    label: lang === "sw" ? "Maombi Yaliyopokelewa" : "Requests Received",
                    value: String(bookings.length),
                    sub: lang === "sw" ? `${pendingCount} yanasubiri idhini` : `${pendingCount} awaiting approval`,
                    icon: ClipboardCheck,
                  },
                  {
                    label: lang === "sw" ? "Mapato Halisi ya Ukodishaji" : "Net Rental Revenue",
                    value: formatPrice(grossEarnings),
                    sub: lang === "sw" ? `Safari ${nonCancelled.length} za sasa/zilizopita` : `${nonCancelled.length} active/past trips`,
                    icon: TrendingUp,
                  },
                  {
                    label: lang === "sw" ? "Magari Yaliyosajiliwa" : "Listed Fleet",
                    value: String(fleet.length),
                    sub: lang === "sw" ? `Watazamaji ${totalViews} jumla` : `${totalViews} total listing views`,
                    icon: Car,
                  },
                  {
                    label: lang === "sw" ? "Amana Zinazoshikiliwa" : "Held Deposit Custody",
                    value: formatPrice(heldDeposits),
                    sub: lang === "sw" ? `Ukadiriaji ${avgRating} ★ (maoni ${reviewedBookings.length})` : `Rating ${avgRating} ★ (${reviewedBookings.length} reviews)`,
                    icon: Wallet,
                  },
                ].map((k, i) => (
                  <div key={i} className="rv-surface rounded-2xl border p-5 shadow-sm">
                    <div className="flex items-center justify-between text-neutral-500 dark:text-zinc-400">
                      <span className="text-xs font-medium">{k.label}</span>
                      <k.icon className="h-4 w-4" />
                    </div>
                    <p className="mt-3 font-display text-2xl font-bold tracking-[-0.025em] tabular-nums">{k.value}</p>
                    <p className="mt-1 text-[11px] text-neutral-500 dark:text-zinc-400">{k.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="rv-surface rounded-2xl border p-6 shadow-sm lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold">
                      {lang === "sw" ? "Afya ya Magari na Bei" : "Fleet Health & Rates"}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVehicle(null);
                        setVehicleDialogOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> {lang === "sw" ? "Ongeza Gari" : "Add Vehicle"}
                    </button>
                  </div>
                  <div className="mt-4 divide-y divide-neutral-100 dark:divide-zinc-800">
                    {filteredFleet.slice(0, 5).map((v) => (
                      <div key={v.id} className="flex items-center gap-3.5 py-3">
                        <img src={resolveMediaUrl(v.image_url) || v.image_url} alt={v.title} className="h-12 w-16 rounded-xl object-cover" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{v.title}</p>
                          <p className="text-xs text-neutral-500">
                            {v.plate_number} · {v.city} · {(v.odometer_km || 0).toLocaleString()} km
                          </p>
                        </div>
                        <span className="text-xs font-bold tabular-nums">{formatPrice(v.daily_rate_tzs)}/d</span>
                      </div>
                    ))}
                    {filteredFleet.length === 0 && (
                      <p className="py-10 text-center text-xs text-neutral-500">
                        {lang === "sw"
                          ? "Bado hujaongeza gari lolote. Bofya \"Ongeza Gari\" kuchapisha gari lako la kwanza."
                          : 'No vehicles listed yet. Click "Add Vehicle" to publish your first listing.'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="rv-surface rounded-2xl border p-6 shadow-sm lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold">Recent Transactions</h2>
                    <button
                      type="button"
                      onClick={() => switchTab("receipts")}
                      className="text-xs font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
                    >
                      Receipts →
                    </button>
                  </div>
                  {bookings.length === 0 ? (
                    <p className="py-12 text-center text-xs text-neutral-500">No bookings yet.</p>
                  ) : (
                    <div className="mt-4 space-y-2.5">
                      {bookings.slice(0, 4).map((b) => (
                        <Link
                          key={b.id}
                          href={`/owner/bookings/${b.id}`}
                          className="block rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 transition-colors hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-white"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-bold">{b.booking_ref}</span>
                            <span className="rounded-full bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-semibold text-white dark:bg-white dark:text-[#0A0A0A]">
                              {b.status}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-sm font-semibold">{b.vehicle_title}</p>
                          <div className="mt-1 flex items-center justify-between text-xs text-neutral-500">
                            <span>{b.renter_name}</span>
                            <strong className="text-[#0A0A0A] dark:text-white tabular-nums">
                              {formatPrice(b.total_amount_tzs)}
                            </strong>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: VEHICLES & FLEET (4-STEP MODAL WIZARD!) */}
          {tab === "vehicles" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold">Fleet Inventory, Compliance &amp; Service</h2>
                  <p className="text-xs text-neutral-500 dark:text-zinc-400">
                    Manage photos, trip add-ons, operating zones, LATRA/insurance auto-lock, and odometer intervals.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShareFleetOpen(true)}
                    className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0A0A] shadow-sm hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:hover:border-white cursor-pointer"
                  >
                    <QrCode className="h-4 w-4" />
                    Share Fleet / QR
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVehicle(null);
                      setVehicleDialogOpen(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    Add New Vehicle
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {filteredFleet.map((v) => {
                  const insDays = daysUntil(v.insurance_expires_at);
                  const latraDays = daysUntil(v.latra_expires_at);
                  const remainingKm = (v.next_service_km || 0) - (v.odometer_km || 0);
                  return (
                    <div key={v.id} className="rv-surface overflow-hidden rounded-2xl border shadow-sm">
                      <div className="flex gap-4 p-4">
                        <img src={resolveMediaUrl(v.image_url) || v.image_url} alt={v.title} className="h-28 w-36 shrink-0 rounded-xl object-cover" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="truncate font-display text-sm font-bold">{v.title}</h3>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setBlockedDatesVehicle(v)}
                                title="Block / Manage Calendar Dates"
                                className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                              >
                                <Calendar className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setShareVehicle(v)}
                                title="Share QR & public link"
                                className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                              >
                                <QrCode className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingVehicle(v);
                                  setVehicleDialogOpen(true);
                                }}
                                title="Edit vehicle"
                                className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteVehicle(v)}
                                title="Remove vehicle"
                                className="rounded-lg p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <p className="mt-0.5 text-xs text-neutral-500">
                            {v.plate_number} · {v.city} · {v.operating_zone}
                          </p>
                          <p className="mt-2 font-display text-base font-bold tabular-nums">
                            {formatPrice(v.daily_rate_tzs)}{" "}
                            <span className="text-xs font-normal text-neutral-500">/ day</span>
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-2.5 text-[11px] text-neutral-500">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                                (v.pending_requests_count || 0) > 0
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : "bg-neutral-100 text-neutral-600 dark:bg-zinc-800 dark:text-zinc-300"
                              }`}
                            >
                              <ClipboardCheck className="h-3 w-3" />
                              {v.requests_count || 0} req{(v.pending_requests_count || 0) > 0 ? ` (${v.pending_requests_count} new)` : ""}
                            </span>
                            <span className="inline-flex items-center gap-1"><Eye className="h-3 w-3" /> {v.views_count}</span>
                            <span className="inline-flex items-center gap-1"><Star className="h-3 w-3 fill-current" /> {Number(v.rating_avg).toFixed(2)}</span>
                            <span className="inline-flex items-center gap-1">
                              <Wrench className="h-3 w-3" />
                              {remainingKm <= 500 ? "Service due" : `${remainingKm.toLocaleString()} km to service`}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Live Out-On-Rental / Occupancy Strip for Fleet Owner */}
                      {v.is_currently_rented ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-300/60 bg-amber-50 px-4 py-2.5 text-[11px] text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                              <Clock className="h-3 w-3" />
                              Rented Out ·{" "}
                              {v.remaining_rental_days === 0
                                ? "Due Today"
                                : `${v.remaining_rental_days}d left`}
                            </span>
                            <span className="font-semibold">
                              Due back {v.current_rental_end_date} · Free from {v.next_available_date}
                            </span>
                            {v.active_renter_name && (
                              <span className="inline-flex items-center gap-1 text-amber-900/80 dark:text-amber-200/80">
                                <UserIcon className="h-3 w-3" />
                                {v.active_renter_name}
                                {v.active_renter_phone ? ` (${v.active_renter_phone})` : ""}
                              </span>
                            )}
                          </div>
                          {v.active_booking_id && (
                            <Link
                              href={`/owner/bookings/${v.active_booking_id}`}
                              className="inline-flex items-center gap-1 font-bold underline hover:opacity-80"
                            >
                              {v.active_booking_ref || "Open Booking"} <ArrowRight className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                      ) : v.booked_ranges && v.booked_ranges.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-2 border-t border-sky-200 bg-sky-50/70 px-4 py-2 text-[11px] text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/25 dark:text-sky-200">
                          <Calendar className="h-3.5 w-3.5 shrink-0" />
                          <span className="font-semibold">
                            Upcoming advance booking: {v.booked_ranges[0].start_date} → {v.booked_ranges[0].end_date}
                          </span>
                          {v.booked_ranges.length > 1 && (
                            <span className="opacity-75">(+{v.booked_ranges.length - 1} more)</span>
                          )}
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 bg-neutral-50 px-4 py-3 text-[11px] dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md border px-2 py-0.5 font-medium ${
                              insDays !== null && insDays <= 30
                                ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                : "border-neutral-200 bg-white dark:border-zinc-700 dark:bg-zinc-950"
                            }`}
                          >
                            Ins: {insDays !== null ? `${insDays}d` : "Valid"}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 font-medium ${
                              latraDays !== null && latraDays <= 30
                                ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                : "border-neutral-200 bg-white dark:border-zinc-700 dark:bg-zinc-950"
                            }`}
                          >
                            LATRA: {latraDays !== null ? `${latraDays}d` : "Valid"}
                          </span>
                          <button
                            type="button"
                            onClick={() => setAgreementVehicle(v)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-semibold cursor-pointer ${
                              v.default_agreement_terms
                                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "border-neutral-300 bg-white hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-white"
                            }`}
                          >
                            <FileSignature className="h-3 w-3" />
                            {v.default_agreement_terms ? "Vehicle Terms Set" : "Set Vehicle Terms"}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(v)}
                          className={`rounded-full px-3.5 py-1 text-[11px] font-semibold cursor-pointer ${
                            v.is_available
                              ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                              : "border border-neutral-300 text-neutral-500 dark:border-zinc-700"
                          }`}
                        >
                          {v.is_available ? "Available" : "Paused"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: BOOKINGS & AGREEMENTS (COMPACT LIST / GRID + SEARCH & FILTER) */}
          {tab === "bookings" && (
            <BookingsDirectory
              bookings={bookings}
              portalRole="owner"
              onOpenReceipt={(b) => setReceiptBooking(b)}
            />
          )}

          {/* TAB 3B: DEDICATED OWNER DIRECT PAYMENTS & CONFIRMATIONS */}
          {tab === "payments" && (
            <OwnerPaymentsDashboard
              onOpenReceiptByBookingId={(bid) => {
                const match = bookings.find((b) => b.id === bid) || null;
                if (match) setReceiptBooking(match);
              }}
              onDataChanged={loadOwnerData}
            />
          )}

          {/* TAB 3C: DEDICATED OWNER PAYMENT PROFILE */}
          {tab === "payment_profile" && (
            <div className="mx-auto max-w-3xl space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold">Owner Payment Profile</h2>
                <p className="text-xs text-neutral-500">
                  Configure your registered Tanzanian Mobile Money account (M-Pesa, Airtel Money, Mixx by Yas, HaloPesa), Cash acceptance, and optional bank details shown to renters during direct payment.
                </p>
              </div>
              <OwnerPaymentProfileCard
                onSaved={() => {
                  notify("Owner payment profile saved and audited.");
                  loadOwnerData();
                }}
              />
            </div>
          )}

          {/* TAB 4: TRANSACTIONS & OFFICIAL RECEIPTS (VIDEO-INSPIRED!) */}
          {tab === "receipts" && (
            <TransactionsReceiptList
              bookings={bookings}
              title="Fleet Settlements & Official Receipts"
              subtitle="Filter by settlement or confirmed status, inspect QR verification receipts, share, or save PNG copies."
            />
          )}

          {/* TAB 5: CUSTOM BILLING & LPO */}
          {tab === "billing" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rv-surface space-y-3 rounded-2xl border p-5 shadow-sm lg:col-span-4">
                <h2 className="font-display text-sm font-bold">Select Booking</h2>
                {bookings.length === 0 ? (
                  <p className="text-xs text-neutral-500">No bookings to bill yet.</p>
                ) : (
                  bookings.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => openBillingEditor(b)}
                      className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        activeBillingBooking?.id === b.id
                          ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                          : "border-neutral-200 bg-neutral-50 dark:border-zinc-800 dark:bg-zinc-900"
                      }`}
                    >
                      <p className="font-mono text-[11px] opacity-75">{b.booking_ref}</p>
                      <p className="text-xs font-semibold">{b.vehicle_title}</p>
                      <p className="mt-1 text-[11px] opacity-80">
                        {b.renter_name} · {formatPrice(b.total_amount_tzs)}
                      </p>
                    </button>
                  ))
                )}
              </div>

              <div className="rv-surface rounded-2xl border p-6 shadow-sm lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold">Custom Billing &amp; Corporate LPO Builder</h2>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      Customize rates, security deposit, LPO references, and add line items.
                    </p>
                  </div>
                  {activeBillingBooking && (
                    <button
                      type="button"
                      onClick={() => setReceiptBooking(activeBillingBooking)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-neutral-50 px-3.5 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-white cursor-pointer"
                    >
                      <ReceiptText className="h-3.5 w-3.5" /> Preview Official Receipt
                    </button>
                  )}
                </div>

                {!activeBillingBooking ? (
                  <p className="py-12 text-center text-xs text-neutral-500">Select a booking to customize its invoice.</p>
                ) : (
                  <form onSubmit={handleSaveCustomBilling} className="mt-5 space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="text-xs font-medium text-neutral-500">
                        Base Rental Amount (TZS)
                        <input
                          type="number"
                          value={billingBookingId === activeBillingBooking.id ? billBase : activeBillingBooking.base_amount_tzs}
                          onChange={(e) => {
                            if (billingBookingId !== activeBillingBooking.id) openBillingEditor(activeBillingBooking);
                            setBillBase(Number(e.target.value));
                          }}
                          className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                        />
                      </label>
                      <label className="text-xs font-medium text-neutral-500">
                        Security Deposit (TZS)
                        <input
                          type="number"
                          value={billingBookingId === activeBillingBooking.id ? billDeposit : activeBillingBooking.deposit_tzs}
                          onChange={(e) => {
                            if (billingBookingId !== activeBillingBooking.id) openBillingEditor(activeBillingBooking);
                            setBillDeposit(Number(e.target.value));
                          }}
                          className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                        />
                      </label>
                      <label className="text-xs font-medium text-neutral-500">
                        Payment Rail
                        <select
                          value={billingBookingId === activeBillingBooking.id ? billPaymentMethod : activeBillingBooking.payment_method}
                          onChange={(e) => {
                            if (billingBookingId !== activeBillingBooking.id) openBillingEditor(activeBillingBooking);
                            setBillPaymentMethod(e.target.value);
                          }}
                          className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                        >
                          {["M-Pesa", "Mixx by Yas", "Airtel Money", "Bank Transfer", "Corporate LPO"].map((m) => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </label>
                      <label className="text-xs font-medium text-neutral-500">
                        Corporate LPO / Invoice Reference
                        <input
                          value={billingBookingId === activeBillingBooking.id ? billLpo : activeBillingBooking.corporate_lpo_ref || ""}
                          onChange={(e) => {
                            if (billingBookingId !== activeBillingBooking.id) openBillingEditor(activeBillingBooking);
                            setBillLpo(e.target.value);
                          }}
                          placeholder="INV-2026-0091 or LPO #"
                          className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                        />
                      </label>
                    </div>

                    <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                      <p className="text-xs font-semibold">Custom Billing Line Items</p>
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <input
                          value={newItemLabel}
                          onChange={(e) => setNewItemLabel(e.target.value)}
                          placeholder="Airport JNIA Drop-off, Driver Per-Diem, Discount (-)"
                          className="flex-1 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                        <input
                          type="number"
                          value={newItemAmount}
                          onChange={(e) => setNewItemAmount(Number(e.target.value))}
                          className="w-32 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newItemLabel.trim()) return;
                            if (billingBookingId !== activeBillingBooking.id) openBillingEditor(activeBillingBooking);
                            setBillItems((prev) => [...prev, { label: newItemLabel.trim(), amount_tzs: Number(newItemAmount) }]);
                            setNewItemLabel("");
                          }}
                          className="rounded-xl bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                        >
                          + Add Item
                        </button>
                      </div>

                      {billItems.length > 0 && (
                        <div className="mt-3 space-y-1.5">
                          {billItems.map((it, idx) => (
                            <div key={idx} className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs dark:bg-zinc-950">
                              <span>{it.label}</span>
                              <div className="flex items-center gap-3">
                                <span className="font-semibold tabular-nums">{formatPrice(it.amount_tzs)}</span>
                                <button
                                  type="button"
                                  onClick={() => setBillItems((prev) => prev.filter((_, i) => i !== idx))}
                                  className="text-neutral-400 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-neutral-200 pt-4 dark:border-zinc-800">
                      <p className="text-sm font-bold tabular-nums">
                        Total:{" "}
                        {formatPrice(
                          (billingBookingId === activeBillingBooking.id ? billBase : activeBillingBooking.base_amount_tzs) +
                            (billingBookingId === activeBillingBooking.id ? billDeposit : activeBillingBooking.deposit_tzs) +
                            activeBillingBooking.addons_amount_tzs +
                            activeBillingBooking.one_way_fee_tzs +
                            billItems.reduce((s, i) => s + i.amount_tzs, 0)
                        )}
                      </p>
                      <button
                        type="submit"
                        onClick={() => {
                          if (!billingBookingId) setBillingBookingId(activeBillingBooking.id);
                        }}
                        className="rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                      >
                        Save &amp; Sync Invoice
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: REAL-TIME MESSAGES & CALLS */}
          {tab === "messages" && (
            <RealtimeChatView
              conversations={conversations}
              suggestedPeers={hosts}
              initialTopic={initialTopic}
              initialPeer={chatTarget}
            />
          )}

          {/* TAB 7: STOREFRONT & REVIEWS */}
          {tab === "storefront" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form onSubmit={handleSaveStorefront} className="rv-surface space-y-4 rounded-2xl border p-6 shadow-sm lg:col-span-7">
                <h2 className="font-display text-base font-bold">Business Storefront &amp; Verification</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="text-xs font-medium text-neutral-500">
                    Business / Storefront Name
                    <input value={bizName} onChange={(e) => setBizName(e.target.value)} className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900" />
                  </label>
                  <label className="text-xs font-medium text-neutral-500">
                    Primary City
                    <select value={ownerCity} onChange={(e) => setOwnerCity(e.target.value)} className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900">
                      {["Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"].map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-medium text-neutral-500">
                    Contact Phone
                    <input value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900" />
                  </label>
                  <label className="text-xs font-medium text-neutral-500">
                    TRA TIN Number
                    <input value={tinNumber} onChange={(e) => setTinNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900" />
                  </label>
                  <label className="text-xs font-medium text-neutral-500 sm:col-span-2">
                    NIDA / National ID or Passport
                    <input value={nidaNumber} onChange={(e) => setNidaNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900" />
                  </label>
                </div>
                <button type="submit" disabled={savingProfile} className="rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer">
                  {savingProfile ? "Saving…" : "Save Storefront Profile"}
                </button>
              </form>

              <div className="rv-surface rounded-2xl border p-6 shadow-sm lg:col-span-5">
                <h2 className="font-display text-base font-bold">Verified Renter Reviews</h2>
                {reviewedBookings.length === 0 ? (
                  <p className="py-10 text-xs text-neutral-500">Completed renter reviews will appear here.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {reviewedBookings.map((b) => (
                      <div key={b.id} className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">{b.renter_name}</span>
                          <span className="inline-flex items-center gap-1 font-bold">
                            <Star className="h-3.5 w-3.5 fill-current" /> {b.rating}.0
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-neutral-600 dark:text-zinc-400">{b.review_text}</p>
                        <p className="mt-1 text-[10px] text-neutral-400">{b.vehicle_title}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: MULTI-TENANT BUSINESS WORKSPACE SUBMENU (PHASE 1–4) */}
          {(
            [
              "business",
              "business_website",
              "business_auth",
              "business_drivers",
              "business_staff",
              "business_calendar",
              "business_apikeys",
            ] as OwnerTab[]
          ).includes(tab) && (
            <BusinessWorkspacePanel
              fleet={fleet}
              activeSubTab={
                (tab === "business"
                  ? "profile"
                  : tab.replace("business_", "")) as BusinessSubTab
              }
              onOpenBlockedDates={(v) => setBlockedDatesVehicle(v)}
              onNotify={(msg) => notify(msg)}
            />
          )}

          {/* TAB: PLANS & MyRydeLink COMMISSION DEBT */}
          {tab === "plans" && (
            <ProviderBillingAndPlansView roleScope="owner" />
          )}

          {/* TAB 8: SETTINGS */}
          {tab === "settings" && (
            <SettingsView portalRole="owner" onUserUpdated={(u) => updateLocalUser(u)} />
          )}
        </main>
      </div>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
              className="rv-surface relative flex h-full w-80 max-w-[85vw] flex-col border-r"
            >
              <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-4 dark:border-zinc-800">
                <BrandLogo size="sm" badge="Owner" />
                <button type="button" onClick={() => setDrawerOpen(false)} className="rounded-lg p-1.5 cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderSidebarNav()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Shareable Fleet Profile Link & QR Code Modal */}
      <ShareFleetModal
        open={shareFleetOpen}
        onClose={() => setShareFleetOpen(false)}
        username={user.username || user.id}
        fleetName={user.business_name || user.full_name}
        vehiclesCount={fleet.length}
      />

      {/* 4-Step Add / Edit Vehicle Dialog Wizard */}
      <VehicleEditorDialog
        open={vehicleDialogOpen}
        editingVehicle={editingVehicle}
        onClose={() => setVehicleDialogOpen(false)}
        onSaved={(saved, isEdit) => {
          setFleet((prev) =>
            isEdit ? prev.map((v) => (v.id === saved.id ? saved : v)) : [saved, ...prev]
          );
          notify(isEdit ? `"${saved.title}" updated` : `"${saved.title}" published to your fleet`);
        }}
      />

      {/* Vehicle Share & QR Modal (PRD §6) */}
      {shareVehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2.5 backdrop-blur-md sm:p-4">
          <div className="rv-surface max-h-[82dvh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl border p-5 text-center shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">Share Vehicle QR</p>
              <button onClick={() => setShareVehicle(null)} className="rounded-full p-1 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="mt-2 font-display text-base font-bold">{shareVehicle.title}</h3>
            <p className="text-xs text-neutral-500">{shareVehicle.plate_number} · {formatPrice(shareVehicle.daily_rate_tzs)}/day</p>
            <div className="mx-auto my-5 inline-block rounded-2xl border border-neutral-200 bg-white p-3">
              <QrCodeSvg value={`https://rovanta.tz/cars/${shareVehicle.slug}`} size={160} />
            </div>
            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}/cars/${shareVehicle.slug}`;
                navigator.clipboard.writeText(url).catch(() => {});
                notify("Shareable vehicle URL copied");
                setShareVehicle(null);
              }}
              className="w-full rounded-full bg-[#0A0A0A] py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              Copy Shareable Link
            </button>
          </div>
        </div>
      )}

      {/* Offline-First Handover / Return Inspection Dialog */}
      <InspectionDialog
        booking={inspectionModal?.booking || null}
        phase={inspectionModal?.phase || "handover"}
        onClose={() => setInspectionModal(null)}
        onUpdated={(updated) => {
          setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
          notify("Inspection recorded and locked");
        }}
      />

      {/* Car-Specific Agreement & Terms Generator Dialog */}
      <VehicleAgreementDialog
        vehicle={agreementVehicle}
        onClose={() => setAgreementVehicle(null)}
        onSaved={(updated) => {
          setFleet((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
          notify(`Car-specific rental agreement & terms saved for ${updated.title}`);
        }}
      />

      {/* Vehicle Blocked Dates & Availability Manager */}
      <VehicleBlockedDatesDialog
        vehicle={blockedDatesVehicle}
        onClose={() => setBlockedDatesVehicle(null)}
      />

      {/* Cryptographic Digital Signature Dialog (Passkey / Draw Canvas / Email OTP) */}
      <SignatureDialog
        booking={signBooking}
        signerRole="owner"
        onClose={() => setSignBooking(null)}
        onSigned={(updated) => {
          setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
          notify(
            updated.agreement_hash
              ? `Agreement dual-signed & hashed (${updated.agreement_hash.slice(0, 12)}…)`
              : "Your digital signature has been recorded"
          );
        }}
      />

      {/* Video-Inspired Official Receipt Modal */}
      <ReceiptModal booking={receiptBooking} onClose={() => setReceiptBooking(null)} />

      {/* Workspace Role Activation Confirmation Modal */}
      <RoleActivationModal switcher={roleSwitcher} />
    </div>
  );
}

export default function OwnerPortalPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-xs text-neutral-400">Loading Owner Studio…</div>}>
      <OwnerPortalInner />
    </Suspense>
  );
}
