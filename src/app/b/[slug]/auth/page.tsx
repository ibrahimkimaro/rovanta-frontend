"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { apiFetch, BusinessProfile, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { WebsiteConfig } from "@/components/owner/WebsiteBuilderTab";
import type { BusinessAuthConfig } from "@/components/owner/BusinessAuthConfigTab";

export default function WhiteLabelAuthPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = String(params?.slug || "");
  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";

  const { login, register, verifyAccount } = useAuth();

  const [loadingBiz, setLoadingBiz] = useState(true);
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [mode, setMode] = useState<"login" | "register" | "otp">(initialMode);

  // Form fields (matches core registration: Full Name, Email, Phone Number, Password)
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [otpCode, setOtpCode] = useState("");
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    apiFetch<{ business: BusinessProfile }>(`/api/businesses/public/${encodeURIComponent(slug)}/storefront`)
      .then((res) => setBusiness(res.business))
      .catch(() => setBusiness(null))
      .finally(() => setLoadingBiz(false));
  }, [slug]);

  // Note: Do NOT auto-bounce away when user explicitly clicks Sign In;
  // show a clean "Continue to Customer Portal" or "Sign Out / Switch Account" choice instead.

  if (loadingBiz) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] text-xs text-neutral-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…
      </div>
    );
  }

  const cfg = (business?.website_config || {}) as Partial<WebsiteConfig> & {
    authConfig?: Partial<BusinessAuthConfig>;
  };
  const authCfg = cfg.authConfig || {};
  const primary = cfg.primaryColor || "#001B44";
  const accent = cfg.accentColor || "#007BFF";
  const bizName = business?.name || "MyRydeLink Partner";
  const logoSrc = resolveMediaUrl(cfg.logoUrl || business?.logo_url);
  const allowRegistration = authCfg.allowRegistration !== false;
  const requirePhone = authCfg.requirePhone !== false;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      // Independent B2B storefront session: do not persist remember-me cookie
      const res = await login(email.trim(), password, false);
      if ("requires_verification" in res && res.requires_verification) {
        setOtpNotice(`Enter the 6-digit code sent to ${email.trim()}.`);
        setMode("otp");
      } else {
        router.replace(`/b/${slug}/portal`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!termsAccepted) {
      setError("Please accept the booking terms and privacy policy to continue.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const challenge = await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
        verification_channel: "email",
        account_type: "individual",
        city: business?.city || "Dar es Salaam",
        preferred_language: "en",
      });
      setOtpNotice(
        challenge.message || `We sent a 6-digit verification code to ${email.trim()}.`
      );
      setMode("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await verifyAccount(email.trim(), otpCode.trim(), false);
      router.replace(`/b/${slug}/portal`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or expired verification code");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8FB] dark:bg-[#07090F] lg:grid lg:grid-cols-12">
      {/* Responsive Mobile & Tablet Branded Header Banner */}
      <div
        className="px-4 py-5 text-white lg:hidden"
        style={{
          backgroundColor: primary,
          backgroundImage: `radial-gradient(circle at 85% 20%, ${accent}55 0%, transparent 55%), linear-gradient(135deg, ${primary} 0%, #050914 100%)`,
        }}
      >
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {logoSrc ? (
              <img
                src={logoSrc}
                alt={bizName}
                className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-1"
              />
            ) : (
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-sm font-bold text-white"
                style={{ backgroundColor: accent }}
              >
                {bizName.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold">{bizName}</p>
              <p className="truncate text-[11px] text-white/75">{business?.city || "Tanzania"}</p>
            </div>
          </div>
          <Link
            href={`/b/${slug}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm"
          >
            <ArrowLeft className="h-3 w-3" /> Storefront
          </Link>
        </div>
      </div>

      {/* Left Branded Showcase Panel (Desktop) */}
      <div
        className="hidden flex-col justify-between p-10 text-white lg:col-span-5 lg:flex"
        style={{
          backgroundColor: primary,
          backgroundImage: `radial-gradient(circle at 82% 18%, ${accent}55 0%, transparent 50%), linear-gradient(135deg, ${primary} 0%, #050914 100%)`,
        }}
      >
        <div>
          <Link
            href={`/b/${slug}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold backdrop-blur-sm hover:bg-white/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to {bizName}
          </Link>

          <div className="mt-10 flex items-center gap-3">
            {logoSrc ? (
              <img src={logoSrc} alt={bizName} className="h-12 w-12 rounded-2xl bg-white object-contain p-1.5" />
            ) : (
              <span
                className="flex h-12 w-12 items-center justify-center rounded-2xl font-display text-lg font-bold text-white"
                style={{ backgroundColor: accent }}
              >
                {bizName.charAt(0).toUpperCase()}
              </span>
            )}
            <div>
              <p className="font-display text-xl font-bold">{bizName}</p>
              <p className="text-xs opacity-75">{business?.city || "Tanzania"}</p>
            </div>
          </div>

          <h1 className="mt-8 font-display text-3xl font-bold leading-tight">
            {authCfg.authHeadline || `Welcome to ${bizName}`}
          </h1>
          <p className="mt-3 text-sm leading-relaxed opacity-85">
            {authCfg.authSubtitle ||
              "Sign in or create your customer account to reserve vehicles, sign digital contracts, and track your trips."}
          </p>
        </div>

        <div className="space-y-2 text-xs opacity-80">
          <p className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-300" /> Verified Fleet &amp; SHA-256 Digital Agreements
          </p>
          <p className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-300" /> Direct Mobile Money &amp; Instant QR Receipts
          </p>
          {cfg.showPoweredBy !== false && (
            <p className="pt-3 text-[11px] opacity-65">Powered by MyRydeLink</p>
          )}
        </div>
      </div>

      {/* Right Clean Auth Form Card */}
      <div className="flex flex-1 items-center justify-center p-4 sm:p-8 lg:col-span-7 lg:p-10">
        <div className="w-full max-w-md rounded-3xl border border-neutral-200/90 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-[#0F131D] sm:p-8">

          <p className="mb-3 text-[11px] text-neutral-500 dark:text-zinc-400">
            Sign in with your <strong>{bizName}</strong> or <strong>MyRydeLink</strong> credentials, or create a new customer account.
          </p>

          {/* Sign In / Create Account Switcher */}
          {mode !== "otp" && (
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-neutral-100 p-1 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded-xl py-2 text-xs font-bold transition-colors cursor-pointer ${
                  mode === "login"
                    ? "bg-white text-[#0A0A0A] shadow-xs dark:bg-zinc-800 dark:text-white"
                    : "text-neutral-500"
                }`}
              >
                Sign In
              </button>
              {allowRegistration && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className={`rounded-xl py-2 text-xs font-bold transition-colors cursor-pointer ${
                    mode === "register"
                      ? "bg-white text-[#0A0A0A] shadow-xs dark:bg-zinc-800 dark:text-white"
                      : "text-neutral-500"
                  }`}
                >
                  Create Account
                </button>
              )}
            </div>
          )}

          {/* Optional Company OAuth Button */}
          {mode !== "otp" && authCfg.enableGoogleOAuth && (
            <div className="mt-4">
              <button
                type="button"
                onClick={() =>
                  setError(
                    `${authCfg.oauthProviderName || "Google"} OAuth (${authCfg.oauthClientId ? "Configured" : "Pending Client ID"}) — use Email & Password below to sign in right now.`
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-900 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Continue with {authCfg.oauthProviderName || "Google"}
              </button>
              <div className="my-3 flex items-center gap-2 text-[10px] uppercase text-neutral-400">
                <span className="h-px flex-1 bg-neutral-200 dark:bg-zinc-800" />
                <span>or with email</span>
                <span className="h-px flex-1 bg-neutral-200 dark:bg-zinc-800" />
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="mt-5 space-y-3.5">
              <label className="block text-xs font-medium text-neutral-500">
                Email Address
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pl-9 pr-3 text-sm text-[#0A0A0A] outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  />
                </div>
              </label>

              <label className="block text-xs font-medium text-neutral-500">
                Password
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pl-9 pr-10 text-sm text-[#0A0A0A] outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 w-full rounded-xl py-3 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                style={{ backgroundColor: accent }}
              >
                {submitting ? "Signing in..." : `Sign In to ${bizName}`}
              </button>
            </form>
          )}

          {mode === "register" && allowRegistration && (
            <form onSubmit={handleRegister} className="mt-5 space-y-3">
              <label className="block text-xs font-medium text-neutral-500">
                Full Name *
                <div className="relative mt-1">
                  <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Asha Juma"
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pl-9 pr-3 text-sm text-[#0A0A0A] outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  />
                </div>
              </label>

              <label className="block text-xs font-medium text-neutral-500">
                Email Address *
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pl-9 pr-3 text-sm text-[#0A0A0A] outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  />
                </div>
              </label>

              <label className="block text-xs font-medium text-neutral-500">
                Phone Number {requirePhone ? "*" : "(Optional)"}
                <div className="relative mt-1">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="tel"
                    required={requirePhone}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+255 7XX XXX XXX"
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pl-9 pr-3 text-sm text-[#0A0A0A] outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  />
                </div>
              </label>

              <label className="block text-xs font-medium text-neutral-500">
                Password *
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters (letters + numbers)"
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pl-9 pr-10 text-sm text-[#0A0A0A] outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              <label className="flex items-start gap-2 pt-1 text-[11px] text-neutral-500 cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 accent-[#0A0A0A]"
                />
                <span>{authCfg.termsCheckboxLabel || `I agree to ${bizName} booking terms and privacy policy.`}</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl py-3 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                style={{ backgroundColor: accent }}
              >
                {submitting ? "Creating account..." : `Create ${bizName} Account`}
              </button>
            </form>
          )}

          {mode === "otp" && (
            <form onSubmit={handleVerifyOtp} className="mt-2 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold">Verify Your Email</h2>
                <p className="mt-1 text-xs text-neutral-500">{otpNotice}</p>
              </div>
              <input
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                required
                maxLength={6}
                placeholder="Enter 6-digit code"
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-center font-mono text-lg font-bold tracking-[0.35em] dark:border-zinc-800 dark:bg-zinc-900"
              />
              <button
                type="submit"
                disabled={submitting || otpCode.trim().length < 6}
                className="w-full rounded-xl py-3 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                style={{ backgroundColor: accent }}
              >
                {submitting ? "Verifying..." : "Verify & Continue to Storefront"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
