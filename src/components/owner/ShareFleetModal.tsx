"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  Share2,
  X,
} from "lucide-react";
import { QrCodeSvg } from "@/components/receipts/QrCodeSvg";

interface ShareFleetModalProps {
  open: boolean;
  onClose: () => void;
  username: string;
  fleetName: string;
  vehiclesCount: number;
}

export function ShareFleetModal({
  open,
  onClose,
  username,
  fleetName,
  vehiclesCount,
}: ShareFleetModalProps) {
  const [copied, setCopied] = useState(false);
  const qrWrapRef = useRef<HTMLDivElement | null>(null);

  if (!open) return null;

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://rovanta-kappa.vercel.app";
  const sharePath = `/fleet/${encodeURIComponent(username)}`;
  const shareUrl = `${origin}${sharePath}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Explore ${fleetName} (${vehiclesCount} verified vehicles) on MyRydeLink Tanzania: ${shareUrl}`
  )}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback ignored
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${fleetName} · MyRydeLink Fleet`,
          text: `Browse and book vehicles from ${fleetName} on MyRydeLink Tanzania.`,
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled
      }
    }
    await handleCopy();
  };

  const handleDownloadQr = () => {
    const svg = qrWrapRef.current?.querySelector("svg");
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rovanta-fleet-${username}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#111113]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
              <QrCode className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-sm font-bold text-[#0A0A0A] dark:text-white">
                Share Your Fleet Profile
              </h3>
              <p className="text-[11px] text-neutral-500 dark:text-zinc-400">
                Anyone with this link or QR code can view all {vehiclesCount} vehicles
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 text-center">
          <div
            ref={qrWrapRef}
            className="mx-auto inline-flex flex-col items-center rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm"
          >
            <QrCodeSvg value={shareUrl} size={196} />
            <p className="mt-2 font-display text-xs font-bold text-[#0A0A0A]">{fleetName}</p>
            <p className="text-[10px] text-neutral-500">Scan to browse &amp; book on MyRydeLink</p>
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
            <input
              readOnly
              value={shareUrl}
              className="min-w-0 flex-1 bg-transparent px-2 font-mono text-[11px] text-neutral-700 outline-none dark:text-zinc-200"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
            <button
              type="button"
              onClick={handleDownloadQr}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white py-2.5 text-[11px] font-semibold hover:bg-neutral-50 dark:border-zinc-700 dark:bg-zinc-900 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> Save QR
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
            >
              <Share2 className="h-3.5 w-3.5" /> WhatsApp
            </a>
            <Link
              href={sharePath}
              onClick={onClose}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] py-2.5 text-[11px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Preview
            </Link>
          </div>

          <button
            type="button"
            onClick={handleNativeShare}
            className="mt-3 w-full rounded-xl py-2 text-[11px] font-medium text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
          >
            Share via device apps...
          </button>
        </div>
      </div>
    </div>
  );
}
