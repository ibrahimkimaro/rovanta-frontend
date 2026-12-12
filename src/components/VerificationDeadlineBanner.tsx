"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Clock, ShieldAlert } from "lucide-react";

interface VerificationDeadlineBannerProps {
  role: "owner" | "driver";
  status: string;
  deadlineIso?: string | null;
  onAction: () => void;
  actionLabel?: string;
}

function formatRemaining(deadlineIso?: string | null): { text: string; expired: boolean } | null {
  if (!deadlineIso) return null;
  const diffMs = new Date(deadlineIso).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return null;
  if (diffMs <= 0) {
    return { text: "24-hour onboarding window expired", expired: true };
  }
  const totalMins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return { text: `${hrs}h ${mins}m remaining in your 1-day onboarding window`, expired: false };
}

export function VerificationDeadlineBanner({
  role,
  status,
  deadlineIso,
  onAction,
  actionLabel,
}: VerificationDeadlineBannerProps) {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!deadlineIso) return;
    const id = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(id);
  }, [deadlineIso]);

  if (status === "VERIFIED" || status === "APPROVED") return null;

  const rem = formatRemaining(deadlineIso);
  const expired = Boolean(rem?.expired);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs ${
        expired
          ? "border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
          : "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
      }`}
    >
      <div className="flex items-start gap-3">
        {expired ? (
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
        ) : (
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
        )}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold">
              {role === "owner" ? "Owner Account Status" : "Pro Driver Account Status"}:{" "}
              {status.replace(/_/g, " ")}
            </span>
            {rem && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  expired
                    ? "bg-red-600 text-white"
                    : "bg-amber-600/15 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200"
                }`}
              >
                <Clock className="h-3 w-3" />
                {rem.text}
              </span>
            )}
          </div>
          <p className="text-[11px] leading-relaxed opacity-90">
            {role === "owner"
              ? expired
                ? "Your 24-hour unverified onboarding window has expired. Submit your NIDA/TIN verification documents in Settings to publish and manage vehicles."
                : "New Vehicle Owner accounts start UNVERIFIED by default. Add your vehicle details and submit your identity/TIN verification within 24 hours (1 day)."
              : expired
              ? "Your 24-hour driver onboarding window has expired. Submit your valid driving licence and NIDA/Passport for Administrator verification."
              : "New Professional Driver accounts start UNVERIFIED by default. Submit your driving licence and identity documents within 24 hours (1 day) before accepting trips."}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onAction}
        className="rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
      >
        {actionLabel || (role === "owner" ? "Complete Verification" : "Verify Licence & KYC")}
      </button>
    </div>
  );
}
