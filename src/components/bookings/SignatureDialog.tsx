"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Eraser,
  FileSignature,
  Fingerprint,
  KeyRound,
  Loader2,
  Mail,
  PenTool,
  ShieldCheck,
  X,
} from "lucide-react";
import { apiFetch, Booking } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface SignatureDialogProps {
  booking: Booking | null;
  signerRole: "owner" | "renter";
  onClose: () => void;
  onSigned: (updated: Booking) => void;
}

type SignMode = "otp_canvas" | "passkey" | "otp";

export function SignatureDialog({
  booking,
  signerRole,
  onClose,
  onSigned,
}: SignatureDialogProps) {
  const { user, token } = useAuth();
  const [mode, setMode] = useState<SignMode>("otp_canvas");
  const [legalName, setLegalName] = useState("");
  const [consent, setConsent] = useState(true);

  // Canvas drawing state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  // OTP state
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [otpEmailSent, setOtpEmailSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);

  // Passkey / Biometrics state
  const [passkeyVerified, setPasskeyVerified] = useState(false);
  const [passkeyAssertion, setPasskeyAssertion] = useState<string | null>(null);
  const [biometricBusy, setBiometricBusy] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastInitKeyRef = useRef<string | null>(null);
  const lastCanvasElRef = useRef<HTMLCanvasElement | null>(null);
  const bookingId = booking?.id || null;

  // Reset form ONLY when opening for a new booking (NEVER on background booking/user refresh!)
  useEffect(() => {
    if (!bookingId || !user) {
      lastInitKeyRef.current = null;
      lastCanvasElRef.current = null;
      return;
    }
    const key = `${bookingId}:${signerRole}`;
    if (lastInitKeyRef.current === key) return;
    lastInitKeyRef.current = key;
    setLegalName(signerRole === "owner" ? user.business_name || user.full_name : user.full_name);
    setConsent(true);
    setHasDrawn(false);
    setOtpSentTo(null);
    setOtpEmailSent(false);
    setDemoOtp(null);
    setOtpInput("");
    setPasskeyVerified(false);
    setPasskeyAssertion(null);
    setError(null);
  }, [bookingId, signerRole, user]);

  // Initialize crisp retina canvas ONLY when a fresh DOM canvas mounts (never wipes strokes on re-render!)
  useEffect(() => {
    if (!bookingId || (mode !== "otp_canvas" && mode !== "passkey")) {
      lastCanvasElRef.current = null;
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || lastCanvasElRef.current === canvas) return;
    lastCanvasElRef.current = canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(300, rect.width) * dpr;
    canvas.height = 140 * dpr;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = "#0A0A0A";
    }
  }, [bookingId, mode]);

  if (!booking || !user) return null;

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setHasDrawn(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endDraw = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const handleSendOtp = async () => {
    if (!token) return;
    setSendingOtp(true);
    setError(null);
    try {
      const res = await apiFetch<{
        sent_to: string;
        email_sent?: boolean;
        email_error?: string | null;
        demo_otp?: string | null;
      }>(
        `/api/bookings/${booking.id}/sign-otp`,
        { method: "POST" },
        token
      );
      setOtpSentTo(res.sent_to);
      setOtpEmailSent(Boolean(res.email_sent));
      setDemoOtp(res.demo_otp || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send verification OTP");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleBiometricPasskey = async () => {
    setError(null);
    setBiometricBusy(true);
    try {
      if (
        typeof window === "undefined" ||
        !window.isSecureContext ||
        !window.PublicKeyCredential ||
        !navigator.credentials?.create
      ) {
        throw new Error(
          "Face ID / Fingerprint / Windows Hello Passkey requires HTTPS or localhost. On plain HTTP LAN, use the Draw & Email OTP tab."
        );
      }

      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const userIdBytes = new TextEncoder().encode(user.id.slice(0, 32));

      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: "MyRydeLink Mobility Tanzania" },
          user: {
            id: userIdBytes,
            name: user.email,
            displayName: legalName || user.full_name,
          },
          pubKeyCredParams: [
            { type: "public-key", alg: -7 },
            { type: "public-key", alg: -257 },
          ],
          authenticatorSelection: {
            authenticatorAttachment: "platform",
            userVerification: "required",
          },
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;

      if (!cred) throw new Error("Biometric verification cancelled");
      setPasskeyVerified(true);
      setPasskeyAssertion(cred.id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Biometric/Passkey check was cancelled. You can sign using Draw & Email OTP."
      );
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleConfirmSign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);

    if (!consent) {
      setError("Please accept the electronic signing consent checkbox.");
      return;
    }
    if (legalName.trim().length < 2) {
      setError("Please enter your full legal name.");
      return;
    }
    if (mode === "otp_canvas" && !hasDrawn) {
      setError("Please write your handwritten signature on the pad.");
      return;
    }
    if ((mode === "otp_canvas" || mode === "otp") && otpInput.trim().length !== 6) {
      setError("Please enter the 6-digit verification OTP sent to your email address.");
      return;
    }
    if (mode === "passkey" && !passkeyVerified) {
      setError("Please verify with Face ID, Fingerprint, or Windows Hello first.");
      return;
    }

    const signatureData =
      hasDrawn && canvasRef.current ? canvasRef.current.toDataURL("image/png") : undefined;

    setSubmitting(true);
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${booking.id}/sign`,
        {
          method: "POST",
          body: JSON.stringify({
            legal_name: legalName.trim(),
            consent_accepted: true,
            method: mode,
            signature_data: signatureData,
            otp_code: mode === "passkey" ? undefined : otpInput.trim(),
            passkey_assertion: passkeyAssertion || undefined,
          }),
        },
        token
      );
      onSigned(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record digital signature");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 backdrop-blur-md sm:p-4">
        <motion.form
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.97 }}
          onSubmit={handleConfirmSign}
          className="rv-surface flex max-h-[82dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl sm:max-h-[88vh] sm:rounded-3xl"
        >
          {/* Header */}
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-200 px-4 py-3 dark:border-zinc-800 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                <FileSignature className="h-3.5 w-3.5" /> Cryptographic Electronic Signature
              </p>
              <h2 className="mt-0.5 truncate font-display text-sm font-bold sm:text-lg">
                Sign Rental Agreement · <span className="font-mono">{booking.booking_ref}</span>
              </h2>
              <p className="truncate text-[11px] text-neutral-500 sm:text-xs">
                {booking.vehicle_title} ({booking.start_date} → {booking.end_date})
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-3.5 sm:space-y-4 sm:px-6 sm:py-4">
            {/* Agreement summary box */}
            {booking.custom_agreement_text && (
              <div className="max-h-36 overflow-y-auto whitespace-pre-line rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 font-mono text-[11px] leading-relaxed text-neutral-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                {booking.custom_agreement_text}
              </div>
            )}

            {/* Signing Method Selector */}
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Choose Verification &amp; Signing Method
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "otp_canvas", label: "Draw + OTP", icon: PenTool },
                    { id: "passkey", label: "Face ID / Touch", icon: Fingerprint },
                    { id: "otp", label: "Email OTP", icon: Mail },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setMode(id);
                      setError(null);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-[11px] font-semibold transition-all cursor-pointer sm:flex-row sm:gap-2 ${
                      mode === id
                        ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                        : "border-neutral-200 bg-neutral-50 text-neutral-600 hover:border-neutral-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Handwritten Signature Pad (Phone Finger Touch & PC Mouse) */}
            {(mode === "otp_canvas" || mode === "passkey") && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                    Write your signature {mode === "passkey" ? "(optional visual stamp)" : "*"}
                  </span>
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
                  >
                    <Eraser className="h-3 w-3" /> Clear pad
                  </button>
                </div>
                <div className="relative overflow-hidden rounded-2xl border-2 border-dashed border-neutral-300 bg-white dark:border-zinc-700">
                  <canvas
                    ref={canvasRef}
                    onPointerDown={startDraw}
                    onPointerMove={moveDraw}
                    onPointerUp={endDraw}
                    onPointerCancel={endDraw}
                    className="h-[140px] w-full touch-none cursor-crosshair"
                  />
                  {!hasDrawn && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-neutral-400">
                      Sign here with your finger (phone) or mouse (PC)
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Biometric / Passkey Verification Box */}
            {mode === "passkey" && (
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                      <Fingerprint className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold">Face ID / Fingerprint / Windows Hello</p>
                      <p className="text-[11px] text-neutral-500">
                        WebAuthn/FIDO2 hardware verification without storing biometric templates.
                      </p>
                    </div>
                  </div>
                  {passkeyVerified ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" /> Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={biometricBusy}
                      onClick={handleBiometricPasskey}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      {biometricBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Fingerprint className="h-3.5 w-3.5" />}
                      Verify Biometrics
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Email OTP Verification Box */}
            {(mode === "otp_canvas" || mode === "otp") && (
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold">Email OTP Verification</p>
                    <p className="text-[11px] text-neutral-500">
                      {otpSentTo
                        ? otpEmailSent
                          ? `6-digit verification code emailed to ${otpSentTo} via MyRydeLink Email. Check your Inbox (or Spam).`
                          : `6-digit verification code generated for ${otpSentTo}.`
                        : `Send a 6-digit verification code to ${user.email}.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={sendingOtp}
                    onClick={handleSendOtp}
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-white cursor-pointer"
                  >
                    {sendingOtp ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
                    {otpSentTo ? "Resend Code" : "Send 6-Digit OTP"}
                  </button>
                </div>

                {otpSentTo && otpEmailSent && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
                    <Mail className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Code sent to <strong>{otpSentTo}</strong> — enter the 6-digit code from your email below.
                    </span>
                  </div>
                )}

                {demoOtp && (
                  <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                    <span>
                      Demo account OTP: <strong className="font-mono text-sm tracking-widest">{demoOtp}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setOtpInput(demoOtp)}
                      className="rounded-full bg-[#0A0A0A] px-2.5 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      Auto-fill
                    </button>
                  </div>
                )}

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter 6-digit OTP code"
                  className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3.5 font-mono text-sm tracking-[0.25em] outline-none focus:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-white"
                />
              </div>
            )}

            {/* Legal Name + Explicit Consent */}
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Full Legal Name (Printed on Executed Contract)
                <input
                  required
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-sm outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                />
              </label>

              <label className="flex items-start gap-2.5 text-xs text-neutral-600 dark:text-zinc-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#0A0A0A]"
                />
                <span>
                  I confirm that my electronic signature and verification above are legally binding under the{" "}
                  <strong>Tanzania Electronic Transactions Act</strong>. Once both parties sign, this agreement becomes cryptographically hashed (SHA-256) and immutable.
                </span>
              </label>
            </div>

            {error && (
              <div className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                {error}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-neutral-200 px-4 py-3 dark:border-zinc-800 sm:px-6 sm:py-4">
            <span className="hidden items-center gap-1.5 text-[11px] text-neutral-500 sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              SHA-256 Document Hash Protected
            </span>
            <div className="flex w-full justify-end gap-2 sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSignature className="h-3.5 w-3.5" />}
                Execute Digital Signature
              </button>
            </div>
          </div>
        </motion.form>
      </div>
    </AnimatePresence>
  );
}
