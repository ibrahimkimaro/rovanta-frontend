"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, Building2, Car, CheckCircle2, Clock, KeyRound, Mail, Moon, ShieldCheck, Sun, UserCheck, UserRound } from "lucide-react";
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
    <div className="grid min-h-screen grid-cols-1 bg-white text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA] lg:grid-cols-12">
      {/* Left Full-Bleed Editorial Visual Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#09090B] p-12 text-white lg:col-span-5 lg:flex">
        <img
          src="/images/hero-tanzania.jpg"
          alt="ROVANTA Tanzania highway mobility"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/55 to-[#09090B]/40" />

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#09090B] font-display text-sm font-bold">
              R
            </span>
            <span className="font-display text-lg font-bold tracking-[-0.03em]">ROVANTA</span>
          </Link>

        </div>

        <div className="relative z-10 max-w-md">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-300">
            Move. Rent. Experience.
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-[-0.03em]">
            {lang === "sw"
              ? "Akaunti huru za Mmiliki na Mteja — usalama na ufanisi wa hali ya juu."
              : "Dedicated independent SaaS consoles for Fleet Owners and Verified Renters."}
          </h2>
          <div className="mt-8 space-y-3 text-xs text-zinc-300">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-white" />
              <span>NIDA / Passport, TRA TIN &amp; LATRA compliance isolation</span>
            </div>
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-4 w-4 text-white" />
              <span>Digital agreements, 6-digit Handover PIN &amp; QR Receipts</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Car className="h-4 w-4 text-white" />
              <span>Dar es Salaam · Arusha · Zanzibar · Dodoma · Moshi</span>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-[11px] text-zinc-400">
          © {new Date().getFullYear()} ROVANTA Mobility Tanzania
        </p>
      </div>

      {/* Right Standalone Auth Form */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:col-span-7">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(lang === "en" ? "sw" : "en")}
              className="rounded-full border border-neutral-200 px-3 py-1 text-xs font-semibold uppercase dark:border-zinc-800 cursor-pointer"
            >
              {lang === "en" ? "SW" : "EN"}
            </button>
            <button
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 dark:border-zinc-800 cursor-pointer"
              aria-label="Toggle Light/Dark Theme"
            >
              {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="mx-auto my-8 w-full max-w-md"
        >
          {sessionTimedOut && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-bold">Session Ended</p>
                <p className="mt-0.5 opacity-90">
                  You were automatically signed out and cached credentials were cleared after 5 minutes of inactivity (or 24-hour session expiry). Please sign in again.
                </p>
              </div>
            </div>
          )}

          {infoNotice && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="leading-relaxed">{infoNotice}</p>
            </div>
          )}

          <h1 className="mt-2 font-display text-2xl font-semibold tracking-[-0.025em]">
            {mode === "login"
              ? t.auth.signInTitle
              : mode === "register"
              ? t.auth.registerTitle
              : mode === "forgot"
              ? "Forgot Password"
              : "Create New Password"}
          </h1>
          <p className="mt-1.5 text-xs text-neutral-500 dark:text-zinc-400">
            {mode === "login"
              ? "Sign in with your account credentials. You will be taken directly to your dedicated workspace."
              : mode === "register"
              ? "Choose your independent account type below. Owner, Driver, and Renter workspaces operate separately."
              : mode === "forgot"
              ? "Enter your registered email address and we will send a 6-digit verification code and secure reset link."
              : resetToken
              ? "Your email reset link is verified. Enter your new password below."
              : "Enter the 6-digit code sent to your email along with your new password."}
          </p>

          {/* Independent Account Role Selector ONLY on Register */}
          {mode === "register" && (
            <div className="mt-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-zinc-400">
                {lang === "sw" ? "Aina ya Akaunti (Huru)" : "Independent Account Type"}
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setRegisterRole("renter")}
                  className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${registerRole === "renter"
                    ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border-neutral-200 bg-neutral-50 text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    }`}
                >
                  <UserRound className="h-4 w-4 mb-1" />
                  <p className="text-[11px] font-bold">
                    {lang === "sw" ? "Mteja" : "Customer"}
                  </p>
                  <p className="mt-0.5 text-[10px] opacity-75">
                    {lang === "sw" ? "Kodi chombo au dereva" : "Rent any vehicle or driver"}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setRegisterRole("driver")}
                  className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${registerRole === "driver"
                    ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border-neutral-200 bg-neutral-50 text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    }`}
                >
                  <UserCheck className="h-4 w-4 mb-1" />
                  <p className="text-[11px] font-bold">
                    {lang === "sw" ? "Dereva" : "Pro Driver"}
                  </p>
                  <p className="mt-0.5 text-[10px] opacity-75">
                    {lang === "sw" ? "Endesha vyombo vya wateja" : "Drive customer vehicles"}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setRegisterRole("owner")}
                  className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${registerRole === "owner"
                    ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border-neutral-200 bg-neutral-50 text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    }`}
                >
                  <Building2 className="h-4 w-4 mb-1" />
                  <p className="text-[11px] font-bold">
                    {lang === "sw" ? "Mmiliki" : "Vehicle Owner"}
                  </p>
                  <p className="mt-0.5 text-[10px] opacity-75">
                    {lang === "sw" ? "Orodhesha vyombo vyako" : "List vehicles & billing"}
                  </p>
                </button>
              </div>
              {registerRole !== "renter" ? (
                <p className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-amber-300/70 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    For security, new {registerRole === "owner" ? "Vehicle Owner" : "Pro Driver"} accounts start{" "}
                    <strong>UNVERIFIED</strong> with a <strong>24-hour (1 day)</strong> window to submit your{" "}
                    {registerRole === "owner" ? "vehicle & identity details" : "driving licence & KYC documents"}.
                  </span>
                </p>
              ) : (
                <p className="mt-2.5 flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>Renters get instant access to browse cars, trucks, motorcycles, bicycles, tractors, boats &amp; aircraft.</span>
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {mode === "register" && (
              <>
                <label className="block text-xs font-medium text-neutral-600 dark:text-zinc-400">
                  {t.auth.fullName}
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                  />
                </label>

                {registerRole === "owner" && (
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs font-medium text-neutral-600 dark:text-zinc-400">
                      {t.auth.businessName}
                      <input
                        required
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="Masaki Motors Ltd"
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </label>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-zinc-400">
                      {t.auth.tinNumber}
                      <input
                        value={tinNumber}
                        onChange={(e) => setTinNumber(e.target.value)}
                        placeholder="134-892-410"
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </label>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-medium text-neutral-600 dark:text-zinc-400">
                    {t.auth.phone}
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+255 7XX XXX XXX"
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </label>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-zinc-400">
                    {t.auth.city}
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      {["Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"].map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}

            {(mode === "login" || mode === "register" || mode === "forgot" || (mode === "reset" && !resetToken)) && (
              <label className="block text-xs font-medium text-neutral-600 dark:text-zinc-400">
                {t.auth.email}
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                />
              </label>
            )}

            {(mode === "login" || mode === "register") && (
              <div className="block text-xs font-medium text-neutral-600 dark:text-zinc-400">
                <div className="flex items-center justify-between">
                  <span>{t.auth.password}</span>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setError(null);
                        setInfoNotice(null);
                      }}
                      className="text-[11px] font-semibold text-[#0A0A0A] underline underline-offset-2 hover:opacity-75 dark:text-white cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                />
              </div>
            )}

            {mode === "reset" && !resetToken && (
              <label className="block text-xs font-medium text-neutral-600 dark:text-zinc-400">
                6-Digit Reset Code (from your email)
                <input
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="e.g. 482910"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 font-mono text-base tracking-[0.25em] text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                />
              </label>
            )}

            {mode === "reset" && (
              <>
                <label className="block text-xs font-medium text-neutral-600 dark:text-zinc-400">
                  New Password
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 chars, letters & numbers"
                    className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                  />
                </label>
                <label className="block text-xs font-medium text-neutral-600 dark:text-zinc-400">
                  Confirm New Password
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                  />
                </label>
              </>
            )}

            {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A0A0A] py-3 text-sm font-semibold text-white transition-opacity hover:opacity-85 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {mode === "forgot" && <Mail className="h-4 w-4" />}
              {busy
                ? "..."
                : mode === "login"
                ? t.auth.submitLogin
                : mode === "register"
                ? t.auth.submitRegister
                : mode === "forgot"
                ? "Send Reset Code to Email"
                : "Save New Password"}
            </button>

            <p className="pt-2 text-center text-xs text-neutral-500 dark:text-zinc-400">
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
                    className="font-semibold text-[#0A0A0A] underline underline-offset-2 dark:text-white cursor-pointer"
                  >
                    {t.auth.tabRegister}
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
                      className="font-semibold text-neutral-600 underline underline-offset-2 dark:text-zinc-300 cursor-pointer"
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
                    className="font-semibold text-[#0A0A0A] underline underline-offset-2 dark:text-white cursor-pointer"
                  >
                    Back to {t.auth.tabLogin}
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
                    className="font-semibold text-[#0A0A0A] underline underline-offset-2 dark:text-white cursor-pointer"
                  >
                    {t.auth.tabLogin}
                  </button>
                </>
              )}
            </p>
          </form>
        </motion.div>

        <p className="text-center text-[11px] text-neutral-400 dark:text-zinc-500">
          Tanzania Electronic Transactions Act &amp; Personal Data Protection Act (2022) compliant
        </p>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-neutral-500">Loading...</div>}>
      <AuthContent />
    </Suspense>
  );
}
