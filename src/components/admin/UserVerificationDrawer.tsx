"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ShieldCheck,
  XCircle,
  Ban,
  Clock,
  Copy,
  Check,
  Edit3,
  Save,
  UserCog,
  Mail,
  Phone,
  MapPin,
  Calendar,
  AlertTriangle,
  IdCard,
  Car,
  Building2,
  Loader2,
  KeyRound,
  Send,
  Unlock,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

export interface AdminUserRow {
  id: string;
  email: string;
  username: string;
  full_name: string;
  phone?: string | null;
  account_type: string;
  account_verified?: boolean;
  account_status?: "ACTIVE" | "SUSPENDED";
  account_verification_channel?: "email" | "phone";
  account_verification_expires_at?: string | null;
  verification_status: string;
  business_name?: string | null;
  tin_number?: string | null;
  nida_or_passport?: string | null;
  driving_licence_no?: string | null;
  city?: string | null;
  residential_address?: string | null;
  date_of_birth?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  avatar_url?: string | null;
  is_admin: boolean;
  kyc_submitted_at?: string | null;
  kyc_reviewed_at?: string | null;
  kyc_review_note?: string | null;
  vehicles_count?: number;
  bookings_count?: number;
  created_at?: string | null;
}

export interface AdminUserPatchPayload {
  verification_status?: string;
  is_admin?: boolean;
  reason?: string;
  full_name?: string;
  phone?: string;
  city?: string;
  business_name?: string;
  tin_number?: string;
  nida_or_passport?: string;
  driving_licence_no?: string;
  residential_address?: string;
  account_type?: string;
  reopen_account_verification?: boolean;
}

const CITIES = ["Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"];

const QUICK_NOTES = [
  "NIDA & Driving Licence verified successfully.",
  "NIDA / Passport number format appears invalid — please re-check and resubmit.",
  "Driving Licence number could not be validated — please update in Settings.",
  "Business TRA TIN & identity documents approved.",
];

function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function statusPillClasses(status: string): string {
  switch (status) {
    case "VERIFIED":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/25";
    case "PENDING_REVIEW":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30";
    case "REJECTED":
    case "SUSPENDED":
      return "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/25";
    case "EXPIRED":
      return "bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/25";
    default:
      return "bg-neutral-200/80 text-neutral-700 dark:bg-zinc-800 dark:text-zinc-300 border-neutral-300 dark:border-zinc-700";
  }
}

export function UserVerificationDrawer({
  targetUser,
  currentAdminId,
  token,
  onClose,
  onSavePatch,
  onNotify,
}: {
  targetUser: AdminUserRow | null;
  currentAdminId: string;
  token?: string;
  onClose: () => void;
  onSavePatch: (user: AdminUserRow, patch: AdminUserPatchPayload) => Promise<void>;
  onNotify?: (msg: string) => void;
}) {
  const [editMode, setEditMode] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [otpSending, setOtpSending] = useState(false);
  const [reopeningWindow, setReopeningWindow] = useState(false);
  const [otpResult, setOtpResult] = useState<{
    channel: "email" | "phone";
    destination_masked: string;
    expires_at: string;
    delivery_accepted: boolean;
    message: string;
  } | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);

  // Editable detail fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Dar es Salaam");
  const [accountType, setAccountType] = useState("individual");
  const [businessName, setBusinessName] = useState("");
  const [nidaDoc, setNidaDoc] = useState("");
  const [licenceDoc, setLicenceDoc] = useState("");
  const [tinDoc, setTinDoc] = useState("");
  const [address, setAddress] = useState("");

  useEffect(() => {
    if (!targetUser) return;
    setEditMode(false);
    setReviewNote(targetUser.kyc_review_note || "");
    setFullName(targetUser.full_name || "");
    setPhone(targetUser.phone || "");
    setCity(targetUser.city || "Dar es Salaam");
    setAccountType(targetUser.account_type || "individual");
    setBusinessName(targetUser.business_name || "");
    setNidaDoc(targetUser.nida_or_passport || "");
    setLicenceDoc(targetUser.driving_licence_no || "");
    setTinDoc(targetUser.tin_number || "");
    setAddress(targetUser.residential_address || "");
    setOtpResult(null);
    setOtpError(null);
  }, [targetUser]);

  const copyText = (field: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const runDecision = async (status: string, defaultReason?: string) => {
    if (!targetUser) return;
    setBusy(true);
    try {
      await onSavePatch(targetUser, {
        verification_status: status,
        reason: reviewNote.trim() || defaultReason || undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUser) return;
    setBusy(true);
    try {
      await onSavePatch(targetUser, {
        full_name: fullName.trim(),
        phone: phone.trim(),
        city,
        account_type: accountType,
        business_name: businessName.trim(),
        nida_or_passport: nidaDoc.trim(),
        driving_licence_no: licenceDoc.trim(),
        tin_number: tinDoc.trim(),
        residential_address: address.trim(),
      });
      setEditMode(false);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAdmin = async () => {
    if (!targetUser || targetUser.id === currentAdminId) return;
    setBusy(true);
    try {
      await onSavePatch(targetUser, { is_admin: !targetUser.is_admin });
    } finally {
      setBusy(false);
    }
  };

  const sendAccountOtp = async (channel: "email" | "phone") => {
    if (!targetUser || !token) return;
    setOtpSending(true);
    setOtpError(null);
    setOtpResult(null);
    try {
      const res = await apiFetch<{
        channel: "email" | "phone";
        destination_masked: string;
        expires_at: string;
        delivery_accepted: boolean;
        message: string;
      }>(
        `/api/admin/users/${targetUser.id}/resend-account-otp`,
        { method: "POST", body: JSON.stringify({ channel }) },
        token
      );
      setOtpResult(res);
      onNotify?.(
        res.delivery_accepted
          ? `Account verification OTP sent via ${channel === "phone" ? "SMS" : "email"} to ${res.destination_masked}.`
          : "Verification OTP saved, but the provider did not accept delivery."
      );
    } catch (e) {
      setOtpError(e instanceof Error ? e.message : "Could not send the verification OTP.");
    } finally {
      setOtpSending(false);
    }
  };

  const reopenVerificationWindow = async () => {
    if (!targetUser || targetUser.account_verified) return;
    setReopeningWindow(true);
    setOtpError(null);
    setOtpResult(null);
    try {
      await onSavePatch(targetUser, {
        reopen_account_verification: true,
        reason: "Account verification unsuspended; 2-minute window reopened.",
      });
      onNotify?.(
        `${targetUser.full_name} unsuspended. A fresh 2-minute window is open and a new OTP was sent live — the user's screen counts down 60s, then shows the OTP input.`
      );
    } catch (e) {
      setOtpError(e instanceof Error ? e.message : "Could not reopen the verification window.");
    } finally {
      setReopeningWindow(false);
    }
  };

  const otpExpiry = targetUser?.account_verification_expires_at
    ? new Date(targetUser.account_verification_expires_at)
    : null;
  const otpWindowOpen = Boolean(otpExpiry && otpExpiry.getTime() > Date.now());
  const hasPhone = Boolean((targetUser?.phone || "").trim());

  const fieldCls =
    "mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white";

  return (
    <AnimatePresence>
      {targetUser && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          {/* Slide-over Drawer */}
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="relative z-10 flex h-full w-full max-w-xl flex-col overflow-hidden border-l border-neutral-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#111113]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-neutral-200 px-5 py-4 dark:border-zinc-800">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0A0A0A] font-display text-sm font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                  {(targetUser.full_name || "U").slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-display text-base font-bold">
                      {targetUser.business_name || targetUser.full_name}
                    </h2>
                    {targetUser.account_verified === false && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-400">
                        <Unlock className="h-2.5 w-2.5 rotate-180" /> ACCOUNT SUSPENDED
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusPillClasses(
                        targetUser.verification_status
                      )}`}
                    >
                      {targetUser.verification_status.replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="truncate text-xs text-neutral-500">
                    {targetUser.full_name} · @{targetUser.username} ·{" "}
                    <span className="capitalize">{targetUser.account_type}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditMode((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                    editMode
                      ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                      : "border-neutral-200 hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white"
                  }`}
                >
                  <Edit3 className="h-3 w-3" />
                  {editMode ? "Viewing" : "Edit User"}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close drawer"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Identity & KYC Documents Highlight Card */}
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50/90 p-4 dark:border-zinc-800 dark:bg-zinc-900/70">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-500">
                    <IdCard className="h-4 w-4 text-emerald-500" />
                    Submitted Identity Credentials (NIDA / Licence / TIN)
                  </p>
                  {targetUser.kyc_submitted_at && (
                    <span className="flex items-center gap-1 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                      <Clock className="h-3 w-3" />
                      Submitted {formatDateTime(targetUser.kyc_submitted_at)}
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-2.5">
                  {[
                    {
                      key: "nida",
                      label: "NIDA / National ID or Passport",
                      value: targetUser.nida_or_passport,
                      icon: IdCard,
                    },
                    {
                      key: "licence",
                      label: "Driving Licence / Permit Number",
                      value: targetUser.driving_licence_no,
                      icon: Car,
                    },
                    {
                      key: "tin",
                      label: "TRA Business TIN Number",
                      value: targetUser.tin_number,
                      icon: Building2,
                    },
                  ].map((doc) => {
                    const DocIcon = doc.icon;
                    return (
                      <div
                        key={doc.key}
                        className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 dark:border-zinc-800 dark:bg-[#111113]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <DocIcon
                            className={`h-4 w-4 shrink-0 ${
                              doc.value ? "text-emerald-500" : "text-neutral-400"
                            }`}
                          />
                          <div className="min-w-0">
                            <p className="text-[10px] font-medium text-neutral-500">{doc.label}</p>
                            {doc.value ? (
                              <p className="truncate font-mono text-xs font-bold tracking-wide text-[#0A0A0A] dark:text-white">
                                {doc.value}
                              </p>
                            ) : (
                              <p className="text-xs italic text-neutral-400">Not submitted yet</p>
                            )}
                          </div>
                        </div>
                        {doc.value && (
                          <button
                            type="button"
                            onClick={() => copyText(doc.key, doc.value!)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-neutral-200 px-2 py-1 text-[10px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 cursor-pointer"
                          >
                            {copiedField === doc.key ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-500" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Copy
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Edit Details Form OR Clean Profile Overview */}
              {editMode ? (
                <form
                  onSubmit={handleSaveDetails}
                  className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <p className="font-display text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Edit User Account & Identity Details
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="text-[11px] font-semibold text-neutral-500">
                      Full Legal Name
                      <input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className={fieldCls}
                      />
                    </label>
                    <label className="text-[11px] font-semibold text-neutral-500">
                      Phone Number
                      <input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+255 7XX XXX XXX"
                        className={fieldCls}
                      />
                    </label>
                    <label className="text-[11px] font-semibold text-neutral-500">
                      City
                      <select
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className={fieldCls}
                      >
                        {CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] font-semibold text-neutral-500">
                      Account Type
                      <select
                        value={accountType}
                        onChange={(e) => setAccountType(e.target.value)}
                        className={fieldCls}
                      >
                        <option value="individual">Individual Renter</option>
                        <option value="business">Business Fleet</option>
                        <option value="driver">Professional Driver</option>
                      </select>
                    </label>
                    <label className="text-[11px] font-semibold text-neutral-500">
                      NIDA / Passport Number
                      <input
                        value={nidaDoc}
                        onChange={(e) => setNidaDoc(e.target.value)}
                        placeholder="19920415-14102-00018-22"
                        className={`${fieldCls} font-mono`}
                      />
                    </label>
                    <label className="text-[11px] font-semibold text-neutral-500">
                      Driving Licence Number
                      <input
                        value={licenceDoc}
                        onChange={(e) => setLicenceDoc(e.target.value)}
                        placeholder="TZ-DL-4001829301"
                        className={`${fieldCls} font-mono`}
                      />
                    </label>
                    <label className="text-[11px] font-semibold text-neutral-500">
                      Business Name (Optional)
                      <input
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        className={fieldCls}
                      />
                    </label>
                    <label className="text-[11px] font-semibold text-neutral-500">
                      TRA TIN Number (Optional)
                      <input
                        value={tinDoc}
                        onChange={(e) => setTinDoc(e.target.value)}
                        className={`${fieldCls} font-mono`}
                      />
                    </label>
                    <label className="text-[11px] font-semibold text-neutral-500 sm:col-span-2">
                      Residential / Business Address
                      <input
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className={fieldCls}
                      />
                    </label>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditMode(false)}
                      className="rounded-full border border-neutral-200 px-4 py-1.5 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                      Save User Details
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-1 gap-3 rounded-2xl border border-neutral-200 p-4 text-xs sm:grid-cols-2 dark:border-zinc-800">
                  <div className="flex items-start gap-2">
                    <Mail className="mt-0.5 h-3.5 w-3.5 text-neutral-400" />
                    <div className="min-w-0">
                      <p className="text-[10px] text-neutral-500">Email</p>
                      <p className="truncate font-semibold">{targetUser.email}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Phone className="mt-0.5 h-3.5 w-3.5 text-neutral-400" />
                    <div>
                      <p className="text-[10px] text-neutral-500">Phone</p>
                      <p className="font-semibold">{targetUser.phone || "Not provided"}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 text-neutral-400" />
                    <div>
                      <p className="text-[10px] text-neutral-500">City & Address</p>
                      <p className="font-semibold">{targetUser.city || "Tanzania"}</p>
                      {targetUser.residential_address && (
                        <p className="text-[11px] text-neutral-500">{targetUser.residential_address}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Calendar className="mt-0.5 h-3.5 w-3.5 text-neutral-400" />
                    <div>
                      <p className="text-[10px] text-neutral-500">Joined / Last Reviewed</p>
                      <p className="font-semibold">{formatDateTime(targetUser.created_at)}</p>
                      {targetUser.kyc_reviewed_at && (
                        <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
                          Reviewed: {formatDateTime(targetUser.kyc_reviewed_at)}
                        </p>
                      )}
                    </div>
                  </div>
                  {(targetUser.emergency_contact_name || targetUser.emergency_contact_phone) && (
                    <div className="sm:col-span-2 rounded-xl bg-neutral-50 px-3 py-2 dark:bg-zinc-900">
                      <p className="text-[10px] text-neutral-500">Emergency Contact</p>
                      <p className="font-semibold">
                        {targetUser.emergency_contact_name || "—"}{" "}
                        {targetUser.emergency_contact_phone && `· ${targetUser.emergency_contact_phone}`}
                      </p>
                    </div>
                  )}
                  <div className="sm:col-span-2 flex items-center justify-between border-t border-neutral-100 pt-2.5 text-[11px] text-neutral-500 dark:border-zinc-800">
                    <span>
                      Activity: <strong className="text-[#0A0A0A] dark:text-white">{targetUser.vehicles_count ?? 0}</strong> cars ·{" "}
                      <strong className="text-[#0A0A0A] dark:text-white">{targetUser.bookings_count ?? 0}</strong> bookings
                    </span>
                    {targetUser.id !== currentAdminId && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleToggleAdmin}
                        className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-2.5 py-1 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 cursor-pointer"
                      >
                        <UserCog className="h-3 w-3" />
                        {targetUser.is_admin ? "Revoke Admin" : "Grant Admin"}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Real-Time Verification Decision Box */}
              <div className="rounded-2xl border-2 border-[#0A0A0A]/15 bg-white p-4 dark:border-white/15 dark:bg-zinc-950/60">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 font-display text-sm font-semibold">
                    <ShieldCheck className="h-4 w-4 text-emerald-500" />
                    Real-Time KYC Verification Decision
                  </h3>
                  <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Syncs live to user
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-neutral-500">
                  Approving or rejecting immediately updates the user&apos;s account status, notification inbox, and portal badge in real time.
                </p>

                <label className="mt-3 block text-[11px] font-semibold text-neutral-600 dark:text-zinc-300">
                  Admin Verification Note / Rejection Reason
                  <textarea
                    rows={2}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Optional note for approval, or clear reason if rejecting NIDA / Driving Licence..."
                    className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                  />
                </label>

                {/* Quick Note Presets */}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_NOTES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setReviewNote(preset)}
                      className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[10px] text-neutral-600 hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-white dark:hover:text-white cursor-pointer"
                    >
                      {preset.slice(0, 38)}…
                    </button>
                  ))}
                </div>

                {/* Primary Decision Buttons */}
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runDecision("VERIFIED", "NIDA / Driving Licence verified by Platform Admin.")
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    Approve & Verify User
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runDecision(
                        "REJECTED",
                        "Submitted NIDA or Driving Licence could not be verified. Please correct and resubmit."
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300 cursor-pointer"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject & Request Fix
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-zinc-800">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runDecision("PENDING_REVIEW", "Moved back to Admin KYC verification queue.")
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-amber-300 px-3 py-1 text-[11px] font-semibold text-amber-700 dark:border-amber-900 dark:text-amber-400 cursor-pointer"
                  >
                    <Clock className="h-3 w-3" /> Mark Pending Review
                  </button>

                  {targetUser.id !== currentAdminId && targetUser.verification_status !== "SUSPENDED" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runDecision("SUSPENDED", "Account suspended by Platform Administrator.")
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-red-300 px-3 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Ban className="h-3 w-3" /> Suspend Account
                    </button>
                  )}
                </div>

                {targetUser.kyc_review_note && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl bg-neutral-100 px-3 py-2 text-[11px] text-neutral-600 dark:bg-zinc-900 dark:text-zinc-300">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <div>
                      <span className="font-semibold">Previous Admin Note:</span>{" "}
                      {targetUser.kyc_review_note}
                    </div>
                  </div>
                )}
              </div>

              {/* Account Verification OTP Control (Email or SMS) */}
              {token && (
                <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-display text-sm font-semibold">
                      <KeyRound className="h-4 w-4 text-blue-500" />
                      Account Verification OTP
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${targetUser.account_verified
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        : "bg-rose-500/10 text-rose-700 dark:text-rose-400"
                        }`}
                    >
                      {targetUser.account_verified
                        ? "Account verified"
                        : otpWindowOpen
                          ? "Account suspended · window open"
                          : "Account suspended"}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-neutral-500">
                    Unverified accounts stay suspended until the user enters the code, opens the
                    verification link, or an admin marks the account verified. Sending a code or
                    unsuspending opens a fresh 2-minute window without verifying the account.
                  </p>
                  {!targetUser.account_verified && (
                    <p className="mt-1 text-[11px] text-neutral-500">
                      Current channel:{" "}
                      <strong className="capitalize">
                        {targetUser.account_verification_channel === "phone" ? "Phone (SMS)" : "Email"}
                      </strong>
                      {otpExpiry
                        ? otpWindowOpen
                          ? ` · Window open until ${formatDateTime(otpExpiry.toISOString())}`
                          : ` · Window expired ${formatDateTime(otpExpiry.toISOString())}`
                        : " · No active verification window"}
                    </p>
                  )}

                  {targetUser.account_verified ? (
                    <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="h-3.5 w-3.5" /> This account has completed OTP verification.
                    </div>
                  ) : (
                    <>
                    <button
                      type="button"
                      disabled={busy || otpSending || reopeningWindow}
                      onClick={() => void reopenVerificationWindow()}
                      className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/70 bg-amber-50 px-3 py-2.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-950/70 cursor-pointer"
                    >
                      {reopeningWindow ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Unlock className="h-3.5 w-3.5" />
                      )}
                      Unsuspend &amp; Reopen 2-Min OTP Window
                    </button>
                    <p className="mt-1 text-[10px] text-neutral-500">
                      Lets the user request a new OTP code and enter it on the sign-in verification screen.
                    </p>
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        disabled={otpSending}
                        onClick={() => void sendAccountOtp("email")}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] px-3 py-2 text-[11px] font-bold text-white hover:opacity-90 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                      >
                        {otpSending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        <Mail className="h-3.5 w-3.5" /> Send via Email
                      </button>
                      <button
                        type="button"
                        disabled={otpSending || !hasPhone}
                        onClick={() => void sendAccountOtp("phone")}
                        title={hasPhone ? "Send OTP by SMS" : "Add a phone number first"}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-neutral-300 px-3 py-2 text-[11px] font-bold hover:border-[#0A0A0A] disabled:opacity-40 dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                      >
                        {otpSending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        <Phone className="h-3.5 w-3.5" /> Send via SMS
                      </button>
                    </div>
                    </>
                  )}

                  {!hasPhone && !targetUser.account_verified && (
                    <p className="mt-2 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                      No phone number on file — edit details above and save to enable SMS.
                    </p>
                  )}
                  {otpError && (
                    <p className="mt-2 flex items-start gap-1.5 rounded-xl border border-rose-300/70 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {otpError}
                    </p>
                  )}
                  {otpResult && (
                    <p
                      className={`mt-2 flex items-start gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-semibold ${otpResult.delivery_accepted
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                        : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                        }`}
                    >
                      {otpResult.delivery_accepted ? (
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>
                        {otpResult.delivery_accepted
                          ? `Code sent via ${otpResult.channel === "phone" ? "SMS" : "email"} to ${otpResult.destination_masked}. Expires ${formatDateTime(otpResult.expires_at)}.`
                          : "Code generated, but the provider did not accept delivery."}
                      </span>
                    </p>
                  )}
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
