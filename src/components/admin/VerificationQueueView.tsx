"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  IdCard,
  CreditCard,
  ShieldCheck,
  FileBadge2,
  Search,
  Copy,
  Check,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  X,
  Car,
  AlertTriangle,
  Loader2,
  ImageOff,
  Lock,
  Trash2,
  RefreshCw,
  ShieldAlert,
  HelpCircle,
  type LucideIcon,
} from "lucide-react";
import { apiFetch, getApiUrl } from "@/lib/api";

export type VerificationDocTypeKey = "nida" | "driving_licence" | "insurance" | "latra" | string;
export type VerificationReviewStatus =
  | "PENDING_REVIEW"
  | "UNDER_REVIEW"
  | "ADDITIONAL_INFORMATION_REQUIRED"
  | "VERIFIED"
  | "REJECTED"
  | "SUSPENDED"
  | "EXPIRED";

export interface VerificationSubmenuConfig {
  key: VerificationDocTypeKey;
  label: string;
  shortLabel: string;
  description: string;
  numberLabel: string;
  icon: LucideIcon;
  accentClass: string;
}

export const VERIFICATION_SUBMENUS: VerificationSubmenuConfig[] = [
  {
    key: "nida",
    label: "NIDA / National ID",
    shortLabel: "NIDA",
    description: "Verify Tanzania NIDA numbers (YYYYMMDD-XXXXX-XXXXX-XX) alongside encrypted front & back ID photos.",
    numberLabel: "NIDA Number",
    icon: IdCard,
    accentClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25",
  },
  {
    key: "driving_licence",
    label: "Driving Licence",
    shortLabel: "Driving Licence",
    description: "Verify driver licence numbers, categories, expiry dates, and encrypted front & back photos.",
    numberLabel: "Driving Licence Number",
    icon: CreditCard,
    accentClass: "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/25",
  },
  {
    key: "insurance",
    label: "Motor Insurance",
    shortLabel: "Insurance",
    description: "Verify Commercial Hire & Reward insurance policy numbers, validity dates, and certificates.",
    numberLabel: "Policy / Sticker Number",
    icon: ShieldCheck,
    accentClass: "text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/25",
  },
  {
    key: "latra",
    label: "LATRA Licence",
    shortLabel: "LATRA",
    description: "Verify LATRA commercial rental permits, expiry dates, and uploaded permit images.",
    numberLabel: "LATRA Permit Number",
    icon: FileBadge2,
    accentClass: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25",
  },
];

export interface VerificationDocRecord {
  id: string;
  user_id: string;
  vehicle_id?: string | null;
  doc_type: string;
  doc_label: string;
  document_number: string;
  document_number_masked?: string;
  has_image: boolean;
  image_filename?: string | null;
  image_mime?: string | null;
  image_endpoint?: string | null;
  has_back_image?: boolean;
  back_image_filename?: string | null;
  back_image_mime?: string | null;
  licence_categories?: string[];
  verification_checklist?: Record<string, boolean>;
  duplicate_flag?: boolean;
  expires_at?: string | null;
  status: string;
  admin_note?: string | null;
  reviewed_by_name?: string | null;
  consent_accepted_at?: string | null;
  retention_expires_at?: string | null;
  deletion_requested_at?: string | null;
  deletion_request_reason?: string | null;
  files_purged_at?: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  updated_at?: string | null;
  user_name: string;
  user_business_name?: string | null;
  user_email: string;
  user_phone?: string | null;
  user_city?: string | null;
  user_account_type: string;
  user_verification_status: string;
  vehicle_title?: string | null;
  vehicle_plate?: string | null;
}

export interface VerificationCountsByType {
  [key: string]: {
    total: number;
    pending: number;
    verified: number;
    rejected: number;
  };
}

const CHECKLIST_ITEMS = [
  { key: "name_matches", label: "Name matches" },
  { key: "photo_matches", label: "Photo / face matches" },
  { key: "doc_authentic", label: "Authentic & legible" },
  { key: "expiry_valid", label: "Valid / not expired" },
] as const;

function daysUntilDate(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function docStatusBadge(status: string): string {
  switch (status) {
    case "VERIFIED":
      return "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
    case "PENDING_REVIEW":
    case "UNDER_REVIEW":
      return "border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-400";
    case "ADDITIONAL_INFORMATION_REQUIRED":
      return "border-sky-500/30 bg-sky-500/15 text-sky-700 dark:text-sky-400";
    case "REJECTED":
    case "SUSPENDED":
      return "border-rose-500/30 bg-rose-500/15 text-rose-700 dark:text-rose-400";
    case "EXPIRED":
      return "border-orange-500/30 bg-orange-500/15 text-orange-700 dark:text-orange-400";
    default:
      return "border-neutral-300 bg-neutral-100 text-neutral-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";
  }
}

export function VerificationQueueView({
  activeDocType,
  documents,
  counts,
  token,
  liveConnected,
  highlightedDocId,
  onReviewDocument,
  onReload,
}: {
  activeDocType: VerificationDocTypeKey;
  documents: VerificationDocRecord[];
  counts: VerificationCountsByType;
  token: string;
  liveConnected: boolean;
  highlightedDocId?: string | null;
  onReviewDocument: (
    doc: VerificationDocRecord,
    status: VerificationReviewStatus,
    adminNote: string,
    checklist?: Record<string, boolean>
  ) => Promise<void>;
  onReload?: () => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [checklistsById, setChecklistsById] = useState<Record<string, Record<string, boolean>>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Short-lived signed-ticket Secure Document Viewer state
  const [viewer, setViewer] = useState<{
    doc: VerificationDocRecord;
    side: "front" | "back";
    url: string;
    mime?: string | null;
  } | null>(null);
  const [viewerLoadingId, setViewerLoadingId] = useState<string | null>(null);

  // PDPC Retention Policy Controls
  const [retentionDays, setRetentionDays] = useState<number>(30);
  const [autoPurgeOnVerify, setAutoPurgeOnVerify] = useState<boolean>(false);
  const [policyBusy, setPolicyBusy] = useState(false);
  const [policyFeedback, setPolicyFeedback] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ retention_days: number; auto_purge_on_verify: boolean }>(
      "/api/verifications/admin/retention-policy",
      {},
      token
    )
      .then((res) => {
        setRetentionDays(res.retention_days);
        setAutoPurgeOnVerify(res.auto_purge_on_verify);
      })
      .catch(() => {});
  }, [token]);

  const meta =
    VERIFICATION_SUBMENUS.find((m) => m.key === activeDocType) || VERIFICATION_SUBMENUS[0];
  const HeaderIcon = meta.icon;
  const typeCounts = counts[activeDocType] || { total: 0, pending: 0, verified: 0, rejected: 0 };

  const filtered = useMemo(() => {
    return documents.filter((d) => {
      if (d.doc_type !== activeDocType) return false;
      if (statusFilter !== "ALL" && d.status !== statusFilter) return false;
      if (search.trim()) {
        const hay = `${d.user_name} ${d.user_business_name || ""} ${d.user_email} ${
          d.user_phone || ""
        } ${d.document_number} ${d.vehicle_title || ""} ${d.vehicle_plate || ""} ${
          d.user_city || ""
        }`.toLowerCase();
        if (!hay.includes(search.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [documents, activeDocType, statusFilter, search]);

  const closeViewer = () => {
    setViewer((prev) => {
      if (prev?.url?.startsWith("blob:")) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const openSecureDocument = async (doc: VerificationDocRecord, side: "front" | "back") => {
    setViewerLoadingId(`${doc.id}:${side}`);
    try {
      const res = await apiFetch<{ url: string }>(
        `/api/verifications/${doc.id}/access-ticket?side=${side}`,
        { method: "POST" },
        token
      );
      const rawUrl = `${getApiUrl()}${res.url}`;
      const expectedMime = (side === "front" ? doc.image_mime : doc.back_image_mime) || "";
      // Fetch through CORS into a same-origin blob URL so PDFs & images always render
      // inside the Admin modal without cross-origin X-Frame-Options issues.
      const fileRes = await fetch(rawUrl);
      if (!fileRes.ok) {
        throw new Error("Could not decrypt document from secure vault");
      }
      const blob = await fileRes.blob();
      const detectedMime = blob.type || fileRes.headers.get("content-type") || expectedMime;
      const blobUrl = URL.createObjectURL(blob);
      setViewer((prev) => {
        if (prev?.url?.startsWith("blob:")) URL.revokeObjectURL(prev.url);
        return {
          doc,
          side,
          url: blobUrl,
          mime: detectedMime,
        };
      });
    } catch (e) {
      setPolicyFeedback(e instanceof Error ? e.message : "Could not open secure document viewer");
    } finally {
      setViewerLoadingId(null);
    }
  };

  const toggleChecklist = (doc: VerificationDocRecord, key: string) => {
    setChecklistsById((prev) => {
      const cur = prev[doc.id] || doc.verification_checklist || {};
      return { ...prev, [doc.id]: { ...cur, [key]: !cur[key] } };
    });
  };

  const handleAction = async (doc: VerificationDocRecord, nextStatus: VerificationReviewStatus) => {
    setBusyId(doc.id);
    try {
      const checklist = checklistsById[doc.id] || doc.verification_checklist || {};
      const note =
        (notesById[doc.id] ?? "").trim() ||
        (nextStatus === "VERIFIED"
          ? `${meta.shortLabel} manually inspected and verified.`
          : nextStatus === "UNDER_REVIEW"
          ? `${meta.shortLabel} is currently under compliance inspection.`
          : nextStatus === "ADDITIONAL_INFORMATION_REQUIRED"
          ? `Please upload a clearer photo or provide additional ${meta.shortLabel} details.`
          : nextStatus === "REJECTED"
          ? `Uploaded ${meta.shortLabel} could not be verified. Please re-upload a clear, valid document.`
          : nextStatus === "SUSPENDED"
          ? `${meta.shortLabel} verification suspended pending compliance review.`
          : "");
      await onReviewDocument(doc, nextStatus, note, checklist);
    } finally {
      setBusyId(null);
    }
  };

  const handlePurgeFiles = async (doc: VerificationDocRecord) => {
    setBusyId(doc.id);
    setPolicyFeedback(null);
    try {
      await apiFetch(`/api/verifications/admin/${doc.id}/purge-files`, { method: "DELETE" }, token);
      setPolicyFeedback(`Securely purged encrypted files for ${doc.user_name}'s ${doc.doc_label}.`);
      if (onReload) await onReload();
    } catch (e) {
      setPolicyFeedback(e instanceof Error ? e.message : "Failed to purge files");
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveRetention = async () => {
    setPolicyBusy(true);
    setPolicyFeedback(null);
    try {
      await apiFetch(
        "/api/verifications/admin/retention-policy",
        {
          method: "PUT",
          body: JSON.stringify({
            retention_days: retentionDays,
            auto_purge_on_verify: autoPurgeOnVerify,
          }),
        },
        token
      );
      setPolicyFeedback(`PDPC retention policy saved (${retentionDays} days).`);
    } catch (e) {
      setPolicyFeedback(e instanceof Error ? e.message : "Failed to save policy");
    } finally {
      setPolicyBusy(false);
    }
  };

  const handleRunSweep = async () => {
    setPolicyBusy(true);
    setPolicyFeedback(null);
    try {
      const res = await apiFetch<{ purged_count: number; expired_count: number }>(
        "/api/verifications/admin/retention-sweep",
        { method: "POST" },
        token
      );
      setPolicyFeedback(
        `Sweep complete: ${res.purged_count} expired file sets purged, ${res.expired_count} expired licences flagged.`
      );
      if (onReload) await onReload();
    } catch (e) {
      setPolicyFeedback(e instanceof Error ? e.message : "Retention sweep failed");
    } finally {
      setPolicyBusy(false);
    }
  };

  const copyNum = (id: string, num: string) => {
    navigator.clipboard?.writeText(num).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="space-y-5">
      {/* Category Header Card */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${meta.accentClass}`}
            >
              <HeaderIcon className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold tracking-tight">
                  {meta.label} Verification Vault
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    liveConnected
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-neutral-100 text-neutral-500 dark:bg-zinc-800"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      liveConnected ? "bg-emerald-500 animate-pulse" : "bg-neutral-400"
                    }`}
                  />
                  Encrypted Vault · Audited Access
                </span>
              </div>
              <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">{meta.description}</p>
            </div>
          </div>

          {/* PDPC Retention & Sweep Toolbar */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-900">
            <Lock className="h-3.5 w-3.5 text-emerald-600" />
            <span className="font-semibold">PDPC Retention:</span>
            <input
              type="number"
              min={7}
              max={365}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Math.max(7, Math.min(365, Number(e.target.value) || 30)))}
              className="w-14 rounded-lg border border-neutral-300 bg-white px-2 py-1 text-center font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
            />
            <span className="text-neutral-500">days</span>
            <button
              type="button"
              disabled={policyBusy}
              onClick={handleSaveRetention}
              className="rounded-lg bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-85 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              Save
            </button>
            <button
              type="button"
              disabled={policyBusy}
              onClick={handleRunSweep}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-neutral-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${policyBusy ? "animate-spin" : ""}`} />
              Run Retention &amp; Expiry Sweep
            </button>
          </div>
        </div>

        {policyFeedback && (
          <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
            {policyFeedback}
          </p>
        )}

        {/* Category KPI Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Total Records", val: typeCounts.total, tone: "" },
            {
              label: "Awaiting Review",
              val: typeCounts.pending,
              tone: typeCounts.pending > 0 ? "text-amber-600 dark:text-amber-400" : "",
            },
            {
              label: "Verified",
              val: typeCounts.verified,
              tone: "text-emerald-600 dark:text-emerald-400",
            },
            {
              label: "Rejected / Expired / Suspended",
              val: typeCounts.rejected,
              tone: typeCounts.rejected > 0 ? "text-rose-600 dark:text-rose-400" : "",
            },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60"
            >
              <p className="text-[11px] text-neutral-500">{k.label}</p>
              <p className={`mt-0.5 font-display text-xl font-bold tabular-nums ${k.tone}`}>
                {k.val}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Search & Full Lifecycle Status Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${meta.shortLabel} number, user name, email, phone, or plate...`}
            className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              "ALL",
              "PENDING_REVIEW",
              "UNDER_REVIEW",
              "ADDITIONAL_INFORMATION_REQUIRED",
              "VERIFIED",
              "REJECTED",
              "SUSPENDED",
              "EXPIRED",
            ] as const
          ).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                statusFilter === st
                  ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                  : "border border-neutral-200 text-neutral-600 hover:border-[#0A0A0A] dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-white"
              }`}
            >
              {st === "ADDITIONAL_INFORMATION_REQUIRED" ? "MORE INFO" : st.replace(/_/g, " ")}
            </button>
          ))}
        </div>
      </div>

      {/* Document Verification Cards List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center dark:border-zinc-800 dark:bg-[#111113]">
          <HeaderIcon className="mx-auto h-8 w-8 text-neutral-300 dark:text-zinc-700" />
          <p className="mt-3 font-display text-sm font-semibold">
            No {meta.label} submissions match this filter
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            Submitted documents appear here encrypted in real time for manual review.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((doc) => {
            const expDays = daysUntilDate(doc.expires_at);
            const isBusy = busyId === doc.id;
            const noteVal = notesById[doc.id] ?? doc.admin_note ?? "";
            const checklist = checklistsById[doc.id] || doc.verification_checklist || {};

            return (
              <motion.div
                key={doc.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-2xl border bg-white p-5 transition-all dark:bg-[#111113] ${
                  highlightedDocId === doc.id
                    ? "border-amber-500 ring-2 ring-amber-400/40"
                    : doc.duplicate_flag
                    ? "border-rose-400 ring-1 ring-rose-400/40"
                    : doc.status === "PENDING_REVIEW"
                    ? "border-amber-300/80 dark:border-amber-500/40"
                    : "border-neutral-200 dark:border-zinc-800"
                }`}
              >
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Column 1: Encrypted Vault Document Access (Signed Tickets) */}
                  <div className="flex flex-col justify-between gap-2.5 lg:col-span-3">
                    <div className="flex h-full flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/80 p-4 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
                      {doc.files_purged_at ? (
                        <>
                          <Lock className="h-6 w-6 text-emerald-600" />
                          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            Raw Files Securely Purged
                          </p>
                          <p className="text-[10px] text-neutral-500">
                            Purged {new Date(doc.files_purged_at).toLocaleDateString()} · Minimal verification
                            evidence retained.
                          </p>
                        </>
                      ) : doc.has_image ? (
                        <>
                          <Lock className="h-6 w-6 text-neutral-500" />
                          <p className="text-xs font-semibold">Encrypted Private Vault</p>
                          <p className="text-[10px] text-neutral-500">
                            60s signed ticket · Every view is audit-logged
                          </p>
                          <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
                            <button
                              type="button"
                              disabled={viewerLoadingId === `${doc.id}:front`}
                              onClick={() => openSecureDocument(doc, "front")}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                            >
                              {viewerLoadingId === `${doc.id}:front` ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Eye className="h-3 w-3" />
                              )}
                              Inspect Front
                            </button>
                            {doc.has_back_image && (
                              <button
                                type="button"
                                disabled={viewerLoadingId === `${doc.id}:back`}
                                onClick={() => openSecureDocument(doc, "back")}
                                className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-[11px] font-semibold hover:bg-neutral-100 dark:border-zinc-700 dark:bg-zinc-950 cursor-pointer"
                              >
                                {viewerLoadingId === `${doc.id}:back` ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Eye className="h-3 w-3" />
                                )}
                                Inspect Back
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <ImageOff className="h-6 w-6 text-neutral-400" />
                          <p className="text-[11px] font-semibold text-neutral-500">
                            No document image stored
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Column 2: Applicant Details + Document Number + Flags */}
                  <div className="flex flex-col justify-between space-y-3 lg:col-span-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${docStatusBadge(
                            doc.status
                          )}`}
                        >
                          {doc.status.replace(/_/g, " ")}
                        </span>
                        <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold capitalize dark:bg-zinc-900">
                          {doc.user_account_type}
                        </span>
                        {doc.duplicate_flag && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            <ShieldAlert className="h-3 w-3" /> Duplicate Document Alert
                          </span>
                        )}
                        {doc.deletion_requested_at && !doc.files_purged_at && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                            <Trash2 className="h-3 w-3" /> PDPC Erasure Requested
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 font-display text-base font-bold">
                        {doc.user_business_name || doc.user_name}
                      </h3>
                      <p className="text-xs text-neutral-500">
                        {doc.user_business_name ? `${doc.user_name} · ` : ""}
                        {doc.user_email} · {doc.user_phone || "No phone"} · {doc.user_city || "Tanzania"}
                      </p>

                      {doc.vehicle_title && (
                        <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-neutral-100 px-2.5 py-1 text-[11px] font-semibold dark:bg-zinc-900">
                          <Car className="h-3.5 w-3.5 text-neutral-500" />
                          {doc.vehicle_title} ({doc.vehicle_plate})
                        </p>
                      )}
                    </div>

                    {/* Prominent Document Number & Categories Box */}
                    <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                            {meta.numberLabel}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-sm font-bold tracking-wide text-[#0A0A0A] dark:text-white">
                            {doc.document_number}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyNum(doc.id, doc.document_number)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 cursor-pointer"
                        >
                          {copiedId === doc.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-500" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Copy
                            </>
                          )}
                        </button>
                      </div>

                      {doc.licence_categories && doc.licence_categories.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-neutral-200/70 pt-2 dark:border-zinc-800">
                          <span className="text-[10px] text-neutral-500">Classes:</span>
                          {doc.licence_categories.map((cat) => (
                            <span
                              key={cat}
                              className="rounded bg-[#0A0A0A] px-1.5 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      )}

                      {doc.expires_at && (
                        <div className="mt-2 flex items-center gap-2 border-t border-neutral-200/70 pt-2 text-[11px] dark:border-zinc-800">
                          <span className="text-neutral-500">Expiry:</span>
                          <span className="font-mono font-semibold">{doc.expires_at}</span>
                          {expDays !== null && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                expDays < 0
                                  ? "bg-red-500/15 text-red-700 dark:text-red-400"
                                  : expDays <= 30
                                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                                  : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                              }`}
                            >
                              {expDays < 0 ? `Expired ${Math.abs(expDays)}d ago` : `${expDays}d left`}
                            </span>
                          )}
                        </div>
                      )}

                      {doc.retention_expires_at && !doc.files_purged_at && (
                        <p className="mt-1.5 text-[10px] text-neutral-500">
                          <Clock className="mr-1 inline h-3 w-3" />
                          Retention until {new Date(doc.retention_expires_at).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Column 3: Manual Verification Checklist & Decision Controls */}
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-neutral-100 bg-neutral-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50 lg:col-span-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                        Manual Verification Checklist
                      </p>
                      <div className="mt-2 grid grid-cols-2 gap-1.5">
                        {CHECKLIST_ITEMS.map((item) => (
                          <label
                            key={item.key}
                            className="inline-flex items-center gap-1.5 text-[11px] text-neutral-700 dark:text-zinc-300 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(checklist[item.key])}
                              onChange={() => toggleChecklist(doc, item.key)}
                              className="h-3.5 w-3.5 rounded accent-[#0A0A0A] dark:accent-white cursor-pointer"
                            />
                            <span>{item.label}</span>
                          </label>
                        ))}
                      </div>

                      <textarea
                        rows={2}
                        value={noteVal}
                        onChange={(e) =>
                          setNotesById((prev) => ({ ...prev, [doc.id]: e.target.value }))
                        }
                        placeholder="Reviewer note or reason (required for Reject / More Info / Suspend)..."
                        className="mt-2.5 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-[#111113] dark:focus:border-white"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(doc, "VERIFIED")}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          Verify
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(doc, "REJECTED")}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-neutral-500">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAction(doc, "UNDER_REVIEW")}
                            className="font-semibold hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
                          >
                            Under Review
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAction(doc, "ADDITIONAL_INFORMATION_REQUIRED")}
                            className="inline-flex items-center gap-0.5 font-semibold text-sky-700 hover:underline dark:text-sky-400 cursor-pointer"
                          >
                            <HelpCircle className="h-3 w-3" /> More Info
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAction(doc, "EXPIRED")}
                            className="inline-flex items-center gap-0.5 font-semibold hover:text-orange-600 dark:hover:text-orange-400 cursor-pointer"
                          >
                            <AlertTriangle className="h-3 w-3" /> Expired
                          </button>
                          {doc.has_image && !doc.files_purged_at && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handlePurgeFiles(doc)}
                              className="inline-flex items-center gap-0.5 font-semibold text-rose-600 hover:underline dark:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" /> Purge Files
                            </button>
                          )}
                        </div>
                        {doc.reviewed_by_name && (
                          <span className="truncate">By {doc.reviewed_by_name}</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Secure Audited Document Viewer Lightbox (60s Signed Ticket) */}
      <AnimatePresence>
        {viewer && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeViewer}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-700 bg-[#111113] text-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold">
                    {viewer.doc.doc_label} ({viewer.side.toUpperCase()}) · {viewer.doc.user_name}
                  </p>
                  <p className="font-mono text-xs text-emerald-400">
                    Number: {viewer.doc.document_number}
                    {viewer.doc.expires_at ? ` · Expires ${viewer.doc.expires_at}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeViewer}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-700 hover:border-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-1 items-center justify-center overflow-auto bg-black p-4">
                {viewer.mime?.includes("pdf") ? (
                  <iframe
                    src={viewer.url}
                    title={viewer.doc.doc_label}
                    className="h-[72vh] w-full rounded-lg bg-white"
                  />
                ) : (
                  <img
                    src={viewer.url}
                    alt={viewer.doc.doc_label}
                    className="max-h-[72vh] w-auto rounded-lg object-contain"
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 px-5 py-3 text-xs">
                <span className="text-zinc-400">
                  Encrypted Vault Access Logged · Short-lived 60s signed ticket
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleAction(viewer.doc, "VERIFIED");
                      closeViewer();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 font-bold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Verify
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleAction(viewer.doc, "REJECTED");
                      closeViewer();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/60 bg-rose-950/60 px-4 py-1.5 font-bold text-rose-300 hover:bg-rose-900/60 cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
