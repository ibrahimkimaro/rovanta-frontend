"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Crosshair,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Power,
  RefreshCw,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { apiFetch, ConversationSummary, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { unreadTotal, useInbox } from "@/lib/realtime";
import { RealtimeChatView } from "@/components/chat/RealtimeChatView";
import { DriverBookingDetail, DriverDashboardData } from "@/lib/driverApi";
import { DriverOnboardingWizard } from "@/components/drivers/DriverOnboardingWizard";
import { HireDriverWizard } from "@/components/drivers/HireDriverWizard";
import { SettingsView } from "@/components/settings/SettingsView";
import { ProviderBillingAndPlansView } from "@/components/monetization/ProviderBillingAndPlansView";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import {
  hasRoleEnabled,
  RoleActivationModal,
  RoleSwitchMenuItems,
  useRoleSwitcher,
} from "@/components/RoleSwitcher";
import { VerificationDeadlineBanner } from "@/components/VerificationDeadlineBanner";

type DriverTab =
  | "overview"
  | "requests"
  | "trips"
  | "messages"
  | "hire_driver"
  | "my_hires"
  | "verification"
  | "earnings"
  | "plans"
  | "settings";

function DriverPortalInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, token, loading: authLoading, logout, updateLocalUser } = useAuth();
  const { formatPrice } = useCurrency();
  const { lang, setLang } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const roleSwitcher = useRoleSwitcher("driver");

  const tokenRef = useRef(token);
  tokenRef.current = token;
  const loadedUserRef = useRef<string | null>(null);

  const [tab, setTab] = useState<DriverTab>((params.get("tab") as DriverTab) || "overview");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const [dash, setDash] = useState<DriverDashboardData | null>(null);
  const [myHires, setMyHires] = useState<DriverBookingDetail[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [hosts, setHosts] = useState<ConversationSummary[]>([]);
  const [chatTarget, setChatTarget] = useState<ConversationSummary | null>(null);
  const [initialTopic, setInitialTopic] = useState<string | undefined>(params.get("topic") || undefined);
  const inbox = useInbox();
  const unreadCount = unreadTotal(inbox);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Driver direct payment profile editor state
  const [payoutProvider, setPayoutProvider] = useState("M-Pesa");
  const [payoutNumber, setPayoutNumber] = useState("");
  const [payoutAccountName, setPayoutAccountName] = useState("");
  const [savingPayout, setSavingPayout] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    setError(null);
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/auth?next=/driver");
      return;
    }
    if (!hasRoleEnabled(user, "driver")) {
      router.replace(hasRoleEnabled(user, "business") ? "/owner" : "/renter");
    }
  }, [authLoading, user, router]);

  const loadDashboard = useCallback(async (silent = false) => {
    const activeToken = tokenRef.current;
    if (!activeToken) return;
    if (!silent) setLoading(true);
    try {
      const [res, allBookings, chatList] = await Promise.all([
        apiFetch<DriverDashboardData>("/api/drivers/me/dashboard", {}, activeToken),
        apiFetch<DriverBookingDetail[]>("/api/driver-bookings", {}, activeToken).catch(() => []),
        apiFetch<{ conversations: ConversationSummary[]; suggested_hosts: ConversationSummary[] }>(
          "/api/chat/conversations",
          {},
          activeToken
        ).catch(() => ({ conversations: [], suggested_hosts: [] })),
      ]);
      setDash(res);
      setMyHires(allBookings.filter((b) => b.role === "customer"));
      setConversations(chatList.conversations || []);
      setHosts(chatList.suggested_hosts || []);
      if (!silent) {
        setPayoutProvider(res.profile.payout_provider || "M-Pesa");
        setPayoutNumber(res.profile.payout_number || res.profile.phone || "");
        setPayoutAccountName(res.profile.payout_account_name || res.profile.display_name || "");
      }
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : "Could not load driver console");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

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

  useEffect(() => {
    const qTab = params.get("tab") as DriverTab | null;
    if (qTab) setTab(qTab);
    const qTopic = params.get("topic");
    if (qTopic) setInitialTopic(qTopic);
  }, [params]);

  useEffect(() => {
    if (!token || !user) return;
    if (loadedUserRef.current === user.id) return;
    loadedUserRef.current = user.id;
    loadDashboard(false);
  }, [token, user, loadDashboard]);

  const toggleAvailability = async () => {
    if (!tokenRef.current || !dash) return;
    setBusyId("avail");
    setError(null);
    try {
      const updated = await apiFetch<DriverDashboardData["profile"]>(
        "/api/drivers/me/availability",
        { method: "PATCH", body: JSON.stringify({ is_available: !dash.profile.is_available }) },
        tokenRef.current
      );
      setDash((prev) => (prev ? { ...prev, profile: updated } : prev));
      notify(updated.is_available ? "You are now ONLINE and visible for verified driver bookings." : "You are now OFFLINE.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update availability");
    } finally {
      setBusyId(null);
    }
  };

  const updateGpsNow = () => {
    if (!navigator.geolocation || !tokenRef.current) return;
    setBusyId("gps");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const updated = await apiFetch<DriverDashboardData["profile"]>(
            "/api/drivers/me/availability",
            {
              method: "PATCH",
              body: JSON.stringify({
                current_lat: Number(pos.coords.latitude.toFixed(6)),
                current_lng: Number(pos.coords.longitude.toFixed(6)),
                location_consent: true,
              }),
            },
            tokenRef.current!
          );
          setDash((prev) => (prev ? { ...prev, profile: updated } : prev));
          notify("Current service area GPS updated.");
        } catch (err) {
          setError(err instanceof Error ? err.message : "GPS update failed");
        } finally {
          setBusyId(null);
        }
      },
      () => setBusyId(null)
    );
  };

  const handleQuickAccept = async (bookingId: string) => {
    if (!tokenRef.current) return;
    setBusyId(bookingId);
    setError(null);
    try {
      await apiFetch(`/api/driver-bookings/${bookingId}/accept`, { method: "POST" }, tokenRef.current);
      router.push(`/driver/trips/${bookingId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept request");
      loadDashboard(true);
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickDecline = async (bookingId: string) => {
    if (!tokenRef.current) return;
    setBusyId(bookingId);
    try {
      await apiFetch(`/api/driver-bookings/${bookingId}/decline`, { method: "POST" }, tokenRef.current);
      notify("Request declined.");
      loadDashboard(true);
    } catch {
      // ignore
    } finally {
      setBusyId(null);
    }
  };

  const handleSavePayoutProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenRef.current) return;
    setSavingPayout(true);
    setError(null);
    try {
      const updated = await apiFetch<DriverDashboardData["profile"]>(
        "/api/drivers/me/profile",
        {
          method: "PUT",
          body: JSON.stringify({
            payout_provider: payoutProvider,
            payout_number: payoutNumber.trim(),
            payout_account_name: payoutAccountName.trim(),
          }),
        },
        tokenRef.current
      );
      setDash((prev) => (prev ? { ...prev, profile: updated } : prev));
      notify("Your direct Mobile Money payment number has been saved. Renters will see it on bookings.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save payment profile");
    } finally {
      setSavingPayout(false);
    }
  };

  const handleQuickConfirmPayment = async (bookingId: string) => {
    if (!tokenRef.current) return;
    if (!window.confirm("Confirm you have physically received this payment in your Mobile Money account or Cash?")) return;
    setBusyId(`pay-${bookingId}`);
    setError(null);
    try {
      await apiFetch(
        `/api/driver-bookings/${bookingId}/payment/confirm`,
        { method: "POST", body: JSON.stringify({ notes: "Confirmed from Driver Payments console" }) },
        tokenRef.current
      );
      notify("Payment confirmed and official QR receipt issued to the customer!");
      loadDashboard(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm payment");
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading || (loading && !dash)) {
    return (
      <div className="rv-page flex min-h-screen items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-neutral-400" />
      </div>
    );
  }

  if (!user || !dash) return null;

  const prof = dash.profile;
  const isHired = dash.hired_status === "HIRED";
  const avatarSrc = resolveMediaUrl(user.avatar_url || prof.profile_photo_url);
  const pendingPaymentsCount = dash.my_bookings.filter((b) => b.payment_status === "PENDING_CONFIRMATION").length;
  const navItems: Array<{ id: DriverTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: "overview", label: lang === "sw" ? "Muhtasari" : "Overview", icon: LayoutDashboard },
    { id: "requests", label: lang === "sw" ? "Maombi ya Safari" : "Booking Requests", icon: ClipboardList, badge: dash.kpis.pending_requests },
    { id: "trips", label: lang === "sw" ? "Kazi Zangu za Udereva" : "My Driving Jobs", icon: CalendarCheck, badge: dash.kpis.active_trips },
    { id: "messages", label: lang === "sw" ? "Ujumbe" : "Messages", icon: MessageSquare, badge: unreadCount || undefined },
    { id: "hire_driver", label: lang === "sw" ? "Ajiri Dereva" : "Hire a Driver", icon: UserCheck },
    { id: "my_hires", label: lang === "sw" ? "Madereva Niliowaajiri" : "My Driver Hires", icon: MapPin, badge: myHires.length || undefined },
    { id: "verification", label: lang === "sw" ? "Uthibitisho na KYC" : "Verification & KYC", icon: ShieldCheck },
    { id: "earnings", label: lang === "sw" ? "Malipo na Mapato" : "Payments & Earnings", icon: Wallet, badge: pendingPaymentsCount || undefined },
    { id: "plans", label: lang === "sw" ? "Vifurushi na Kamisheni" : "Plans & Commission Debt", icon: Sparkles },
    { id: "settings", label: lang === "sw" ? "Mipangilio" : "Settings", icon: Settings },
  ];

  const renderSidebar = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center gap-2.5 px-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0A0A0A] font-display text-sm font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
            R
          </span>
          <div className="leading-tight">
            <p className="font-display text-sm font-bold tracking-tight">MyRydeLink</p>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-400">Pro Driver</p>
          </div>
        </div>

        <nav className="space-y-1">
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setDrawerOpen(false);
                  if (id === "messages") loadDashboard(true);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "text-neutral-600 hover:bg-neutral-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </span>
                {badge && badge > 0 ? (
                  <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-[11px] dark:border-zinc-800 dark:bg-zinc-900 space-y-2">
        <div className="flex items-center gap-2.5">
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={prof.display_name}
              className="h-9 w-9 shrink-0 rounded-full object-cover border border-neutral-200 dark:border-zinc-700"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
              {(prof.display_name || "D").slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{prof.display_name}</p>
            <p className="truncate text-[10px] text-neutral-500">
              {prof.application_status.replace(/_/g, " ")} · ★ {prof.rating_avg.toFixed(1)}
            </p>
          </div>
        </div>
        {isHired ? (
          <Link
            href={dash.active_hired_booking_id ? `/driver/trips/${dash.active_hired_booking_id}` : "/driver?tab=trips"}
            className="flex items-center justify-between rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[10px] font-bold text-white"
          >
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
              HIRED · {dash.active_hired_booking_ref}
            </span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        ) : (
          <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
            Status: {(dash.hired_status || prof.application_status).replace(/_/g, " ")} · {prof.completed_bookings_count} trips
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div className="rv-page flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="rv-surface sticky top-0 hidden h-screen w-64 shrink-0 border-r lg:block">
        {renderSidebar()}
      </aside>

      {/* Mobile Drawer — Crisp Non-Bouncing Slide */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
              onClick={() => setDrawerOpen(false)}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.22, ease: "easeOut" }}
              className="relative z-10 h-full w-72 max-w-[82vw] overflow-y-auto border-r border-neutral-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#111113]"
            >
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              {renderSidebar()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimal Top Bar (No URL Breadcrumbs) */}
        <header className="rv-surface sticky top-0 z-30 flex h-14 items-center justify-between border-b px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 dark:border-zinc-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="font-display text-sm font-bold">
              {navItems.find((n) => n.id === tab)?.label || "Pro Driver"}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "sw" : "en")}
              title={lang === "en" ? "Badili kwenda Kiswahili" : "Switch to English"}
              className="inline-flex h-8 items-center rounded-full border border-neutral-200 px-2.5 text-[11px] font-bold uppercase tracking-wider hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
            >
              {lang === "en" ? "SW" : "EN"}
            </button>
            <NotificationBell
              portalRole="renter"
              onOpenBookings={() => setTab("requests")}
              onSyncNeeded={() => loadDashboard(true)}
            />
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#0A0A0A] text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                {avatarSrc ? (
                  <img src={avatarSrc} alt={user.full_name} className="h-full w-full object-cover" />
                ) : (
                  (user.full_name || "D").slice(0, 2).toUpperCase()
                )}
              </button>
              {profileMenuOpen && (
                <div className="rv-surface absolute right-0 mt-2 w-56 rounded-2xl border p-2 shadow-xl text-xs">
                  <div className="border-b border-neutral-200 px-3 py-2 dark:border-zinc-800">
                    <p className="font-bold truncate">{user.full_name}</p>
                    <p className="text-[11px] text-neutral-500 truncate">{user.email}</p>
                  </div>
                  <RoleSwitchMenuItems
                    switcher={roleSwitcher}
                    onAfterClick={() => setProfileMenuOpen(false)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      toggleTheme();
                      setProfileMenuOpen(false);
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
                  >
                    {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                    Switch Theme
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      router.replace("/auth");
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-full space-y-6 p-4 sm:p-8">
          {toast && <div className="rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-semibold text-white">{toast}</div>}
          {error && (
            <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}
          {dash.expiry_warning && (
            <div className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {dash.expiry_warning}
            </div>
          )}

          {/* Unapproved Driver Onboarding Prompt with 24-Hour Security Window */}
          {prof.application_status !== "APPROVED" && tab !== "verification" && (
            <VerificationDeadlineBanner
              role="driver"
              status={prof.application_status}
              deadlineIso={user.driver_onboarding_deadline}
              onAction={() => setTab("verification")}
              actionLabel="Complete Verification"
            />
          )}

          {/* OVERVIEW TAB */}
          {tab === "overview" && (
            <div className="space-y-6">
              {/* Availability & HIRED Control Strip */}
              <div className="rv-surface flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5 shadow-xs">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                      Dispatch Status · {prof.base_city}
                    </p>
                    {isHired && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                        HIRED · {dash.active_hired_booking_ref}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1 font-display text-xl font-bold">
                    {isHired
                      ? lang === "sw"
                        ? `Umeajiriwa — Safari ${dash.active_hired_booking_ref} Inaendelea`
                        : `Hired — Active Trip ${dash.active_hired_booking_ref} In Progress`
                      : prof.is_available
                      ? lang === "sw"
                        ? "Mtandaoni — Tayari Kupokea Maombi ya Udereva"
                        : "Online — Ready for Driver Requests"
                      : lang === "sw"
                      ? "Nje ya Mtandao — Hupokei Maombi"
                      : "Offline — Not Accepting Requests"}
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {isHired
                      ? lang === "sw"
                        ? "Hali yako inabaki UMEAJIRIWA hadi makabidhiano na ukamilishaji wa safari uthibitishwe."
                        : "Your driver status remains HIRED until trip handover and completion are confirmed."
                      : `${lang === "sw" ? "Maeneo ya Huduma" : "Service Areas"}: ${(prof.service_areas || []).join(", ") || prof.base_city}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isHired && dash.active_hired_booking_id && (
                    <Link
                      href={`/driver/trips/${dash.active_hired_booking_id}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      {lang === "sw" ? "Fungua Safari Inayoendelea" : "Open Active Trip"} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  <button
                    type="button"
                    disabled={busyId === "gps"}
                    onClick={updateGpsNow}
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
                  >
                    <Crosshair className="h-3.5 w-3.5 text-emerald-600" /> {lang === "sw" ? "Sasisha Eneo la GPS" : "Update GPS Area"}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === "avail" || !prof.eligible_for_bookings}
                    onClick={toggleAvailability}
                    className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer ${
                      prof.is_available ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {prof.is_available
                      ? lang === "sw"
                        ? "Nenda Nje ya Mtandao"
                        : "Go Offline"
                      : lang === "sw"
                      ? "Ingia Mtandaoni"
                      : "Go Online"}
                  </button>
                </div>
              </div>

              {/* KPIs */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: lang === "sw" ? "Maombi Yanayosubiri" : "Pending Requests", val: String(dash.kpis.pending_requests) },
                  { label: lang === "sw" ? "Safari Zinazoendelea" : "Active Trips", val: String(dash.kpis.active_trips) },
                  { label: lang === "sw" ? "Safari Zilizokamilika" : "Completed Trips", val: String(dash.kpis.completed_trips) },
                  { label: lang === "sw" ? "Jumla ya Mapato" : "Total Earnings", val: formatPrice(dash.kpis.total_earnings_tzs) },
                ].map((k) => (
                  <div key={k.label} className="rv-surface rounded-2xl border p-4 shadow-xs">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">{k.label}</p>
                    <p className="mt-1 font-display text-lg font-bold tabular-nums">{k.val}</p>
                  </div>
                ))}
              </div>

              {/* Pending Requests Preview */}
              {dash.pending_requests.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold">Incoming Booking Requests</h3>
                    <button type="button" onClick={() => loadDashboard(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-500 cursor-pointer">
                      <RefreshCw className="h-3.5 w-3.5" /> Refresh
                    </button>
                  </div>
                  {dash.pending_requests.map((r) => (
                    <div key={r.id} className="rv-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs">
                      <div className="space-y-1">
                        <p className="font-mono font-bold">{r.booking_ref} · {r.booking_type.replace(/_/g, " ")}</p>
                        <p className="font-semibold">{r.pickup_address} → {r.dest_address}</p>
                        <p className="text-neutral-500">
                          {r.booking_date} at {r.pickup_time} · Vehicle: {r.vehicle_summary} · Net Earnings:{" "}
                          <strong className="text-emerald-600">{formatPrice(r.driver_earnings_tzs)}</strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link href={`/driver/trips/${r.id}`} className="rounded-full border border-neutral-200 px-3.5 py-1.5 font-semibold dark:border-zinc-800">
                          View Map
                        </Link>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handleQuickDecline(r.id)}
                          className="rounded-full border border-red-300 px-3.5 py-1.5 font-semibold text-red-600 cursor-pointer"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handleQuickAccept(r.id)}
                          className="rounded-full bg-emerald-600 px-4 py-1.5 font-bold text-white cursor-pointer"
                        >
                          Accept
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* REQUESTS TAB */}
          {tab === "requests" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">Incoming Driver Requests ({dash.pending_requests.length})</h2>
                <button type="button" onClick={() => loadDashboard(true)} className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold dark:border-zinc-800 cursor-pointer">
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh
                </button>
              </div>
              {dash.pending_requests.length === 0 ? (
                <div className="rv-surface rounded-2xl border p-10 text-center text-xs text-neutral-500">
                  No open requests right now. Stay online to receive new customer bookings in your service area.
                </div>
              ) : (
                dash.pending_requests.map((r) => (
                  <div key={r.id} className="rv-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs">
                    <div className="space-y-1">
                      <p className="font-mono font-bold">{r.booking_ref} · {r.booking_type.replace(/_/g, " ")}</p>
                      <p className="font-semibold">{r.pickup_address} → {r.dest_address}</p>
                      <p className="text-neutral-500">
                        {r.booking_date} at {r.pickup_time} · {r.estimated_distance_km} km · {r.vehicle_summary}
                      </p>
                      <p className="font-bold text-emerald-700 dark:text-emerald-400">
                        Your Net Earnings: {formatPrice(r.driver_earnings_tzs)} (Customer Pays {formatPrice(r.total_amount_tzs)})
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link href={`/driver/trips/${r.id}`} className="rounded-full border border-neutral-200 px-3.5 py-2 font-semibold dark:border-zinc-800">
                        Route Details
                      </Link>
                      <button type="button" disabled={busyId === r.id} onClick={() => handleQuickDecline(r.id)} className="rounded-full border border-red-300 px-3.5 py-2 font-semibold text-red-600 cursor-pointer">
                        Decline
                      </button>
                      <button type="button" disabled={busyId === r.id} onClick={() => handleQuickAccept(r.id)} className="rounded-full bg-emerald-600 px-4 py-2 font-bold text-white cursor-pointer">
                        Accept Job
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TRIPS TAB */}
          {tab === "trips" && (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-bold">Assigned &amp; Past Trips ({dash.my_bookings.length})</h2>
              {dash.my_bookings.length === 0 ? (
                <div className="rv-surface rounded-2xl border p-10 text-center text-xs text-neutral-500">
                  No assigned trips yet. Accept a booking request to start driving.
                </div>
              ) : (
                dash.my_bookings.map((b) => (
                  <Link
                    key={b.id}
                    href={`/driver/trips/${b.id}`}
                    className="rv-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs hover:border-[#0A0A0A] dark:hover:border-white transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold">{b.booking_ref}</span>
                        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold dark:bg-zinc-900">
                          {b.status.replace(/_/g, " ")}
                        </span>
                        <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          Payment: {b.payment_status}
                        </span>
                      </div>
                      <p className="font-semibold">{b.pickup_address} → {b.dest_address}</p>
                      <p className="text-neutral-500">
                        {b.booking_date} · {b.customer_name} · {b.vehicle_summary}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-display text-sm font-bold text-emerald-600 tabular-nums">
                          {formatPrice(b.driver_earnings_tzs)}
                        </p>
                        <p className="text-[10px] text-neutral-400">Net earnings</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-neutral-400" />
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}

          {/* MESSAGES & CALLS TAB */}
          {tab === "messages" && (
            <RealtimeChatView
              conversations={conversations}
              suggestedPeers={hosts}
              initialTopic={initialTopic}
              initialPeer={chatTarget}
            />
          )}

          {/* HIRE A DRIVER TAB (EVEN A PRO DRIVER CAN HIRE ANOTHER DRIVER!) */}
          {tab === "hire_driver" && (
            <HireDriverWizard
              onBooked={(bid) => {
                loadDashboard(true);
                router.push(`/renter/driver-trips/${bid}`);
              }}
            />
          )}

          {/* MY DRIVER HIRES TAB */}
          {tab === "my_hires" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold">My Hired Drivers ({myHires.length})</h2>
                  <p className="text-xs text-neutral-500">
                    Track trips where you hired another MyRydeLink Professional Driver for your own vehicle.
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
              {myHires.length === 0 ? (
                <div className="rv-surface rounded-2xl border p-10 text-center space-y-3 text-xs text-neutral-500">
                  <UserCheck className="mx-auto h-8 w-8 text-neutral-300 dark:text-zinc-700" />
                  <p className="font-display text-base font-bold text-[#0A0A0A] dark:text-white">No driver hires yet</p>
                  <p>Need another verified driver to operate your vehicle? Book one anytime.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {myHires.map((dt) => (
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
                          {dt.assigned_driver
                            ? ` · Driver: ${dt.assigned_driver.full_name} (★ ${dt.assigned_driver.rating_avg.toFixed(1)})`
                            : " · Awaiting driver acceptance"}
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

          {/* VERIFICATION TAB */}
          {tab === "verification" && (
            <DriverOnboardingWizard
              profile={prof}
              onUpdated={(updated) => setDash((prev) => (prev ? { ...prev, profile: updated } : prev))}
            />
          )}

          {/* PAYMENTS, PAYOUT PROFILE & EARNINGS TAB */}
          {tab === "earnings" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rv-surface rounded-2xl border p-5">
                  <p className="text-[10px] font-bold uppercase text-neutral-400">Completed Trip Earnings</p>
                  <p className="mt-1 font-display text-xl font-bold tabular-nums">{formatPrice(dash.kpis.total_earnings_tzs)}</p>
                </div>
                <div className="rv-surface rounded-2xl border p-5">
                  <p className="text-[10px] font-bold uppercase text-neutral-400">Confirmed Payments</p>
                  <p className="mt-1 font-display text-xl font-bold text-emerald-600 tabular-nums">{formatPrice(dash.kpis.confirmed_payouts_tzs)}</p>
                </div>
                <div className="rv-surface rounded-2xl border p-5">
                  <p className="text-[10px] font-bold uppercase text-neutral-400">Driver Rating</p>
                  <p className="mt-1 flex items-center gap-1.5 font-display text-xl font-bold">
                    <Star className="h-5 w-5 fill-current text-amber-500" /> {dash.kpis.rating_avg.toFixed(2)} / 5.0
                  </p>
                </div>
              </div>

              {/* Driver Direct Mobile Money Payment Profile */}
              <form
                onSubmit={handleSavePayoutProfile}
                className="rv-surface rounded-2xl border p-5 space-y-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 font-display text-base font-bold">
                      <Smartphone className="h-4 w-4 text-emerald-600" /> Your Direct Payment Number (Shown to Customers)
                    </h3>
                    <p className="mt-0.5 text-[11px] text-neutral-500">
                      Renters pay you directly to this registered Mobile Money number or in Cash, then upload proof for your confirmation.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="font-semibold text-neutral-600 dark:text-zinc-300">
                    Mobile Money Provider
                    <select
                      value={payoutProvider}
                      onChange={(e) => setPayoutProvider(e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      {["M-Pesa", "Airtel Money", "Mixx by Yas", "HaloPesa"].map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                  <label className="font-semibold text-neutral-600 dark:text-zinc-300">
                    Registered Payment Number *
                    <input
                      required
                      value={payoutNumber}
                      onChange={(e) => setPayoutNumber(e.target.value)}
                      placeholder="+255 7XX XXX XXX"
                      className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </label>
                  <label className="font-semibold text-neutral-600 dark:text-zinc-300">
                    Account Holder Full Name *
                    <input
                      required
                      value={payoutAccountName}
                      onChange={(e) => setPayoutAccountName(e.target.value)}
                      placeholder="Full name on Mobile Money"
                      className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </label>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingPayout}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                  >
                    {savingPayout && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Save Payment Number
                  </button>
                </div>
              </form>

              {/* Pending & Unconfirmed Payments Queue */}
              <section className="rv-surface rounded-2xl border p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold">
                    Trip Payments &amp; Confirmations ({dash.my_bookings.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => loadDashboard(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 text-[11px] font-semibold dark:border-zinc-800 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" /> Refresh
                  </button>
                </div>
                {dash.my_bookings.length === 0 ? (
                  <p className="text-neutral-500">Assigned trips and customer payments will appear here.</p>
                ) : (
                  <div className="space-y-2.5">
                    {dash.my_bookings.map((b) => {
                      const isPending = b.payment_status === "PENDING_CONFIRMATION";
                      const isConfirmed = b.payment_status === "CONFIRMED";
                      return (
                        <div
                          key={b.id}
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                            isPending
                              ? "border-amber-300 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/25"
                              : "border-neutral-200 dark:border-zinc-800"
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold">{b.booking_ref}</span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  isConfirmed
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                    : isPending
                                    ? "bg-amber-600 text-white"
                                    : "bg-neutral-100 text-neutral-600 dark:bg-zinc-800 dark:text-zinc-300"
                                }`}
                              >
                                {b.payment_status.replace(/_/g, " ")}
                              </span>
                              {b.has_payment_evidence && (
                                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                  Proof Image Attached ✓
                                </span>
                              )}
                            </div>
                            <p className="font-semibold">
                              {b.customer_name} · {b.payment_method}
                              {b.payer_phone ? ` (${b.payer_phone})` : ""} ·{" "}
                              <strong>{formatPrice(b.total_amount_tzs)}</strong>
                            </p>
                            <p className="text-[11px] text-neutral-500">
                              {b.pickup_address} → {b.dest_address}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/driver/trips/${b.id}`}
                              className="rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[11px] font-semibold dark:border-zinc-700 dark:bg-zinc-900"
                            >
                              {b.has_payment_evidence ? "View Proof & Trip" : "Open Trip"}
                            </Link>
                            {!isConfirmed && (
                              <button
                                type="button"
                                disabled={busyId === `pay-${b.id}`}
                                onClick={() => handleQuickConfirmPayment(b.id)}
                                className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Received
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="rv-surface rounded-2xl border p-5 space-y-3">
                <h3 className="font-display text-base font-bold">Customer Reviews ({dash.reviews.length})</h3>
                {dash.reviews.length === 0 ? (
                  <p className="text-xs text-neutral-500">Completed trip reviews will appear here.</p>
                ) : (
                  dash.reviews.map((r, i) => (
                    <div key={i} className="rounded-xl border border-neutral-200 p-3.5 text-xs dark:border-zinc-800">
                      <p className="font-bold">
                        {r.customer_name} · ★ {r.rating}.0 <span className="font-mono text-[10px] text-neutral-400">({r.booking_ref})</span>
                      </p>
                      <p className="mt-1 text-neutral-600 dark:text-zinc-300">&ldquo;{r.review}&rdquo;</p>
                    </div>
                  ))
                )}
              </section>
            </div>
          )}

          {/* PLANS & COMMISSION DEBT TAB */}
          {tab === "plans" && (
            <ProviderBillingAndPlansView roleScope="driver" />
          )}

          {/* SETTINGS TAB */}
          {tab === "settings" && (
            <SettingsView portalRole="driver" onUserUpdated={(u) => updateLocalUser(u)} />
          )}
        </main>
      </div>

      {/* Workspace Role Activation Confirmation Modal */}
      <RoleActivationModal switcher={roleSwitcher} />
    </div>
  );
}

export default function DriverPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-neutral-400" />
        </div>
      }
    >
      <DriverPortalInner />
    </Suspense>
  );
}
