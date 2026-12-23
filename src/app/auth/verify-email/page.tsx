"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { ApiError, apiFetch, type UserPublic, type VerificationChallenge } from "@/lib/api";

const PENDING_VERIFICATION_KEY = "rovanta_pending_verification";

type VerifyState = "verifying" | "verified" | "already_verified" | "expired" | "used" | "invalid" | "error";

function portalForUser(u: UserPublic): string {
  if (u.account_type === "admin" || u.is_admin) return "/admin";
  if (u.staff_role === "support_agent") return "/support";
  if (u.account_type === "driver") return "/driver";
  return u.account_type === "business" ? "/owner" : "/renter";
}

const INPUT_CLASS =
  "w-full border-0 border-b border-neutral-300 bg-transparent px-0.5 py-2 text-sm text-[#0A0A0A] placeholder:text-neutral-400 transition-colors focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-700 dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-white";

function VerifyEmailContent() {
  const router = useRouter();
  const params = useSearchParams();
  const token = (params.get("token") || "").trim();
  const { verifyEmailToken, loading: authLoading } = useAuth();

  const [state, setState] = useState<VerifyState>("verifying");
  const [message, setMessage] = useState("");
  const [verifiedUser, setVerifiedUser] = useState<UserPublic | null>(null);
  const [resendEmail, setResendEmail] = useState("");
  const [resendBusy, setResendBusy] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (authLoading || startedRef.current) return;
    startedRef.current = true;

    if (!token) {
      setState("invalid");
      setMessage("This verification link is missing its secure token. Request a new verification email below.");
      return;
    }

    void (async () => {
      try {
        const verified = await verifyEmailToken(token, true);
        try {
          window.localStorage.removeItem(PENDING_VERIFICATION_KEY);
        } catch {
          // ignore storage errors
        }
        setVerifiedUser(verified);
        setMessage("Your email address has been verified. You are now signed in.");
        setState("verified");
      } catch (err) {
        const status = err instanceof ApiError ? err.status : 0;
        const detail = err instanceof Error ? err.message : "We could not verify your email address.";
        setMessage(detail);
        if (status === 410) {
          setState("expired");
        } else if (status === 409) {
          setState(detail.toLowerCase().includes("already verified") ? "already_verified" : "used");
        } else if (status === 400) {
          setState("invalid");
        } else {
          setState("error");
        }
      }
    })();
  }, [authLoading, token, verifyEmailToken]);

  useEffect(() => {
    if (state !== "verified" || !verifiedUser) return;
    const destination = portalForUser(verifiedUser);
    const timer = window.setTimeout(() => router.replace(destination), 1800);
    return () => window.clearTimeout(timer);
  }, [state, verifiedUser, router]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resendBusy) return;
    const email = resendEmail.trim();
    if (!email) return;
    setResendBusy(true);
    setResendNotice(null);
    setResendError(null);
    try {
      const renewed = await apiFetch<VerificationChallenge>("/api/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (renewed.delivery_accepted) {
        setResendNotice(
          `A new verification email was sent to ${renewed.destination_masked}. Check your inbox — the link expires in 15 minutes and can be used once.`
        );
      } else {
        setResendError(
          "We could not send the verification email right now. Please try again in a moment, or contact MyRydeLink support."
        );
      }
    } catch (err) {
      setResendError(err instanceof Error ? err.message : "Could not resend the verification email.");
    } finally {
      setResendBusy(false);
    }
  };

  const showResend = state === "expired" || state === "used" || state === "invalid";
  const title =
    state === "verified"
      ? "Email verified"
      : state === "already_verified"
      ? "Account already verified"
      : state === "verifying"
      ? "Verifying your email"
      : state === "expired"
      ? "Verification link expired"
      : state === "used"
      ? "Link already used"
      : state === "invalid"
      ? "Invalid verification link"
      : "Verification failed";

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-gradient-to-br from-[#FAFAFA] via-white to-neutral-100 text-[#0A0A0A] dark:from-[#09090B] dark:via-[#0E0E11] dark:to-[#131316] dark:text-[#FAFAFA]">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-neutral-300/35 blur-3xl dark:bg-zinc-700/20" />
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-amber-400/10 blur-3xl dark:bg-amber-500/10" />
      </div>

      <header className="relative z-10 px-5 py-4 sm:px-8">
        <Link href="/" className="group inline-flex items-center gap-2.5">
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
      </header>

      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
          className="w-full max-w-[460px] overflow-hidden rounded-2xl border border-neutral-200/90 bg-white/95 shadow-[0_20px_50px_rgba(0,0,0,0.08)] backdrop-blur dark:border-zinc-800/90 dark:bg-[#111113]/95 dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
        >
          <div className="h-1 w-full bg-gradient-to-r from-[#0A0A0A] via-neutral-600 to-amber-500/80 dark:from-white dark:via-zinc-400 dark:to-amber-400/80" />
          <div className="px-7 py-8 sm:px-9">
            <div className="text-center">
              <div
                className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
                  state === "verified" || state === "already_verified"
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : state === "verifying"
                    ? "bg-neutral-900 text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                }`}
              >
                {state === "verifying" ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : state === "verified" || state === "already_verified" ? (
                  <ShieldCheck className="h-6 w-6" />
                ) : state === "expired" ? (
                  <Clock3 className="h-6 w-6" />
                ) : (
                  <AlertTriangle className="h-6 w-6" />
                )}
              </div>
              <h1 className="mt-4 font-display text-2xl font-semibold tracking-[-0.03em] text-[#0A0A0A] dark:text-white">
                {title}
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-neutral-500 dark:text-zinc-400">
                {state === "verifying"
                  ? "Please wait while we validate your secure verification link."
                  : state === "verified"
                  ? "Your email is confirmed and your MyRydeLink account is active."
                  : message}
              </p>
            </div>

            {state === "verified" && verifiedUser && (
              <div className="mt-6 space-y-4">
                <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-3 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-100">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="min-w-0 text-[11px] leading-relaxed">
                    <p className="text-xs font-semibold">Account verified</p>
                    <p className="mt-0.5 break-words">
                      Signed in as <span className="font-semibold">{verifiedUser.email}</span>. Redirecting to your portal…
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => router.replace(portalForUser(verifiedUser))}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0A0A0A] via-[#262629] to-[#0A0A0A] py-3 text-sm font-semibold text-white shadow-md transition-all hover:opacity-90 active:scale-[0.99] dark:from-white dark:via-zinc-200 dark:to-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  {state === "verified" && <Loader2 className="h-4 w-4 animate-spin" />}
                  Continue to MyRydeLink
                </button>
              </div>
            )}

            {state === "verifying" && (
              <div className="mt-6">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-zinc-800">
                  <div className="h-full w-1/2 animate-pulse rounded-full bg-[#0A0A0A] dark:bg-white" />
                </div>
              </div>
            )}

            {state === "already_verified" && (
              <div className="mt-6 space-y-3">
                <Link
                  href="/auth"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0A0A0A] via-[#262629] to-[#0A0A0A] py-3 text-sm font-semibold text-white shadow-md transition-all hover:opacity-90 dark:from-white dark:via-zinc-200 dark:to-white dark:text-[#0A0A0A]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Go to sign in
                </Link>
              </div>
            )}

            {state === "error" && (
              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0A0A0A] via-[#262629] to-[#0A0A0A] py-3 text-sm font-semibold text-white shadow-md transition-all hover:opacity-90 dark:from-white dark:via-zinc-200 dark:to-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  Try again
                </button>
                <Link
                  href="/auth"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white py-3 text-xs font-semibold text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:hover:border-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to sign in
                </Link>
              </div>
            )}

            {showResend && (
              <div className="mt-6 space-y-4">
                <div className="rounded-2xl border border-neutral-200/90 bg-neutral-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div className="flex items-start gap-2.5">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500 dark:text-zinc-400" />
                    <div>
                      <p className="text-xs font-semibold text-[#0A0A0A] dark:text-white">
                        Request a new verification email
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500 dark:text-zinc-400">
                        Enter your account email and we will send a fresh single-use link if the 15-minute
                        verification window is still active. Resends are rate-limited.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleResend} className="mt-4 space-y-3">
                    <input
                      type="email"
                      required
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      placeholder="you@example.com"
                      aria-label="Account email"
                      className={INPUT_CLASS}
                    />
                    {resendNotice && (
                      <div className="flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{resendNotice}</span>
                      </div>
                    )}
                    {resendError && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{resendError}</span>
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={resendBusy}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-xs font-semibold text-white transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      {resendBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                      {resendBusy ? "Sending..." : "Resend verification email"}
                    </button>
                  </form>
                </div>

                <Link
                  href="/auth"
                  className="mx-auto flex items-center justify-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to sign in
                </Link>
              </div>
            )}
          </div>
        </motion.div>

        <p className="mt-5 text-center text-[11px] text-neutral-500 dark:text-zinc-400">
          Need help?{" "}
          <Link
            href="/#contact"
            className="font-semibold text-[#0A0A0A] underline underline-offset-2 hover:opacity-75 dark:text-white"
          >
            Contact MyRydeLink support
          </Link>
        </p>
      </main>

      <footer className="relative z-10 pb-3 text-center text-[10px] text-neutral-400 dark:text-zinc-600">
        © {new Date().getFullYear()} MyRydeLink Mobility Tanzania
      </footer>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-neutral-500">
          Loading...
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
