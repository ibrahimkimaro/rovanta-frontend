"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Building2,
  Car,
  ChevronDown,
  Code2,
  FileSignature,
  Globe,
  Headphones,
  LayoutDashboard,
  Menu,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  Truck,
  UserCheck,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";

type MegaMenuKey = "products" | "services" | null;

interface MegaItem {
  href: string;
  title: string;
  desc: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  hoverBorder: string;
  hoverTitle: string;
  badgeCls: string;
  mobileIconCls: string;
}

export function Navbar() {
  const { lang, setLang, t } = useI18n();
  const { currency, setCurrency } = useCurrency();
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState<MegaMenuKey>("products");
  const [openMenu, setOpenMenu] = useState<MegaMenuKey>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isSw = lang === "sw";

  const flareGoldStyle = {
    iconBg: "bg-gradient-to-br from-[#E84D25] via-[#F26419] to-[#F59E0B] text-white shadow-xs shadow-[#E84D25]/20",
    hoverBorder: "hover:border-neutral-300 dark:hover:border-zinc-700",
    hoverTitle: "group-hover:text-[#C83D19] dark:group-hover:text-[#F59E0B]",
    badgeCls: "bg-[#E84D25]/10 text-[#C83D19] dark:bg-[#F59E0B]/15 dark:text-[#FCD34D]",
    mobileIconCls: "text-[#E84D25] dark:text-[#F59E0B]",
  };

  const metallicGoldStyle = {
    iconBg: "bg-gradient-to-br from-[#92400E] via-[#D97706] to-[#F59E0B] text-white shadow-xs shadow-amber-700/20",
    hoverBorder: "hover:border-neutral-300 dark:hover:border-zinc-700",
    hoverTitle: "group-hover:text-amber-800 dark:group-hover:text-amber-400",
    badgeCls: "bg-amber-600/10 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    mobileIconCls: "text-amber-700 dark:text-amber-400",
  };

  const productItems: MegaItem[] = [
    {
      href: "/explore",
      title: isSw ? "Kukodisha Magari" : "Vehicle Rentals",
      desc: isSw
        ? "Magari, SUV, 4x4 na mabasi yaliyothibitishwa mikoa yote 27 ya Tanzania."
        : "Verified cars, SUVs, vans & 4x4s across all 27 regions of Tanzania.",
      badge: isSw ? "Maarufu" : "Popular",
      icon: Car,
      ...flareGoldStyle,
    },
    {
      href: "/hire-driver",
      title: isSw ? "Kodi Dereva Mtaalamu" : "Hire a Pro Driver",
      desc: isSw
        ? "Madereva waliokaguliwa kuendesha gari lako kwa saa, siku au safari za mikoani."
        : "Background-checked drivers for your own car — hourly, daily, or upcountry.",
      icon: UserCheck,
      ...flareGoldStyle,
    },
    {
      href: "/explore?category=Pickup",
      title: isSw ? "Kuhama & Usafiri wa Mizigo" : "Moving, Cargo & Trucks",
      desc: isSw
        ? "Pickups na malori kwa bei ya saa au kilomita kwa kuhamisha samani na mizigo."
        : "Book pickups & cargo trucks by hour or per-km for moving & deliveries.",
      badge: isSw ? "Mpya" : "New",
      icon: Truck,
      ...flareGoldStyle,
    },
    {
      href: "/#mobile-app",
      title: isSw ? "App ya Simu (iOS & Android)" : "RideFlare Mobile App",
      desc: isSw
        ? "Ramani ya moja kwa moja, simu za ndani, mikataba ya OTP na risiti za QR."
        : "Live route maps, in-app calls, OTP agreements & instant QR receipts.",
      icon: Smartphone,
      ...flareGoldStyle,
    },
  ];

  const serviceItems: MegaItem[] = [
    {
      href: "/b2b",
      title: isSw ? "Huduma za B2B & Washirika" : "B2B & Fleet Partners",
      desc: isSw
        ? "Kwa makampuni ya kukodisha magari, hoteli, safari operators na mashirika — tovuti binafsi & RBAC."
        : "For rental companies, hotels, tour operators & corporates — white-label storefronts & staff RBAC.",
      badge: "B2B",
      icon: Building2,
      ...metallicGoldStyle,
    },
    {
      href: "/developers",
      title: isSw ? "RideFlare API & Integration" : "RideFlare API & Webhooks",
      desc: isSw
        ? "Unganisha upatikanaji wa magari, bei za moja kwa moja, booking na widget kwenye mfumo wako."
        : "REST API for live availability, pricing quotes, atomic bookings, HMAC webhooks & embed widget.",
      badge: "API",
      icon: Code2,
      ...metallicGoldStyle,
    },
    {
      href: "/#how-it-works",
      title: isSw ? "Mikataba ya Kidijitali & Risiti QR" : "Digital Agreements & QR Receipts",
      desc: isSw
        ? "Mikataba iliyosainiwa kwa OTP (SHA-256) na malipo salama ya M-Pesa, Airtel, Yas & HaloPesa."
        : "SHA-256 OTP-signed contracts with direct M-Pesa, Airtel, Yas & HaloPesa receipts.",
      icon: FileSignature,
      ...metallicGoldStyle,
    },
    {
      href: "/contact",
      title: isSw ? "Msaada wa B2B & Corporate LPO" : "Dedicated Support & Corporate LPO",
      desc: isSw
        ? "Ankara za LPO kwa mashirika, NGO na msaada wa haraka kupitia WhatsApp na simu."
        : "Corporate & NGO LPO billing plus dedicated WhatsApp and phone support.",
      icon: Headphones,
      ...metallicGoldStyle,
    },
  ];

  const handleOpenMenu = (key: MegaMenuKey) => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpenMenu(key);
  };

  const handleDelayedClose = () => {
    closeTimerRef.current = setTimeout(() => {
      setOpenMenu(null);
    }, 140);
  };

  const dashboardHref = user
    ? user.account_type === "admin"
      ? "/admin"
      : user.account_type === "driver"
        ? "/driver"
        : user.account_type === "business"
          ? "/owner"
          : "/renter"
    : "/auth";

  const activeItems = openMenu === "products" ? productItems : openMenu === "services" ? serviceItems : [];

  return (
    <header
      className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white/90 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090B]/90"
      onMouseLeave={handleDelayedClose}
    >
      <div className="mx-auto flex h-16 max-w-full items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Crisp RideFlare Brand Logo */}
        <Link href="/" className="flex items-center group transition-transform duration-300 hover:scale-[1.01]">
          <BrandLogo size="md" subtitle="Tanzania" />
        </Link>

        {/* Public Navigation with Otapp-style Products & Services Hover Mega-Menus */}
        <nav className="hidden lg:flex items-center gap-1">
          <Link
            href="/"
            onMouseEnter={() => setOpenMenu(null)}
            className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 transition-colors hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
          >
            {isSw ? "Nyumbani" : "Home"}
          </Link>

          {/* Products Hover Trigger */}
          <button
            type="button"
            onMouseEnter={() => handleOpenMenu("products")}
            onClick={() => setOpenMenu((prev) => (prev === "products" ? null : "products"))}
            aria-expanded={openMenu === "products"}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${openMenu === "products"
              ? "bg-neutral-100 text-[#0A0A0A] dark:bg-zinc-900 dark:text-white"
              : "text-neutral-600 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
              }`}
          >
            <span>{isSw ? "Bidhaa Zetu" : "Products"}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${openMenu === "products" ? "rotate-180" : ""
                }`}
            />
          </button>

          {/* Services Hover Trigger */}
          <button
            type="button"
            onMouseEnter={() => handleOpenMenu("services")}
            onClick={() => setOpenMenu((prev) => (prev === "services" ? null : "services"))}
            aria-expanded={openMenu === "services"}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${openMenu === "services"
              ? "bg-neutral-100 text-[#0A0A0A] dark:bg-zinc-900 dark:text-white"
              : "text-neutral-600 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
              }`}
          >
            <span>{isSw ? "Huduma" : "Services"}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${openMenu === "services" ? "rotate-180" : ""
                }`}
            />
          </button>

          <Link
            href="/#how-it-works"
            onMouseEnter={() => setOpenMenu(null)}
            className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 transition-colors hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
          >
            {t.nav.howItWorks}
          </Link>
          <Link
            href="/#pricing"
            onMouseEnter={() => setOpenMenu(null)}
            className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 transition-colors hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
          >
            {t.nav.pricing}
          </Link>
          <Link
            href="/contact"
            onMouseEnter={() => setOpenMenu(null)}
            className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 transition-colors hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
          >
            {t.nav.contact}
          </Link>
        </nav>

        {/* Right Controls */}
        <div className="hidden md:flex items-center gap-2">
          {/* Language Switcher EN / SW */}
          <div
            className="flex items-center rounded-full border border-neutral-200 bg-neutral-50 p-0.5 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-900"
            role="group"
            aria-label="Language"
          >
            {(["en", "sw"] as const).map((code) => (
              <button
                key={code}
                onClick={() => setLang(code)}
                className={`relative rounded-full px-2.5 py-1 uppercase transition-colors cursor-pointer ${lang === code
                  ? "text-white dark:text-[#0A0A0A]"
                  : "text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
                  }`}
              >
                {lang === code && (
                  <motion.span
                    layoutId="lang-pill"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#0A0A0A] dark:bg-white"
                  />
                )}
                <span className="relative z-10">{code}</span>
              </button>
            ))}
          </div>

          {/* Currency Switcher */}
          <button
            onClick={() => setCurrency(currency === "TZS" ? "USD" : "TZS")}
            className="rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0A0A0A] transition-colors hover:bg-neutral-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800 cursor-pointer tabular-nums"
            title="Switch currency"
          >
            {currency}
          </button>

          {/* Light/Dark Toggle */}
          <button
            onClick={toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white text-[#0A0A0A] transition-colors hover:bg-neutral-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800 cursor-pointer"
            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label="Toggle Light/Dark Theme"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {/* Auth / Dashboard Entry (Metallic Gold Gradient CTA) */}
          {user ? (
            <Link
              href={dashboardHref}
              className="ml-1 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-2 text-xs font-bold text-white shadow-sm shadow-amber-600/25 transition-all hover:brightness-110"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              {t.nav.dashboard}
            </Link>
          ) : (
            <div className="ml-1 flex items-center gap-2">
              <Link
                href="/auth"
                className="rounded-full px-3.5 py-2 text-xs font-medium text-neutral-600 transition-colors hover:text-[#0A0A0A] dark:text-zinc-300 dark:hover:text-white"
              >
                {t.nav.signIn}
              </Link>
              <Link
                href="/auth?mode=register"
                className="rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-2 text-xs font-bold text-white shadow-sm shadow-amber-600/25 transition-all hover:brightness-110"
              >
                {t.nav.getStarted}
              </Link>
            </div>
          )}
        </div>

        {/* Mobile triggers */}
        <div className="flex md:hidden items-center gap-2">
          <button
            onClick={toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            aria-label="Toggle Theme"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={() => setLang(lang === "en" ? "sw" : "en")}
            className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-xs font-semibold uppercase text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
          >
            {lang === "en" ? "SW" : "EN"}
          </button>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Desktop Hover Mega-Menu Panel (Otapp-inspired) */}
      <AnimatePresence>
        {openMenu && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            onMouseEnter={() => handleOpenMenu(openMenu)}
            onMouseLeave={handleDelayedClose}
            className="hidden lg:block absolute inset-x-0 top-full border-b border-neutral-200/90 bg-white/98 shadow-xl backdrop-blur-xl dark:border-zinc-800 dark:bg-[#0B0B0E]/98"
          >
            <div className="mx-auto max-w-6xl px-6 py-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p
                    className={`text-[10px] font-bold uppercase tracking-[0.18em] ${
                      openMenu === "products"
                        ? "text-[#E84D25] dark:text-[#F59E0B]"
                        : "text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    {openMenu === "products"
                      ? isSw
                        ? "Bidhaa za RideFlare"
                        : "RideFlare Products"
                      : isSw
                        ? "Huduma za Biashara & Uaminifu"
                        : "RideFlare Services & B2B"}
                  </p>
                  <p className="mt-0.5 text-xs text-neutral-500 dark:text-zinc-400">
                    {openMenu === "products"
                      ? isSw
                        ? "Kila safari, chombo na dereva katika muunganiko mmoja."
                        : "Every ride, vehicle, and professional driver in one connection."
                      : isSw
                        ? "Zana za kidijitali kwa wamiliki wa magari, makampuni na wasafiri."
                        : "Digital mobility infrastructure for fleet owners, businesses & travelers."}
                  </p>
                </div>
                <Link
                  href={openMenu === "products" ? "/explore" : "/auth?mode=register"}
                  onClick={() => setOpenMenu(null)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-1.5 text-xs font-semibold text-[#0A0A0A] hover:border-[#0A0A0A] dark:border-zinc-700 dark:text-white dark:hover:border-white"
                >
                  {openMenu === "products"
                    ? isSw
                      ? "Tazama Magari Yote"
                      : "Explore All Vehicles"
                    : isSw
                      ? "Anza Biashara Yako"
                      : "Launch Your Fleet"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {activeItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.title}
                      href={item.href}
                      onClick={() => setOpenMenu(null)}
                      className={`group flex items-start gap-3.5 rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-4 transition-all hover:bg-white hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:bg-zinc-900 ${item.hoverBorder}`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${item.iconBg}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p
                            className={`font-display text-sm font-bold text-[#0A0A0A] dark:text-white ${item.hoverTitle}`}
                          >
                            {item.title}
                          </p>
                          {item.badge ? (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${item.badgeCls}`}
                            >
                              {item.badge}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-zinc-400">
                          {item.desc}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-neutral-200/70 pt-3 text-[11px] text-neutral-500 dark:border-zinc-800 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  {isSw
                    ? "NIDA, Leseni & Bima Zilizothibitishwa · PDPA 2022 Tanzania"
                    : "Verified NIDA, Licences & Commercial Insurance · PDPA 2022 Compliant"}
                </span>
                <div className="flex items-center gap-4">
                  <Link href="/#faq" onClick={() => setOpenMenu(null)} className="hover:text-[#0A0A0A] dark:hover:text-white">
                    FAQ
                  </Link>
                  <Link href="/legal" onClick={() => setOpenMenu(null)} className="hover:text-[#0A0A0A] dark:hover:text-white">
                    {isSw ? "Sheria & Faragha" : "Trust & Legal"}
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Drawer with Products & Services Sections */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#09090B] md:hidden"
          >
            <div className="space-y-2 px-4 py-4">
              {/* Mobile Products Accordion */}
              <div className="rounded-xl border border-neutral-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setMobileSection(mobileSection === "products" ? null : "products")}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-sm font-semibold"
                >
                  <span>{isSw ? "Bidhaa Zetu" : "Products"}</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${mobileSection === "products" ? "rotate-180" : ""
                      }`}
                  />
                </button>
                {mobileSection === "products" && (
                  <div className="space-y-1 border-t border-neutral-100 p-2 dark:border-zinc-800">
                    {productItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.title}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-zinc-900"
                        >
                          <Icon className={`h-4 w-4 ${item.mobileIconCls}`} />
                          <span>{item.title}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Mobile Services Accordion */}
              <div className="rounded-xl border border-neutral-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setMobileSection(mobileSection === "services" ? null : "services")}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-sm font-semibold"
                >
                  <span>{isSw ? "Huduma" : "Services"}</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${mobileSection === "services" ? "rotate-180" : ""
                      }`}
                  />
                </button>
                {mobileSection === "services" && (
                  <div className="space-y-1 border-t border-neutral-100 p-2 dark:border-zinc-800">
                    {serviceItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.title}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-zinc-900"
                        >
                          <Icon className={`h-4 w-4 ${item.mobileIconCls}`} />
                          <span>{item.title}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-1 text-center text-xs font-medium">
                <Link
                  href="/#how-it-works"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-neutral-50 py-2 dark:bg-zinc-900"
                >
                  {t.nav.howItWorks}
                </Link>
                <Link
                  href="/#pricing"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-neutral-50 py-2 dark:bg-zinc-900"
                >
                  {t.nav.pricing}
                </Link>
                <Link
                  href="/contact"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-neutral-50 py-2 dark:bg-zinc-900"
                >
                  {t.nav.contact}
                </Link>
              </div>

              <div className="flex items-center justify-between border-t border-neutral-200 pt-3 dark:border-zinc-800">
                <button
                  onClick={() => setCurrency(currency === "TZS" ? "USD" : "TZS")}
                  className="rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-medium dark:border-zinc-800"
                >
                  {currency}
                </button>
                <Link
                  href={dashboardHref}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                >
                  {user ? t.nav.dashboard : t.nav.signIn}
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
