"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarCheck,
  Car,
  ChevronDown,
  Compass,
  LayoutGrid,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  Settings,
  Store,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { unreadTotal, useInbox } from "@/lib/realtime";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface NavCategory {
  id: string;
  label: string;
  items: NavItem[];
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const inbox = useInbox();
  const totalUnread = unreadTotal(inbox);

  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isOwner = user?.account_type === "business";
  const portalRoot = isOwner ? "/owner" : "/renter";

  const PLACES: NavItem[] = isOwner
    ? [
        { label: "Overview", href: "/owner", icon: LayoutGrid },
        { label: "Messages", href: "/owner?tab=messages", icon: MessageSquare, badge: totalUnread || undefined },
        { label: "Fleet & Vehicles", href: "/owner?tab=vehicles", icon: Car },
        { label: "Bookings", href: "/owner?tab=bookings", icon: CalendarCheck },
      ]
    : [
        { label: "Dashboard", href: "/renter", icon: LayoutGrid },
        { label: "Messages", href: "/renter?tab=messages", icon: MessageSquare, badge: totalUnread || undefined },
        { label: "Discover Fleet", href: "/renter?tab=discover", icon: Compass },
        { label: "My Trips", href: "/renter?tab=bookings", icon: CalendarCheck },
      ];

  const NAV_CATEGORIES: NavCategory[] = isOwner
    ? [
        {
          id: "finance",
          label: "Finance & Receipts",
          items: [
            { label: "Transactions & Receipts", href: "/owner?tab=receipts", icon: ReceiptText },
            { label: "Billing & LPO", href: "/owner?tab=billing", icon: Wallet },
          ],
        },
        {
          id: "workspace",
          label: "Storefront & Settings",
          items: [
            { label: "Storefront", href: "/owner?tab=storefront", icon: Store },
            { label: "Settings", href: "/owner?tab=settings", icon: Settings },
          ],
        },
      ]
    : [
        {
          id: "finance",
          label: "Payments & Receipts",
          items: [{ label: "Official Receipts", href: "/renter?tab=receipts", icon: ReceiptText }],
        },
        {
          id: "account",
          label: "Identity & Settings",
          items: [{ label: "Settings & ID Docs", href: "/renter?tab=settings", icon: Settings }],
        },
      ];

  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({
    finance: true,
    workspace: true,
    account: true,
  });

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const toggleCategory = (id: string) => {
    setExpandedCats((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderNavContent = () => (
    <div className="flex h-full flex-col justify-between overflow-y-auto px-3 py-4">
      <div className="space-y-6">
        <div className="space-y-1">
          {PLACES.map((item) => {
            const Icon = item.icon;
            const base = item.href.split("?")[0];
            const active = pathname === base && !item.href.includes("?");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge ? (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>

        <div className="space-y-4">
          {NAV_CATEGORIES.map((cat) => {
            const isOpen = !!expandedCats[cat.id];
            return (
              <div key={cat.id}>
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  className="flex w-full items-center justify-between px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
                >
                  <span>{cat.label}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? "rotate-0" : "-rotate-90"}`}
                  />
                </button>
                {isOpen && (
                  <div className="mt-1.5 space-y-1">
                    {cat.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <Link
        href={`${portalRoot}?tab=settings`}
        className="mt-6 flex items-center gap-2.5 rounded-xl border border-neutral-200 p-2.5 text-xs hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-[11px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
          {(user?.business_name || user?.full_name || "R").charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{user ? user.business_name || user.full_name : "Account"}</p>
          <p className="truncate text-[10px] text-neutral-500">{isOwner ? "Fleet Owner" : "Verified Renter"}</p>
        </div>
      </Link>
    </div>
  );

  return (
    <div className="rv-page flex min-h-screen">
      <aside
        className={`rv-surface sticky top-0 hidden h-screen shrink-0 flex-col overflow-hidden border-r transition-all duration-300 ease-in-out lg:flex ${
          collapsed ? "w-0 border-r-0 opacity-0 pointer-events-none" : "w-64 opacity-100"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-neutral-200 px-4 dark:border-zinc-800">
          <Link href={portalRoot} className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0A0A0A] font-display text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
              R
            </span>
            <span className="font-display text-sm font-bold tracking-tight">ROVANTA</span>
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>
        {renderNavContent()}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-4 lg:pb-0">
        <header className="rv-surface sticky top-0 z-30 flex h-14 items-center justify-between border-b px-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 dark:text-zinc-300 dark:hover:bg-zinc-900 lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            {collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="hidden rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 dark:text-zinc-300 dark:hover:bg-zinc-900 lg:flex cursor-pointer"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}
            <span className="font-display text-sm font-semibold">
              {isOwner ? "Owner Studio" : "Renter Portal"}
            </span>
          </div>

          <Link
            href={`${portalRoot}?tab=settings`}
            className="flex items-center gap-2 rounded-full border border-neutral-200 px-2.5 py-1 text-xs font-semibold dark:border-zinc-800"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0A0A0A] text-[10px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
              {(user?.business_name || user?.full_name || "R").charAt(0).toUpperCase()}
            </span>
            <span className="hidden sm:inline">{user ? user.business_name || user.full_name : "Account"}</span>
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>

      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
              className="rv-surface relative flex h-full w-80 max-w-[85vw] flex-col border-r"
            >
              <div className="flex h-14 items-center justify-between border-b border-neutral-200 px-4 dark:border-zinc-800">
                <span className="font-display text-sm font-bold">ROVANTA</span>
                <button type="button" onClick={() => setDrawerOpen(false)} className="rounded-lg p-1.5 cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderNavContent()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
