"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Copy, Check, MessageCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n";

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  slug: string;
  priceText: string;
}

export function ShareModal({ open, onClose, title, slug, priceText }: ShareModalProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/cars/${slug}`
      : `https://rovanta.com/cars/${slug}`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `${title} (${priceText}) — Verified on MyRydeLink Tanzania: ${shareUrl}`
  )}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const cells: boolean[] = [];
  let hash = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    hash ^= slug.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < 11; r++) {
    for (let c = 0; c < 11; c++) {
      const corner = (r < 3 && c < 3) || (r < 3 && c > 7) || (r > 7 && c < 3);
      if (corner) {
        cells.push(true);
      } else {
        const bit = ((hash >>> ((r * 11 + c) % 24)) ^ (r * 7 + c * 13)) & 1;
        cells.push(bit === 1);
      }
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            className="fixed left-1/2 top-1/2 z-50 max-h-[82dvh] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#111113] sm:p-6"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#0A0A0A] dark:text-white">
                  {t.detail.shareTitle}
                </h3>
                <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
                  {t.detail.shareDesc}
                </p>
              </div>
              <button
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 dark:border-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-6 flex flex-col items-center rounded-xl border border-neutral-200 bg-neutral-50 p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <svg viewBox="0 0 110 110" className="h-36 w-36 rounded-lg bg-white p-2.5 shadow-sm">
                {cells.map((on, idx) =>
                  on ? (
                    <rect
                      key={idx}
                      x={(idx % 11) * 10}
                      y={Math.floor(idx / 11) * 10}
                      width="8.5"
                      height="8.5"
                      rx="1.5"
                      fill="#0A0A0A"
                    />
                  ) : null
                )}
              </svg>
              <p className="mt-3 text-xs font-semibold text-[#0A0A0A] dark:text-white">{title}</p>
              <p className="text-[11px] text-neutral-500 dark:text-zinc-400 break-all text-center">
                {shareUrl}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={handleCopy}
                className="flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-[#0A0A0A] hover:bg-neutral-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white cursor-pointer"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? t.detail.copied : t.detail.copyLink}
              </button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
              >
                <MessageCircle className="h-4 w-4" />
                {t.detail.shareWhatsapp}
              </a>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
