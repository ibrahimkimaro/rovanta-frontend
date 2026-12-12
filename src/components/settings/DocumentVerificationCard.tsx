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
  Image as ImageIcon,
  type LucideIcon,
} from "lucide-react";
import { apiFetch, getApiUrl, type Vehicle } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface UserVerificationDoc {
  id: string;
  doc_type: string;
  doc_label: string;
  document_number: string;
  has_image: boolean;
  image_filename?: string | null;
  image_mime?: string | null;
  image_endpoint?: string | null;
  expires_at?: string | null;
  vehicle_id?: string | null;
  vehicle_title?: string | null;
  vehicle_plate?: string | null;
  status: string;
  admin_note?: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
}

interface DocTypeDef {
  key: "nida" | "driving_licence" | "insurance" | "latra";
  label: string;
  shortLabel: string;
  numberLabel: string;
  placeholder: string;
  showExpiry: boolean;
  showVehicle: boolean;
  icon: LucideIcon;
  hint: string;
}

const ALL_DOC_TYPES: DocTypeDef[] = [
  {
    key: "nida",
    label: "NIDA / National ID",
    shortLabel: "NIDA",
    numberLabel: "NIDA / Passport Number",
    placeholder: "19920415-14102-00018-22",
    showExpiry: false,
    showVehicle: false,
    icon: IdCard,
    hint: "Provide your NIDA / National ID number and upload a clear photo of your ID card.",
  },
  {
    key: "driving_licence",
    label: "Driving Licence",
    shortLabel: "Driving Licence",
    numberLabel: "Driving Licence Number",
    placeholder: "TZ-DL-4001829301",
    showExpiry: true,
    showVehicle: false,
    icon: CreditCard,
    hint: "Provide your driving licence number, expiry date, and a clear photo of the licence.",
  },
  {
    key: "insurance",
    label: "Motor Insurance",
    shortLabel: "Insurance",
    numberLabel: "Insurance Policy / Sticker Number",
    placeholder: "TIRA-INS-2026-884210",
    showExpiry: true,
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
    showVehicle: true,
    icon: FileBadge2,
    hint: "Upload your LATRA commercial licence number, expiry date, and permit image.",
  },
];

function badgeStyle(status?: string): string {
  switch (status) {
    case "VERIFIED":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
    case "PENDING_REVIEW":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-400";
    case "REJECTED":
    case "EXPIRED":
      return "bg-rose-500/15 text-rose-700 dark:text-rose-400";
    default:
      return "bg-neutral-200/80 text-neutral-600 dark:bg-zinc-800 dark:text-zinc-400";
  }
}

export function DocumentVerificationCard({
  portalRole,
}: {
  portalRole: "owner" | "renter" | "driver";
}) {
  const { user, token } = useAuth();
  const [activeType, setActiveType] = useState<DocTypeDef["key"]>("nida");
  const [docs, setDocs] = useState<UserVerificationDoc[]>([]);
  const [myVehicles, setMyVehicles] = useState<Vehicle[]>([]);

  // Active form inputs
  const [docNumber, setDocNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [msgOk, setMsgOk] = useState<string | null>(null);
  const [msgErr, setMsgErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadDocs = useCallback(async () => {
    if (!token) return;
    try {
      const list = await apiFetch<UserVerificationDoc[]>("/api/verifications/me", {}, token);
      setDocs(list);
    } catch {
      // non-fatal
    }
  }, [token]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  // Listen for real-time Admin verification sync events dispatched by AuthProvider
  useEffect(() => {
    const onSync = () => {
      loadDocs();
    };
    window.addEventListener("rovanta:kyc-sync", onSync);
    return () => window.removeEventListener("rovanta:kyc-sync", onSync);
  }, [loadDocs]);

  // Load owner's vehicles for optional Insurance / LATRA linkage
  useEffect(() => {
    if (!token || portalRole !== "owner") return;
    apiFetch<Vehicle[]>("/api/vehicles?mine=true", {}, token)
      .then((list) => setMyVehicles(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [token, portalRole]);

  const activeDef = ALL_DOC_TYPES.find((t) => t.key === activeType) || ALL_DOC_TYPES[0];
  const existingForType = docs.find(
    (d) => d.doc_type === activeType && (!activeDef.showVehicle || !vehicleId || d.vehicle_id === vehicleId)
  );

  // Sync input defaults when switching document type
  useEffect(() => {
    setMsgOk(null);
    setMsgErr(null);
    setSelectedFile(null);
    setPreviewUrl(null);

    if (existingForType) {
      setDocNumber(existingForType.document_number || "");
      setExpiryDate(existingForType.expires_at || "");
    } else {
      if (activeType === "nida") setDocNumber(user?.nida_or_passport || "");
      else if (activeType === "driving_licence") setDocNumber(user?.driving_licence_no || "");
      else setDocNumber("");
      setExpiryDate("");
    }
  }, [activeType, existingForType?.id, user?.nida_or_passport, user?.driving_licence_no]);

  const handleFilePick = (file: File | null) => {
    setSelectedFile(file);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (file && file.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!docNumber.trim()) {
      setMsgErr(`Please enter your ${activeDef.numberLabel}.`);
      return;
    }
    if (!selectedFile && !existingForType?.has_image) {
      setMsgErr(`Please upload a clear photo or PDF of your ${activeDef.shortLabel}.`);
      return;
    }

    setSubmitting(true);
    setMsgErr(null);
    setMsgOk(null);
    try {
      const fd = new FormData();
      fd.append("doc_type", activeType);
      fd.append("document_number", docNumber.trim());
      if (activeDef.showExpiry && expiryDate) {
        fd.append("expires_at", expiryDate);
      }
      if (activeDef.showVehicle && vehicleId) {
        fd.append("vehicle_id", vehicleId);
      }
      if (selectedFile) {
        fd.append("file", selectedFile, selectedFile.name);
      }

      const res = await fetch(`${getApiUrl()}/api/verifications/submit`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(d?.detail || "Could not submit verification document");
      }

      handleFilePick(null);
      await loadDocs();
      setMsgOk(
        `${activeDef.label} number & image submitted! Synced live to ROVANTA Admin for verification.`
      );
    } catch (err) {
      setMsgErr(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  const existingImageUrl =
    existingForType?.has_image && existingForType.image_endpoint && token
      ? `${getApiUrl()}${existingForType.image_endpoint}?token=${encodeURIComponent(token)}`
      : null;

  return (
    <section className="rv-surface rounded-2xl border p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold tracking-tight">
            Document Verification Center (Number + Image)
          </h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
            Submit your NIDA, Driving Licence, Motor Insurance, and LATRA number with a clear photo.
            Status updates automatically in real time once Admin verifies each document.
          </p>
        </div>
      </div>

      {/* Category Selector Pills (NIDA, Driving Licence, Insurance, LATRA) */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ALL_DOC_TYPES.map((t) => {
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
              <div className="flex w-full items-center justify-between">
                <Icon className="h-4 w-4" />
                {rec ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                      active
                        ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#0A0A0A]"
                        : badgeStyle(rec.status)
                    }`}
                  >
                    {rec.status === "PENDING_REVIEW" ? "Pending" : rec.status}
                  </span>
                ) : (
                  <span className="text-[9px] opacity-60">Not sent</span>
                )}
              </div>
              <span className="text-xs font-semibold">{t.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Active Category Submission Form */}
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold">{activeDef.label}</p>
              <p className="mt-0.5 text-[11px] text-neutral-500">{activeDef.hint}</p>
            </div>
            {existingForType && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${badgeStyle(
                  existingForType.status
                )}`}
              >
                {existingForType.status === "VERIFIED" ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : existingForType.status === "PENDING_REVIEW" ? (
                  <Clock className="h-3 w-3" />
                ) : (
                  <XCircle className="h-3 w-3" />
                )}
                {existingForType.status.replace(/_/g, " ")}
              </span>
            )}
          </div>

          {existingForType?.admin_note && (
            <div className="mt-3 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[11px] dark:border-zinc-800 dark:bg-[#111113]">
              <span className="font-semibold">Admin Review Note:</span> {existingForType.admin_note}
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                {activeDef.numberLabel}
              </label>
              <input
                required
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder={activeDef.placeholder}
                className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 font-mono text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-white"
              />
            </div>

            {activeDef.showExpiry && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                  Expiry Date
                </label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-white"
                />
              </div>
            )}

            {activeDef.showVehicle && myVehicles.length > 0 && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                  Link to Vehicle (Optional)
                </label>
                <select
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-white"
                >
                  <option value="">General Fleet / Account Document</option>
                  {myVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title} ({v.plate_number})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Image / PDF Upload Box */}
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Upload {activeDef.shortLabel} Photo or PDF (JPG, PNG, WEBP, PDF · max 8MB)
              </label>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  handleFilePick(f);
                  e.target.value = "";
                }}
              />

              <div className="flex flex-col gap-3 rounded-xl border border-dashed border-neutral-300 bg-white p-3.5 sm:flex-row sm:items-center dark:border-zinc-700 dark:bg-zinc-950">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Selected document preview"
                    className="h-20 w-28 shrink-0 rounded-lg border border-neutral-200 object-cover dark:border-zinc-800"
                  />
                ) : existingImageUrl ? (
                  (existingForType?.image_mime || "").includes("pdf") ? (
                    <a
                      href={existingImageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex h-20 w-28 shrink-0 flex-col items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-[10px] font-semibold dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <FileText className="h-6 w-6 text-rose-500" />
                      <span className="mt-1 inline-flex items-center gap-0.5">
                        View PDF <ExternalLink className="h-2.5 w-2.5" />
                      </span>
                    </a>
                  ) : (
                    <img
                      src={existingImageUrl}
                      alt={activeDef.label}
                      className="h-20 w-28 shrink-0 rounded-lg border border-neutral-200 object-cover dark:border-zinc-800"
                    />
                  )
                ) : (
                  <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400 dark:bg-zinc-900">
                    <ImageIcon className="h-6 w-6" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">
                    {selectedFile
                      ? selectedFile.name
                      : existingForType?.image_filename || `No ${activeDef.shortLabel} image uploaded yet`}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    Ensure the number and photo are clearly readable so Admin can verify fast.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3 py-1 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                  >
                    <Upload className="h-3 w-3" />
                    {selectedFile || existingImageUrl ? "Change Image / PDF" : "Choose Image / PDF"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 text-xs">
              {msgErr && <p className="font-medium text-rose-600 dark:text-rose-400">{msgErr}</p>}
              {msgOk && (
                <p className="font-medium text-emerald-600 dark:text-emerald-400">{msgOk}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              Submit {activeDef.shortLabel} for Verification
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
