"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  IdCard,
  CreditCard,
  ShieldCheck,
  FileBadge2,
  Upload,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  FileText,
  ExternalLink,
  Trash2,
  Lock,
  AlertTriangle,
  Eye,
  X,
  type LucideIcon,
} from "lucide-react";
import { apiFetch, getApiUrl, type Vehicle } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface UserVerificationDoc {
  id: string;
  doc_type: string;
  doc_label: string;
  document_number: string;
  document_number_masked?: string;
  has_image: boolean;
  image_filename?: string | null;
  image_mime?: string | null;
  has_back_image?: boolean;
  back_image_filename?: string | null;
  back_image_mime?: string | null;
  licence_categories?: string[];
  expires_at?: string | null;
  vehicle_id?: string | null;
  vehicle_title?: string | null;
  vehicle_plate?: string | null;
  status: string;
  admin_note?: string | null;
  retention_expires_at?: string | null;
  deletion_requested_at?: string | null;
  files_purged_at?: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
}

interface RetentionPolicyInfo {
  retention_days: number;
  auto_purge_on_verify: boolean;
  policy_note: string;
  pdpc_guide_url: string;
}

interface DocTypeDef {
  key: "nida" | "driving_licence" | "insurance" | "latra";
  label: string;
  shortLabel: string;
  numberLabel: string;
  placeholder: string;
  showExpiry: boolean;
  showBackUpload: boolean;
  showCategories: boolean;
  showVehicle: boolean;
  icon: LucideIcon;
  hint: string;
}

const ALL_DOC_TYPES: DocTypeDef[] = [
  {
    key: "nida",
    label: "NIDA / National ID",
    shortLabel: "NIDA",
    numberLabel: "NIDA Number (YYYYMMDD-XXXXX-XXXXX-XX)",
    placeholder: "20030228-15129-00001-10",
    showExpiry: false,
    showBackUpload: true,
    showCategories: false,
    showVehicle: false,
    icon: IdCard,
    hint: "Enter your 20-digit Tanzania NIDA number (e.g. 20030228-15129-00001-10) and upload clear front & back photos of your NIDA card.",
  },
  {
    key: "driving_licence",
    label: "Driving Licence",
    shortLabel: "Driving Licence",
    numberLabel: "Driving Licence Number",
    placeholder: "TZ-DL-4001829301",
    showExpiry: true,
    showBackUpload: true,
    showCategories: true,
    showVehicle: false,
    icon: CreditCard,
    hint: "Required for Pro Drivers and self-drive rentals. Provide licence number, categories, expiry date, and front & back photos.",
  },
  {
    key: "insurance",
    label: "Motor Insurance",
    shortLabel: "Insurance",
    numberLabel: "Insurance Policy / Sticker Number",
    placeholder: "TIRA-INS-2026-884210",
    showExpiry: true,
    showBackUpload: false,
    showCategories: false,
    showVehicle: true,
    icon: ShieldCheck,
    hint: "Upload your commercial motor insurance certificate number, expiry date, and document photo.",
  },
  {
    key: "latra",
    label: "LATRA Licence",
    shortLabel: "LATRA",
    numberLabel: "LATRA Licence / Permit Number",
    placeholder: "LATRA-TZ-2026-004912",
    showExpiry: true,
    showBackUpload: false,
    showCategories: false,
    showVehicle: true,
    icon: FileBadge2,
    hint: "Upload your LATRA commercial licence number, expiry date, and permit image.",
  },
];

const LICENCE_CATEGORIES = ["A", "A1", "B", "C1", "C", "D", "E"];
const NIDA_REGEX = /^(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])-\d{5}-\d{5}-\d{2}$/;
const MAX_PDF_BYTES = 2 * 1024 * 1024; // 2 MB max for PDFs
const TARGET_IMAGE_KB = 500;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Automatically optimize verification card photos (NIDA, Driving Licence, Insurance)
 * into crisp, readable WebP (~180-400 KB) so small text stays razor-sharp for Admin review
 * without bloating private Cloudflare R2 storage.
 */
async function optimizeVerificationImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  if (file.size <= TARGET_IMAGE_KB * 1024 && file.type === "image/webp") return file;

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
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);

      const baseName = file.name.replace(/\.[^.]+$/, "");
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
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

/** Auto-format digits into official Tanzania NIDA format: YYYYMMDD-XXXXX-XXXXX-XX */
function formatNidaInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 20);
  const parts: string[] = [];
  if (digits.length > 0) parts.push(digits.slice(0, 8));
  if (digits.length > 8) parts.push(digits.slice(8, 13));
  if (digits.length > 13) parts.push(digits.slice(13, 18));
  if (digits.length > 18) parts.push(digits.slice(18, 20));
  return parts.join("-");
}

function badgeStyle(status?: string): string {
  switch (status) {
    case "VERIFIED":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
    case "PENDING_REVIEW":
    case "UNDER_REVIEW":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-400";
    case "ADDITIONAL_INFORMATION_REQUIRED":
      return "bg-sky-500/15 text-sky-700 dark:text-sky-400";
    case "REJECTED":
    case "EXPIRED":
    case "SUSPENDED":
      return "bg-rose-500/15 text-rose-700 dark:text-rose-400";
    default:
      return "bg-neutral-200/80 text-neutral-600 dark:bg-zinc-800 dark:text-zinc-400";
  }
}

function statusLabel(status?: string): string {
  switch (status) {
    case "PENDING_REVIEW":
      return "Pending Review";
    case "UNDER_REVIEW":
      return "Under Review";
    case "ADDITIONAL_INFORMATION_REQUIRED":
      return "More Info Needed";
    case "VERIFIED":
      return "Verified";
    case "REJECTED":
      return "Rejected";
    case "SUSPENDED":
      return "Suspended";
    case "EXPIRED":
      return "Expired";
    default:
      return "Not Submitted";
  }
}

export function DocumentVerificationCard({
  portalRole,
}: {
  portalRole: "owner" | "renter" | "driver";
}) {
  const { user, token } = useAuth();
  const visibleDocTypes =
    portalRole === "owner"
      ? ALL_DOC_TYPES
      : ALL_DOC_TYPES.filter((d) => d.key === "nida" || d.key === "driving_licence");

  const [activeType, setActiveType] = useState<DocTypeDef["key"]>("nida");
  const [docs, setDocs] = useState<UserVerificationDoc[]>([]);
  const [myVehicles, setMyVehicles] = useState<Vehicle[]>([]);
  const [policy, setPolicy] = useState<RetentionPolicyInfo>({
    retention_days: 30,
    auto_purge_on_verify: false,
    policy_note:
      "Uploaded identity documents are encrypted at rest in private storage solely for manual compliance verification and scheduled for secure deletion after the retention period under Tanzania's Personal Data Protection Act, 2022.",
    pdpc_guide_url: "https://pdpc.go.tz/data-subject-rights/",
  });

  // Active form inputs
  const [docNumber, setDocNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>(["B"]);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [frontPreview, setFrontPreview] = useState<string | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [backPreview, setBackPreview] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [msgOk, setMsgOk] = useState<string | null>(null);
  const [msgErr, setMsgErr] = useState<string | null>(null);
  const [securePreview, setSecurePreview] = useState<{ url: string; title: string; mime?: string | null } | null>(
    null
  );

  const frontRef = useRef<HTMLInputElement | null>(null);
  const backRef = useRef<HTMLInputElement | null>(null);

  const loadDocs = useCallback(async () => {
    if (!token) return;
    try {
      const [list, pol] = await Promise.all([
        apiFetch<UserVerificationDoc[]>("/api/verifications/me", {}, token),
        apiFetch<RetentionPolicyInfo>("/api/verifications/policy").catch(() => null),
      ]);
      setDocs(list);
      if (pol) setPolicy(pol);
    } catch {
      // non-fatal
    }
  }, [token]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  useEffect(() => {
    const onSync = () => {
      loadDocs();
    };
    window.addEventListener("rovanta:kyc-sync", onSync);
    return () => window.removeEventListener("rovanta:kyc-sync", onSync);
  }, [loadDocs]);

  useEffect(() => {
    if (!token || portalRole !== "owner") return;
    apiFetch<Vehicle[]>("/api/vehicles?mine=true", {}, token)
      .then((list) => setMyVehicles(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [token, portalRole]);

  const activeDef = visibleDocTypes.find((t) => t.key === activeType) || visibleDocTypes[0];
  const existingForType = docs.find(
    (d) => d.doc_type === activeType && (!activeDef.showVehicle || !vehicleId || d.vehicle_id === vehicleId)
  );

  useEffect(() => {
    setMsgOk(null);
    setMsgErr(null);
    setFrontFile(null);
    setFrontPreview(null);
    setBackFile(null);
    setBackPreview(null);

    if (existingForType) {
      const num = existingForType.document_number || "";
      setDocNumber(activeType === "nida" && !num.includes("*") ? formatNidaInput(num) : num);
      setExpiryDate(existingForType.expires_at || "");
      if (existingForType.licence_categories?.length) {
        setSelectedCategories(existingForType.licence_categories);
      }
    } else {
      if (activeType === "nida") {
        setDocNumber(user?.nida_or_passport ? formatNidaInput(user.nida_or_passport) : "");
      } else if (activeType === "driving_licence") {
        setDocNumber(user?.driving_licence_no || "");
      } else {
        setDocNumber("");
      }
      setExpiryDate("");
    }
  }, [activeType, existingForType?.id, user?.nida_or_passport, user?.driving_licence_no]);

  const handleFilePick = async (side: "front" | "back", rawFile: File | null) => {
    setMsgErr(null);
    let file = rawFile;
    if (file) {
      if (file.type === "application/pdf" && file.size > MAX_PDF_BYTES) {
        setMsgErr(
          `PDF is too large (${formatFileSize(file.size)}). Recommended under 500 KB (maximum 2 MB for PDFs).`
        );
        return;
      }
      if (file.type.startsWith("image/")) {
        file = await optimizeVerificationImage(file);
      }
    }
    if (side === "front") {
      if (frontPreview) URL.revokeObjectURL(frontPreview);
      setFrontFile(file);
      setFrontPreview(file && file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
    } else {
      if (backPreview) URL.revokeObjectURL(backPreview);
      setBackFile(file);
      setBackPreview(file && file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
    }
  };

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? (prev.length > 1 ? prev.filter((c) => c !== cat) : prev) : [...prev, cat]
    );
  };

  const closeSecurePreview = () => {
    setSecurePreview((prev) => {
      if (prev?.url?.startsWith("blob:")) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const openSecurePreview = async (doc: UserVerificationDoc, side: "front" | "back") => {
    if (!token) return;
    setMsgErr(null);
    try {
      const res = await apiFetch<{ url: string }>(
        `/api/verifications/${doc.id}/access-ticket?side=${side}`,
        { method: "POST" },
        token
      );
      const rawUrl = `${getApiUrl()}${res.url}`;
      const fileRes = await fetch(rawUrl, { credentials: "omit" });
      if (!fileRes.ok) {
        const errBody = (await fileRes.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(errBody?.detail || "Could not decrypt document from vault");
      }
      const expectedMime = (side === "front" ? doc.image_mime : doc.back_image_mime) || "";
      const headerMime = (fileRes.headers.get("content-type") || "").split(";")[0].trim();
      const resolvedMime =
        headerMime && headerMime !== "application/octet-stream"
          ? headerMime
          : expectedMime || "image/jpeg";
      const buf = await fileRes.arrayBuffer();
      if (!buf.byteLength) throw new Error("Document file is empty");
      const typedBlob = new Blob([buf], { type: resolvedMime });
      const blobUrl = URL.createObjectURL(typedBlob);
      setSecurePreview((prev) => {
        if (prev?.url?.startsWith("blob:")) URL.revokeObjectURL(prev.url);
        return {
          url: blobUrl,
          title: `${doc.doc_label} (${side === "front" ? "Front" : "Back"})`,
          mime: resolvedMime,
        };
      });
    } catch (e) {
      setMsgErr(e instanceof Error ? e.message : "Could not open secure preview");
    }
  };

  const handleRequestDeletion = async (doc: UserVerificationDoc) => {
    if (!token) return;
    setDeletingId(doc.id);
    setMsgErr(null);
    setMsgOk(null);
    try {
      const res = await apiFetch<{ message: string }>(
        `/api/verifications/${doc.id}/request-deletion`,
        {
          method: "POST",
          body: JSON.stringify({
            reason: "Data subject erasure request under Tanzania Personal Data Protection Act, 2022.",
          }),
        },
        token
      );
      setMsgOk(res.message);
      await loadDocs();
    } catch (e) {
      setMsgErr(e instanceof Error ? e.message : "Deletion request failed");
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setMsgErr(null);
    setMsgOk(null);

    const trimmed = docNumber.trim();
    if (!trimmed) {
      setMsgErr(`Please enter your ${activeDef.numberLabel}.`);
      return;
    }
    if (activeType === "nida" && !NIDA_REGEX.test(trimmed)) {
      setMsgErr("Invalid NIDA number format. Use YYYYMMDD-XXXXX-XXXXX-XX (e.g. 20030228-15129-00001-10).");
      return;
    }
    if (activeType === "driving_licence" && !expiryDate) {
      setMsgErr("Please enter your Driving Licence expiry date.");
      return;
    }
    if (!frontFile && !existingForType?.has_image) {
      setMsgErr(`Please upload a clear front photo or PDF of your ${activeDef.shortLabel}.`);
      return;
    }
    if (!consentAccepted) {
      setMsgErr("Please accept the Tanzania Personal Data Protection Act (2022) consent checkbox before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("doc_type", activeType);
      fd.append("document_number", trimmed);
      fd.append("consent_accepted", "true");
      if (activeDef.showExpiry && expiryDate) fd.append("expires_at", expiryDate);
      if (activeDef.showVehicle && vehicleId) fd.append("vehicle_id", vehicleId);
      if (activeDef.showCategories && selectedCategories.length > 0) {
        fd.append("licence_categories", selectedCategories.join(","));
      }
      if (frontFile) fd.append("file", frontFile, frontFile.name);
      if (backFile) fd.append("back_file", backFile, backFile.name);

      const res = await fetch(`${getApiUrl()}/api/verifications/submit`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(d?.detail || "Could not submit verification document");
      }

      handleFilePick("front", null);
      handleFilePick("back", null);
      await loadDocs();
      setMsgOk(
        `${activeDef.label} encrypted & submitted for manual Admin verification. Uploading does not auto-verify your account.`
      );
    } catch (err) {
      setMsgErr(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  const nidaValid = activeType === "nida" ? NIDA_REGEX.test(docNumber.trim()) : true;

  return (
    <section className="rv-surface rounded-2xl border p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-display text-base font-semibold tracking-tight">
              Secure Identity &amp; Licence Verification
            </h2>
          </div>
          <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
            Documents are encrypted at rest in private storage and manually reviewed by authorized MyRydeLink administrators.
            {portalRole === "renter" && " Driving Licence is optional unless booking a self-drive vehicle."}
          </p>
        </div>
      </div>

      {/* PDPC 2022 Privacy & Retention Disclosure */}
      <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50/90 p-3.5 text-[11px] leading-relaxed text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-[#0A0A0A] dark:text-white">
            Tanzania Personal Data Protection Act, 2022 (PDPC Compliance)
          </span>
          <a
            href={policy.pdpc_guide_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline underline-offset-2 hover:opacity-80 dark:text-emerald-400"
          >
            Official PDPC Data Subject Rights <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <p className="mt-1">
          {policy.policy_note} Temporary retention period: <strong>{policy.retention_days} days</strong> after review.
          Your raw NIDA number and ID images are never shown to other users or stored in browser storage.
        </p>
      </div>

      {/* Category Selector Pills */}
      <div
        className={`mt-4 grid gap-2 ${
          visibleDocTypes.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"
        }`}
      >
        {visibleDocTypes.map((t) => {
          const Icon = t.icon;
          const active = activeType === t.key;
          const rec = docs.find((d) => d.doc_type === t.key);
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveType(t.key)}
              className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                active
                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                  : "border-neutral-200 bg-neutral-50 hover:border-neutral-400 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-600"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <Icon className="h-4 w-4 shrink-0" />
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                    active
                      ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#0A0A0A]"
                      : badgeStyle(rec?.status)
                  }`}
                >
                  {statusLabel(rec?.status)}
                </span>
              </div>
              <span className="text-xs font-semibold">{t.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Current Status Banner for Selected Document */}
      {existingForType && (
        <div className="mt-4 rounded-xl border border-neutral-200 bg-white p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {existingForType.status === "VERIFIED" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : existingForType.status === "REJECTED" || existingForType.status === "EXPIRED" || existingForType.status === "SUSPENDED" ? (
                <XCircle className="h-4 w-4 text-rose-600" />
              ) : (
                <Clock className="h-4 w-4 text-amber-600" />
              )}
              <span className="font-semibold">
                {activeDef.label}: {statusLabel(existingForType.status)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {existingForType.has_image && (
                <button
                  type="button"
                  onClick={() => openSecurePreview(existingForType, "front")}
                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1 text-[11px] font-medium hover:bg-neutral-100 dark:border-zinc-700 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <Eye className="h-3 w-3" /> Front
                </button>
              )}
              {existingForType.has_back_image && (
                <button
                  type="button"
                  onClick={() => openSecurePreview(existingForType, "back")}
                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1 text-[11px] font-medium hover:bg-neutral-100 dark:border-zinc-700 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <Eye className="h-3 w-3" /> Back
                </button>
              )}
              {existingForType.has_image && !existingForType.files_purged_at && !existingForType.deletion_requested_at && (
                <button
                  type="button"
                  disabled={deletingId === existingForType.id}
                  onClick={() => handleRequestDeletion(existingForType)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  {deletingId === existingForType.id ? "Requesting..." : "Request Deletion"}
                </button>
              )}
            </div>
          </div>

          {existingForType.admin_note && (
            <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900 dark:bg-amber-950/35 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <strong>Reviewer Note:</strong> {existingForType.admin_note}
              </span>
            </p>
          )}
          {existingForType.deletion_requested_at && !existingForType.files_purged_at && (
            <p className="mt-2 text-[11px] text-neutral-500 dark:text-zinc-400">
              Erasure requested under PDPC 2022 — pending compliance purge.
            </p>
          )}
          {existingForType.files_purged_at && (
            <p className="mt-2 text-[11px] text-emerald-700 dark:text-emerald-400">
              Raw document images have been securely deleted; minimal verification record preserved.
            </p>
          )}
        </div>
      )}

      {/* Submission Form */}
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <p className="text-xs text-neutral-600 dark:text-zinc-400">{activeDef.hint}</p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-neutral-700 dark:text-zinc-300">
            {activeDef.numberLabel}
            <input
              required
              value={docNumber}
              onChange={(e) =>
                setDocNumber(activeType === "nida" ? formatNidaInput(e.target.value) : e.target.value)
              }
              placeholder={activeDef.placeholder}
              maxLength={activeType === "nida" ? 23 : 64}
              className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 font-mono text-sm text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
            />
            {activeType === "nida" && docNumber.length > 0 && (
              <span
                className={`mt-1 block text-[10px] font-medium ${
                  nidaValid ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                }`}
              >
                {nidaValid
                  ? "✓ Matches official Tanzania NIDA format (YYYYMMDD-XXXXX-XXXXX-XX)"
                  : "Format: YYYYMMDD-XXXXX-XXXXX-XX (e.g. 20030228-15129-00001-10)"}
              </span>
            )}
          </label>

          {activeDef.showExpiry && (
            <label className="block text-xs font-medium text-neutral-700 dark:text-zinc-300">
              Expiry Date {activeType === "driving_licence" ? "*" : ""}
              <input
                type="date"
                required={activeType === "driving_licence"}
                value={expiryDate}
                min={new Date().toISOString().split("T")[0]}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              />
            </label>
          )}

          {activeDef.showVehicle && myVehicles.length > 0 && (
            <label className="block text-xs font-medium text-neutral-700 dark:text-zinc-300">
              Link to Fleet Vehicle
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <option value="">General Fleet Document</option>
                {myVehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title} ({v.plate_number})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {/* Driving Licence Categories */}
        {activeDef.showCategories && (
          <div>
            <span className="block text-xs font-medium text-neutral-700 dark:text-zinc-300">
              Licence Categories
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {LICENCE_CATEGORIES.map((cat) => {
                const on = selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`rounded-lg border px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                      on
                        ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                        : "border-neutral-200 bg-neutral-50 text-neutral-600 hover:border-neutral-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    Class {cat}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Encrypted Front & Back Upload Pickers with Preview & Replace */}
        <div className={`grid grid-cols-1 gap-3 ${activeDef.showBackUpload ? "sm:grid-cols-2" : ""}`}>
          {/* Front Upload */}
          <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 p-3.5 dark:border-zinc-700 dark:bg-zinc-900/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">
                Front Side {existingForType?.has_image ? "(Replace optional)" : "*"}
              </span>
              <button
                type="button"
                onClick={() => frontRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                <Upload className="h-3 w-3" /> {frontFile ? "Replace" : "Choose File"}
              </button>
            </div>
            <input
              ref={frontRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => handleFilePick("front", e.target.files?.[0] || null)}
              className="hidden"
            />
            {frontPreview ? (
              <div className="mt-2.5 space-y-1">
                <div className="overflow-hidden rounded-lg border border-neutral-200 dark:border-zinc-700">
                  <img src={frontPreview} alt="Front preview" className="h-32 w-full object-cover" />
                </div>
                {frontFile && (
                  <p className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                    Ready: {formatFileSize(frontFile.size)} (HD readable for Admin review)
                  </p>
                )}
              </div>
            ) : frontFile ? (
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-neutral-600 dark:text-zinc-300">
                <FileText className="h-3.5 w-3.5" /> {frontFile.name} ({formatFileSize(frontFile.size)})
              </p>
            ) : (
              <p className="mt-2 text-[11px] text-neutral-500">
                JPG, PNG, WEBP or PDF · Recommended ≤ 500 KB (photos auto-optimize; PDFs up to 2 MB)
              </p>
            )}
          </div>

          {/* Back Upload */}
          {activeDef.showBackUpload && (
            <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 p-3.5 dark:border-zinc-700 dark:bg-zinc-900/50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Back Side (Recommended)</span>
                <button
                  type="button"
                  onClick={() => backRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-neutral-100 dark:border-zinc-700 dark:bg-zinc-800 cursor-pointer"
                >
                  <Upload className="h-3 w-3" /> {backFile ? "Replace" : "Choose File"}
                </button>
              </div>
              <input
                ref={backRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => handleFilePick("back", e.target.files?.[0] || null)}
                className="hidden"
              />
              {backPreview ? (
                <div className="mt-2.5 space-y-1">
                  <div className="overflow-hidden rounded-lg border border-neutral-200 dark:border-zinc-700">
                    <img src={backPreview} alt="Back preview" className="h-32 w-full object-cover" />
                  </div>
                  {backFile && (
                    <p className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                      Ready: {formatFileSize(backFile.size)} (HD readable for Admin review)
                    </p>
                  )}
                </div>
              ) : backFile ? (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-neutral-600 dark:text-zinc-300">
                  <FileText className="h-3.5 w-3.5" /> {backFile.name} ({formatFileSize(backFile.size)})
                </p>
              ) : (
                <p className="mt-2 text-[11px] text-neutral-500">
                  Recommended ≤ 500 KB · Photos auto-optimize for crisp review
                </p>
              )}
            </div>
          )}
        </div>

        {/* Mandatory PDPC Consent Checkbox */}
        <label className="flex items-start gap-2.5 rounded-xl border border-neutral-200 bg-white p-3 text-[11px] leading-relaxed text-neutral-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={consentAccepted}
            onChange={(e) => setConsentAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0A0A0A] dark:accent-white cursor-pointer"
          />
          <span>
            I consent to MyRydeLink encrypting and temporarily storing my identity document solely for manual
            verification for up to <strong>{policy.retention_days} days</strong> in accordance with Tanzania&apos;s{" "}
            <strong>Personal Data Protection Act, 2022</strong>. I understand I may request deletion after verification.
          </span>
        </label>

        {msgErr && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-400">
            {msgErr}
          </p>
        )}
        {msgOk && (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
            {msgOk}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A0A0A] py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-85 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] sm:w-auto sm:px-6 cursor-pointer"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          {submitting ? "Encrypting & Uploading..." : `Submit ${activeDef.shortLabel} for Manual Review`}
        </button>
      </form>

      {/* In-App Secure Document Preview Modal (Short-Lived Signed Ticket) */}
      {securePreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={closeSecurePreview}
        >
          <div
            className="relative max-h-[88vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#111113]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3 dark:border-zinc-800">
              <span className="truncate text-xs font-semibold">{securePreview.title} · Encrypted Vault</span>
              <div className="flex items-center gap-2">
                <a
                  href={securePreview.url}
                  download={securePreview.mime?.includes("pdf") ? "document.pdf" : "document-preview.webp"}
                  className="rounded-lg border border-neutral-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-neutral-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  Download
                </a>
                <button
                  type="button"
                  onClick={closeSecurePreview}
                  className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex min-h-[280px] max-h-[75vh] items-center justify-center overflow-auto bg-neutral-100 p-4 dark:bg-zinc-950">
              {securePreview.mime?.includes("pdf") ? (
                <div className="flex w-full flex-col items-center gap-3">
                  <object
                    data={securePreview.url}
                    type="application/pdf"
                    className="h-[64vh] w-full rounded-lg bg-white"
                  >
                    <iframe
                      src={securePreview.url}
                      title={securePreview.title}
                      className="h-[64vh] w-full rounded-lg bg-white"
                    />
                  </object>
                  <p className="text-[11px] text-neutral-500">
                    On mobile browsers, tap <strong>Download</strong> above if your browser does not render inline PDFs.
                  </p>
                </div>
              ) : (
                <img
                  src={securePreview.url}
                  alt={securePreview.title}
                  className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain shadow"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
