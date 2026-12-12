"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Sun, Moon, LayoutDashboard } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/auth";

export function Navbar() {
  const { lang, setLang, t } = useI18n();
  const { currency, setCurrency } = useCurrency();
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Strictly public marketing navigation — NO Owner Studio, Trips, or Messages here
  const navItems = [
    { href: "/explore", label: t.nav.explore },
    { href: "/hire-driver", label: lang === "sw" ? "Kodi Dereva" : "Hire a Driver" },
    { href: "/#how-it-works", label: t.nav.howItWorks },
    { href: "/#problems", label: t.nav.problems },
    { href: "/#pricing", label: t.nav.pricing },
    { href: "/#faq", label: t.nav.faq },
    { href: "/#contact", label: t.nav.contact },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090B]/85">
      <div className="mx-auto flex h-16 max-w-full items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Crisp Monochrome Wordmark */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0A0A0A] text-white font-display text-sm font-bold tracking-tight transition-transform duration-300 group-hover:scale-[1.03] dark:bg-white dark:text-[#0A0A0A]">
            R
          </span>
          <div className="flex flex-col leading-none">
            <span className="font-display text-[17px] font-bold tracking-[-0.035em] text-[#0A0A0A] dark:text-white">
              ROVANTA
            </span>
            <span className="text-[10px] tracking-[0.14em] uppercase text-neutral-500 dark:text-zinc-500">
              Tanzania
            </span>
          </div>
        </Link>

        {/* Public Navigation */}
        <nav className="hidden lg:flex items-center gap-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 transition-colors hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
            >
              {item.label}
            </Link>
          ))}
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
                className={`relative rounded-full px-2.5 py-1 uppercase transition-colors cursor-pointer ${
                  lang === code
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

          {/* Black & White Light/Dark Toggle */}
          <button
            onClick={toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white text-[#0A0A0A] transition-colors hover:bg-neutral-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800 cursor-pointer"
            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label="Toggle Light/Dark Theme"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {/* Auth / Dashboard Entry */}
          {user ? (
            <Link
              href={
                user.account_type === "admin"
                  ? "/admin"
                  : user.account_type === "driver"
                  ? "/driver"
                  : user.account_type === "business"
                  ? "/owner"
                  : "/renter"
              }
              className="ml-1 inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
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
                className="rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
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

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#09090B] md:hidden"
          >
            <div className="space-y-1 px-4 py-4">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#0A0A0A] hover:bg-neutral-100 dark:text-white dark:hover:bg-zinc-900"
                >
                  {item.label}
                </Link>
              ))}
              <div className="flex items-center justify-between border-t border-neutral-200 pt-3 dark:border-zinc-800">
                <button
                  onClick={() => setCurrency(currency === "TZS" ? "USD" : "TZS")}
                  className="rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-medium dark:border-zinc-800"
                >
                  {currency}
                </button>
                <Link
                  href={
                    user
                      ? user.account_type === "admin"
                        ? "/admin"
                        : user.account_type === "driver"
                        ? "/driver"
                        : user.account_type === "business"
                        ? "/owner"
                        : "/renter"
                      : "/auth"
                  }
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
