"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Fingerprint,
  LifeBuoy,
  Loader2,
  Mail,
  Moon,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
  UserCheck,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { ApiError, apiFetch, getApiUrl, type UserPublic, type VerificationChallenge } from "@/lib/api";
import { playChime } from "@/lib/realtime";
import {
  getSavedPasskeyHint,
  isPasskeySupported,
  registerDevicePasskey,
} from "@/lib/passkey";
import { OtpInput } from "@/components/auth/OtpInput";
import {
  TimelineHint,
  VerifyCountdownBadge,
  formatCountdown,
  secondsUntil,
  useCountdown,
} from "@/components/auth/VerifyCountdownBadge";

type AuthMode = "login" | "register" | "forgot" | "reset" | "verify";
type VerificationChannel = "email" | "phone";

interface ChannelOptions {
  email_available: boolean;
  phone_available: boolean;
}

const PENDING_VERIFICATION_KEY = "rovanta_pending_verification";
const OTP_RESEND_COOLDOWN_SECONDS = 60;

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

function isVerificationChallenge(value: UserPublic | VerificationChallenge): value is VerificationChallenge {
  return typeof value === "object" && value !== null && "verification_required" in value;
}

function openSupportAssistant(detail: { email?: string; message?: string }) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("rovanta:open-support-ai", { detail }));
}

function loadPendingVerification(): VerificationChallenge | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PENDING_VERIFICATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VerificationChallenge> | null;
    if (!parsed?.email || !parsed?.expires_at || !parsed?.channel) return null;
    return parsed as VerificationChallenge;
  } catch {
    return null;
  }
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
  const initialMode: AuthMode =
    urlMode === "register"
      ? "register"
      : urlMode === "forgot"
        ? "forgot"
        : urlMode === "reset" || urlResetToken
          ? "reset"
          : "login";
  const initialRoleParam = params.get("role");

  const { user, token: authToken, loading: authLoading, login, loginWithPasskey, register, verifyAccount } = useAuth();
  const [passkeySupported, setPasskeySupported] = useState(false);
  const [savedPasskeyEmail, setSavedPasskeyEmail] = useState<string | null>(null);
  const [passkeyPromptUser, setPasskeyPromptUser] = useState<UserPublic | null>(null);
  const [passkeyBusy, setPasskeyBusy] = useState(false);

  useEffect(() => {
    setPasskeySupported(isPasskeySupported());
    const hint = getSavedPasskeyHint();
    if (hint?.email) {
      setSavedPasskeyEmail(hint.email);
    }
  }, []);
  const { lang, setLang, t } = useI18n();
  const { theme, toggleTheme } = useTheme();

  const [mode, setMode] = useState<AuthMode>(initialMode);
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

  // Account verification (15-minute OTP window) state
  const [verifyChannel, setVerifyChannel] = useState<VerificationChannel>("email");
  const [channelOptions, setChannelOptions] = useState<ChannelOptions | null>(null);
  const [pendingVerification, setPendingVerification] = useState<VerificationChallenge | null>(null);
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);
  const [otpShakeKey, setOtpShakeKey] = useState(0);
  const [resendAvailableAt, setResendAvailableAt] = useState(0);
  const [resendSecondsLeft, setResendSecondsLeft] = useState(0);
  const [liveToast, setLiveToast] = useState<string | null>(null);
  const wasInputLockedRef = useRef(false);

  // If already logged in, send straight to isolated SaaS portal (unless Passkey permission prompt is open)
  useEffect(() => {
    if (!authLoading && user && !passkeyPromptUser) {
      router.replace(portalForUser(user, explicitNext));
    }
  }, [authLoading, user, explicitNext, router, passkeyPromptUser]);

  // Restore a pending verification challenge (e.g. after accidental refresh) unless ?mode= overrides it
  useEffect(() => {
    if (urlMode) return;
    const saved = loadPendingVerification();
    if (!saved) return;
    setPendingVerification(saved);
    setEmail(saved.email);
    setMode("verify");
  }, [urlMode]);

  // Discover which verification channels are configured (email SMTP / phone SMS)
  useEffect(() => {
    if (mode !== "register") return;
    let cancelled = false;
    apiFetch<ChannelOptions>("/api/auth/verification-options")
      .then((opts) => {
        if (cancelled) return;
        setChannelOptions(opts);
        setVerifyChannel((prev) => (prev === "phone" && !opts.phone_available ? "email" : prev));
      })
      .catch(() => {
        if (!cancelled) setChannelOptions(null);
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  // Resend cooldown ticker
  useEffect(() => {
    if (!resendAvailableAt) {
      setResendSecondsLeft(0);
      return;
    }
    const tick = () => {
      setResendSecondsLeft(Math.max(0, Math.ceil((resendAvailableAt - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [resendAvailableAt]);

  const persistPendingVerification = useCallback((challenge: VerificationChallenge | null) => {
    setPendingVerification(challenge);
    try {
      if (challenge) {
        window.localStorage.setItem(PENDING_VERIFICATION_KEY, JSON.stringify(challenge));
      } else {
        window.localStorage.removeItem(PENDING_VERIFICATION_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const enterVerification = useCallback(
    (challenge: VerificationChallenge, withCooldown: boolean) => {
      persistPendingVerification(challenge);
      setEmail(challenge.email);
      setVerificationCode("");
      setVerificationError(null);
      setVerificationNotice(null);
      setOtpShakeKey((k) => k + 1);
      setMode("verify");
      setResendAvailableAt(withCooldown ? Date.now() + OTP_RESEND_COOLDOWN_SECONDS * 1000 : 0);
    },
    [persistPendingVerification]
  );

  const leaveVerification = useCallback(() => {
    persistPendingVerification(null);
    setVerificationCode("");
    setVerificationError(null);
    setVerificationNotice(null);
    setPassword("");
    setMode("login");
  }, [persistPendingVerification]);

  const verifySecondsLeft = useCountdown(mode === "verify" && pendingVerification ? pendingVerification.expires_at : null);
  const verificationExpired =
    mode === "verify" &&
    Boolean(pendingVerification) &&
    (Boolean(pendingVerification?.expired) || verifySecondsLeft === 0);

  const liveToken = pendingVerification?.live_token || "";
  const liveEmail = pendingVerification?.email || "";

  // Real-time verification updates for unauthenticated pending signups (admin unsuspend, live code events)
  useEffect(() => {
    if (mode !== "verify" || !liveEmail) return;
    let es: EventSource | null = null;
    const tokenQuery = liveToken ? `&token=${encodeURIComponent(liveToken)}` : "";
    const url = `${getApiUrl()}/api/auth/verification-stream?email=${encodeURIComponent(liveEmail)}${tokenQuery}`;
    es = new EventSource(url);

    const applyLiveChallenge = (ev: MessageEvent, announce: boolean) => {
      try {
        const parsed = JSON.parse(ev.data) as { data?: VerificationChallenge };
        const d = parsed?.data;
        if (!d || !d.email || !d.expires_at || !d.channel) return;
        persistPendingVerification(d);
        setEmail(d.email);
        setVerificationError(null);
        if (announce) {
          setVerificationCode("");
          setResendAvailableAt(0);
          setOtpShakeKey((k) => k + 1);
          const msg =
            d.channel === "email"
              ? `Account unsuspended — a new verification code was sent to ${d.destination_masked}.`
              : `Account unsuspended — a new 6-digit code was sent to ${d.destination_masked}.`;
          setVerificationNotice(msg);
          setLiveToast(msg);
          try {
            playChime();
          } catch {
            // audio may be blocked by the browser
          }
        }
      } catch {
        // ignore malformed stream frames
      }
    };

    const onState = (ev: Event) => applyLiveChallenge(ev as MessageEvent, false);
    const onReopened = (ev: Event) => applyLiveChallenge(ev as MessageEvent, true);
    const onUpdated = (ev: Event) => applyLiveChallenge(ev as MessageEvent, true);
    es.addEventListener("verification_state", onState);
    es.addEventListener("account_verification_reopened", onReopened);
    es.addEventListener("verification_updated", onUpdated);

    return () => {
      es?.removeEventListener("verification_state", onState);
      es?.removeEventListener("account_verification_reopened", onReopened);
      es?.removeEventListener("verification_updated", onUpdated);
      es?.close();
    };
  }, [mode, liveEmail, liveToken, persistPendingVerification]);

  // Live toast auto-dismiss
  useEffect(() => {
    if (!liveToast) return;
    const id = window.setTimeout(() => setLiveToast(null), 6500);
    return () => window.clearTimeout(id);
  }, [liveToast]);

  // 60-second OTP input unlock after admin unsuspend
  const reopenInputCountdown = useCountdown(
    mode === "verify" && pendingVerification?.reopened && pendingVerification?.input_available_at
      ? pendingVerification.input_available_at
      : null
  );
  const reopenLockSeconds =
    mode === "verify" && pendingVerification?.reopened && pendingVerification?.input_available_at
      ? (reopenInputCountdown ?? secondsUntil(pendingVerification.input_available_at))
      : 0;
  const inputLocked = !verificationExpired && reopenLockSeconds > 0;

  useEffect(() => {
    if (mode !== "verify" || !pendingVerification) {
      wasInputLockedRef.current = false;
      return;
    }
    if (inputLocked) {
      wasInputLockedRef.current = true;
      return;
    }
    if (wasInputLockedRef.current && !verificationExpired) {
      wasInputLockedRef.current = false;
      const msg =
        lang === "sw"
          ? "Sasa unaweza kuweka msimbo wako wa OTP — uingize msimbo wa tarakimu 6."
          : "OTP input unlocked — enter your 6-digit verification code now.";
      setVerificationNotice(msg);
      setLiveToast(msg);
      try {
        playChime();
      } catch {
        // audio may be blocked by the browser
      }
    }
  }, [mode, pendingVerification, inputLocked, verificationExpired, lang]);

  const handleVerify = async (codeArg?: string) => {
    if (!pendingVerification || busy || verificationExpired) return;
    const code = (codeArg ?? verificationCode).replace(/\D/g, "").slice(0, 6);
    if (code.length !== 6) return;
    setBusy(true);
    setVerificationError(null);
    setVerificationNotice(null);
    try {
      const verified = await verifyAccount(pendingVerification.email, code, rememberMe);
      persistPendingVerification(null);
      if (rememberMe && passkeySupported && !getSavedPasskeyHint()) {
        setPasskeyPromptUser(verified);
      } else {
        router.replace(portalForUser(verified, explicitNext));
      }
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      const message = err instanceof Error ? err.message : "Verification failed. Please try again.";
      if (status === 410) {
        persistPendingVerification({ ...pendingVerification, expired: true });
      } else {
        setVerificationError(message);
        setVerificationCode("");
        setOtpShakeKey((k) => k + 1);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (!pendingVerification || busy || verificationExpired || resendSecondsLeft > 0) return;
    setBusy(true);
    setVerificationError(null);
    setVerificationNotice(null);
    try {
      const renewed = await apiFetch<VerificationChallenge>("/api/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email: pendingVerification.email }),
      });
      enterVerification(renewed, true);
      if (renewed.delivery_accepted) {
        setVerificationNotice(
          renewed.channel === "email"
            ? `A new verification email was sent to ${renewed.destination_masked}.`
            : `A new 6-digit code was sent to ${renewed.destination_masked}.`
        );
      }
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      const message = err instanceof Error ? err.message : "Could not resend the code.";
      if (status === 410) {
        persistPendingVerification({ ...pendingVerification, expired: true });
      } else {
        setVerificationError(message);
        if (status === 429) {
          setResendAvailableAt(Date.now() + OTP_RESEND_COOLDOWN_SECONDS * 1000);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);
    setBusy(true);
    try {
      if (mode === "login") {
        const result = await login(email.trim(), password, rememberMe);
        if (isVerificationChallenge(result)) {
          enterVerification(result, false);
          return;
        }
        const hint = getSavedPasskeyHint();
        if (rememberMe && passkeySupported && (!hint || hint.email !== result.email.toLowerCase())) {
          setPasskeyPromptUser(result);
        } else {
          router.replace(portalForUser(result, explicitNext));
        }
      } else if (mode === "register") {
        if (verifyChannel === "phone" && !phone.trim()) {
          throw new Error("Enter your phone number to receive the verification code by SMS.");
        }
        const isOwner = registerRole === "owner";
        const created = await register({
          full_name: fullName,
          email: email.trim(),
          password,
          phone: phone.trim() || undefined,
          verification_channel: verifyChannel,
          account_type: registerRole === "driver" ? "driver" : isOwner ? "business" : "individual",
          business_name: isOwner ? businessName.trim() || `${fullName.trim()} Fleet` : undefined,
          tin_number: isOwner && tinNumber.trim() ? tinNumber.trim() : undefined,
          city,
          preferred_language: lang,
        });
        setPassword("");
        enterVerification(created, true);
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

      <AnimatePresence>
        {liveToast && (
          <motion.div
            initial={{ opacity: 0, y: -18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.97 }}
            className="fixed left-1/2 top-4 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-emerald-300/80 bg-white/95 px-4 py-3 text-xs font-semibold text-emerald-900 shadow-xl backdrop-blur-md dark:border-emerald-700/70 dark:bg-zinc-900/95 dark:text-emerald-200"
            role="status"
            aria-live="polite"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0">{liveToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Header: Logo left, verification countdown center, minimal controls right */}
      <header className="relative z-10 px-5 py-4 sm:px-8">
        <div className="flex items-center justify-between gap-3 sm:grid sm:grid-cols-[1fr_auto_1fr]">
          <Link href="/" className="group inline-flex items-center gap-2.5 justify-self-start">
            <img
              src="/logo.jpg"
              alt="MyRydeLink"
              className="h-9 w-9 rounded-xl object-cover shadow-sm ring-1 ring-black/10 transition-transform duration-200 group-hover:scale-105 dark:ring-white/15"
            />
            <div className="leading-none">
              <span className="font-display text-lg font-bold tracking-[-0.03em] text-[#0A0A0A] dark:text-white">
                MyRydeLink
              </span>
              <span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.2em] text-neutral-500 dark:text-zinc-400">
                Drive · Ride · Rent
              </span>
            </div>
          </Link>

          {mode === "verify" && pendingVerification ? (
            <div className="order-3 flex basis-full justify-center sm:order-none sm:basis-auto">
              <VerifyCountdownBadge
                expiresAt={pendingVerification.expires_at}
                expired={verificationExpired}
              />
            </div>
          ) : (
            <span className="hidden sm:block" aria-hidden="true" />
          )}

          <div className="order-2 flex items-center gap-2 justify-self-end sm:order-none">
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
        </div>
      </header>

      {/* Centered Clean Card */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-3">
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
          className={`w-full overflow-hidden rounded-2xl border border-neutral-200/90 bg-white/95 shadow-[0_20px_50px_rgba(0,0,0,0.08)] backdrop-blur dark:border-zinc-800/90 dark:bg-[#111113]/95 dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)] ${mode === "register" || mode === "verify" ? "max-w-[460px]" : "max-w-[410px]"
            }`}
        >
          {/* Crisp MyRydeLink Monochrome-to-Amber Accent Strip */}
          <div className="h-1 w-full bg-gradient-to-r from-[#0A0A0A] via-neutral-600 to-amber-500/80 dark:from-white dark:via-zinc-400 dark:to-amber-400/80" />

          <div className="px-7 py-7 sm:px-9 sm:py-8">
            {/* Alerts */}
            {sessionTimedOut && mode !== "verify" && (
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
                    : mode === "verify"
                      ? lang === "sw"
                        ? pendingVerification?.channel === "email"
                          ? "Thibitisha barua pepe"
                          : "Thibitisha akaunti"
                        : pendingVerification?.channel === "email"
                          ? "Verify your email"
                          : "Verify your account"
                      : mode === "forgot"
                        ? "Forgot password"
                        : "New password"}
              </h1>
              <p className="mt-1.5 text-xs font-medium text-neutral-500 dark:text-zinc-400">
                {mode === "login"
                  ? lang === "sw"
                    ? "Ingia kuendelea na MyRydeLink"
                    : "Sign in to continue to MyRydeLink"
                  : mode === "register"
                    ? lang === "sw"
                      ? "Fungua akaunti yako ya MyRydeLink"
                      : "Sign up to continue"
                    : mode === "verify"
                      ? lang === "sw"
                        ? pendingVerification?.channel === "email"
                          ? "Bofya kiungo tulichokutumia barua pepe, au weka msimbo wa tarakimu 6 kabla muda haujaisha"
                          : "Weka msimbo wa tarakimu 6 uliotumwa kwako kabla muda haujaisha"
                        : pendingVerification?.channel === "email"
                          ? "Click the link we emailed you, or enter the 6-digit code before the timer expires"
                          : "Enter the 6-digit code sent to you before the timer expires"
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
                        className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-semibold transition-all cursor-pointer ${active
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

            {mode === "verify" && pendingVerification ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleVerify();
                }}
                className="mt-6 space-y-5"
              >
                {verificationExpired ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 dark:border-rose-900/70 dark:bg-rose-950/40">
                      <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white">
                          <ShieldAlert className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <h2 className="font-display text-base font-semibold text-rose-900 dark:text-rose-100">
                            {lang === "sw" ? "Akaunti imesimamishwa" : "Account suspended"}
                          </h2>
                          <p className="mt-1 text-xs leading-relaxed text-rose-800/90 dark:text-rose-200/85">
                            {lang === "sw"
                              ? "Akaunti hii imesimamishwa. Dirisha la uthibitisho lilimalizika kabla ya msimbo kuthibitishwa, au msimbo usio sahihi uliingizwa mara nyingi. Kwa usalama wako, ni huduma kwa wateja ya MyRydeLink pekee inayoweza kuiwasha tena."
                              : "This account is suspended. The verification window ended before the code was confirmed, or too many incorrect codes were entered. For your security, only MyRydeLink customer support can reactivate it."}
                          </p>
                          <p className="mt-2 inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-white/70 px-2.5 py-1 font-mono text-[11px] font-semibold text-rose-900 dark:bg-rose-950/60 dark:text-rose-100">
                            <Mail className="h-3 w-3 shrink-0" />
                            <span className="truncate">{pendingVerification.email}</span>
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() =>
                          openSupportAssistant({
                            email: pendingVerification.email,
                            message: `My MyRydeLink account (${pendingVerification.email}) is suspended because the verification OTP code was not entered within the verification window. I need customer support to unsuspend my verification and help me request a new OTP code.`,
                          })
                        }
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0A0A0A] via-[#262629] to-[#0A0A0A] px-4 py-3 text-xs font-semibold text-white shadow-md transition-all hover:opacity-90 active:scale-[0.99] dark:from-white dark:via-zinc-200 dark:to-white dark:text-[#0A0A0A] cursor-pointer"
                      >
                        <LifeBuoy className="h-4 w-4" />
                        {lang === "sw" ? "Wasiliana na Msaada" : "Contact Customer Support"}
                      </button>
                      <a
                        href="https://wa.me/255628726374"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-3 text-xs font-semibold text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:hover:border-white"
                      >
                        <Smartphone className="h-4 w-4" />
                        WhatsApp +255 628 726 374
                      </a>
                    </div>

                    <p className="text-center text-[11px] leading-relaxed text-neutral-500 dark:text-zinc-400">
                      {lang === "sw" ? "Au tuma barua pepe kwa " : "Or email "}
                      <a
                        href="mailto:info@myrydelink.com"
                        className="font-semibold text-[#0A0A0A] underline underline-offset-2 dark:text-white"
                      >
                        info@myrydelink.com
                      </a>{" "}
                      {lang === "sw"
                        ? "ukitumia barua pepe hii ya akaunti. Msaada utathibitisha utambulisho wako na kuiwasha akaunti."
                        : "from this account email. Support will verify your identity and reactivate the account."}
                    </p>

                    <p className="text-center text-[11px] leading-relaxed text-neutral-500 dark:text-zinc-400">
                      {lang === "sw"
                        ? "Kama msaada tayari umefungua dirisha lako la uthibitisho, rudi kuingia ili kuomba msimbo mpya."
                        : "If customer support has already reopened your verification window, go back to sign in to request a new code."}
                    </p>

                    <button
                      type="button"
                      onClick={leaveVerification}
                      className="mx-auto flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      {lang === "sw" ? "Rudi kuingia" : "Back to sign in"}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-3 rounded-2xl border border-neutral-200/90 bg-neutral-50/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                        {pendingVerification.channel === "phone" ? (
                          <Smartphone className="h-4 w-4" />
                        ) : (
                          <Mail className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-500 dark:text-zinc-400">
                          {pendingVerification.code_active === false
                            ? lang === "sw"
                              ? "Dirisha la uthibitisho limefunguliwa"
                              : "Verification window reopened"
                            : pendingVerification.channel === "phone"
                              ? lang === "sw"
                                ? "Msimbo umetumwa kwenye simu"
                                : "Code sent to your phone"
                              : pendingVerification.delivery_accepted
                                ? lang === "sw"
                                  ? "Kiungo cha uthibitisho kimetumwa kwa"
                                  : "Verification link sent to your email"
                                : lang === "sw"
                                  ? "Barua pepe ya uthibitisho haijatumwa"
                                  : "Verification email not delivered"}
                        </p>
                        <p className="truncate text-sm font-semibold text-[#0A0A0A] dark:text-white">
                          {pendingVerification.destination_masked}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-neutral-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                        {pendingVerification.channel === "phone" ? "SMS" : "Email"}
                      </span>
                    </div>

                    {pendingVerification.code_active === false && (
                      <div className="rounded-2xl border border-amber-300/80 bg-amber-50 px-3.5 py-3 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100">
                        <p className="text-xs font-semibold">
                          {lang === "sw"
                            ? "Akaunti yako imefunguliwa na msaada — omba msimbo mpya"
                            : "Your account was unsuspended — request a new code"}
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-amber-900/85 dark:text-amber-200/85">
                          {lang === "sw"
                            ? "Dirisha lako jipya la dakika 2 limefunguliwa. Bofya kitufe hapa chini ili kuomba msimbo wa uthibitisho wa tarakimu 6, kisha uweke hapa chini."
                            : "A fresh 2-minute verification window is open. Tap the button below to request a new 6-digit verification code, then enter it below to activate your account."}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            void handleResend();
                          }}
                          disabled={busy || resendSecondsLeft > 0}
                          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:opacity-90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                        >
                          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                          {resendSecondsLeft > 0
                            ? lang === "sw"
                              ? `Tuma tena baada ya ${resendSecondsLeft}s`
                              : `Request new code in ${resendSecondsLeft}s`
                            : pendingVerification.channel === "email"
                              ? lang === "sw"
                                ? "Omba msimbo mpya wa uthibitisho"
                                : "Request new verification code"
                              : lang === "sw"
                                ? "Omba msimbo mpya wa OTP"
                                : "Request new OTP code"}
                        </button>
                      </div>
                    )}

                    {pendingVerification.code_active !== false &&
                      pendingVerification.channel === "email" &&
                      pendingVerification.delivery_accepted && (
                        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-3 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-100">
                          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold">
                              {lang === "sw" ? "Angalia barua pepe yako" : "Check your email inbox"}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-800/90 dark:text-emerald-200/85">
                              {lang === "sw"
                                ? "Tumetuma kiungo salama cha uthibitisho. Bofya kiungo hicho ili kuthibitisha akaunti mara moja. Kiungo hiki kinakwisha dirisha la uthibitisho likiisha na kinatumika mara moja tu. Unaweza pia kuweka msimbo wa tarakimu 6 hapa chini."
                                : "We sent a secure verification link. Click it to verify your account instantly. The link expires when the verification window ends and can be used only once. You can also enter the 6-digit code below."}
                            </p>
                          </div>
                        </div>
                      )}

                    {pendingVerification.code_active !== false && !pendingVerification.delivery_accepted && (
                      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50 px-3.5 py-3 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold">
                            {pendingVerification.channel === "email"
                              ? lang === "sw"
                                ? "Barua pepe ya uthibitisho haijawasili"
                                : "Verification email not delivered"
                              : lang === "sw"
                                ? "SMS ya uthibitisho haijawasili"
                                : "Verification SMS not delivered"}
                          </p>
                          <p className="mt-1 break-words text-[11px] leading-relaxed">
                            {pendingVerification.channel === "email"
                              ? lang === "sw"
                                ? "Hatukuweza kutuma barua pepe ya uthibitisho kwa sasa. Tafadhali jaribu tena baada ya muda mfupi, au wasiliana na timu ya msaada."
                                : "We could not send your verification email right now. Please try again in a moment, or contact customer support."
                              : lang === "sw"
                                ? "Hatukuweza kutuma SMS ya uthibitisho kwa sasa. Tafadhali jaribu tena baada ya muda mfupi, au wasiliana na timu ya msaada."
                                : "We could not send your verification SMS right now. Please try again in a moment, or contact customer support."}
                          </p>
                          <p className="mt-1.5 text-[10px] font-medium opacity-80">
                            {lang === "sw"
                              ? "Unaweza kujaribu tena kwa kitufe cha Tuma tena."
                              : "You can retry with the resend button once the timer allows."}
                          </p>
                        </div>
                      </div>
                    )}

                    {verificationNotice && (
                      <div className="flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{verificationNotice}</span>
                      </div>
                    )}

                    {inputLocked ? (
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-5 text-center dark:border-emerald-900/60 dark:bg-emerald-950/35">
                        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
                          <Clock className="h-5 w-5" />
                        </span>
                        <p className="mt-3 text-xs font-bold uppercase tracking-[0.14em] text-emerald-800 dark:text-emerald-200">
                          {lang === "sw" ? "Akaunti imefunguliwa" : "Account unsuspended"}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-emerald-900/85 dark:text-emerald-100/85">
                          {lang === "sw"
                            ? "Msimbo mpya wa uthibitisho umetumwa. Sehemu ya kuweka OTP itafunguka baada ya:"
                            : "Your new verification code has been sent. The OTP input will appear in:"}
                        </p>
                        <p
                          className="mt-2 font-mono text-4xl font-bold tabular-nums tracking-tight text-emerald-900 dark:text-emerald-100"
                          role="timer"
                          aria-live="off"
                        >
                          {formatCountdown(reopenLockSeconds)}
                        </p>
                        <div className="mx-auto mt-3 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-emerald-900/10 dark:bg-white/10">
                          <span
                            className="block h-full rounded-full bg-emerald-600 transition-[width] duration-1000 ease-linear dark:bg-emerald-400"
                            style={{
                              width: `${Math.max(0, Math.min(100, ((60 - reopenLockSeconds) / 60) * 100))}%`,
                            }}
                          />
                        </div>
                        <p className="mt-3 text-[11px] text-emerald-800/75 dark:text-emerald-200/75">
                          {lang === "sw"
                            ? "Sasisha hakuna haja — ukurasa huu unabadilika moja kwa moja."
                            : "No refresh needed — this screen updates live automatically."}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-2.5">
                          <OtpInput
                            value={verificationCode}
                            onChange={(v) => {
                              setVerificationCode(v);
                              if (verificationError) setVerificationError(null);
                            }}
                            onComplete={(code) => {
                              void handleVerify(code);
                            }}
                            disabled={busy}
                            error={Boolean(verificationError)}
                            shakeKey={otpShakeKey}
                            autoFocus
                            ariaLabel={
                              lang === "sw"
                                ? "Msimbo wa uthibitisho wa tarakimu 6"
                                : "6-digit account verification code"
                            }
                          />
                          <TimelineHint expiresAt={pendingVerification.expires_at} />
                        </div>

                        {verificationError && (
                          <p
                            role="alert"
                            className="rounded-lg bg-rose-50 px-3 py-2 text-center text-xs font-medium text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                          >
                            {verificationError}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <label className="inline-flex items-center gap-2 text-neutral-600 dark:text-zinc-400 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={rememberMe}
                              onChange={(e) => setRememberMe(e.target.checked)}
                              className="h-3.5 w-3.5 rounded border-neutral-300 accent-[#0A0A0A] dark:accent-white cursor-pointer"
                            />
                            <span>{lang === "sw" ? "Nikumbuke kwenye kifaa hiki" : "Remember me on this device"}</span>
                          </label>
                          {pendingVerification.code_active !== false && (
                            <button
                              type="button"
                              onClick={() => {
                                void handleResend();
                              }}
                              disabled={busy || resendSecondsLeft > 0}
                              className="inline-flex items-center gap-1.5 font-semibold text-[#0A0A0A] underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:text-neutral-400 disabled:no-underline dark:text-white dark:disabled:text-zinc-600 cursor-pointer"
                            >
                              <RefreshCw className={`h-3 w-3 ${busy ? "animate-spin" : ""}`} />
                              {resendSecondsLeft > 0
                                ? lang === "sw"
                                  ? `Tuma tena baada ya ${resendSecondsLeft}s`
                                  : `Resend in ${resendSecondsLeft}s`
                                : pendingVerification.channel === "email"
                                  ? lang === "sw"
                                    ? "Tuma barua pepe tena"
                                    : "Resend verification email"
                                  : lang === "sw"
                                    ? "Tuma msimbo tena"
                                    : "Resend code"}
                            </button>
                          )}
                        </div>

                        <button
                          type="submit"
                          disabled={busy || verificationCode.length !== 6}
                          className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0A0A0A] via-[#262629] to-[#0A0A0A] py-3 text-sm font-semibold text-white shadow-md shadow-black/15 transition-all hover:opacity-90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 dark:from-white dark:via-zinc-200 dark:to-white dark:text-[#0A0A0A] dark:shadow-white/10 cursor-pointer"
                        >
                          {busy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <ShieldCheck className="h-4 w-4" />
                          )}
                          {busy
                            ? lang === "sw"
                              ? "Inathibitisha..."
                              : "Verifying..."
                            : lang === "sw"
                              ? "Thibitisha na uingie"
                              : "Verify & Sign in"}
                        </button>
                      </>
                    )}

                    <p className="text-center text-[11px] text-neutral-500 dark:text-zinc-400">
                      {lang === "sw" ? "Taarifa si sahihi?" : "Wrong email or phone?"}{" "}
                      <button
                        type="button"
                        onClick={leaveVerification}
                        className="font-semibold text-[#0A0A0A] underline underline-offset-2 hover:opacity-75 dark:text-white cursor-pointer"
                      >
                        {lang === "sw" ? "Anza upya" : "Start over"}
                      </button>
                    </p>
                  </>
                )}
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {mode === "register" && (
                  <>
                    <div className="">
                      <input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={t.auth.fullName || "Full Name"}
                        aria-label={t.auth.fullName || "Full Name"}
                        className={UNDERLINE_INPUT}
                      />
                    </div>
                    <div>
                      <input
                        type="tel"
                        required={verifyChannel === "phone"}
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

                {/* 1-Tap Face ID / Fingerprint Passkey Sign-In */}
                {mode === "login" && passkeySupported && (savedPasskeyEmail || email.trim()) && (
                  <button
                    type="button"
                    disabled={busy || passkeyBusy}
                    onClick={async () => {
                      setError(null);
                      setPasskeyBusy(true);
                      try {
                        const loggedIn = await loginWithPasskey(
                          email.trim() || savedPasskeyEmail || undefined,
                          rememberMe
                        );
                        router.replace(portalForUser(loggedIn, explicitNext));
                      } catch (err) {
                        setError(
                          err instanceof Error ? err.message : "Face ID / Fingerprint sign-in failed."
                        );
                      } finally {
                        setPasskeyBusy(false);
                      }
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white py-2.5 text-xs font-semibold text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] hover:bg-neutral-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:hover:border-white cursor-pointer"
                  >
                    {passkeyBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Fingerprint className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {lang === "sw"
                      ? "Ingia kwa Alama ya Kidole / Uso (Passkey)"
                      : "Sign in with Face ID / Fingerprint"}
                  </button>
                )}

                {/* Remember me & Forgot password row */}
                {(mode === "login" || mode === "register") && (
                  <div className="flex items-center justify-between pt-0.5 text-xs">
                    <label
                      className="inline-flex items-center gap-2 text-neutral-600 dark:text-zinc-400 cursor-pointer select-none"
                      title="Keeps you signed in automatically on this device for 30 days"
                    >
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-neutral-300 accent-[#0A0A0A] dark:accent-white cursor-pointer"
                      />
                      <span>{lang === "sw" ? "Nikumbuke " : "Remember me "}</span>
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
            )}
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
          ) : mode === "verify" ? (
            <span className="inline-flex items-center gap-1.5">
              <LifeBuoy className="h-3.5 w-3.5" />
              {lang === "sw" ? "Unahitaji msaada?" : "Need help?"}{" "}
              <button
                type="button"
                onClick={() =>
                  openSupportAssistant({
                    email: pendingVerification?.email,
                    message: pendingVerification
                      ? `My MyRydeLink account (${pendingVerification.email}) needs verification support. Please help me get connected with a customer support agent.`
                      : "I need help with account verification.",
                  })
                }
                className="font-semibold text-[#0A0A0A] underline underline-offset-2 hover:opacity-75 dark:text-white cursor-pointer"
              >
                {lang === "sw" ? "Wasiliana na msaada" : "Contact support"}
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
        © {new Date().getFullYear()} MyRydeLink Mobility Tanzania
      </footer>

      {/* Remember-Me Permission Modal: Save Face ID / Fingerprint Passkey */}
      {passkeyPromptUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111113]">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                <Fingerprint className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-[#0A0A0A] dark:text-white">
                  {lang === "sw"
                    ? "Hifadhi Kifaa kwa Alama ya Kidole / Uso?"
                    : "Save Passkey (Face ID / Fingerprint)?"}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                  {lang === "sw"
                    ? "Ulichagua Nikumbuke. Ruhusu MyRydeLink kuhifadhi Passkey salama kwenye kifaa hiki ili uweze kuingia haraka kwa alama ya kidole au uso mara nyingine."
                    : "You selected Remember Me. Allow MyRydeLink to save a secure Passkey on this device so next time you can sign in instantly with Face ID or Fingerprint."}
                </p>
              </div>
            </div>

            {error && (
              <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
                {error}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={passkeyBusy}
                onClick={() => {
                  const target = passkeyPromptUser;
                  setPasskeyPromptUser(null);
                  router.replace(portalForUser(target, explicitNext));
                }}
                className="rounded-xl border border-neutral-200 px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {lang === "sw" ? "Si sasa" : "Not Now"}
              </button>
              <button
                type="button"
                disabled={passkeyBusy}
                onClick={async () => {
                  const target = passkeyPromptUser;
                  const tok = authToken || window.localStorage.getItem("rovanta_token") || "";
                  if (!tok) {
                    setPasskeyPromptUser(null);
                    router.replace(portalForUser(target, explicitNext));
                    return;
                  }
                  setPasskeyBusy(true);
                  setError(null);
                  try {
                    await registerDevicePasskey(tok, target.email);
                    setSavedPasskeyEmail(target.email);
                    setPasskeyPromptUser(null);
                    router.replace(portalForUser(target, explicitNext));
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Could not save Passkey on this device.");
                  } finally {
                    setPasskeyBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-white hover:opacity-85 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                {passkeyBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Fingerprint className="h-3.5 w-3.5" />}
                {lang === "sw" ? "Ruhusu & Hifadhi" : "Allow & Save"}
              </button>
            </div>
          </div>
        </div>
      )}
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
