"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Car, ChevronDown, Code2, Grid, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface WorkspaceServiceSwitcherProps {
  current: "owner" | "business" | "developers" | "admin";
}

const ACTIVE_B2B_STATUSES = new Set(["ACTIVE", "TRIAL", "PAST_DUE", "CANCELLED"]);

export function WorkspaceServiceSwitcher({ current }: WorkspaceServiceSwitcherProps) {
  const { user, token } = useAuth();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [hasB2BSub, setHasB2BSub] = useState(false);
  const [hasDevOrg, setHasDevOrg] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoaded(true);
      setHasB2BSub(false);
      setHasDevOrg(false);
      return;
    }
    let cancelled = false;
    apiFetch<{
      b2b_businesses?: Array<{
        capabilities?: { effective_status?: string };
        subscription?: { status?: string } | null;
      }>;
      developer_organizations?: Array<{ developer_org_id: string }>;
    }>("/api/service-subscriptions/entitlements", {}, token)
      .then((res) => {
        if (cancelled) return;
        const b2bList = res.b2b_businesses || [];
        const subscribed = b2bList.some((b) => {
          const st = (
            b.capabilities?.effective_status ||
            b.subscription?.status ||
            ""
          ).toUpperCase();
          return ACTIVE_B2B_STATUSES.has(st);
        });
        setHasB2BSub(subscribed);
        setHasDevOrg((res.developer_organizations || []).length > 0);
      })
      .catch(() => {
        if (!cancelled) {
          setHasB2BSub(false);
          setHasDevOrg(false);
        }
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // On Personal Owner (/owner): ONLY appear if the user actually has a B2B subscription,
  // Developer Org, or Admin privileges — otherwise keep Personal Owner 100% free of B2B buttons!
  if (current === "owner") {
    if (!loaded) return null;
    if (!hasB2BSub && !hasDevOrg && !user?.is_admin) return null;
  }

  const label =
    current === "business"
      ? "B2B Business"
      : current === "developers"
        ? "Developer API"
        : current === "admin"
          ? "Super Admin"
          : "Personal Owner";

  const showB2BOption = hasB2BSub || current === "business";
  const showDevOption = hasDevOrg || current === "developers";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0A0A0A] transition-colors hover:border-amber-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white cursor-pointer"
      >
        <Grid className="h-3.5 w-3.5 text-[#D97706]" />
        <span className="hidden sm:inline">{label}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-xl dark:border-zinc-800 dark:bg-[#111113]">
            <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Switch RideFlare Service
            </p>
            <Link
              href="/owner"
              onClick={() => setOpen(false)}
              className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                current === "owner"
                  ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white"
                  : "text-neutral-700 hover:bg-neutral-100 dark:text-zinc-200 dark:hover:bg-zinc-900"
              }`}
            >
              <Car className="h-4 w-4 shrink-0" />
              <div>
                <p>Personal Owner</p>
                <p className={`text-[10px] font-normal ${current === "owner" ? "text-white/80" : "text-neutral-400"}`}>
                  No B2B plan required
                </p>
              </div>
            </Link>

            {showB2BOption && (
              <Link
                href="/business"
                onClick={() => setOpen(false)}
                className={`mt-1 flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                  current === "business"
                    ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white"
                    : "text-neutral-700 hover:bg-neutral-100 dark:text-zinc-200 dark:hover:bg-zinc-900"
                }`}
              >
                <Building2 className="h-4 w-4 shrink-0" />
                <div>
                  <p>B2B Business</p>
                  <p className={`text-[10px] font-normal ${current === "business" ? "text-white/80" : "text-neutral-400"}`}>
                    Fleet, Team, Branches &amp; Site
                  </p>
                </div>
              </Link>
            )}

            {showDevOption && (
              <Link
                href="/developers/dashboard"
                onClick={() => setOpen(false)}
                className={`mt-1 flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                  current === "developers"
                    ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white"
                    : "text-neutral-700 hover:bg-neutral-100 dark:text-zinc-200 dark:hover:bg-zinc-900"
                }`}
              >
                <Code2 className="h-4 w-4 shrink-0" />
                <div>
                  <p>Developer &amp; API</p>
                  <p className={`text-[10px] font-normal ${current === "developers" ? "text-white/80" : "text-neutral-400"}`}>
                    Apps, Keys, Webhooks &amp; Logs
                  </p>
                </div>
              </Link>
            )}

            {user?.is_admin && (
              <Link
                href="/admin/services/b2b"
                onClick={() => setOpen(false)}
                className={`mt-1 flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                  current === "admin"
                    ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white"
                    : "text-neutral-700 hover:bg-neutral-100 dark:text-zinc-200 dark:hover:bg-zinc-900"
                }`}
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <div>
                  <p>Super Admin Services</p>
                  <p className={`text-[10px] font-normal ${current === "admin" ? "text-white/80" : "text-neutral-400"}`}>
                    B2B, API &amp; Subscriptions
                  </p>
                </div>
              </Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}
