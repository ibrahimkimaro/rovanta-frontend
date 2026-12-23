"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CalendarCheck,
  Car,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Coins,
  Compass,
  CreditCard,
  FileSignature,
  Globe,
  Home,
  KeyRound,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  ReceiptText,
  Settings,
  ShieldCheck,
  Star,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { apiFetch, Booking, ConversationSummary, FALLBACK_VEHICLES, resolveMediaUrl, Vehicle } from "@/lib/api";
import { DriverBookingDetail } from "@/lib/driverApi";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import { useTheme } from "@/lib/theme";
import { unreadTotal, useInbox } from "@/lib/realtime";
import { VehicleCard } from "@/components/VehicleCard";
import { RealtimeChatView } from "@/components/chat/RealtimeChatView";
import { TransactionsReceiptList } from "@/components/receipts/TransactionsReceiptList";
import { ReceiptModal } from "@/components/receipts/ReceiptModal";
import { InspectionDialog } from "@/components/bookings/InspectionDialog";
import { SignatureDialog } from "@/components/bookings/SignatureDialog";
import { BookingsDirectory } from "@/components/bookings/BookingsDirectory";
import { HireDriverWizard } from "@/components/drivers/HireDriverWizard";
import { SettingsView } from "@/components/settings/SettingsView";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { BrandLogo } from "@/components/BrandLogo";
import {
  hasRoleEnabled,
  RoleActivationModal,
  RoleSwitchMenuItems,
  useRoleSwitcher,
} from "@/components/RoleSwitcher";
import {
  ALL_VEHICLE_CATEGORIES,
  matchVehicleCategoryIds,
  type VehicleCategoryOption,
} from "@/lib/vehicleCategories";
import {
  TANZANIA_REGIONS,
  VEHICLE_USE_CASES,
  vehicleAllowsRegion,
} from "@/lib/vehicleOptions";

type RenterTab =
  | "home"
  | "discover"
  | "hire_driver"
  | "driver_trips"
  | "bookings"
  | "receipts"
  | "messages"
  | "settings";

function CountdownDisplay({ targetDate }: { targetDate: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const target = new Date(`${targetDate}T18:00:00`).getTime();
  const diff = Math.max(0, target - now);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);

  return (
    <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
      {[
        { v: days, l: "Days" },
        { v: hours, l: "Hrs" },
        { v: mins, l: "Min" },
        { v: secs, l: "Sec" },
      ].map((u) => (
        <div key={u.l} className="rounded-2xl border border-white/15 bg-white/10 px-2 py-3 backdrop-blur-sm">
          <p className="font-display text-xl font-bold">{String(u.v).padStart(2, "0")}</p>
          <p className="text-[10px] uppercase tracking-wider text-zinc-400">{u.l}</p>
        </div>
      ))}
    </div>
  );
}

function RenterPortalInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token, loading: authLoading, logout, updateLocalUser } = useAuth();
  const { lang, setLang, t } = useI18n();
  const { currency, setCurrency, formatPrice } = useCurrency();
  const { theme, toggleTheme } = useTheme();
  const roleSwitcher = useRoleSwitcher("renter");
  const inbox = useInbox();
  const chatUnread = unreadTotal(inbox);

  const initialTab = (searchParams.get("tab") as RenterTab) || "home";
  const initialTopic = searchParams.get("c");

  const [tab, setTab] = useState<RenterTab>(initialTab);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({
    finance: false,
    account: false,
  });

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehicleCategories, setVehicleCategories] =
    useState<VehicleCategoryOption[]>(ALL_VEHICLE_CATEGORIES);
  const [trips, setTrips] = useState<Booking[]>([]);
  const [driverTrips, setDriverTrips] = useState<DriverBookingDetail[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [hosts, setHosts] = useState<ConversationSummary[]>([]);
  const [chatTarget, setChatTarget] = useState<ConversationSummary | null>(null);

  // Discover filters
  const [searchQ, setSearchQ] = useState("");
  const [searchCity, setSearchCity] = useState("All");
  const [searchCategory, setSearchCategory] = useState("All");
  const [searchMode, setSearchMode] = useState("all");
  const [searchCrossBorder, setSearchCrossBorder] = useState(false);
  const [searchDestRegion, setSearchDestRegion] = useState("All");
  const [searchPricingFilter, setSearchPricingFilter] = useState<string>("all");
  const [searchUseCase, setSearchUseCase] = useState<string>("all");

  // Modals & reviews
  const [receiptBooking, setReceiptBooking] = useState<Booking | null>(null);
  const [signBooking, setSignBooking] = useState<Booking | null>(null);
  const [inspectionModal, setInspectionModal] = useState<{
    booking: Booking;
    phase: "handover" | "return";
  } | null>(null);
  const [reviewRating, setReviewRating] = useState<Record<string, number>>({});
  const [reviewText, setReviewText] = useState<Record<string, string>>({});

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const notify = (msg: string) => {
    setFeedback(msg);
    setErrorMsg(null);
    setTimeout(() => setFeedback(null), 4000);
  };

  // Multi-role auth guard: allow any user who has Renter ('individual') enabled
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/auth");
      return;
    }
    if (!hasRoleEnabled(user, "individual")) {
      if (hasRoleEnabled(user, "business")) {
        router.replace("/owner");
      } else if (hasRoleEnabled(user, "driver")) {
        router.replace("/driver");
      }
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    const qTab = searchParams.get("tab") as RenterTab | null;
    if (qTab) setTab(qTab);
  }, [searchParams]);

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

  const loadData = useCallback(async () => {
    const activeToken = tokenRef.current;
    if (!activeToken) return;
    try {
      const [cars, myBookings, myDriverBookings, chatList] = await Promise.all([
        apiFetch<Vehicle[]>("/api/vehicles").catch(() => FALLBACK_VEHICLES),
        apiFetch<Booking[]>("/api/bookings", {}, activeToken).catch(() => []),
        apiFetch<DriverBookingDetail[]>("/api/driver-bookings", {}, activeToken).catch(() => []),
        apiFetch<{ conversations: ConversationSummary[]; suggested_hosts: ConversationSummary[] }>(
          "/api/chat/conversations",
          {},
          activeToken
        ).catch(() => ({ conversations: [], suggested_hosts: [] })),
      ]);
      setVehicles(cars);
      setTrips(myBookings.filter((b) => b.role === "renter"));
      setDriverTrips(myDriverBookings.filter((b) => b.role === "customer"));
      setConversations(chatList.conversations || []);
      setHosts(chatList.suggested_hosts || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    apiFetch<{ categories?: VehicleCategoryOption[] }>("/api/vehicles/categories")
      .then((res) => {
        if (Array.isArray(res?.categories) && res.categories.length) {
          setVehicleCategories(res.categories);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!token || !user || !hasRoleEnabled(user, "individual")) return;
    if (loadedUserIdRef.current === user.id) return;
    loadedUserIdRef.current = user.id;
    loadData();
  }, [token, user, loadData]);

  const switchTab = (nextTab: RenterTab) => {
    setTab(nextTab);
    setDrawerOpen(false);
    if (["home", "bookings", "driver_trips", "messages", "receipts"].includes(nextTab)) {
      loadData();
    }
  };

  const handleRenterSign = async (b: Booking) => {
    if (!token || !user) return;
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${b.id}/sign`,
        { method: "POST", body: JSON.stringify({ legal_name: user.full_name, consent_accepted: true }) },
        token
      );
      setTrips((prev) => prev.map((tItem) => (tItem.id === updated.id ? updated : tItem)));
      notify("Digital rental agreement signed & hashed");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not sign agreement");
    }
  };

  const handlePayNow = async (b: Booking) => {
    if (!token) return;
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${b.id}/status`,
        { method: "PATCH", body: JSON.stringify({ status: "READY_FOR_HANDOVER" }) },
        token
      );
      setTrips((prev) => prev.map((tItem) => (tItem.id === updated.id ? updated : tItem)));
      notify(`Payment confirmed via ${updated.payment_method} — official receipt issued`);
      setReceiptBooking(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Payment confirmation failed");
    }
  };

  const handleExtend = async (b: Booking, extraDays: number) => {
    if (!token) return;
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${b.id}/extend`,
        { method: "POST", body: JSON.stringify({ extra_days: extraDays }) },
        token
      );
      setTrips((prev) => prev.map((tItem) => (tItem.id === updated.id ? updated : tItem)));
      notify(`Rental extended by +${extraDays} day(s)`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Extension failed");
    }
  };

  const handleSubmitReview = async (b: Booking) => {
    if (!token) return;
    const rating = reviewRating[b.id] || 5;
    const text = (reviewText[b.id] || "").trim();
    if (text.length < 3) {
      setErrorMsg("Please write a brief review before submitting.");
      return;
    }
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${b.id}/review`,
        { method: "POST", body: JSON.stringify({ rating, review_text: text }) },
        token
      );
      setTrips((prev) => prev.map((tItem) => (tItem.id === updated.id ? updated : tItem)));
      notify("Thank you! Your verified review has been recorded.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Review failed");
    }
  };

  const matchedSearchCategories = useMemo(
    () => new Set(matchVehicleCategoryIds(searchQ, vehicleCategories)),
    [searchQ, vehicleCategories]
  );

  const filteredVehicles = useMemo(() => {
    const qLower = searchQ.trim().toLowerCase();
    const matched = vehicles.filter((v) => {
      if (searchCity !== "All" && v.city !== searchCity) return false;
      if (searchCategory !== "All" && v.category.toLowerCase() !== searchCategory.toLowerCase())
        return false;
      if (searchMode !== "all" && v.rental_mode !== "both" && v.rental_mode !== searchMode)
        return false;
      if (searchCrossBorder && !v.cross_border_allowed) return false;
      if (searchDestRegion !== "All" && !vehicleAllowsRegion(v, searchDestRegion)) {
        return false;
      }
      if (searchPricingFilter !== "all") {
        const modes = v.pricing_modes?.length ? v.pricing_modes : ["daily"];
        if (!modes.includes(searchPricingFilter)) return false;
      }
      if (searchUseCase !== "all") {
        const cases = v.use_cases || [];
        if (!cases.includes(searchUseCase)) return false;
      }
      if (qLower) {
        const cat = vehicleCategories.find(
          (c) => c.id.toLowerCase() === v.category.toLowerCase()
        );
        const hay = `${v.title} ${v.make} ${v.model} ${v.city} ${v.category} ${cat?.label || ""} ${cat?.desc || ""}`.toLowerCase();
        if (!hay.includes(qLower) && !matchedSearchCategories.has(v.category)) {
          return false;
        }
      }
      return true;
    });
    if (qLower && matchedSearchCategories.size > 0) {
      return [...matched].sort(
        (a, b) =>
          Number(matchedSearchCategories.has(b.category)) -
          Number(matchedSearchCategories.has(a.category))
      );
    }
    return matched;
  }, [
    vehicles,
    searchCity,
    searchCategory,
    searchMode,
    searchCrossBorder,
    searchDestRegion,
    searchPricingFilter,
    searchUseCase,
    searchQ,
    vehicleCategories,
    matchedSearchCategories,
  ]);

  const activeTrip = useMemo(
    () => trips.find((b) => ["ACTIVE", "READY_FOR_HANDOVER", "OWNER_APPROVED"].includes(b.status)) || null,
    [trips]
  );

  if (authLoading || !user || !hasRoleEnabled(user, "individual")) {
    return (
      <div className="flex min-h-screen items-center justify-center text-xs text-neutral-400">
        Loading Renter Portal…
      </div>
    );
  }

  const primaryPlaces: Array<{
    id: RenterTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: "home", label: lang === "sw" ? "Dashibodi" : "Dashboard", icon: Home },
    { id: "hire_driver", label: lang === "sw" ? "Kodi Dereva" : "Hire a Driver", icon: UserCheck },
    { id: "driver_trips", label: lang === "sw" ? "Safari za Madereva" : "Driver Trips", icon: MapPin, badge: driverTrips.length || undefined },
    { id: "messages", label: lang === "sw" ? "Ujumbe" : "Messages", icon: MessageSquare, badge: chatUnread || undefined },
    { id: "discover", label: lang === "sw" ? "Tafuta Magari" : "Discover Fleet", icon: Compass },
    { id: "bookings", label: lang === "sw" ? "Safari Zangu" : "My Car Rentals", icon: CalendarCheck, badge: trips.length || undefined },
  ];

  const navCategories: Array<{
    id: string;
    label: string;
    items: Array<{ id: RenterTab; label: string; icon: React.ComponentType<{ className?: string }> }>;
  }> = [
    {
      id: "finance",
      label: lang === "sw" ? "Malipo & Risiti" : "Payments & Receipts",
      items: [
        { id: "receipts", label: lang === "sw" ? "Risiti Rasmi" : "Transactions & Receipts", icon: ReceiptText },
      ],
    },
    {
      id: "account",
      label: lang === "sw" ? "Akaunti & Mipangilio" : "Identity & Settings",
      items: [
        { id: "settings", label: lang === "sw" ? "Mipangilio & Nyaraka" : "Settings & ID Docs", icon: Settings },
      ],
    },
  ];

  const allTabLabels: Record<RenterTab, string> = {
    home: "Dashboard",
    hire_driver: "Hire a Professional Driver",
    driver_trips: "My Professional Driver Trips",
    discover: "Discover Vehicles",
    bookings: "My Rentals & Agreements",
    receipts: "Transactions & Receipts",
    messages: "Messages",
    settings: "Settings & ID Docs",
  };

  const renderSidebarNav = () => (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto px-3 py-4">
      <div className="space-y-5">
        <div className="flex items-center gap-2.5 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/70">
          {resolveMediaUrl(user.avatar_url) ? (
            <img
              src={resolveMediaUrl(user.avatar_url)!}
              alt={user.full_name}
              className="h-9 w-9 shrink-0 rounded-full object-cover border border-neutral-200 dark:border-zinc-700"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
              {user.full_name.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold">{user.full_name}</p>
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-neutral-500 dark:text-zinc-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              <span className="truncate">{user.verification_status} · {user.city || "Tanzania"}</span>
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
                                  layoutId="renter-submenu-active-bar"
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

      {/* Bottom Sign Out (NO Switch-to-Owner & NO Landing Page URL!) */}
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
            onClick={() => switchTab("home")}
            className="flex items-center cursor-pointer"
          >
            <BrandLogo size="sm" badge="Renter" />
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

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col pb-4 lg:pb-0">
        {/* Minimal Executive Topbar (ONLY Notification + Profile Dropdown!) */}
        <header className="rv-surface sticky top-0 z-30 border-b px-4 py-3 backdrop-blur-md sm:px-8">
          <div className="mx-auto flex w-full max-w-full items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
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
            </div>

            {/* Right: Live Notification Bell + Profile Dropdown */}
            <div className="flex items-center gap-2.5">
              <NotificationBell
                portalRole="renter"
                onOpenBookings={() => switchTab("bookings")}
                onSyncNeeded={loadData}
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
                      alt={user.full_name}
                      className="h-6 w-6 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0A0A0A] text-[11px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                      {user.full_name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden max-w-[110px] truncate sm:inline">{user.full_name}</span>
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
                        <p className="truncate text-xs font-semibold">{user.full_name}</p>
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

          {/* TAB 1: DASHBOARD & LIVE RENTAL COUNTDOWN */}
          {tab === "home" && (
            <div className="space-y-6">
              {activeTrip ? (
                <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0A0A0A] via-[#101820] to-[#0E2F3A] p-6 text-white shadow-xl sm:p-8">
                  <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                      <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
                        <Clock className="h-3.5 w-3.5" />
                        {activeTrip.status} · {activeTrip.booking_ref}
                      </div>
                      <h2 className="mt-3 font-display text-2xl font-bold sm:text-3xl">
                        {activeTrip.vehicle_title}
                      </h2>
                      <p className="mt-1 text-xs text-zinc-300">
                        {activeTrip.pickup_city} → {activeTrip.dropoff_city} · {activeTrip.start_date} to{" "}
                        {activeTrip.end_date} · Host: {activeTrip.owner_name}
                      </p>

                      {activeTrip.handover_pin && (
                        <div className="mt-5 inline-flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                          <KeyRound className="h-4 w-4 text-sky-300" />
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-zinc-300">
                              {lang === "sw" ? "PIN ya Makabidhiano (Tarakimu 6)" : "6-Digit Physical Handover PIN"}
                            </p>
                            <p className="font-mono text-lg font-bold tracking-[0.22em]">
                              {activeTrip.handover_pin}
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="mt-5 flex flex-wrap gap-2">
                        <Link
                          href={`/renter/trips/${activeTrip.id}`}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#0A0A0A] hover:opacity-90"
                        >
                          <FileSignature className="h-3.5 w-3.5" /> {lang === "sw" ? "Fungua Mkataba na Maelezo" : "Open Agreement & Details"}
                        </Link>
                        <button
                          type="button"
                          onClick={() => setReceiptBooking(activeTrip)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
                        >
                          <ReceiptText className="h-3.5 w-3.5" /> {lang === "sw" ? "Risiti Rasmi" : "Official Receipt"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExtend(activeTrip, 1)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
                        >
                          <PlusCircle className="h-3.5 w-3.5" /> {lang === "sw" ? "Ongeza +Siku 1" : "Extend +1 Day"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectionModal({ booking: activeTrip, phase: "handover" })}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" /> {lang === "sw" ? "Ukaguzi" : "Inspection"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setChatTarget({
                              topic: "",
                              peer_id: activeTrip.owner_id,
                              peer_name: activeTrip.owner_name || "Owner",
                              peer_username: "owner",
                            });
                            switchTab("messages");
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
                        >
                          <MessageSquare className="h-3.5 w-3.5" /> {lang === "sw" ? "Zungumza na Mmiliki" : "Chat Host"}
                        </button>
                      </div>
                    </div>

                    <div className="lg:col-span-5">
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
                        {lang === "sw" ? "Muda Uliobaki wa Kurudisha Gari" : "Server-Controlled Return Countdown"}
                      </p>
                      <CountdownDisplay targetDate={activeTrip.end_date} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rv-surface rounded-3xl border p-8 shadow-sm">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                    {lang === "sw" ? "Mfumo wa Usafiri Uliothibitishwa" : "Verified Mobility Portal"}
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-bold">
                    {lang === "sw"
                      ? "Uko tayari kusafiri? Gundua vyombo vilivyothibitishwa nchi kavu, majini na angani."
                      : "Ready to go? Discover verified vehicles across land, sea & air."}
                  </h2>
                  <p className="mt-2 max-w-xl text-sm text-neutral-500 dark:text-zinc-400">
                    {lang === "sw"
                      ? "Kodi magari, SUV, malori, pikipiki, baiskeli, matrekta, boti na ndege kwa uwazi wa malipo, mikataba ya kidijitali na risiti rasmi za QR."
                      : "Rent cars, SUVs, trucks, motorcycles, bicycles, tractors, boats, jets & charter aircraft with transparent deposit custody, SHA-256 agreements, and official QR receipts."}
                  </p>
                  <button
                    type="button"
                    onClick={() => switchTab("discover")}
                    className="mt-5 rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    {lang === "sw" ? "Angalia Magari Yaliyopo →" : "Browse Available Fleet →"}
                  </button>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold">
                    {lang === "sw" ? "Vyombo Vilivyothibitishwa Vinavyopendekezwa" : "Recommended Verified Vehicles"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => switchTab("discover")}
                    className="text-xs font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
                  >
                    {lang === "sw" ? "Ona vyote →" : "View all →"}
                  </button>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {vehicles.slice(0, 3).map((v, i) => (
                    <VehicleCard key={v.id} vehicle={v} index={i} hrefPrefix="/renter/vehicles" />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DISCOVER FLEET (INSIDE ISOLATED RENTER PORTAL) */}
          {tab === "discover" && (
            <div className="space-y-6">
              <div className="rv-surface grid grid-cols-1 gap-3 rounded-2xl border p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder={lang === "sw" ? "Tafuta gari, lori, pikipiki, baiskeli, trekta, boti..." : "Search car, truck, motorcycle, bicycle, tractor, boat, jet..."}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-2"
                />
                <select
                  value={searchCity}
                  onChange={(e) => setSearchCity(e.target.value)}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {["All", "Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"].map((c) => (
                    <option key={c} value={c}>{c === "All" ? (lang === "sw" ? "Miji Yote" : "All Cities") : c}</option>
                  ))}
                </select>
                <select
                  value={searchCategory}
                  onChange={(e) => setSearchCategory(e.target.value)}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <option value="All">{lang === "sw" ? "Aina Zote za Vyombo" : "All Vehicle Types"}</option>
                  {vehicleCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label || c.id}
                    </option>
                  ))}
                </select>
                <select
                  value={searchMode}
                  onChange={(e) => setSearchMode(e.target.value)}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <option value="all">{lang === "sw" ? "Kuendesha Mwenyewe & Dereva" : "Self-Drive & Chauffeur"}</option>
                  <option value="self_drive">{lang === "sw" ? "Kuendesha Mwenyewe" : "Self-Drive"}</option>
                  <option value="chauffeur">{lang === "sw" ? "Na Dereva" : "Chauffeur-Driven"}</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={searchDestRegion}
                    onChange={(e) => setSearchDestRegion(e.target.value)}
                    className="rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <option value="All">{lang === "sw" ? "Mkoa Unaokwenda: Yote" : "Destination Region: All"}</option>
                    {TANZANIA_REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {lang === "sw" ? `Kwenda ${r}` : `Going to ${r}`}
                      </option>
                    ))}
                  </select>

                  {[
                    { id: "all", label: lang === "sw" ? "Bei Zote" : "All Rates" },
                    { id: "daily", label: lang === "sw" ? "Kwa Siku" : "Daily" },
                    { id: "hourly", label: lang === "sw" ? "Kwa Saa" : "Hourly" },
                    { id: "per_km", label: lang === "sw" ? "Kwa KM / Kuhama" : "Per-KM / Moving" },
                  ].map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setSearchPricingFilter(pm.id)}
                      className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        searchPricingFilter === pm.id
                          ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                          : "border-neutral-200 bg-white text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}

                  <select
                    value={searchUseCase}
                    onChange={(e) => setSearchUseCase(e.target.value)}
                    className="rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <option value="all">{lang === "sw" ? "Hitaji: Lolote" : "Need: Any"}</option>
                    {VEHICLE_USE_CASES.map((uc) => (
                      <option key={uc.id} value={uc.id}>
                        {lang === "sw" ? uc.labelSw : uc.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-neutral-500">
                    {filteredVehicles.length} {lang === "sw" ? "vyombo vilivyothibitishwa" : "verified vehicles"}
                  </span>
                  <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={searchCrossBorder}
                      onChange={(e) => setSearchCrossBorder(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#0A0A0A]"
                    />
                    {lang === "sw" ? "COMESA Pekee" : "COMESA Only"}
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredVehicles.map((v, i) => (
                  <VehicleCard key={v.id} vehicle={v} index={i} hrefPrefix="/renter/vehicles" />
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: MY TRIPS & AGREEMENTS (COMPACT LIST / GRID + SEARCH & FILTER) */}
          {tab === "bookings" && (
            <BookingsDirectory
              bookings={trips}
              portalRole="renter"
              onOpenReceipt={(b) => setReceiptBooking(b)}
              onDiscoverClick={() => switchTab("discover")}
            />
          )}

          {/* TAB 4: VIDEO-INSPIRED TRANSACTIONS & OFFICIAL RECEIPTS */}
          {tab === "receipts" && (
            <TransactionsReceiptList
              bookings={trips}
              title="Rental Payments & Official Receipts"
              subtitle="View confirmed payments, verify QR codes, share, or save receipts for personal and corporate accounting."
            />
          )}

          {/* TAB 5: REAL-TIME MESSAGES & CALLS */}
          {tab === "messages" && (
            <RealtimeChatView
              conversations={conversations}
              suggestedPeers={hosts}
              initialTopic={initialTopic}
              initialPeer={chatTarget}
            />
          )}

          {/* HIRE A PROFESSIONAL DRIVER WIZARD */}
          {tab === "hire_driver" && (
            <HireDriverWizard
              onBooked={(id) => {
                loadData();
                router.push(`/renter/driver-trips/${id}`);
              }}
            />
          )}

          {/* MY PROFESSIONAL DRIVER TRIPS HISTORY */}
          {tab === "driver_trips" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold">My Professional Driver Trips ({driverTrips.length})</h2>
                  <p className="text-xs text-neutral-500">
                    Track assigned drivers live on the map, verify driver identity, complete before/after vehicle handovers, and view receipts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab("hire_driver")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  <UserCheck className="h-3.5 w-3.5" /> Hire a Driver
                </button>
              </div>

              {driverTrips.length === 0 ? (
                <div className="rv-surface rounded-2xl border p-12 text-center space-y-3">
                  <UserCheck className="mx-auto h-8 w-8 text-neutral-300 dark:text-zinc-700" />
                  <p className="font-display text-base font-bold">No professional driver trips yet</p>
                  <p className="text-xs text-neutral-500">
                    Book a verified driver to operate your own vehicle with interactive pickup/destination map &amp; live tracking.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab("hire_driver")}
                    className="rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    Request Your First Driver
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {driverTrips.map((dt) => (
                    <Link
                      key={dt.id}
                      href={`/renter/driver-trips/${dt.id}`}
                      className="rv-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs hover:border-[#0A0A0A] dark:hover:border-white transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold">{dt.booking_ref}</span>
                          <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold dark:bg-zinc-800">
                            {dt.status.replace(/_/g, " ")}
                          </span>
                          <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            {dt.payment_status}
                          </span>
                        </div>
                        <p className="font-semibold">
                          {dt.pickup_address} → {dt.dest_address}
                        </p>
                        <p className="text-neutral-500">
                          {dt.booking_date} at {dt.pickup_time}
                          {dt.assigned_driver ? ` · Driver: ${dt.assigned_driver.full_name} (★ ${dt.assigned_driver.rating_avg.toFixed(1)})` : " · Awaiting driver acceptance"}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-display text-sm font-bold tabular-nums">
                          {formatPrice(dt.total_amount_tzs)}
                        </span>
                        <ArrowRight className="h-4 w-4 text-neutral-400" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: SETTINGS */}
          {tab === "settings" && (
            <SettingsView portalRole="renter" onUserUpdated={(u) => updateLocalUser(u)} />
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
                <BrandLogo size="sm" badge="Renter" />
                <button type="button" onClick={() => setDrawerOpen(false)} className="rounded-lg p-1.5 cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderSidebarNav()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Offline-First Handover / Return Inspection Dialog */}
      <InspectionDialog
        booking={inspectionModal?.booking || null}
        phase={inspectionModal?.phase || "handover"}
        onClose={() => setInspectionModal(null)}
        onUpdated={(updated) => {
          setTrips((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
          notify("Inspection checklist recorded & synced");
        }}
      />

      {/* Cryptographic Digital Signature Dialog (Passkey / Draw Canvas / Email OTP) */}
      <SignatureDialog
        booking={signBooking}
        signerRole="renter"
        onClose={() => setSignBooking(null)}
        onSigned={(updated) => {
          setTrips((prev) => prev.map((tItem) => (tItem.id === updated.id ? updated : tItem)));
          notify(
            updated.agreement_hash
              ? `Agreement dual-signed & cryptographically locked (${updated.agreement_hash.slice(0, 12)}…)`
              : "Your digital signature has been recorded"
          );
        }}
      />

      {/* Official Receipt Modal */}
      <ReceiptModal booking={receiptBooking} onClose={() => setReceiptBooking(null)} />

      {/* Workspace Role Activation Confirmation Modal */}
      <RoleActivationModal switcher={roleSwitcher} />
    </div>
  );
}

export default function RenterPortalPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-xs text-neutral-400">Loading Renter Portal…</div>}>
      <RenterPortalInner />
    </Suspense>
  );
}
