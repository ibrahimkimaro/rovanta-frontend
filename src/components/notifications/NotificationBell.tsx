"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Car,
  Check,
  CheckCheck,
  FileSignature,
  MessageSquare,
  ReceiptText,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch, NotificationItem, NotificationsResponse } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { playChime } from "@/lib/realtime";

interface NotificationBellProps {
  portalRole: "owner" | "renter";
  onOpenBookings: () => void;
  onSyncNeeded?: () => void;
}

function relativeTime(iso?: string | null): string {
  if (!iso) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function NotificationBell({
  portalRole,
  onOpenBookings,
  onSyncNeeded,
}: NotificationBellProps) {
  const router = useRouter();
  const { token } = useAuth();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<NotificationsResponse>({
    unread_count: 0,
    pending_requests_count: 0,
    total_requests_count: 0,
    notifications: [],
  });
  const [liveToast, setLiveToast] = useState<NotificationItem | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const onSyncNeededRef = useRef(onSyncNeeded);
  onSyncNeededRef.current = onSyncNeeded;
  const lastFetchedAtRef = useRef(0);

  const fetchNotifications = useCallback(async (force = false) => {
    const activeToken = tokenRef.current;
    if (!activeToken) return;
    const now = Date.now();
    if (!force && now - lastFetchedAtRef.current < 4000) return;
    lastFetchedAtRef.current = now;
    try {
      const res = await apiFetch<NotificationsResponse>("/api/notifications", {}, activeToken);
      setData(res);

      if (!initializedRef.current) {
        res.notifications.forEach((n) => seenIdsRef.current.add(n.id));
        initializedRef.current = true;
      } else {
        const fresh = res.notifications.find(
          (n) => !n.is_read && !seenIdsRef.current.has(n.id) && n.kind !== "signing_otp"
        );
        res.notifications.forEach((n) => seenIdsRef.current.add(n.id));
        if (fresh) {
          playChime();
          setLiveToast(fresh);
          onSyncNeededRef.current?.();
          setTimeout(() => setLiveToast((cur) => (cur?.id === fresh.id ? null : cur)), 6500);
        }
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  const hasToken = Boolean(token);
  useEffect(() => {
    if (!hasToken) {
      initializedRef.current = false;
      seenIdsRef.current.clear();
      return;
    }
    fetchNotifications(true);
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchNotifications(false);
      }
    }, 15000);
    const onFocus = () => fetchNotifications(false);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [hasToken, fetchNotifications]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const resolveNotificationHref = (n: NotificationItem): string | null => {
    if (n.link && n.link.startsWith("/")) {
      return n.link;
    }
    const kind = (n.kind || "").toLowerCase();
    const basePortal = portalRole === "owner" ? "/owner" : "/renter";
    if (kind.includes("payment") || kind.includes("receipt") || kind.includes("billing") || kind.includes("refund")) {
      return portalRole === "owner" ? "/owner?tab=payments" : n.booking_id ? `/renter/trips/${n.booking_id}` : "/renter?tab=trips";
    }
    if (kind.includes("message") || kind.includes("chat")) {
      return `${basePortal}?tab=messages`;
    }
    if (kind.includes("kyc") || kind.includes("verif") || kind.includes("document")) {
      return `${basePortal}?tab=settings`;
    }
    if (kind.includes("driver")) {
      return portalRole === "owner" ? "/driver?tab=requests" : "/renter?tab=hire_driver";
    }
    if (n.booking_id && portalRole === "renter") {
      return `/renter/trips/${n.booking_id}`;
    }
    return null;
  };

  const markRead = async (n: NotificationItem) => {
    if (token && !n.is_read) {
      apiFetch(`/api/notifications/${n.id}/read`, { method: "PATCH" }, token).catch(() => {});
      setData((prev) => ({
        ...prev,
        unread_count: Math.max(0, prev.unread_count - 1),
        notifications: prev.notifications.map((item) =>
          item.id === n.id ? { ...item, is_read: true } : item
        ),
      }));
    }
    setOpen(false);
    onSyncNeeded?.();
    const targetHref = resolveNotificationHref(n);
    if (targetHref) {
      router.push(targetHref);
    } else {
      onOpenBookings();
    }
  };

  const dismissOne = async (e: React.MouseEvent, notifId: string) => {
    e.stopPropagation();
    if (!token) return;
    setData((prev) => {
      const removed = prev.notifications.find((item) => item.id === notifId);
      return {
        ...prev,
        unread_count: removed && !removed.is_read ? Math.max(0, prev.unread_count - 1) : prev.unread_count,
        notifications: prev.notifications.filter((item) => item.id !== notifId),
      };
    });
    apiFetch(`/api/notifications/${notifId}`, { method: "DELETE" }, token).catch(() => {});
  };

  const clearAll = async () => {
    if (!token) return;
    setData((prev) => ({
      ...prev,
      unread_count: 0,
      notifications: [],
    }));
    await apiFetch("/api/notifications", { method: "DELETE" }, token).catch(() => {});
  };

  const markAllRead = async () => {
    if (!token) return;
    await apiFetch("/api/notifications/read-all", { method: "POST" }, token).catch(() => {});
    setData((prev) => ({
      ...prev,
      unread_count: 0,
      notifications: prev.notifications.map((n) => ({ ...n, is_read: true })),
    }));
  };

  const badgeCount = Math.max(data.unread_count, data.pending_requests_count);

  const iconForKind = (kind: string) => {
    const k = (kind || "").toLowerCase();
    if (k.includes("agreement")) return FileSignature;
    if (k.includes("payment") || k.includes("receipt") || k.includes("billing")) return ReceiptText;
    if (k.includes("message") || k.includes("chat")) return MessageSquare;
    if (k.includes("kyc") || k.includes("verif")) return ShieldCheck;
    return Car;
  };

  return (
    <>
      <div className="relative" ref={containerRef}>
        <button
          type="button"
          onClick={() => {
            setOpen((prev) => !prev);
            fetchNotifications(true);
          }}
          aria-label="Notifications"
          aria-expanded={open}
          className="relative flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white transition-colors hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-white cursor-pointer"
        >
          <Bell className="h-3.5 w-3.5" />
          {badgeCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white shadow-sm">
              {badgeCount}
            </span>
          )}
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              className="rv-surface absolute right-0 mt-2 w-80 max-w-[92vw] origin-top-right overflow-hidden rounded-2xl border shadow-2xl sm:w-96"
            >
              <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3 dark:border-zinc-800">
                <div>
                  <p className="font-display text-xs font-bold">Notifications</p>
                  <p className="text-[11px] text-neutral-500">
                    {portalRole === "owner"
                      ? `${data.pending_requests_count} pending request(s) · ${data.total_requests_count} total received`
                      : `${data.pending_requests_count} action(s) needed · ${data.total_requests_count} trips`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {data.unread_count > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-2.5 py-1 text-[10px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                    >
                      <CheckCheck className="h-3 w-3" /> Read
                    </button>
                  )}
                  {data.notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={clearAll}
                      title="Clear all notifications"
                      className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" /> Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="max-h-96 divide-y divide-neutral-100 overflow-y-auto dark:divide-zinc-800">
                {data.notifications.length === 0 ? (
                  <p className="px-4 py-10 text-center text-xs text-neutral-400">
                    No notifications yet. New car requests and updates will alert you here live.
                  </p>
                ) : (
                  data.notifications.map((n) => {
                    const Icon = iconForKind(n.kind);
                    return (
                      <div
                        key={n.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => markRead(n)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            markRead(n);
                          }
                        }}
                        className={`group flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-zinc-900 cursor-pointer ${
                          n.is_read ? "opacity-75" : "bg-sky-50/40 dark:bg-sky-950/20"
                        }`}
                      >
                        <div
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                            n.is_read
                              ? "bg-neutral-100 text-neutral-500 dark:bg-zinc-800"
                              : "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-bold">{n.title}</p>
                            <span className="shrink-0 text-[10px] text-neutral-400">
                              {relativeTime(n.created_at)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-600 dark:text-zinc-400">
                            {n.body}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-center gap-1.5">
                          {!n.is_read && <span className="mt-1 h-2 w-2 rounded-full bg-red-600" />}
                          <button
                            type="button"
                            onClick={(e) => dismissOne(e, n.id)}
                            title="Clear notification"
                            aria-label="Clear notification"
                            className="rounded p-0.5 text-neutral-400 opacity-0 transition-opacity hover:bg-neutral-200 hover:text-[#0A0A0A] group-hover:opacity-100 dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="border-t border-neutral-200 px-4 py-2.5 text-center dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenBookings();
                  }}
                  className="text-xs font-semibold hover:underline cursor-pointer"
                >
                  View all {portalRole === "owner" ? "booking requests" : "trips"} →
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Live Floating Alert Banner when a new booking request or status update arrives! */}
      <AnimatePresence>
        {liveToast && (
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.96 }}
            className="fixed right-4 top-16 z-50 flex w-80 max-w-[92vw] items-start gap-3 rounded-2xl border border-emerald-500/40 bg-[#0A0A0A] p-3.5 text-white shadow-2xl dark:bg-zinc-950"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
              <Bell className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold">{liveToast.title}</p>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-zinc-300">{liveToast.body}</p>
              <button
                type="button"
                onClick={() => {
                  const item = liveToast;
                  setLiveToast(null);
                  markRead(item);
                }}
                className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[10px] font-bold text-[#0A0A0A] cursor-pointer"
              >
                <Check className="h-3 w-3" /> Open Request
              </button>
            </div>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="rounded p-1 text-zinc-400 hover:text-white cursor-pointer"
              aria-label="Dismiss alert"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
