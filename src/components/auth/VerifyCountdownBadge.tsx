"use client";

import React, { useEffect, useState } from "react";
import { Clock, ShieldAlert, ShieldCheck } from "lucide-react";

const VERIFICATION_WINDOW_SECONDS = 15 * 60;

export function secondsUntil(iso?: string | null): number {
  if (!iso) return 0;
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.ceil((target - Date.now()) / 1000));
}

export function useCountdown(expiresAt?: string | null): number | null {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!expiresAt) {
      setSecondsLeft(0);
      return;
    }
    const tick = () => setSecondsLeft(secondsUntil(expiresAt));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  return secondsLeft;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface VerifyCountdownBadgeProps {
  expiresAt?: string | null;
  expired?: boolean;
}

export function VerifyCountdownBadge({ expiresAt, expired = false }: VerifyCountdownBadgeProps) {
  const secondsLeft = useCountdown(expiresAt);
  const isExpired = expired || secondsLeft === 0;
  const seconds = secondsLeft ?? VERIFICATION_WINDOW_SECONDS;
  const critical = !isExpired && seconds <= 60;
  const warning = !isExpired && seconds <= 180;
  const progress = Math.max(0, Math.min(100, (seconds / VERIFICATION_WINDOW_SECONDS) * 100));

  const palette = isExpired
    ? "border-rose-300/90 bg-rose-50/95 text-rose-700 dark:border-rose-800/80 dark:bg-rose-950/70 dark:text-rose-200"
    : critical
    ? "border-rose-300/90 bg-rose-50/95 text-rose-700 dark:border-rose-800/80 dark:bg-rose-950/70 dark:text-rose-200"
    : warning
    ? "border-amber-300/90 bg-amber-50/95 text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200"
    : "border-neutral-200/90 bg-white/90 text-[#0A0A0A] dark:border-zinc-700/80 dark:bg-zinc-900/90 dark:text-white";

  const barColor = isExpired || critical ? "bg-rose-500" : warning ? "bg-amber-500" : "bg-[#0A0A0A] dark:bg-white";

  return (
    <div
      className={`inline-flex items-center gap-2.5 rounded-full border px-3 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.05)] backdrop-blur-md transition-colors duration-300 ${palette}`}
      role="timer"
      aria-live="off"
      aria-label={isExpired ? "Account verification window expired" : "Time remaining to verify your account"}
    >
      <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/5 dark:bg-white/10">
        {isExpired ? (
          <ShieldAlert className="h-3.5 w-3.5" />
        ) : (
          <ShieldCheck className="h-3.5 w-3.5" />
        )}
        {!isExpired && (
          <span
            className={`absolute inset-0 rounded-full ${critical ? "animate-ping bg-rose-400/30" : warning ? "animate-pulse bg-amber-400/25" : ""}`}
          />
        )}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="text-[9px] font-semibold uppercase tracking-[0.16em] opacity-65">
          {isExpired ? "Verification expired" : "Verify your account"}
        </span>
        <span className="flex items-center gap-2">
          <span className="font-mono text-[13px] font-bold tabular-nums">
            {isExpired ? "00:00" : formatCountdown(seconds)}
          </span>
          <span className="hidden h-1 w-20 overflow-hidden rounded-full bg-black/10 dark:bg-white/15 sm:block">
            <span
              className={`block h-full rounded-full transition-[width] duration-1000 ease-linear ${barColor}`}
              style={{ width: `${isExpired ? 0 : progress}%` }}
            />
          </span>
          <span className="text-[9px] font-medium uppercase tracking-wide opacity-65">
            {isExpired ? "Contact support" : "left"}
          </span>
        </span>
      </span>
    </div>
  );
}

export function TimelineHint({ expiresAt }: { expiresAt?: string | null }) {
  const secondsLeft = useCountdown(expiresAt);
  if (secondsLeft === null) return null;
  return (
    <p className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-500 dark:text-zinc-400">
      <Clock className="h-3 w-3" />
      Code expires in <span className="font-mono font-semibold tabular-nums">{formatCountdown(secondsLeft)}</span>
    </p>
  );
}
