"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { AdminUserPatchPayload, AdminUserRow } from "@/components/admin/UserVerificationDrawer";

interface DeliverySummary {
  status: string;
  failure_code: string | null;
  created_at: string | null;
}

interface ChannelStatus {
  email: {
    provider?: string;
    enabled: boolean;
    ready: boolean;
    host?: string;
    port?: number;
    from: string | null;
    frontend_url?: string;
    last_delivery?: DeliverySummary | null;
  };
  sms: {
    provider: string | null;
    ready: boolean;
    last_delivery?: DeliverySummary | null;
  };
}

interface DeliveryLogRow {
  id: string;
  channel: string;
  recipient_masked: string;
  purpose: string;
  status: string;
  failure_code: string | null;
  otp_code?: string | null;
  otp_expires_at?: string | null;
  created_at: string | null;
}

interface AccountOtpStatus {
  account_verified: boolean;
  channel: "email" | "phone";
  destination_masked: string;
  expires_at: string | null;
  expired: boolean;
  active: boolean;
  attempts: number;
  max_attempts: number;
  ttl_seconds: number;
  email_ready: boolean;
  phone_ready: boolean;
  has_email: boolean;
  has_phone: boolean;
  otp_code?: string | null;
}

interface VerificationChallenge {
  verification_required: true;
  email: string;
  channel: "email" | "phone";
  destination_masked: string;
  expires_at: string;
  expired: boolean;
  delivery_accepted: boolean;
  message: string;
}

interface TestOtpResponse {
  accepted: boolean;
  channel: "email" | "phone";
  destination_masked: string;
  failure_code: string | null;
  expires_in_seconds: number;
  code?: string | null;
  otp_expires_at?: string | null;
  message: string;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

export function AdminOtpCenterView({
  token,
  users,
  onNotify,
  onReload,
  onUpdateUser,
}: {
  token: string;
  users: AdminUserRow[];
  onNotify: (msg: string) => void;
  onReload: () => Promise<void>;
  onUpdateUser: (u: AdminUserRow, patch: AdminUserPatchPayload) => Promise<void>;
}) {
  const [channelStatus, setChannelStatus] = useState<ChannelStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [logs, setLogs] = useState<DeliveryLogRow[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // Test OTP state
  const [testChannel, setTestChannel] = useState<"email" | "phone">("email");
  const [testEmail, setTestEmail] = useState("");
  const [testPhone, setTestPhone] = useState("");
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<TestOtpResponse | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [testCode, setTestCode] = useState("");
  const [testVerifying, setTestVerifying] = useState(false);
  const [testVerifySuccess, setTestVerifySuccess] = useState<string | null>(null);
  const [testVerifyError, setTestVerifyError] = useState<string | null>(null);

  // Account verification OTP state
  const [userSearch, setUserSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [accountChannel, setAccountChannel] = useState<"email" | "phone">("email");
  const [userOtpStatus, setUserOtpStatus] = useState<AccountOtpStatus | null>(null);
  const [sendingAccountOtp, setSendingAccountOtp] = useState(false);
  const [accountOtpResult, setAccountOtpResult] = useState<VerificationChallenge | null>(null);
  const [accountOtpError, setAccountOtpError] = useState<string | null>(null);
  const [markingVerified, setMarkingVerified] = useState(false);
  const [reopeningWindow, setReopeningWindow] = useState(false);
  const [copiedCodeKey, setCopiedCodeKey] = useState<string | null>(null);

  const copyOtpCode = async (key: string, code: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        const area = document.createElement("textarea");
        area.value = code;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
      }
      setCopiedCodeKey(key);
      onNotify(`OTP code ${code} copied. You can share it with the user through a verified channel.`);
      window.setTimeout(() => setCopiedCodeKey((current) => (current === key ? null : current)), 2000);
    } catch {
      onNotify("Could not copy automatically. Select the code and copy it manually.");
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      `${u.full_name} ${u.email} ${u.phone || ""} ${u.business_name || ""}`.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) || null,
    [users, selectedUserId]
  );

  const emailReady = channelStatus?.email.ready ?? false;
  const phoneReady = channelStatus?.sms.ready ?? false;

  const loadChannelStatus = async () => {
    setStatusLoading(true);
    try {
      const res = await apiFetch<ChannelStatus>("/api/admin/email/status", {}, token);
      setChannelStatus(res);
    } catch {
      setChannelStatus(null);
    } finally {
      setStatusLoading(false);
    }
  };

  const loadLogs = async () => {
    setLogsLoading(true);
    try {
      const res = await apiFetch<DeliveryLogRow[]>("/api/admin/email/deliveries?limit=30", {}, token);
      setLogs(res);
    } catch {
      setLogs([]);
    } finally {
      setLogsLoading(false);
    }
  };

  const loadUserOtpStatus = async (userId: string) => {
    try {
      const res = await apiFetch<AccountOtpStatus>(
        `/api/admin/users/${userId}/account-otp/status`,
        {},
        token
      );
      setUserOtpStatus(res);
    } catch {
      setUserOtpStatus(null);
    }
  };

  useEffect(() => {
    if (!token) return;
    void loadChannelStatus();
    void loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!selectedUserId || !token) {
      setUserOtpStatus(null);
      return;
    }
    setAccountOtpResult(null);
    setAccountOtpError(null);
    setUserOtpStatus(null);
    void loadUserOtpStatus(selectedUserId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUserId, token]);

  const handleSelectUser = (userId: string) => {
    setSelectedUserId(userId);
    const u = users.find((row) => row.id === userId);
    if (u) {
      if (u.account_verification_channel === "phone" && u.phone) {
        setAccountChannel("phone");
      } else if (u.email) {
        setAccountChannel("email");
      } else if (u.phone) {
        setAccountChannel("phone");
      }
    }
  };

  const sendTestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const destination = testChannel === "email" ? testEmail.trim() : testPhone.trim();
    if (!destination) return;
    setTestSending(true);
    setTestError(null);
    setTestResult(null);
    setTestVerifySuccess(null);
    setTestVerifyError(null);
    setTestCode("");
    try {
      const res = await apiFetch<TestOtpResponse>(
        "/api/admin/otp/test",
        { method: "POST", body: JSON.stringify({ channel: testChannel, destination }) },
        token
      );
      setTestResult(res);
      onNotify(
        res.accepted
          ? `Test OTP accepted via ${res.channel === "phone" ? "SMS" : "email"} to ${res.destination_masked}.`
          : `Test OTP failed via ${res.channel === "phone" ? "SMS" : "email"} (${res.failure_code || "provider error"}).`
      );
      await loadLogs();
    } catch (e) {
      setTestError(errorMessage(e, "Could not send the test OTP."));
    } finally {
      setTestSending(false);
    }
  };

  const verifyTestOtp = async () => {
    if (!/^\d{6}$/.test(testCode.trim())) {
      setTestVerifyError("Enter the 6-digit code received on the test destination.");
      return;
    }
    setTestVerifying(true);
    setTestVerifyError(null);
    setTestVerifySuccess(null);
    try {
      const res = await apiFetch<{ verified: boolean; message: string }>(
        "/api/admin/otp/test/verify",
        { method: "POST", body: JSON.stringify({ code: testCode.trim() }) },
        token
      );
      setTestVerifySuccess(res.message || "Test OTP verified successfully.");
      setTestCode("");
      onNotify("Test OTP verified end-to-end.");
    } catch (e) {
      setTestVerifyError(errorMessage(e, "Test OTP verification failed."));
    } finally {
      setTestVerifying(false);
    }
  };

  const sendAccountOtp = async () => {
    if (!selectedUser) return;
    setSendingAccountOtp(true);
    setAccountOtpError(null);
    setAccountOtpResult(null);
    try {
      const res = await apiFetch<VerificationChallenge>(
        `/api/admin/users/${selectedUser.id}/resend-account-otp`,
        { method: "POST", body: JSON.stringify({ channel: accountChannel }) },
        token
      );
      setAccountOtpResult(res);
      onNotify(
        res.delivery_accepted
          ? `Account verification OTP sent via ${res.channel === "phone" ? "SMS" : "email"} to ${res.destination_masked}.`
          : `OTP saved for ${selectedUser.full_name}, but the provider did not confirm delivery.`
      );
      await Promise.all([
        loadUserOtpStatus(selectedUser.id),
        loadLogs(),
        onReload(),
      ]);
    } catch (e) {
      setAccountOtpError(errorMessage(e, "Could not send the verification OTP."));
    } finally {
      setSendingAccountOtp(false);
    }
  };

  const markAccountVerified = async () => {
    if (!selectedUser) return;
    setMarkingVerified(true);
    setAccountOtpError(null);
    try {
      await onUpdateUser(selectedUser, {
        verification_status: "VERIFIED",
        reason: "Account verification completed by admin in OTP Center.",
      });
      await loadUserOtpStatus(selectedUser.id);
    } catch (e) {
      setAccountOtpError(errorMessage(e, "Could not mark the account verified."));
    } finally {
      setMarkingVerified(false);
    }
  };

  const reopenVerificationWindow = async () => {
    if (!selectedUser || selectedUser.account_verified) return;
    setReopeningWindow(true);
    setAccountOtpError(null);
    try {
      await onUpdateUser(selectedUser, {
        reopen_account_verification: true,
        reason: "Account verification unsuspended; 2-minute window reopened.",
      });
      await loadUserOtpStatus(selectedUser.id);
      onNotify(
        `${selectedUser.full_name} unsuspended — new OTP sent live. The user's screen shows a live 60-second countdown, then the OTP input.`
      );
    } catch (e) {
      setAccountOtpError(errorMessage(e, "Could not unsuspend the account verification window."));
    } finally {
      setReopeningWindow(false);
    }
  };

  const channelBadge = (ready: boolean, lastDelivery?: DeliverySummary | null) => {
    const failed = Boolean(ready && lastDelivery?.status === "failed");
    const tone = !ready
      ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
      : failed
        ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400"
        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
    const dot = !ready ? "bg-amber-500" : failed ? "bg-red-500" : "bg-emerald-500";
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${tone}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
        {!ready ? "Not configured" : failed ? "Last send failed" : "Configured"}
      </span>
    );
  };

  const selectedPhoneMissing = Boolean(selectedUser && !(selectedUser.phone || "").trim());
  const selectedEmailMissing = Boolean(selectedUser && !(selectedUser.email || "").trim());
  const selectedVerified = Boolean(selectedUser?.account_verified);
  const selectedContactMissing =
    accountChannel === "phone" ? selectedPhoneMissing : selectedEmailMissing;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
        <div className="flex items-center gap-3.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              OTP Verification &amp; Delivery Center
            </h2>
            <p className="max-w-2xl text-xs text-neutral-500">
              Send test OTPs or account verification codes through email or phone (SMS), reopen a
              fresh 2-minute verification window for suspended accounts, and monitor delivery logs.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadChannelStatus();
            void loadLogs();
            if (selectedUserId) void loadUserOtpStatus(selectedUserId);
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${statusLoading || logsLoading ? "animate-spin" : ""}`} />
          Refresh Status
        </button>
      </div>

      {/* Channel Readiness Strip */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-display text-sm font-bold">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <Mail className="h-4 w-4" />
              </span>
              Email Delivery (Resend HTTPS)
            </span>
            {channelBadge(emailReady, channelStatus?.email.last_delivery)}
          </div>
          <p className="mt-2 text-[11px] text-neutral-500">
            {channelStatus
              ? channelStatus.email.ready
                ? `Provider: Resend · HTTPS ${channelStatus.email.host || "api.resend.com"}${channelStatus.email.port ? `:${channelStatus.email.port}` : ""} · From: ${channelStatus.email.from || "default"}${channelStatus.email.frontend_url ? ` · Frontend: ${channelStatus.email.frontend_url}` : ""}`
                : "Resend is not configured yet"
              : "Checking Resend configuration..."}
          </p>
          {channelStatus?.email.ready && channelStatus.email.last_delivery?.status === "failed" && (
            <p className="mt-2 rounded-xl bg-red-500/10 px-3 py-2 text-[11px] text-red-700 dark:text-red-300">
              The last email attempt failed
              {channelStatus.email.last_delivery.failure_code
                ? ` (${channelStatus.email.last_delivery.failure_code})`
                : ""}
              . &ldquo;Configured&rdquo; only means the Resend environment variables are present — check the
              failure code, verify your sending domain in Resend, then send a test email.
            </p>
          )}
          {!emailReady && channelStatus && (
            <p className="mt-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
              Configure RESEND_API_KEY, RESEND_FROM_EMAIL, RESEND_FROM_NAME and FRONTEND_URL in the
              Render backend environment to send email over HTTPS (port 443).
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-display text-sm font-bold">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Smartphone className="h-4 w-4" />
              </span>
              Phone Delivery (SMS)
            </span>
            {channelBadge(phoneReady, channelStatus?.sms.last_delivery)}
          </div>
          <p className="mt-2 text-[11px] text-neutral-500">
            {channelStatus
              ? `Provider: ${channelStatus.sms.provider || "not set"}`
              : "Checking SMS configuration..."}
          </p>
          {channelStatus?.sms.ready && channelStatus.sms.last_delivery?.status === "failed" && (
            <p className="mt-2 rounded-xl bg-red-500/10 px-3 py-2 text-[11px] text-red-700 dark:text-red-300">
              The last SMS attempt failed
              {channelStatus.sms.last_delivery.failure_code
                ? ` (${channelStatus.sms.last_delivery.failure_code})`
                : ""}
              . Check the backend logs or the delivery log below.
            </p>
          )}
          {!phoneReady && channelStatus && (
            <p className="mt-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
              Configure SMS_PROVIDER=africastalking, SMS_AFRICAS_TALKING_USERNAME,
              SMS_AFRICAS_TALKING_API_KEY and sender ID in the backend environment to send SMS OTPs.
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Test OTP */}
        <form
          onSubmit={sendTestOtp}
          className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]"
        >
          <div>
            <h3 className="flex items-center gap-2 font-display text-sm font-bold">
              <Send className="h-4 w-4 text-blue-500" />
              Send Test OTP
            </h3>
            <p className="mt-1 text-[11px] text-neutral-500">
              Sends a 6-digit test code to any email address or phone number, then lets you verify
              that code to confirm the full OTP flow works end-to-end. Valid for 10 minutes.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setTestChannel("email");
                setTestResult(null);
                setTestError(null);
                setTestVerifyError(null);
                setTestVerifySuccess(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${testChannel === "email"
                ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                : "border-neutral-200 bg-neutral-50 text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                }`}
            >
              <Mail className="h-3.5 w-3.5" /> Email
            </button>
            <button
              type="button"
              onClick={() => {
                setTestChannel("phone");
                setTestResult(null);
                setTestError(null);
                setTestVerifyError(null);
                setTestVerifySuccess(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${testChannel === "phone"
                ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                : "border-neutral-200 bg-neutral-50 text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                }`}
            >
              <Smartphone className="h-3.5 w-3.5" /> Phone (SMS)
            </button>
          </div>

          <label className="block text-[11px] font-semibold text-neutral-600 dark:text-zinc-300">
            {testChannel === "email" ? "Test email address" : "Test phone number"}
            <input
              type={testChannel === "email" ? "email" : "tel"}
              required
              value={testChannel === "email" ? testEmail : testPhone}
              onChange={(e) =>
                testChannel === "email" ? setTestEmail(e.target.value) : setTestPhone(e.target.value)
              }
              placeholder={testChannel === "email" ? "name@example.com" : "+255 7XX XXX XXX or 07XX XXX XXX"}
              className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
            />
          </label>
          <p className="text-[10px] text-neutral-400">
            {testChannel === "email"
              ? "Synthetic test domains such as @example.com are skipped by the mailer — use a real inbox."
              : "Tanzanian numbers are normalized automatically (07XX... → +2557XX...)."}
          </p>

          <button
            type="submit"
            disabled={testSending}
            className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            {testSending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Send Test OTP
          </button>

          {testError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-300/70 bg-rose-50 px-3 py-2.5 text-[11px] text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{testError}</span>
            </div>
          )}

          {testResult && (
            <div className="space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
              <div
                className={`flex items-start gap-2 text-[11px] ${testResult.accepted
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-amber-700 dark:text-amber-400"
                  }`}
              >
                {testResult.accepted ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                )}
                <div>
                  <p className="font-semibold">{testResult.message}</p>
                  <p className="mt-0.5 text-neutral-500">
                    Channel: {testResult.channel === "phone" ? "SMS" : "Email"} · Sent to{" "}
                    {testResult.destination_masked}
                    {testResult.failure_code ? ` · Code: ${testResult.failure_code}` : ""}
                  </p>
                </div>
              </div>

              {testResult.code && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/70">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Active test OTP (admin only)
                    </p>
                    <p className="mt-0.5 font-mono text-lg font-bold tracking-[0.3em] text-[#0A0A0A] dark:text-white">
                      {testResult.code}
                    </p>
                    {testResult.otp_expires_at && (
                      <p className="text-[10px] text-neutral-500">
                        Valid until {formatDateTime(testResult.otp_expires_at)}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyOtpCode("test-otp", testResult.code || "")}
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3 py-1.5 text-[11px] font-bold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                  >
                    {copiedCodeKey === "test-otp" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedCodeKey === "test-otp" ? "Copied" : "Copy code"}
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-[150px] flex-1 text-[11px] font-semibold text-neutral-600 dark:text-zinc-300">
                  Enter received 6-digit test code
                  <input
                    inputMode="numeric"
                    maxLength={6}
                    value={testCode}
                    onChange={(e) => setTestCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="••••••"
                    className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 font-mono text-sm tracking-[0.35em] outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-white"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void verifyTestOtp()}
                  disabled={testVerifying || testCode.length !== 6}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 text-xs font-bold text-white disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  {testVerifying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  Verify Test OTP
                </button>
              </div>

              {testVerifySuccess && (
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {testVerifySuccess}
                </p>
              )}
              {testVerifyError && (
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                  <XCircle className="h-3.5 w-3.5" /> {testVerifyError}
                </p>
              )}
            </div>
          )}
        </form>

        {/* Account Verification OTP */}
        <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
          <div>
            <h3 className="flex items-center gap-2 font-display text-sm font-bold">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Send Account Verification OTP
            </h3>
            <p className="mt-1 text-[11px] text-neutral-500">
              Pick a user, choose Email or Phone (SMS), and send a fresh 6-digit verification code.
              Unverified accounts stay suspended until verified. Sending or unsuspending always reopens
              a 2-minute verification window and bypasses the resend cooldown.
            </p>
          </div>

          <div className="space-y-2.5">
            <label className="block text-[11px] font-semibold text-neutral-600 dark:text-zinc-300">
              Find user
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, email, or phone..."
                className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
              />
            </label>
            <label className="block text-[11px] font-semibold text-neutral-600 dark:text-zinc-300">
              User account
              <select
                value={selectedUserId}
                onChange={(e) => handleSelectUser(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
              >
                <option value="">Select user...</option>
                {filteredUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.email}) · {u.account_verified ? "Verified" : "Suspended"}
                    {u.phone ? ` · ${u.phone}` : " · no phone"}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {selectedUser && (
            <div className="space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold">{selectedUser.full_name}</p>
                  <p className="text-[11px] text-neutral-500">
                    {selectedUser.email} · {selectedUser.phone || "No phone on file"}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${selectedVerified
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400"
                    }`}
                >
                  {selectedVerified ? "Account verified" : "Account suspended"}
                </span>
              </div>

              {userOtpStatus && (
                <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
                  <div className="rounded-lg bg-white px-2.5 py-2 dark:bg-zinc-950/60">
                    <p className="text-[10px] uppercase tracking-wider text-neutral-400">Current channel</p>
                    <p className="mt-0.5 font-semibold capitalize">
                      {userOtpStatus.channel === "phone" ? "Phone (SMS)" : "Email"}
                    </p>
                    <p className="text-[10px] text-neutral-500">{userOtpStatus.destination_masked}</p>
                  </div>
                  <div className="rounded-lg bg-white px-2.5 py-2 dark:bg-zinc-950/60">
                    <p className="text-[10px] uppercase tracking-wider text-neutral-400">Window expiry</p>
                    <p className="mt-0.5 font-semibold">
                      {userOtpStatus.expired
                        ? "Expired"
                        : userOtpStatus.expires_at
                          ? formatDateTime(userOtpStatus.expires_at)
                          : "Not started"}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white px-2.5 py-2 dark:bg-zinc-950/60">
                    <p className="text-[10px] uppercase tracking-wider text-neutral-400">Active code</p>
                    <p className="mt-0.5 font-semibold">
                      {userOtpStatus.active
                        ? `${Math.ceil(userOtpStatus.ttl_seconds / 60)} min left`
                        : "None"}
                    </p>
                    <p className="text-[10px] text-neutral-500">
                      Attempts {userOtpStatus.attempts}/{userOtpStatus.max_attempts}
                    </p>
                  </div>
                </div>
              )}

              {userOtpStatus?.otp_code && !userOtpStatus.account_verified && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Latest 6-digit OTP for this user
                    </p>
                    <p className="mt-0.5 font-mono text-xl font-bold tracking-[0.3em] text-[#0A0A0A] dark:text-white">
                      {userOtpStatus.otp_code}
                    </p>
                    <p className="text-[10px] text-emerald-800/80 dark:text-emerald-300/80">
                      Only shown while active. If the user did not receive it, copy and share it via
                      a verified call or SMS.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyOtpCode("account-otp", userOtpStatus.otp_code || "")}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-white px-3 py-1.5 text-[11px] font-bold text-emerald-800 hover:border-emerald-600 dark:bg-zinc-950 dark:text-emerald-300 cursor-pointer"
                  >
                    {copiedCodeKey === "account-otp" ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedCodeKey === "account-otp" ? "Copied" : "Copy code"}
                  </button>
                </div>
              )}

              <div>
                <p className="text-[11px] font-semibold text-neutral-600 dark:text-zinc-300">
                  Send the code through
                </p>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountChannel("email")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${accountChannel === "email"
                      ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                      : "border-neutral-200 bg-white text-neutral-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
                      }`}
                  >
                    <Mail className="h-3.5 w-3.5" /> Email
                    {selectedEmailMissing && <span className="text-[10px]">(missing)</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountChannel("phone")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${accountChannel === "phone"
                      ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                      : "border-neutral-200 bg-white text-neutral-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
                      }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" /> Phone (SMS)
                    {selectedPhoneMissing && <span className="text-[10px]">(missing)</span>}
                  </button>
                </div>
                {selectedContactMissing && (
                  <p className="mt-1.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                    {accountChannel === "phone"
                      ? "This user has no phone number on file. Add one in Users & KYC first."
                      : "This user has no email address on file."}
                  </p>
                )}
                {accountChannel === "email" && !emailReady && (
                  <p className="mt-1.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                    Email delivery is not configured — sending will fail with a configuration error.
                  </p>
                )}
                {accountChannel === "phone" && !phoneReady && (
                  <p className="mt-1.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                    SMS delivery is not configured — sending will fail with a configuration error.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void sendAccountOtp()}
                  disabled={sendingAccountOtp || selectedVerified || selectedContactMissing}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
                >
                  {sendingAccountOtp ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  {selectedVerified
                    ? "Account Already Verified"
                    : accountChannel === "phone"
                      ? "Send Verification SMS"
                      : "Send Verification Email"}
                </button>
                {!selectedVerified && (
                  <button
                    type="button"
                    onClick={() => void reopenVerificationWindow()}
                    disabled={reopeningWindow || markingVerified}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/70 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-40 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 cursor-pointer"
                  >
                    {reopeningWindow ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Unsuspend &amp; Open 2-Min Window
                  </button>
                )}
                {!selectedVerified && (
                  <button
                    type="button"
                    onClick={() => void markAccountVerified()}
                    disabled={markingVerified || reopeningWindow}
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-4 py-2 text-xs font-semibold hover:border-[#0A0A0A] disabled:opacity-40 dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                  >
                    {markingVerified ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    Mark Verified (Lift Suspension)
                  </button>
                )}
              </div>

              {accountOtpError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-300/70 bg-rose-50 px-3 py-2.5 text-[11px] text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{accountOtpError}</span>
                </div>
              )}

              {accountOtpResult && (
                <div
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[11px] ${accountOtpResult.delivery_accepted
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                    }`}
                >
                  {accountOtpResult.delivery_accepted ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  )}
                  <div>
                    <p className="font-semibold">
                      {accountOtpResult.delivery_accepted
                        ? `Code sent via ${accountOtpResult.channel === "phone" ? "SMS" : "email"} to ${accountOtpResult.destination_masked}`
                        : "Code generated, but delivery was not accepted by the provider."}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 opacity-80">
                      <Clock className="h-3 w-3" />
                      Window expires {formatDateTime(accountOtpResult.expires_at)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Delivery Log */}
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3.5 dark:border-zinc-800">
          <div>
            <h3 className="font-display text-sm font-bold">Recent OTP &amp; Delivery Log</h3>
            <p className="text-[11px] text-neutral-500">
              Latest masked delivery attempts across email and SMS. Active OTP codes are shown here so
              admins can copy and resend them manually if delivery did not reach the user.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadLogs()}
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1.5 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${logsLoading ? "animate-spin" : ""}`} /> Reload
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
              <tr>
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">Channel</th>
                <th className="px-4 py-2.5">Recipient</th>
                <th className="px-4 py-2.5">Purpose</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">OTP Code</th>
                <th className="px-4 py-2.5">Failure Code</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-neutral-500">
                    {logsLoading ? "Loading delivery log..." : "No delivery attempts recorded yet."}
                  </td>
                </tr>
              ) : (
                logs.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                      {formatDateTime(row.created_at)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold uppercase dark:bg-zinc-800">
                        {row.channel === "sms" ? (
                          <Smartphone className="h-3 w-3" />
                        ) : (
                          <Mail className="h-3 w-3" />
                        )}
                        {row.channel}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{row.recipient_masked}</td>
                    <td className="px-4 py-2.5 uppercase text-[10px] font-semibold text-neutral-500">
                      {row.purpose.replace(/_/g, " ")}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${row.status === "accepted"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                          : row.status === "failed"
                            ? "bg-rose-500/15 text-rose-700 dark:text-rose-400"
                            : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                          }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {row.otp_code ? (
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold tracking-[0.2em] text-[#0A0A0A] dark:text-white">
                            {row.otp_code}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyOtpCode(row.id, row.otp_code || "")}
                            title="Copy OTP code"
                            aria-label={`Copy OTP code ${row.otp_code}`}
                            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-2 py-0.5 text-[10px] font-semibold text-neutral-600 hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-white dark:hover:text-white cursor-pointer"
                          >
                            {copiedCodeKey === row.id ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedCodeKey === row.id ? "Copied" : "Copy"}
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-neutral-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-neutral-500">
                      {row.failure_code || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
