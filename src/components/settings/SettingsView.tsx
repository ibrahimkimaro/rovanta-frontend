"use client";

import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Camera,
  Car,
  Check,
  Download,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  Mail,
  Monitor,
  Moon,
  Palette,
  Shield,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { apiFetch, getApiUrl, resolveMediaUrl, UserPublic } from "@/lib/api";
import { ImageCropDialog } from "@/components/media/ImageCropDialog";
import { OwnerPaymentProfileCard } from "@/components/payments/OwnerPaymentProfileCard";
import { DocumentVerificationCard } from "@/components/settings/DocumentVerificationCard";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import {
  ACCENTS,
  DEFAULT_APPEARANCE,
  GLASS,
  MIN_CONTRAST,
  TEXT_SIZES,
  TONES,
  applyAppearance,
  readAppearance,
  readable,
  setSyncEnabled,
  syncEnabled,
  type Appearance,
  type ThemeChoice,
  type ToneId,
} from "@/lib/appearance";

type SettingsTab = "account" | "security" | "appearance" | "privacy" | "data";

const TABS: { id: SettingsTab; label: string; icon: LucideIcon }[] = [
  { id: "account", label: "Account", icon: UserRound },
  { id: "security", label: "Password & security", icon: Shield },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "privacy", label: "Alerts & privacy", icon: Lock },
  { id: "data", label: "Your data", icon: Download },
];

const CITIES = ["Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"];

const cardCls = "rv-surface rounded-2xl border p-5 shadow-sm sm:p-6";
const fieldCls =
  "h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-sm outline-none transition-colors focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white";
const labelCls = "mb-1.5 block text-xs font-semibold text-neutral-600 dark:text-zinc-300";
const primaryCls =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer";

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className={cardCls}>
      <h2 className="font-display text-base font-semibold tracking-tight">{title}</h2>
      {hint && <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function StatusMsg({ error, ok }: { error: string | null; ok: string | null }) {
  if (error) return <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>;
  if (ok)
    return (
      <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
        <Check className="h-4 w-4" /> {ok}
      </p>
    );
  return null;
}

function Toggle({
  on,
  onChange,
  title,
  hint,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  title: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-neutral-500 dark:text-zinc-400">{hint}</span>
      </span>
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span className="relative h-6 w-11 shrink-0 rounded-full bg-neutral-200 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-[#0A0A0A] peer-checked:after:translate-x-5 dark:bg-zinc-800 dark:peer-checked:bg-white dark:after:bg-[#09090B]" />
    </label>
  );
}

function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className={`${fieldCls} pr-11`}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-neutral-400 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function strengthScore(pw: string): number {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return Math.min(4, score);
}

const STRENGTH_LABELS = ["Too short", "Weak", "Fair", "Good", "Strong"];

export function SettingsView({
  portalRole,
  onUserUpdated,
}: {
  portalRole: "owner" | "renter" | "driver";
  onUserUpdated?: (u: UserPublic) => void;
}) {
  const { user } = useAuth();
  const { lang } = useI18n();
  const [tab, setTab] = useState<SettingsTab>("account");
  const [accountSubTab, setAccountSubTab] = useState<"profile" | "kyc" | "payment">("profile");

  if (!user) return null;

  const tabLabels: Record<SettingsTab, string> =
    lang === "sw"
      ? {
          account: "Akaunti",
          security: "Nenosiri na usalama",
          appearance: "Muonekano",
          privacy: "Arifa na faragha",
          data: "Taarifa zako",
        }
      : {
          account: "Account",
          security: "Password & security",
          appearance: "Appearance",
          privacy: "Alerts & privacy",
          data: "Your data",
        };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          {lang === "sw" ? "Mipangilio" : "Settings"}
        </h1>
        <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
          {lang === "sw" ? "Simamia taarifa zako za akaunti ya " : "Manage your "}
          {portalRole === "owner"
            ? lang === "sw"
              ? "Mmiliki wa Magari"
              : "Fleet Owner"
            : portalRole === "driver"
              ? lang === "sw"
                ? "Dereva Mtaalamu"
                : "Professional Driver"
              : lang === "sw"
                ? "Mteja na Mkodishaji"
                : "Customer & Renter"}{" "}
          {lang === "sw"
            ? ", barua pepe, usalama, muonekano, faragha na data."
            : "account details, email, security, appearance, privacy, and data."}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <nav
          aria-label="Settings sections"
          className="flex gap-1.5 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0"
        >
          {TABS.map(({ id, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer ${active
                  ? "bg-[#0A0A0A] font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                  }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tabLabels[id]}</span>
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 space-y-5">
          {tab === "account" && (
            <div className="space-y-4">
              {/* Compact Sub-Tab Switcher (No Endless Scrolling for Owner / Renter / Driver) */}
              <div className="rv-surface flex flex-wrap items-center gap-1.5 rounded-2xl border p-2 shadow-xs">
                <button
                  type="button"
                  onClick={() => setAccountSubTab("profile")}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    accountSubTab === "profile"
                      ? "bg-[#0A0A0A] text-white shadow-sm dark:bg-white dark:text-[#0A0A0A]"
                      : "text-neutral-600 hover:bg-neutral-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                  }`}
                >
                  <UserRound className="h-3.5 w-3.5" />
                  {lang === "sw" ? "A. Taarifa za Wasifu" : "A. Profile Details"}
                </button>
                <button
                  type="button"
                  onClick={() => setAccountSubTab("kyc")}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    accountSubTab === "kyc"
                      ? "bg-[#0A0A0A] text-white shadow-sm dark:bg-white dark:text-[#0A0A0A]"
                      : "text-neutral-600 hover:bg-neutral-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {lang === "sw" ? "B. Uthibitisho & KYC" : "B. Verification & KYC"}
                </button>
                {portalRole === "owner" && (
                  <button
                    type="button"
                    onClick={() => setAccountSubTab("payment")}
                    className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                      accountSubTab === "payment"
                        ? "bg-[#0A0A0A] text-white shadow-sm dark:bg-white dark:text-[#0A0A0A]"
                        : "text-neutral-600 hover:bg-neutral-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    {lang === "sw" ? "C. Namba ya Malipo" : "C. Payment Profile"}
                  </button>
                )}
              </div>

              {accountSubTab === "profile" && (
                <AccountSection user={user} portalRole={portalRole} onUserUpdated={onUserUpdated} />
              )}
              {accountSubTab === "kyc" && <DocumentVerificationCard portalRole={portalRole} />}
              {accountSubTab === "payment" && portalRole === "owner" && <OwnerPaymentProfileCard />}
            </div>
          )}
          {tab === "security" && <SecuritySection portalRole={portalRole} />}
          {tab === "appearance" && <AppearanceSection portalRole={portalRole} />}
          {tab === "privacy" && <PrivacySection portalRole={portalRole} />}
          {tab === "data" && <DataSection user={user} />}
        </div>
      </div>
    </div>
  );
}

// ---------- Account ----------
function AccountSection({
  user,
  portalRole,
  onUserUpdated,
}: {
  user: UserPublic;
  portalRole: "owner" | "renter" | "driver";
  onUserUpdated?: (u: UserPublic) => void;
}) {
  const { token, updateLocalUser } = useAuth();
  const { lang, setLang } = useI18n();
  const { currency, setCurrency } = useCurrency();

  const [email, setEmail] = useState(user.email || "");
  const [fullName, setFullName] = useState(user.full_name || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [city, setCity] = useState(user.city || "Dar es Salaam");
  const [avatarUrl, setAvatarUrl] = useState(user.avatar_url || "");
  const [address, setAddress] = useState(user.residential_address || "");
  const [dob, setDob] = useState(user.date_of_birth || "");
  const [emergencyName, setEmergencyName] = useState(user.emergency_contact_name || "");
  const [emergencyPhone, setEmergencyPhone] = useState(user.emergency_contact_phone || "");
  const [bizName, setBizName] = useState(user.business_name || "");
  const [tinNumber, setTinNumber] = useState(user.tin_number || "");
  const [nidaDoc, setNidaDoc] = useState(user.nida_or_passport || "");
  const [licenceDoc, setLicenceDoc] = useState(user.driving_licence_no || "");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoUpload = async (file: File) => {
    if (!token) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file, file.name);
      const res = await fetch(`${getApiUrl()}/api/uploads/profile-photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(d?.detail || "Could not upload profile photo");
      }
      const data = (await res.json()) as { url: string };
      setAvatarUrl(data.url);
      // Backend already persisted avatar_url immediately; sync React Auth state everywhere right away!
      const updatedUser: UserPublic = { ...user, avatar_url: data.url };
      updateLocalUser(updatedUser);
      onUserUpdated?.(updatedUser);
      setOk("Profile photo uploaded and saved across your account and chat!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const updated = await apiFetch<UserPublic>(
        "/api/auth/profile",
        {
          method: "PATCH",
          body: JSON.stringify({
            email: email.trim(),
            full_name: fullName.trim(),
            phone: phone.trim(),
            city,
            avatar_url: avatarUrl || undefined,
            residential_address: address.trim() || undefined,
            date_of_birth: dob || undefined,
            emergency_contact_name: emergencyName.trim() || undefined,
            emergency_contact_phone: emergencyPhone.trim() || undefined,
            business_name: portalRole === "owner" ? bizName.trim() : undefined,
            tin_number: portalRole === "owner" ? tinNumber.trim() : undefined,
            nida_or_passport: nidaDoc.trim() || undefined,
            driving_licence_no: portalRole !== "owner" ? licenceDoc.trim() || undefined : undefined,
            preferred_language: lang,
          }),
        },
        token
      );
      updateLocalUser(updated);
      onUserUpdated?.(updated);
      setOk("Account info, email & contact details updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile");
    } finally {
      setBusy(false);
    }
  };

  const resolvedAvatar = avatarUrl ? resolveMediaUrl(avatarUrl) : null;

  return (
    <>
      <ImageCropDialog
        file={pendingAvatarFile}
        shape="circle"
        title="Align & Optimize Profile Photo"
        onCancel={() => setPendingAvatarFile(null)}
        onConfirm={(optimized) => {
          setPendingAvatarFile(null);
          void handlePhotoUpload(optimized);
        }}
      />
      <Section
        title={lang === "sw" ? "Aina ya akaunti na uthibitisho" : "Account role & verification"}
        hint={
          lang === "sw"
            ? "Taarifa zako zilizothibitishwa hutumika kwenye ukodishaji wa magari, kuajiri dereva mtaalamu na risiti."
            : "Your verified account details are reused across vehicle rentals, professional driver bookings, and receipts."
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-3.5">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border border-neutral-200 bg-[#0A0A0A] text-white dark:border-zinc-700 dark:bg-white dark:text-[#0A0A0A]">
              {resolvedAvatar ? (
                <img src={resolvedAvatar} alt={user.full_name} className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center font-display text-sm font-bold">
                  {(user.full_name || "U").slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div>
              <p className="text-sm font-semibold">
                {portalRole === "owner"
                  ? "Fleet Owner Account"
                  : portalRole === "driver"
                    ? "Professional Driver Account"
                    : "Verified Customer / Renter Account"}
              </p>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-zinc-400">
                {user.email} · @{user.username}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setPendingAvatarFile(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => photoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-white cursor-pointer"
            >
              {uploadingPhoto ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
              {avatarUrl
                ? lang === "sw"
                  ? "Badilisha Picha"
                  : "Change Photo"
                : lang === "sw"
                  ? "Pakia Picha"
                  : "Upload Photo"}
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              {user.verification_status}
            </span>
          </div>
        </div>
      </Section>

      <Section
        title={
          portalRole === "owner"
            ? "Business, email & identity details"
            : "Personal info, email & emergency contact"
        }
        hint="Update your email, phone, residential address, and emergency contact. Private identity numbers (NIDA, Passport, Licence, TIN) are never shown publicly."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Full legal name</label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} required className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Phone number</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+255 7…" className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3 w-3" /> Email address
                </span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Primary operating city</label>
              <select value={city} onChange={(e) => setCity(e.target.value)} className={fieldCls}>
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Residential / Business address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g., Haile Selassie Rd, Masaki"
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Date of birth</label>
              <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Emergency contact full name</label>
              <input
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                placeholder="Next of kin / trusted contact"
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Emergency contact phone</label>
              <input
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                placeholder="+255 7XX XXX XXX"
                className={fieldCls}
              />
            </div>
            {portalRole === "owner" && (
              <>
                <div>
                  <label className={labelCls}>Business / Storefront name</label>
                  <input value={bizName} onChange={(e) => setBizName(e.target.value)} className={fieldCls} />
                </div>
                <div>
                  <label className={labelCls}>TRA TIN number</label>
                  <input value={tinNumber} onChange={(e) => setTinNumber(e.target.value)} placeholder="134-892-410" className={fieldCls} />
                </div>
              </>
            )}
            <div>
              <label className={labelCls}>NIDA / National ID or Passport</label>
              <input value={nidaDoc} onChange={(e) => setNidaDoc(e.target.value)} placeholder="19920415-14102-00018-22" className={fieldCls} />
            </div>
            {portalRole !== "owner" && (
              <div>
                <label className={labelCls}>Driving Licence / International Permit</label>
                <input value={licenceDoc} onChange={(e) => setLicenceDoc(e.target.value)} placeholder="TZ-DL-4001829301" className={fieldCls} />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <StatusMsg error={error} ok={ok} />
            <button type="submit" disabled={busy || uploadingPhoto} className={`${primaryCls} ml-auto`}>
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save changes
            </button>
          </div>
        </form>
      </Section>

      <Section title="Regional preferences" hint="Language and display currency for rates, deposits, and receipts.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <span className={labelCls}>Language</span>
            <div className="grid grid-cols-2 gap-2">
              {(["en", "sw"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold cursor-pointer ${lang === code
                    ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border-neutral-200 dark:border-zinc-800"
                    }`}
                >
                  <span>{code === "en" ? "English" : "Kiswahili"}</span>
                  {lang === code && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className={labelCls}>Currency</span>
            <div className="grid grid-cols-2 gap-2">
              {(["TZS", "USD"] as const).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => setCurrency(curr)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold cursor-pointer ${currency === curr
                    ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border-neutral-200 dark:border-zinc-800"
                    }`}
                >
                  <span>{curr === "TZS" ? "TZS (TSh)" : "USD ($)"}</span>
                  {currency === curr && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}

// ---------- Password & Security ----------
function SecuritySection({ portalRole }: { portalRole: "owner" | "renter" | "driver" }) {
  const { token } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [deviceInfo, setDeviceInfo] = useState({ name: "This browser", mobile: false });

  useEffect(() => {
    const ua = navigator.userAgent;
    const browser = /Edg\//.test(ua)
      ? "Edge"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
    const os = /iPhone|iPad/.test(ua)
      ? "iOS"
      : /Android/.test(ua)
        ? "Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS/.test(ua)
            ? "macOS"
            : "Linux";
    setDeviceInfo({ name: `${browser} on ${os}`, mobile: /iPhone|iPad|Android|Mobile/.test(ua) });
  }, []);

  const score = next.length < 8 ? 0 : strengthScore(next);
  const mismatch = confirm.length > 0 && confirm !== next;
  const canSave = Boolean(current && next.length >= 8 && next === confirm && !busy);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      await apiFetch(
        "/api/auth/change-password",
        {
          method: "POST",
          body: JSON.stringify({ current_password: current, new_password: next }),
        },
        token
      );
      setCurrent("");
      setNext("");
      setConfirm("");
      setOk("Password updated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change password");
    } finally {
      setBusy(false);
    }
  };

  const DeviceIcon = deviceInfo.mobile ? Smartphone : Monitor;

  return (
    <>
      <Section title="Change password" hint="Use at least 8 characters with uppercase, numbers, and symbols.">
        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div>
            <label htmlFor="cur-pw" className={labelCls}>Current password</label>
            <PasswordInput id="cur-pw" value={current} onChange={setCurrent} autoComplete="current-password" />
          </div>
          <div>
            <label htmlFor="new-pw" className={labelCls}>New password</label>
            <PasswordInput id="new-pw" value={next} onChange={setNext} autoComplete="new-password" />
            {next && (
              <div className="mt-2 flex items-center gap-3">
                <div className="flex flex-1 gap-1.5">
                  {[1, 2, 3, 4].map((i) => (
                    <span
                      key={i}
                      className={`h-1.5 flex-1 rounded-full ${i <= score
                        ? score >= 3
                          ? "bg-emerald-500"
                          : "bg-amber-500"
                        : "bg-neutral-200 dark:bg-zinc-800"
                        }`}
                    />
                  ))}
                </div>
                <span className="w-16 text-right text-[11px] font-medium text-neutral-500">
                  {STRENGTH_LABELS[score]}
                </span>
              </div>
            )}
          </div>
          <div>
            <label htmlFor="conf-pw" className={labelCls}>Confirm new password</label>
            <PasswordInput id="conf-pw" value={confirm} onChange={setConfirm} autoComplete="new-password" />
            {mismatch && <p className="mt-1 text-xs text-red-500">Passwords do not match</p>}
          </div>
          <div className="flex items-center justify-between gap-3 pt-1">
            <StatusMsg error={error} ok={ok} />
            <button type="submit" disabled={!canSave} className={`${primaryCls} ml-auto`}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              Update password
            </button>
          </div>
        </form>
      </Section>

      <Section title="Active session & signing" hint="Aligned with Tanzania Electronic Transactions Act & 2-Step Handover PIN security.">
        <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
          <DeviceIcon className="h-5 w-5 text-neutral-500" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {deviceInfo.name}
              <span className="ml-2 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                This device
              </span>
            </p>
            <p className="text-xs text-neutral-500">
              {portalRole === "owner" ? "Owner Fleet Console session" : "Renter Mobility Portal session"} · SHA-256 Agreement Signing enabled
            </p>
          </div>
        </div>
      </Section>
    </>
  );
}

// ---------- Appearance ----------
function AppearanceSection({ portalRole }: { portalRole: "owner" | "renter" | "driver" }) {
  const { token } = useAuth();
  const [a, setA] = useState<Appearance>(readAppearance);
  const [draft, setDraft] = useState(a.custom);
  const [sync, setSync] = useState(syncEnabled);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const custom = readable(draft);

  useEffect(() => {
    if (!sync || !token) return;
    const t = setTimeout(() => {
      setSaved("saving");
      apiFetch(
        "/api/auth/preferences",
        { method: "PATCH", body: JSON.stringify({ preferences: { appearance: a } }) },
        token
      )
        .then(() => setSaved("saved"))
        .catch(() => setSaved("error"));
    }, 600);
    return () => clearTimeout(t);
  }, [a, sync, token]);

  function update(patch: Partial<Appearance>) {
    const next = { ...a, ...patch };
    setA(next);
    applyAppearance(next);
  }

  function chooseTone(id: ToneId) {
    const tone = TONES.find((t) => t.id === id)!;
    update({ tone: id, theme: tone.theme });
  }

  function pickCustom(hex: string) {
    setDraft(hex);
    if (/^#[0-9a-f]{6}$/i.test(hex)) {
      update({ accent: "custom", custom: readable(hex).color });
    }
  }

  const themes: { id: ThemeChoice; label: string; icon: LucideIcon }[] = [
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
    { id: "system", label: "Match device", icon: Monitor },
  ];
  const ring = (on: boolean) =>
    on
      ? "border-[#0A0A0A] ring-1 ring-[#0A0A0A] dark:border-white dark:ring-white"
      : "border-neutral-200 hover:border-neutral-400 dark:border-zinc-800 dark:hover:border-zinc-600";

  return (
    <>
      <Section title="Live preview" hint="Changes apply instantaneously across your entire workspace.">
        <div className="relative overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 p-5 dark:border-zinc-800 dark:bg-zinc-900/70 sm:p-7">
          <div className="rv-surface relative mx-auto max-w-md rounded-2xl border p-5 shadow-md">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-neutral-200 pb-3 dark:border-zinc-800">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <Car className="h-3.5 w-3.5" />
                {portalRole === "owner" ? "Fleet Listing · Verified" : "Active Trip · Confirmed"}
              </span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                LATRA Valid
              </span>
            </div>
            <p className="font-display text-base font-semibold">Toyota Land Cruiser Prado TX-L</p>
            <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
              Dar es Salaam · T 482 DQX · TSh 280,000 / day
            </p>
            <div className="mt-4 flex gap-2">
              <span className="rv-accent-bg inline-flex h-8 items-center rounded-full px-4 text-xs font-semibold">
                View Receipt
              </span>
              <span className="inline-flex h-8 items-center rounded-full border border-neutral-300 px-4 text-xs font-semibold dark:border-zinc-700">
                Share
              </span>
            </div>
          </div>
        </div>
      </Section>

      <Section title="Theme">
        <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Theme">
          {themes.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={a.theme === id}
              onClick={() => update({ theme: id })}
              className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold transition-colors cursor-pointer ${ring(a.theme === id)}`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
              {a.theme === id && <Check className="ml-auto h-4 w-4" />}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Background tone" hint="Eye-comfort surfaces. Dark tones switch to dark mode; Warm Sand to light.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Background tone">
          {TONES.map((t) => {
            const on = a.tone === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => chooseTone(t.id)}
                className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${ring(on)}`}
              >
                <span aria-hidden="true" className="block rounded-lg border p-2" style={{ background: t.page, borderColor: t.line }}>
                  <span className="block rounded-md border p-2" style={{ background: t.card, borderColor: t.line }}>
                    <span className="block h-1.5 w-3/4 rounded-sm" style={{ background: t.theme === "dark" ? "#e5e7eb" : "#111111" }} />
                    <span className="mt-1.5 block h-1 w-1/2 rounded-sm" style={{ background: t.line }} />
                  </span>
                </span>
                <span className="mt-2 flex items-center gap-1.5 px-0.5 text-xs font-semibold">
                  {t.theme === "dark" ? <Moon className="h-3 w-3 opacity-60" /> : <Sun className="h-3 w-3 opacity-60" />}
                  {t.label}
                  {on && <Check className="ml-auto h-3.5 w-3.5" />}
                </span>
                <span className="block px-0.5 text-[11px] text-neutral-500 dark:text-zinc-400">{t.hint}</span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Accent color" hint="Highlights and primary controls. Bright colors are automatically deepened for WCAG contrast.">
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-10" role="radiogroup" aria-label="Accent color">
          {ACCENTS.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={a.accent === c.id}
              title={c.label}
              onClick={() => update({ accent: c.id })}
              className={`flex aspect-square items-center justify-center rounded-xl border-2 transition-transform hover:scale-105 cursor-pointer ${a.accent === c.id ? "border-[#0A0A0A] dark:border-white scale-105" : "border-transparent"
                }`}
              style={{ background: c.ink }}
            >
              {a.accent === c.id && <Check className="h-4 w-4 text-white" />}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-neutral-500">
          {a.accent === "custom" ? `Custom (${custom.color})` : ACCENTS.find((c) => c.id === a.accent)?.label}
        </p>

        <div className={`mt-4 flex flex-wrap items-center gap-4 rounded-xl border p-3.5 ${ring(a.accent === "custom")}`}>
          <label
            className="relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-neutral-300 dark:border-zinc-700"
            style={{ background: custom.color }}
          >
            <input
              type="color"
              value={/^#[0-9a-f]{6}$/i.test(draft) ? draft : "#0a7854"}
              onChange={(e) => pickCustom(e.target.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold">Custom brand color</p>
            <p className="text-[11px] text-neutral-500">
              {custom.adjusted
                ? `Deepened to ${custom.color} for readability (${custom.ratio.toFixed(1)}:1).`
                : `Contrast ${custom.ratio.toFixed(1)}:1 — readable (min ${MIN_CONTRAST}:1).`}
            </p>
          </div>
          <input
            value={draft}
            maxLength={7}
            onChange={(e) => pickCustom(e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`)}
            className="h-9 w-24 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 font-mono text-xs uppercase dark:border-zinc-800 dark:bg-zinc-900"
          />
        </div>
      </Section>

      <Section title="Card style" hint="Surface material across your workspace panels.">
        <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Card style">
          {GLASS.map((g) => (
            <button
              key={g.id}
              type="button"
              role="radio"
              aria-checked={a.glass === g.id}
              onClick={() => update({ glass: g.id })}
              className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${ring(a.glass === g.id)}`}
            >
              <span className="flex items-center gap-2 text-xs font-semibold">
                {g.label}
                {a.glass === g.id && <Check className="ml-auto h-3.5 w-3.5" />}
              </span>
              <span className="mt-1 block text-[11px] text-neutral-500 dark:text-zinc-400">{g.hint}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Accessibility" hint="Make your portal calmer and easier to read on every screen.">
        <span className={labelCls}>Text size</span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Text size">
          {TEXT_SIZES.map((sz) => (
            <button
              key={sz.id}
              type="button"
              role="radio"
              aria-checked={a.text === sz.id}
              onClick={() => update({ text: sz.id })}
              className={`flex h-16 flex-col items-center justify-center rounded-xl border transition-colors cursor-pointer ${ring(a.text === sz.id)}`}
            >
              <span className="font-semibold leading-none" style={{ fontSize: 15 * sz.scale }}>Aa</span>
              <span className="mt-1 text-[11px] text-neutral-500">{sz.label}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 divide-y divide-neutral-200 dark:divide-zinc-800">
          <Toggle
            on={a.motion === "reduce"}
            onChange={(on) => update({ motion: on ? "reduce" : "system" })}
            title="Reduce motion"
            hint="Turns off transitions and animated springs across panels."
          />
          <Toggle
            on={a.contrast === "more"}
            onChange={(on) => update({ contrast: on ? "more" : "default" })}
            title="Higher contrast"
            hint="Stronger border definitions on cards, tables, and form inputs."
          />
          <Toggle
            on={sync}
            onChange={(on) => {
              setSyncEnabled(on);
              setSync(on);
              setSaved("idle");
            }}
            title="Sync appearance across devices"
            hint={
              sync
                ? saved === "saving"
                  ? "Saving to your MyRydeLink account…"
                  : saved === "saved"
                    ? "Saved to your account."
                    : "Applies automatically wherever you sign in."
                : "Stored on this device only."
            }
          />
        </div>
      </Section>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            const reset: Appearance = { ...DEFAULT_APPEARANCE, custom: a.custom };
            setA(reset);
            applyAppearance(reset);
          }}
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
        >
          Reset appearance to default
        </button>
      </div>
    </>
  );
}

// ---------- Notifications & Privacy ----------
function PrivacySection({ portalRole }: { portalRole: "owner" | "renter" | "driver" }) {
  const { user, token } = useAuth();
  const prefs = (user?.preferences || {}) as Record<string, boolean | string>;

  const [showPhone, setShowPhone] = useState(Boolean(prefs.show_phone_in_chat));
  const [countdownAlerts, setCountdownAlerts] = useState(prefs.countdown_alerts !== false);
  const [complianceAlerts, setComplianceAlerts] = useState(prefs.compliance_alerts !== false);
  const [storefrontVis, setStorefrontVis] = useState<string>(
    typeof prefs.storefront_visibility === "string" ? prefs.storefront_visibility : "public"
  );
  const [pushPerm, setPushPerm] = useState<string>(
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default"
  );
  const [ok, setOk] = useState<string | null>(null);

  const persistPref = async (patch: Record<string, unknown>) => {
    if (!token) return;
    setOk(null);
    try {
      await apiFetch("/api/auth/preferences", { method: "PATCH", body: JSON.stringify({ preferences: patch }) }, token);
      setOk("Preference saved");
    } catch {
      // ignore
    }
  };

  const enableBrowserPush = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setPushPerm(result);
  };

  return (
    <>
      <Section title="Notifications & alerts" hint="Control countdown milestones, booking notifications, and chat alerts.">
        <div className="divide-y divide-neutral-200 dark:divide-zinc-800">
          <Toggle
            on={countdownAlerts}
            onChange={(on) => {
              setCountdownAlerts(on);
              persistPref({ countdown_alerts: on });
            }}
            title="Rental countdown & handover reminders"
            hint="Receive alerts at 24h, 6h, 2h, and 30m before return deadline and on 6-digit PIN handover."
          />
          {portalRole === "owner" && (
            <Toggle
              on={complianceAlerts}
              onChange={(on) => {
                setComplianceAlerts(on);
                persistPref({ compliance_alerts: on });
              }}
              title="LATRA & motor insurance expiry alerts"
              hint="Advance warnings before compliance auto-lock pauses your vehicle listing."
            />
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-3">
            <Bell className="h-4 w-4 text-neutral-500" />
            <div>
              <p className="text-xs font-semibold">Desktop & background push notifications</p>
              <p className="text-[11px] text-neutral-500">
                Status: <strong className="uppercase">{pushPerm}</strong>
              </p>
            </div>
          </div>
          {pushPerm !== "granted" && (
            <button type="button" onClick={enableBrowserPush} className={primaryCls}>
              Enable Alerts
            </button>
          )}
        </div>
      </Section>

      <Section title="Masked chat privacy" hint="MyRydeLink protects personal phone numbers inside real-time chat by default.">
        <Toggle
          on={showPhone}
          onChange={(on) => {
            setShowPhone(on);
            persistPref({ show_phone_in_chat: on });
          }}
          title="Show my phone number in chat"
          hint="Off by default. When off, peers can only message or call you inside MyRydeLink WebRTC."
        />
        <StatusMsg error={null} ok={ok} />
      </Section>

      {portalRole === "owner" && (
        <Section title="Fleet storefront visibility" hint="Choose how renters discover your fleet storefront.">
          <div className="space-y-2">
            {[
              { id: "public", label: "Public marketplace", hint: "Listed across MyRydeLink discovery & shareable vehicle URLs", icon: Globe },
              { id: "unlisted", label: "Direct link only", hint: "Accessible only to clients who have your shareable link or QR code", icon: Link2 },
            ].map(({ id, label, hint, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setStorefrontVis(id);
                  persistPref({ storefront_visibility: id });
                }}
                className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${storefrontVis === id
                  ? "border-[#0A0A0A] dark:border-white"
                  : "border-neutral-200 dark:border-zinc-800"
                  }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">
                  <span className="block text-xs font-semibold">{label}</span>
                  <span className="block text-[11px] text-neutral-500">{hint}</span>
                </span>
                {storefrontVis === id && <Check className="h-4 w-4" />}
              </button>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}

// ---------- Your Data ----------
function DataSection({ user }: { user: UserPublic }) {
  const router = useRouter();
  const { token, logout } = useAuth();
  const [downloading, setDownloading] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownload = async () => {
    if (!token) return;
    setDownloading(true);
    try {
      const data = await apiFetch<Record<string, unknown>>("/api/auth/export", {}, token);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rovanta-${user.username}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(
        "/api/auth/account",
        { method: "DELETE", body: JSON.stringify({ password, confirm }) },
        token
      );
      logout();
      router.replace("/auth");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete account");
      setBusy(false);
    }
  };

  return (
    <>
      <Section
        title="Download your data"
        hint="Export your MyRydeLink profile, verification records, fleet listings, bookings, and receipt references as JSON (Personal Data Protection Act 2022)."
      >
        <button type="button" onClick={handleDownload} disabled={downloading} className={primaryCls}>
          {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          Download my data (JSON)
        </button>
      </Section>

      <section className="rounded-2xl border border-red-300/70 bg-white p-5 shadow-sm dark:border-red-900/70 dark:bg-[#141417] sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-red-600 dark:text-red-400">
          <Trash2 className="h-4 w-4" /> Delete account
        </h2>
        <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
          Permanently removes your account, listings, and session access. Download your records first if you need a copy.
        </p>
        <form onSubmit={handleDelete} className="mt-4 space-y-3 max-w-md">
          <div>
            <label htmlFor="del-pw" className={labelCls}>Password</label>
            <PasswordInput id="del-pw" value={password} onChange={setPassword} autoComplete="current-password" />
          </div>
          <div>
            <label htmlFor="del-conf" className={labelCls}>
              Type <span className="font-mono font-bold">DELETE</span> to confirm
            </label>
            <input
              id="del-conf"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="off"
              placeholder="DELETE"
              className={fieldCls}
            />
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
          <button
            type="submit"
            disabled={!password || confirm !== "DELETE" || busy}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-red-600 px-5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-40 cursor-pointer"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Permanently delete account
          </button>
        </form>
      </section>
    </>
  );
}
