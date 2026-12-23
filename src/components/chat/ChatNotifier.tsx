"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { MessageSquare, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/lib/auth";
import { dismissToast, subscribeInbox, unreadTotal, useInbox } from "@/lib/realtime";

export function ChatNotifier() {
  const { user, chatToken } = useAuth();
  const inbox = useInbox();
  const baseTitleRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!user || !chatToken) return;
    const unsubscribe = subscribeInbox(user.id, chatToken);
    return unsubscribe;
  }, [user, chatToken]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!baseTitleRef.current) {
      baseTitleRef.current = document.title.replace(/^\(\d+\)\s+/, "");
    }
    const total = unreadTotal(inbox);
    const base = baseTitleRef.current || "MyRydeLink";
    document.title = total > 0 ? `(${total}) ${base}` : base;
  }, [inbox]);

  if (!user || inbox.toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 sm:bottom-5">
      <AnimatePresence>
        {inbox.toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="flex w-80 max-w-[90vw] items-start gap-3 rounded-2xl border border-neutral-200 bg-white/95 p-3 shadow-xl backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/95"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
              <MessageSquare className="h-3.5 w-3.5" />
            </div>
            <Link
              href={`${user.account_type === "business" ? "/owner" : "/renter"}?tab=messages&c=${encodeURIComponent(toast.topic)}`}
              onClick={() => dismissToast(toast.id)}
              className="min-w-0 flex-1"
            >
              <p className="truncate text-xs font-semibold text-[#0A0A0A] dark:text-white">
                {toast.groupName ? `${toast.authorName} · ${toast.groupName}` : toast.authorName}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-neutral-600 dark:text-zinc-400">
                {toast.text}
              </p>
            </Link>
            <button
              onClick={() => dismissToast(toast.id)}
              className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:hover:bg-zinc-900 dark:hover:text-white cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
