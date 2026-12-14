"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Mail,
  Moon,
  Sun,
  UserCheck,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { apiFetch, type UserPublic } from "@/lib/api";

function portalForUser(u: UserPublic, explicitNext?: string | null): string {
  if (u.account_type === "admin" || u.is_admin) {
    if (explicitNext && explicitNext.startsWith("/support")) return explicitNext;
    return "/admin";
  }
  if (u.staff_role === "support_agent") {
    return "/support";
  }
  if (explicitNext && explicitNext.startsWith("/support")) return explicitNext;
  if (explicitNext && explicitNext.startsWith("/hire-driver")) return explicitNext;
  if (u.account_type === "driver") {
    if (explicitNext && explicitNext.startsWith("/driver")) return explicitNext;
    return "/driver";
  }
  const isOwner = u.account_type === "business";
  if (explicitNext) {
    if (isOwner && explicitNext.startsWith("/owner")) return explicitNext;
    if (!isOwner && explicitNext.startsWith("/renter")) return explicitNext;
  }
  return isOwner ? "/owner" : "/renter";
}

const UNDERLINE_INPUT =
  "w-full border-0 border-b border-neutral-300 bg-transparent px-0.5 py-2 text-base text-[#0A0A0A] placeholder:text-neutral-400 transition-colors focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-700 dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-white sm:text-sm";

function AuthContent() {
  const router = useRouter();
  const params = useSearchParams();
  const explicitNext = params.get("next");
  const sessionTimedOut = params.get("reason") === "session_timeout";
  const urlMode = params.get("mode");
  const urlResetToken = params.get("token") || "";
  const urlEmail = params.get("email") || "";
  const initialMode: "login" | "register" | "forgot" | "reset" =
    urlMode === "register"
      ? "register"
      : urlMode === "forgot"
      ? "forgot"
      : urlMode === "reset" || urlResetToken
      ? "reset"
      : "login";
  const initialRoleParam = params.get("role");

  const { user, loading: authLoading, login, register } = useAuth();
  const { lang, setLang, t } = useI18n();
  const { theme, toggleTheme } = useTheme();

  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">(initialMode);
  const [registerRole, setRegisterRole] = useState<"renter" | "owner" | "driver">(
    initialRoleParam === "driver" ? "driver" : initialRoleParam === "owner" ? "owner" : "renter"
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(urlEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [resetCode, setResetCode] = useState("");
  const [resetToken, setResetToken] = useState(urlResetToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [tinNumber, setTinNumber] = useState("");
  const [city, setCity] = useState("Dar es Salaam");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // If already logged in, send straight to isolated SaaS portal
  useEffect(() => {
    if (!authLoading && user) {
      router.replace(portalForUser(user, explicitNext));
    }
  }, [authLoading, user, explicitNext, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);
    setBusy(true);
    try {
      if (mode === "login") {
        const loggedIn = await login(email, password);
        router.replace(portalForUser(loggedIn, explicitNext));
      } else if (mode === "register") {
        const isOwner = registerRole === "owner";
        const created = await register({
          full_name: fullName,
          email,
          password,
          phone: phone || undefined,
          account_type: registerRole === "driver" ? "driver" : isOwner ? "business" : "individual",
          business_name: isOwner ? businessName.trim() || `${fullName.trim()} Fleet` : undefined,
          tin_number: isOwner && tinNumber.trim() ? tinNumber.trim() : undefined,
          city,
          preferred_language: lang,
        });
        router.replace(portalForUser(created, null));
      } else if (mode === "forgot") {
        const res = await apiFetch<{ message: string }>("/api/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: email.trim() }),
        });
        setInfoNotice(res.message);
        setResetToken("");
        setResetCode("");
        setMode("reset");
      } else if (mode === "reset") {
        if (newPassword !== confirmPassword) {
          throw new Error("New password and confirmation do not match.");
        }
        const res = await apiFetch<{ message: string }>("/api/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({
            email: email.trim() || undefined,
            code: resetToken ? undefined : resetCode.trim(),
            token: resetToken || undefined,
            new_password: newPassword,
          }),
        });
        setInfoNotice(res.message);
        setPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setResetCode("");
        setResetToken("");
        setMode("login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-gradient-to-br from-[#FAFAFA] via-white to-neutral-100 text-[#0A0A0A] dark:from-[#09090B] dark:via-[#0E0E11] dark:to-[#131316] dark:text-[#FAFAFA]">
      {/* Subtle luxury ambient glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-neutral-300/35 blur-3xl dark:bg-zinc-700/20" />
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-amber-400/10 blur-3xl dark:bg-amber-500/10" />
      </div>

      {/* Top Header: Logo left, minimal controls right */}
      <header className="relative z-10 flex items-center justify-between px-5 py-4 sm:px-8">
        <Link href="/" className="group inline-flex items-center gap-2.5">
          <img
            src="/logo.jpg"
            alt="ROVANTA"
            className="h-9 w-9 rounded-xl object-cover shadow-sm ring-1 ring-black/10 transition-transform duration-200 group-hover:scale-105 dark:ring-white/15"
          />
          <div className="leading-none">
            <span className="font-display text-lg font-bold tracking-[-0.03em] text-[#0A0A0A] dark:text-white">
              ROVANTA
            </span>
            <span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.2em] text-neutral-500 dark:text-zinc-400">
              Drive · Ride · Rent
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLang(lang === "en" ? "sw" : "en")}
            className="rounded-full border border-neutral-200/90 bg-white/80 px-3 py-1 text-xs font-semibold uppercase backdrop-blur transition-colors hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900/80 dark:hover:border-white cursor-pointer"
          >
            {lang === "en" ? "SW" : "EN"}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200/90 bg-white/80 backdrop-blur transition-colors hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900/80 dark:hover:border-white cursor-pointer"
            aria-label="Toggle Light/Dark Theme"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Centered Clean Card */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-3">
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
          className={`w-full overflow-hidden rounded-2xl border border-neutral-200/90 bg-white/95 shadow-[0_20px_50px_rgba(0,0,0,0.08)] backdrop-blur dark:border-zinc-800/90 dark:bg-[#111113]/95 dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)] ${
            mode === "register" ? "max-w-[460px]" : "max-w-[410px]"
          }`}
        >
          {/* Crisp ROVANTA Monochrome-to-Amber Accent Strip */}
          <div className="h-1 w-full bg-gradient-to-r from-[#0A0A0A] via-neutral-600 to-amber-500/80 dark:from-white dark:via-zinc-400 dark:to-amber-400/80" />

          <div className="px-7 py-7 sm:px-9 sm:py-8">
            {/* Alerts */}
            {sessionTimedOut && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Session ended due to inactivity. Please sign in again.</span>
              </div>
            )}

            {infoNotice && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{infoNotice}</span>
              </div>
            )}

            {/* Centered Title & Subtitle */}
            <div className="text-center">
              <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#0A0A0A] dark:text-white">
                {mode === "login"
                  ? lang === "sw"
                    ? "Ingia"
                    : "Sign in"
                  : mode === "register"
                  ? lang === "sw"
                    ? "Jisajili"
                    : "Sign up"
                  : mode === "forgot"
                  ? "Forgot password"
                  : "New password"}
              </h1>
              <p className="mt-1.5 text-xs font-medium text-neutral-500 dark:text-zinc-400">
                {mode === "login"
                  ? lang === "sw"
                    ? "Ingia kuendelea na ROVANTA"
                    : "Sign in to continue to ROVANTA"
                  : mode === "register"
                  ? lang === "sw"
                    ? "Fungua akaunti yako ya ROVANTA"
                    : "Sign up to continue"
                  : mode === "forgot"
                  ? "We will email you a 6-digit reset code"
                  : resetToken
                  ? "Enter your new password below"
                  : "Enter the 6-digit code and your new password"}
              </p>
            </div>

            {/* Compact Role Selector on Sign Up */}
            {mode === "register" && (
              <div className="mt-5">
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-neutral-100/90 p-1 dark:bg-zinc-900">
                  {(
                    [
                      { id: "renter", label: lang === "sw" ? "Mteja" : "Customer", icon: UserRound },
                      { id: "driver", label: lang === "sw" ? "Dereva" : "Pro Driver", icon: UserCheck },
                      { id: "owner", label: lang === "sw" ? "Mmiliki" : "Owner", icon: Building2 },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = registerRole === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setRegisterRole(item.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-semibold transition-all cursor-pointer ${
                          active
                            ? "bg-[#0A0A0A] text-white shadow-sm dark:bg-white dark:text-[#0A0A0A]"
                            : "text-neutral-600 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
                {registerRole !== "renter" && (
                  <p className="mt-2 text-center text-[10px] text-amber-700 dark:text-amber-300">
                    Starts unverified — 24h window to submit{" "}
                    {registerRole === "owner" ? "vehicle & KYC" : "driving licence & KYC"}.
                  </p>
                )}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === "register" && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t.auth.fullName || "Full Name"}
                      aria-label={t.auth.fullName || "Full Name"}
                      className={UNDERLINE_INPUT}
                    />
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Phone (+255 7XX...)"
                      aria-label="Phone Number"
                      className={UNDERLINE_INPUT}
                    />
                  </div>

                  {registerRole === "owner" && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <input
                        required
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder={t.auth.businessName || "Business / Fleet Name"}
                        aria-label="Business Name"
                        className={UNDERLINE_INPUT}
                      />
                      <input
                        value={tinNumber}
                        onChange={(e) => setTinNumber(e.target.value)}
                        placeholder="TIN Number (optional)"
                        aria-label="TIN Number"
                        className={UNDERLINE_INPUT}
                      />
                    </div>
                  )}

                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    aria-label={t.auth.city || "City"}
                    className={`${UNDERLINE_INPUT} cursor-pointer dark:[&>option]:bg-zinc-900`}
                  >
                    {[
                      "Dar es Salaam",
                      "Arusha",
                      "Zanzibar",
                      "Dodoma",
                      "Kilimanjaro (Moshi)",
                      "Mwanza",
                      "Mbeya",
                      "Morogoro",
                      "Tanga",
                      "Iringa",
                    ].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </>
              )}

              {(mode === "login" ||
                mode === "register" ||
                mode === "forgot" ||
                (mode === "reset" && !resetToken)) && (
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.email || "Email"}
                  aria-label="Email"
                  className={UNDERLINE_INPUT}
                />
              )}

              {(mode === "login" || mode === "register") && (
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.auth.password || "Password"}
                    aria-label="Password"
                    className={`${UNDERLINE_INPUT} pr-8`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-0 top-1/2 -translate-y-1/2 p-1 text-neutral-400 transition-colors hover:text-neutral-700 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              )}

              {mode === "reset" && !resetToken && (
                <input
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="6-Digit Reset Code"
                  aria-label="6-Digit Reset Code"
                  className={`${UNDERLINE_INPUT} font-mono tracking-[0.25em]`}
                />
              )}

              {mode === "reset" && (
                <>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New Password (min 8 chars)"
                    aria-label="New Password"
                    className={UNDERLINE_INPUT}
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm New Password"
                    aria-label="Confirm New Password"
                    className={UNDERLINE_INPUT}
                  />
                </>
              )}

              {error && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600 dark:bg-red-950/40 dark:text-red-400">
                  {error}
                </p>
              )}

              {/* Primary Luxury Gradient CTA Button */}
              <button
                type="submit"
                disabled={busy}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0A0A0A] via-[#262629] to-[#0A0A0A] py-3 text-sm font-semibold text-white shadow-md shadow-black/15 transition-all hover:opacity-90 active:scale-[0.99] disabled:opacity-50 dark:from-white dark:via-zinc-200 dark:to-white dark:text-[#0A0A0A] dark:shadow-white/10 cursor-pointer"
              >
                {mode === "forgot" && <Mail className="h-4 w-4" />}
                {busy
                  ? "..."
                  : mode === "login"
                  ? lang === "sw"
                    ? "Ingia"
                    : "Sign in"
                  : mode === "register"
                  ? lang === "sw"
                    ? "Jisajili"
                    : "Sign up"
                  : mode === "forgot"
                  ? "Send Reset Code"
                  : "Save New Password"}
              </button>

              {/* Remember me & Forgot password row */}
              {(mode === "login" || mode === "register") && (
                <div className="flex items-center justify-between pt-0.5 text-xs">
                  <label className="inline-flex items-center gap-2 text-neutral-600 dark:text-zinc-400 cursor-pointer select-none">
                      <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-neutral-300 accent-[#0A0A0A] dark:accent-white cursor-pointer"
                    />
                    <span>Remember me</span>
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setError(null);
                        setInfoNotice(null);
                      }}
                      className="font-semibold text-[#0A0A0A] underline-offset-2 hover:underline dark:text-white cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
              )}
            </form>
          </div>
        </motion.div>

        {/* Bottom Switch Link (outside card, just like reference) */}
        <p className="mt-5 text-center text-xs text-neutral-600 dark:text-zinc-400">
          {mode === "login" ? (
            <>
              Don&apos;t have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                  setInfoNotice(null);
                }}
                className="font-semibold text-[#0A0A0A] underline underline-offset-2 hover:opacity-75 dark:text-white cursor-pointer"
              >
                Sign up
              </button>
            </>
          ) : mode === "forgot" || mode === "reset" ? (
            <span className="inline-flex items-center gap-3">
              {mode === "reset" && !resetToken && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                    setError(null);
                  }}
                  className="font-semibold text-neutral-600 hover:underline dark:text-zinc-300 cursor-pointer"
                >
                  Resend code
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setResetToken("");
                  setError(null);
                }}
                className="font-semibold text-[#0A0A0A] underline underline-offset-2 hover:opacity-75 dark:text-white cursor-pointer"
              >
                Back to Sign in
              </button>
            </span>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                  setInfoNotice(null);
                }}
                className="font-semibold text-[#0A0A0A] underline underline-offset-2 hover:opacity-75 dark:text-white cursor-pointer"
              >
                Sign in
              </button>
            </>
          )}
        </p>
      </main>

      {/* Subtle footer */}
      <footer className="relative z-10 pb-3 text-center text-[10px] text-neutral-400 dark:text-zinc-600">
        © {new Date().getFullYear()} ROVANTA Mobility Tanzania
      </footer>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-neutral-500">
          Loading...
        </div>
      }
    >
      <AuthContent />
    </Suspense>
  );
}
