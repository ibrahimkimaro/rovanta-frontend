"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Terminal,
  User,
} from "lucide-react";
import { apiFetch, VerificationChallenge } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";

function DeveloperAuthInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token, loading: authLoading, login, register, verifyAccount } = useAuth();

  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
  const nextUrl = searchParams.get("next") || "";

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [orgHint, setOrgHint] = useState("");
  const [phone, setPhone] = useState("");
  const [rememberMe, setRememberMe] = useState(true);

  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpHint, setOtpHint] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const routeAfterDevAuth = async (activeToken: string | null) => {
    if (nextUrl && nextUrl.startsWith("/developers")) {
      router.replace(nextUrl);
      return;
    }
    if (!activeToken) {
      router.replace("/developers/register");
      return;
    }
    try {
      const ent = await apiFetch<{
        developer_organizations: Array<{ developer_org_id: string }>;
      }>("/api/service-subscriptions/entitlements", {}, activeToken);
      if (ent.developer_organizations && ent.developer_organizations.length > 0) {
        router.replace("/developers/dashboard");
      } else {
        router.replace("/developers/register");
      }
    } catch {
      router.replace("/developers/register");
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (user && token) {
      routeAfterDevAuth(token);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, token]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await login(email.trim(), password, rememberMe);
      if ("requires_verification" in res && res.requires_verification) {
        const ch = res as VerificationChallenge;
        setOtpStep(true);
        setOtpHint(
          ch.message || `We sent a 6-digit verification code to ${email.trim()}.`
        );
        return;
      }
      const latestToken =
        typeof window !== "undefined" ? localStorage.getItem("rovanta_token") : token;
      await routeAfterDevAuth(latestToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid developer credentials");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const ch = await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
        verification_channel: "email",
        account_type: "individual",
        business_name: orgHint.trim() || undefined,
        city: "Dar es Salaam",
        preferred_language: "en",
      });
      setOtpStep(true);
      setOtpHint(
        ch.message || `Enter the 6-digit verification code sent to ${email.trim()}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create developer account");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await verifyAccount(email.trim(), otpCode.trim(), rememberMe);
      const latestToken =
        typeof window !== "undefined" ? localStorage.getItem("rovanta_token") : token;
      await routeAfterDevAuth(latestToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or expired verification code");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-white flex flex-col lg:flex-row">
      {/* Left Brand / Developer Value Column */}
      <div className="relative flex flex-col justify-between overflow-hidden border-b border-white/10 p-8 lg:w-[46%] lg:border-b-0 lg:border-r lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 80% 18%, rgba(217, 119, 6, 0.22) 0%, transparent 48%), radial-gradient(circle at 12% 88%, rgba(232, 77, 37, 0.14) 0%, transparent 46%)",
          }}
        />
        <div className="relative">
          <div className="flex items-center justify-between">
            <Link href="/" className="inline-flex items-center">
              <BrandLogo size="md" badge="API" />
            </Link>
            <Link
              href="/developers"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-zinc-300 transition hover:border-amber-400/50 hover:text-white"
            >
              <ArrowLeft className="h-3 w-3" />
              API Docs
            </Link>
          </div>

          <span className="mt-10 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Terminal className="h-3.5 w-3.5" />
            Independent Developer Portal
          </span>

          <h1 className="mt-4 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            Build Mobility Integrations With{" "}
            <span className="bg-gradient-to-r from-[#E84D25] via-[#F26419] to-[#F59E0B] bg-clip-text text-transparent">
              RideFlare API
            </span>
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-zinc-400">
            Sign in or create a dedicated Developer Portal account—completely separate from Personal
            Owner and B2B Fleet accounts. Start free in Sandbox and upgrade when ready for Production.
          </p>

          <ul className="mt-8 space-y-3 text-xs text-zinc-300">
            {[
              "Instant Free Sandbox environment with rf_test_ API keys",
              "Scoped API credentials, expiration & one-click revocation",
              "HMAC-SHA256 signed booking & payment webhooks",
              "Independent API plans & per-minute rate limit monitoring",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mt-10 flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
            SHA-256 Hashed Keys · Scoped Access
          </span>
          <Link href="/business/auth" className="text-zinc-400 hover:text-white">
            B2B Portal →
          </Link>
        </div>
      </div>

      {/* Right Form Column */}
      <div className="flex flex-1 items-center justify-center bg-[#FAFAFA] px-4 py-10 text-[#0A0A0A] dark:bg-[#0B0B0E] dark:text-[#FAFAFA] sm:px-8">
        <div className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-7 shadow-xl dark:border-zinc-800 dark:bg-[#111113]">
          {!otpStep ? (
            <>
              <div className="flex rounded-2xl bg-neutral-100 p-1 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                    mode === "login"
                      ? "bg-white text-[#0A0A0A] shadow-xs dark:bg-zinc-800 dark:text-white"
                      : "text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400"
                  }`}
                >
                  Developer Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                    mode === "register"
                      ? "bg-white text-[#0A0A0A] shadow-xs dark:bg-zinc-800 dark:text-white"
                      : "text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400"
                  }`}
                >
                  Create Developer Account
                </button>
              </div>

              <div className="mt-5">
                <h2 className="font-display text-xl font-bold">
                  {mode === "login" ? "Sign in to Developer Portal" : "Register Developer Account"}
                </h2>
                <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
                  {mode === "login"
                    ? "Access your API applications, sandbox & production keys, webhooks, and request logs."
                    : "Create your developer identity to register an API organization and generate Sandbox keys."}
                </p>
              </div>

              {error && (
                <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              {mode === "login" ? (
                <form onSubmit={handleLogin} className="mt-5 space-y-3.5">
                  <div>
                    <label className="block text-[11px] font-semibold">Developer Email</label>
                    <div className="relative mt-1">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="dev@yourapp.io"
                        className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-amber-500 dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold">Password</label>
                    <div className="relative mt-1">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-9 text-xs outline-none focus:border-amber-500 dark:border-zinc-800 dark:bg-zinc-900"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-[11px] text-neutral-600 dark:text-zinc-400">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-neutral-300"
                    />
                    Keep my Developer session signed in
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] py-3 text-xs font-bold text-white shadow-md shadow-amber-700/20 transition hover:brightness-110 disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        Sign In to Developer Portal
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="mt-5 space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold">Full Name</label>
                    <div className="relative mt-1">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Juma Mwakalinga"
                        className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-amber-500 dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold">Organization / App Name (Optional)</label>
                    <div className="relative mt-1">
                      <Code2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        value={orgHint}
                        onChange={(e) => setOrgHint(e.target.value)}
                        placeholder="Zanzibar Travel Tech"
                        className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-amber-500 dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold">Developer Email</label>
                      <div className="relative mt-1">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="dev@company.io"
                          className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-amber-500 dark:border-zinc-800 dark:bg-zinc-900"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold">Phone (Optional)</label>
                      <div className="relative mt-1">
                        <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                        <input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+255 7XX XXX XXX"
                          className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-amber-500 dark:border-zinc-800 dark:bg-zinc-900"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold">Password</label>
                    <div className="relative mt-1">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-9 text-xs outline-none focus:border-amber-500 dark:border-zinc-800 dark:bg-zinc-900"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] py-3 text-xs font-bold text-white shadow-md shadow-amber-700/20 transition hover:brightness-110 disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        Create Developer Account
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>
              )}
            </>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <span className="inline-flex rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                  Verify Developer Account
                </span>
                <h2 className="mt-2 font-display text-xl font-bold">Enter 6-Digit Code</h2>
                <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">{otpHint}</p>
              </div>
              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}
              <input
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                maxLength={8}
                className="w-full rounded-xl border border-neutral-200 bg-white py-3 text-center font-mono text-lg font-bold tracking-[0.35em] outline-none focus:border-amber-500 dark:border-zinc-800 dark:bg-zinc-900"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] py-3 text-xs font-bold text-white"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify & Open Developer Portal"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DeveloperAuthPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#09090B] text-xs text-zinc-400">
          Loading Developer Portal…
        </div>
      }
    >
      <DeveloperAuthInner />
    </Suspense>
  );
}
