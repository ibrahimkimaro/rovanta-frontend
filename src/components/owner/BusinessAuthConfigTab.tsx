"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { apiFetch, BusinessProfile } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export interface BusinessAuthConfig {
  allowRegistration: boolean;
  requirePhone: boolean;
  requireKycBeforeBooking: boolean;
  enableGoogleOAuth: boolean;
  oauthProviderName: string;
  oauthClientId: string;
  oauthClientSecret?: string;
  authHeadline: string;
  authSubtitle: string;
  termsCheckboxLabel: string;
}

interface BusinessAuthConfigTabProps {
  business: BusinessProfile;
  onUpdated: (updated: BusinessProfile) => void;
  onNotify: (msg: string) => void;
}

export function BusinessAuthConfigTab({
  business,
  onUpdated,
  onNotify,
}: BusinessAuthConfigTabProps) {
  const { token } = useAuth();
  const cfg = ((business.website_config || {}) as { authConfig?: Partial<BusinessAuthConfig> })
    .authConfig || {};

  const [allowRegistration, setAllowRegistration] = useState(cfg.allowRegistration !== false);
  const [requirePhone, setRequirePhone] = useState(cfg.requirePhone !== false);
  const [requireKycBeforeBooking, setRequireKycBeforeBooking] = useState(
    Boolean(cfg.requireKycBeforeBooking)
  );
  const [enableGoogleOAuth, setEnableGoogleOAuth] = useState(Boolean(cfg.enableGoogleOAuth));
  const [oauthProviderName, setOauthProviderName] = useState(cfg.oauthProviderName || "");
  const [oauthClientId, setOauthClientId] = useState(cfg.oauthClientId || "");
  const [oauthClientSecret, setOauthClientSecret] = useState("");
  const [authHeadline, setAuthHeadline] = useState(
    cfg.authHeadline || `Welcome to ${business.name}`
  );
  const [authSubtitle, setAuthSubtitle] = useState(
    cfg.authSubtitle || "Sign in or create your customer account to book directly."
  );
  const [termsCheckboxLabel, setTermsCheckboxLabel] = useState(
    cfg.termsCheckboxLabel || `I agree to ${business.name} booking terms and privacy policy.`
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const c = ((business.website_config || {}) as { authConfig?: Partial<BusinessAuthConfig> })
      .authConfig || {};
    setAllowRegistration(c.allowRegistration !== false);
    setRequirePhone(c.requirePhone !== false);
    setRequireKycBeforeBooking(Boolean(c.requireKycBeforeBooking));
    setEnableGoogleOAuth(Boolean(c.enableGoogleOAuth));
    setOauthProviderName(c.oauthProviderName || "");
    setOauthClientId(c.oauthClientId || "");
    setAuthHeadline(c.authHeadline || `Welcome to ${business.name}`);
    setAuthSubtitle(
      c.authSubtitle || "Sign in or create your customer account to book directly."
    );
    setTermsCheckboxLabel(
      c.termsCheckboxLabel || `I agree to ${business.name} booking terms and privacy policy.`
    );
  }, [business]);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://rideflare.com";
  const authUrl = `${origin}/b/${business.slug}/auth`;
  const callbackUrl = `${origin}/api/auth/oauth/callback/${business.slug}`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      const nextWebsiteConfig = {
        ...(business.website_config || {}),
        authConfig: {
          allowRegistration,
          requirePhone,
          requireKycBeforeBooking,
          enableGoogleOAuth,
          oauthProviderName: oauthProviderName.trim(),
          oauthClientId: oauthClientId.trim(),
          ...(oauthClientSecret.trim() ? { oauthClientSecret: oauthClientSecret.trim() } : {}),
          authHeadline: authHeadline.trim(),
          authSubtitle: authSubtitle.trim(),
          termsCheckboxLabel: termsCheckboxLabel.trim(),
        },
      };
      const updated = await apiFetch<BusinessProfile>(
        `/api/businesses/${business.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ website_config: nextWebsiteConfig }),
        },
        token
      );
      setOauthClientSecret("");
      onUpdated(updated);
      onNotify("Branded customer authentication & OAuth settings saved!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save auth configuration");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rv-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#C83D19] dark:text-amber-400">
            Branded Customer Sign-In &amp; Registration Page
          </p>
          <p className="mt-0.5 truncate font-mono text-xs font-bold">{authUrl}</p>
        </div>
        <Link
          href={`/b/${business.slug}/auth`}
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
        >
          Open Branded Auth Page <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="rv-surface space-y-5 rounded-2xl border p-5 shadow-sm sm:p-6">
        <div>
          <h3 className="flex items-center gap-1.5 font-display text-sm font-bold">
            <UserPlus className="h-4 w-4 text-[#D97706]" /> 1. Customer Registration Rules
          </h3>
          <p className="mt-0.5 text-xs text-neutral-500">
            Customers register with Full Name, Email, Phone Number, and Password under your brand.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              {
                label: "Allow Customer Self-Signup",
                desc: "Show Create Account tab on /b/" + business.slug + "/auth",
                checked: allowRegistration,
                onChange: setAllowRegistration,
              },
              {
                label: "Require Phone Number",
                desc: "Collect verified +255 / international phone on signup",
                checked: requirePhone,
                onChange: setRequirePhone,
              },
              {
                label: "Require KYC Before Booking",
                desc: "Prompt NIDA / Driving Licence verification",
                checked: requireKycBeforeBooking,
                onChange: setRequireKycBeforeBooking,
              },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-start justify-between gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs cursor-pointer dark:border-zinc-800 dark:bg-zinc-900"
              >
                <span>
                  <strong className="block">{item.label}</strong>
                  <span className="mt-0.5 block text-[10px] text-neutral-500">{item.desc}</span>
                </span>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.onChange(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#0A0A0A]"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Custom OAuth / SSO Configuration */}
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 font-display text-sm font-bold">
                <KeyRound className="h-4 w-4 text-emerald-500" /> 2. Company OAuth / SSO Configuration (Optional)
              </h3>
              <p className="text-[11px] text-neutral-500">
                Connect your company&apos;s own Google or OpenID Connect OAuth app for one-tap branded login.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={enableGoogleOAuth}
                onChange={(e) => setEnableGoogleOAuth(e.target.checked)}
                className="h-4 w-4 accent-[#0A0A0A]"
              />
              Enable OAuth
            </label>
          </div>

          {enableGoogleOAuth && (
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <label className="text-xs font-medium text-neutral-500">
                Provider Name (e.g., Google, Microsoft Entra, Okta)
                <input
                  value={oauthProviderName}
                  onChange={(e) => setOauthProviderName(e.target.value)}
                  placeholder="Google"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                />
              </label>
              <label className="text-xs font-medium text-neutral-500">
                OAuth Client ID
                <input
                  value={oauthClientId}
                  onChange={(e) => setOauthClientId(e.target.value)}
                  placeholder="1234567890-xxxx.apps.googleusercontent.com"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 font-mono text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                />
              </label>
              <label className="text-xs font-medium text-neutral-500">
                OAuth Client Secret (Write-only, never exposed publicly)
                <input
                  type="password"
                  value={oauthClientSecret}
                  onChange={(e) => setOauthClientSecret(e.target.value)}
                  placeholder="Leave blank to keep existing secret"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 font-mono text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                />
              </label>
              <label className="text-xs font-medium text-neutral-500">
                Authorized Redirect URI (Copy to your OAuth console)
                <input
                  readOnly
                  value={callbackUrl}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-100 px-3 py-2 font-mono text-[11px] text-neutral-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                />
              </label>
            </div>
          )}
        </div>

        {/* Auth Page Copy */}
        <div className="space-y-3">
          <h3 className="flex items-center gap-1.5 font-display text-sm font-bold">
            <Lock className="h-4 w-4 text-[#D97706]" /> 3. Auth Page Copy &amp; Consent
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-neutral-500">
              Auth Welcome Headline
              <input
                value={authHeadline}
                onChange={(e) => setAuthHeadline(e.target.value)}
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>
            <label className="text-xs font-medium text-neutral-500">
              Terms Consent Text
              <input
                value={termsCheckboxLabel}
                onChange={(e) => setTermsCheckboxLabel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>
          </div>
          <label className="block text-xs font-medium text-neutral-500">
            Auth Subtitle
            <input
              value={authSubtitle}
              onChange={(e) => setAuthSubtitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Protected by scrypt hashing &amp; OTP email verification
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            Save Auth Configuration
          </button>
        </div>
      </form>
    </div>
  );
}
