"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Camera,
  Check,
  CreditCard,
  FileCheck2,
  IdCard,
  KeyRound,
  Loader2,
  Send,
  ShieldCheck,
  Upload,
  UserRound,
} from "lucide-react";
import { apiFetch, getApiUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { DriverFullProfile } from "@/lib/driverApi";

interface DriverOnboardingWizardProps {
  profile: DriverFullProfile;
  onUpdated: (prof: DriverFullProfile) => void;
}

type KycStep = "A" | "B" | "C" | "D";

const LICENCE_CLASSES = ["A", "B", "C", "C1", "D", "E"];
const VEH_CATS = ["SUV", "Sedan", "Hatchback", "Luxury", "4x4", "Pickup", "Van"];
const LANG_OPTIONS = ["English", "Swahili", "French", "Arabic"];
const AREA_OPTIONS = [
  "Dar es Salaam",
  "Masaki",
  "Oysterbay",
  "CBD",
  "JNIA Airport",
  "Arusha",
  "Moshi",
  "Zanzibar",
  "Dodoma",
  "Mwanza",
];

const NIDA_REGEX = /^(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])-\d{5}-\d{5}-\d{2}$/;
const MAX_PDF_BYTES = 2 * 1024 * 1024;

function formatNidaInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 20);
  const parts: string[] = [];
  if (digits.length > 0) parts.push(digits.slice(0, 8));
  if (digits.length > 8) parts.push(digits.slice(8, 13));
  if (digits.length > 13) parts.push(digits.slice(13, 18));
  if (digits.length > 18) parts.push(digits.slice(18, 20));
  return parts.join("-");
}

/** Auto-optimize verification card photos to crisp <= 500 KB HD WebP for instant Admin preview */
async function optimizeDocImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  if (file.size <= 500 * 1024 && file.type === "image/webp") return file;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxEdge = 1600;
      let w = img.naturalWidth;
      let h = img.naturalHeight;
      if (w > maxEdge || h > maxEdge) {
        if (w >= h) {
          h = Math.round((h * maxEdge) / w);
          w = maxEdge;
        } else {
          w = Math.round((w * maxEdge) / h);
          h = maxEdge;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(file);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
      const baseName = file.name.replace(/\.[^.]+$/, "");
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) return resolve(file);
          resolve(new File([blob], `${baseName}.webp`, { type: "image/webp" }));
        },
        "image/webp",
        0.86
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

const fieldCls =
  "mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white";

export function DriverOnboardingWizard({ profile, onUpdated }: DriverOnboardingWizardProps) {
  const { user, token, updateLocalUser } = useAuth();
  const { lang } = useI18n();
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const [activeStep, setActiveStep] = useState<KycStep>("A");

  // Step A: Personal
  const [displayName, setDisplayName] = useState(profile.display_name || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [dob, setDob] = useState(profile.date_of_birth || "");
  const [address, setAddress] = useState(profile.residential_address || "");
  const [emergName, setEmergName] = useState(profile.emergency_contact_name || "");
  const [emergPhone, setEmergPhone] = useState(profile.emergency_contact_phone || "");
  const [photoUrl, setPhotoUrl] = useState(profile.profile_photo_url || "");
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(profile.phone_verified);

  // Step B: NIDA / Identity (holds files to also push straight to unified Admin Verification Queue)
  const [docType, setDocType] = useState<"NIDA" | "PASSPORT" | "NATIONAL_ID">(profile.identity_doc_type || "NIDA");
  const [docNumber, setDocNumber] = useState(
    profile.identity_doc_type === "NIDA" && profile.identity_doc_number
      ? formatNidaInput(profile.identity_doc_number)
      : profile.identity_doc_number || ""
  );
  const [hasFront, setHasFront] = useState(profile.has_identity_front);
  const [hasBack, setHasBack] = useState(profile.has_identity_back);
  const [hasSelfie, setHasSelfie] = useState(profile.has_selfie_liveness);
  const [nidaFrontFile, setNidaFrontFile] = useState<File | null>(null);
  const [nidaBackFile, setNidaBackFile] = useState<File | null>(null);
  const [nidaSubmittedAdmin, setNidaSubmittedAdmin] = useState(false);

  // Step C: Driving Licence (holds files to push straight to unified Admin Verification Queue)
  const [licNumber, setLicNumber] = useState(profile.licence_number || "");
  const [hasLicPhoto, setHasLicPhoto] = useState(profile.has_licence_photo);
  const [licFrontFile, setLicFrontFile] = useState<File | null>(null);
  const [licBackFile, setLicBackFile] = useState<File | null>(null);
  const [licSubmittedAdmin, setLicSubmittedAdmin] = useState(false);
  const [licCats, setLicCats] = useState<string[]>(profile.licence_categories?.length ? profile.licence_categories : ["B"]);
  const [licExpiry, setLicExpiry] = useState(profile.licence_expiry_date || "");
  const [yearsExp, setYearsExp] = useState(profile.years_experience || 2);
  const [transCap, setTransCap] = useState<"both" | "automatic" | "manual">(profile.transmission_capability || "both");
  const [vehCats, setVehCats] = useState<string[]>(profile.vehicle_categories?.length ? profile.vehicle_categories : ["Sedan", "SUV"]);

  // Step D: Background, Service Areas & Payout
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

  const uploadPrivateDoc = async (
    field: "identity_front" | "identity_back" | "selfie_liveness" | "licence_photo",
    rawFile: File
  ) => {
    if (!tokenRef.current) return;
    if (rawFile.type === "application/pdf" && rawFile.size > MAX_PDF_BYTES) {
      setError("PDF exceeds 2 MB. Recommended size is under 500 KB.");
      return;
    }
    setUploadingField(field);
    setError(null);
    try {
      const file = await optimizeDocImage(rawFile);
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
      if (field === "identity_front") {
        setHasFront(true);
        setNidaFrontFile(file);
      }
      if (field === "identity_back") {
        setHasBack(true);
        setNidaBackFile(file);
      }
      if (field === "selfie_liveness") setHasSelfie(true);
      if (field === "licence_photo") {
        setHasLicPhoto(true);
        setLicFrontFile(file);
      }
      setToast(
        lang === "sw"
          ? `Nyaraka imepakiwa salama (${Math.round(file.size / 1024)} KB). Bofya kitufe cha kutuma kwa Admin chini.`
          : `Document uploaded (${Math.round(file.size / 1024)} KB). Click Submit below to send to Admin Queue.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingField(null);
    }
  };

  const uploadProfilePhoto = async (rawFile: File) => {
    if (!tokenRef.current) return;
    setUploadingField("profile_photo");
    setError(null);
    try {
      const file = await optimizeDocImage(rawFile);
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
      if (user) updateLocalUser({ ...user, avatar_url: data.url });
      setToast(lang === "sw" ? "Picha ya wasifu imehifadhiwa." : "Profile photo uploaded and saved.");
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

  // STEP A SUBMIT: Save Personal Info
  const handleSubmitStepA = async () => {
    if (!tokenRef.current) return;
    if (!displayName.trim() || !phone.trim()) {
      setError(lang === "sw" ? "Tafadhali jaza Jina Kamili na Namba ya Simu." : "Please enter your Full Legal Name and Phone Number.");
      return;
    }
    setBusy("step-a");
    setError(null);
    try {
      const updated = await apiFetch<DriverFullProfile>(
        "/api/drivers/me/profile",
        { method: "PUT", body: JSON.stringify(buildPayload()) },
        tokenRef.current
      );
      onUpdated(updated);
      setToast(lang === "sw" ? "Hatua A (Taarifa Binafsi) imehifadhiwa!" : "Step A (Personal Information) saved!");
      setActiveStep("B");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save personal info");
    } finally {
      setBusy(null);
    }
  };

  // STEP B SUBMIT: Save NIDA + Send Directly to Unified Admin Verification Queue (/api/verifications/submit)
  const handleSubmitStepB = async () => {
    if (!tokenRef.current) return;
    const trimmed = docNumber.trim();
    if (!trimmed) {
      setError(lang === "sw" ? "Tafadhali weka namba ya NIDA au Pasipoti." : "Please enter your NIDA or Passport number.");
      return;
    }
    if (docType === "NIDA" && !NIDA_REGEX.test(trimmed)) {
      setError("Invalid Tanzania NIDA format. Use YYYYMMDD-XXXXX-XXXXX-XX (e.g. 20030228-15129-00001-10).");
      return;
    }
    setBusy("step-b");
    setError(null);
    try {
      const updated = await apiFetch<DriverFullProfile>(
        "/api/drivers/me/profile",
        { method: "PUT", body: JSON.stringify(buildPayload()) },
        tokenRef.current
      );
      onUpdated(updated);

      // Push directly into the unified Admin Verification Queue so Admin can preview & approve NIDA
      const fd = new FormData();
      fd.append("doc_type", "nida");
      fd.append("document_number", trimmed);
      fd.append("consent_accepted", "true");
      if (nidaFrontFile) fd.append("file", nidaFrontFile, nidaFrontFile.name);
      if (nidaBackFile) fd.append("back_file", nidaBackFile, nidaBackFile.name);

      const vRes = await fetch(`${getApiUrl()}/api/verifications/submit`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenRef.current}` },
        body: fd,
      });
      if (!vRes.ok) {
        const d = (await vRes.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(d?.detail || "Could not send NIDA to Admin Verification Queue");
      }

      setNidaSubmittedAdmin(true);
      setToast(
        lang === "sw"
          ? "Hatua B (NIDA) imetumwa kwa Admin kwa ajili ya ukaguzi!"
          : "Step B (NIDA Verification) submitted to Admin Verification Queue for preview!"
      );
      setActiveStep("C");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit NIDA");
    } finally {
      setBusy(null);
    }
  };

  // STEP C SUBMIT: Save Driving Licence + Send Directly to Unified Admin Verification Queue (/api/verifications/submit)
  const handleSubmitStepC = async () => {
    if (!tokenRef.current) return;
    if (!licNumber.trim() || !licExpiry) {
      setError(
        lang === "sw"
          ? "Tafadhali jaza Namba ya Leseni ya Udereva na Tarehe ya Kuisha."
          : "Please enter your Driving Licence Number and Expiry Date."
      );
      return;
    }
    if (!licFrontFile && !hasLicPhoto) {
      setError(
        lang === "sw"
          ? "Tafadhali pakia picha au PDF ya mbele ya Leseni yako ya Udereva."
          : "Please upload a clear front photo or PDF of your Driving Licence."
      );
      return;
    }
    setBusy("step-c");
    setError(null);
    try {
      const updated = await apiFetch<DriverFullProfile>(
        "/api/drivers/me/profile",
        { method: "PUT", body: JSON.stringify(buildPayload()) },
        tokenRef.current
      );
      onUpdated(updated);

      // Push directly into the unified Admin Verification Queue (doc_type="driving_licence")
      const fd = new FormData();
      fd.append("doc_type", "driving_licence");
      fd.append("document_number", licNumber.trim());
      fd.append("expires_at", licExpiry);
      fd.append("licence_categories", licCats.join(","));
      fd.append("consent_accepted", "true");
      if (licFrontFile) fd.append("file", licFrontFile, licFrontFile.name);
      if (licBackFile) fd.append("back_file", licBackFile, licBackFile.name);

      const vRes = await fetch(`${getApiUrl()}/api/verifications/submit`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenRef.current}` },
        body: fd,
      });
      if (!vRes.ok) {
        const d = (await vRes.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(d?.detail || "Could not send Driving Licence to Admin Verification Queue");
      }

      setLicSubmittedAdmin(true);
      setToast(
        lang === "sw"
          ? "Hatua C (Leseni ya Udereva) imetumwa kwa Admin kwa ajili ya ukaguzi na uthibitisho!"
          : "Step C (Driving Licence) submitted directly to Admin Verification Queue for preview!"
      );
      setActiveStep("D");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit Driving Licence");
    } finally {
      setBusy(null);
    }
  };

  // STEP D SUBMIT: Save Background & Finalize Driver Application
  const handleSubmitStepD = async () => {
    if (!tokenRef.current) return;
    if (!locConsent || !dataConsent) {
      setError(
        lang === "sw"
          ? "Tafadhali kubali ruhusa ya GPS na PDPC 2022 kabla ya kuwasilisha."
          : "Please accept both Location and PDPC 2022 Data consents before submitting."
      );
      return;
    }
    setBusy("step-d");
    setError(null);
    try {
      await apiFetch<DriverFullProfile>(
        "/api/drivers/me/profile",
        { method: "PUT", body: JSON.stringify(buildPayload()) },
        tokenRef.current
      );
      const submitted = await apiFetch<DriverFullProfile>("/api/drivers/me/submit", { method: "POST" }, tokenRef.current);
      onUpdated(submitted);
      setToast(
        lang === "sw"
          ? "Maombi yote ya Dereva Mtaalamu yamewasilishwa kwa Admin!"
          : "Full Driver Application submitted! Administrators will review your NIDA, Driving Licence & profile."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit application");
    } finally {
      setBusy(null);
    }
  };

  const nidaVerifiedSynced =
    profile.identity_verified || (profile as DriverFullProfile & { nida_verification_status?: string }).nida_verification_status === "VERIFIED";
  const licenceVerifiedSynced =
    (profile as DriverFullProfile & { licence_verification_status?: string }).licence_verification_status === "VERIFIED";

  const STEPS: Array<{
    id: KycStep;
    title: string;
    icon: typeof UserRound;
    done: boolean;
  }> = [
    {
      id: "A",
      title: lang === "sw" ? "Taarifa Binafsi" : "Personal Info",
      icon: UserRound,
      done: Boolean(displayName.trim() && phone.trim()),
    },
    {
      id: "B",
      title: lang === "sw" ? "Uthibitisho wa NIDA" : "NIDA / ID",
      icon: IdCard,
      done: nidaVerifiedSynced || nidaSubmittedAdmin || Boolean(docNumber.trim() && hasFront),
    },
    {
      id: "C",
      title: lang === "sw" ? "Leseni ya Udereva" : "Driving Licence",
      icon: CreditCard,
      done: licenceVerifiedSynced || licSubmittedAdmin || Boolean(licNumber.trim() && hasLicPhoto && licExpiry),
    },
    {
      id: "D",
      title: lang === "sw" ? "Uzoefu & Malipo" : "Background & Finish",
      icon: Briefcase,
      done: profile.application_status === "SUBMITTED" || profile.application_status === "APPROVED",
    },
  ];

  const activeMeta = STEPS.find((s) => s.id === activeStep) || STEPS[0];

  return (
    <div className="space-y-4">
      {/* Compact Application Status Strip */}
      <div className="rv-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            {lang === "sw" ? "Hali ya Uthibitisho & KYC" : "Verification & Compliance Status"}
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

      {/* 4-Step Tabbed Navigation (No Endless Scrolling!) */}
      <div className="rv-surface rounded-2xl border p-3 shadow-xs">
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
          {STEPS.map((s) => {
            const active = activeStep === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setError(null);
                  setToast(null);
                  setActiveStep(s.id);
                }}
                className={`flex items-center justify-center gap-2 rounded-xl px-2 py-2.5 text-xs font-semibold transition-all cursor-pointer sm:justify-start sm:px-3 ${
                  active
                    ? "bg-[#0A0A0A] text-white shadow-sm dark:bg-white dark:text-[#0A0A0A]"
                    : s.done
                    ? "bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/15 dark:text-emerald-300"
                    : "text-neutral-500 hover:bg-neutral-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    s.done && !active
                      ? "bg-emerald-600 text-white"
                      : active
                      ? "bg-white/20 text-current"
                      : "border border-neutral-300 dark:border-zinc-700"
                  }`}
                >
                  {s.done && !active ? <Check className="h-3 w-3" /> : s.id}
                </span>
                <span className="hidden truncate sm:inline">{s.title}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-center text-[11px] font-semibold text-neutral-600 dark:text-zinc-300 sm:hidden">
          {activeMeta.id}. {activeMeta.title}
        </p>
      </div>

      {toast && <div className="rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-semibold text-white">{toast}</div>}
      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      {/* =================================================================
          STEP A: PERSONAL INFORMATION & PHONE OTP
         ================================================================= */}
      {activeStep === "A" && (
        <section className="rv-surface rounded-2xl border p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold">
                {lang === "sw" ? "A. Taarifa Binafsi na Picha" : "A. Personal Information & Photo"}
              </h3>
              <p className="text-[11px] text-neutral-500">
                {lang === "sw" ? "Jaza taarifa zako rasmi kisha bofya Hifadhi." : "Complete your legal profile details and save Step A."}
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-semibold dark:border-zinc-700 cursor-pointer">
              {uploadingField === "profile_photo" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
              {photoUrl ? (lang === "sw" ? "Badilisha Picha" : "Change Photo") : lang === "sw" ? "Pakia Picha" : "Upload Photo"}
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
              {lang === "sw" ? "Jina Kamili la Kisheria *" : "Full Legal Name *"}
              <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={fieldCls} />
            </label>
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Tarehe ya Kuzaliwa *" : "Date of Birth *"}
              <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={fieldCls} />
            </label>
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Namba ya Simu *" : "Phone Number *"}
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+255 7XX XXX XXX" className={fieldCls} />
            </label>
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Anwani ya Makazi (Siri) *" : "Residential Address (Private) *"}
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, Ward, City" className={fieldCls} />
            </label>
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Jina la Mtu wa Dharura *" : "Emergency Contact Name *"}
              <input value={emergName} onChange={(e) => setEmergName(e.target.value)} className={fieldCls} />
            </label>
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Simu ya Mtu wa Dharura *" : "Emergency Contact Phone *"}
              <input value={emergPhone} onChange={(e) => setEmergPhone(e.target.value)} placeholder="+255..." className={fieldCls} />
            </label>
          </div>

          {/* OTP Verification Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-emerald-600" />
              <span>
                {lang === "sw" ? "Uthibitisho wa Simu:" : "Contact Verification:"}{" "}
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

          {/* Dedicated Submit Button for Step A */}
          <div className="flex justify-end border-t border-neutral-100 pt-4 dark:border-zinc-800">
            <button
              type="button"
              disabled={busy === "step-a"}
              onClick={handleSubmitStepA}
              className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-bold text-white hover:opacity-85 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {busy === "step-a" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              {lang === "sw" ? "Hifadhi Taarifa Binafsi & Endelea" : "Submit Step A & Continue"}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* =================================================================
          STEP B: NIDA / IDENTITY VERIFICATION -> ADMIN QUEUE
         ================================================================= */}
      {activeStep === "B" && (
        <section className="rv-surface rounded-2xl border p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold">
              {lang === "sw" ? "B. Uthibitisho wa NIDA / Kitambulisho" : "B. NIDA / Identity Verification"}
            </h3>
            <p className="text-[11px] text-neutral-500">
              {lang === "sw"
                ? "Nyaraka husimbwa kwa siri (PDPC 2022) na kutumwa moja kwa moja kwa Admin kwa ukaguzi. Inapendekezwa ≤ 500 KB."
                : "Encrypted under PDPC 2022 and sent directly to Admin Verification Queue. Recommended ≤ 500 KB (photos auto-optimize)."}
            </p>
          </div>

          {nidaVerifiedSynced && (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>
                {lang === "sw"
                  ? "NIDA yako tayari imethibitishwa kwenye akaunti yako ya MyRydeLink na imesawazishwa hapa! Unaweza kuendelea moja kwa moja Hatua C."
                  : "Your NIDA is already verified on your MyRydeLink account and synced here automatically! You can continue directly to Step C."}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Aina ya Kitambulisho *" : "Identity Document Type *"}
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
              {docType === "NIDA" ? "NIDA Number (YYYYMMDD-XXXXX-XXXXX-XX) *" : "Identity / Passport Number *"}
              <input
                required
                value={docNumber}
                onChange={(e) => setDocNumber(docType === "NIDA" ? formatNidaInput(e.target.value) : e.target.value)}
                placeholder={docType === "NIDA" ? "20030228-15129-00001-10" : "Passport #"}
                maxLength={docType === "NIDA" ? 23 : 64}
                className={`${fieldCls} font-mono`}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                { key: "identity_front", label: "ID Front Photo / PDF *", done: hasFront },
                { key: "identity_back", label: "ID Back Photo / PDF", done: hasBack },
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
                <span className="text-[10px] opacity-75">
                  {item.done ? "Uploaded ✓ (Replace)" : "JPG, PNG, WEBP, PDF ≤ 500 KB"}
                </span>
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

          {/* Dedicated Submit Button for Step B */}
          <div className="flex items-center justify-between gap-2 border-t border-neutral-100 pt-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveStep("A")}
              className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
            >
              ← {lang === "sw" ? "Rudi" : "Back"}
            </button>
            <button
              type="button"
              disabled={busy === "step-b"}
              onClick={handleSubmitStepB}
              className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-bold text-white hover:opacity-85 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {busy === "step-b" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              {lang === "sw" ? "Tuma NIDA kwa Admin & Endelea" : "Submit NIDA to Admin & Continue"}
            </button>
          </div>
        </section>
      )}

      {/* =================================================================
          STEP C: DRIVING LICENCE -> ADMIN VERIFICATION QUEUE
         ================================================================= */}
      {activeStep === "C" && (
        <section className="rv-surface rounded-2xl border p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold">
              {lang === "sw" ? "C. Leseni ya Udereva na Uwezo wa Magari" : "C. Driving Licence & Vehicle Capabilities"}
            </h3>
            <p className="text-[11px] text-neutral-500">
              {lang === "sw"
                ? "Leseni yako itatumwa moja kwa moja kwenye foleni ya Admin ili iweze kukaguliwa na kuthibitishwa."
                : "Your Driving Licence details and card photos are sent directly to Admin's Verification Queue for preview & approval."}
            </p>
          </div>

          {licenceVerifiedSynced && (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>
                {lang === "sw"
                  ? "Leseni yako ya Udereva tayari imethibitishwa kwenye akaunti yako ya MyRydeLink na imesawazishwa hapa!"
                  : "Your Driving Licence is already verified on your MyRydeLink account and synced here automatically!"}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Namba ya Leseni *" : "Driving Licence Number *"}
              <input required value={licNumber} onChange={(e) => setLicNumber(e.target.value)} placeholder="TZ-DL-..." className={`${fieldCls} font-mono`} />
            </label>
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Tarehe ya Kuisha *" : "Licence Expiry Date *"}
              <input type="date" required value={licExpiry} onChange={(e) => setLicExpiry(e.target.value)} className={fieldCls} />
            </label>
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Miaka ya Uzoefu *" : "Years of Experience *"}
              <input type="number" min={0} max={50} value={yearsExp} onChange={(e) => setYearsExp(Number(e.target.value))} className={fieldCls} />
            </label>
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Aina ya Gia" : "Transmission"}
              <select value={transCap} onChange={(e) => setTransCap(e.target.value as "both" | "automatic" | "manual")} className={fieldCls}>
                <option value="both">Both Automatic &amp; Manual</option>
                <option value="automatic">Automatic Only</option>
                <option value="manual">Manual Only</option>
              </select>
            </label>
          </div>

          {/* Front & Back Driving Licence Uploads */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label
              className={`flex items-center justify-between gap-3 rounded-2xl border border-dashed p-3.5 text-xs cursor-pointer ${
                hasLicPhoto || licFrontFile
                  ? "border-emerald-500/50 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300"
                  : "border-neutral-300 bg-neutral-50 dark:border-zinc-700 dark:bg-zinc-900"
              }`}
            >
              <div>
                <span className="block font-semibold">
                  {hasLicPhoto || licFrontFile ? "Licence Front Uploaded ✓" : "Licence Front Photo / PDF *"}
                </span>
                <span className="text-[10px] opacity-75">Recommended ≤ 500 KB (auto-optimized)</span>
              </div>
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

            <label
              className={`flex items-center justify-between gap-3 rounded-2xl border border-dashed p-3.5 text-xs cursor-pointer ${
                licBackFile
                  ? "border-emerald-500/50 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300"
                  : "border-neutral-300 bg-neutral-50 dark:border-zinc-700 dark:bg-zinc-900"
              }`}
            >
              <div>
                <span className="block font-semibold">
                  {licBackFile ? "Licence Back Ready ✓" : "Licence Back Photo / PDF (Optional)"}
                </span>
                <span className="text-[10px] opacity-75">Sent directly to Admin for preview</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1 text-[11px] font-semibold text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white">
                <Upload className="h-3 w-3" /> Upload
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const opt = await optimizeDocImage(f);
                    setLicBackFile(opt);
                    setToast("Licence back photo ready. Click Submit Driving Licence below.");
                  }
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div className="space-y-2">
              <p className="font-semibold">{lang === "sw" ? "Madaraja ya Leseni" : "Licence Categories"}</p>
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

            <div className="space-y-2">
              <p className="font-semibold">{lang === "sw" ? "Magari Unayoweza Kuendesha" : "Vehicle Categories"}</p>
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
          </div>

          {/* Dedicated Submit Button for Step C */}
          <div className="flex items-center justify-between gap-2 border-t border-neutral-100 pt-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveStep("B")}
              className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
            >
              ← {lang === "sw" ? "Rudi" : "Back"}
            </button>
            <button
              type="button"
              disabled={busy === "step-c"}
              onClick={handleSubmitStepC}
              className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-bold text-white hover:opacity-85 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {busy === "step-c" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              {lang === "sw" ? "Tuma Leseni kwa Admin & Endelea" : "Submit Driving Licence to Admin & Continue"}
            </button>
          </div>
        </section>
      )}

      {/* =================================================================
          STEP D: BACKGROUND, SERVICE AREAS, PAYOUT & FINAL SUBMIT
         ================================================================= */}
      {activeStep === "D" && (
        <section className="rv-surface rounded-2xl border p-5 space-y-4">
          <h3 className="font-display text-base font-bold">
            {lang === "sw" ? "D. Uzoefu, Maeneo ya Kazi na Malipo" : "D. Professional Background, Service Areas & Payout"}
          </h3>

          <label className="block text-xs font-semibold">
            {lang === "sw" ? "Muhtasari wa Uzoefu wa Udereva" : "Professional Summary / Driving Experience"}
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Describe your driving background, executive chauffeur experience, highway familiarity..."
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Mji Mkuu wa Kazi" : "Primary Base City"}
              <select value={baseCity} onChange={(e) => setBaseCity(e.target.value)} className={fieldCls}>
                {["Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Waajiri wa Awali (hiari)" : "Previous Employers (optional)"}
              <input value={employersText} onChange={(e) => setEmployersText(e.target.value)} className={fieldCls} />
            </label>
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Cheti cha Mafunzo (hiari)" : "Training Certificate (optional)"}
              <input value={certTitle} onChange={(e) => setCertTitle(e.target.value)} placeholder="e.g. NIT Defensive Driving" className={fieldCls} />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Mtandao wa Malipo" : "Mobile Money Provider"}
              <select value={payoutProvider} onChange={(e) => setPayoutProvider(e.target.value)} className={fieldCls}>
                {["M-Pesa", "Airtel Money", "Mixx by Yas", "HaloPesa", "Bank Transfer"].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Namba ya Kupokea Malipo" : "Payout Number"}
              <input value={payoutNumber} onChange={(e) => setPayoutNumber(e.target.value)} placeholder="+255 7XX XXX XXX" className={fieldCls} />
            </label>
            <label className="text-xs font-semibold">
              {lang === "sw" ? "Jina la Akaunti ya Malipo" : "Payout Account Name"}
              <input value={payoutName} onChange={(e) => setPayoutName(e.target.value)} className={fieldCls} />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div>
              <p className="font-semibold mb-1.5">{lang === "sw" ? "Lugha Unazozungumza" : "Languages Spoken"}</p>
              <div className="flex flex-wrap gap-1.5">
                {LANG_OPTIONS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => toggleArr(languages, l, setLanguages)}
                    className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${
                      languages.includes(l)
                        ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                        : "border border-neutral-200 dark:border-zinc-800"
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="font-semibold mb-1.5">{lang === "sw" ? "Maeneo ya Huduma" : "Preferred Service Areas"}</p>
              <div className="flex flex-wrap gap-1.5">
                {AREA_OPTIONS.slice(0, 6).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggleArr(serviceAreas, a, setServiceAreas)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      serviceAreas.includes(a)
                        ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                        : "border border-neutral-200 dark:border-zinc-800"
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-[11px] dark:border-zinc-800 dark:bg-zinc-900">
            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={locConsent} onChange={(e) => setLocConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0A0A0A]" />
              <span>
                I consent to live GPS tracking strictly during active, authorized driver trips (never tracked off-duty).
              </span>
            </label>
            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={dataConsent} onChange={(e) => setDataConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0A0A0A]" />
              <span>
                I consent to encrypted processing of my identity &amp; driving licence documents by MyRydeLink Compliance under Tanzania PDPC 2022.
              </span>
            </label>
          </div>

          {/* Dedicated Submit Button for Step D */}
          <div className="flex items-center justify-between gap-2 border-t border-neutral-100 pt-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveStep("C")}
              className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
            >
              ← {lang === "sw" ? "Rudi" : "Back"}
            </button>
            <button
              type="button"
              disabled={busy === "step-d"}
              onClick={handleSubmitStepD}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
            >
              {busy === "step-d" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              {lang === "sw" ? "Wasilisha Maombi Kamili kwa Admin" : "Submit Background & Complete Application"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
