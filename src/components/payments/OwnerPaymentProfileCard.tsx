"use client";

import React, { useEffect, useState } from "react";
import { Building2, CheckCircle2, Loader2, ShieldCheck, Smartphone, Wallet } from "lucide-react";
import { apiFetch, OwnerPaymentProfile } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const PROVIDERS = ["M-Pesa", "Airtel Money", "Mixx by Yas", "HaloPesa"] as const;

interface OwnerPaymentProfileCardProps {
  initialProfile?: OwnerPaymentProfile | null;
  onSaved?: (profile: OwnerPaymentProfile) => void;
}

export function OwnerPaymentProfileCard({ initialProfile, onSaved }: OwnerPaymentProfileCardProps) {
  const { user, token } = useAuth();

  const [loading, setLoading] = useState(!initialProfile);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [accountHolderName, setAccountHolderName] = useState("");
  const [provider, setProvider] = useState<string>("M-Pesa");
  const [mobileNumber, setMobileNumber] = useState("");
  const [defaultMethod, setDefaultMethod] = useState<"MOBILE_MONEY" | "CASH">("MOBILE_MONEY");
  const [bankName, setBankName] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [verificationStatus, setVerificationStatus] = useState<string>("VERIFIED");
  const [maskedBank, setMaskedBank] = useState<string | null>(null);

  const hydrate = (p: OwnerPaymentProfile) => {
    setAccountHolderName(p.account_holder_name || "");
    setProvider(p.mobile_money_provider || "M-Pesa");
    setMobileNumber(p.mobile_money_number || "");
    setDefaultMethod(p.default_payment_method === "CASH" ? "CASH" : "MOBILE_MONEY");
    setBankName(p.bank_name || "");
    setBankAccountName(p.bank_account_name || "");
    setBankAccountNumber("");
    setMaskedBank(p.bank_account_number_masked || null);
    setVerificationStatus(p.verification_status || "VERIFIED");
  };

  useEffect(() => {
    if (initialProfile) {
      hydrate(initialProfile);
      setLoading(false);
      return;
    }
    if (!token) return;
    let alive = true;
    setLoading(true);
    apiFetch<OwnerPaymentProfile | null>("/api/payments/profile/me", {}, token)
      .then((res) => {
        if (!alive) return;
        if (res) {
          hydrate(res);
        } else if (user) {
          setAccountHolderName(user.business_name || user.full_name || "");
          setMobileNumber(user.phone || "");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [initialProfile, token, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const updated = await apiFetch<OwnerPaymentProfile>(
        "/api/payments/profile/me",
        {
          method: "PUT",
          body: JSON.stringify({
            account_holder_name: accountHolderName.trim(),
            mobile_money_provider: provider,
            mobile_money_number: mobileNumber.trim(),
            default_payment_method: defaultMethod,
            bank_name: bankName.trim() || null,
            bank_account_name: bankAccountName.trim() || null,
            bank_account_number: bankAccountNumber.trim() || (maskedBank ? maskedBank : null),
          }),
        },
        token
      );
      hydrate(updated);
      setSavedMsg("Payment profile saved & recorded in the audit log.");
      onSaved?.(updated);
      setTimeout(() => setSavedMsg(null), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save payment profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rv-surface flex items-center justify-center rounded-2xl border p-8 text-xs text-neutral-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading payment profile…
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="rv-surface rounded-3xl border p-5 shadow-sm sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
            <Wallet className="h-3.5 w-3.5" /> Direct Settlement Destination
          </p>
          <h2 className="mt-0.5 font-display text-lg font-bold">Owner Payment Profile</h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Renters pay directly to this registered mobile money account or in cash. MyRydeLink does not hold customer funds.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" /> {verificationStatus}
        </span>
      </div>

      {/* Mobile Money Primary Details */}
      <div className="space-y-4 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
        <p className="flex items-center gap-1.5 text-xs font-bold">
          <Smartphone className="h-4 w-4" /> Mobile Money Account (Direct to Owner)
        </p>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300 sm:col-span-2">
            Account Holder Full Name *
            <input
              required
              value={accountHolderName}
              onChange={(e) => setAccountHolderName(e.target.value)}
              placeholder="e.g., Masaki Executive Mobility / Amina Hassan"
              className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-[#0A0A0A] outline-none focus:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:focus:border-white"
            />
          </label>

          <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
            Mobile Money Provider *
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#0A0A0A] outline-none focus:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
            >
              {PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
            Registered Mobile Number *
            <input
              required
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              placeholder="+255 754 201 880"
              className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3.5 font-mono text-sm text-[#0A0A0A] outline-none focus:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
            />
          </label>

          <div className="sm:col-span-2">
            <span className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
              Default Preferred Payment Method
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(
                [
                  { id: "MOBILE_MONEY", label: "Mobile Money (Direct)" },
                  { id: "CASH", label: "Cash on Pickup" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDefaultMethod(m.id)}
                  className={`rounded-xl border py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                    defaultMethod === m.id
                      ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                      : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Optional Bank Account Details for Future Use */}
      <div className="space-y-3.5 rounded-2xl border border-neutral-200 p-4 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-bold">
            <Building2 className="h-4 w-4" /> Optional Bank Account (Future Payouts &amp; Corporate LPO)
          </p>
          {maskedBank && (
            <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold dark:bg-zinc-900">
              Saved: {maskedBank}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            placeholder="Bank name (e.g., CRDB / NMB)"
            className="h-10 rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900"
          />
          <input
            value={bankAccountName}
            onChange={(e) => setBankAccountName(e.target.value)}
            placeholder="Account holder name"
            className="h-10 rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900"
          />
          <input
            value={bankAccountNumber}
            onChange={(e) => setBankAccountNumber(e.target.value)}
            placeholder={maskedBank ? `Masked (${maskedBank}) — enter new to replace` : "Account number (masked after save)"}
            className="h-10 rounded-xl border border-neutral-200 bg-neutral-50 px-3 font-mono text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900"
          />
        </div>
      </div>

      <p className="text-[11px] text-neutral-500">
        Security policy: Changes to payment details are permanently audit-logged and never retroactively modify the payment destination of existing confirmed bookings. Never store PINs or passwords here.
      </p>

      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {savedMsg}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save Payment Profile
        </button>
      </div>
    </form>
  );
}
