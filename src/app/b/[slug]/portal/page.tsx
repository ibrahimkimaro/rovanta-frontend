"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  CalendarCheck,
  Car,
  Home,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  ReceiptText,
  Smartphone,
  UserCheck,
  X,
} from "lucide-react";
import {
  apiFetch,
  Booking,
  BusinessProfile,
  ConversationSummary,
  resolveMediaUrl,
  Vehicle,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { unreadTotal, useInbox } from "@/lib/realtime";
import { BookingsDirectory } from "@/components/bookings/BookingsDirectory";
import { RealtimeChatView } from "@/components/chat/RealtimeChatView";
import { TransactionsReceiptList } from "@/components/receipts/TransactionsReceiptList";
import { ReceiptModal } from "@/components/receipts/ReceiptModal";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import type { WebsiteConfig } from "@/components/owner/WebsiteBuilderTab";

type PortalTab = "dashboard" | "fleet" | "bookings" | "messages" | "receipts";

function LiveReturnCountdown({ targetDate }: { targetDate: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const target = new Date(`${targetDate}T18:00:00`).getTime();
  const diff = Math.max(0, target - now);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff / 3600000) % 24);
  const mins = Math.floor((diff / 60000) % 60);
  const secs = Math.floor((diff / 1000) % 60);

  return (
    <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
      {[
        { v: days, l: "Days" },
        { v: hours, l: "Hrs" },
        { v: mins, l: "Min" },
        { v: secs, l: "Sec" },
      ].map((u) => (
        <div key={u.l} className="rounded-xl bg-white/15 px-2 py-2.5 backdrop-blur-sm">
          <p className="font-display text-lg font-bold text-white">{String(u.v).padStart(2, "0")}</p>
          <p className="text-[9px] uppercase tracking-wider text-white/75">{u.l}</p>
        </div>
      ))}
    </div>
  );
}

export default function WhiteLabelCustomerPortalPage() {
  const params = useParams();
  const router = useRouter();
  const slug = String(params?.slug || "");
  const { user, token, loading: authLoading, logout } = useAuth();
  const { formatPrice } = useCurrency();
  const inbox = useInbox();
  const chatUnread = unreadTotal(inbox);

  const [tab, setTab] = useState<PortalTab>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false); // Closed by default until user opens it
  const [loading, setLoading] = useState(true);
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [hosts, setHosts] = useState<ConversationSummary[]>([]);
  const [chatTarget, setChatTarget] = useState<ConversationSummary | null>(null);
  const [receiptBooking, setReceiptBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace(`/b/${slug}/auth`);
    }
  }, [authLoading, user, router, slug]);

  const loadPortalData = useCallback(async () => {
    if (!slug || !token) return;
    try {
      const [sf, myBookings, chatRes] = await Promise.all([
        apiFetch<{ business: BusinessProfile; vehicles: Vehicle[] }>(
          `/api/businesses/public/${encodeURIComponent(slug)}/storefront`
        ),
        apiFetch<Booking[]>("/api/bookings", {}, token).catch(() => []),
        apiFetch<{ conversations: ConversationSummary[]; suggested_hosts: ConversationSummary[] }>(
          "/api/chat/conversations",
          {},
          token
        ).catch(() => ({ conversations: [], suggested_hosts: [] })),
      ]);
      setBusiness(sf.business);
      setVehicles(sf.vehicles || []);
      // Show bookings belonging to this customer (prioritizing this business)
      const renterBookings = myBookings.filter((b) => b.role === "renter" || b.renter_id === user?.id);
      setBookings(renterBookings);
      setConversations(chatRes.conversations || []);
      setHosts(chatRes.suggested_hosts || []);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [slug, token, user?.id]);

  useEffect(() => {
    if (token && user) {
      loadPortalData();
    }
  }, [token, user, loadPortalData]);

  const activeTrip = useMemo(
    () => bookings.find((b) => ["ACTIVE", "READY_FOR_HANDOVER", "OWNER_APPROVED"].includes(b.status)) || null,
    [bookings]
  );

  if (authLoading || loading || !user || !business) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] text-xs text-neutral-500 dark:bg-[#09090B]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading Customer Portal…
      </div>
    );
  }

  const cfg = (business.website_config || {}) as Partial<WebsiteConfig>;
  const primary = cfg.primaryColor || "#001B44";
  const accent = cfg.accentColor || "#007BFF";
  const logoSrc = resolveMediaUrl(cfg.logoUrl || business.logo_url);

  const navItems: Array<{ id: PortalTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: "dashboard", label: "Dashboard", icon: Home },
    { id: "fleet", label: `${business.name} Fleet`, icon: Car, badge: vehicles.length || undefined },
    { id: "bookings", label: "My Trips & Agreements", icon: CalendarCheck, badge: bookings.length || undefined },
    { id: "messages", label: "Live Chat & Calls", icon: MessageSquare, badge: chatUnread || undefined },
    { id: "receipts", label: "Receipts & Payments", icon: ReceiptText },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* Branded Business Portal Top Bar (Side Menu closed by default) */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/95 backdrop-blur-md dark:border-zinc-800 dark:bg-[#0B0B0E]/95">
        <div className="mx-auto flex h-16 max-w-full items-center justify-between gap-4 px-4 sm:px-8 lg:px-12">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open side menu"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:border-white cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href={`/b/${slug}`} className="flex items-center gap-2.5">
              {logoSrc ? (
                <img src={logoSrc} alt={business.name} className="h-9 w-9 rounded-xl bg-white object-contain p-1 ring-1 ring-neutral-200" />
              ) : (
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-xl font-display text-sm font-bold text-white"
                  style={{ backgroundColor: primary }}
                >
                  {business.name.charAt(0).toUpperCase()}
                </span>
              )}
              <div>
                <p className="font-display text-sm font-bold leading-none">{business.name}</p>
                <p className="mt-0.5 text-[10px] text-neutral-500">
                  {navItems.find((n) => n.id === tab)?.label} · {user.full_name}
                </p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={`/b/${slug}`}
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Storefront
            </Link>
            <NotificationBell
              portalRole="renter"
              onOpenBookings={() => setTab("bookings")}
              onSyncNeeded={loadPortalData}
            />
            <button
              type="button"
              onClick={() => {
                logout();
                router.replace(`/b/${slug}`);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-600 hover:border-red-400 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-300 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Animated Slide-Out Side Menu (Closed by Default, Active Indicator Bar) */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -300, opacity: 0.8 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -300, opacity: 0.8 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-neutral-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#0B0B0E]"
            >
              <div
                className="flex items-center justify-between px-5 py-4 text-white"
                style={{ backgroundColor: primary }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {logoSrc ? (
                    <img src={logoSrc} alt={business.name} className="h-8 w-8 rounded-lg bg-white object-contain p-1" />
                  ) : (
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-display text-xs font-bold text-white"
                      style={{ backgroundColor: accent }}
                    >
                      {business.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-bold">{business.name}</p>
                    <p className="truncate text-[10px] text-white/75">{user.full_name}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close side menu"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="flex-1 space-y-1 overflow-y-auto p-3">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`relative flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? "text-white shadow-sm"
                          : "text-neutral-600 hover:bg-neutral-50 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900/60 dark:hover:text-white"
                      }`}
                      style={
                        active
                          ? { background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }
                          : undefined
                      }
                    >
                      {active && (
                        <motion.span
                          layoutId="b2b-portal-active-bar"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-white/90"
                        />
                      )}
                      <span className="flex items-center gap-2.5 pl-1">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            active ? "bg-white/25 text-white" : "text-white"
                          }`}
                          style={active ? undefined : { backgroundColor: accent }}
                        >
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>

              <div className="border-t border-neutral-200 p-3 dark:border-zinc-800 space-y-1.5">
                <Link
                  href={`/b/${slug}`}
                  onClick={() => setSidebarOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                >
                  <ArrowLeft className="h-4 w-4" /> Back to Storefront
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    logout();
                    router.replace(`/b/${slug}`);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <main className="mx-auto max-w-full space-y-6 px-4 py-8 sm:px-8 lg:px-12">
        {/* TAB 1: DASHBOARD WITH LIVE RETURN COUNTDOWN & APP PROMO */}
        {tab === "dashboard" && (
          <div className="space-y-6">
            {activeTrip ? (
              <div
                className="grid grid-cols-1 gap-6 rounded-3xl p-6 text-white shadow-md lg:grid-cols-12"
                style={{ backgroundColor: primary }}
              >
                <div className="space-y-3 lg:col-span-7">
                  <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider">
                    Live Active Rental · {activeTrip.booking_ref}
                  </span>
                  <h2 className="font-display text-2xl font-bold">{activeTrip.vehicle_title}</h2>
                  <p className="text-xs text-white/80">
                    {activeTrip.start_date} → {activeTrip.end_date} · {activeTrip.pickup_city} → {activeTrip.dropoff_city}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Link
                      href={`/renter/trips/${activeTrip.id}`}
                      className="rounded-full px-4 py-2 text-xs font-bold text-white"
                      style={{ backgroundColor: accent }}
                    >
                      Open Agreement, Pay &amp; PIN →
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setChatTarget({
                          topic: "",
                          peer_id: activeTrip.owner_id,
                          peer_name: activeTrip.owner_name || business.name,
                          peer_username: "owner",
                        });
                        setTab("messages");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Live Chat &amp; Call
                    </button>
                  </div>
                </div>
                <div className="flex flex-col justify-center lg:col-span-5">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/75">
                    Server-Controlled Return Countdown
                  </p>
                  <LiveReturnCountdown targetDate={activeTrip.end_date} />
                </div>
              </div>
            ) : (
              <div className="rv-surface rounded-3xl border p-6 shadow-xs">
                <h2 className="font-display text-xl font-bold">Welcome back, {user.full_name}</h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Manage your {business.name} bookings, sign digital OTP agreements, chat live with your host, and download official QR receipts.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setTab("fleet")}
                    className="rounded-full px-5 py-2 text-xs font-bold text-white cursor-pointer"
                    style={{ backgroundColor: accent }}
                  >
                    Browse {business.name} Fleet →
                  </button>
                  <Link
                    href="/renter?tab=hire_driver"
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-4 py-2 text-xs font-semibold dark:border-zinc-700"
                  >
                    <UserCheck className="h-3.5 w-3.5" /> Hire a Pro Driver
                  </Link>
                </div>
              </div>
            )}

            {/* MyRydeLink Mobile App Promotion Banner */}
            <div className="rv-surface flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5 shadow-xs">
              <div className="flex items-center gap-3.5">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
                  style={{ backgroundColor: primary }}
                >
                  <Smartphone className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-sm font-bold">
                    Manage Your {business.name} Trips on the MyRydeLink Mobile App
                  </p>
                  <p className="text-xs text-neutral-500">
                    Sign in with the exact same account on iOS &amp; Android for live route maps, instant push alerts, audio/video calls, and offline QR receipts.
                  </p>
                </div>
              </div>
              <Link
                href="/#mobile-app"
                className="rounded-full px-4 py-2 text-xs font-bold text-white"
                style={{ backgroundColor: accent }}
              >
                Get MyRydeLink App →
              </Link>
            </div>
          </div>
        )}

        {/* TAB 2: BUSINESS FLEET */}
        {tab === "fleet" && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {vehicles.map((v) => (
              <div
                key={v.id}
                className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-[#111113]"
              >
                <img
                  src={resolveMediaUrl(v.image_url) || v.image_url}
                  alt={v.title}
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="p-4 space-y-2">
                  <p className="text-[11px] font-semibold text-neutral-500">{v.category} · {v.city}</p>
                  <h3 className="truncate font-display text-base font-bold">{v.title}</h3>
                  <div className="flex items-center justify-between pt-2">
                    <span className="font-display text-sm font-bold tabular-nums">
                      {formatPrice(v.daily_rate_tzs)}/day
                    </span>
                    <Link
                      href={`/renter/vehicles/${v.slug}`}
                      className="rounded-full px-4 py-1.5 text-xs font-bold text-white"
                      style={{ backgroundColor: accent }}
                    >
                      Book Now
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: TRIPS, REAL-TIME AGREEMENTS & PAYMENTS */}
        {tab === "bookings" && (
          <BookingsDirectory
            bookings={bookings}
            portalRole="renter"
            onOpenReceipt={(b) => setReceiptBooking(b)}
            onDiscoverClick={() => setTab("fleet")}
          />
        )}

        {/* TAB 4: REAL-TIME ELIXIR PHOENIX CHAT & CALLS */}
        {tab === "messages" && (
          <RealtimeChatView
            conversations={conversations}
            suggestedPeers={hosts}
            initialPeer={chatTarget}
          />
        )}

        {/* TAB 5: OFFICIAL RECEIPTS */}
        {tab === "receipts" && (
          <TransactionsReceiptList
            bookings={bookings}
            title={`${business.name} Receipts & Payments`}
            subtitle="Official QR receipts synced with your MyRydeLink account."
          />
        )}
      </main>

      <ReceiptModal booking={receiptBooking} onClose={() => setReceiptBooking(null)} />
    </div>
  );
}
