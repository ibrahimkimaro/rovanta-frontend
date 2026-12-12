"use client";

import React, { useMemo, useState } from "react";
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
  ZoomIn,
  X,
  FileText,
  ExternalLink,
  Car,
  AlertTriangle,
  Loader2,
  ImageOff,
  type LucideIcon,
} from "lucide-react";
import { getApiUrl } from "@/lib/api";

export type VerificationDocTypeKey = "nida" | "driving_licence" | "insurance" | "latra" | string;

export interface VerificationSubmenuConfig {
  key: VerificationDocTypeKey;
  label: string;
  shortLabel: string;
  description: string;
  numberLabel: string;
  icon: LucideIcon;
  accentClass: string;
}

/**
 * Extensible Verification Submenu Registry.
 * Add new verification document categories here (e.g. BRELA, TIN, Roadworthiness)
 * and they automatically appear in the sidebar submenu and management workspace.
 */
export const VERIFICATION_SUBMENUS: VerificationSubmenuConfig[] = [
  {
    key: "nida",
    label: "NIDA / National ID",
    shortLabel: "NIDA",
    description: "Verify user NIDA / National ID numbers alongside their uploaded identity card photos.",
    numberLabel: "NIDA / Passport Number",
    icon: IdCard,
    accentClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25",
  },
  {
    key: "driving_licence",
    label: "Driving Licence",
    shortLabel: "Driving Licence",
    description: "Verify renter and driver licence numbers, expiry dates, and uploaded licence images.",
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
  has_image: boolean;
  image_filename?: string | null;
  image_mime?: string | null;
  image_endpoint?: string | null;
  expires_at?: string | null;
  status: string;
  admin_note?: string | null;
  reviewed_by_name?: string | null;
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

function daysUntilDate(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function docStatusBadge(status: string): string {
  switch (status) {
    case "VERIFIED":
      return "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
    case "PENDING_REVIEW":
      return "border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-400";
    case "REJECTED":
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
}: {
  activeDocType: VerificationDocTypeKey;
  documents: VerificationDocRecord[];
  counts: VerificationCountsByType;
  token: string;
  liveConnected: boolean;
  highlightedDocId?: string | null;
  onReviewDocument: (
    doc: VerificationDocRecord,
    status: "VERIFIED" | "REJECTED" | "PENDING_REVIEW" | "EXPIRED",
    adminNote: string
  ) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lightboxDoc, setLightboxDoc] = useState<VerificationDocRecord | null>(null);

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

  const resolveImageUrl = (doc: VerificationDocRecord): string | null => {
    if (!doc.has_image || !doc.image_endpoint) return null;
    return `${getApiUrl()}${doc.image_endpoint}?token=${encodeURIComponent(token)}`;
  };

  const handleAction = async (
    doc: VerificationDocRecord,
    nextStatus: "VERIFIED" | "REJECTED" | "PENDING_REVIEW" | "EXPIRED"
  ) => {
    setBusyId(doc.id);
    try {
      const note =
        (notesById[doc.id] ?? "").trim() ||
        (nextStatus === "VERIFIED"
          ? `${meta.shortLabel} number and uploaded image verified.`
          : nextStatus === "REJECTED"
          ? `Uploaded ${meta.shortLabel} number or image could not be verified. Please upload a clearer photo.`
          : "");
      await onReviewDocument(doc, nextStatus, note);
    } finally {
      setBusyId(null);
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
                  {meta.label} Verification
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
                  Real-Time Sync
                </span>
              </div>
              <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">{meta.description}</p>
            </div>
          </div>
        </div>

        {/* Category KPI Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Total Records", val: typeCounts.total, tone: "" },
            {
              label: "Pending Review",
              val: typeCounts.pending,
              tone:
                typeCounts.pending > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "",
            },
            {
              label: "Verified",
              val: typeCounts.verified,
              tone: "text-emerald-600 dark:text-emerald-400",
            },
            {
              label: "Rejected / Expired",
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

      {/* Search & Status Filter Controls */}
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
          {(["ALL", "PENDING_REVIEW", "VERIFIED", "REJECTED", "EXPIRED"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                statusFilter === st
                  ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                  : "border border-neutral-200 text-neutral-600 hover:border-[#0A0A0A] dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-white"
              }`}
            >
              {st.replace(/_/g, " ")}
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
            When users submit their {meta.shortLabel} number and image from Settings, it will appear
            here instantly in real time.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((doc) => {
            const imgUrl = resolveImageUrl(doc);
            const isPdf = (doc.image_mime || "").toLowerCase().includes("pdf");
            const expDays = daysUntilDate(doc.expires_at);
            const isBusy = busyId === doc.id;
            const noteVal = notesById[doc.id] ?? doc.admin_note ?? "";

            return (
              <motion.div
                key={doc.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-2xl border bg-white p-5 transition-all dark:bg-[#111113] ${
                  highlightedDocId === doc.id
                    ? "border-amber-500 ring-2 ring-amber-400/40"
                    : doc.status === "PENDING_REVIEW"
                    ? "border-amber-300/80 dark:border-amber-500/40"
                    : "border-neutral-200 dark:border-zinc-800"
                }`}
              >
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Column 1: Document Photo / PDF Preview */}
                  <div className="lg:col-span-3">
                    {imgUrl ? (
                      isPdf ? (
                        <a
                          href={imgUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-center transition-colors hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-white"
                        >
                          <FileText className="h-9 w-9 text-rose-500" />
                          <p className="max-w-full truncate text-xs font-semibold">
                            {doc.image_filename || "Document.pdf"}
                          </p>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#0A0A0A] px-2.5 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                            Open PDF <ExternalLink className="h-2.5 w-2.5" />
                          </span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setLightboxDoc(doc)}
                          className="group relative block h-40 w-full overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 dark:border-zinc-800 dark:bg-zinc-900 cursor-zoom-in"
                        >
                          <img
                            src={imgUrl}
                            alt={`${doc.doc_label} for ${doc.user_name}`}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 flex items-end justify-between bg-gradient-to-t from-black/70 via-transparent to-transparent p-2.5 opacity-90 transition-opacity group-hover:opacity-100">
                            <span className="truncate text-[10px] font-medium text-white/90">
                              {doc.image_filename || "Uploaded Photo"}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-[#0A0A0A]">
                              <ZoomIn className="h-3 w-3" /> Zoom
                            </span>
                          </div>
                        </button>
                      )
                    ) : (
                      <div className="flex h-40 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 p-4 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
                        <ImageOff className="h-6 w-6 text-neutral-400" />
                        <p className="text-[11px] font-semibold text-neutral-500">
                          No image uploaded yet
                        </p>
                        <p className="text-[10px] text-neutral-400">
                          Number recorded; image pending from user
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Column 2: User Details + Document Number + Expiry */}
                  <div className="flex flex-col justify-between space-y-3 lg:col-span-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${docStatusBadge(
                            doc.status
                          )}`}
                        >
                          {doc.status === "PENDING_REVIEW" && (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                          )}
                          {doc.status.replace(/_/g, " ")}
                        </span>
                        <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold capitalize dark:bg-zinc-900">
                          {doc.user_account_type}
                        </span>
                        {doc.submitted_at && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-neutral-400">
                            <Clock className="h-3 w-3" />
                            Submitted {new Date(doc.submitted_at).toLocaleString()}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 font-display text-base font-bold">
                        {doc.user_business_name || doc.user_name}
                      </h3>
                      <p className="text-xs text-neutral-500">
                        {doc.user_business_name ? `${doc.user_name} · ` : ""}
                        {doc.user_email} · {doc.user_phone || "No phone"} ·{" "}
                        {doc.user_city || "Tanzania"}
                      </p>

                      {doc.vehicle_title && (
                        <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-neutral-100 px-2.5 py-1 text-[11px] font-semibold dark:bg-zinc-900">
                          <Car className="h-3.5 w-3.5 text-neutral-500" />
                          {doc.vehicle_title} ({doc.vehicle_plate})
                        </p>
                      )}
                    </div>

                    {/* Prominent Document Number Box */}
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

                      {doc.expires_at && (
                        <div className="mt-2 flex items-center gap-2 border-t border-neutral-200/70 pt-2 text-[11px] dark:border-zinc-800">
                          <span className="text-neutral-500">Expiry Date:</span>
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
                    </div>
                  </div>

                  {/* Column 3: Verification Action Controls */}
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-neutral-100 bg-neutral-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50 lg:col-span-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                        Admin Verification Decision
                      </p>
                      <textarea
                        rows={2}
                        value={noteVal}
                        onChange={(e) =>
                          setNotesById((prev) => ({ ...prev, [doc.id]: e.target.value }))
                        }
                        placeholder="Add verification note or rejection reason (sent live to user)..."
                        className="mt-2 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-[#111113] dark:focus:border-white"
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

                      <div className="flex items-center justify-between text-[10px] text-neutral-500">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(doc, "EXPIRED")}
                          className="inline-flex items-center gap-1 font-semibold hover:text-orange-600 dark:hover:text-orange-400 cursor-pointer"
                        >
                          <AlertTriangle className="h-3 w-3" /> Mark Expired
                        </button>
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

      {/* Full-Screen Zoomable Document Image Lightbox */}
      <AnimatePresence>
        {lightboxDoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLightboxDoc(null)}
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
                  <p className="font-display text-sm font-bold truncate">
                    {lightboxDoc.doc_label} · {lightboxDoc.user_name}
                  </p>
                  <p className="font-mono text-xs text-emerald-400">
                    Number: {lightboxDoc.document_number}
                    {lightboxDoc.expires_at ? ` · Expires ${lightboxDoc.expires_at}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxDoc(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-700 hover:border-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-auto bg-black p-4 flex items-center justify-center">
                {resolveImageUrl(lightboxDoc) && (
                  <img
                    src={resolveImageUrl(lightboxDoc)!}
                    alt={lightboxDoc.doc_label}
                    className="max-h-[72vh] w-auto rounded-lg object-contain"
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 px-5 py-3 text-xs">
                <span className="text-zinc-400">
                  File: {lightboxDoc.image_filename || "Uploaded verification image"}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleAction(lightboxDoc, "VERIFIED");
                      setLightboxDoc(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 font-bold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Verify
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleAction(lightboxDoc, "REJECTED");
                      setLightboxDoc(null);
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
