"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  FileCheck2,
  KeyRound,
  Loader2,
  Send,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { apiFetch, getApiUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { DriverFullProfile } from "@/lib/driverApi";

interface DriverOnboardingWizardProps {
  profile: DriverFullProfile;
  onUpdated: (prof: DriverFullProfile) => void;
}

const LICENCE_CLASSES = ["A", "B", "C", "C1", "D", "E"];
const VEH_CATS = ["SUV", "Sedan", "Hatchback", "Luxury", "4x4", "Pickup", "Van"];
const LANG_OPTIONS = ["English", "Swahili", "French", "Arabic"];
const AREA_OPTIONS = ["Dar es Salaam", "Masaki", "Oysterbay", "CBD", "JNIA Airport", "Arusha", "Moshi", "Zanzibar", "Dodoma", "Mwanza"];

const fieldCls =
  "mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white";

export function DriverOnboardingWizard({ profile, onUpdated }: DriverOnboardingWizardProps) {
  const { user, token, updateLocalUser } = useAuth();
  const tokenRef = useRef(token);
  tokenRef.current = token;

  // Personal
  const [displayName, setDisplayName] = useState(profile.display_name || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [dob, setDob] = useState(profile.date_of_birth || "");
  const [address, setAddress] = useState(profile.residential_address || "");
  const [emergName, setEmergName] = useState(profile.emergency_contact_name || "");
  const [emergPhone, setEmergPhone] = useState(profile.emergency_contact_phone || "");
  const [photoUrl, setPhotoUrl] = useState(profile.profile_photo_url || "");

  // Phone OTP
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(profile.phone_verified);

  // Identity
  const [docType, setDocType] = useState<"NIDA" | "PASSPORT" | "NATIONAL_ID">(profile.identity_doc_type || "NIDA");
  const [docNumber, setDocNumber] = useState(profile.identity_doc_number || "");
  const [hasFront, setHasFront] = useState(profile.has_identity_front);
  const [hasBack, setHasBack] = useState(profile.has_identity_back);
  const [hasSelfie, setHasSelfie] = useState(profile.has_selfie_liveness);

  // Driving Licence
  const [licNumber, setLicNumber] = useState(profile.licence_number || "");
  const [hasLicPhoto, setHasLicPhoto] = useState(profile.has_licence_photo);
  const [licCats, setLicCats] = useState<string[]>(profile.licence_categories?.length ? profile.licence_categories : ["B"]);
  const [licExpiry, setLicExpiry] = useState(profile.licence_expiry_date || "");
  const [yearsExp, setYearsExp] = useState(profile.years_experience || 2);
  const [transCap, setTransCap] = useState<"both" | "automatic" | "manual">(profile.transmission_capability || "both");
  const [vehCats, setVehCats] = useState<string[]>(profile.vehicle_categories?.length ? profile.vehicle_categories : ["Sedan", "SUV"]);

  // Background, Areas & Payout
  const [bio, setBio] = useState(profile.bio || "");
  const [employersText, setEmployersText] = useState((profile.previous_employers || []).join(", "));
  const [languages, setLanguages] = useState<string[]>(profile.languages?.length ? profile.languages : ["English", "Swahili"]);
  const [certTitle, setCertTitle] = useState(profile.training_certificates?.[0]?.title || "");
  const [certIssuer, setCertIssuer] = useState(profile.training_certificates?.[0]?.issuer || "");
  const [refName, setRefName] = useState(profile.references_list?.[0]?.name || "");
  const [refPhone, setRefPhone] = useState(profile.references_list?.[0]?.phone || "");
  const [baseCity, setBaseCity] = useState(profile.base_city || "Dar es Salaam");
  const [serviceAreas, setServiceAreas] = useState<string[]>(profile.service_areas?.length ? profile.service_areas : ["Dar es Salaam"]);
  const [payoutProvider, setPayoutProvider] = useState(profile.payout_provider || "M-Pesa");
  const [payoutNumber, setPayoutNumber] = useState(profile.payout_number || profile.phone || "");
  const [payoutName, setPayoutName] = useState(profile.payout_account_name || profile.display_name || "");
  const [locConsent, setLocConsent] = useState(profile.location_consent);
  const [dataConsent, setDataConsent] = useState(profile.data_processing_consent);

  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggleArr = (arr: string[], val: string, setter: (v: string[]) => void) => {
    setter(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  const uploadPrivateDoc = async (field: "identity_front" | "identity_back" | "selfie_liveness" | "licence_photo", file: File) => {
    if (!tokenRef.current) return;
    setUploadingField(field);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file, file.name);
      const res = await fetch(`${getApiUrl()}/api/drivers/documents/upload?doc_field=${field}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenRef.current}` },
        body: fd,
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(d?.detail || "Document upload failed");
      }
      if (field === "identity_front") setHasFront(true);
      if (field === "identity_back") setHasBack(true);
      if (field === "selfie_liveness") setHasSelfie(true);
      if (field === "licence_photo") setHasLicPhoto(true);
      setToast("Document uploaded securely to private encrypted storage.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingField(null);
    }
  };

  const uploadProfilePhoto = async (file: File) => {
    if (!tokenRef.current) return;
    setUploadingField("profile_photo");
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file, file.name);
      const res = await fetch(`${getApiUrl()}/api/uploads/profile-photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenRef.current}` },
        body: fd,
      });
      if (!res.ok) throw new Error("Could not upload profile photo");
      const data = (await res.json()) as { url: string };
      setPhotoUrl(data.url);
      if (user) {
        updateLocalUser({ ...user, avatar_url: data.url });
      }
      setToast("Profile photo uploaded and saved across your account and chat.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingField(null);
    }
  };

  const handleSendPhoneOtp = async () => {
    if (!tokenRef.current) return;
    setBusy("otp-send");
    setError(null);
    try {
      const r = await apiFetch<{ email_sent?: boolean; demo_otp?: string | null }>("/api/drivers/me/phone-otp", { method: "POST" }, tokenRef.current);
      setOtpSent(true);
      setDemoOtp(r.demo_otp || null);
      setToast(r.email_sent ? "6-digit verification OTP sent to your email." : "6-digit OTP generated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send OTP");
    } finally {
      setBusy(null);
    }
  };

  const handleVerifyPhoneOtp = async () => {
    if (!tokenRef.current || otpCode.length !== 6) return;
    setBusy("otp-verify");
    setError(null);
    try {
      await apiFetch("/api/drivers/me/verify-phone-otp", { method: "POST", body: JSON.stringify({ code: otpCode }) }, tokenRef.current);
      setPhoneVerified(true);
      setOtpSent(false);
      setDemoOtp(null);
      setToast("Contact number verified!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid OTP");
    } finally {
      setBusy(null);
    }
  };

  const buildPayload = () => ({
    display_name: displayName.trim(),
    phone: phone.trim(),
    profile_photo_url: photoUrl || undefined,
    date_of_birth: dob || undefined,
    residential_address: address.trim() || undefined,
    emergency_contact_name: emergName.trim() || undefined,
    emergency_contact_phone: emergPhone.trim() || undefined,
    identity_doc_type: docType,
    identity_doc_number: docNumber.trim() || undefined,
    licence_number: licNumber.trim() || undefined,
    licence_categories: licCats,
    licence_expiry_date: licExpiry || undefined,
    years_experience: Number(yearsExp) || 1,
    transmission_capability: transCap,
    vehicle_categories: vehCats,
    bio: bio.trim() || undefined,
    previous_employers: employersText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    languages,
    training_certificates: certTitle.trim()
      ? [{ title: certTitle.trim(), issuer: certIssuer.trim() || "Certified Institute" }]
      : [],
    references_list: refName.trim() ? [{ name: refName.trim(), phone: refPhone.trim() }] : [],
    base_city: baseCity,
    service_areas: serviceAreas,
    payout_provider: payoutProvider,
    payout_number: payoutNumber.trim() || undefined,
    payout_account_name: payoutName.trim() || undefined,
    location_consent: locConsent,
    data_processing_consent: dataConsent,
  });

  const handleSaveDraft = async () => {
    if (!tokenRef.current) return;
    setBusy("save");
    setError(null);
    try {
      const updated = await apiFetch<DriverFullProfile>(
        "/api/drivers/me/profile",
        { method: "PUT", body: JSON.stringify(buildPayload()) },
        tokenRef.current
      );
      onUpdated(updated);
      setToast("Driver application draft saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile");
    } finally {
      setBusy(null);
    }
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenRef.current) return;
    setBusy("submit");
    setError(null);
    try {
      await apiFetch<DriverFullProfile>(
        "/api/drivers/me/profile",
        { method: "PUT", body: JSON.stringify(buildPayload()) },
        tokenRef.current
      );
      const submitted = await apiFetch<DriverFullProfile>("/api/drivers/me/submit", { method: "POST" }, tokenRef.current);
      onUpdated(submitted);
      setToast("Application submitted! ROVANTA Administrators will review your KYC & licence documents shortly.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit application");
    } finally {
      setBusy(null);
    }
  };

  return (
    <form onSubmit={handleSubmitApplication} className="space-y-5">
      {/* Status Banner */}
      <div className="rv-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            Application &amp; Compliance Status
          </p>
          <p className="mt-0.5 font-display text-base font-bold">{profile.application_status.replace(/_/g, " ")}</p>
          {profile.admin_review_notes && (
            <p className="mt-1 text-neutral-600 dark:text-zinc-300">Admin Note: {profile.admin_review_notes}</p>
          )}
          {profile.requested_documents_note && (
            <p className="mt-1 font-semibold text-amber-700 dark:text-amber-300">
              Additional Docs Requested: {profile.requested_documents_note}
            </p>
          )}
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold ${
            profile.application_status === "APPROVED"
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : profile.application_status === "REJECTED" || profile.application_status === "SUSPENDED"
              ? "bg-red-500/15 text-red-700 dark:text-red-300"
              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
          }`}
        >
          {profile.application_status === "APPROVED" ? <ShieldCheck className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
          {profile.application_status.replace(/_/g, " ")}
        </span>
      </div>

      {toast && <div className="rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-semibold text-white">{toast}</div>}
      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      {/* A. Personal Information & OTP Phone Verification */}
      <section className="rv-surface rounded-2xl border p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold">A. Personal Information &amp; Photo</h3>
          <label className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-semibold dark:border-zinc-700 cursor-pointer">
            {uploadingField === "profile_photo" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
            {photoUrl ? "Change Profile Photo" : "Upload Profile Photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadProfilePhoto(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold">
            Full Legal Name *
            <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Date of Birth *
            <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Phone Number *
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+255 7XX XXX XXX" className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Residential Address (Private — Never Public) *
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, Ward, City" className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Emergency Contact Name *
            <input value={emergName} onChange={(e) => setEmergName(e.target.value)} className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Emergency Contact Phone *
            <input value={emergPhone} onChange={(e) => setEmergPhone(e.target.value)} placeholder="+255…" className={fieldCls} />
          </label>
        </div>

        {/* OTP Verification Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-emerald-600" />
            <span>
              Contact Verification:{" "}
              <strong className={phoneVerified ? "text-emerald-600" : "text-amber-600"}>
                {phoneVerified ? "Verified ✓" : "Pending OTP"}
              </strong>
            </span>
          </div>
          {!phoneVerified && (
            <div className="flex flex-wrap items-center gap-2">
              {!otpSent ? (
                <button type="button" disabled={busy === "otp-send"} onClick={handleSendPhoneOtp} className="rounded-full bg-[#0A0A0A] px-3.5 py-1.5 font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer">
                  Send 6-Digit OTP
                </button>
              ) : (
                <>
                  {demoOtp && <span className="font-mono font-bold text-emerald-700">OTP: {demoOtp}</span>}
                  <input
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="6-digit OTP"
                    className="h-8 w-28 rounded-full border border-neutral-300 bg-white px-3 font-mono text-xs text-[#0A0A0A]"
                  />
                  <button type="button" disabled={busy === "otp-verify"} onClick={handleVerifyPhoneOtp} className="rounded-full bg-emerald-600 px-3.5 py-1.5 font-bold text-white cursor-pointer">
                    Verify
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* B. Private Identity Verification Documents */}
      <section className="rv-surface rounded-2xl border p-5 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold">B. Identity Verification (Encrypted Private Storage)</h3>
          <p className="text-[11px] text-neutral-500">
            Stored strictly in private storage and accessible ONLY to ROVANTA Compliance Admins via signed 5-minute audit-logged URLs.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold">
            Identity Document Type *
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as "NIDA" | "PASSPORT" | "NATIONAL_ID")}
              className={fieldCls}
            >
              <option value="NIDA">Tanzania NIDA National ID</option>
              <option value="PASSPORT">Passport</option>
              <option value="NATIONAL_ID">Other Accepted National ID</option>
            </select>
          </label>
          <label className="text-xs font-semibold">
            Identity Document / Passport Number *
            <input required value={docNumber} onChange={(e) => setDocNumber(e.target.value)} placeholder="NIDA or Passport #" className={fieldCls} />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              { key: "identity_front", label: "ID Front Photo / PDF", done: hasFront },
              { key: "identity_back", label: "ID Back Photo (if applicable)", done: hasBack },
              { key: "selfie_liveness", label: "Selfie / Liveness Photo", done: hasSelfie },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed p-4 text-center text-xs cursor-pointer ${
                item.done
                  ? "border-emerald-500/50 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300"
                  : "border-neutral-300 bg-neutral-50 dark:border-zinc-700 dark:bg-zinc-900"
              }`}
            >
              {uploadingField === item.key ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : item.done ? (
                <FileCheck2 className="h-5 w-5" />
              ) : (
                <Upload className="h-5 w-5 text-neutral-400" />
              )}
              <span className="font-semibold">{item.label}</span>
              <span className="text-[10px] opacity-75">{item.done ? "Uploaded ✓ (Click to replace)" : "JPG, PNG, WEBP, PDF ≤ 5MB"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadPrivateDoc(item.key, f);
                  e.target.value = "";
                }}
              />
            </label>
          ))}
        </div>
      </section>

      {/* C. Driving Licence Information */}
      <section className="rv-surface rounded-2xl border p-5 space-y-4">
        <h3 className="font-display text-base font-bold">C. Driving Licence &amp; Vehicle Capabilities</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold">
            Driving Licence Number *
            <input required value={licNumber} onChange={(e) => setLicNumber(e.target.value)} placeholder="TZ-DL-…" className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Licence Expiry Date *
            <input type="date" required value={licExpiry} onChange={(e) => setLicExpiry(e.target.value)} className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Years of Driving Experience *
            <input type="number" min={0} max={50} value={yearsExp} onChange={(e) => setYearsExp(Number(e.target.value))} className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Transmission Capability
            <select value={transCap} onChange={(e) => setTransCap(e.target.value as "both" | "automatic" | "manual")} className={fieldCls}>
              <option value="both">Both Automatic &amp; Manual</option>
              <option value="automatic">Automatic Only</option>
              <option value="manual">Manual Only</option>
            </select>
          </label>
        </div>

        <label
          className={`flex items-center justify-between gap-3 rounded-2xl border border-dashed p-3.5 text-xs cursor-pointer ${
            hasLicPhoto
              ? "border-emerald-500/50 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300"
              : "border-neutral-300 bg-neutral-50 dark:border-zinc-700 dark:bg-zinc-900"
          }`}
        >
          <span className="font-semibold">
            {hasLicPhoto ? "Driving Licence Photograph Uploaded ✓" : "Upload Clear Driving Licence Photograph / PDF *"}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1 text-[11px] font-semibold text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white">
            {uploadingField === "licence_photo" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
            Upload
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadPrivateDoc("licence_photo", f);
              e.target.value = "";
            }}
          />
        </label>

        <div className="space-y-2 text-xs">
          <p className="font-semibold">Licence Categories</p>
          <div className="flex flex-wrap gap-1.5">
            {LICENCE_CLASSES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => toggleArr(licCats, c, setLicCats)}
                className={`rounded-full px-3 py-1 font-bold cursor-pointer ${
                  licCats.includes(c)
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border border-neutral-200 dark:border-zinc-800"
                }`}
              >
                Class {c}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <p className="font-semibold">Vehicle Categories You Can Operate</p>
          <div className="flex flex-wrap gap-1.5">
            {VEH_CATS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => toggleArr(vehCats, c, setVehCats)}
                className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${
                  vehCats.includes(c)
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border border-neutral-200 dark:border-zinc-800"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* D. Professional Background, Service Areas, Payouts & Consent */}
      <section className="rv-surface rounded-2xl border p-5 space-y-4">
        <h3 className="font-display text-base font-bold">D. Professional Background, Service Areas &amp; Payout</h3>
        <label className="block text-xs font-semibold">
          Professional Summary / Driving Experience
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Describe your driving background, executive chauffeur experience, highway familiarity..."
            className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold">
            Previous Employers (optional, comma-separated)
            <input value={employersText} onChange={(e) => setEmployersText(e.target.value)} className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Primary Base City
            <select value={baseCity} onChange={(e) => setBaseCity(e.target.value)} className={fieldCls}>
              {["Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold">
            Training Certificate (optional)
            <input value={certTitle} onChange={(e) => setCertTitle(e.target.value)} placeholder="e.g., NIT Defensive Driving" className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Issuing Organization (optional)
            <input value={certIssuer} onChange={(e) => setCertIssuer(e.target.value)} placeholder="e.g., National Institute of Transport" className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Reference Contact Name (optional)
            <input value={refName} onChange={(e) => setRefName(e.target.value)} className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Reference Phone (optional)
            <input value={refPhone} onChange={(e) => setRefPhone(e.target.value)} className={fieldCls} />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold">
            Payout Mobile Money Provider
            <select value={payoutProvider} onChange={(e) => setPayoutProvider(e.target.value)} className={fieldCls}>
              {["M-Pesa", "Airtel Money", "Mixx by Yas", "HaloPesa", "Bank Transfer"].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold">
            Payout Mobile / Account Number
            <input value={payoutNumber} onChange={(e) => setPayoutNumber(e.target.value)} placeholder="+255 7XX…" className={fieldCls} />
          </label>
          <label className="text-xs font-semibold">
            Account Holder Name
            <input value={payoutName} onChange={(e) => setPayoutName(e.target.value)} className={fieldCls} />
          </label>
        </div>

        <div className="space-y-2 text-xs">
          <p className="font-semibold">Languages Spoken</p>
          <div className="flex flex-wrap gap-1.5">
            {LANG_OPTIONS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => toggleArr(languages, l, setLanguages)}
                className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${
                  languages.includes(l) ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]" : "border border-neutral-200 dark:border-zinc-800"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <p className="font-semibold">Preferred Service Areas</p>
          <div className="flex flex-wrap gap-1.5">
            {AREA_OPTIONS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => toggleArr(serviceAreas, a, setServiceAreas)}
                className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${
                  serviceAreas.includes(a) ? "bg-emerald-600 text-white" : "border border-neutral-200 dark:border-zinc-800"
                }`}
              >
                {a}
              </button>
            ))}
          </div>
        </div>

        {/* Legal Data & GPS Consent */}
        <div className="space-y-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="checkbox" checked={dataConsent} onChange={(e) => setDataConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0A0A0A]" />
            <span>
              I consent to ROVANTA verifying my NIDA/Passport and driving licence under Tanzania data protection regulations.
            </span>
          </label>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="checkbox" checked={locConsent} onChange={(e) => setLocConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0A0A0A]" />
            <span>
              I consent to live GPS sharing strictly while en route to pickup or driving an authorized active trip (never outside authorized periods).
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleSaveDraft}
            className="rounded-full border border-neutral-300 px-5 py-2.5 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
          >
            {busy === "save" ? "Saving…" : "Save Draft"}
          </button>
          <button
            type="submit"
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
          >
            {busy === "submit" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Submit for Admin Verification
          </button>
        </div>
      </section>

      {/* Verification History Audit Log */}
      {profile.verification_history?.length > 0 && (
        <section className="rv-surface rounded-2xl border p-5 space-y-2.5 text-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Verification History</p>
          {profile.verification_history.map((h, i) => (
            <div key={i} className="flex items-start justify-between gap-2 rounded-xl bg-neutral-50 px-3 py-2 dark:bg-zinc-900">
              <div>
                <p className="font-bold">{h.status.replace(/_/g, " ")} · {h.actor}</p>
                <p className="text-[11px] text-neutral-500">{h.notes}</p>
              </div>
              <span className="shrink-0 text-[10px] text-neutral-400">{new Date(h.at).toLocaleDateString()}</span>
            </div>
          ))}
        </section>
      )}
    </form>
  );
}
